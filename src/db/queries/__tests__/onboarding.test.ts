import { makeMockDb } from '../../../testing/mockDb';
import type { EffortInput } from '../efforts';
import { completeOnboarding } from '../onboarding';

let mockUuidCount = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `uuid-${++mockUuidCount}` }));

const mockDb = makeMockDb();
beforeEach(() => {
  jest.clearAllMocks();
  mockUuidCount = 0;
});

const efforts: EffortInput[] = (['health', 'work', 'love', 'money'] as const).map((areaId, i) => ({
  areaId,
  fullText: `${areaId} full`,
  smallText: `${areaId} small`,
  smallestText: `${areaId} smallest`,
  defaultTime: `0${7 + i}:00`,
  intent: `${areaId} intent`,
}));

const result = { remindersOn: false, efforts };

describe('completeOnboarding', () => {
  it('uses exactly one transaction', async () => {
    await completeOnboarding(mockDb as any, result);
    expect(mockDb.withTransactionAsync).toHaveBeenCalledTimes(1);
  });

  it('writes settings, archives and inserts four efforts, and sets onboarded last', async () => {
    await completeOnboarding(mockDb as any, result);
    const calls = mockDb.runAsync.mock.calls as [string, unknown[]][];
    const settingCalls = calls.filter(([sql]) => sql.includes('INTO settings'));
    expect(settingCalls.map(([, p]) => p)).toEqual([
      ['reminders_on', '0'],
      ['onboarded', '1'],
    ]);
    const inserts = calls.filter(([sql]) => sql.includes('INSERT INTO efforts'));
    expect(inserts).toHaveLength(4);
    expect(inserts.map(([, p]) => p[1])).toEqual(['health', 'work', 'love', 'money']);
    expect(inserts[0][1]).toEqual([
      'uuid-1',
      'health',
      'health full',
      'health small',
      'health smallest',
      '07:00',
      expect.any(String),
      'health intent',
    ]);
    expect(calls.filter(([sql]) => sql.includes('UPDATE efforts SET archived_at'))).toHaveLength(4);
    expect(mockDb.runAsync).toHaveBeenCalledWith('DELETE FROM settings WHERE key = ?', ['onboarding_draft']);
    expect(calls[calls.length - 1][0]).toContain('INTO settings');
    expect(calls[calls.length - 1][1]).toEqual(['onboarded', '1']);
  });

  it('stores reminders_on as 1 when on', async () => {
    await completeOnboarding(mockDb as any, { ...result, remindersOn: true });
    const params = (mockDb.runAsync.mock.calls as [string, unknown[]][])
      .filter(([sql]) => sql.includes('INTO settings'))
      .map(([, p]) => p);
    expect(params).toContainEqual(['reminders_on', '1']);
  });

  it('does not mark onboarded when an insert fails, and surfaces the error', async () => {
    mockDb.runAsync.mockImplementation(async (sql: string) => {
      if (sql.includes('INSERT INTO efforts')) throw new Error('boom');
    });
    await expect(completeOnboarding(mockDb as any, result)).rejects.toThrow('boom');
    const wroteOnboarded = (mockDb.runAsync.mock.calls as [string, unknown[]][]).some(
      ([, p]) => p?.[0] === 'onboarded',
    );
    expect(wroteOnboarded).toBe(false);
    mockDb.runAsync.mockReset();
  });
});
