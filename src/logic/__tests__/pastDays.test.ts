import type { Effort } from '../../db/types';
import { canCheckInOn, dayLabel, openDays, pastDayCopy, unmovedEfforts } from '../pastDays';

const TODAY = '2026-10-20';

describe('canCheckInOn', () => {
  it('allows today and every day before it, however long ago', () => {
    for (const day of [TODAY, '2026-10-19', '2026-10-12', '2025-01-01', '1998-06-30']) {
      expect(canCheckInOn(day, TODAY)).toBe(true);
    }
  });

  it('rejects the future', () => {
    expect(canCheckInOn('2026-10-21', TODAY)).toBe(false);
  });

  it('rejects anything that is not a date', () => {
    for (const day of ['', 'yesterday', '2026-02-30']) expect(canCheckInOn(day, TODAY)).toBe(false);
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
