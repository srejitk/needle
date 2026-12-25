import type { AreaId } from '../db/types';
import { minutesOf } from './dates';

export type StepKind = 'welcome' | 'effort' | 'reminders';

/** Pick where to start, set one effort, choose about reminders. The other areas are added later, from Now. */
export const STEPS: readonly StepKind[] = ['welcome', 'effort', 'reminders'];

/** The step after `step`, or null at the end. */
export function nextStep(step: StepKind): StepKind | null {
  return STEPS[STEPS.indexOf(step) + 1] ?? null;
}

/** The step before `step`, or null at the start. */
export function prevStep(step: StepKind): StepKind | null {
  return STEPS[STEPS.indexOf(step) - 1] ?? null;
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
  step: StepKind;
  /** The area to start with; null until one is chosen. */
  areaId: AreaId | null;
  remindersOn: boolean;
  /** One draft per area, so changing the starting area loses nothing typed. */
  areas: Record<AreaId, AreaDraft>;
}

/** Outside the default work hours (09:00-18:00), except for work itself. */
export const DEFAULT_TIMES: Record<AreaId, string> = {
  health: '07:00',
  work: '09:15',
  love: '18:30',
  money: '19:30',
};

export type SizeField = 'good' | 'ordinary' | 'floor';

export function emptyAreaDraft(areaId: AreaId): AreaDraft {
  return { intent: '', good: '', ordinary: '', floor: '', time: DEFAULT_TIMES[areaId] };
}

export function createInitialDraft(): OnboardingDraft {
  return {
    step: 'welcome',
    areaId: null,
    remindersOn: true,
    areas: {
      health: emptyAreaDraft('health'),
      work: emptyAreaDraft('work'),
      love: emptyAreaDraft('love'),
      money: emptyAreaDraft('money'),
    },
  };
}

function isAreaDraft(value: unknown): value is AreaDraft {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    ['intent', 'good', 'ordinary', 'floor'].every(k => typeof v[k] === 'string') &&
    typeof v.time === 'string' &&
    /^\d{2}:\d{2}$/.test(v.time)
  );
}

/** Reads a saved draft back. Anything it does not recognise starts over. */
export function parseDraft(json: string | null): OnboardingDraft {
  const fresh = createInitialDraft();
  if (!json) return fresh;
  try {
    const saved = JSON.parse(json) as Partial<OnboardingDraft>;
    const areas = { ...fresh.areas };
    for (const id of Object.keys(areas) as AreaId[]) {
      const area: unknown = saved.areas?.[id];
      if (isAreaDraft(area)) areas[id] = area;
    }
    const areaId = saved.areaId && saved.areaId in areas ? saved.areaId : null;
    const step = areaId && saved.step && STEPS.includes(saved.step) ? saved.step : 'welcome';
    return { step, areaId, remindersOn: saved.remindersOn !== false, areas };
  } catch {
    return fresh;
  }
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

/** An effort needs what it is for and its lowest day; the rest can be left empty. */
export function isEffortReady(draft: AreaDraft): boolean {
  return normalizeText(draft.intent) !== '' && normalizeText(draft.floor) !== '';
}

/** Whether the button is enabled on the draft's step. */
export function canContinue(draft: OnboardingDraft): boolean {
  if (draft.step === 'welcome') return draft.areaId !== null;
  return draft.areaId !== null && isEffortReady(draft.areas[draft.areaId]);
}

/**
 * The quiet line under an effort's time: where it falls against the work hours. Null without set
 * hours. An end before the start is a shift that runs past midnight.
 */
export function describeSlot(
  areaId: AreaId,
  time: string,
  workStart: string | null,
  workEnd: string | null,
): string | null {
  if (!workStart || !workEnd) return null;
  const at = minutesOf(time);
  const start = minutesOf(workStart);
  const end = minutesOf(workEnd);
  const overnight = end <= start;
  const during = overnight ? at >= start || at < end : at >= start && at < end;
  if (during) return areaId === 'work' ? 'During work hours.' : "During work hours. Fine if it's a break.";
  return !overnight && at >= end ? 'After work.' : 'Before work.';
}
