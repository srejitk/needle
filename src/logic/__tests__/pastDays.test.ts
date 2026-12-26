import type { Effort } from '../../db/types';
import { canCheckInOn, dayLabel, onDay, openDays, pastDayCopy, unmovedEfforts } from '../pastDays';

const TODAY = '2026-10-20';

describe('canCheckInOn', () => {
  it('always allows today and the past seven days', () => {
    expect(canCheckInOn(TODAY, TODAY, false)).toBe(true);
    expect(canCheckInOn('2026-10-19', TODAY, false)).toBe(true);
    expect(canCheckInOn('2026-10-19', TODAY, true)).toBe(true);
    expect(canCheckInOn('2026-10-13', TODAY, false)).toBe(true);
  });

  it('allows older days only when a check-in exists', () => {
    expect(canCheckInOn('2026-10-12', TODAY, true)).toBe(true);
    expect(canCheckInOn('2026-10-12', TODAY, false)).toBe(false);
    expect(canCheckInOn('2025-01-01', TODAY, false)).toBe(false);
  });

  it('rejects the future, even with a check-in', () => {
    expect(canCheckInOn('2026-10-21', TODAY, false)).toBe(false);
    expect(canCheckInOn('2026-10-21', TODAY, true)).toBe(false);
  });

  it('rejects anything that is not a date', () => {
    expect(canCheckInOn('', TODAY, true)).toBe(false);
    expect(canCheckInOn('yesterday', TODAY, true)).toBe(false);
    expect(canCheckInOn('2026-02-30', TODAY, true)).toBe(false);
  });

  it('works across a month boundary', () => {
    expect(canCheckInOn('2026-09-24', '2026-10-01', false)).toBe(true);
    expect(canCheckInOn('2026-09-23', '2026-10-01', false)).toBe(false);
  });
});

describe('dayLabel', () => {
  it('names yesterday', () => {
    expect(dayLabel('2026-10-19', TODAY)).toBe('Yesterday');
  });

  it('spells out older days, adding the year when it differs', () => {
    expect(dayLabel('2026-10-18', TODAY)).toBe('Sunday, 18 October');
    expect(dayLabel('2025-12-31', TODAY)).toBe('Wednesday, 31 December 2025');
  });
});

describe('pastDayCopy', () => {
  it('speaks of yesterday', () => {
    expect(pastDayCopy('2026-10-19', TODAY, 'Health')).toEqual({
      remove: 'Remove from yesterday',
      taken: 'Taken off yesterday.',
      announce: 'Taken off yesterday. You can put it back for a few seconds.',
      moved: 'Health moved yesterday.',
    });
  });

  it('speaks of an older day by its label', () => {
    expect(pastDayCopy('2026-10-18', TODAY, 'Work')).toEqual({
      remove: 'Remove from this day',
      taken: 'Taken off Sunday, 18 October.',
      announce: 'Taken off Sunday, 18 October. You can put it back for a few seconds.',
      moved: 'Work moved on Sunday, 18 October.',
    });
  });
});

describe('unmovedEfforts', () => {
  const effort = (areaId: Effort['areaId']): Effort => ({ id: `e-${areaId}`, areaId }) as Effort;
  const all = [effort('health'), effort('work'), effort('love')];

  it('keeps the efforts whose area did not move', () => {
    expect(unmovedEfforts(all, ['work']).map(e => e.areaId)).toEqual(['health', 'love']);
  });

  it('is empty when every area moved, and everything when none did', () => {
    expect(unmovedEfforts(all, ['health', 'work', 'love'])).toEqual([]);
    expect(unmovedEfforts(all, [])).toEqual(all);
  });
});

describe('openDays', () => {
  const effort = (areaId: Effort['areaId']): Effort => ({ id: `e-${areaId}`, areaId }) as Effort;
  const all = [effort('health'), effort('work')];

  it('lists the past seven days newest first, with what each is missing', () => {
    const days = openDays(all, [{ logDate: '2026-10-19', areaId: 'health' }], TODAY);
    expect(days).toHaveLength(7);
    expect(days[0]).toEqual({ date: '2026-10-19', efforts: [all[1]] });
    expect(days[6].date).toBe('2026-10-13');
  });

  it('leaves out days where everything moved', () => {
    const moved = all.map(e => ({ logDate: '2026-10-19', areaId: e.areaId }));
    expect(openDays(all, moved, TODAY).map(d => d.date)).not.toContain('2026-10-19');
  });
});

describe('onDay', () => {
  it('speaks of yesterday, then of weekdays', () => {
    expect(onDay('2026-10-19', TODAY)).toBe('yesterday');
    expect(onDay('2026-10-14', TODAY)).toBe('on Wednesday');
  });
});
