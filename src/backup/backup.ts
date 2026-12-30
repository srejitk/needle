import { Directory, File, FileMode, Paths, type FileHandle } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';
import { MOVE_TO_JOURNAL } from '../db/journal';
import { PHONE_KEYS } from '../db/queries/settings';
import { todayString } from '../logic/dates';
import { PHOTOS_DIR } from '../photos/photoUri';
import { VOICE_DIR } from '../voice/voiceFiles';
import {
  BACKUP_FORMAT,
  JOURNAL_FORMAT,
  MANIFEST_NAME,
  PHOTO_FOLDER,
  TABLES,
  TABLE_NAMES,
  VOICE_FOLDER,
  countKept,
  parseManifest,
  photoFiles,
  voiceFiles,
  type Manifest,
  type Row,
  type TableName,
} from './manifest';
import { oneAtATime } from './oneAtATime';
import { ZipWriter, readZipEntries, readZipEntry, type ByteSource } from './zip';

const WORK_DIR = 'backup';
const INCOMING_DIR = 'photos-incoming';

/** An empty folder in the cache for this run, clearing what an earlier one left. */
function workFolder(): Directory {
  const folder = new Directory(Paths.cache, WORK_DIR);
  if (folder.exists) folder.delete();
  folder.create({ intermediates: true });
  return folder;
}

/** What was taken off stays out of a copy, so bringing one back can't bring it back too. */
const GONE = 'SELECT id FROM entries WHERE deleted_at IS NOT NULL';
const GONE_PHOTOS = `SELECT id FROM entry_photos WHERE deleted_at IS NOT NULL OR entry_id IN (${GONE})`;
const GONE_DAY = `'day-' || log_date || '-' || (SELECT value FROM settings WHERE key = 'person_id') IN (${GONE})`;
const STILL_KEPT: Partial<Record<TableName, string>> = {
  checkins: `WHERE id NOT IN (${GONE})`,
  photos: `WHERE id NOT IN (${GONE_PHOTOS}) AND checkin_id NOT IN (${GONE})`,
  day_notes: `WHERE NOT ${GONE_DAY}`,
  day_photos: `WHERE id NOT IN (${GONE_PHOTOS})`,
  entries: 'WHERE deleted_at IS NULL',
  entry_photos: 'WHERE deleted_at IS NULL AND entry_id IN (SELECT id FROM entries WHERE deleted_at IS NULL)',
  voice_notes: 'WHERE deleted_at IS NULL AND entry_id IN (SELECT id FROM entries WHERE deleted_at IS NULL)',
  entry_areas: 'WHERE entry_id IN (SELECT id FROM entries WHERE deleted_at IS NULL)',
};

async function readTables(db: SQLiteDatabase): Promise<Manifest> {
  const manifest = { format: BACKUP_FORMAT } as Manifest;
  for (const table of TABLE_NAMES) {
    manifest[table] = await db.getAllAsync<Row>(
      `SELECT ${Object.keys(TABLES[table]).join(', ')} FROM ${table} ${STILL_KEPT[table] ?? ''}`,
    );
  }
  // Which folder this phone copies to means nothing on another one.
  manifest.settings = manifest.settings.filter(row => !PHONE_KEYS.includes(String(row.key)));
  return manifest;
}

/** Whether there is anything a copy would keep. */
export async function hasAnythingKept(db: SQLiteDatabase): Promise<boolean> {
  const row = await db.getFirstAsync<{ found: number }>(
    'SELECT EXISTS (SELECT 1 FROM entries WHERE deleted_at IS NULL) AS found',
  );
  return row?.found === 1;
}

/** Writes everything into `file`, which must exist and be empty. */
export async function writeBackup(db: SQLiteDatabase, file: File): Promise<void> {
  const handle = file.open(FileMode.WriteOnly);
  try {
    const zip = new ZipWriter({ write: async bytes => handle.writeBytes(bytes) });
    const manifest = await readTables(db);
    await zip.add(MANIFEST_NAME, new TextEncoder().encode(JSON.stringify(manifest)));
    for (const name of photoFiles(manifest)) {
      const photo = new File(Paths.document, PHOTOS_DIR, name);
      // A lost picture should not cost them the rest of the thread.
      if (photo.exists) await zip.add(PHOTO_FOLDER + name, await photo.bytes());
    }
    for (const name of voiceFiles(manifest)) {
      const voice = new File(Paths.document, VOICE_DIR, name);
      if (voice.exists) await zip.add(VOICE_FOLDER + name, await voice.bytes());
    }
    await zip.finish();
  } finally {
    handle.close();
  }
}

/** Writes everything into one zip and hands it to the share sheet, to save wherever they like. */
export async function exportBackup(db: SQLiteDatabase): Promise<void> {
  const file = new File(workFolder(), `needle-${todayString()}.zip`);
  file.create();
  await oneAtATime(() => writeBackup(db, file));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/zip', dialogTitle: 'Save your thread' });
}

export interface ReadyBackup {
  /** How many entries it holds. */
  entries: number;
  /** Replaces everything in the app with the backup. */
  restore: (db: SQLiteDatabase) => Promise<void>;
  discard: () => void;
}

function sourceOf(handle: FileHandle): ByteSource {
  return {
    size: handle.size ?? 0,
    read: (offset, length) => {
      handle.offset = offset;
      return handle.readBytes(length);
    },
  };
}

async function writeTables(db: SQLiteDatabase, manifest: Manifest): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const table of [...TABLE_NAMES].reverse()) {
      if (table === 'settings') {
        await db.runAsync(`DELETE FROM settings WHERE key NOT IN (${PHONE_KEYS.map(() => '?').join(', ')})`, PHONE_KEYS);
      } else await db.runAsync(`DELETE FROM ${table}`);
    }
    for (const table of TABLE_NAMES) {
      const columns = Object.keys(TABLES[table]);
      const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`;
      const rows = manifest[table].filter(row => table !== 'settings' || !PHONE_KEYS.includes(String(row.key)));
      for (const row of rows) await db.runAsync(sql, columns.map(c => row[c]));
    }
    if (manifest.format < JOURNAL_FORMAT) for (const sql of MOVE_TO_JOURNAL) await db.execAsync(sql);
  });
}

/**
 * Lets the person pick a backup and reads all of it, touching nothing yet: a damaged file fails
 * here, before anything is replaced. Resolves to null when they cancel.
 */
export async function openBackup(): Promise<ReadyBackup | null> {
  const picked = await File.pickFileAsync({ mimeTypes: ['application/zip', 'application/octet-stream'] });
  if (picked.canceled) return null;

  const incoming = new Directory(Paths.document, INCOMING_DIR);
  if (incoming.exists) incoming.delete();
  incoming.create({ intermediates: true });
  // A copy of our own: a file from a cloud drive can't be read out of order.
  const copy = new File(workFolder(), 'incoming.zip');
  const discard = (): void => {
    if (incoming.exists) incoming.delete();
    if (copy.exists) copy.delete();
  };

  try {
    await picked.result.copy(copy);
    const handle = copy.open(FileMode.ReadOnly);
    try {
      const source = sourceOf(handle);
      const entries = await readZipEntries(source);
      const manifestEntry = entries.get(MANIFEST_NAME);
      if (!manifestEntry) throw new Error('Not a Needle backup');
      const manifest = parseManifest(new TextDecoder().decode(await readZipEntry(source, manifestEntry)));
      const folders = [
        { dir: PHOTOS_DIR, prefix: PHOTO_FOLDER, names: photoFiles(manifest) },
        { dir: VOICE_DIR, prefix: VOICE_FOLDER, names: voiceFiles(manifest) },
      ];
      const arrived = new Set<string>();
      for (const { prefix, names } of folders) {
        for (const name of names) {
          const entry = entries.get(prefix + name);
          if (!entry) continue;
          const file = new File(incoming, name);
          file.create({ overwrite: true });
          await file.write(await readZipEntry(source, entry));
          arrived.add(name);
        }
      }
      return {
        entries: countKept(manifest),
        discard,
        restore: db => oneAtATime(async () => {
          const places = folders.map(({ dir, names }) => {
            const folder = new Directory(Paths.document, dir);
            if (!folder.exists) folder.create({ intermediates: true });
            return { folder, names, before: folder.list().map(f => f.name) };
          });
          // Files first: names are unique, so until the tables change these are only spare files.
          for (const { folder, names } of places) {
            for (const name of names) {
              if (arrived.has(name)) await new File(incoming, name).move(new File(folder, name), { overwrite: true });
            }
          }
          await writeTables(db, manifest);
          for (const { folder, names, before } of places) {
            const wanted = new Set(names);
            for (const name of before) if (!wanted.has(name)) new File(folder, name).delete();
          }
          discard();
        }),
      };
    } finally {
      handle.close();
    }
  } catch (e) {
    discard();
    throw e;
  }
}
