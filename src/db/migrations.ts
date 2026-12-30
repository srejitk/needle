import type { SQLiteDatabase } from 'expo-sqlite';
import { getDB, initDB } from './client';
import { CREATE_JOURNAL, MOVE_TO_JOURNAL, checkTheMove, saveSnapshot } from './journal';
import {
  CREATE_AREAS,
  CREATE_EFFORTS,
  CREATE_EFFORT_INDEXES,
  CREATE_CHECKINS,
  CREATE_CHECKIN_INDEXES,
  CREATE_PHOTOS,
  CREATE_PHOTO_INDEXES,
  CREATE_SETTINGS,
  ADD_EFFORT_INTENT,
  CREATE_DAY_NOTES,
  CREATE_DAY_PHOTOS,
  CREATE_DAY_PHOTO_INDEXES,
  SEED_AREAS,
  SEED_SETTINGS,
} from './schema';

interface Migration {
  version: number;
  up: string[];
  /** Runs before the transaction, and only when there is a database to upgrade. */
  before?: (db: SQLiteDatabase) => Promise<void>;
  /** Runs last inside the transaction. Throwing undoes this migration. */
  check?: (db: SQLiteDatabase) => Promise<void>;
}

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    up: [
      CREATE_AREAS,
      CREATE_EFFORTS,
      ...CREATE_EFFORT_INDEXES,
      CREATE_CHECKINS,
      ...CREATE_CHECKIN_INDEXES,
      CREATE_PHOTOS,
      ...CREATE_PHOTO_INDEXES,
      CREATE_SETTINGS,
      SEED_AREAS,
      SEED_SETTINGS,
    ],
  },
  {
    version: 2,
    up: [ADD_EFFORT_INTENT],
  },
  {
    version: 3,
    up: [CREATE_DAY_NOTES],
  },
  {
    version: 4,
    up: [CREATE_DAY_PHOTOS, ...CREATE_DAY_PHOTO_INDEXES],
  },
  {
    // The old tables stay as they were for two more releases.
    version: 5,
    before: saveSnapshot,
    up: [...CREATE_JOURNAL, ...MOVE_TO_JOURNAL],
    check: checkTheMove,
  },
];

async function getCurrentVersion(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  return row?.user_version ?? 0;
}

export async function runMigrations(db: SQLiteDatabase = getDB()): Promise<void> {
  const currentVersion = await getCurrentVersion(db);
  const pending = MIGRATIONS.filter(m => m.version > currentVersion);

  for (const m of pending) {
    if (currentVersion > 0) await m.before?.(db);
    await db.withTransactionAsync(async () => {
      for (const sql of m.up) {
        await db.execAsync(sql);
      }
      await m.check?.(db);
      // PRAGMA does not accept bound parameters; version is a trusted integer.
      await db.execAsync(`PRAGMA user_version = ${m.version}`);
    });
  }
}

let ready: Promise<SQLiteDatabase> | null = null;

/**
 * Opens the database with every migration done. The widget can get here first, in the background
 * just after an update, so the app and the widget share one run.
 */
export function openThread(): Promise<SQLiteDatabase> {
  ready ??= initDB().then(async db => {
    await runMigrations(db);
    return db;
  });
  ready.catch(() => {
    ready = null;
  });
  return ready;
}
