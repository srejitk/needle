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

export async function deleteCheckin(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM checkins WHERE id = ?', [id]);
}

export async function getCheckinById(db: SQLiteDatabase, id: string): Promise<Checkin | null> {
  const row = await db.getFirstAsync<CheckinRow>('SELECT * FROM checkins WHERE id = ?', [id]);
  return row ? rowToCheckin(row) : null;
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

/**
 * Check-ins for the `limitDays` most recent days that have any, strictly before
 * `beforeDate`, newest first. Pass tomorrow's date to include today.
 */
export async function getThreadPage(
  db: SQLiteDatabase,
  beforeDate: string,
  limitDays: number,
): Promise<ThreadEntry[]> {
  const rows = await db.getAllAsync<ThreadEntryRow>(
    `${THREAD_SELECT}
     WHERE c.log_date IN (
       SELECT DISTINCT log_date FROM checkins WHERE log_date < ?
       ORDER BY log_date DESC LIMIT ?
     )
     ORDER BY c.log_date DESC, c.created_at DESC`,
    [beforeDate, limitDays],
  );
  return rows.map(rowToThreadEntry);
}
