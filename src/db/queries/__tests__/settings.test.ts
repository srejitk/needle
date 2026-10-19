import { makeMockDb } from '../../../testing/mockDb';
import { getSettings, setSetting } from '../settings';

const mockDb = makeMockDb();
beforeEach(() => jest.clearAllMocks());

describe('settings queries', () => {
  it('getSettings parses stored values', async () => {
    mockDb.getAllAsync.mockResolvedValueOnce([
      { key: 'work_start', value: '08:30' },
      { key: 'work_end', value: '17:00' },
      { key: 'reminders_on', value: '0' },
      { key: 'onboarded', value: '1' },
    ]);
    expect(await getSettings(mockDb as any)).toEqual({
      workStart: '08:30',
      workEnd: '17:00',
      remindersOn: false,
      onboarded: true,
    });
  });

  it('getSettings falls back to defaults for missing keys', async () => {
    mockDb.getAllAsync.mockResolvedValueOnce([]);
    expect(await getSettings(mockDb as any)).toEqual({
      workStart: '09:00',
      workEnd: '18:00',
      remindersOn: true,
      onboarded: false,
    });
  });

  it('setSetting stores booleans as 1/0 under the snake_case key', async () => {
    await setSetting(mockDb as any, 'remindersOn', false);
    const [sql, params] = mockDb.runAsync.mock.calls[0];
    expect(sql).toContain('ON CONFLICT(key) DO UPDATE');
    expect(params).toEqual(['reminders_on', '0']);
  });

  it('setSetting stores strings as-is', async () => {
    await setSetting(mockDb as any, 'workStart', '07:45');
    expect(mockDb.runAsync.mock.calls[0][1]).toEqual(['work_start', '07:45']);
  });
});
