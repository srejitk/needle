import type { AreaId, Entry, PhotoFile } from '../db/types';
import { MONTHS, parseLogDate } from './dates';
import { entryLine, hasWhy, isRestDay } from './journal';

/** Fewer days than this is too short a year to offer unasked. */
export const MIN_REVIEW_DAYS = 3;
/** Most moments shown in full for one month. Every other day is still a knot on the thread. */
export const MOMENTS_PER_MONTH = 7;
/** A month with less to show than this fills up with plain entries, so it is never bare. */
export const MOMENTS_AT_LEAST = 3;

/** One thing to look at: an entry, as the year shows it. */
export interface Moment {
  key: string;
  date: string;
  areaId: AreaId | null;
  areaName: string | null;
  text: string;
  /** Whether it says something in their own words or voice. */
  told: boolean;
  photos: PhotoFile[];
}

/** A day that is only a knot, coloured by the first area on it (null: none). */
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

/** What was kept in one year, oldest first, from entries that are newest first. */
export function entriesOf(year: number, entries: Entry[]): Entry[] {
  return entries.filter(e => e.logDate.startsWith(`${year}-`)).reverse();
}

/** The years with anything on them, newest first. */
export function yearsOf(entries: Entry[]): number[] {
  return [...new Set(entries.map(e => Number(e.logDate.slice(0, 4))))];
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

/** The areas on each day, in the order they came. Empty for a day without any. */
export function areasByDay(entries: Entry[]): Map<string, AreaId[]> {
  return new Map(
    [...groupBy(entries, e => e.logDate)].map(([day, list]) => [
      day,
      [...new Set(list.flatMap(e => (e.areaId ? [e.areaId] : [])))],
    ]),
  );
}

function momentsOf(entries: Entry[], areaNames: Map<AreaId, string>): Moment[] {
  return entries.map(entry => ({
    key: entry.id,
    date: entry.logDate,
    areaId: entry.areaId,
    areaName: (entry.areaId && areaNames.get(entry.areaId)) ?? null,
    // A photo without a why speaks for itself here. This is no place to ask.
    text: hasWhy(entry) || entry.did || isRestDay(entry) ? entryLine(entry) : '',
    told: hasWhy(entry),
    photos: entry.photos,
  }));
}

/** Neither a photo nor anything in their own words: a slow day, or a check-in from the older Needle. */
export function isPlain(moment: Moment): boolean {
  return !moment.told && moment.photos.length === 0;
}

/** How much there is to look at. */
function richness(moment: Moment): number {
  return (moment.photos.length > 0 ? 4 + moment.photos.length * 0.25 : 0) + (moment.told ? 2 : 0);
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
export function yearMonths(entries: Entry[], areaNames: Map<AreaId, string>): YearMonth[] {
  const areas = areasByDay(entries);
  return [...groupBy(momentsOf(entries, areaNames), m => m.date.slice(0, 7))].map(([key, all]) => {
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
export function coverPhotos(entries: Entry[]): PhotoFile[] {
  const firsts = entries.flatMap(e => e.photos.slice(0, 1));
  if (firsts.length <= COVER_PHOTOS) return firsts;
  return Array.from({ length: COVER_PHOTOS }, (_, i) => firsts[Math.floor(((i + 0.5) / COVER_PHOTOS) * firsts.length)]);
}

/** 'Love · 14 October', or '14 October' without an area. */
export function momentMeta(moment: Moment): string {
  const d = parseLogDate(moment.date);
  const day = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return moment.areaName ? `${moment.areaName} · ${day}` : day;
}
