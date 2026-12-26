import type { SQLiteDatabase } from 'expo-sqlite';
import { MIGRATIONS } from '../../migrations';
import { getDayEntries, getEntriesBetween, getThreadMonths, getThreadPage, getThreadYears } from '../checkins';
import { getDayNote, getNotesBetween, getThreadNotes, setDayNote } from '../dayNotes';

// Node's own SQLite; the project carries no Node types.
const { DatabaseSync } = jest.requireActual('node:sqlite');

jest.mock('../../client', () => ({ getDB: jest.fn() }));

/** The real schema in memory: which days a page holds is decided in SQL. */
function openDb(): SQLiteDatabase {
  const db = new DatabaseSync(':memory:');
  for (const m of MIGRATIONS) for (const sql of m.up) db.exec(sql);
  db.exec(`INSERT INTO efforts (id, area_id, full_text, small_text, smallest_text, default_time, created_at)
           VALUES ('e1', 'health', 'Gym', 'Walk', '10 push-ups', '07:00', '2026-10-01'),
                  ('e2', 'love', 'Dinner', 'Call', 'Text', '19:00', '2026-10-01')`);
  db.exec(`INSERT INTO checkins (id, effort_id, log_date, size, note, created_at)
           VALUES ('c1', 'e1', '2026-10-18', 'small', NULL, '2026-10-18T09:00:00Z'),
                  ('c2', 'e2', '2026-10-18', 'small', NULL, '2026-10-18T07:00:00Z'),
                  ('c3', 'e1', '2026-08-02', 'small', NULL, '2026-08-02T07:00:00Z')`);
  return {
    runAsync: async (sql: string, params: string[] = []) => db.prepare(sql).run(...params),
    getAllAsync: async (sql: string, params: string[] = []) => db.prepare(sql).all(...params),
    getFirstAsync: async (sql: string, params: string[] = []) => db.prepare(sql).get(...params) ?? null,
  } as unknown as SQLiteDatabase;
}

describe('day notes', () => {
  it('keeps, changes and takes off the words of a day', async () => {
    const db = openDb();
    expect(await getDayNote(db, '2020-01-01')).toBeNull();
    await setDayNote(db, '2020-01-01', 'Snow.');
    await setDayNote(db, '2020-01-01', 'Snow, then sun.');
    expect(await getDayNote(db, '2020-01-01')).toBe('Snow, then sun.');
    await setDayNote(db, '2020-01-01', null);
    expect(await getDayNote(db, '2020-01-01')).toBeNull();
  });

  it('a page counts days with only words, and its check-ins and words cover the same days', async () => {
    const db = openDb();
    await setDayNote(db, '2026-09-10', 'Flew home.');
    await setDayNote(db, '2026-10-18', 'Rain.');
    expect(await getThreadNotes(db, '2026-10-20', 2)).toEqual({ '2026-10-18': 'Rain.', '2026-09-10': 'Flew home.' });
    expect((await getThreadPage(db, '2026-10-20', 2)).map(e => e.id)).toEqual(['c1', 'c2']);
    expect((await getThreadPage(db, '2026-10-20', 3)).map(e => e.id)).toEqual(['c1', 'c2', 'c3']);
    expect((await getThreadPage(db, '2026-10-20', 2, 'health')).map(e => e.id)).toEqual(['c1', 'c3']);
  });

  it('months include days with only words, except for one area', async () => {
    const db = openDb();
    await setDayNote(db, '2026-09-10', 'Flew home.');
    expect(await getThreadMonths(db, null)).toEqual(['2026-10', '2026-09', '2026-08']);
    expect(await getThreadMonths(db, 'health')).toEqual(['2026-10', '2026-08']);
  });

  it('getDayEntries reads one day in the order it was kept', async () => {
    expect((await getDayEntries(openDb(), '2026-10-18')).map(e => e.id)).toEqual(['c2', 'c1']);
  });

  it('reads a stretch of the year without the date it stops before', async () => {
    const db = openDb();
    await setDayNote(db, '2026-08-02', 'Moved house.');
    await setDayNote(db, '2026-10-18', 'Rain.');
    expect(await getNotesBetween(db, '2026-08-02', '2026-10-18')).toEqual({ '2026-08-02': 'Moved house.' });
    expect((await getEntriesBetween(db, '2026-08-02', '2026-10-18')).map(e => e.id)).toEqual(['c3']);
  });

  it('getThreadYears counts days with either a check-in or words, once each', async () => {
    const db = openDb();
    await setDayNote(db, '2026-10-18', 'Rain.');
    await setDayNote(db, '2025-12-31', 'Fireworks from the roof.');
    expect(await getThreadYears(db)).toEqual([{ year: 2026, days: 2 }, { year: 2025, days: 1 }]);
  });
});
