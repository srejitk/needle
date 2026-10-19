const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** Local-time 'YYYY-MM-DD'. */
export function toLogDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayString(now: Date = new Date()): string {
  return toLogDate(now);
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
