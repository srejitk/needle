import type { ThreadEntry } from '../db/types';
import { MONTHS, WEEKDAYS, formatDayLabel, pad, parseLogDate, previousDay } from './dates';
import { sizeLabel, sizeText } from './sizes';

export type QuietKind = 'one' | 'many';

export interface ChapterItem {
  kind: 'chapter';
  key: string;
  title: string;
  date: string;
  /** Set for a day (or run of days) with nothing on it. */
  quiet?: QuietKind;
}

export interface EntryItem {
  kind: 'entry';
  key: string;
  entry: ThreadEntry;
}

export type ThreadItem =
  | ChapterItem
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

/** 'Sunday, 18 October · 07:30 · Good day' (local time; the year is added when it is not the current one). */
export function formatMemoryMeta(entry: ThreadEntry, today: string): string {
  const day = formatDayLabel(parseLogDate(entry.logDate));
  const year = yearOf(entry.logDate) === yearOf(today) ? '' : ` ${yearOf(entry.logDate)}`;
  const at = new Date(entry.createdAt);
  return `${day}${year} · ${pad(at.getHours())}:${pad(at.getMinutes())} · ${sizeLabel(entry.size)}`;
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
): ThreadItem[] {
  const byDate = groupByDate(entries);
  const items: ThreadItem[] = [];

  function pushDay(logDate: string): void {
    items.push({
      kind: 'chapter',
      key: `day:${logDate}`,
      title: dayTitle(logDate, today),
      date: formatShortDate(logDate, today),
    });
    for (const entry of byDate.get(logDate) ?? []) {
      items.push({ kind: 'entry', key: `entry:${entry.id}`, entry });
    }
  }

  const todays = byDate.get(today);
  if (todays) pushDay(today);
  else {
    items.push({
      kind: 'chapter',
      key: `day:${today}`,
      title: 'Today',
      date: formatShortDate(today, today),
    });
    items.push(hasHistory ? { kind: 'stillOpen', key: 'still-open' } : { kind: 'empty', key: 'empty' });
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
        quiet: 'one',
      });
    } else if (run.length > 1) {
      const oldest = run[run.length - 1];
      items.push({
        kind: 'chapter',
        key: `quiet:${oldest}`,
        title: 'Quiet days',
        date: formatDateRange(oldest, run[0], today),
        quiet: 'many',
      });
    }
    run = [];
  }

  const stop = oldestLoadedDate ?? oldestLogDate(entries);
  if (stop !== null) {
    for (let day = previousDay(today); day >= stop; day = previousDay(day)) {
      if (byDate.has(day)) {
        flushRun();
        pushDay(day);
      } else run.push(day);
    }
    flushRun();
  }
  return items;
}
