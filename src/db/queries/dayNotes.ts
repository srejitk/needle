import type { SQLiteDatabase } from 'expo-sqlite';
import { THREAD_DAYS } from './checkins';

/** The person's own words for one day, or null when there are none. */
export async function getDayNote(db: SQLiteDatabase, logDate: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ note: string }>('SELECT note FROM day_notes WHERE log_date = ?', [logDate]);
  return row?.note ?? null;
}

/** Keeps a day's words. Null takes them off the day. */
export async function setDayNote(db: SQLiteDatabase, logDate: string, note: string | null): Promise<void> {
  if (note === null) {
    await db.runAsync('DELETE FROM day_notes WHERE log_date = ?', [logDate]);
    return;
  }
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO day_notes (log_date, note, created_at, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(log_date) DO UPDATE SET note = excluded.note, updated_at = excluded.updated_at`,
    [logDate, note, now, now],
  );
}

/** The words of the days `getThreadPage` returns for the same arguments, by day. */
export async function getThreadNotes(
  db: SQLiteDatabase,
  beforeDate: string,
  limitDays: number,
): Promise<Record<string, string>> {
  const rows = await db.getAllAsync<{ log_date: string; note: string }>(
    `SELECT log_date, note FROM day_notes WHERE log_date IN (${THREAD_DAYS})`,
    [beforeDate, limitDays],
  );
  return Object.fromEntries(rows.map(r => [r.log_date, r.note]));
}

/** The words of every day from `fromDate` up to, not including, `beforeDate`, by day. */
export async function getNotesBetween(
  db: SQLiteDatabase,
  fromDate: string,
  beforeDate: string,
): Promise<Record<string, string>> {
  const rows = await db.getAllAsync<{ log_date: string; note: string }>(
    'SELECT log_date, note FROM day_notes WHERE log_date >= ? AND log_date < ?',
    [fromDate, beforeDate],
  );
  return Object.fromEntries(rows.map(r => [r.log_date, r.note]));
}
