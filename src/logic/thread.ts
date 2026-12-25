import type { AreaId, DayPhoto, ThreadEntry } from '../db/types';
import { MONTHS, WEEKDAYS, formatDayLabel, formatTime, pad, parseLogDate, previousDay, todayString } from './dates';
import { sizeLabel, sizeText } from './sizes';

export type QuietKind = 'one' | 'many';

export interface ChapterItem {
  kind: 'chapter';
  key: string;
  title: string;
  date: string;
  /** The log date it opens: for a run of days, the newest. */
  day: string;
  /** Set for a day (or run of days) with nothing on it. */
  quiet?: QuietKind;
}

export interface EntryItem {
  kind: 'entry';
  key: string;
  entry: ThreadEntry;
}

/** What is kept with a day itself: the person's own words, photos, or both. */
export interface NoteItem {
  kind: 'note';
  key: string;
  day: string;
  /** Empty for a day with only photos. */
  text: string;
  photos: DayPhoto[];
}

export type ThreadItem =
  | ChapterItem
  | NoteItem
  | EntryItem
  /** Today, with no thread at all yet. */
  | { kind: 'empty'; key: string }
  /** Today, nothing moved yet, but there are earlier days. */
  | { kind: 'stillOpen'; key: string };

function yearOf(logDate: string): number {
  return Number(logDate.slice(0, 4));
}

/** '18 October', with the year when it is not the current one. */
export function formatShortDate(logDate: string, today: string): string {
  const d = parseLogDate(logDate);
  const base = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return yearOf(logDate) === yearOf(today) ? base : `${base} ${d.getFullYear()}`;
}

/** '19 – 21 October', '30 September – 2 October'; years are added when needed. */
export function formatDateRange(start: string, end: string, today: string): string {
  const a = parseLogDate(start);
  const b = parseLogDate(end);
  const sameYear = a.getFullYear() === b.getFullYear();
  const showYear = !sameYear || yearOf(end) !== yearOf(today);
  const year = (d: Date): string => (showYear ? ` ${d.getFullYear()}` : '');
  if (sameYear && a.getMonth() === b.getMonth()) {
    return `${a.getDate()} – ${b.getDate()} ${MONTHS[b.getMonth()]}${year(b)}`;
  }
  const from = `${a.getDate()} ${MONTHS[a.getMonth()]}${sameYear ? '' : year(a)}`;
  return `${from} – ${b.getDate()} ${MONTHS[b.getMonth()]}${year(b)}`;
}

function dayTitle(logDate: string, today: string): string {
  if (logDate === today) return 'Today';
  if (logDate === previousDay(today)) return 'Yesterday';
  return WEEKDAYS[parseLogDate(logDate).getDay()];
}

/** The text shown for an entry: the note if there is one, otherwise the size they did. */
export function entryText(entry: ThreadEntry): string {
  return entry.note?.trim() || sizeText(entry, entry.size);
}

/**
 * 'Sunday, 18 October · 07:30 · Good day' (local time; the year is added when it is not the
 * current one). A check-in added on a later day has no time: it would be the time of typing.
 */
export function formatMemoryMeta(entry: ThreadEntry, today: string, is24Hour = true): string {
  const day = formatDayLabel(parseLogDate(entry.logDate));
  const year = yearOf(entry.logDate) === yearOf(today) ? '' : ` ${yearOf(entry.logDate)}`;
  const at = new Date(entry.createdAt);
  const time =
    todayString(at) === entry.logDate
      ? ` · ${formatTime(`${pad(at.getHours())}:${pad(at.getMinutes())}`, is24Hour)}`
      : '';
  return `${day}${year}${time} · ${sizeLabel(entry.size)}`;
}

function dayItems(logDate: string, today: string, entries: ThreadEntry[], kept: KeptWithDays): ThreadItem[] {
  const text = kept.notes[logDate] ?? '';
  const photos = kept.dayPhotos[logDate] ?? [];
  return [
    {
      kind: 'chapter',
      key: `day:${logDate}`,
      title: dayTitle(logDate, today),
      date: formatShortDate(logDate, today),
      day: logDate,
    },
    ...(text || photos.length > 0 ? [{ kind: 'note' as const, key: `note:${logDate}`, day: logDate, text, photos }] : []),
    ...entries.map(entry => ({ kind: 'entry' as const, key: `entry:${entry.id}`, entry })),
  ];
}

/** Words and photos kept with days, by log date. */
export interface KeptWithDays {
  notes: Record<string, string>;
  dayPhotos: Record<string, DayPhoto[]>;
}

const NOTHING_KEPT: KeptWithDays = { notes: {}, dayPhotos: {} };

/** The days with words or photos of their own. */
export function keptDays({ notes, dayPhotos }: KeptWithDays): string[] {
  return [...new Set([...Object.keys(notes), ...Object.keys(dayPhotos)])];
}

/** The oldest log date among the entries, or null when there are none. */
export function oldestLogDate(entries: ThreadEntry[]): string | null {
  return entries.reduce<string | null>((min, e) => (min === null || e.logDate < min ? e.logDate : min), null);
}

function groupByDate(entries: ThreadEntry[]): Map<string, ThreadEntry[]> {
  const byDate = new Map<string, ThreadEntry[]>();
  for (const entry of entries) {
    const list = byDate.get(entry.logDate);
    if (list) list.push(entry);
    else byDate.set(entry.logDate, [entry]);
  }
  for (const list of byDate.values()) {
    list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  return byDate;
}

/** A narrower look at the thread: one area, one month to start from, or both. */
export interface ThreadView {
  areaId: AreaId | null;
  /** 'YYYY-MM': the thread starts at the end of this month. */
  month: string | null;
}

export const WHOLE_THREAD: ThreadView = { areaId: null, month: null };

/** The first day of the month after 'YYYY-MM', as 'YYYY-MM-DD'. */
export function monthEnd(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return m === 12 ? `${y + 1}-01-01` : `${y}-${pad(m + 1)}-01`;
}

/** 'October', with the year when it is not the current one. */
export function monthLabel(month: string, today: string): string {
  const [y, m] = month.split('-').map(Number);
  return y === yearOf(today) ? MONTHS[m - 1] : `${MONTHS[m - 1]} ${y}`;
}

/**
 * The chapters of a narrower view: only days with something on them. A gap in one area is not a
 * quiet day, so none are drawn, and nothing is said about today.
 */
export function buildViewChapters(
  entries: ThreadEntry[],
  today: string,
  kept: KeptWithDays = NOTHING_KEPT,
): ThreadItem[] {
  const byDate = groupByDate(entries);
  const days = [...new Set([...byDate.keys(), ...keptDays(kept)])].sort().reverse();
  return days.flatMap(day => dayItems(day, today, byDate.get(day) ?? [], kept));
}

/**
 * Turns loaded check-ins into the flat list the Thread draws, newest day first.
 * Days between today and the oldest loaded day with nothing on them become quiet
 * chapters (a run of two or more collapses into one). Nothing older than
 * `oldestLoadedDate` is invented.
 */
export function buildChapters(
  entries: ThreadEntry[],
  today: string,
  oldestLoadedDate: string | null,
  hasHistory: boolean,
  letBe = false,
  kept: KeptWithDays = NOTHING_KEPT,
): ThreadItem[] {
  const byDate = groupByDate(entries);
  const items: ThreadItem[] = [];

  function pushDay(logDate: string): void {
    items.push(...dayItems(logDate, today, byDate.get(logDate) ?? [], kept));
  }

  const todays = byDate.get(today);
  if (todays) pushDay(today);
  else {
    const [chapter, ...rest] = dayItems(today, today, [], kept);
    // "Let it be" was their word on today, so it reads like any other quiet day.
    items.push(hasHistory && letBe && rest.length === 0 ? { ...(chapter as ChapterItem), quiet: 'one' } : chapter, ...rest);
    if (!hasHistory || !letBe) items.push(hasHistory ? { kind: 'stillOpen', key: 'still-open' } : { kind: 'empty', key: 'empty' });
  }

  // Quiet run, newest day first: [first (newest) ... last (oldest)].
  let run: string[] = [];
  function flushRun(): void {
    if (run.length === 1) {
      const day = run[0];
      items.push({
        kind: 'chapter',
        key: `quiet:${day}`,
        title: dayTitle(day, today),
        date: formatShortDate(day, today),
        day,
        quiet: 'one',
      });
    } else if (run.length > 1) {
      const oldest = run[run.length - 1];
      items.push({
        kind: 'chapter',
        key: `quiet:${oldest}`,
        title: 'Quiet days',
        date: formatDateRange(oldest, run[0], today),
        day: run[0],
        quiet: 'many',
      });
    }
    run = [];
  }

  const stop = oldestLoadedDate ?? oldestLogDate(entries);
  if (stop !== null) {
    for (let day = previousDay(today); day >= stop; day = previousDay(day)) {
      if (byDate.has(day) || kept.notes[day] || kept.dayPhotos[day]) {
        flushRun();
        pushDay(day);
      } else run.push(day);
    }
    flushRun();
  }
  return items;
}
