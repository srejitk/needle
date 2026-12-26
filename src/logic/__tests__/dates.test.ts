import { daysBefore, formatDayLabel, formatTime, minutesIntoDay, minutesOf, nextDay, parseLogDate, previousDay, todayString, toLogDate } from '../dates';

describe('dates', () => {
  it('toLogDate uses local time and zero-pads', () => {
    expect(toLogDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(toLogDate(new Date(2026, 9, 19, 0, 1))).toBe('2026-10-19');
  });

  it('todayString formats the given now', () => {
    expect(todayString(new Date(2026, 11, 31, 12))).toBe('2026-12-31');
  });

  it('the day ends at three in the morning, not at midnight', () => {
    expect(todayString(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
    expect(todayString(new Date(2027, 0, 1, 0, 30))).toBe('2026-12-31');
    expect(todayString(new Date(2027, 0, 1, 2, 59))).toBe('2026-12-31');
    expect(todayString(new Date(2027, 0, 1, 3, 0))).toBe('2027-01-01');
  });

  it('minutesIntoDay puts the small hours last', () => {
    expect(minutesIntoDay(3 * 60)).toBe(0);
    expect(minutesIntoDay(0)).toBeGreaterThan(minutesIntoDay(23 * 60));
  });

  it('formatTime follows the phone', () => {
    expect(formatTime('07:05', true)).toBe('07:05');
    expect(formatTime('07:05', false)).toBe('7:05 am');
    expect(formatTime('00:30', false)).toBe('12:30 am');
    expect(formatTime('12:00', false)).toBe('12:00 pm');
    expect(formatTime('19:30', false)).toBe('7:30 pm');
  });

  it('daysBefore crosses months', () => {
    expect(daysBefore('2026-11-03', 7)).toBe('2026-10-27');
  });

  it('minutesOf converts HH:MM', () => {
    expect(minutesOf('00:00')).toBe(0);
    expect(minutesOf('07:05')).toBe(425);
    expect(minutesOf('23:59')).toBe(1439);
  });

  it('parseLogDate round-trips with toLogDate', () => {
    expect(toLogDate(parseLogDate('2026-02-28'))).toBe('2026-02-28');
  });

  it('formatDayLabel matches the design', () => {
    expect(formatDayLabel(new Date(2026, 9, 19))).toBe('Monday, 19 October');
    expect(formatDayLabel(new Date(2026, 0, 1))).toBe('Thursday, 1 January');
  });
});

describe('previousDay', () => {
  it('steps back one day across month and year boundaries', () => {
    expect(previousDay('2026-10-20')).toBe('2026-10-19');
    expect(previousDay('2026-11-01')).toBe('2026-10-31');
    expect(previousDay('2026-01-01')).toBe('2025-12-31');
    expect(previousDay('2028-03-01')).toBe('2028-02-29');
  });

  it('nextDay crosses month and year ends', () => {
    expect(nextDay('2026-10-31')).toBe('2026-11-01');
    expect(nextDay('2026-12-31')).toBe('2027-01-01');
  });
});

// CI runs this in zones where the clocks change, so some of these days are 23 or 25 hours long.
it('steps through every day of a year without skipping or repeating one', () => {
  const seen = new Set<string>();
  let day = '2026-01-01';
  while (day !== '2027-01-01') {
    seen.add(day);
    const next = nextDay(day);
    expect(previousDay(next)).toBe(day);
    expect(toLogDate(parseLogDate(day))).toBe(day);
    const at = parseLogDate(day);
    at.setHours(12);
    expect(todayString(at)).toBe(day);
    day = next;
  }
  expect(seen.size).toBe(365);
});
