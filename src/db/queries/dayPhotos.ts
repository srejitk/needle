import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';
import type { DayPhoto } from '../types';
import { THREAD_DAYS } from './checkins';

interface DayPhotoRow {
  id: string;
  log_date: string;
  file_name: string;
  thumb_name: string;
  width: number;
  height: number;
  sort: number;
  created_at: string;
}

async function select(db: SQLiteDatabase, where: string, params: (string | number)[]): Promise<DayPhoto[]> {
  const rows = await db.getAllAsync<DayPhotoRow>(
    `SELECT * FROM day_photos WHERE ${where} ORDER BY log_date, sort ASC, created_at ASC`,
    params,
  );
  return rows.map(row => ({
    id: row.id,
    logDate: row.log_date,
    fileName: row.file_name,
    thumbName: row.thumb_name,
    width: row.width,
    height: row.height,
    sort: row.sort,
    createdAt: row.created_at,
  }));
}

/** The photos kept with a day itself, not with one of its check-ins. */
export function getDayPhotos(db: SQLiteDatabase, logDate: string): Promise<DayPhoto[]> {
  return select(db, 'log_date = ?', [logDate]);
}

/** The photos of the days `getThreadPage` returns for the same arguments. */
export function getThreadDayPhotos(db: SQLiteDatabase, beforeDate: string, limitDays: number): Promise<DayPhoto[]> {
  return select(db, `log_date IN (${THREAD_DAYS})`, [beforeDate, limitDays]);
}

/** The photos of every day from `fromDate` up to, not including, `beforeDate`. */
export function getDayPhotosBetween(db: SQLiteDatabase, fromDate: string, beforeDate: string): Promise<DayPhoto[]> {
  return select(db, 'log_date >= ? AND log_date < ?', [fromDate, beforeDate]);
}

export async function addDayPhoto(
  db: SQLiteDatabase,
  input: Pick<DayPhoto, 'logDate' | 'fileName' | 'thumbName' | 'width' | 'height' | 'sort'>,
): Promise<void> {
  await db.runAsync(
    `INSERT INTO day_photos (id, log_date, file_name, thumb_name, width, height, sort, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      randomUUID(),
      input.logDate,
      input.fileName,
      input.thumbName,
      input.width,
      input.height,
      input.sort,
      new Date().toISOString(),
    ],
  );
}

export async function setDayPhotoSort(db: SQLiteDatabase, id: string, sort: number): Promise<void> {
  await db.runAsync('UPDATE day_photos SET sort = ? WHERE id = ?', [sort, id]);
}

/** Removes the row only; the caller deletes the image files. */
export async function deleteDayPhoto(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM day_photos WHERE id = ?', [id]);
}
