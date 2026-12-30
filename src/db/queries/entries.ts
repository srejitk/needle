import type { SQLiteDatabase } from 'expo-sqlite';
import type { AreaId, Entry, EntryContent, EntryKind, PhotoFile, VoiceNote } from '../types';

const PERSON = `(SELECT value FROM settings WHERE key = 'person_id')`;
const THREAD = `(SELECT value FROM settings WHERE key = 'thread_id')`;

interface EntryRow {
  id: string;
  log_date: string;
  kind: EntryKind;
  text: string | null;
  did: string | null;
  place: string | null;
  at: string | null;
  lat: number | null;
  lon: number | null;
  created_at: string;
  area_id: AreaId | null;
}

interface PhotoRow {
  id: string;
  entry_id: string;
  file_name: string;
  thumb_name: string;
  width: number;
  height: number;
}

interface VoiceRow {
  id: string;
  entry_id: string;
  file_name: string;
  seconds: number;
  peaks: string;
}

function parsePeaks(json: string): number[] {
  try {
    const peaks: unknown = JSON.parse(json);
    return Array.isArray(peaks) ? peaks.filter((p): p is number => typeof p === 'number') : [];
  } catch {
    return [];
  }
}

/** Everything on the thread, newest first. */
export async function getEntries(db: SQLiteDatabase): Promise<Entry[]> {
  const [entries, photos, voices] = await Promise.all([
    db.getAllAsync<EntryRow>(
      `SELECT e.id, e.log_date, e.kind, e.text, e.did, e.place, e.at, e.lat, e.lon, e.created_at, a.area_id
       FROM entries e LEFT JOIN entry_areas a ON a.entry_id = e.id AND a.person_id = ${PERSON}
       WHERE e.deleted_at IS NULL ORDER BY e.log_date DESC, e.created_at DESC, e.id`,
    ),
    db.getAllAsync<PhotoRow>(
      `SELECT id, entry_id, file_name, thumb_name, width, height FROM entry_photos
       WHERE deleted_at IS NULL ORDER BY entry_id, sort, created_at`,
    ),
    db.getAllAsync<VoiceRow>('SELECT id, entry_id, file_name, seconds, peaks FROM voice_notes WHERE deleted_at IS NULL'),
  ]);
  const photosOf = new Map<string, PhotoFile[]>();
  for (const p of photos) {
    const list = photosOf.get(p.entry_id) ?? [];
    list.push({ id: p.id, fileName: p.file_name, thumbName: p.thumb_name, width: p.width, height: p.height });
    photosOf.set(p.entry_id, list);
  }
  const voiceOf = new Map<string, VoiceNote>(
    voices.map(v => [v.entry_id, { id: v.id, fileName: v.file_name, seconds: v.seconds, peaks: parsePeaks(v.peaks) }]),
  );
  return entries.map(e => ({
    id: e.id,
    logDate: e.log_date,
    kind: e.kind,
    text: e.text,
    did: e.did,
    place: e.place,
    at: e.at,
    lat: e.lat,
    lon: e.lon,
    createdAt: e.created_at,
    areaId: e.area_id,
    photos: photosOf.get(e.id) ?? [],
    voice: voiceOf.get(e.id) ?? null,
  }));
}

/**
 * Makes the entry `id` hold exactly `content`, adding it if it is new. Photos and voice notes it no
 * longer has are marked, not deleted, so writing the older content again brings them back.
 */
export async function writeEntry(db: SQLiteDatabase, id: string, content: EntryContent, now = new Date().toISOString()): Promise<void> {
  const { logDate, kind, text, place, at, lat, lon, photos, voice } = content;
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO entries (id, thread_id, person_id, log_date, kind, text, place, at, lat, lon, created_at, updated_at)
       VALUES (?, ${THREAD}, ${PERSON}, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET log_date = excluded.log_date, kind = excluded.kind, text = excluded.text,
         place = excluded.place, at = excluded.at, lat = excluded.lat, lon = excluded.lon,
         updated_at = excluded.updated_at, deleted_at = NULL`,
      [id, logDate, kind, text, place, at, lat, lon, now, now],
    );
    await db.runAsync('UPDATE entry_photos SET deleted_at = ?, updated_at = ? WHERE entry_id = ? AND deleted_at IS NULL', [now, now, id]);
    for (const [sort, p] of photos.entries()) {
      await db.runAsync(
        `INSERT INTO entry_photos (id, entry_id, file_name, thumb_name, width, height, sort, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET sort = excluded.sort, updated_at = excluded.updated_at, deleted_at = NULL`,
        [p.id, id, p.fileName, p.thumbName, p.width, p.height, sort, now, now],
      );
    }
    await db.runAsync('UPDATE voice_notes SET deleted_at = ?, updated_at = ? WHERE entry_id = ? AND deleted_at IS NULL', [now, now, id]);
    if (voice) {
      await db.runAsync(
        `INSERT INTO voice_notes (id, entry_id, file_name, seconds, peaks, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET updated_at = excluded.updated_at, deleted_at = NULL`,
        [voice.id, id, voice.fileName, voice.seconds, JSON.stringify(voice.peaks), now, now],
      );
    }
  });
}

export async function setEntryKind(db: SQLiteDatabase, id: string, kind: EntryKind): Promise<void> {
  await db.runAsync('UPDATE entries SET kind = ?, updated_at = ? WHERE id = ?', [kind, new Date().toISOString(), id]);
}

/** Null takes the label off. */
export async function setEntryArea(db: SQLiteDatabase, id: string, areaId: AreaId | null): Promise<void> {
  await db.runAsync(
    `INSERT INTO entry_areas (entry_id, person_id, area_id, updated_at) VALUES (?, ${PERSON}, ?, ?)
     ON CONFLICT(entry_id, person_id) DO UPDATE SET area_id = excluded.area_id, updated_at = excluded.updated_at`,
    [id, areaId, new Date().toISOString()],
  );
}

/** Takes an entry off the thread. Only a marker, until `clearTakenOff`. */
export async function takeOffEntry(db: SQLiteDatabase, id: string): Promise<void> {
  const now = new Date().toISOString();
  await db.runAsync('UPDATE entries SET deleted_at = ?, updated_at = ? WHERE id = ?', [now, now, id]);
}

export async function putBackEntry(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('UPDATE entries SET deleted_at = NULL, updated_at = ? WHERE id = ?', [new Date().toISOString(), id]);
}

export interface LeftoverFiles {
  photos: string[];
  voice: string[];
}

/**
 * Empties what was taken off before `before` (an ISO time): the words go, from the tables of the
 * older Needle too, and only the markers stay. Returns the files that nothing on the thread uses.
 */
export async function clearTakenOff(db: SQLiteDatabase, before: string): Promise<LeftoverFiles> {
  const gone = 'SELECT id FROM entries WHERE deleted_at IS NOT NULL AND deleted_at < ?';
  const photos = await db.getAllAsync<{ id: string; file_name: string; thumb_name: string }>(
    `SELECT id, file_name, thumb_name FROM entry_photos WHERE file_name <> '' AND (deleted_at < ? OR entry_id IN (${gone}))`,
    [before, before],
  );
  const voice = await db.getAllAsync<{ id: string; file_name: string }>(
    `SELECT id, file_name FROM voice_notes WHERE file_name <> '' AND (deleted_at < ? OR entry_id IN (${gone}))`,
    [before, before],
  );
  await db.withTransactionAsync(async () => {
    for (const p of photos) {
      await db.runAsync("UPDATE entry_photos SET file_name = '', thumb_name = '', deleted_at = coalesce(deleted_at, ?) WHERE id = ?", [before, p.id]);
      await db.runAsync('DELETE FROM photos WHERE id = ?', [p.id]);
      await db.runAsync('DELETE FROM day_photos WHERE id = ?', [p.id]);
    }
    for (const v of voice) {
      await db.runAsync("UPDATE voice_notes SET file_name = '', peaks = '[]', deleted_at = coalesce(deleted_at, ?) WHERE id = ?", [before, v.id]);
    }
    await db.runAsync(`DELETE FROM checkins WHERE id IN (${gone})`, [before]);
    await db.runAsync(
      `DELETE FROM day_notes WHERE 'day-' || log_date || '-' || ${PERSON} IN (${gone})`,
      [before],
    );
    await db.runAsync(
      `UPDATE entries SET text = NULL, did = NULL, place = NULL, at = NULL, lat = NULL, lon = NULL
       WHERE deleted_at IS NOT NULL AND deleted_at < ?`,
      [before],
    );
  });
  return { photos: photos.flatMap(p => [p.file_name, p.thumb_name]), voice: voice.map(v => v.file_name) };
}
