import type { AreaId, Checkin, Effort } from '../db/types';
import { minutesIntoDay, minutesOf } from './dates';

function remaining(efforts: Effort[], todaysCheckins: Pick<Checkin, 'effortId'>[]): Effort[] {
  const moved = new Set(todaysCheckins.map(c => c.effortId));
  return efforts.filter(e => !moved.has(e.id));
}

/** True when there is at least one effort and every one has moved today. */
export function allMoved(
  efforts: Effort[],
  todaysCheckins: Pick<Checkin, 'effortId'>[],
): boolean {
  return efforts.length > 0 && remaining(efforts, todaysCheckins).length === 0;
}

/**
 * The effort to show on Now: among those not moved today, ordered by default time,
 * the earliest whose time has passed (it stays "now" until moved); otherwise the
 * next upcoming one. Null when there are no efforts or all have moved.
 * Ties keep the input order.
 */
export function pickNowEffort(
  efforts: Effort[],
  todaysCheckins: Pick<Checkin, 'effortId'>[],
  nowMinutes: number,
): Effort | null {
  const pending = remaining(efforts, todaysCheckins)
    .map((effort, index) => ({ effort, index, at: minutesIntoDay(minutesOf(effort.defaultTime)) }))
    .sort((a, b) => a.at - b.at || a.index - b.index);
  if (pending.length === 0) return null;
  const overdue = pending.find(p => p.at <= minutesIntoDay(nowMinutes));
  return (overdue ?? pending[0]).effort;
}

/** Floor-first copy: the smallest version leads, the ordinary one is the stretch. */
export function nowSentence(effort: Effort): { floor: string; ordinary: string } {
  return { floor: effort.smallestText, ordinary: effort.smallText };
}

export const LATE_MINUTES = 21 * 60;

export interface NowInput {
  /** Active efforts, sorted by their area's sort order. */
  efforts: Effort[];
  todaysCheckins: Pick<Checkin, 'effortId'>[];
  /** Clock time, in minutes since midnight. */
  nowMinutes: number;
  /** Any check-in on a day before today. */
  hasAnyCheckinBeforeToday: boolean;
  /** How many efforts moved yesterday. */
  yesterdayMoved: number;
  /** The day the person chose "Let it be", if any. */
  letBeDate: string | null;
  /** 'YYYY-MM-DD' */
  today: string;
}

export type NowFraming = 'floorOnly' | 'normal';

export type NowState =
  | { kind: 'noEfforts' }
  | { kind: 'allMoved'; headline: string; subline: string; footer: string }
  | { kind: 'letBe'; headline: string; footer: string }
  | { kind: 'late'; effort: Effort; sentence: string; footer: string; movedToday: boolean }
  | { kind: 'now'; effort: Effort; framing: NowFraming; sentence: string; hint: string; footer: string };

const COUNT_WORDS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

function stripEnd(text: string): string {
  return text.trim().replace(/[.!?…]+$/, '');
}

/** Lowercases the first letter unless it starts a number or the second letter is capital (an acronym or name). */
export function lowerFirst(text: string): string {
  if (text.length === 0 || /^\d/.test(text)) return text;
  if (text.length > 1 && /[A-Z]/.test(text[1])) return text;
  return text[0].toLowerCase() + text.slice(1);
}

function allMovedHeadline(count: number): string {
  if (count === 1) return 'It moved today.';
  if (count === 2) return 'Both moved today.';
  const word = COUNT_WORDS[count] ?? String(count);
  return `All ${word} moved today.`;
}

/** Everything the Now screen needs to decide what to say. Priority: noEfforts, allMoved, letBe, late, now. */
export function nowState(input: NowInput): NowState {
  const { efforts, todaysCheckins, nowMinutes, hasAnyCheckinBeforeToday, yesterdayMoved, letBeDate, today } = input;
  if (efforts.length === 0) return { kind: 'noEfforts' };

  const movedIds = new Set(todaysCheckins.map(c => c.effortId));
  const movedToday = efforts.filter(e => movedIds.has(e.id)).length;
  const footer =
    !hasAnyCheckinBeforeToday && movedToday === 0 ? 'Your thread starts today' : 'Swipe up for your thread';

  if (allMoved(efforts, todaysCheckins)) {
    return {
      kind: 'allMoved',
      headline: allMovedHeadline(efforts.length),
      subline: 'Rest is part of it too.',
      footer: 'Swipe up for your thread',
    };
  }
  if (letBeDate === today) {
    const headline = movedToday > 0 ? "That's enough for today." : "Today was quiet. That's allowed.";
    return { kind: 'letBe', headline, footer };
  }

  const effort = pickNowEffort(efforts, todaysCheckins, nowMinutes);
  if (!effort) return { kind: 'noEfforts' };
  const { floor } = nowSentence(effort);

  if (minutesIntoDay(nowMinutes) >= minutesIntoDay(LATE_MINUTES)) {
    return { kind: 'late', effort, sentence: floor, footer, movedToday: movedToday > 0 };
  }

  const hint = "Tap when it's done";
  if (hasAnyCheckinBeforeToday && yesterdayMoved === 0 && movedToday === 0) {
    return {
      kind: 'now',
      effort,
      framing: 'floorOnly',
      sentence: `Just ${lowerFirst(stripEnd(floor))} today. That's enough.`,
      hint,
      footer,
    };
  }
  return { kind: 'now', effort, framing: 'normal', sentence: normalSentence(effort), hint, footer };
}

/** The ordinary framing: the smallest version, with the small one as the stretch. */
export function normalSentence(effort: Effort): string {
  const { floor, ordinary } = nowSentence(effort);
  if (stripEnd(floor) === stripEnd(ordinary)) return `${stripEnd(floor)}.`;
  return `${stripEnd(floor)} — or ${lowerFirst(stripEnd(ordinary))}, if you have the time.`;
}

/** The sentence the person saw on Now for this effort, so the check-in can repeat it. */
export function sentenceFor(state: NowState, effort: Effort): string {
  if ((state.kind === 'now' || state.kind === 'late') && state.effort.id === effort.id) return state.sentence;
  return normalSentence(effort);
}

/** Orders efforts by their area's position in `areaOrder`; unknown areas go last. Stable. */
export function sortEffortsByArea(efforts: Effort[], areaOrder: readonly AreaId[]): Effort[] {
  const rank = (e: Effort): number => {
    const i = areaOrder.indexOf(e.areaId);
    return i < 0 ? areaOrder.length : i;
  };
  return efforts
    .map((effort, index) => ({ effort, index }))
    .sort((a, b) => rank(a.effort) - rank(b.effort) || a.index - b.index)
    .map(x => x.effort);
}

export type EffortMark = 'done' | 'active' | 'idle' | 'unset';

/** Per-area mark for the hairline: moved today, the one on screen, or neither. An area without an effort yet is 'unset'. */
export function areaMarks(
  efforts: Effort[],
  todaysCheckins: Pick<Checkin, 'effortId'>[],
  activeEffortId: string | null,
): Record<AreaId, EffortMark> {
  const moved = new Set(todaysCheckins.map(c => c.effortId));
  const marks: Record<AreaId, EffortMark> = { work: 'unset', love: 'unset', health: 'unset', money: 'unset' };
  for (const e of efforts) {
    if (moved.has(e.id)) marks[e.areaId] = 'done';
    else marks[e.areaId] = e.id === activeEffortId ? 'active' : 'idle';
  }
  return marks;
}
