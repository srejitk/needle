import type { AreaId, Photo, ThreadEntry } from '../db/types';
import { MONTHS, WEEKDAYS, parseLogDate } from './dates';
import { hash } from './hash';
import { entryText } from './thread';

/** How close the carousel looks: a column a month, a column for each picked day, or every day. */
export type YearScale = 'months' | 'moments' | 'days';

/** Fewer days than this is too short a year to offer unasked. */
export const MIN_REVIEW_DAYS = 3;
/** Up to this many days are all shown; picking among them would only hide things. */
export const SHOW_ALL_DAYS = 12;
export const DAYS_PER_MONTH = 4;
export const ENTRIES_PER_MONTH = 3;

type PhotosByCheckin = Record<string, Photo[]>;

export interface YearColumn {
  key: string;
  /** What it covers. */
  span: 'day' | 'month';
  title: string;
  subtitle: string;
  /** The first day in the column, used to keep the place when the scale changes. */
  date: string;
  entries: ThreadEntry[];
  /** The areas that moved, in the order they first did. */
  areas: AreaId[];
}

export interface YearSummary {
  moments: number;
  days: number;
  byArea: { areaId: AreaId; name: string; moments: number }[];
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

/** Days of the year still to come after `today`; 0 once it is over. */
export function daysLeftIn(year: number, today: string): number {
  if (Number(today.slice(0, 4)) !== year) return 0;
  // Rounded, because a day is 23 or 25 hours long when the clocks change.
  return Math.round((new Date(year, 11, 31).getTime() - parseLogDate(today).getTime()) / 86_400_000);
}

function groupBy(entries: ThreadEntry[], keyOf: (entry: ThreadEntry) => string): [string, ThreadEntry[]][] {
  const groups = new Map<string, ThreadEntry[]>();
  for (const entry of entries) {
    const key = keyOf(entry);
    const list = groups.get(key);
    if (list) list.push(entry);
    else groups.set(key, [entry]);
  }
  return [...groups];
}

const byDay = (entry: ThreadEntry): string => entry.logDate;
const byMonth = (entry: ThreadEntry): string => entry.logDate.slice(0, 7);

/** How much there is to look at: photos first, then the person's own words, then a good day. */
function richness(entry: ThreadEntry, photos: PhotosByCheckin): number {
  const count = photos[entry.id]?.length ?? 0;
  return (count > 0 ? 4 + count * 0.25 : 0) + (entry.note?.trim() ? 2 : 0) + (entry.size === 'full' ? 1 : 0);
}

const REPEATED = 2;
const CLOSE_BY = 1.5;
const CLOSE_BY_DAYS = 3;

interface Candidate {
  date: string;
  text: string;
  score: number;
}

/**
 * Picks the `count` richest, one at a time, leaning away from words already picked and from days
 * right beside them, so a month is not told by one weekend or one sentence.
 */
function pick<T extends Candidate>(candidates: T[], count: number): T[] {
  const left = [...candidates];
  const picked: T[] = [];
  while (left.length > 0 && picked.length < count) {
    const worth = (c: T): number => {
      const repeated = picked.some(p => p.text === c.text);
      const near = picked.some(p => Math.abs(Number(p.date.slice(8)) - Number(c.date.slice(8))) < CLOSE_BY_DAYS);
      return c.score - (repeated ? REPEATED : 0) - (near ? CLOSE_BY : 0);
    };
    const best = left.reduce((a, b) => (worth(b) > worth(a) ? b : a));
    left.splice(left.indexOf(best), 1);
    picked.push(best);
  }
  return picked;
}

function areasOf(entries: ThreadEntry[]): AreaId[] {
  return [...new Set(entries.map(e => e.areaId))];
}

function dayColumn(date: string, entries: ThreadEntry[]): YearColumn {
  const d = parseLogDate(date);
  return {
    key: date,
    span: 'day',
    title: `${d.getDate()} ${MONTHS[d.getMonth()]}`,
    subtitle: WEEKDAYS[d.getDay()],
    date,
    entries,
    areas: areasOf(entries),
  };
}

function momentColumns(entries: ThreadEntry[], photos: PhotosByCheckin): YearColumn[] {
  return groupBy(entries, byMonth).flatMap(([, monthEntries]) => {
    const days = groupBy(monthEntries, byDay).map(([date, all]) => {
      // Bare check-ins stay out of a day that has something more to show.
      const rich = all.filter(e => photos[e.id] || e.note?.trim());
      const best = all.reduce((a, b) => (richness(b, photos) > richness(a, photos) ? b : a));
      return {
        date,
        text: entryText(best),
        score: richness(best, photos),
        shown: rich.length > 0 ? rich : [best],
      };
    });
    return pick(days, DAYS_PER_MONTH)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(day => dayColumn(day.date, day.shown));
  });
}

function monthColumns(entries: ThreadEntry[], photos: PhotosByCheckin): YearColumn[] {
  return groupBy(entries, byMonth).map(([month, all]) => {
    const days = new Set(all.map(e => e.logDate)).size;
    const shown = pick(
      all.map(entry => ({ entry, date: entry.logDate, text: entryText(entry), score: richness(entry, photos) })),
      ENTRIES_PER_MONTH,
    ).map(p => p.entry);
    return {
      key: month,
      span: 'month',
      title: MONTHS[Number(month.slice(5)) - 1],
      subtitle: days === 1 ? 'One day' : `${days} days`,
      date: all[0].logDate,
      entries: all.filter(e => shown.includes(e)),
      areas: areasOf(all),
    };
  });
}

/** The columns of a year at one scale, January first. `entries` are the year's, oldest first. */
export function yearColumns(entries: ThreadEntry[], photos: PhotosByCheckin, scale: YearScale): YearColumn[] {
  switch (scale) {
    case 'months':
      return monthColumns(entries, photos);
    case 'moments':
      return momentColumns(entries, photos);
    case 'days':
      return groupBy(entries, byDay).map(([date, all]) => dayColumn(date, all));
  }
}

/** The scales that show something different from each other, furthest first. */
export function yearScales(entries: ThreadEntry[]): YearScale[] {
  const scales: YearScale[] = [];
  if (new Set(entries.map(byMonth)).size > 1) scales.push('months');
  if (new Set(entries.map(byDay)).size > SHOW_ALL_DAYS) scales.push('moments');
  return [...scales, 'days'];
}

/**
 * Where to land when the scale changes: the column nearest `date` in the same month, so the place
 * is kept. With nothing from that month, the last column before it.
 */
export function columnAt(columns: YearColumn[], date: string): number {
  const dayOf = (d: string): number => Number(d.slice(8));
  let nearest = -1;
  columns.forEach((c, i) => {
    if (c.date.slice(0, 7) !== date.slice(0, 7)) return;
    const closer = nearest < 0 || Math.abs(dayOf(c.date) - dayOf(date)) < Math.abs(dayOf(columns[nearest].date) - dayOf(date));
    if (closer) nearest = i;
  });
  if (nearest >= 0) return nearest;
  const next = columns.findIndex(c => c.date > date);
  return Math.max(0, (next < 0 ? columns.length : next) - 1);
}

export function summarise(entries: ThreadEntry[]): YearSummary {
  return {
    moments: entries.length,
    days: new Set(entries.map(byDay)).size,
    byArea: groupBy(entries, e => e.areaId)
      .map(([, list]) => ({ areaId: list[0].areaId, name: list[0].areaName, moments: list.length }))
      .sort((a, b) => b.moments - a.moments),
  };
}

const COVER_PHOTOS = 3;

/** A few photos for the opening page, from the start, the middle and the end of the year. */
export function coverPhotos(entries: ThreadEntry[], photos: PhotosByCheckin): Photo[] {
  const firsts = entries.flatMap(e => photos[e.id]?.slice(0, 1) ?? []);
  if (firsts.length <= COVER_PHOTOS) return firsts;
  return Array.from({ length: COVER_PHOTOS }, (_, i) => firsts[Math.floor(((i + 0.5) / COVER_PHOTOS) * firsts.length)]);
}

const QUOTE_MIN = 12;
const QUOTE_MAX = 90;

/** Some notes without a photo are set loose as a line of handwriting instead of a card: always the same ones. */
export function isQuote(entry: ThreadEntry, photoCount: number): boolean {
  const note = entry.note?.trim() ?? '';
  return photoCount === 0 && note.length >= QUOTE_MIN && note.length <= QUOTE_MAX && hash(entry.id) % 5 < 2;
}

/** 'Love · 14 October', or only 'Love' under a heading that already gives the day. */
export function momentMeta(entry: ThreadEntry, withDate: boolean): string {
  if (!withDate) return entry.areaName;
  const d = parseLogDate(entry.logDate);
  return `${entry.areaName} · ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** Whether a route's year is one we can show, as a number. */
export function parseYear(value: string | undefined): number | null {
  return value && /^[1-9]\d{3}$/.test(value) ? Number(value) : null;
}
