import { BACKUP_FORMAT, countKept, parseManifest, photoFiles, voiceFiles } from '../manifest';

const effort = {
  id: 'e1',
  area_id: 'health',
  full_text: 'Gym',
  small_text: 'Walk',
  smallest_text: '10 push-ups',
  default_time: '07:00',
  created_at: '2026-10-01T00:00:00.000Z',
  archived_at: null,
  intent: null,
};
const checkin = {
  id: 'c1',
  effort_id: 'e1',
  log_date: '2026-10-02',
  size: 'small',
  note: null,
  created_at: '2026-10-02T07:00:00.000Z',
};
const photo = {
  id: 'p1',
  checkin_id: 'c1',
  file_name: 'abc-1.jpg',
  thumb_name: 'abc-1_t.jpg',
  width: 1600,
  height: 1200,
  sort: 0,
  created_at: '2026-10-02T07:00:00.000Z',
};
const dayNote = {
  log_date: '2020-01-01',
  note: 'Snow.',
  created_at: '2026-10-02T07:00:00.000Z',
  updated_at: '2026-10-02T07:00:00.000Z',
};
const dayPhoto = {
  id: 'd1',
  log_date: '2020-01-01',
  file_name: 'day-1.jpg',
  thumb_name: 'day-1_t.jpg',
  width: 900,
  height: 1200,
  sort: 0,
  created_at: '2026-10-02T07:00:00.000Z',
};
const at = '2026-10-02T07:00:00.000Z';
const entry = {
  id: 'n1', thread_id: 't', person_id: 'me', log_date: '2026-10-02', kind: 'entry', text: 'Snow.', did: null,
  place: null, at: '16:20', lat: 12.9, lon: null, created_at: at, updated_at: at, deleted_at: null,
};
const entryPhoto = {
  id: 'p1', entry_id: 'n1', file_name: 'abc-1.jpg', thumb_name: 'abc-1_t.jpg', width: 1, height: 1, sort: 0,
  created_at: at, updated_at: at, deleted_at: null,
};
const voice = {
  id: 'v1', entry_id: 'n1', file_name: 'v1.aac', seconds: 12, peaks: '[]', created_at: at, updated_at: at, deleted_at: null,
};
const journal = {
  entries: [entry],
  entry_photos: [entryPhoto],
  voice_notes: [voice],
  entry_areas: [{ entry_id: 'n1', person_id: 'me', area_id: null, updated_at: at }],
};
const NO_JOURNAL = { entries: undefined, entry_photos: undefined, voice_notes: undefined, entry_areas: undefined };
const EMPTY_JOURNAL = { entries: [], entry_photos: [], voice_notes: [], entry_areas: [] };
const manifest = {
  format: BACKUP_FORMAT,
  efforts: [effort],
  checkins: [checkin],
  photos: [photo],
  day_notes: [dayNote],
  day_photos: [dayPhoto],
  ...journal,
  settings: [{ key: 'theme', value: 'dark' }],
};
const parse = (patch: object) => parseManifest(JSON.stringify({ ...manifest, ...patch }));

describe('parseManifest', () => {
  it('reads a whole backup', () => {
    expect(parse({})).toEqual(manifest);
    expect(photoFiles(parse({}))).toEqual(['abc-1.jpg', 'abc-1_t.jpg', 'day-1.jpg', 'day-1_t.jpg']);
    expect(voiceFiles(parse({}))).toEqual(['v1.aac']);
    expect(countKept(parse({}))).toBe(1);
  });

  it('reads older backups, from before days had words, photos or a journal', () => {
    const old = (format: number, over: object) => parse({ ...NO_JOURNAL, format, ...over });
    expect(old(3, {})).toEqual({ ...manifest, ...EMPTY_JOURNAL, format: 3 });
    expect(old(2, { day_photos: undefined })).toEqual({ ...manifest, ...EMPTY_JOURNAL, format: 2, day_photos: [] });
    expect(old(1, { day_notes: undefined, day_photos: undefined })).toMatchObject({ day_notes: [], day_photos: [] });
    expect(countKept(old(3, {}))).toBe(2);
    expect(() => parse({ day_notes: undefined })).toThrow('no day_notes');
    expect(() => parse({ entries: undefined })).toThrow('no entries');
  });

  it.each(['../v.aac', 'v.mp3', 'a/v.aac'])('refuses the voice name %p', name => {
    expect(() => parse({ voice_notes: [{ ...voice, file_name: name }] })).toThrow('bad file_name');
  });

  it('drops columns it does not know', () => {
    expect(parse({ settings: [{ key: 'a', value: 'b', extra: 1 }] }).settings).toEqual([{ key: 'a', value: 'b' }]);
  });

  it('refuses a day photo that would write outside the folder', () => {
    expect(() => parse({ day_photos: [{ ...dayPhoto, file_name: '../x.jpg' }] })).toThrow('bad file_name');
  });

  it.each(['../../databases/needle.db', 'a/b.jpg', 'a.jpg/../x', '.jpg'])('refuses the photo name %p', name => {
    expect(() => parse({ photos: [{ ...photo, file_name: name }] })).toThrow('bad file_name');
  });

  it('refuses rows of the wrong shape, missing tables and newer formats', () => {
    expect(() => parse({ checkins: [{ ...checkin, size: 'huge' }] })).toThrow('bad size');
    expect(() => parse({ efforts: [null] })).toThrow('bad id');
    expect(() => parse({ checkins: undefined })).toThrow('no checkins');
    expect(() => parse({ format: BACKUP_FORMAT + 1 })).toThrow('newer');
    expect(() => parseManifest('null')).toThrow('Not a Needle backup');
  });
});
