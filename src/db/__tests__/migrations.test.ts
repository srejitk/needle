import { makeMockDb } from '../../testing/mockDb';
import { MIGRATIONS, runMigrations } from '../migrations';

jest.mock('../client', () => ({ getDB: jest.fn() }));

const mockDb = makeMockDb();
beforeEach(() => jest.clearAllMocks());

describe('runMigrations', () => {
  it('runs DDL, seeds and sets user_version when the DB is new', async () => {
    mockDb.getFirstAsync.mockResolvedValueOnce({ user_version: 0 });
    await runMigrations(mockDb as any);
    const sqls = mockDb.execAsync.mock.calls.map(c => c[0] as string);
    for (const table of ['areas', 'efforts', 'checkins', 'photos', 'settings']) {
      expect(sqls.some(s => s.includes(`CREATE TABLE IF NOT EXISTS ${table}`))).toBe(true);
    }
    expect(sqls.some(s => s.includes('idx_efforts_one_active_per_area') && s.includes('WHERE archived_at IS NULL'))).toBe(true);
    const areaSeed = sqls.find(s => s.includes('INSERT OR IGNORE INTO areas'))!;
    expect(areaSeed).toContain("('health', 'Health'");
    expect(areaSeed).toMatch(/'health'.*, 1\)/);
    expect(areaSeed).toMatch(/'money'.*, 4\)/);
    const settingsSeed = sqls.find(s => s.includes('INSERT OR IGNORE INTO settings'))!;
    for (const k of ['work_start', 'work_end', 'reminders_on', 'onboarded']) {
      expect(settingsSeed).toContain(k);
    }
    expect(sqls[sqls.length - 1]).toBe(`PRAGMA user_version = ${MIGRATIONS.length}`);
    expect(mockDb.withTransactionAsync).toHaveBeenCalledTimes(MIGRATIONS.length);
  });

  it('is a no-op when already at the latest version', async () => {
    mockDb.getFirstAsync.mockResolvedValueOnce({ user_version: MIGRATIONS.length });
    await runMigrations(mockDb as any);
    expect(mockDb.execAsync).not.toHaveBeenCalled();
    expect(mockDb.withTransactionAsync).not.toHaveBeenCalled();
  });

  it('treats a missing user_version row as version 0', async () => {
    mockDb.getFirstAsync.mockResolvedValueOnce(null);
    await runMigrations(mockDb as any);
    expect(mockDb.withTransactionAsync).toHaveBeenCalled();
  });
});
