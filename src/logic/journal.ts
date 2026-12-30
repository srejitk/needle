import type { AreaId, Entry } from '../db/types';
import { MONTHS, WEEKDAYS, daysBefore, parseLogDate } from './dates';
import { formatSeconds } from './voice';

export function yearOf(logDate: string): number {
  return Number(logDate.slice(0, 4));
}

/** '18 October', with the year when it is not the current one. */
export function formatShortDate(logDate: string, today: string): string {
  const d = parseLogDate(logDate);
  const base = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return yearOf(logDate) === yearOf(today) ? base : `${base} ${d.getFullYear()}`;
}

/** 'Today', or 'Sunday, 18 October'. */
export function formatFullDate(logDate: string, today: string): string {
  if (logDate === today) return 'Today';
  return `${WEEKDAYS[parseLogDate(logDate).getDay()]}, ${formatShortDate(logDate, today)}`;
}

/** 'October', with the year when it is not the current one. */
export function formatMonth(month: string, today: string): string {
  const name = MONTHS[Number(month.slice(5, 7)) - 1];
  return yearOf(month) === yearOf(today) ? name : `${name} ${yearOf(month)}`;
}

/** Whether it says why the day mattered. */
export function hasWhy(entry: Entry): boolean {
  return Boolean(entry.text || entry.voice);
}

export function isRestDay(entry: Entry): boolean {
  return entry.kind !== 'entry';
}

export function restDayName(entry: Entry): string {
  return entry.kind === 'hard' ? 'A hard day.' : 'A slow day.';
}

/** The one line that stands for an entry: their words, or what kind of thing it is. */
export function entryLine(entry: Entry): string {
  if (entry.text) return entry.text;
  if (isRestDay(entry)) return restDayName(entry);
  if (entry.did) return entry.did;
  if (entry.voice) return `A voice note, ${formatSeconds(entry.voice.seconds)}`;
  return entry.photos.length > 0 ? 'Why this one?' : '';
}

/** Whether `entryLine` is in their own words. */
export function isTheirWords(entry: Entry): boolean {
  return Boolean(entry.text);
}

/** 'Love · The hill house · 16:40' */
export function entryMeta(entry: Entry, areaName: string | undefined, formatTime: (time: string) => string): string {
  return [areaName, entry.place, entry.at && formatTime(entry.at)].filter(Boolean).join(' · ');
}

/** Photos kept without a reason. A check-in from the older Needle says what it was, so it isn't asked again. */
export function waitingForWhy(entries: Entry[], except?: string): Entry[] {
  return entries.filter(e => e.photos.length > 0 && !hasWhy(e) && !e.did && e.id !== except);
}

export interface GivenBack {
  entry: Entry;
  when: string;
  /** This very date, a year or more ago. */
  sameDate: boolean;
}

const OLD_ENOUGH_DAYS = 20;
/** Days on either side of a hard day that are left in peace. */
const AROUND_HARD_DAYS = 2;

/**
 * One old day to give back. The same date in an earlier year comes first; otherwise a different one
 * each day. Never a hard day or one beside it, and nothing at all right after keeping a hard day.
 */
export function giveBack(entries: Entry[], today: string, after?: Entry): GivenBack | null {
  if (after?.kind === 'hard') return null;
  const tender = new Set(
    entries
      .filter(e => e.kind === 'hard')
      .flatMap(e => Array.from({ length: AROUND_HARD_DAYS * 2 + 1 }, (_, i) => daysBefore(e.logDate, i - AROUND_HARD_DAYS))),
  );
  const latest = daysBefore(today, OLD_ENOUGH_DAYS);
  const pool = entries.filter(e => !isRestDay(e) && hasWhy(e) && e.logDate < latest && e.id !== after?.id && !tender.has(e.logDate));
  const same = pool.find(e => e.logDate.slice(5) === today.slice(5));
  if (same) {
    const years = yearOf(today) - yearOf(same.logDate);
    return { entry: same, sameDate: true, when: years === 1 ? 'A year ago today' : `On this day in ${yearOf(same.logDate)}` };
  }
  const withPhotos = pool.filter(e => e.photos.length > 0);
  const list = withPhotos.length > 0 ? withPhotos : pool;
  if (list.length === 0) return null;
  const dayNumber = Math.round(parseLogDate(today).getTime() / 86_400_000);
  const entry = list[(dayNumber * 7) % list.length];
  return { entry, sameDate: false, when: `From ${formatShortDate(entry.logDate, today)}` };
}

/** Whether every word asked for is somewhere in it: their words, the place, the date, the label. */
export function matches(entry: Entry, query: string, areaName: string | undefined): boolean {
  const d = parseLogDate(entry.logDate);
  const all = [
    entry.text,
    entry.did,
    entry.place,
    areaName,
    isRestDay(entry) ? restDayName(entry) : '',
    `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`,
  ]
    .join(' ')
    .toLocaleLowerCase();
  return query.toLocaleLowerCase().split(/\s+/).filter(Boolean).every(word => all.includes(word));
}

export type ListRow = { kind: 'month'; key: string; month: string } | { kind: 'entry'; key: string; entry: Entry };

/** Entries (newest first) under the months they are in. */
export function listRows(entries: Entry[]): ListRow[] {
  let month = '';
  return entries.flatMap((entry): ListRow[] => {
    const row: ListRow = { kind: 'entry', key: entry.id, entry };
    const of = entry.logDate.slice(0, 7);
    if (of === month) return [row];
    month = of;
    return [{ kind: 'month', key: `month:${of}`, month: of }, row];
  });
}

export function ofArea(entries: Entry[], area: AreaId | null): Entry[] {
  return area ? entries.filter(e => e.areaId === area) : entries;
}

/** What "Relive" plays, oldest first: everything with something to see or hear. */
export function reliveList(entries: Entry[], area: AreaId | null): Entry[] {
  return ofArea(entries, area).filter(e => hasWhy(e) || e.photos.length > 0).reverse();
}

const WEEK = 7;
/** The last seven days, oldest first, slow days and all. */
export function lastWeek(entries: Entry[], today: string): Entry[] {
  const from = daysBefore(today, WEEK - 1);
  return entries.filter(e => e.logDate >= from && e.logDate <= today).reverse();
}

/** The week is offered on Sundays, once it holds a few things. */
export function weekIsReady(entries: Entry[], today: string): boolean {
  return parseLogDate(today).getDay() === 0 && lastWeek(entries, today).length >= 3;
}

/** How long one entry without a voice stays on screen while reliving, in milliseconds. */
export function reliveMs(entry: Entry): number {
  return 3200 + Math.min(4000, (entry.text ?? '').length * 38);
}

export interface CalendarDay {
  date: string;
  day: number;
  entries: Entry[];
  future: boolean;
}

/** A month as a calendar that starts on Monday: the empty places before the 1st, then every day. */
export function calendarMonth(month: string, entries: Entry[], today: string): { lead: number; days: CalendarDay[] } {
  const [y, m] = month.split('-').map(Number);
  const count = new Date(y, m, 0).getDate();
  const byDay = new Map<string, Entry[]>();
  for (const e of entries) {
    if (!e.logDate.startsWith(month)) continue;
    byDay.set(e.logDate, [...(byDay.get(e.logDate) ?? []), e]);
  }
  return {
    lead: (new Date(y, m - 1, 1).getDay() + 6) % 7,
    days: Array.from({ length: count }, (_, i) => {
      const date = `${month}-${String(i + 1).padStart(2, '0')}`;
      return { date, day: i + 1, entries: byDay.get(date) ?? [], future: date > today };
    }),
  };
}

/** The month `count` after 'YYYY-MM' (before it, when negative). */
export function monthsFrom(month: string, count: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + count, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export type DayPart = 'dawn' | 'day' | 'dusk' | 'night';

export function dayPart(hour: number): DayPart {
  if (hour < 5 || hour >= 20) return 'night';
  if (hour < 11) return 'dawn';
  return hour < 17 ? 'day' : 'dusk';
}

export const QUESTIONS = [
  'What the photo doesn’t show',
  'What happened just before this?',
  'What were you thinking about?',
  'What would you forget by next year?',
  'Who would you show this to, and what would you say?',
];
export const WORD_QUESTIONS = [
  'Whatever comes first',
  'What would you forget by next year?',
  'What were you thinking about?',
  'Who would you tell about today?',
];
