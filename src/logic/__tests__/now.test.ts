import type { AreaId, Effort } from '../../db/types';
import {
  areaMarks,
  allMoved,
  lowerFirst,
  normalSentence,
  nowSentence,
  nowState,
  pickNowEffort,
  sentenceFor,
  sortEffortsByArea,
  type NowInput,
} from '../now';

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

const TODAY = '2026-10-20';
const real = (areaId: AreaId, defaultTime: string, smallest: string, small: string): Effort => ({
  ...effort(areaId, defaultTime),
  smallestText: smallest,
  smallText: small,
});
const healthR = real('health', '07:00', '10 push-ups', 'A 20-minute walk');
const workR = real('work', '09:15', "Write tomorrow's top three", 'One 25-minute focus block');
const loveR = real('love', '13:00', 'Send Mira a thoughtful text', 'A real 10-minute call with Mira');
const moneyR = real('money', '19:30', 'Check one balance', 'Log today\'s spending');
const four = [workR, loveR, healthR, moneyR];

const input = (over: Partial<NowInput> = {}): NowInput => ({
  efforts: four,
  todaysCheckins: [],
  nowMinutes: at(8),
  hasAnyCheckinBeforeToday: true,
  yesterdayMoved: 2,
  letBeDate: null,
  today: TODAY,
  ...over,
});

describe('nowState', () => {
  it('noEfforts when there are none', () => {
    expect(nowState(input({ efforts: [] }))).toEqual({ kind: 'noEfforts' });
  });

  it('noEfforts wins over letBe and late', () => {
    expect(nowState(input({ efforts: [], letBeDate: TODAY, nowMinutes: at(22) }))).toEqual({ kind: 'noEfforts' });
  });

  describe('allMoved', () => {
    const done = moved(...four);

    it('says the real count', () => {
      expect(nowState(input({ todaysCheckins: done }))).toMatchObject({
        kind: 'allMoved',
        headline: 'All four moved today.',
        subline: 'Rest is part of it too.',
        footer: 'Swipe up for your thread',
      });
    });

    it('adapts to fewer efforts', () => {
      const three = [workR, loveR, healthR];
      expect(nowState(input({ efforts: three, todaysCheckins: moved(...three) }))).toMatchObject({
        headline: 'All three moved today.',
      });
      const two = [workR, loveR];
      expect(nowState(input({ efforts: two, todaysCheckins: moved(...two) }))).toMatchObject({
        headline: 'Both moved today.',
      });
      expect(nowState(input({ efforts: [workR], todaysCheckins: moved(workR) }))).toMatchObject({
        headline: 'It moved today.',
      });
    });

    it('wins over letBe and late', () => {
      expect(nowState(input({ todaysCheckins: done, letBeDate: TODAY, nowMinutes: at(22) })).kind).toBe('allMoved');
    });
  });

  describe('letBe', () => {
    it('shows when letBeDate is today', () => {
      expect(nowState(input({ letBeDate: TODAY, nowMinutes: at(22) }))).toEqual({
        kind: 'letBe',
        headline: "Today was quiet. That's allowed.",
        footer: 'Swipe up for your thread',
      });
    });

    it('does not call a day quiet when something moved', () => {
      const state = nowState(input({ letBeDate: TODAY, nowMinutes: at(22), todaysCheckins: moved(healthR) }));
      expect(state).toMatchObject({ kind: 'letBe', headline: "That's enough for today." });
    });

    it('ignores an old letBeDate', () => {
      expect(nowState(input({ letBeDate: '2026-10-19', nowMinutes: at(22) })).kind).toBe('late');
      expect(nowState(input({ letBeDate: '2026-10-19' })).kind).toBe('now');
    });

    it('wins over late and now', () => {
      expect(nowState(input({ letBeDate: TODAY })).kind).toBe('letBe');
    });
  });

  describe('late', () => {
    it('after 21:00 with nothing moved, offers the now effort at its floor', () => {
      const state = nowState(input({ nowMinutes: at(21, 30) }));
      expect(state).toMatchObject({ kind: 'late', sentence: '10 push-ups', footer: 'Swipe up for your thread' });
      expect(state.kind === 'late' && state.effort.id).toBe('health');
    });

    it('starts exactly at 21:00', () => {
      expect(nowState(input({ nowMinutes: at(20, 59) })).kind).toBe('now');
      expect(nowState(input({ nowMinutes: at(21) })).kind).toBe('late');
    });

    it('is also offered when something moved and something is still open', () => {
      const state = nowState(input({ nowMinutes: at(22), todaysCheckins: moved(healthR) }));
      expect(state).toMatchObject({ kind: 'late', movedToday: true });
      expect(state.kind === 'late' && state.effort.id).toBe('work');
    });

    it('is still late after midnight, until the day ends at three', () => {
      expect(nowState(input({ nowMinutes: at(0, 30) })).kind).toBe('late');
      expect(nowState(input({ nowMinutes: at(3) })).kind).toBe('now');
    });

    it('uses the first-day footer when there is no history', () => {
      expect(nowState(input({ nowMinutes: at(22), hasAnyCheckinBeforeToday: false }))).toMatchObject({
        kind: 'late',
        footer: 'Your thread starts today',
      });
    });
  });

  describe('now', () => {
    it('normal framing: smallest, or the small one lowercased', () => {
      const state = nowState(input());
      expect(state).toMatchObject({
        kind: 'now',
        framing: 'normal',
        sentence: '10 push-ups — or a 20-minute walk, if you have the time.',
        hint: "Tap when it's done",
        footer: 'Swipe up for your thread',
      });
      expect(state.kind === 'now' && state.effort.id).toBe('health');
    });

    it('moves on to the next effort after one moves', () => {
      const state = nowState(input({ todaysCheckins: moved(healthR), nowMinutes: at(10) }));
      expect(state).toMatchObject({
        kind: 'now',
        framing: 'normal',
        sentence: "Write tomorrow's top three — or one 25-minute focus block, if you have the time.",
      });
    });

    it('floorOnly after a quiet yesterday, with history and nothing moved today', () => {
      expect(nowState(input({ yesterdayMoved: 0 }))).toMatchObject({
        kind: 'now',
        framing: 'floorOnly',
        sentence: 'Just 10 push-ups today. That\'s enough.',
        footer: 'Swipe up for your thread',
      });
    });

    it('floorOnly lowercases a leading word', () => {
      const state = nowState(input({ yesterdayMoved: 0, efforts: [loveR] }));
      expect(state).toMatchObject({ framing: 'floorOnly', sentence: "Just send Mira a thoughtful text today. That's enough." });
    });

    it('never mentions yesterday', () => {
      const state = nowState(input({ yesterdayMoved: 0 }));
      expect(JSON.stringify(state).toLowerCase()).not.toContain('yesterday');
    });

    it('normal when yesterday had movement', () => {
      expect(nowState(input({ yesterdayMoved: 1 }))).toMatchObject({ framing: 'normal' });
    });

    it('normal (not floorOnly) when there is no history at all: Z1', () => {
      expect(nowState(input({ yesterdayMoved: 0, hasAnyCheckinBeforeToday: false }))).toMatchObject({
        framing: 'normal',
        footer: 'Your thread starts today',
      });
    });

    it('normal once something moved today, even after a quiet yesterday', () => {
      expect(nowState(input({ yesterdayMoved: 0, todaysCheckins: moved(healthR) }))).toMatchObject({
        framing: 'normal',
      });
    });

    it('first-day footer goes away as soon as something moved today', () => {
      expect(
        nowState(input({ hasAnyCheckinBeforeToday: false, todaysCheckins: moved(healthR) })),
      ).toMatchObject({ footer: 'Swipe up for your thread' });
    });

    it('small equal to smallest collapses to one sentence', () => {
      const same = real('health', '07:00', 'Ten push-ups', 'Ten push-ups');
      expect(nowState(input({ efforts: [same] }))).toMatchObject({ sentence: 'Ten push-ups.' });
    });

    it('does not double up trailing punctuation', () => {
      const e = real('health', '07:00', 'Stretch.', 'Walk the block.');
      expect(nowState(input({ efforts: [e] }))).toMatchObject({ sentence: 'Stretch — or walk the block, if you have the time.' });
    });

    it('picks by default time among unsorted-by-time efforts', () => {
      const state = nowState(input({ nowMinutes: at(12) }));
      expect(state.kind === 'now' && state.effort.id).toBe('health');
    });
  });
});

describe('lowerFirst', () => {
  it('lowercases an ordinary first letter', () => {
    expect(lowerFirst('A real call')).toBe('a real call');
    expect(lowerFirst('Weekly budget review')).toBe('weekly budget review');
  });
  it('leaves numbers alone', () => {
    expect(lowerFirst('10 push-ups')).toBe('10 push-ups');
  });
  it('leaves acronyms and names whose second letter is capital', () => {
    expect(lowerFirst('PT session')).toBe('PT session');
    expect(lowerFirst('iPhone detox')).toBe('iPhone detox');
  });
  it('handles empty and single-letter strings', () => {
    expect(lowerFirst('')).toBe('');
    expect(lowerFirst('A')).toBe('a');
  });
});

describe('sentenceFor / normalSentence', () => {
  it('repeats the Now sentence for the effort on screen', () => {
    const state = nowState(input({ yesterdayMoved: 0 }));
    expect(sentenceFor(state, healthR)).toBe("Just 10 push-ups today. That's enough.");
  });
  it('uses the floor for the late effort', () => {
    expect(sentenceFor(nowState(input({ nowMinutes: at(22) })), healthR)).toBe('10 push-ups');
  });
  it('falls back to the normal sentence for other efforts', () => {
    const state = nowState(input());
    expect(sentenceFor(state, loveR)).toBe(normalSentence(loveR));
  });
});

describe('sortEffortsByArea', () => {
  const order: AreaId[] = ['health', 'work', 'love', 'money'];
  it('orders by the area order and is stable', () => {
    expect(sortEffortsByArea(four, order).map(e => e.areaId)).toEqual(['health', 'work', 'love', 'money']);
  });
  it('puts unknown areas last and does not mutate', () => {
    const copy = [...four];
    expect(sortEffortsByArea(four, ['love']).map(e => e.areaId)[0]).toBe('love');
    expect(four).toEqual(copy);
  });
});

describe('areaMarks', () => {
  it('marks moved as done, the shown effort active, everything else idle', () => {
    expect(areaMarks(four, moved(healthR), 'work')).toEqual({
      health: 'done',
      work: 'active',
      love: 'idle',
      money: 'idle',
    });
  });
  it('no active effort leaves the rest idle, and areas without an effort unset', () => {
    expect(areaMarks(four, moved(...four), null)).toEqual({
      health: 'done',
      work: 'done',
      love: 'done',
      money: 'done',
    });
    expect(areaMarks([healthR], [], null)).toEqual({ health: 'idle', work: 'unset', love: 'unset', money: 'unset' });
  });
});
