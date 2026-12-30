import type { SQLiteDatabase } from 'expo-sqlite';
import { MIGRATIONS } from '../db/migrations';

/** A real SQLite database that answers like expo-sqlite, at the given version of Needle's own schema. */
export function openRealDb(version = MIGRATIONS.length): SQLiteDatabase {
  // Node's own SQLite, from Node 22.13.
  const { DatabaseSync } = jest.requireActual('node:sqlite');
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON');
  for (const m of MIGRATIONS) if (m.version <= version) for (const sql of m.up) sqlite.exec(sql);
  sqlite.exec(`PRAGMA user_version = ${version}`);
  const db = {
    databasePath: '/data/needle.db',
    execAsync: async (sql: string) => {
      // There is no file to copy here.
      if (!sql.startsWith('VACUUM INTO')) sqlite.exec(sql);
    },
    getAllAsync: async (sql: string, params: any[] = []) => sqlite.prepare(sql).all(...params).map((r: object) => ({ ...r })),
    getFirstAsync: async (sql: string, params: any[] = []) => sqlite.prepare(sql).get(...params) ?? null,
    runAsync: async (sql: string, params: any[] = []) => sqlite.prepare(sql).run(...params),
    withTransactionAsync: async (work: () => Promise<void>) => {
      sqlite.exec('BEGIN');
      try {
        await work();
        sqlite.exec('COMMIT');
      } catch (e) {
        sqlite.exec('ROLLBACK');
        throw e;
      }
    },
  };
  return db as unknown as SQLiteDatabase;
}

/** A small thread as the task-based Needle kept it: three check-ins, a day's words, and photos on both. */
export async function fillOldThread(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    INSERT INTO efforts (id, area_id, full_text, small_text, smallest_text, default_time, created_at)
      VALUES ('e1', 'health', 'Run', 'Walk for ten minutes', 'Shoes on', '07:00', 'x'),
             ('e2', 'love', 'Dinner', 'Call', 'A message', '19:00', 'x');
    INSERT INTO checkins VALUES
      ('c1', 'e1', '2026-12-01', 'small', 'Rain, and I liked it.', '2026-12-01T07:10:00.000Z'),
      ('c2', 'e2', '2026-12-01', 'smallest', NULL, '2026-12-01T19:10:00.000Z'),
      ('c3', 'e1', '2026-12-03', 'full', '  ', '2026-12-03T07:10:00.000Z');
    INSERT INTO photos VALUES ('p1', 'c1', 'p1.jpg', 'p1_t.jpg', 9, 8, 0, 'x');
    INSERT INTO day_notes VALUES ('2026-12-01', 'Snow by night.', '2026-12-01T20:00:00.000Z', '2026-12-02T20:00:00.000Z');
    INSERT INTO day_photos VALUES
      ('d1', '2026-12-01', 'd1.jpg', 'd1_t.jpg', 9, 8, 1, '2026-12-01T20:00:00.000Z'),
      ('d2', '2026-12-05', 'd2.jpg', 'd2_t.jpg', 9, 8, 0, '2026-12-05T20:00:00.000Z');
    UPDATE settings SET value = '1' WHERE key = 'onboarded';
  `);
}
