import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

let db: SQLiteDatabase | null = null;
let opening: Promise<SQLiteDatabase> | null = null;

export async function initDB(): Promise<SQLiteDatabase> {
  if (db) return db;
  opening ??= (async () => {
    const opened = await openDatabaseAsync('needle.db');
    await opened.execAsync('PRAGMA journal_mode = WAL;');
    await opened.execAsync('PRAGMA foreign_keys = ON;');
    db = opened;
    return opened;
  })();
  // A failed open must not be remembered, or trying again would only repeat it.
  opening.catch(() => {
    opening = null;
  });
  return opening;
}

export function getDB(): SQLiteDatabase {
  if (!db) throw new Error('DB not initialized. Call initDB() first.');
  return db;
}
