import type { AreaId, Entry, PhotoFile } from '../../db/types';
import {
  MOMENTS_AT_LEAST,
  MOMENTS_PER_MONTH,
  areasByDay,
  coverPhotos,
  entriesOf,
  momentMeta,
  parseYear,
  reviewYear,
  yearMonths,
  yearsOf,
} from '../yearReview';

const NAMES = new Map<AreaId, string>([['health', 'Health'], ['love', 'Love']]);
const entry = (logDate: string, over: Partial<Entry> = {}): Entry => ({
  id: logDate, logDate, kind: 'entry', text: null, did: 'Walked', place: null, at: null, lat: null, lon: null,
  photos: [], voice: null, areaId: 'health', createdAt: '', ...over,
});
const photo = (id: string): PhotoFile => ({ id }) as PhotoFile;
const month = (m: string, count: number, over: Partial<Entry> = {}): Entry[] =>
  Array.from({ length: count }, (_, i) => entry(`2026-${m}-${String(i + 1).padStart(2, '0')}`, over));

describe('reviewYear', () => {
  it('is the ending year in December, the last one in January, and nothing in between', () => {
    expect(reviewYear('2026-12-01')).toBe(2026);
    expect(reviewYear('2027-01-31')).toBe(2026);
    expect(reviewYear('2027-02-01')).toBeNull();
    expect(reviewYear('2026-11-30')).toBeNull();
  });
});

it('entriesOf takes one year, oldest first, and yearsOf lists them newest first', () => {
  const all = [entry('2027-01-01'), entry('2026-12-31'), entry('2026-01-01'), entry('2025-12-31')];
  expect(entriesOf(2026, all).map(e => e.logDate)).toEqual(['2026-01-01', '2026-12-31']);
  expect(yearsOf(all)).toEqual([2027, 2026, 2025]);
});

it('parseYear takes four digits only', () => {
  expect(parseYear('2026')).toBe(2026);
  for (const bad of ['26', '2026x', '0026', undefined]) expect(parseYear(bad)).toBeNull();
});

describe('yearMonths', () => {
  it('leaves no day out: each is a moment or a knot', () => {
    const entries = month('05', 28).map((e, i) => (i % 2 ? { ...e, text: `Note ${i}` } : e));
    const [may] = yearMonths(entries, NAMES);
    expect(may.moments).toHaveLength(MOMENTS_PER_MONTH);
    const shown = may.moments.map(m => m.date);
    expect(shown).toEqual([...shown].sort());
    expect([...shown, ...may.plain.map(d => d.date)].sort()).toEqual(entries.map(e => e.logDate));
    expect(may.plain[0].areaId).toBe('health');
  });

  it('fills a sparse month with plain entries, but only as far as it takes', () => {
    const entries = month('02', 9);
    entries[4] = entry('2026-02-05', { text: 'Called Mira.' });
    const [feb] = yearMonths(entries, NAMES);
    expect(feb.moments).toHaveLength(MOMENTS_AT_LEAST);
    expect(feb.moments.map(m => m.text)).toContain('Called Mira.');
  });

  it('shows photos before words, and never asks why', () => {
    const entries = month('05', 20, { text: 'A line' });
    entries[19] = entry('2026-05-20', { did: null, photos: [photo('p')], areaId: null });
    const [may] = yearMonths(entries, NAMES);
    expect(may.moments.find(m => m.date === '2026-05-20')).toMatchObject({ text: '', areaName: null });
  });

  it('spreads the picks out rather than telling one long weekend', () => {
    const entries = month('05', 9).map(e => ({ ...e, text: `Note ${e.logDate}` }));
    entries.push(...['14', '19', '24', '29'].map(d => ({ ...entry(`2026-05-${d}`), text: `Note ${d}` })));
    const dates = yearMonths(entries, NAMES)[0].moments.map(m => m.date);
    expect(dates).toEqual(expect.arrayContaining(['2026-05-14', '2026-05-19', '2026-05-24', '2026-05-29']));
  });
});

it('areasByDay lists every day once, and none for a day without an area', () => {
  const list = [entry('2026-01-01', { areaId: null }), entry('2026-01-02'), entry('2026-01-02', { areaId: 'love' })];
  expect([...areasByDay(list)]).toEqual([['2026-01-01', []], ['2026-01-02', ['health', 'love']]]);
});

it('coverPhotos takes a few, spread over the year', () => {
  const entries = month('01', 9).map((e, i) => ({ ...e, photos: [photo(`p${i}`), photo(`x${i}`)] }));
  expect(coverPhotos(entries).map(p => p.id)).toEqual(['p1', 'p4', 'p7']);
  expect(coverPhotos(entries.slice(0, 1)).map(p => p.id)).toEqual(['p0']);
  expect(coverPhotos(month('01', 2))).toEqual([]);
});

it('momentMeta names the area when there is one', () => {
  const base = { key: 'k', date: '2026-10-14', areaId: null, areaName: null, text: '', told: false, photos: [] };
  expect(momentMeta({ ...base, areaName: 'Love' })).toBe('Love · 14 October');
  expect(momentMeta(base)).toBe('14 October');
});
