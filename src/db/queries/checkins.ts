import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';
import type { AreaId, Checkin, Size, ThreadEntry } from '../types';

interface CheckinRow {
  id: string;
  effort_id: string;
  log_date: string;
  size: Size;
  note: string | null;
  created_at: string;
}

interface ThreadEntryRow extends CheckinRow {
  area_id: AreaId;
  area_name: string;
  area_color: string;
  full_text: string;
  small_text: string;
  smallest_text: string;
}

function rowToCheckin(row: CheckinRow): Checkin {
  return {
    id: row.id,
    effortId: row.effort_id,
    logDate: row.log_date,
    size: row.size,
    note: row.note ?? null,
    createdAt: row.created_at,
  };
}

function rowToThreadEntry(row: ThreadEntryRow): ThreadEntry {
  return {
    ...rowToCheckin(row),
    areaId: row.area_id,
    areaName: row.area_name,
    areaColor: row.area_color,
    fullText: row.full_text,
    smallText: row.small_text,
    smallestText: row.smallest_text,
  };
}

/** Inserts or, if the effort already moved on that date, replaces size and note. */
export async function upsertCheckin(
  db: SQLiteDatabase,
  effortId: string,
  logDate: string,
  size: Size,
  note: string | null,
): Promise<Checkin> {
  await db.runAsync(
    `INSERT INTO checkins (id, effort_id, log_date, size, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(effort_id, log_date) DO UPDATE SET size = excluded.size, note = excluded.note`,
    [randomUUID(), effortId, logDate, size, note, new Date().toISOString()],
  );
  const row = await db.getFirstAsync<CheckinRow>(
    'SELECT * FROM checkins WHERE effort_id = ? AND log_date = ?',
    [effortId, logDate],
  );
  return rowToCheckin(row!);
}

/**
 * Points one day's check-in at another effort, so the day stays "moved" after an effort is
 * replaced. Only `logDate` moves; earlier days keep reading the old effort's words. Photos hang
 * off the check-in id, so they follow without being touched.
 */
export async function moveCheckinToEffort(
  db: SQLiteDatabase,
  fromEffortId: string,
  toEffortId: string,
  logDate: string,
): Promise<void> {
  await db.runAsync('UPDATE checkins SET effort_id = ? WHERE effort_id = ? AND log_date = ?', [
    toEffortId,
    fromEffortId,
    logDate,
  ]);
}

export async function deleteCheckin(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM checkins WHERE id = ?', [id]);
}

export async function getCheckinById(db: SQLiteDatabase, id: string): Promise<Checkin | null> {
  const row = await db.getFirstAsync<CheckinRow>('SELECT * FROM checkins WHERE id = ?', [id]);
  return row ? rowToCheckin(row) : null;
}

/** The check-in an effort has on one date, if any. */
export async function getCheckinForEffortOn(
  db: SQLiteDatabase,
  effortId: string,
  logDate: string,
): Promise<Checkin | null> {
  const row = await db.getFirstAsync<CheckinRow>(
    'SELECT * FROM checkins WHERE effort_id = ? AND log_date = ?',
    [effortId, logDate],
  );
  return row ? rowToCheckin(row) : null;
}

/** Which areas moved on which day, from `fromDate` on. */
export async function getMovedSince(
  db: SQLiteDatabase,
  fromDate: string,
): Promise<{ logDate: string; areaId: AreaId }[]> {
  const rows = await db.getAllAsync<{ log_date: string; area_id: AreaId }>(
    'SELECT DISTINCT c.log_date, e.area_id FROM checkins c JOIN efforts e ON e.id = c.effort_id WHERE c.log_date >= ?',
    [fromDate],
  );
  return rows.map(r => ({ logDate: r.log_date, areaId: r.area_id }));
}

/** Every day with a check-in, the person's own words, or photos of its own. */
const KEPT_DAYS = `SELECT log_date FROM checkins UNION SELECT log_date FROM day_notes UNION SELECT log_date FROM day_photos`;

/** The months with something on them ('YYYY-MM'), newest first, for one area or all of them. */
export async function getThreadMonths(db: SQLiteDatabase, areaId: AreaId | null): Promise<string[]> {
  const rows = await db.getAllAsync<{ month: string }>(
    `SELECT DISTINCT substr(c.log_date, 1, 7) AS month
     FROM checkins c JOIN efforts e ON e.id = c.effort_id
     ${areaId ? 'WHERE e.area_id = ?' : 'UNION SELECT substr(log_date, 1, 7) FROM day_notes'}
     ORDER BY month DESC`,
    areaId ? [areaId] : [],
  );
  return rows.map(r => r.month);
}

export async function getCheckinsForDate(db: SQLiteDatabase, logDate: string): Promise<Checkin[]> {
  const rows = await db.getAllAsync<CheckinRow>(
    'SELECT * FROM checkins WHERE log_date = ? ORDER BY created_at ASC',
    [logDate],
  );
  return rows.map(rowToCheckin);
}

export async function countCheckinsOn(db: SQLiteDatabase, logDate: string): Promise<number> {
  const row = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM checkins WHERE log_date = ?',
    [logDate],
  );
  return row?.n ?? 0;
}

/** True when any check-in exists on a date strictly before `logDate`. */
export async function hasCheckinsBefore(db: SQLiteDatabase, logDate: string): Promise<boolean> {
  const row = await db.getFirstAsync<{ found: number }>(
    'SELECT 1 AS found FROM checkins WHERE log_date < ? LIMIT 1',
    [logDate],
  );
  return row != null;
}

const THREAD_SELECT = `SELECT c.*, e.area_id, e.full_text, e.small_text, e.smallest_text,
            a.name AS area_name, a.color AS area_color
     FROM checkins c
     JOIN efforts e ON e.id = c.effort_id
     JOIN areas a ON a.id = e.area_id`;

/** One check-in with its effort and area, for A memory. */
export async function getThreadEntry(db: SQLiteDatabase, id: string): Promise<ThreadEntry | null> {
  const row = await db.getFirstAsync<ThreadEntryRow>(`${THREAD_SELECT} WHERE c.id = ?`, [id]);
  return row ? rowToThreadEntry(row) : null;
}

/** Everything on the thread from `fromDate` up to, not including, `beforeDate`, oldest first. */
export async function getEntriesBetween(
  db: SQLiteDatabase,
  fromDate: string,
  beforeDate: string,
): Promise<ThreadEntry[]> {
  const rows = await db.getAllAsync<ThreadEntryRow>(
    `${THREAD_SELECT}
     WHERE c.log_date >= ? AND c.log_date < ?
     ORDER BY c.log_date ASC, c.created_at ASC`,
    [fromDate, beforeDate],
  );
  return rows.map(rowToThreadEntry);
}

/** One day's check-ins with their efforts and areas, in the order they were kept. */
export async function getDayEntries(db: SQLiteDatabase, logDate: string): Promise<ThreadEntry[]> {
  const rows = await db.getAllAsync<ThreadEntryRow>(
    `${THREAD_SELECT} WHERE c.log_date = ? ORDER BY c.created_at ASC`,
    [logDate],
  );
  return rows.map(rowToThreadEntry);
}

/** The years with something on them, newest first, and how many days each one has. */
export async function getThreadYears(db: SQLiteDatabase): Promise<{ year: number; days: number }[]> {
  const rows = await db.getAllAsync<{ year: string; days: number }>(
    `SELECT substr(log_date, 1, 4) AS year, COUNT(*) AS days
     FROM (${KEPT_DAYS})
     GROUP BY year ORDER BY year DESC`,
  );
  return rows.map(r => ({ year: Number(r.year), days: r.days }));
}

/** The most recent days with anything on them. Takes a date to stop before, and how many. */
export const THREAD_DAYS = `SELECT log_date
       FROM (${KEPT_DAYS})
       WHERE log_date < ? ORDER BY log_date DESC LIMIT ?`;

const THREAD_AREA_DAYS = `SELECT DISTINCT d.log_date
       FROM checkins d JOIN efforts f ON f.id = d.effort_id
       WHERE d.log_date < ? AND f.area_id = ? ORDER BY d.log_date DESC LIMIT ?`;

/**
 * Check-ins for the `limitDays` most recent days that have anything on them, strictly before
 * `beforeDate`, newest first. Pass tomorrow's date to include today, and an area to see only its days.
 */
export async function getThreadPage(
  db: SQLiteDatabase,
  beforeDate: string,
  limitDays: number,
  areaId: AreaId | null = null,
): Promise<ThreadEntry[]> {
  const rows = await db.getAllAsync<ThreadEntryRow>(
    `${THREAD_SELECT}
     WHERE c.log_date IN (
       ${areaId ? THREAD_AREA_DAYS : THREAD_DAYS}
     ) ${areaId ? 'AND e.area_id = ?' : ''}
     ORDER BY c.log_date DESC, c.created_at DESC`,
    areaId ? [beforeDate, areaId, limitDays, areaId] : [beforeDate, limitDays],
  );
  return rows.map(rowToThreadEntry);
}
