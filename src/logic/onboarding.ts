import type { EffortInput } from '../db/queries/efforts';
import type { AreaId } from '../db/types';
import { minutesOf } from './dates';

export type AreaStepKind = 'intent' | 'sizes' | 'when';

export type Step =
  | { kind: 'welcome' }
  | { kind: 'workHours' }
  | { kind: AreaStepKind; areaId: AreaId }
  | { kind: 'reminders' }
  | { kind: 'ready' };

/** welcome, work hours, then intent -> sizes -> when for each area, reminders, ready. */
export function buildSteps(areaIds: readonly AreaId[]): Step[] {
  const steps: Step[] = [{ kind: 'welcome' }, { kind: 'workHours' }];
  for (const areaId of areaIds) {
    steps.push({ kind: 'intent', areaId }, { kind: 'sizes', areaId }, { kind: 'when', areaId });
  }
  steps.push({ kind: 'reminders' }, { kind: 'ready' });
  return steps;
}

function sameStep(a: Step, b: Step): boolean {
  if (a.kind !== b.kind) return false;
  return ('areaId' in a ? a.areaId : undefined) === ('areaId' in b ? b.areaId : undefined);
}

export function stepIndex(steps: readonly Step[], step: Step): number {
  return steps.findIndex(s => sameStep(s, step));
}

/** The step after `step`, or null at the end. */
export function nextStep(steps: readonly Step[], step: Step): Step | null {
  const i = stepIndex(steps, step);
  return i >= 0 && i < steps.length - 1 ? steps[i + 1] : null;
}

/** The step before `step`, or null at the start. */
export function prevStep(steps: readonly Step[], step: Step): Step | null {
  const i = stepIndex(steps, step);
  return i > 0 ? steps[i - 1] : null;
}

export interface AreaDraft {
  intent: string;
  /** "On a good day" */
  good: string;
  /** "On an ordinary day" */
  ordinary: string;
  /** "On your lowest day" - the floor. */
  floor: string;
  /** 'HH:MM' */
  time: string;
}

export interface OnboardingDraft {
  workStart: string;
  workEnd: string;
  remindersOn: boolean;
  areas: Record<AreaId, AreaDraft>;
}

export const DEFAULT_WORK_START = '09:00';
export const DEFAULT_WORK_END = '18:00';

export const DEFAULT_TIMES: Record<AreaId, string> = {
  health: '07:00',
  work: '09:15',
  love: '13:00',
  money: '19:30',
};

export type SizeField = 'good' | 'ordinary' | 'floor';

function emptyAreaDraft(areaId: AreaId): AreaDraft {
  return { intent: '', good: '', ordinary: '', floor: '', time: DEFAULT_TIMES[areaId] };
}

export function createInitialDraft(): OnboardingDraft {
  return {
    workStart: DEFAULT_WORK_START,
    workEnd: DEFAULT_WORK_END,
    remindersOn: true,
    areas: {
      health: emptyAreaDraft('health'),
      work: emptyAreaDraft('work'),
      love: emptyAreaDraft('love'),
      money: emptyAreaDraft('money'),
    },
  };
}

/** Trims and collapses runs of whitespace (including newlines) to single spaces. */
export function normalizeText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

export interface ResolvedSizes {
  fullText: string;
  smallText: string;
  smallestText: string;
}

/**
 * Turns the three typed fields into stored texts. The floor is required;
 * an empty "ordinary" falls back to the floor, and an empty "good day" to ordinary.
 */
export function resolveSizes(draft: Pick<AreaDraft, SizeField>): ResolvedSizes {
  const smallestText = normalizeText(draft.floor);
  const smallText = normalizeText(draft.ordinary) || smallestText;
  const fullText = normalizeText(draft.good) || smallText;
  return { fullText, smallText, smallestText };
}

/** Whether the Next pill is enabled on `step`. Never produces an error message. */
export function canContinue(step: Step, draft: OnboardingDraft): boolean {
  switch (step.kind) {
    case 'intent':
      return normalizeText(draft.areas[step.areaId].intent) !== '';
    case 'sizes':
      return normalizeText(draft.areas[step.areaId].floor) !== '';
    default:
      return true;
  }
}

export const TIME_MIN = '05:00';
export const TIME_MAX = '23:00';
export const TIME_STEP_MINUTES = 15;
export const WORK_STEP_MINUTES = 30;
export const MIN_WORK_SPAN_MINUTES = 4 * 60;

export function formatMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Moves a time of day by one 15-minute step ('earlier' = -1, 'later' = +1), clamped to 05:00-23:00. */
export function stepTime(time: string, direction: 1 | -1): string {
  const next = minutesOf(time) + direction * TIME_STEP_MINUTES;
  const clamped = Math.min(minutesOf(TIME_MAX), Math.max(minutesOf(TIME_MIN), next));
  return formatMinutes(clamped);
}

export type WorkEdge = 'start' | 'end';

/**
 * Steps one edge of the work hours by 30 minutes, cycling within the allowed range:
 * start in [05:00, end - 4h], end in [start + 4h, 23:00]. So start < end and the span
 * stays at least four hours. Passing the last value wraps to the first.
 */
export function stepWorkHours(
  hours: { start: string; end: string },
  edge: WorkEdge,
  direction: 1 | -1,
): { start: string; end: string } {
  const start = minutesOf(hours.start);
  const end = minutesOf(hours.end);
  const low = edge === 'start' ? minutesOf(TIME_MIN) : start + MIN_WORK_SPAN_MINUTES;
  const high = edge === 'start' ? end - MIN_WORK_SPAN_MINUTES : minutesOf(TIME_MAX);
  if (high < low) return { ...hours };

  const current = edge === 'start' ? start : end;
  let next = current + direction * WORK_STEP_MINUTES;
  if (next > high) next = low;
  else if (next < low) next = high;

  return edge === 'start'
    ? { start: formatMinutes(next), end: hours.end }
    : { start: hours.start, end: formatMinutes(next) };
}

/** The quiet line under the time on the "When does it fit?" step. */
export function describeSlot(
  areaId: AreaId,
  time: string,
  workStart: string,
  workEnd: string,
): string {
  const at = minutesOf(time);
  if (at < minutesOf(workStart)) {
    return `Before work. I'll keep it out of ${workStart}–${workEnd}.`;
  }
  if (at < minutesOf(workEnd)) {
    return areaId === 'work'
      ? 'During work hours.'
      : "During work hours — fine if it's a break.";
  }
  return 'After work.';
}

/** One EffortInput per area, in the given order. */
export function draftToEfforts(draft: OnboardingDraft, areaIds: readonly AreaId[]): EffortInput[] {
  return areaIds.map(areaId => {
    const area = draft.areas[areaId];
    return {
      areaId,
      ...resolveSizes(area),
      defaultTime: area.time,
      intent: normalizeText(area.intent),
    };
  });
}
