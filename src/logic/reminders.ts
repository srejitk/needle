import type { Effort } from '../db/types';
import { DAY_START_HOUR, minutesOf, nextDay, parseLogDate } from './dates';

/** How far ahead nudges are booked. Opening the app books more; two weeks away and they go quiet. */
export const REMINDER_DAYS = 14;

export interface Reminder {
  /** Stable for one effort at one moment, so re-planning leaves the ones already booked alone. */
  id: string;
  effortId: string;
  /** The day it is for, 'YYYY-MM-DD'. */
  logDate: string;
  at: Date;
  title: string;
}

export const REMINDER_PREFIX = 'nudge:';

export function reminderPrefix(effortId: string): string {
  return `${REMINDER_PREFIX}${effortId}:`;
}

interface PlanInput {
  efforts: Effort[];
  /** Efforts that moved today. */
  movedEffortIds: string[];
  /** The person let today be. */
  letBeToday: boolean;
  today: string;
  now: Date;
}

/** One nudge per effort per day, at its time. None for today once it moved or today was let be. */
export function planReminders({ efforts, movedEffortIds, letBeToday, today, now }: PlanInput): Reminder[] {
  const reminders: Reminder[] = [];
  let logDate = today;
  for (let i = 0; i < REMINDER_DAYS; i += 1) {
    for (const effort of efforts) {
      if (i === 0 && (letBeToday || movedEffortIds.includes(effort.id))) continue;
      const minutes = minutesOf(effort.defaultTime);
      const at = parseLogDate(logDate);
      // A time before the day starts (01:00, say) falls on the next calendar date.
      if (minutes < DAY_START_HOUR * 60) at.setDate(at.getDate() + 1);
      at.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
      if (at <= now) continue;
      reminders.push({
        id: `${reminderPrefix(effort.id)}${logDate}T${effort.defaultTime}`,
        effortId: effort.id,
        logDate,
        at,
        title: effort.smallestText,
      });
    }
    logDate = nextDay(logDate);
  }
  return reminders;
}
