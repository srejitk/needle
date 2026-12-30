import { fillOldThread, openRealDb } from '../../testing/realDb';
import { retireSnapshot } from '../journal';
import { MIGRATIONS, runMigrations } from '../migrations';
import { getEntries } from '../queries/entries';
import { getSettings } from '../queries/settings';

const mockDeleted: string[] = [];
jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(),
  deleteDatabaseAsync: async (name: string) => {
    mockDeleted.push(name);
  },
}));
beforeEach(() => mockDeleted.splice(0));

const versionOf = async (db: any) => (await db.getFirstAsync('PRAGMA user_version')).user_version;

describe('a new Needle', () => {
  it('gets every table, a person and a thread, with no reminders until they say yes', async () => {
    const db = openRealDb(0);
    const exec = jest.spyOn(db, 'execAsync');
    await runMigrations(db);
    expect(await versionOf(db)).toBe(MIGRATIONS.length);
    expect(await getEntries(db)).toEqual([]);
    expect(await getSettings(db)).toMatchObject({ remindersOn: false, reminderAsked: false, onboarded: false });
    const ids = await db.getAllAsync<{ value: string }>("SELECT value FROM settings WHERE key IN ('person_id', 'thread_id')");
    expect(new Set(ids.map(r => r.value)).size).toBe(2);
    // Nothing to save a snapshot of.
    expect(exec.mock.calls.some(([sql]) => sql.startsWith('VACUUM'))).toBe(false);
  });

  it('runs nothing a second time', async () => {
    const db = openRealDb();
    const exec = jest.spyOn(db, 'execAsync');
    await runMigrations(db);
    expect(exec).not.toHaveBeenCalled();
  });
});

describe('moving a thread into the journal', () => {
  it('turns check-ins and days into entries, and leaves the old tables alone', async () => {
    const db = openRealDb(4);
    await fillOldThread(db);
    const tables = ['efforts', 'checkins', 'photos', 'day_notes', 'day_photos'];
    const read = () => Promise.all(tables.map(t => db.getAllAsync(`SELECT * FROM ${t}`)));
    const before = await read();
    await runMigrations(db);
    expect(await read()).toEqual(before);

    const entries = await getEntries(db);
    expect(entries.map(e => [e.logDate, e.text, e.did, e.areaId, e.photos.map(p => p.fileName)])).toEqual([
      ['2026-12-05', null, null, null, ['d2.jpg']],
      ['2026-12-03', null, 'Run', 'health', []],
      ['2026-12-01', 'Snow by night.', null, null, ['d1.jpg']],
      ['2026-12-01', null, 'A message', 'love', []],
      ['2026-12-01', 'Rain, and I liked it.', 'Walk for ten minutes', 'health', ['p1.jpg']],
    ]);
    expect(await getSettings(db)).toMatchObject({ remindersOn: true, reminderAsked: true, onboarded: true });
  });

  it('saves the whole database first, outside the transaction', async () => {
    const db = openRealDb(4);
    await fillOldThread(db);
    const exec = jest.spyOn(db, 'execAsync');
    const begin = jest.spyOn(db, 'withTransactionAsync');
    await runMigrations(db);
    expect(exec.mock.calls[0][0]).toBe("VACUUM INTO '/data/needle-before-journal.db'");
    expect(exec.mock.invocationCallOrder[0]).toBeLessThan(begin.mock.invocationCallOrder[0]);
  });

  it('changes nothing when something would be left behind, and can be tried again', async () => {
    const db = openRealDb(4);
    await fillOldThread(db);
    // A check-in whose task is gone: the move can't place it.
    await db.execAsync("PRAGMA foreign_keys = OFF; INSERT INTO checkins VALUES ('c9', 'gone', '2026-12-09', 'small', 'Lost?', 'x')");
    await expect(runMigrations(db)).rejects.toThrow('Not everything moved');
    expect(await versionOf(db)).toBe(4);
    expect(await db.getFirstAsync("SELECT name FROM sqlite_master WHERE name = 'entries'")).toBeNull();
    expect(await db.getAllAsync('SELECT id FROM checkins')).toHaveLength(4);

    await db.execAsync("DELETE FROM checkins WHERE id = 'c9'");
    await runMigrations(db);
    expect(await getEntries(db)).toHaveLength(5);
  });

  it('lets the snapshot go after a month', async () => {
    const db = openRealDb(4);
    await runMigrations(db);
    mockDeleted.splice(0);
    await retireSnapshot(db, new Date(Date.now() + 29 * 86_400_000));
    expect(mockDeleted).toEqual([]);
    await retireSnapshot(db, new Date(Date.now() + 31 * 86_400_000));
    await retireSnapshot(db, new Date(Date.now() + 32 * 86_400_000));
    expect(mockDeleted).toEqual(['needle-before-journal.db']);
  });
});
