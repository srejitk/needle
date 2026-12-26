/** What a backup's needle.json holds: the tables as they are stored, photos by file name. */

export const BACKUP_FORMAT = 3;
export const MANIFEST_NAME = 'needle.json';
export const PHOTO_FOLDER = 'photos/';

type Value = string | number | null;
export type Row = Record<string, Value>;

type Check = (value: unknown) => boolean;
const text: Check = v => typeof v === 'string';
const textOrNull: Check = v => v === null || typeof v === 'string';
const number: Check = v => typeof v === 'number' && Number.isFinite(v);
const oneOf =
  (...allowed: string[]): Check =>
  v => typeof v === 'string' && allowed.includes(v);
const matching =
  (pattern: RegExp): Check =>
  v => typeof v === 'string' && pattern.test(v);
// Our own names only. A path in here could write outside the photos folder.
const photoName = matching(/^[\w-]+\.jpg$/);

/** Every backed-up table, parents before children, with the shape each column must have. */
export const TABLES = {
  efforts: {
    id: text,
    area_id: oneOf('health', 'work', 'love', 'money'),
    full_text: text,
    small_text: text,
    smallest_text: text,
    default_time: matching(/^\d{2}:\d{2}$/),
    created_at: text,
    archived_at: textOrNull,
    intent: textOrNull,
  },
  checkins: {
    id: text,
    effort_id: text,
    log_date: matching(/^\d{4}-\d{2}-\d{2}$/),
    size: oneOf('full', 'small', 'smallest'),
    note: textOrNull,
    created_at: text,
  },
  photos: {
    id: text,
    checkin_id: text,
    file_name: photoName,
    thumb_name: photoName,
    width: number,
    height: number,
    sort: number,
    created_at: text,
  },
  day_notes: {
    log_date: matching(/^\d{4}-\d{2}-\d{2}$/),
    note: text,
    created_at: text,
    updated_at: text,
  },
  day_photos: {
    id: text,
    log_date: matching(/^\d{4}-\d{2}-\d{2}$/),
    file_name: photoName,
    thumb_name: photoName,
    width: number,
    height: number,
    sort: number,
    created_at: text,
  },
  settings: { key: text, value: text },
} as const satisfies Record<string, Record<string, Check>>;

export type TableName = keyof typeof TABLES;
export const TABLE_NAMES = Object.keys(TABLES) as TableName[];

/** Tables a backup may lack because its format is older than they are. */
const ADDED_IN: Partial<Record<TableName, number>> = { day_notes: 2, day_photos: 3 };

export type Manifest = { format: number } & Record<TableName, Row[]>;

/** Reads and checks a manifest. Throws rather than letting a half-right one near the database. */
export function parseManifest(json: string): Manifest {
  const raw = JSON.parse(json) as Record<string, unknown> | null;
  if (typeof raw !== 'object' || raw === null || typeof raw.format !== 'number') {
    throw new Error('Not a Needle backup');
  }
  if (raw.format > BACKUP_FORMAT) throw new Error('This backup is from a newer Needle');
  const manifest = { format: raw.format } as Manifest;
  for (const table of TABLE_NAMES) {
    const rows = raw.format < (ADDED_IN[table] ?? 1) ? [] : raw[table];
    if (!Array.isArray(rows)) throw new Error(`The backup has no ${table}`);
    const columns = Object.entries(TABLES[table]) as [string, Check][];
    manifest[table] = rows.map((row: Record<string, unknown> | null) => {
      const clean: Row = {};
      for (const [column, check] of columns) {
        const value = row?.[column] ?? null;
        if (!check(value)) throw new Error(`The backup has a ${table} row with a bad ${column}`);
        clean[column] = value as Value;
      }
      return clean;
    });
  }
  return manifest;
}

/** The photo files a manifest speaks of. */
export function photoFiles(manifest: Pick<Manifest, 'photos' | 'day_photos'>): string[] {
  return [...manifest.photos, ...manifest.day_photos].flatMap(p => [String(p.file_name), String(p.thumb_name)]);
}
