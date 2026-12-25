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
const manifest = {
  format: BACKUP_FORMAT,
  efforts: [effort],
  checkins: [checkin],
  photos: [photo],
  day_notes: [dayNote],
  settings: [{ key: 'theme', value: 'dark' }],
};
const parse = (patch: object) => parseManifest(JSON.stringify({ ...manifest, ...patch }));

describe('parseManifest', () => {
  it('reads a whole backup', () => {
    expect(parse({})).toEqual(manifest);
    expect(photoFiles(parse({}))).toEqual(['abc-1.jpg', 'abc-1_t.jpg']);
  });

  it('reads a format 1 backup, from before days had words', () => {
    expect(parse({ format: 1, day_notes: undefined })).toEqual({ ...manifest, format: 1, day_notes: [] });
    expect(() => parse({ day_notes: undefined })).toThrow('no day_notes');
  });

  it('drops columns it does not know', () => {
    expect(parse({ settings: [{ key: 'a', value: 'b', extra: 1 }] }).settings).toEqual([{ key: 'a', value: 'b' }]);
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
