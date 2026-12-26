import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';
import type { Photo } from '../types';

interface PhotoRow {
  id: string;
  checkin_id: string;
  file_name: string;
  thumb_name: string;
  width: number;
  height: number;
  sort: number;
  created_at: string;
}

function rowToPhoto(row: PhotoRow): Photo {
  return {
    id: row.id,
    checkinId: row.checkin_id,
    fileName: row.file_name,
    thumbName: row.thumb_name,
    width: row.width,
    height: row.height,
    sort: row.sort,
    createdAt: row.created_at,
  };
}

export interface PhotoInput {
  checkinId: string;
  fileName: string;
  thumbName: string;
  width: number;
  height: number;
  sort?: number;
}

export async function addPhoto(db: SQLiteDatabase, input: PhotoInput): Promise<Photo> {
  const id = randomUUID();
  const now = new Date().toISOString();
  const sort = input.sort ?? 0;
  await db.runAsync(
    `INSERT INTO photos (id, checkin_id, file_name, thumb_name, width, height, sort, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, input.checkinId, input.fileName, input.thumbName, input.width, input.height, sort, now],
  );
  return { id, ...input, sort, createdAt: now };
}

export async function getPhotosForCheckins(
  db: SQLiteDatabase,
  checkinIds: string[],
): Promise<Photo[]> {
  if (checkinIds.length === 0) return [];
  const placeholders = checkinIds.map(() => '?').join(',');
  const rows = await db.getAllAsync<PhotoRow>(
    `SELECT * FROM photos WHERE checkin_id IN (${placeholders}) ORDER BY checkin_id, sort ASC, created_at ASC`,
    checkinIds,
  );
  return rows.map(rowToPhoto);
}

/** The photos of every check-in from `fromDate` up to, not including, `beforeDate`. */
export async function getPhotosBetween(
  db: SQLiteDatabase,
  fromDate: string,
  beforeDate: string,
): Promise<Photo[]> {
  const rows = await db.getAllAsync<PhotoRow>(
    `SELECT p.* FROM photos p JOIN checkins c ON c.id = p.checkin_id
     WHERE c.log_date >= ? AND c.log_date < ?
     ORDER BY p.checkin_id, p.sort ASC, p.created_at ASC`,
    [fromDate, beforeDate],
  );
  return rows.map(rowToPhoto);
}

export async function setPhotoSort(db: SQLiteDatabase, id: string, sort: number): Promise<void> {
  await db.runAsync('UPDATE photos SET sort = ? WHERE id = ?', [sort, id]);
}

/** Removes the row only; the caller deletes the image files. */
export async function deletePhoto(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM photos WHERE id = ?', [id]);
}
