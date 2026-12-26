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
      { key: 'let_be_date', value: '2026-10-20' },
    ]);
    expect(await getSettings(mockDb as any)).toEqual({
      workStart: '08:30',
      workEnd: '17:00',
      remindersOn: false,
      onboarded: true,
      letBeDate: '2026-10-20',
      theme: 'system',
      onboardingDraft: null,
      autoCopy: null,
    });
  });

  it('getSettings falls back to defaults for missing keys', async () => {
    mockDb.getAllAsync.mockResolvedValueOnce([]);
    expect(await getSettings(mockDb as any)).toEqual({
      workStart: '09:00',
      workEnd: '18:00',
      remindersOn: true,
      onboarded: false,
      letBeDate: null,
      theme: 'system',
      onboardingDraft: null,
      autoCopy: null,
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

  it('letBeDate is null when the key is missing', async () => {
    mockDb.getAllAsync.mockResolvedValueOnce([{ key: 'onboarded', value: '1' }]);
    expect((await getSettings(mockDb as any)).letBeDate).toBeNull();
  });

  it('setSetting stores letBeDate under let_be_date and reads it back', async () => {
    await setSetting(mockDb as any, 'letBeDate', '2026-10-20');
    const [sql, params] = mockDb.runAsync.mock.calls[0];
    expect(sql).toContain('ON CONFLICT(key) DO UPDATE');
    expect(params).toEqual(['let_be_date', '2026-10-20']);
    mockDb.getAllAsync.mockResolvedValueOnce([{ key: params[0], value: params[1] }]);
    expect((await getSettings(mockDb as any)).letBeDate).toBe('2026-10-20');
  });

  it('no set work hours are stored as empty, so they do not fall back to the default', async () => {
    await setSetting(mockDb as any, 'workStart', null);
    const [, params] = mockDb.runAsync.mock.calls[0];
    expect(params).toEqual(['work_start', '']);
    mockDb.getAllAsync.mockResolvedValueOnce([{ key: 'work_start', value: '' }]);
    expect((await getSettings(mockDb as any)).workStart).toBeNull();
  });

  it('reads a theme it knows, and falls back to the phone for anything else', async () => {
    mockDb.getAllAsync.mockResolvedValueOnce([{ key: 'theme', value: 'dark' }]);
    expect((await getSettings(mockDb as any)).theme).toBe('dark');
    mockDb.getAllAsync.mockResolvedValueOnce([{ key: 'theme', value: 'sepia' }]);
    expect((await getSettings(mockDb as any)).theme).toBe('system');
  });

  it('setSetting with null clears the key', async () => {
    await setSetting(mockDb as any, 'letBeDate', null);
    expect(mockDb.runAsync).toHaveBeenCalledWith('DELETE FROM settings WHERE key = ?', ['let_be_date']);
  });
});
