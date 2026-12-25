import type { AreaId, Effort } from '../db/types';
import { daysBefore, formatDayLabel, parseLogDate, previousDay, toLogDate } from './dates';

/** How many days back the thread offers to add a forgotten check-in. Any day can be opened from the thread itself. */
export const CATCH_UP_DAYS = 7;

function isLogDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && toLogDate(parseLogDate(value)) === value;
}

/** Whether a day can be opened and changed: today and every day before it, never the future or anything that is not a date. */
export function canCheckInOn(logDate: string, today: string): boolean {
  return isLogDate(logDate) && logDate <= today;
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
