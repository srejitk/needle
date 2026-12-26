import type { AreaId, ThreadEntry } from '../../db/types';
import type { Moment, PlainDay, YearMonth } from '../yearReview';
import { arrangePrints, layoutMonth, posterLayout, threadDrift, threadPathAcross, type Lanes } from '../yearStrip';

const lanes: Lanes = { above: 320, below: 360, maxPrint: 265, fontScale: 1 };
const day = (n: number): string => `2026-05-${String(n).padStart(2, '0')}`;

function moment(n: number, over: Partial<Moment> = {}): Moment {
  const entry = { id: `c${n}`, areaId: 'love', note: 'x' } as ThreadEntry;
  return { key: `c${n}`, date: day(n), entry, text: 'Called Mira on the walk to the station.', photos: [], ...over };
}
const pictured = (n: number, sizes: [number, number][]): Moment =>
  moment(n, { photos: sizes.map(([width, height], i) => ({ id: `p${n}${i}`, width, height }) as Moment['photos'][0]) });

const may = (moments: Moment[], plain: PlainDay[] = []): YearMonth => ({ key: '2026-05', name: 'May', moments, plain });

const mixed = [
  pictured(2, [[1600, 1200], [900, 1600], [1200, 1200]]),
  moment(4),
  moment(9, { key: 'day', entry: null, text: 'Did nothing. Lovely.' }),
  pictured(12, [[900, 1600]]),
  moment(15, { entry: null, text: 'w '.repeat(300) }),
  moment(21),
  pictured(28, [[1600, 900], [1600, 900]]),
];

describe('layoutMonth', () => {
  it.each([
    ['a tall phone', lanes],
    ['a small phone with large text', { above: 190, below: 215, maxPrint: 217, fontScale: 1.3 }],
  ])('keeps moments apart, in order and inside the strip on %s', (_, room) => {
    const strip = layoutMonth(may(mixed), room);
    const knots = strip.placed.map(p => p.knotX);
    expect(knots).toEqual([...knots].sort((a, b) => a - b));
    for (const lane of ['above', 'below'] as const) {
      const side = strip.placed.filter(p => p.lane === lane);
      side.slice(1).forEach((p, i) => expect(p.x).toBeGreaterThan(side[i].x + side[i].width));
    }
    for (const p of strip.placed) {
      expect(p.x + p.width).toBeLessThanOrEqual(strip.width);
      expect(p.knotX).toBeGreaterThan(p.x);
      expect(p.knotX).toBeLessThan(p.x + p.width);
      expect(p.stem).toBeGreaterThan(0);
      expect(p.look === 'photos' ? p.printsHeight : p.lines * 24).toBeLessThan(room[p.lane]);
    }
    expect(new Set(strip.placed.map(p => p.lane)).size).toBe(2);
  });

  it('starts below, clear of the name of the month', () => {
    expect(layoutMonth(may([moment(1)]), lanes).placed[0].lane).toBe('below');
  });

  it('gives every plain day a knot of its own, between the moments around it', () => {
    const plain = [1, 3, 5, 6, 7, 8, 30].map(n => ({ date: day(n), areaId: 'work' as AreaId }));
    const { dots, placed, width } = layoutMonth(may([moment(4), moment(9)], plain), lanes);
    const [four, nine] = placed.map(p => p.knotX);
    const x = Object.fromEntries(dots.map(d => [d.key, d.x]));
    expect(x[day(3)]).toBeLessThan(four);
    expect(x[day(5)]).toBeGreaterThan(four);
    expect(x[day(8)]).toBeLessThan(nine);
    expect(x[day(30)]).toBeGreaterThan(nine);
    expect(x[day(30)]).toBeLessThan(width);
    const all = [...dots.map(d => d.x), four, nine].sort((a, b) => a - b);
    all.slice(1).forEach((at, i) => expect(at - all[i]).toBeGreaterThanOrEqual(8));
  });
});

it('arrangePrints keeps three prints within the width, the first largest', () => {
  const { boxes, size } = arrangePrints([[1600, 1200], [900, 1600], [1600, 900], [1, 1]].map(([width, height]) => ({ width, height })), 260, 240);
  expect(boxes).toHaveLength(3);
  expect(size.width).toBeLessThanOrEqual(262);
  expect(size.height).toBeLessThanOrEqual(242);
  for (const box of boxes) {
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.top).toBeGreaterThanOrEqual(0);
    expect(box.width).toBeLessThanOrEqual(boxes[0].width);
  }
});

it('the thread is level at both ends of a stretch, so the next one joins it', () => {
  expect(threadDrift(0, 700, '2026-05')).toBeCloseTo(0);
  expect(threadDrift(700, 700, '2026-05')).toBeCloseTo(0);
  const path = threadPathAcross(700, '2026-05', 300);
  expect(path.startsWith('M0 300.00')).toBe(true);
  expect(path.endsWith('L700 300.00')).toBe(true);
});

describe('posterLayout', () => {
  const year = new Map<string, AreaId[]>([['2026-03-20', ['work']], ['2026-12-02', []]]);
  it('is a row a month for a long thread, from where it began to today', () => {
    const { across, rows } = posterLayout(year, 2026, '2026-12-25');
    expect(across).toBe(31);
    expect(rows).toHaveLength(10);
    expect(rows[0]).toMatchObject({ label: 'March', from: 20, to: 31, days: [{ place: 20, areas: ['work'] }] });
    expect(rows[9]).toMatchObject({ label: 'December', from: 1, to: 25, days: [{ place: 2, areas: [] }] });
  });
  it('runs to the end of a year that is over', () => {
    expect(posterLayout(year, 2026, '2027-01-04').rows.at(-1)).toMatchObject({ to: 31 });
  });
  it('is weeks, drawn larger, for a thread that has only begun, naming each month once', () => {
    const { across, rows } = posterLayout(new Map([['2026-11-24', ['love']], ['2026-12-09', []]]), 2026, '2026-12-11');
    expect(across).toBe(7);
    expect(rows.map(r => [r.label, r.from, r.to, r.days.map(d => d.place)])).toEqual([
      ['November', 1, 7, [1]],
      ['December', 1, 7, []],
      ['', 1, 4, [2]],
    ]);
  });
  it('is empty for an empty year', () => {
    expect(posterLayout(new Map(), 2026, '2026-12-25').rows).toEqual([]);
  });
});
