import type { AreaId, DayPhoto, Photo, PhotoFile, ThreadEntry } from '../db/types';
import { MONTHS, parseLogDate } from './dates';
import { entryText } from './thread';

/** Fewer days than this is too short a year to offer unasked. */
export const MIN_REVIEW_DAYS = 3;
/** Most moments shown in full for one month. Every other day is still a knot on the thread. */
export const MOMENTS_PER_MONTH = 7;
/** A month with less to show than this fills up with plain check-ins, so it is never bare. */
export const MOMENTS_AT_LEAST = 3;

/** Everything kept in one year. */
export interface YearData {
  /** Oldest first. */
  entries: ThreadEntry[];
  photosByCheckin: Record<string, Photo[]>;
  /** The person's own words for a day, by log date. */
  notes: Record<string, string>;
  /** Photos kept with a day itself, by log date. */
  dayPhotos: Record<string, DayPhoto[]>;
}

/** One thing to look at: a day's own words and photos, or a check-in. */
export interface Moment {
  key: string;
  date: string;
  /** Null for a day itself. */
  entry: ThreadEntry | null;
  text: string;
  photos: PhotoFile[];
}

/** A day that is only a knot, coloured by the first area that moved (null: words or photos only). */
export interface PlainDay {
  date: string;
  areaId: AreaId | null;
}

export interface YearMonth {
  /** 'YYYY-MM' */
  key: string;
  name: string;
  /** Picked to be seen, oldest first. */
  moments: Moment[];
  /** The days with none of those, oldest first. */
  plain: PlainDay[];
}

/** The year worth looking back on now: the ending one in December, the one just gone in January. */
export function reviewYear(today: string): number | null {
  const [year, month] = today.split('-').map(Number);
  if (month === 12) return year;
  return month === 1 ? year - 1 : null;
}

/** The first day of the year and the first day after it. */
export function yearBounds(year: number): { from: string; before: string } {
  return { from: `${year}-01-01`, before: `${year + 1}-01-01` };
}

/** Whether a route's year is one we can show, as a number. */
export function parseYear(value: string | undefined): number | null {
  return value && /^[1-9]\d{3}$/.test(value) ? Number(value) : null;
}

function groupBy<T>(items: T[], keyOf: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const list = groups.get(key);
    if (list) list.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

/** Every day with anything on it, oldest first. */
export function daysOf({ entries, notes, dayPhotos }: YearData): string[] {
  return [...new Set([...entries.map(e => e.logDate), ...Object.keys(notes), ...Object.keys(dayPhotos)])].sort();
}

/** The areas that moved on each day, in the order they did. Empty for a day with only its own words or photos. */
export function areasByDay(data: YearData): Map<string, AreaId[]> {
  const byDate = groupBy(data.entries, e => e.logDate);
  return new Map(daysOf(data).map(day => [day, [...new Set((byDate.get(day) ?? []).map(e => e.areaId))]]));
}

function momentsOf(data: YearData): Moment[] {
  const byDate = groupBy(data.entries, e => e.logDate);
  return daysOf(data).flatMap(date => {
    const text = data.notes[date] ?? '';
    const photos = data.dayPhotos[date] ?? [];
    const own: Moment[] = text || photos.length > 0 ? [{ key: `day:${date}`, date, entry: null, text, photos }] : [];
    const checkins = (byDate.get(date) ?? []).map(
      (entry): Moment => ({
        key: entry.id,
        date,
        entry,
        text: entryText(entry),
        photos: data.photosByCheckin[entry.id] ?? [],
      }),
    );
    return [...own, ...checkins];
  });
}

/** A check-in with neither a photo nor words of its own. */
export function isPlain(moment: Moment): boolean {
  return moment.entry !== null && !moment.entry.note?.trim() && moment.photos.length === 0;
}

/** How much there is to look at. What was kept for the day itself comes first: nothing asked for it. */
function richness(moment: Moment): number {
  const photos = moment.photos.length > 0 ? 4 + moment.photos.length * 0.25 : 0;
  if (moment.entry === null) return 8 + photos;
  return photos + (moment.entry.note?.trim() ? 2 : 0) + (moment.entry.size === 'full' ? 1 : 0);
}

const REPEATED = 2;
const CLOSE_BY = 1.5;
const CLOSE_BY_DAYS = 3;

/**
 * Picks the `count` richest, one at a time, leaning away from words already picked and from days
 * right beside them, so a month is not told by one weekend or one sentence.
 */
function pick(candidates: Moment[], count: number): Moment[] {
  const left = [...candidates];
  const picked: Moment[] = [];
  const dayOf = (m: Moment): number => Number(m.date.slice(8));
  const worth = (m: Moment): number =>
    richness(m) -
    (picked.some(p => p.text === m.text) ? REPEATED : 0) -
    (picked.some(p => Math.abs(dayOf(p) - dayOf(m)) < CLOSE_BY_DAYS) ? CLOSE_BY : 0);
  while (left.length > 0 && picked.length < count) {
    const best = left.reduce((a, b) => (worth(b) > worth(a) ? b : a));
    left.splice(left.indexOf(best), 1);
    picked.push(best);
  }
  return picked;
}

/** The months with anything in them, January first. */
export function yearMonths(data: YearData): YearMonth[] {
  const areas = areasByDay(data);
  return [...groupBy(momentsOf(data), m => m.date.slice(0, 7))].map(([key, all]) => {
    const rich = all.filter(m => !isPlain(m));
    const chosen = pick(rich, MOMENTS_PER_MONTH);
    if (chosen.length < MOMENTS_AT_LEAST) chosen.push(...pick(all.filter(isPlain), MOMENTS_AT_LEAST - chosen.length));
    const seen = new Set(chosen.map(m => m.date));
    const days = [...new Set(all.map(m => m.date))];
    return {
      key,
      name: MONTHS[Number(key.slice(5)) - 1],
      moments: all.filter(m => chosen.includes(m)),
      plain: days.filter(d => !seen.has(d)).map(date => ({ date, areaId: areas.get(date)?.[0] ?? null })),
    };
  });
}

const COVER_PHOTOS = 3;

/** A few photos for the cover, from the start, the middle and the end of the year. */
export function coverPhotos(data: YearData): PhotoFile[] {
  const firsts = momentsOf(data).flatMap(m => m.photos.slice(0, 1));
  if (firsts.length <= COVER_PHOTOS) return firsts;
  return Array.from({ length: COVER_PHOTOS }, (_, i) => firsts[Math.floor(((i + 0.5) / COVER_PHOTOS) * firsts.length)]);
}

/** 'Love · 14 October', or '14 October' for a day itself. */
export function momentMeta(moment: Moment): string {
  const d = parseLogDate(moment.date);
  const day = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return moment.entry ? `${moment.entry.areaName} · ${day}` : day;
}
