import type { AreaId, DayPhoto, Photo, ThreadEntry } from '../../db/types';
import {
  MOMENTS_AT_LEAST,
  MOMENTS_PER_MONTH,
  areasByDay,
  coverPhotos,
  momentMeta,
  parseYear,
  reviewYear,
  yearBounds,
  yearMonths,
  type YearData,
} from '../yearReview';

function entry(logDate: string, over: Partial<ThreadEntry> = {}): ThreadEntry {
  const areaId: AreaId = over.areaId ?? 'health';
  return {
    id: `${logDate}:${areaId}`,
    effortId: `e-${areaId}`,
    logDate,
    size: 'small',
    note: null,
    createdAt: `${logDate}T08:00:00.000Z`,
    areaId,
    areaName: areaId[0].toUpperCase() + areaId.slice(1),
    areaColor: '#000000',
    fullText: 'full',
    smallText: 'small',
    smallestText: 'smallest',
    ...over,
  };
}
const photo = (id: string): Photo => ({ id }) as Photo;
const month = (m: string, count: number, over: Partial<ThreadEntry> = {}): ThreadEntry[] =>
  Array.from({ length: count }, (_, i) => entry(`2026-${m}-${String(i + 1).padStart(2, '0')}`, over));
const kept = (entries: ThreadEntry[], over: Partial<YearData> = {}): YearData => ({
  entries,
  photosByCheckin: {},
  notes: {},
  dayPhotos: {},
  ...over,
});

describe('reviewYear', () => {
  it('is the ending year in December, the last one in January, and nothing in between', () => {
    expect(reviewYear('2026-12-01')).toBe(2026);
    expect(reviewYear('2027-01-31')).toBe(2026);
    expect(reviewYear('2027-02-01')).toBeNull();
    expect(reviewYear('2026-11-30')).toBeNull();
  });
});

it('yearBounds covers the whole year', () => {
  expect(yearBounds(2026)).toEqual({ from: '2026-01-01', before: '2027-01-01' });
});

it('parseYear takes four digits only', () => {
  expect(parseYear('2026')).toBe(2026);
  for (const bad of ['26', '2026x', '0026', undefined]) expect(parseYear(bad)).toBeNull();
});

describe('yearMonths', () => {
  it('leaves no day out: each is a moment or a knot', () => {
    const entries = month('05', 28).map((e, i) => (i % 2 ? { ...e, note: `Note ${i}` } : e));
    const [may] = yearMonths(kept(entries));
    expect(may.moments).toHaveLength(MOMENTS_PER_MONTH);
    const shown = may.moments.map(m => m.date);
    expect(shown).toEqual([...shown].sort());
    expect([...shown, ...may.plain.map(d => d.date)].sort()).toEqual(entries.map(e => e.logDate));
    expect(may.plain[0].areaId).toBe('health');
  });

  it('fills a sparse month with plain check-ins, but only as far as it takes', () => {
    const entries = month('02', 9);
    entries[4] = entry('2026-02-05', { note: 'Called Mira.' });
    const [feb] = yearMonths(kept(entries));
    expect(feb.moments).toHaveLength(MOMENTS_AT_LEAST);
    expect(feb.moments.map(m => m.text)).toContain('Called Mira.');
  });

  it('puts what was kept for the day itself before any check-in', () => {
    const entries = month('05', 20, { note: 'A note' });
    const photosByCheckin = Object.fromEntries(entries.map(e => [e.id, [photo(e.id)]]));
    const data = kept(entries, {
      photosByCheckin,
      notes: { '2026-05-20': 'Moved house.' },
      dayPhotos: { '2026-05-25': [{ id: 'd' } as DayPhoto] },
    });
    const [may] = yearMonths(data);
    expect(may.moments.filter(m => m.entry === null).map(m => [m.date, m.text, m.photos.length])).toEqual([
      ['2026-05-20', 'Moved house.', 0],
      ['2026-05-25', '', 1],
    ]);
  });

  it('spreads the picks out rather than telling one long weekend', () => {
    const entries = month('05', 9).map(e => ({ ...e, note: `Note ${e.logDate}` }));
    entries.push(...['14', '19', '24', '29'].map(d => ({ ...entry(`2026-05-${d}`), note: `Note ${d}` })));
    const dates = yearMonths(kept(entries))[0].moments.map(m => m.date);
    expect(dates).toEqual(expect.arrayContaining(['2026-05-14', '2026-05-19', '2026-05-24', '2026-05-29']));
  });
});

it('areasByDay lists every day once, and none for a day with only its own words', () => {
  const data = kept([entry('2026-01-02'), entry('2026-01-02', { areaId: 'love' })], { notes: { '2026-01-01': 'Snow.' } });
  expect([...areasByDay(data)]).toEqual([['2026-01-01', []], ['2026-01-02', ['health', 'love']]]);
});

it('coverPhotos takes a few, spread over the year', () => {
  const entries = month('01', 9);
  const photosByCheckin = Object.fromEntries(entries.map((e, i) => [e.id, [photo(`p${i}`), photo(`x${i}`)]]));
  expect(coverPhotos(kept(entries, { photosByCheckin })).map(p => p.id)).toEqual(['p1', 'p4', 'p7']);
  expect(coverPhotos(kept(entries.slice(0, 1), { photosByCheckin })).map(p => p.id)).toEqual(['p0']);
  expect(coverPhotos(kept(entries))).toEqual([]);
});

it('momentMeta names the area of a check-in, and only the day for a day', () => {
  const base = { key: 'k', date: '2026-10-14', text: '', photos: [] };
  expect(momentMeta({ ...base, entry: entry('2026-10-14', { areaId: 'love' }) })).toBe('Love · 14 October');
  expect(momentMeta({ ...base, entry: null })).toBe('14 October');
});
