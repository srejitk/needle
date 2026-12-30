import { openRealDb } from '../../testing/realDb';
import { useDraftStore } from '../useDraftStore';
import { useJournalStore } from '../useJournalStore';
import { useSettingsStore } from '../useSettingsStore';

let mockDb: any;
const mockDeleted: string[] = [];
const mockRecorded = new Set<string>();
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn(), deleteDatabaseAsync: async () => {} }));
jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('node:crypto').randomUUID() }));
jest.mock('../../db/client', () => ({ getDB: () => mockDb }));
jest.mock('../../photos/storePhotos', () => ({ deletePhotoFiles: (names: string[]) => mockDeleted.push(...names) }));
jest.mock('../../voice/voiceFiles', () => ({
  deleteVoiceFiles: (names: string[]) => mockDeleted.push(...names),
  keepRecording: async (name: string, peaks: number[], seconds?: number) =>
    mockRecorded.has(name) ? { id: name, fileName: `${name}.aac`, seconds: seconds ?? 9, peaks } : null,
}));

const photo = (id: string) => ({ id, fileName: `${id}.jpg`, thumbName: `${id}_t.jpg`, width: 1, height: 1 });
const draft = () => useDraftStore.getState();
const journal = () => useJournalStore.getState();
/** Closes the app and opens it again. */
async function reopen() {
  useDraftStore.setState({ draft: null });
  await useSettingsStore.getState().load();
  await draft().recover();
}

beforeEach(async () => {
  mockDb = openRealDb();
  mockDeleted.splice(0);
  mockRecorded.clear();
  useDraftStore.setState({ draft: null });
  useJournalStore.setState({ entries: [], justKept: null });
  await useSettingsStore.getState().load();
});

it('keeps what was put together, trimmed, and deletes the photo that was taken out again', async () => {
  draft().begin({ logDate: '2026-12-30', photos: [photo('a'), photo('b')] });
  draft().set({ photos: [photo('b')], text: '  The sea.  ', place: '  ' });
  const id = await draft().keep();
  expect(journal().entries).toMatchObject([{ id, text: 'The sea.', place: null, photos: [photo('b')] }]);
  expect(journal().justKept).toMatchObject({ id, before: null, first: true });
  expect(mockDeleted).toEqual(['a.jpg', 'a_t.jpg']);
  await reopen();
  expect(draft().draft).toBeNull();
});

it('undoes a change exactly, and takes a new one off with a way back', async () => {
  draft().begin({ logDate: '2026-12-30', photos: [photo('a')], text: 'First' });
  const id = await draft().keep();
  const [before] = journal().entries;
  draft().change(before);
  draft().set({ photos: [], text: 'Second' });
  await draft().keep();
  expect(journal().entries[0]).toMatchObject({ text: 'Second', photos: [] });
  // Its photo is still there for the undo.
  expect(mockDeleted).toEqual([]);
  await journal().undo();
  expect(journal().entries).toEqual([before]);

  draft().begin({ logDate: '2026-12-29', text: 'New' });
  await draft().keep();
  await journal().undo();
  expect(journal().entries.map(e => e.id)).toEqual([id]);
});

it('letting go deletes only what this draft made', async () => {
  draft().begin({ logDate: '2026-12-30', photos: [photo('a')] });
  await draft().keep();
  draft().change(journal().entries[0]);
  draft().addPhotos([photo('b')]);
  draft().discard();
  expect(mockDeleted).toEqual(['b.jpg', 'b_t.jpg']);
  expect(journal().entries[0].photos).toEqual([photo('a')]);
});

it('finds a draft and its unfinished recording after the app was closed on them', async () => {
  draft().begin({ logDate: '2026-12-30' });
  await draft().startRecording('rec');
  mockRecorded.add('rec');
  await reopen();
  expect(draft().draft).toMatchObject({ recording: null, content: { voice: { fileName: 'rec.aac', seconds: 9 } } });
  await draft().keep();
  expect(journal().entries[0].voice).toMatchObject({ id: 'rec' });
});

it('forgets a draft with nothing in it, or one it cannot read', async () => {
  draft().begin({ logDate: '2026-12-30' });
  await draft().startRecording('lost');
  await reopen();
  expect(draft().draft).toBeNull();
  await useSettingsStore.getState().set('draft', '{"content":');
  await reopen();
  expect(draft().draft).toBeNull();
});
