import { BACKUP_FORMAT, parseManifest, photoFiles } from '../manifest';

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
const manifest = {
  format: BACKUP_FORMAT,
  efforts: [effort],
  checkins: [checkin],
  photos: [photo],
  day_notes: [dayNote],
  day_photos: [dayPhoto],
  settings: [{ key: 'theme', value: 'dark' }],
};
const parse = (patch: object) => parseManifest(JSON.stringify({ ...manifest, ...patch }));

describe('parseManifest', () => {
  it('reads a whole backup', () => {
    expect(parse({})).toEqual(manifest);
    expect(photoFiles(parse({}))).toEqual(['abc-1.jpg', 'abc-1_t.jpg', 'day-1.jpg', 'day-1_t.jpg']);
  });

  it('reads older backups, from before days had words or photos', () => {
    expect(parse({ format: 1, day_notes: undefined, day_photos: undefined })).toEqual({
      ...manifest,
      format: 1,
      day_notes: [],
      day_photos: [],
    });
    expect(parse({ format: 2, day_photos: undefined })).toEqual({ ...manifest, format: 2, day_photos: [] });
    expect(() => parse({ day_notes: undefined })).toThrow('no day_notes');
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
