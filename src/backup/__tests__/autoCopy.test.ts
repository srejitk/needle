import { runMigrations } from '../../db/migrations';
import { getEntries, takeOffEntry, writeEntry } from '../../db/queries/entries';
import { parseAutoCopy } from '../../logic/autoCopy';
import { useSettingsStore } from '../../store/useSettingsStore';
import { fillOldThread, openRealDb } from '../../testing/realDb';
import { chooseCopyFolder, makeAutoCopy } from '../autoCopy';
import { openBackup } from '../backup';
import { ZipWriter } from '../zip';

// A phone's files, by address. The chosen folder is content://tree, as Android hands it over.
const mockDisk = new Map<string, Uint8Array>();
const mockPhone = { folderGone: false, writesFail: false, picked: '', cancelled: false };

jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
jest.mock('expo-file-system', () => {
  const join = (parts: any[]) => parts.map(p => (typeof p === 'string' ? p : p.uri).replace(/\/$/, '')).join('/');
  class File {
    uri: string;
    constructor(...parts: any[]) {
      this.uri = join(parts);
    }
    get exists() {
      return mockDisk.has(this.uri);
    }
    get name() {
      return this.uri.split('/').pop();
    }
    create() {
      mockDisk.set(this.uri, new Uint8Array());
    }
    delete() {
      if (!mockDisk.delete(this.uri)) throw new Error('does not exist');
    }
    async bytes() {
      return mockDisk.get(this.uri);
    }
    async write(bytes: Uint8Array) {
      mockDisk.set(this.uri, bytes);
    }
    async copy(to: File) {
      mockDisk.set(to.uri, mockDisk.get(this.uri)!);
    }
    async move(to: File) {
      await this.copy(to);
      this.delete();
    }
    open() {
      const handle = {
        offset: 0,
        size: mockDisk.get(this.uri)!.length,
        writeBytes: (bytes: Uint8Array) => {
          if (mockPhone.writesFail) throw new Error('No space left');
          mockDisk.set(this.uri, Uint8Array.from([...mockDisk.get(this.uri)!, ...bytes]));
        },
        readBytes: (length: number) => mockDisk.get(this.uri)!.slice(handle.offset, handle.offset + length),
        close: () => {},
      };
      return handle;
    }
    static async pickFileAsync() {
      return { canceled: false, result: new File(mockPhone.picked) };
    }
  }
  class Directory {
    uri: string;
    constructor(...parts: any[]) {
      this.uri = join(parts);
    }
    exists = true;
    create() {}
    delete() {}
    list() {
      return [...mockDisk.keys()].filter(uri => uri.startsWith(`${this.uri}/`)).map(uri => new File(uri));
    }
    createFile(name: string) {
      if (mockPhone.folderGone) throw new Error('file could not be created');
      const file = new File(this, mockDisk.has(`${this.uri}/${name}`) ? name.replace('.zip', ' (1).zip') : name);
      file.create();
      return file;
    }
    static async pickDirectoryAsync() {
      if (mockPhone.cancelled) throw Object.assign(new Error(), { code: 'ERR_PICKER_CANCELLED' });
      return new Directory('content://tree');
    }
  }
  return {
    File,
    Directory,
    FileMode: { ReadOnly: 'r', WriteOnly: 'w' },
    Paths: { cache: 'file://cache', document: 'file://documents' },
  };
});

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn(), deleteDatabaseAsync: async () => {} }));

let mockDb: any;
jest.mock('../../db/client', () => ({ getDB: () => mockDb }));

async function keepSomething(text = 'Snow.') {
  await writeEntry(mockDb, 'one', {
    logDate: '2026-12-01', kind: 'entry', text, place: null, at: null, lat: null, lon: null,
    photos: [{ id: 'p1', fileName: 'p1.jpg', thumbName: 'p1_t.jpg', width: 9, height: 9 }],
    voice: { id: 'v1', fileName: 'v1.aac', seconds: 4, peaks: [0, 1, 0] },
  });
  mockDisk.set('file://documents/photos/p1.jpg', Uint8Array.from([1, 2, 3]));
  mockDisk.set('file://documents/photos/p1_t.jpg', Uint8Array.from([4]));
  mockDisk.set('file://documents/voice/v1.aac', Uint8Array.from([5, 6]));
}

/** Puts the newest copy on a new phone, and brings it back there. */
async function bringBack(db = openRealDb()) {
  const copy = mockDisk.get(inFolder().at(-1)!)!;
  mockDb = db;
  mockDisk.clear();
  mockDisk.set('content://drive/copy.zip', copy);
  mockPhone.picked = 'content://drive/copy.zip';
  const ready = await openBackup();
  await ready!.restore(mockDb);
  return ready!;
}

const state = () => parseAutoCopy(useSettingsStore.getState().settings.autoCopy);
const inFolder = () => [...mockDisk.keys()].filter(uri => uri.startsWith('content://tree/')).sort();

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 1, 12), doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockDisk.clear();
  Object.assign(mockPhone, { folderGone: false, writesFail: false, picked: '', cancelled: false });
  mockDb = openRealDb();
  await useSettingsStore.getState().load();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const weekLater = () => jest.setSystemTime(Date.now() + 7 * 86_400_000);

it('makes a copy that brings the words, photos and voice back', async () => {
  await keepSomething();
  const before = await getEntries(mockDb);
  expect(await chooseCopyFolder()).toBe(true);
  expect(await makeAutoCopy(mockDb)).toBe(true);
  expect(inFolder()).toEqual(['content://tree/needle-auto-2026-12-01.zip']);

  // A new phone, with its own folder already chosen.
  const phone = openRealDb();
  await phone.runAsync("INSERT INTO settings VALUES ('auto_copy', ?)", [JSON.stringify({ folder: 'content://other', copies: [] })] as any);
  expect((await bringBack(phone)).entries).toBe(1);
  expect(await getEntries(mockDb)).toEqual(before);
  expect(mockDisk.get('file://documents/photos/p1.jpg')).toEqual(Uint8Array.from([1, 2, 3]));
  expect(mockDisk.get('file://documents/voice/v1.aac')).toEqual(Uint8Array.from([5, 6]));
  await useSettingsStore.getState().load();
  expect(state()?.folder).toBe('content://other');
});

it('leaves what was taken off out of a copy, also what the older Needle still holds of it', async () => {
  mockDb = openRealDb(4);
  await fillOldThread(mockDb);
  await runMigrations(mockDb);
  for (const e of (await getEntries(mockDb)).filter(x => x.logDate === '2026-12-01')) await takeOffEntry(mockDb, e.id);
  await chooseCopyFolder();
  await makeAutoCopy(mockDb);
  await bringBack();
  expect((await getEntries(mockDb)).map(e => e.logDate)).toEqual(['2026-12-05', '2026-12-03']);
  expect(await mockDb.getAllAsync('SELECT id FROM checkins')).toEqual([{ id: 'c3' }]);
  expect(await mockDb.getAllAsync('SELECT note FROM day_notes')).toEqual([]);
  expect(await mockDb.getAllAsync('SELECT id FROM day_photos')).toEqual([{ id: 'd2' }]);
  expect(await mockDb.getAllAsync('SELECT id FROM photos')).toEqual([]);
});

it('turns a copy from the older Needle into a journal, replacing what was here', async () => {
  const old = openRealDb(4);
  await fillOldThread(old);
  const manifest: Record<string, unknown> = { format: 3 };
  for (const table of ['efforts', 'checkins', 'photos', 'day_notes', 'day_photos', 'settings']) {
    manifest[table] = await old.getAllAsync(`SELECT * FROM ${table}`);
  }
  const chunks: number[] = [];
  const zip = new ZipWriter({ write: async bytes => void chunks.push(...bytes) });
  await zip.add('needle.json', new TextEncoder().encode(JSON.stringify(manifest)));
  await zip.finish();

  await keepSomething('Here before');
  mockDisk.set('content://drive/old.zip', Uint8Array.from(chunks));
  mockPhone.picked = 'content://drive/old.zip';
  const ready = await openBackup();
  expect(ready!.entries).toBe(5);
  await ready!.restore(mockDb);
  const entries = await getEntries(mockDb);
  expect(entries).toHaveLength(5);
  expect(entries.map(e => e.text)).not.toContain('Here before');
  expect(entries.at(-1)).toMatchObject({ id: 'c1', did: 'Walk for ten minutes', text: 'Rain, and I liked it.', areaId: 'health' });
  // The files of what was replaced go too.
  expect(mockDisk.has('file://documents/voice/v1.aac')).toBe(false);
});

it('keeps three, and never touches a file it did not make', async () => {
  await keepSomething();
  await chooseCopyFolder();
  mockDisk.set('content://tree/needle-auto-2020-01-01.zip', new Uint8Array());
  mockDisk.set('content://tree/taxes.pdf', new Uint8Array());
  for (let week = 0; week < 5; week += 1) {
    await makeAutoCopy(mockDb);
    weekLater();
  }
  expect(inFolder()).toEqual([
    'content://tree/needle-auto-2020-01-01.zip',
    'content://tree/needle-auto-2026-12-15.zip',
    'content://tree/needle-auto-2026-12-22.zip',
    'content://tree/needle-auto-2026-12-29.zip',
    'content://tree/taxes.pdf',
  ]);
});

it('a failed copy leaves no half file, keeps the good ones and is remembered until one works', async () => {
  await keepSomething();
  await chooseCopyFolder();
  await makeAutoCopy(mockDb);
  const good = inFolder();
  weekLater();
  mockPhone.writesFail = true;
  expect(await makeAutoCopy(mockDb)).toBe(false);
  expect(inFolder()).toEqual(good);
  expect(state()).toMatchObject({ trouble: true, writing: null });

  mockPhone.writesFail = false;
  mockPhone.folderGone = true;
  expect(await makeAutoCopy(mockDb)).toBe(false);
  mockPhone.folderGone = false;
  expect(await makeAutoCopy(mockDb)).toBe(true);
  expect(state()).toMatchObject({ trouble: false });
  expect(inFolder()).toHaveLength(2);
});

it('clears up after the app was closed half-way through a copy', async () => {
  await keepSomething();
  await chooseCopyFolder();
  mockDisk.set('content://tree/half.zip', new Uint8Array());
  await useSettingsStore.getState().set('autoCopy', JSON.stringify({ ...state(), writing: 'content://tree/half.zip' }));
  await makeAutoCopy(mockDb);
  expect(inFolder()).toEqual(['content://tree/needle-auto-2026-12-01.zip']);
});

it('does not let an empty Needle push out full copies', async () => {
  await chooseCopyFolder();
  expect(await makeAutoCopy(mockDb)).toBe(true);
  expect(inFolder()).toEqual([]);
});

it('backing out of the folder picker changes nothing', async () => {
  mockPhone.cancelled = true;
  expect(await chooseCopyFolder()).toBe(false);
  expect(state()).toBeNull();
});
