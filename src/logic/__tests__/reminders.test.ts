import { REMINDER_DAYS, planReminders } from '../reminders';

const plan = (over = {}) => planReminders({ time: '21:00', keptToday: false, today: '2026-12-30', now: new Date(2026, 11, 30, 12), ...over });

it('books one an evening for two weeks', () => {
  const list = plan();
  expect(list).toHaveLength(REMINDER_DAYS);
  expect(list[0]).toEqual({ id: 'nudge:evening:2026-12-30T21:00', at: new Date(2026, 11, 30, 21) });
  expect(list[2].at).toEqual(new Date(2027, 0, 1, 21));
});
it('leaves today alone once something is kept, or the time has passed', () => {
  expect(plan({ keptToday: true })[0].at.getDate()).toBe(31);
  expect(plan({ now: new Date(2026, 11, 30, 21) })[0].at.getDate()).toBe(31);
});
it('puts a time after midnight on the night of that day', () => {
  expect(plan({ time: '01:00' })[0].at).toEqual(new Date(2026, 11, 31, 1));
});
