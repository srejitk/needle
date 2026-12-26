export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** Local-time 'YYYY-MM-DD'. */
export function toLogDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The hour a new day starts. Until then it is still last night, so a 00:30 check-in lands on the day being ended. */
export const DAY_START_HOUR = 3;

/** The day `now` belongs to, as 'YYYY-MM-DD'. */
export function todayString(now: Date = new Date()): string {
  const day = toLogDate(now);
  return now.getHours() < DAY_START_HOUR ? previousDay(day) : day;
}

/** Minutes since the day started (03:00), for ordering clock times (minutes since midnight) within one day. */
export function minutesIntoDay(clockMinutes: number): number {
  return (clockMinutes - DAY_START_HOUR * 60 + 1440) % 1440;
}

/** 'HH:MM' as the phone shows times: '19:30' or '7:30 pm'. */
export function formatTime(time: string, is24Hour: boolean): string {
  if (is24Hour) return time;
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${pad(m)} ${h < 12 ? 'am' : 'pm'}`;
}

/** Minutes since midnight for 'HH:MM'. */
export function minutesOf(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

/** Parses 'YYYY-MM-DD' as a local date. */
export function parseLogDate(logDate: string): Date {
  const [y, m, d] = logDate.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** 'Monday, 19 October' */
export function formatDayLabel(date: Date): string {
  return `${WEEKDAYS[date.getDay()]}, ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/** The calendar day before 'YYYY-MM-DD', as 'YYYY-MM-DD'. */
export function previousDay(logDate: string): string {
  const d = parseLogDate(logDate);
  d.setDate(d.getDate() - 1);
  return toLogDate(d);
}

/** The day `count` days before 'YYYY-MM-DD'. */
export function daysBefore(logDate: string, count: number): string {
  const d = parseLogDate(logDate);
  d.setDate(d.getDate() - count);
  return toLogDate(d);
}

/** The calendar day after 'YYYY-MM-DD', as 'YYYY-MM-DD'. */
export function nextDay(logDate: string): string {
  const d = parseLogDate(logDate);
  d.setDate(d.getDate() + 1);
  return toLogDate(d);
}
