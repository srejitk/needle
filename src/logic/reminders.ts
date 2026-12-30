import { DAY_START_HOUR, minutesOf, nextDay, parseLogDate } from './dates';

/** How far ahead reminders are booked. Opening the app books more; two weeks away and they go quiet. */
export const REMINDER_DAYS = 14;

/** Also what the older Needle's task reminders start with, so an update clears those away. */
export const REMINDER_PREFIX = 'nudge:';

export interface Reminder {
  /** Stable for one day and time, so re-planning leaves the ones already booked alone. */
  id: string;
  at: Date;
}

interface PlanInput {
  /** 'HH:MM' */
  time: string;
  /** Something is already kept today. */
  keptToday: boolean;
  today: string;
  now: Date;
}

/** One reminder an evening, and none today once something is kept. */
export function planReminders({ time, keptToday, today, now }: PlanInput): Reminder[] {
  const minutes = minutesOf(time);
  const reminders: Reminder[] = [];
  let day = today;
  for (let i = 0; i < REMINDER_DAYS; i += 1) {
    const at = parseLogDate(day);
    // A time before the day starts (01:00, say) falls on the next calendar date.
    if (minutes < DAY_START_HOUR * 60) at.setDate(at.getDate() + 1);
    at.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
    if (at > now && !(i === 0 && keptToday)) reminders.push({ id: `${REMINDER_PREFIX}evening:${day}T${time}`, at });
    day = nextDay(day);
  }
  return reminders;
}
