import { deleteDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

/**
 * Migration 5: the journal. An entry comes first, and photos, a voice note and a label hang off it.
 *
 * Five things here are for a second phone, later: every row has a permanent id, an entry says who
 * made it and which thread it is on, every change has a time, taking something off leaves a marker
 * (`deleted_at`), and a label belongs to a person, not to the entry.
 */
const CREATE_ENTRIES = `
CREATE TABLE IF NOT EXISTS entries (
  id TEXT PRIMARY KEY,
  thread_id TEXT NOT NULL,
  person_id TEXT NOT NULL,
  log_date TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('entry','slow','hard')),
  text TEXT,
  did TEXT,
  place TEXT,
  at TEXT,
  lat REAL,
  lon REAL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
)`;

const CREATE_ENTRY_PHOTOS = `
CREATE TABLE IF NOT EXISTS entry_photos (
  id TEXT PRIMARY KEY,
  entry_id TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  thumb_name TEXT NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
)`;

const CREATE_VOICE_NOTES = `
CREATE TABLE IF NOT EXISTS voice_notes (
  id TEXT PRIMARY KEY,
  entry_id TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  seconds REAL NOT NULL,
  peaks TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
)`;

/** A null area is a label taken off again. */
const CREATE_ENTRY_AREAS = `
CREATE TABLE IF NOT EXISTS entry_areas (
  entry_id TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
  person_id TEXT NOT NULL,
  area_id TEXT REFERENCES areas(id),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (entry_id, person_id)
)`;

export const CREATE_JOURNAL = [
  CREATE_ENTRIES,
  'CREATE INDEX IF NOT EXISTS idx_entries_log_date ON entries(log_date)',
  CREATE_ENTRY_PHOTOS,
  'CREATE INDEX IF NOT EXISTS idx_entry_photos_entry ON entry_photos(entry_id)',
  CREATE_VOICE_NOTES,
  'CREATE INDEX IF NOT EXISTS idx_voice_notes_entry ON voice_notes(entry_id)',
  CREATE_ENTRY_AREAS,
];

/** Who writes on this phone, and the thread they write on. Kept with the settings, so a copy brings both back. */
const NAME_THE_THREAD = `
INSERT OR IGNORE INTO settings (key, value) VALUES
  ('person_id', lower(hex(randomblob(16)))),
  ('thread_id', lower(hex(randomblob(16))))`;

const PERSON = `(SELECT value FROM settings WHERE key = 'person_id')`;
const THREAD = `(SELECT value FROM settings WHERE key = 'thread_id')`;
/** The id of the entry that a day's own words and photos become. */
const DAY_ENTRY = `'day-' || log_date || '-' || ${PERSON}`;

/**
 * Turns everything from before the journal into entries. A check-in keeps its id, its photos keep
 * theirs, and a day's own words and photos become one entry. Reads the old tables and never changes
 * them. Also run on a copy made by an older Needle.
 */
export const MOVE_TO_JOURNAL = [
  NAME_THE_THREAD,
  `INSERT INTO entries (id, thread_id, person_id, log_date, kind, text, did, created_at, updated_at)
   SELECT c.id, ${THREAD}, ${PERSON}, c.log_date, 'entry', nullif(trim(c.note), ''),
     CASE c.size WHEN 'full' THEN e.full_text WHEN 'small' THEN e.small_text ELSE e.smallest_text END,
     c.created_at, c.created_at
   FROM checkins c JOIN efforts e ON e.id = c.effort_id`,
  `INSERT INTO entry_areas (entry_id, person_id, area_id, updated_at)
   SELECT c.id, ${PERSON}, e.area_id, c.created_at FROM checkins c JOIN efforts e ON e.id = c.effort_id`,
  `INSERT INTO entry_photos (id, entry_id, file_name, thumb_name, width, height, sort, created_at, updated_at)
   SELECT id, checkin_id, file_name, thumb_name, width, height, sort, created_at, created_at FROM photos`,
  `INSERT INTO entries (id, thread_id, person_id, log_date, kind, text, created_at, updated_at)
   SELECT ${DAY_ENTRY}, ${THREAD}, ${PERSON}, log_date, 'entry', max(note), min(created_at), max(updated_at)
   FROM (
     SELECT log_date, note, created_at, updated_at FROM day_notes
     UNION ALL SELECT log_date, NULL, created_at, created_at FROM day_photos
   ) GROUP BY log_date`,
  `INSERT INTO entry_photos (id, entry_id, file_name, thumb_name, width, height, sort, created_at, updated_at)
   SELECT id, ${DAY_ENTRY}, file_name, thumb_name, width, height, sort, created_at, created_at FROM day_photos`,
  // Reminders were on before anyone was asked. Only someone who finished the old first run said yes.
  `UPDATE settings SET value = '0' WHERE key = 'reminders_on'
     AND NOT EXISTS (SELECT 1 FROM settings WHERE key = 'onboarded' AND value = '1')`,
  `INSERT OR IGNORE INTO settings (key, value)
   SELECT 'reminder_asked', '1' FROM settings WHERE key = 'onboarded' AND value = '1'`,
];

/** What is in the old tables that should be in the new ones, and what is. */
const COUNTS = `
SELECT
  (SELECT count(*) FROM checkins)
    + (SELECT count(*) FROM (SELECT log_date FROM day_notes UNION SELECT log_date FROM day_photos)) AS days,
  (SELECT count(*) FROM entries) AS entries,
  (SELECT count(*) FROM photos) + (SELECT count(*) FROM day_photos) AS photos,
  (SELECT count(*) FROM entry_photos) AS entry_photos,
  (SELECT count(*) FROM checkins WHERE trim(coalesce(note, '')) <> '') + (SELECT count(*) FROM day_notes) AS words,
  (SELECT count(*) FROM entries WHERE text IS NOT NULL) AS entry_words`;

/** Throws when anything was left behind, so the transaction around it puts everything back. */
export async function checkTheMove(db: SQLiteDatabase): Promise<void> {
  const n = await db.getFirstAsync<Record<'days' | 'entries' | 'photos' | 'entry_photos' | 'words' | 'entry_words', number>>(COUNTS);
  if (!n || n.days !== n.entries || n.photos !== n.entry_photos || n.words !== n.entry_words) {
    throw new Error(`Not everything moved into the journal: ${JSON.stringify(n)}`);
  }
}

/** The whole database as it was before the move, beside the real one. */
export const SNAPSHOT_NAME = 'needle-before-journal.db';
const SNAPSHOT_DAYS = 30;

export async function dropSnapshot(): Promise<void> {
  // Throws when there is none, which is what we want anyway.
  await deleteDatabaseAsync(SNAPSHOT_NAME).catch(() => {});
}

/** Can't run inside a transaction. An older try may have left half a file, so that goes first. */
export async function saveSnapshot(db: SQLiteDatabase): Promise<void> {
  await dropSnapshot();
  const path = db.databasePath.replace(/[^/]*$/, SNAPSHOT_NAME).replace(/'/g, "''");
  await db.execAsync(`VACUUM INTO '${path}'`);
  await db.runAsync("INSERT OR REPLACE INTO settings (key, value) VALUES ('snapshot_at', ?)", [new Date().toISOString()]);
}

/** After a month of the journal the snapshot has done its work, and it holds words they may since have taken off. */
export async function retireSnapshot(db: SQLiteDatabase, now: Date = new Date()): Promise<void> {
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'snapshot_at'");
  if (!row || now.getTime() - Date.parse(row.value) < SNAPSHOT_DAYS * 86_400_000) return;
  await dropSnapshot();
  await db.runAsync("DELETE FROM settings WHERE key = 'snapshot_at'");
}
