import type { AreaId, Photo, Size, ThreadEntry } from '../../db/types';
import {
  DAYS_PER_MONTH,
  ENTRIES_PER_MONTH,
  columnAt,
  coverPhotos,
  daysLeftIn,
  isQuote,
  parseYear,
  reviewYear,
  summarise,
  yearBounds,
  yearColumns,
  yearScales,
} from '../yearReview';

function entry(logDate: string, over: Partial<ThreadEntry> = {}): ThreadEntry {
  const areaId: AreaId = over.areaId ?? 'health';
  return {
    id: `${logDate}:${areaId}`,
    effortId: `e-${areaId}`,
    logDate,
    size: 'small' as Size,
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
const month = (m: string, count: number): ThreadEntry[] =>
  Array.from({ length: count }, (_, i) => entry(`2026-${m}-${String(i + 1).padStart(2, '0')}`));

describe('reviewYear', () => {
  it('is the ending year in December, the last one in January, and nothing in between', () => {
    expect(reviewYear('2026-12-01')).toBe(2026);
    expect(reviewYear('2027-01-31')).toBe(2026);
    expect(reviewYear('2027-02-01')).toBeNull();
    expect(reviewYear('2026-11-30')).toBeNull();
  });
});

describe('daysLeftIn', () => {
  it('counts the days after today, and none in another year', () => {
    expect(daysLeftIn(2026, '2026-12-25')).toBe(6);
    expect(daysLeftIn(2026, '2026-01-01')).toBe(364);
    expect(daysLeftIn(2026, '2026-12-31')).toBe(0);
    expect(daysLeftIn(2026, '2027-01-02')).toBe(0);
  });
});

it('yearBounds covers the whole year', () => {
  expect(yearBounds(2026)).toEqual({ from: '2026-01-01', before: '2027-01-01' });
});

it('parseYear takes four digits only', () => {
  expect(parseYear('2026')).toBe(2026);
  expect(parseYear('26')).toBeNull();
  expect(parseYear('2026x')).toBeNull();
  expect(parseYear(undefined)).toBeNull();
});

describe('yearColumns', () => {
  it('days: one column a day, every check-in in it, areas once each', () => {
    const entries = [
      entry('2026-03-01'),
      entry('2026-03-01', { areaId: 'love' }),
      entry('2026-03-04', { areaId: 'work' }),
    ];
    const columns = yearColumns(entries, {}, 'days');
    expect(columns.map(c => [c.title, c.subtitle, c.entries.length])).toEqual([
      ['1 March', 'Sunday', 2],
      ['4 March', 'Wednesday', 1],
    ]);
    expect(columns[0].areas).toEqual(['health', 'love']);
  });

  it('moments: picks the richest days of a month, in date order', () => {
    const entries = month('05', 28);
    entries[20] = entry('2026-05-21', { note: 'Rain on the roof all night.' });
    entries[9] = entry('2026-05-10', { id: 'pic' });
    const columns = yearColumns(entries, { pic: [photo('p')] }, 'moments');
    const dates = columns.map(c => c.date);
    expect(dates).toHaveLength(DAYS_PER_MONTH);
    expect(dates).toEqual([...dates].sort());
    expect(dates).toEqual(expect.arrayContaining(['2026-05-10', '2026-05-21']));
  });

  it('moments: leaves bare check-ins out of a day that has a note, but never leaves a month out', () => {
    const entries = [
      entry('2026-02-03'),
      entry('2026-02-03', { areaId: 'love', note: 'Called Anu.' }),
      entry('2026-06-09'),
    ];
    const columns = yearColumns(entries, {}, 'moments');
    expect(columns.map(c => c.entries.map(e => e.areaId))).toEqual([['love'], ['health']]);
  });

  it('moments: spreads the picks out rather than telling one long weekend', () => {
    const entries: ThreadEntry[] = month('05', 5).map(e => ({ ...e, note: `Note ${e.logDate}` }));
    entries.push(...['12', '19', '26'].map(d => entry(`2026-05-${d}`, { note: `Note ${d}` })));
    const dates = yearColumns(entries, {}, 'moments').map(c => c.date);
    expect(dates).toEqual(['2026-05-01', '2026-05-04', '2026-05-12', '2026-05-19']);
  });

  it('months: a few entries each, counting every day and area', () => {
    const entries = [...month('01', 9), entry('2026-04-02', { areaId: 'money' })];
    const columns = yearColumns(entries, {}, 'months');
    expect(columns.map(c => [c.title, c.subtitle, c.entries.length])).toEqual([
      ['January', '9 days', ENTRIES_PER_MONTH],
      ['April', 'One day', 1],
    ]);
  });
});

describe('yearScales', () => {
  it('offers only the scales that differ', () => {
    expect(yearScales(month('01', 5))).toEqual(['days']);
    expect(yearScales([...month('01', 3), ...month('02', 3)])).toEqual(['months', 'days']);
    expect(yearScales([...month('01', 20), ...month('02', 3)])).toEqual(['months', 'moments', 'days']);
  });
});

describe('columnAt', () => {
  const entries = [entry('2026-01-05'), entry('2026-03-02'), entry('2026-03-20'), entry('2026-07-01')];
  it('stays in the month it was in, on the nearest day', () => {
    const days = yearColumns(entries, {}, 'days');
    expect(columnAt(days, '2026-03-20')).toBe(2);
    expect(columnAt(days, '2026-03-01')).toBe(1);
    expect(columnAt(days, '2026-03-14')).toBe(2);
    expect(columnAt(days, '2026-05-01')).toBe(2);
    expect(columnAt(days, '2026-01-01')).toBe(0);
    expect(columnAt(days, '2026-12-01')).toBe(3);
  });
  it('finds the month even before its first check-in', () => {
    expect(columnAt(yearColumns(entries, {}, 'months'), '2026-03-01')).toBe(1);
  });
});

it('summarise counts moments, days and areas, most first', () => {
  const s = summarise([entry('2026-01-01'), entry('2026-01-01', { areaId: 'love' }), entry('2026-01-02', { areaId: 'love' })]);
  expect(s).toMatchObject({ moments: 3, days: 2 });
  expect(s.byArea.map(a => [a.name, a.moments])).toEqual([['Love', 2], ['Health', 1]]);
});

it('coverPhotos takes a few, spread over the year', () => {
  const entries = month('01', 9);
  const photos = Object.fromEntries(entries.map((e, i) => [e.id, [photo(`p${i}`), photo(`x${i}`)]]));
  expect(coverPhotos(entries, photos).map(p => p.id)).toEqual(['p1', 'p4', 'p7']);
  expect(coverPhotos(entries.slice(0, 1), photos).map(p => p.id)).toEqual(['p0']);
  expect(coverPhotos(entries, {})).toEqual([]);
});

it('isQuote needs a note of a fitting length and no photo', () => {
  const ids = Array.from({ length: 40 }, (_, i) => `id-${i}`);
  const quotes = (note: string | null, photos: number): number =>
    ids.filter(id => isQuote(entry('2026-01-01', { id, note }), photos)).length;
  expect(quotes('Rain on the roof all night.', 0)).toBeGreaterThan(5);
  expect(quotes('Rain on the roof all night.', 0)).toBeLessThan(30);
  expect(quotes('Rain on the roof all night.', 1)).toBe(0);
  expect(quotes(null, 0)).toBe(0);
  expect(quotes('x'.repeat(200), 0)).toBe(0);
});
