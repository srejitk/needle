export const CREATE_AREAS = `
CREATE TABLE IF NOT EXISTS areas (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  color TEXT NOT NULL,
  glyph TEXT NOT NULL,
  sort INTEGER NOT NULL
)`;

export const CREATE_EFFORTS = `
CREATE TABLE IF NOT EXISTS efforts (
  id TEXT PRIMARY KEY,
  area_id TEXT NOT NULL REFERENCES areas(id),
  full_text TEXT NOT NULL,
  small_text TEXT NOT NULL,
  smallest_text TEXT NOT NULL,
  default_time TEXT NOT NULL,
  created_at TEXT NOT NULL,
  archived_at TEXT
)`;

// One active effort per area.
export const CREATE_EFFORT_INDEXES = [
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_efforts_one_active_per_area
   ON efforts(area_id) WHERE archived_at IS NULL`,
];

export const CREATE_CHECKINS = `
CREATE TABLE IF NOT EXISTS checkins (
  id TEXT PRIMARY KEY,
  effort_id TEXT NOT NULL REFERENCES efforts(id),
  log_date TEXT NOT NULL,
  size TEXT NOT NULL CHECK (size IN ('full','small','smallest')),
  note TEXT,
  created_at TEXT NOT NULL,
  UNIQUE (effort_id, log_date)
)`;

export const CREATE_CHECKIN_INDEXES = [
  'CREATE INDEX IF NOT EXISTS idx_checkins_log_date ON checkins(log_date)',
];

export const CREATE_PHOTOS = `
CREATE TABLE IF NOT EXISTS photos (
  id TEXT PRIMARY KEY,
  checkin_id TEXT NOT NULL REFERENCES checkins(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  thumb_name TEXT NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
)`;

export const CREATE_PHOTO_INDEXES = [
  'CREATE INDEX IF NOT EXISTS idx_photos_checkin ON photos(checkin_id)',
];

export const CREATE_SETTINGS = `
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
)`;

export const SEED_AREAS = `
INSERT OR IGNORE INTO areas (id, name, color, glyph, sort) VALUES
  ('health', 'Health', '#86A08A', 'leaf', 1),
  ('work', 'Work', '#6E8196', 'rounded-square', 2),
  ('love', 'Love', '#C08A86', 'circle', 3),
  ('money', 'Money', '#C2A36B', 'diamond', 4)`;

export const SEED_SETTINGS = `
INSERT OR IGNORE INTO settings (key, value) VALUES
  ('work_start', '09:00'),
  ('work_end', '18:00'),
  ('reminders_on', '1'),
  ('onboarded', '0')`;

// Migration 3: the person's own words for a day, tied to no effort.
export const CREATE_DAY_NOTES = `
CREATE TABLE IF NOT EXISTS day_notes (
  log_date TEXT PRIMARY KEY,
  note TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
)`;

// Migration 4: photos kept with a day itself, tied to no check-in.
export const CREATE_DAY_PHOTOS = `
CREATE TABLE IF NOT EXISTS day_photos (
  id TEXT PRIMARY KEY,
  log_date TEXT NOT NULL,
  file_name TEXT NOT NULL,
  thumb_name TEXT NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
)`;

export const CREATE_DAY_PHOTO_INDEXES = [
  'CREATE INDEX IF NOT EXISTS idx_day_photos_log_date ON day_photos(log_date)',
];

// Migration 2: the "what do you want to keep moving?" answer from onboarding.
export const ADD_EFFORT_INTENT = 'ALTER TABLE efforts ADD COLUMN intent TEXT';
