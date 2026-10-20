import type { AreaId, Effort } from '../../db/types';
import { allMoved, nowSentence, pickNowEffort } from '../now';

const effort = (areaId: AreaId, defaultTime: string, id: string = areaId): Effort => ({
  id,
  areaId,
  fullText: `${id} full`,
  smallText: `${id} small`,
  smallestText: `${id} smallest`,
  defaultTime,
  intent: null,
  createdAt: '2026-10-01T00:00:00.000Z',
  archivedAt: null,
});

const health = effort('health', '07:00');
const work = effort('work', '10:00');
const love = effort('love', '19:00');
const money = effort('money', '20:30');
const all = [money, love, work, health]; // deliberately unsorted
const moved = (...efforts: Effort[]) => efforts.map(e => ({ effortId: e.id }));
const at = (h: number, m = 0) => h * 60 + m;

describe('pickNowEffort', () => {
  it('returns null with no efforts', () => {
    expect(pickNowEffort([], [], at(12))).toBeNull();
  });

  it('before the first time, shows the first upcoming effort', () => {
    expect(pickNowEffort(all, [], at(5))?.id).toBe('health');
  });

  it('at exactly the default time the effort is due', () => {
    expect(pickNowEffort(all, [], at(7))?.id).toBe('health');
  });

  it('an overdue effort stays now even if later ones are also overdue', () => {
    expect(pickNowEffort(all, [], at(21))?.id).toBe('health');
  });

  it('moves on to the next effort once the earliest has moved', () => {
    expect(pickNowEffort(all, moved(health), at(21))?.id).toBe('work');
  });

  it('after moving, if the next has not come due yet, shows it as upcoming', () => {
    expect(pickNowEffort(all, moved(health), at(8))?.id).toBe('work');
  });

  it('skips moved efforts in the middle', () => {
    expect(pickNowEffort(all, moved(health, work), at(12))?.id).toBe('love');
  });

  it('chooses the earliest overdue over a later upcoming one', () => {
    expect(pickNowEffort(all, moved(health), at(11))?.id).toBe('work');
  });

  it('returns null when all have moved', () => {
    expect(pickNowEffort(all, moved(health, work, love, money), at(12))).toBeNull();
  });

  it('ignores check-ins for efforts not in the list', () => {
    expect(pickNowEffort(all, [{ effortId: 'archived' }], at(5))?.id).toBe('health');
  });

  it('ties keep input order', () => {
    const a = effort('work', '09:00', 'a');
    const b = effort('love', '09:00', 'b');
    expect(pickNowEffort([a, b], [], at(8))?.id).toBe('a');
    expect(pickNowEffort([b, a], [], at(8))?.id).toBe('b');
    expect(pickNowEffort([a, b], moved(a), at(8))?.id).toBe('b');
  });

  it('does not mutate its input', () => {
    const copy = [...all];
    pickNowEffort(all, [], at(12));
    expect(all).toEqual(copy);
  });
});

describe('allMoved', () => {
  it('is false with no efforts', () => {
    expect(allMoved([], [])).toBe(false);
  });
  it('is false when some remain', () => {
    expect(allMoved(all, moved(health, work, love))).toBe(false);
  });
  it('is true when every effort has moved', () => {
    expect(allMoved(all, moved(health, work, love, money))).toBe(true);
  });
});

describe('nowSentence', () => {
  it('leads with the smallest version', () => {
    expect(nowSentence(love)).toEqual({ floor: 'love smallest', ordinary: 'love small' });
  });
});
