import { fillOldThread, openRealDb } from '../../../testing/realDb';
import { runMigrations } from '../../migrations';
import type { EntryContent } from '../../types';
import { clearTakenOff, getEntries, putBackEntry, setEntryArea, setEntryKind, takeOffEntry, writeEntry } from '../entries';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn(), deleteDatabaseAsync: async () => {} }));

const photo = (id: string) => ({ id, fileName: `${id}.jpg`, thumbName: `${id}_t.jpg`, width: 4, height: 3 });
const voice = (id: string) => ({ id, fileName: `${id}.aac`, seconds: 12, peaks: [0, 0.5, 0] });
const content = (over: Partial<EntryContent> = {}): EntryContent => ({
  logDate: '2026-12-29', kind: 'entry', text: null, place: null, at: null, lat: null, lon: null, photos: [], voice: null, ...over,
});
const LATER = '2999-01-01T00:00:00.000Z';

it('keeps an entry and reads it back whole', async () => {
  const db = openRealDb();
  const full = content({ text: 'The sea.', place: 'The coast road', at: '16:20', lat: 12.9, lon: 77.5, photos: [photo('b'), photo('a')], voice: voice('v') });
  await writeEntry(db, 'one', full);
  await setEntryArea(db, 'one', 'love');
  expect(await getEntries(db)).toEqual([{ ...full, id: 'one', did: null, areaId: 'love', createdAt: expect.any(String) }]);
  await setEntryArea(db, 'one', null);
  expect((await getEntries(db))[0].areaId).toBeNull();
});

it('puts an edit back exactly, photos, voice and all', async () => {
  const db = openRealDb();
  await writeEntry(db, 'one', content({ text: 'First', photos: [photo('a'), photo('b')], voice: voice('v') }));
  const [before] = await getEntries(db);
  await writeEntry(db, 'one', content({ text: 'Second', logDate: '2026-12-20', photos: [photo('c')], voice: voice('w') }));
  expect((await getEntries(db))[0]).toMatchObject({ text: 'Second', logDate: '2026-12-20', photos: [photo('c')], voice: voice('w') });
  await writeEntry(db, 'one', before);
  expect(await getEntries(db)).toEqual([before]);
});

it('marks a slow day as hard, takes it off and puts it back', async () => {
  const db = openRealDb();
  await writeEntry(db, 'one', content({ kind: 'slow' }));
  await setEntryKind(db, 'one', 'hard');
  await takeOffEntry(db, 'one');
  expect(await getEntries(db)).toEqual([]);
  await putBackEntry(db, 'one');
  expect((await getEntries(db))[0].kind).toBe('hard');
});

it('empties what was taken off a while ago, and only that', async () => {
  const db = openRealDb();
  await writeEntry(db, 'stays', content({ text: 'Here', photos: [photo('a'), photo('b')], voice: voice('v') }));
  await writeEntry(db, 'stays', content({ text: 'Here', photos: [photo('a')], voice: voice('v') }));
  await writeEntry(db, 'goes', content({ text: 'Secret', place: 'Somewhere', photos: [photo('c')], voice: voice('w') }));
  await takeOffEntry(db, 'goes');
  expect(await clearTakenOff(db, '2000-01-01T00:00:00.000Z')).toEqual({ photos: [], voice: [] });

  const files = await clearTakenOff(db, LATER);
  expect(files.photos.sort()).toEqual(['b.jpg', 'b_t.jpg', 'c.jpg', 'c_t.jpg']);
  expect(files.voice).toEqual(['w.aac']);
  expect(await getEntries(db)).toMatchObject([{ id: 'stays', text: 'Here', photos: [photo('a')], voice: voice('v') }]);
  // The marker stays, without a word of what it was.
  expect(await db.getFirstAsync("SELECT text, place, deleted_at IS NOT NULL AS off FROM entries WHERE id = 'goes'")).toEqual({ text: null, place: null, off: 1 });
  expect(await clearTakenOff(db, LATER)).toEqual({ photos: [], voice: [] });
});

it('empties it from the tables of the older Needle too', async () => {
  const db = openRealDb(4);
  await fillOldThread(db);
  await runMigrations(db);
  for (const e of (await getEntries(db)).filter(x => x.logDate === '2026-12-01')) await takeOffEntry(db, e.id);
  await clearTakenOff(db, LATER);
  expect(await db.getAllAsync('SELECT id FROM checkins')).toEqual([{ id: 'c3' }]);
  expect(await db.getAllAsync('SELECT id FROM photos')).toEqual([]);
  expect(await db.getAllAsync('SELECT note FROM day_notes')).toEqual([]);
  expect(await db.getAllAsync('SELECT id FROM day_photos')).toEqual([{ id: 'd2' }]);
});
