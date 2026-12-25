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
export const KEPT_PER_MONTH = 3;

type PhotosByCheckin = Record<string, Photo[]>;

/** Everything kept in one year. */
export interface YearData {
  /** Oldest first. */
  entries: ThreadEntry[];
  photosByCheckin: PhotosByCheckin;
  /** The person's own words for a day, by day. */
  notes: Record<string, string>;
}

/** A day's own words, tied to no effort. */
export interface DayNote {
  date: string;
  text: string;
}

export interface YearColumn {
  key: string;
  /** What it covers. */
  span: 'day' | 'month';
  title: string;
  subtitle: string;
  /** The first day in the column, used to keep the place when the scale changes. */
  date: string;
  notes: DayNote[];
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

function groupBy<T>(items: T[], keyOf: (item: T) => string): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const list = groups.get(key);
    if (list) list.push(item);
    else groups.set(key, [item]);
  }
  return [...groups];
}

interface Day {
  date: string;
  entries: ThreadEntry[];
  notes: DayNote[];
}

/** Every day with something on it, oldest first. */
function daysOf({ entries, notes }: YearData): Day[] {
  const byDate = new Map(groupBy(entries, e => e.logDate));
  return [...new Set([...byDate.keys(), ...Object.keys(notes)])].sort().map(date => ({
    date,
    entries: byDate.get(date) ?? [],
    notes: notes[date] ? [{ date, text: notes[date] }] : [],
  }));
}

function monthsOf(data: YearData): [string, Day[]][] {
  return groupBy(daysOf(data), day => day.date.slice(0, 7));
}

/** How much there is to look at: photos first, then the person's own words, then a good day. */
function richness(entry: ThreadEntry, photos: PhotosByCheckin): number {
  const count = photos[entry.id]?.length ?? 0;
  return (count > 0 ? 4 + count * 0.25 : 0) + (entry.note?.trim() ? 2 : 0) + (entry.size === 'full' ? 1 : 0);
}

// Words written for the day itself come before anything on a check-in: nothing asked for them.
const DAY_NOTE = 8;
// Among days with words, the ones with more on them.
const COMPANY = 0.1;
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

function dayColumn({ date, entries, notes }: Day): YearColumn {
  const d = parseLogDate(date);
  return {
    key: date,
    span: 'day',
    title: `${d.getDate()} ${MONTHS[d.getMonth()]}`,
    subtitle: WEEKDAYS[d.getDay()],
    date,
    notes,
    entries,
    areas: areasOf(entries),
  };
}

function momentColumns(data: YearData): YearColumn[] {
  const photos = data.photosByCheckin;
  return monthsOf(data).flatMap(([, days]) => {
    const candidates = days.map(({ date, entries, notes }) => {
      const byRichness = [
        ...notes.map(n => ({ text: n.text, score: DAY_NOTE })),
        ...entries.map(e => ({ text: entryText(e), score: richness(e, photos) })),
      ].sort((a, b) => b.score - a.score);
      // Bare check-ins stay out of a day that has something more to show.
      const rich = entries.filter(e => photos[e.id] || e.note?.trim());
      const best = entries.filter(e => entryText(e) === byRichness[0].text).slice(0, 1);
      const shown = rich.length > 0 || notes.length > 0 ? rich : best;
      const company = byRichness.slice(1).reduce((sum, m) => sum + m.score, 0) * COMPANY;
      return { date, text: byRichness[0].text, score: byRichness[0].score + company, day: { date, notes, entries: shown } };
    });
    return pick(candidates, DAYS_PER_MONTH)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(c => dayColumn(c.day));
  });
}

function monthColumns(data: YearData): YearColumn[] {
  return monthsOf(data).map(([month, days]) => {
    const entries = days.flatMap(d => d.entries);
    const notes = days.flatMap(d => d.notes);
    const picked = pick(
      [
        ...notes.map(kept => ({ kept, date: kept.date, text: kept.text, score: DAY_NOTE })),
        ...entries.map(kept => ({
          kept,
          date: kept.logDate,
          text: entryText(kept),
          score: richness(kept, data.photosByCheckin),
        })),
      ],
      KEPT_PER_MONTH,
    ).map((p): DayNote | ThreadEntry => p.kept);
    return {
      key: month,
      span: 'month',
      title: MONTHS[Number(month.slice(5)) - 1],
      subtitle: days.length === 1 ? 'One day' : `${days.length} days`,
      date: days[0].date,
      notes: notes.filter(n => picked.includes(n)),
      entries: entries.filter(e => picked.includes(e)),
      areas: areasOf(entries),
    };
  });
}

/** The columns of a year at one scale, January first. */
export function yearColumns(data: YearData, scale: YearScale): YearColumn[] {
  switch (scale) {
    case 'months':
      return monthColumns(data);
    case 'moments':
      return momentColumns(data);
    case 'days':
      return daysOf(data).map(dayColumn);
  }
}

/** The scales that show something different from each other, furthest first. */
export function yearScales(data: YearData): YearScale[] {
  const scales: YearScale[] = [];
  if (monthsOf(data).length > 1) scales.push('months');
  if (daysOf(data).length > SHOW_ALL_DAYS) scales.push('moments');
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

export function summarise(data: YearData): YearSummary {
  const { entries, notes } = data;
  return {
    moments: entries.length + Object.keys(notes).length,
    days: daysOf(data).length,
    byArea: groupBy(entries, e => e.areaId)
      .map(([, list]) => ({ areaId: list[0].areaId, name: list[0].areaName, moments: list.length }))
      .sort((a, b) => b.moments - a.moments),
  };
}

const COVER_PHOTOS = 3;

/** A few photos for the opening page, from the start, the middle and the end of the year. */
export function coverPhotos({ entries, photosByCheckin }: YearData): Photo[] {
  const firsts = entries.flatMap(e => photosByCheckin[e.id]?.slice(0, 1) ?? []);
  if (firsts.length <= COVER_PHOTOS) return firsts;
  return Array.from({ length: COVER_PHOTOS }, (_, i) => firsts[Math.floor(((i + 0.5) / COVER_PHOTOS) * firsts.length)]);
}

const QUOTE_MIN = 12;
const QUOTE_MAX = 90;

/** Some notes without a photo are set loose as a line of handwriting instead of a card: always the same ones. */
export function isQuote(entry: ThreadEntry, photoCount: number): boolean {
  const note = entry.note?.trim() ?? '';
  return photoCount === 0 && note.length >= QUOTE_MIN && isShort(note) && hash(entry.id) % 5 < 2;
}

/** Whether words are short enough to set large. */
export function isShort(text: string): boolean {
  return text.length <= QUOTE_MAX;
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
