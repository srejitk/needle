import type { AreaId } from '../db/types';
import { MONTHS, nextDay } from './dates';
import { hash } from './hash';
import { fitPrint, type PixelSize } from './photos';
import { isPlain, type Moment, type YearMonth } from './yearReview';

/** The year is drawn on one long strip: a thread across the middle, moments standing above it and hanging below. */
export type Lane = 'above' | 'below';

export interface Lanes {
  /** Room above and below the thread. */
  above: number;
  below: number;
  /** Widest a print may be, set by the screen. */
  maxPrint: number;
  /** How much larger than designed the phone sets text. */
  fontScale: number;
}

export interface Box extends PixelSize {
  left: number;
  top: number;
}

export type MomentLook = 'photos' | 'words' | 'slip' | 'plain';

export interface PlacedMoment {
  moment: Moment;
  look: MomentLook;
  lane: Lane;
  /** Left edge, from the start of the month. */
  x: number;
  width: number;
  /** Where its knot sits on the thread. */
  knotX: number;
  /** Length of the line between the knot and the moment. */
  stem: number;
  /** Prints, the front one first. */
  prints: Box[];
  printsHeight: number;
  /** Most lines of text there is room for. */
  lines: number;
}

export interface MonthStrip {
  month: YearMonth;
  width: number;
  placed: PlacedMoment[];
  /** Days that are only a knot. */
  dots: { key: string; x: number; areaId: AreaId | null }[];
}

export const PRINT_BORDER = 6;
export const TEXT_LINE = { words: 34, longWords: 24, slip: 27 } as const;
/** Everything in a moment that is neither prints nor its main text: the date line and the gaps. */
const CAPTION = 26;
const SLIP_PADDING = 24;
const STEM_MIN = 14;
/** Clear of the edge of the screen's bars. */
const EDGE = 8;

const TITLE_X = 28;
const TITLE_CHAR = 25;
const LANE_GAP = 22;
const KNOT_GAP = 30;
const DOT_GAP = 11;
const MONTH_END = 34;
/** Longest words still set large. */
const LARGE_WORDS = 90;

/** A steady number from 0 to 1 for one moment and purpose. */
function chance(key: string, purpose: string): number {
  return (hash(`${purpose}:${key}`) % 1000) / 999;
}

export function lookOf(moment: Moment): MomentLook {
  if (moment.photos.length > 0) return 'photos';
  if (moment.entry === null) return 'words';
  return isPlain(moment) ? 'plain' : 'slip';
}

export function isLargeWords(text: string): boolean {
  return text.length <= LARGE_WORDS;
}

/** How much of the width the front print takes when there are others, and how much of those it hides. */
const FRONT_SHARE = 0.66;
const TUCKED = 0.18;
/** Several prints may spread wider than one. */
const SPREAD = 1.25;

/** Up to three prints, the first large and the others tucked out from behind its right side. */
export function arrangePrints(photos: PixelSize[], maxWidth: number, maxHeight: number): { boxes: Box[]; size: PixelSize } {
  const [first, ...rest] = photos.slice(0, 3);
  const front = fitPrint(first, rest.length > 0 ? maxWidth * FRONT_SHARE : maxWidth, maxHeight, PRINT_BORDER);
  const boxes: Box[] = [{ left: 0, top: 0, ...front }];
  rest.forEach((photo, i) => {
    const box = fitPrint(photo, front.width * 0.62, front.height * 0.6, PRINT_BORDER);
    boxes.push({
      ...box,
      // Most of it shows; its left edge stays under the front print.
      left: Math.round(front.width - box.width * TUCKED),
      top: i === 0 ? Math.round(front.height - box.height) : 0,
    });
  });
  return {
    boxes,
    size: {
      width: Math.max(...boxes.map(b => b.left + b.width)),
      height: Math.max(...boxes.map(b => b.top + b.height)),
    },
  };
}

interface Sized {
  look: MomentLook;
  width: number;
  prints: Box[];
  printsHeight: number;
  lines: number;
  /** About how tall it will be, to leave it a stem that fits. */
  height: number;
}

const CHAR_WIDTH = { words: 11.5, longWords: 7.6, slip: 9.4 } as const;

function sizeOf(moment: Moment, room: number, lanes: Lanes): Sized {
  const look = lookOf(moment);
  const { fontScale } = lanes;
  const caption = CAPTION * fontScale;
  const style = look === 'words' ? (isLargeWords(moment.text) ? 'words' : 'longWords') : 'slip';
  const lineHeight = TEXT_LINE[style] * fontScale;
  const linesIn = (width: number): number =>
    moment.text ? Math.ceil((moment.text.length * CHAR_WIDTH[style] * fontScale) / width) : 0;

  if (look === 'photos') {
    const maxLines = moment.text ? 2 : 0;
    const maxHeight = Math.max(72, Math.min(250, room - STEM_MIN - caption - maxLines * lineHeight));
    const { boxes, size } = arrangePrints(
      moment.photos,
      moment.photos.length > 1 ? lanes.maxPrint * SPREAD : lanes.maxPrint,
      maxHeight,
    );
    const width = Math.max(size.width, 150);
    const lines = Math.min(maxLines, linesIn(width));
    return { look, width, prints: boxes, printsHeight: size.height, lines: maxLines, height: size.height + caption + lines * lineHeight };
  }
  const width = Math.min(
    lanes.maxPrint,
    look === 'words' ? (style === 'words' ? 236 : 256) : moment.text.length < 26 ? 158 : 204,
  );
  const padding = look === 'slip' ? SLIP_PADDING : 0;
  const lines = Math.max(1, Math.floor((room - STEM_MIN - caption - padding) / lineHeight));
  const height = Math.min(lines, linesIn(width - padding)) * lineHeight + caption + padding;
  return { look, width, prints: [], printsHeight: 0, lines, height };
}

/**
 * Lays one month out from left to right. Knots keep the order of the days; each moment goes to
 * whichever side of the thread has room first, so the two sides interlock.
 */
export function layoutMonth(month: YearMonth, lanes: Lanes): MonthStrip {
  const placed: PlacedMoment[] = [];
  const dots: MonthStrip['dots'] = [];
  // The month's name stands above the thread, so its first moment hangs below.
  const free: Record<Lane, number> = {
    above: TITLE_X + month.name.length * TITLE_CHAR * lanes.fontScale + LANE_GAP,
    below: TITLE_X,
  };
  const plain = [...month.plain];
  let lastKnot = 0;

  for (const moment of month.moments) {
    let before = 0;
    while (before < plain.length && plain[before].date < moment.date) before += 1;
    const days = plain.splice(0, before);

    const lane: Lane = free.below <= free.above ? 'below' : 'above';
    const room = lanes[lane] - EDGE;
    const { height, ...sized } = sizeOf(moment, room, lanes);
    const anchor = Math.round(sized.width * (0.28 + 0.3 * chance(moment.key, 'anchor')));
    // Room on the thread for the plain days between the last moment and this one.
    const nearest = lastKnot + KNOT_GAP + days.length * DOT_GAP;
    const x = Math.round(Math.max(free[lane], nearest - anchor));
    const knotX = x + anchor;
    const slack = Math.max(0, room - STEM_MIN - height);
    placed.push({
      ...sized,
      moment,
      lane,
      x,
      knotX,
      stem: Math.round(STEM_MIN + slack * 0.75 * chance(moment.key, 'stem')),
    });
    days.forEach((day, i) =>
      dots.push({
        key: day.date,
        areaId: day.areaId,
        x: Math.round(lastKnot + ((knotX - lastKnot) * (i + 1)) / (days.length + 1)),
      }),
    );
    free[lane] = x + sized.width + LANE_GAP;
    lastKnot = knotX;
  }

  plain.forEach((day, i) => dots.push({ key: day.date, areaId: day.areaId, x: lastKnot + KNOT_GAP / 2 + (i + 1) * DOT_GAP }));
  const end = Math.max(free.above, free.below, lastKnot + KNOT_GAP + plain.length * DOT_GAP);
  return { month, placed, dots, width: Math.round(end + MONTH_END) };
}

const LEVEL = 56;
const smooth = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** How far the thread wanders from its middle line at `x`. Level at both ends, so stretches join. */
export function threadDrift(x: number, width: number, seed: string): number {
  const a = chance(seed, 'a') * 6;
  const b = chance(seed, 'b') * 6;
  const level = smooth(x / LEVEL) * smooth((width - x) / LEVEL);
  return level * (6 * Math.sin(x / 67 + a) + 3 * Math.sin(x / 31 + b));
}

const STEP = 6;

/** The thread from `from` to `to`, around the middle line `y`. */
export function threadPathAcross(width: number, seed: string, y: number, from = 0, to = width): string {
  const points: string[] = [];
  for (let x = from; x < to; x += STEP) points.push(`${x} ${(y + threadDrift(x, width, seed)).toFixed(2)}`);
  points.push(`${to} ${(y + threadDrift(to, width, seed)).toFixed(2)}`);
  return `M${points.join('L')}`;
}

export interface PosterRow {
  /** The first day in it. */
  key: string;
  /** The month, on the first row that shows it. */
  label: string;
  /** The places the thread runs through, from 1. */
  from: number;
  to: number;
  days: { place: number; areas: AreaId[] }[];
}

export interface PosterLayout {
  /** Days across one row. */
  across: number;
  rows: PosterRow[];
}

const MONTH_ACROSS = 31;
/** A thread shorter than this many rows of so many days is drawn that large, not as a few thin months. */
const MOST_ROWS = 11;

/** Every day from the first kept one to `today`, or to the end of a year that is over. */
function daysThrough(first: string, last: string): string[] {
  const days = [first];
  while (days[days.length - 1] < last) days.push(nextDay(days[days.length - 1]));
  return days;
}

/** The whole year as rows of days: a row a month, or a week or two for a thread that has only begun. */
export function posterLayout(areas: Map<string, AreaId[]>, year: number, today: string): PosterLayout {
  const dates = [...areas.keys()];
  if (dates.length === 0) return { across: MONTH_ACROSS, rows: [] };
  const newest = dates[dates.length - 1];
  const yearEnd = `${year}-12-31`;
  // The thread goes on past its last knot, up to today.
  const last = today > yearEnd ? yearEnd : today > newest ? today : newest;
  const days = daysThrough(dates[0], last);
  const across = [7, 14].find(n => days.length <= n * MOST_ROWS) ?? MONTH_ACROSS;

  const groups = new Map<string, { date: string; place: number }[]>();
  days.forEach((date, i) => {
    const key = across === MONTH_ACROSS ? date.slice(0, 7) : String(Math.floor(i / across));
    const place = across === MONTH_ACROSS ? Number(date.slice(8)) : (i % across) + 1;
    const group = groups.get(key);
    if (group) group.push({ date, place });
    else groups.set(key, [{ date, place }]);
  });

  let named = '';
  const rows = [...groups.values()].map((group): PosterRow => {
    const month = group[0].date.slice(0, 7);
    const label = month === named ? '' : MONTHS[Number(month.slice(5)) - 1];
    named = month;
    return {
      key: group[0].date,
      label,
      from: group[0].place,
      to: group[group.length - 1].place,
      days: group.flatMap(({ date, place }) => {
        const moved = areas.get(date);
        return moved ? [{ place, areas: moved }] : [];
      }),
    };
  });
  return { across, rows };
}
