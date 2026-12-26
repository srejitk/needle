import type { Effort } from '../../db/types';
import { REMINDER_DAYS, planReminders } from '../reminders';

const effort = (id: string, defaultTime: string): Effort => ({ id, defaultTime, smallestText: `${id} floor` }) as Effort;
const health = effort('h', '07:00');
const money = effort('m', '19:30');
const base = {
  efforts: [health, money],
  movedEffortIds: [] as string[],
  letBeToday: false,
  today: '2026-10-20',
  now: new Date(2026, 9, 20, 6, 0),
};
const todays = (input: Partial<typeof base>) =>
  planReminders({ ...base, ...input }).filter(r => r.logDate === base.today).map(r => r.effortId);

describe('planReminders', () => {
  it('books one per effort per day, at its time, for two weeks', () => {
    const plan = planReminders(base);
    expect(plan).toHaveLength(2 * REMINDER_DAYS);
    expect(plan[0]).toMatchObject({ effortId: 'h', title: 'h floor', at: new Date(2026, 9, 20, 7, 0) });
    expect(plan[plan.length - 1].at).toEqual(new Date(2026, 10, 2, 19, 30));
    expect(new Set(plan.map(r => r.id)).size).toBe(plan.length);
  });

  it('skips times that have passed', () => {
    expect(todays({ now: new Date(2026, 9, 20, 12, 0) })).toEqual(['m']);
  });

  it('says nothing today about an effort that moved, but does tomorrow', () => {
    expect(todays({ movedEffortIds: ['h'] })).toEqual(['m']);
    expect(planReminders({ ...base, movedEffortIds: ['h'] }).filter(r => r.effortId === 'h')).toHaveLength(13);
  });

  it('says nothing more on a day let be', () => {
    expect(todays({ letBeToday: true })).toEqual([]);
  });

  it('puts a time after midnight at the end of its day', () => {
    const [first] = planReminders({ ...base, efforts: [effort('n', '01:00')] });
    expect(first).toMatchObject({ logDate: '2026-10-20', at: new Date(2026, 9, 21, 1, 0) });
  });

  it('gives an unchanged plan the same ids, and a new time new ones', () => {
    const ids = planReminders(base).map(r => r.id);
    expect(planReminders(base).map(r => r.id)).toEqual(ids);
    expect(ids).not.toContain(planReminders({ ...base, efforts: [effort('h', '07:15')] })[0].id);
  });
});
