import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';
import type { AreaId, Effort } from '../types';
import { moveCheckinToEffort } from './checkins';

interface EffortRow {
  id: string;
  area_id: AreaId;
  full_text: string;
  small_text: string;
  smallest_text: string;
  default_time: string;
  intent: string | null;
  created_at: string;
  archived_at: string | null;
}

function rowToEffort(row: EffortRow): Effort {
  return {
    id: row.id,
    areaId: row.area_id,
    fullText: row.full_text,
    smallText: row.small_text,
    smallestText: row.smallest_text,
    defaultTime: row.default_time,
    intent: row.intent ?? null,
    createdAt: row.created_at,
    archivedAt: row.archived_at ?? null,
  };
}

export interface EffortInput {
  areaId: AreaId;
  fullText: string;
  smallText: string;
  smallestText: string;
  defaultTime: string;
  /** What the person wants to keep moving in this area. */
  intent?: string | null;
}

export async function getActiveEfforts(db: SQLiteDatabase): Promise<Effort[]> {
  const rows = await db.getAllAsync<EffortRow>(
    'SELECT * FROM efforts WHERE archived_at IS NULL ORDER BY default_time ASC, created_at ASC',
  );
  return rows.map(rowToEffort);
}

export async function getEffortById(db: SQLiteDatabase, id: string): Promise<Effort | null> {
  const row = await db.getFirstAsync<EffortRow>('SELECT * FROM efforts WHERE id = ?', [id]);
  return row ? rowToEffort(row) : null;
}

/**
 * Archives the area's current active effort (if any), then inserts the new one.
 * Opens no transaction of its own, so callers can group several efforts in one.
 */
export async function replaceEffort(db: SQLiteDatabase, input: EffortInput): Promise<Effort> {
  const id = randomUUID();
  const now = new Date().toISOString();
  const intent = input.intent ?? null;
  await db.runAsync(
    'UPDATE efforts SET archived_at = ? WHERE area_id = ? AND archived_at IS NULL',
    [now, input.areaId],
  );
  await db.runAsync(
    `INSERT INTO efforts (id, area_id, full_text, small_text, smallest_text, default_time, created_at, intent)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, input.areaId, input.fullText, input.smallText, input.smallestText, input.defaultTime, now, intent],
  );
  return { id, ...input, intent, createdAt: now, archivedAt: null };
}

/** Archives the area's current active effort (if any), then inserts the new one, atomically. */
export async function createEffort(db: SQLiteDatabase, input: EffortInput): Promise<Effort> {
  let created: Effort | undefined;
  await db.withTransactionAsync(async () => {
    created = await replaceEffort(db, input);
  });
  if (!created) throw new Error('createEffort: transaction did not complete');
  return created;
}

/**
 * Like `createEffort`, for editing: replaces the area's active effort, and moves `logDate`'s
 * check-in (if the old effort has one) to the new effort in the same transaction. Earlier
 * days stay on the archived effort, so the thread keeps the words they were written with.
 */
export async function replaceEffortKeepingDay(
  db: SQLiteDatabase,
  input: EffortInput,
  logDate: string,
): Promise<Effort> {
  let created: Effort | undefined;
  await db.withTransactionAsync(async () => {
    const previous = await db.getFirstAsync<{ id: string }>(
      'SELECT id FROM efforts WHERE area_id = ? AND archived_at IS NULL',
      [input.areaId],
    );
    created = await replaceEffort(db, input);
    if (previous) await moveCheckinToEffort(db, previous.id, created.id, logDate);
  });
  if (!created) throw new Error('replaceEffortKeepingDay: transaction did not complete');
  return created;
}

export async function updateEffort(
  db: SQLiteDatabase,
  id: string,
  fields: Partial<Omit<EffortInput, 'areaId'>>,
): Promise<void> {
  const columns: Record<string, string> = {
    fullText: 'full_text',
    smallText: 'small_text',
    smallestText: 'smallest_text',
    defaultTime: 'default_time',
    intent: 'intent',
  };
  const sets: string[] = [];
  const params: (string | null)[] = [];
  for (const [key, column] of Object.entries(columns)) {
    const value = fields[key as keyof typeof fields];
    if (value !== undefined) {
      sets.push(`${column} = ?`);
      params.push(value);
    }
  }
  if (sets.length === 0) return;
  await db.runAsync(`UPDATE efforts SET ${sets.join(', ')} WHERE id = ?`, [...params, id]);
}

export async function archiveEffort(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('UPDATE efforts SET archived_at = ? WHERE id = ? AND archived_at IS NULL', [
    new Date().toISOString(),
    id,
  ]);
}
