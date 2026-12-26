import type { SQLiteDatabase } from 'expo-sqlite';
import { MIGRATIONS } from '../../db/migrations';
import { getThreadYears } from '../../db/queries/checkins';
import { getDayNote } from '../../db/queries/dayNotes';
import { getDayPhotosBetween, getThreadDayPhotos } from '../../db/queries/dayPhotos';
import { deletePhotoFiles, storePhotos } from '../../photos/storePhotos';
import { keepDay } from '../keepDay';

// Node's own SQLite; the project carries no Node types.
const { DatabaseSync } = jest.requireActual('node:sqlite');

let mockId = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `id-${++mockId}` }));
jest.mock('../../db/client', () => ({ getDB: jest.fn() }));
jest.mock('../../photos/storePhotos', () => ({
  storePhotos: jest.fn(async (images: { uri: string }[]) =>
    images.map(({ uri }) => ({ id: uri, fileName: `${uri}.jpg`, thumbName: `${uri}_t.jpg`, width: 4, height: 3 })),
  ),
  deletePhotoFiles: jest.fn(),
}));

const DAY = '2026-06-06';
const picked = (uri: string) => ({ uri, width: 4, height: 3 });

function openDb(): SQLiteDatabase {
  const db = new DatabaseSync(':memory:');
  for (const m of MIGRATIONS) for (const sql of m.up) db.exec(sql);
  return {
    runAsync: async (sql: string, params: string[] = []) => db.prepare(sql).run(...params),
    getAllAsync: async (sql: string, params: string[] = []) => db.prepare(sql).all(...params),
    getFirstAsync: async (sql: string, params: string[] = []) => db.prepare(sql).get(...params) ?? null,
    withTransactionAsync: async (work: () => Promise<void>) => {
      db.exec('BEGIN');
      try {
        await work();
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  } as unknown as SQLiteDatabase;
}

beforeEach(() => jest.clearAllMocks());

it('keeps words and photos, then swaps a photo and leaves the rest', async () => {
  const db = openDb();
  const first = await keepDay(db, DAY, 'Moved house.', [picked('a'), picked('b')]);
  expect(first.map(p => p.fileName)).toEqual(['a.jpg', 'b.jpg']);

  const second = await keepDay(db, DAY, 'Moved house.', [first[1], picked('c')]);
  expect(second.map(p => [p.fileName, p.sort])).toEqual([['b.jpg', 0], ['c.jpg', 1]]);
  expect(storePhotos).toHaveBeenLastCalledWith([picked('c')]);
  expect(deletePhotoFiles).toHaveBeenLastCalledWith([first[0]]);
});

it('null leaves the photos alone when only the words change', async () => {
  const db = openDb();
  await keepDay(db, DAY, null, [picked('a')]);
  expect(await keepDay(db, DAY, 'Rain.', null)).toHaveLength(1);
  expect(await getDayNote(db, DAY)).toBe('Rain.');
});

it('a failed save removes the new files and changes nothing', async () => {
  const db = openDb();
  await keepDay(db, DAY, 'Rain.', [picked('a')]);
  const failing = { ...db, runAsync: async (sql: string, params: never) => {
    if (sql.includes('INSERT INTO day_photos')) throw new Error('disk full');
    return db.runAsync(sql, params);
  } } as unknown as SQLiteDatabase;
  await expect(keepDay(failing, DAY, 'Sun.', [picked('b')])).rejects.toThrow('disk full');
  expect(deletePhotoFiles).toHaveBeenLastCalledWith([expect.objectContaining({ fileName: 'b.jpg' })]);
  expect(await getDayNote(db, DAY)).toBe('Rain.');
  expect((await getDayPhotosBetween(db, '2026-01-01', '2027-01-01')).map(p => p.fileName)).toEqual(['a.jpg']);
});

it('a day with only photos is a day on the thread', async () => {
  const db = openDb();
  await keepDay(db, DAY, null, [picked('a')]);
  expect(await getThreadYears(db)).toEqual([{ year: 2026, days: 1 }]);
  expect(await getThreadDayPhotos(db, '2026-06-07', 14)).toHaveLength(1);
  expect(await getDayPhotosBetween(db, '2026-01-01', DAY)).toEqual([]);
});
