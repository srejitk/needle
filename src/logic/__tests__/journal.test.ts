import type { Entry } from '../../db/types';
import { calendarMonth, entryLine, entryMeta, formatFullDate, giveBack, hasWhy, lastWeek, listRows, matches, monthsFrom, reliveList, waitingForWhy, weekIsReady } from '../journal';

const photo = { id: 'p', fileName: 'p.jpg', thumbName: 'p_t.jpg', width: 1, height: 1 };
const voice = { id: 'v', fileName: 'v.aac', seconds: 75, peaks: [] };
const entry = (logDate: string, over: Partial<Entry> = {}): Entry => ({
  id: logDate, logDate, kind: 'entry', text: 'Words.', did: null, place: null, at: null, lat: null, lon: null, photos: [], voice: null, areaId: null, createdAt: '', ...over,
});
const TODAY = '2026-12-30';

describe('giving a day back', () => {
  it('prefers this very date', () => {
    const days = [entry('2026-06-01', { photos: [photo] }), entry('2025-12-30'), entry('2023-12-30')];
    expect(giveBack(days, TODAY)).toMatchObject({ entry: { id: '2025-12-30' }, sameDate: true, when: 'A year ago today' });
    expect(giveBack([days[2]], TODAY)?.when).toBe('On this day in 2023');
  });
  it('is the same one all day, and another tomorrow', () => {
    const days = ['01', '02', '03', '04', '05'].map(d => entry(`2026-06-${d}`));
    expect(giveBack(days, TODAY)).toEqual(giveBack(days, TODAY));
    expect(giveBack(days, TODAY)?.entry.id).not.toBe(giveBack(days, '2026-12-31')?.entry.id);
  });
  it('leaves hard days and the days around them in peace', () => {
    const days = [entry('2026-06-08'), entry('2026-06-10', { kind: 'hard' }), entry('2026-06-12')];
    expect(giveBack(days, TODAY)).toBeNull();
    expect(giveBack([...days, entry('2026-06-13')], TODAY)?.entry.id).toBe('2026-06-13');
  });
  it('gives nothing right after a hard day, nor anything recent, slow or without a why', () => {
    const old = entry('2026-06-01');
    expect(giveBack([old], TODAY, entry(TODAY, { kind: 'hard' }))).toBeNull();
    expect(giveBack([entry('2026-12-15'), entry('2026-05-01', { kind: 'slow' }), entry('2026-05-02', { text: null, photos: [photo] })], TODAY)).toBeNull();
  });
});

it('says one line for every kind of entry', () => {
  const bare = { text: null };
  expect(entryLine(entry(TODAY))).toBe('Words.');
  expect(entryLine(entry(TODAY, { ...bare, kind: 'slow' }))).toBe('A slow day.');
  expect(entryLine(entry(TODAY, { ...bare, did: 'Walked' }))).toBe('Walked');
  expect(entryLine(entry(TODAY, { ...bare, voice }))).toBe('A voice note, 1:15');
  expect(entryLine(entry(TODAY, { ...bare, photos: [photo] }))).toBe('Why this one?');
  expect(entryMeta(entry(TODAY, { place: 'Home', at: '09:05' }), 'Love', t => t)).toBe('Love · Home · 09:05');
});

it('asks for a why only where one is missing, and never for an old check-in', () => {
  const none = { text: null, photos: [photo] };
  const list = [entry('2026-12-01', none), entry('2026-12-02', { ...none, did: 'Ran' }), entry('2026-12-03', { ...none, voice })];
  expect(waitingForWhy(list).map(e => e.id)).toEqual(['2026-12-01']);
  expect(hasWhy(list[2])).toBe(true);
});

it('finds entries by words, place, label, month and kind, needing every word', () => {
  const e = entry('2026-06-13', { text: 'We rowed in circles', place: 'The Lake' });
  for (const q of ['rowed', 'LAKE circles', 'june', 'love lake', '13 june']) expect(matches(e, q, 'Love')).toBe(true);
  expect(matches(e, 'lake winter', 'Love')).toBe(false);
  expect(matches(entry(TODAY, { text: null, kind: 'hard' }), 'hard day', undefined)).toBe(true);
});

it('puts entries under their months, and plays them from the start', () => {
  const days = [entry('2026-12-02'), entry('2026-12-01'), entry('2026-11-30', { text: null, kind: 'slow' })];
  expect(listRows(days).map(r => r.key)).toEqual(['month:2026-12', '2026-12-02', '2026-12-01', 'month:2026-11', '2026-11-30']);
  expect(reliveList(days, null).map(e => e.id)).toEqual(['2026-12-01', '2026-12-02']);
});

it('offers the week on a Sunday with something in it', () => {
  const days = ['2026-12-27', '2026-12-24', '2026-12-21', '2026-12-20'].map(d => entry(d));
  expect(lastWeek(days, '2026-12-27').map(e => e.id)).toEqual(['2026-12-21', '2026-12-24', '2026-12-27']);
  expect(weekIsReady(days, '2026-12-27')).toBe(true);
  expect(weekIsReady(days, '2026-12-28')).toBe(false);
  expect(weekIsReady(days.slice(0, 2), '2026-12-27')).toBe(false);
});

it('lays a month out from Monday, with no days to come', () => {
  const { lead, days } = calendarMonth('2026-12', [entry('2026-12-29')], TODAY);
  expect(lead).toBe(1);
  expect(days).toHaveLength(31);
  expect(days[28].entries).toHaveLength(1);
  expect(days.filter(d => d.future).map(d => d.day)).toEqual([31]);
  expect([monthsFrom('2026-12', 1), monthsFrom('2026-01', -1)]).toEqual(['2027-01', '2025-12']);
});

it('names days, with the year only when it is another one', () => {
  expect(formatFullDate(TODAY, TODAY)).toBe('Today');
  expect(formatFullDate('2026-12-29', TODAY)).toBe('Tuesday, 29 December');
  expect(formatFullDate('2025-12-29', TODAY)).toBe('Monday, 29 December 2025');
});
