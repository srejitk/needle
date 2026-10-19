import type { SQLiteDatabase } from 'expo-sqlite';
import type { Area, AreaId } from '../types';

interface AreaRow {
  id: AreaId;
  name: string;
  color: string;
  glyph: string;
  sort: number;
}

function rowToArea(row: AreaRow): Area {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    glyph: row.glyph,
    sort: row.sort,
  };
}

export async function getAreas(db: SQLiteDatabase): Promise<Area[]> {
  const rows = await db.getAllAsync<AreaRow>('SELECT * FROM areas ORDER BY sort ASC');
  return rows.map(rowToArea);
}
