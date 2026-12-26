import { makeMockDb } from '../../testing/mockDb';
import { MIGRATIONS, runMigrations } from '../migrations';
import { CREATE_DAY_NOTES, CREATE_DAY_PHOTOS, CREATE_DAY_PHOTO_INDEXES } from '../schema';

jest.mock('../client', () => ({ getDB: jest.fn() }));

const mockDb = makeMockDb();
beforeEach(() => jest.clearAllMocks());

describe('runMigrations', () => {
  it('runs DDL, seeds and sets user_version when the DB is new', async () => {
    mockDb.getFirstAsync.mockResolvedValueOnce({ user_version: 0 });
    await runMigrations(mockDb as any);
    const sqls = mockDb.execAsync.mock.calls.map(c => c[0] as string);
    for (const table of ['areas', 'efforts', 'checkins', 'photos', 'settings', 'day_notes', 'day_photos']) {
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

  it('migration 2 adds a nullable intent column to efforts', () => {
    const m2 = MIGRATIONS.find(m => m.version === 2)!;
    expect(m2.up).toEqual(['ALTER TABLE efforts ADD COLUMN intent TEXT']);
    expect(MIGRATIONS.map(m => m.version)).toEqual([1, 2, 3, 4]);
  });

  it('upgrades a v2 database by running only what came after', async () => {
    mockDb.getFirstAsync.mockResolvedValueOnce({ user_version: 2 });
    await runMigrations(mockDb as any);
    const sqls = mockDb.execAsync.mock.calls.map(c => c[0] as string);
    expect(sqls).toEqual([
      CREATE_DAY_NOTES,
      'PRAGMA user_version = 3',
      CREATE_DAY_PHOTOS,
      ...CREATE_DAY_PHOTO_INDEXES,
      'PRAGMA user_version = 4',
    ]);
    expect(mockDb.withTransactionAsync).toHaveBeenCalledTimes(2);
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
