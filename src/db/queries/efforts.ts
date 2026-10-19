import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';
import type { AreaId, Effort } from '../types';

interface EffortRow {
  id: string;
  area_id: AreaId;
  full_text: string;
  small_text: string;
  smallest_text: string;
  default_time: string;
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

/** Archives the area's current active effort (if any), then inserts the new one. */
export async function createEffort(db: SQLiteDatabase, input: EffortInput): Promise<Effort> {
  const id = randomUUID();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'UPDATE efforts SET archived_at = ? WHERE area_id = ? AND archived_at IS NULL',
      [now, input.areaId],
    );
    await db.runAsync(
      `INSERT INTO efforts (id, area_id, full_text, small_text, smallest_text, default_time, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, input.areaId, input.fullText, input.smallText, input.smallestText, input.defaultTime, now],
    );
  });
  return { id, ...input, createdAt: now, archivedAt: null };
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
  };
  const sets: string[] = [];
  const params: string[] = [];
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
