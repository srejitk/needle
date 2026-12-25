import type { AreaId, Effort } from '../db/types';
import { WEEKDAYS, daysBefore, formatDayLabel, parseLogDate, previousDay, toLogDate } from './dates';

/** How many days back a forgotten check-in can still be added. */
export const CATCH_UP_DAYS = 7;

function isLogDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && toLogDate(parseLogDate(value)) === value;
}

/**
 * Whether a check-in screen may open for `logDate`. Today and the past week always (a
 * forgotten check-in can be added there); older days only to edit one that exists; the future
 * and anything that is not a date, never.
 */
export function canCheckInOn(logDate: string, today: string, hasExisting: boolean): boolean {
  if (!isLogDate(logDate) || logDate > today) return false;
  if (logDate >= daysBefore(today, CATCH_UP_DAYS)) return true;
  return hasExisting;
}

/** 'Yesterday', or 'Monday, 19 October' (with the year when it is not the current one). */
export function dayLabel(logDate: string, today: string): string {
  if (logDate === previousDay(today)) return 'Yesterday';
  const year = logDate.slice(0, 4) === today.slice(0, 4) ? '' : ` ${logDate.slice(0, 4)}`;
  return `${formatDayLabel(parseLogDate(logDate))}${year}`;
}

export interface PastDayCopy {
  remove: string;
  taken: string;
  announce: string;
  moved: string;
}

/** The words of a check-in screen for a day that is not today. */
export function pastDayCopy(logDate: string, today: string, areaName: string): PastDayCopy {
  const label = dayLabel(logDate, today);
  const yesterday = label === 'Yesterday';
  const taken = yesterday ? 'Taken off yesterday.' : `Taken off ${label}.`;
  return {
    remove: yesterday ? 'Remove from yesterday' : 'Remove from this day',
    taken,
    announce: `${taken} You can put it back for a few seconds.`,
    moved: yesterday ? `${areaName} moved yesterday.` : `${areaName} moved on ${label}.`,
  };
}

/** The efforts whose area is not among `movedAreas`: the ones a day is missing. */
export function unmovedEfforts(efforts: Effort[], movedAreas: readonly AreaId[]): Effort[] {
  return efforts.filter(e => !movedAreas.includes(e.areaId));
}

/** 'yesterday', or 'on Wednesday': how to speak of one of the past seven days. */
export function onDay(logDate: string, today: string): string {
  if (logDate === previousDay(today)) return 'yesterday';
  return `on ${WEEKDAYS[parseLogDate(logDate).getDay()]}`;
}

export interface OpenDay {
  date: string;
  /** The current efforts whose area did not move that day. */
  efforts: Effort[];
}

/** The past week's days that are missing something, newest first. */
export function openDays(
  efforts: Effort[],
  moved: readonly { logDate: string; areaId: AreaId }[],
  today: string,
): OpenDay[] {
  const days: OpenDay[] = [];
  for (let back = 1; back <= CATCH_UP_DAYS; back += 1) {
    const date = daysBefore(today, back);
    const missing = unmovedEfforts(efforts, moved.filter(m => m.logDate === date).map(m => m.areaId));
    if (missing.length > 0) days.push({ date, efforts: missing });
  }
  return days;
}
