import type { EffortInput } from '../db/queries/efforts';
import type { AreaId, Effort } from '../db/types';
import {
  DEFAULT_TIMES,
  canContinue,
  createInitialDraft,
  normalizeText,
  resolveSizes,
  type AreaDraft,
} from './onboarding';

/** The edit screen's fields are onboarding's: intent, three sizes, a time. */
export type EffortDraft = AreaDraft;

/** Fields the edit screen can change without touching what past days say. */
export type InPlaceFields = Partial<Pick<EffortInput, 'intent' | 'defaultTime'>>;

export type SavePlan =
  /** The fields do not pass onboarding's rules. */
  | { kind: 'invalid' }
  | { kind: 'unchanged' }
  /** Only the intent and/or the time changed: edit the row where it stands. */
  | { kind: 'update'; effortId: string; fields: InPlaceFields }
  /** A size text changed (or there is no effort yet): archive the old effort and insert a new one. */
  | { kind: 'replace'; input: EffortInput };

/** The fields to start from: the active effort's, or empty ones (and the area's usual time) when there is none. */
export function draftFromEffort(areaId: AreaId, effort: Effort | null | undefined): EffortDraft {
  if (!effort) return { intent: '', good: '', ordinary: '', floor: '', time: DEFAULT_TIMES[areaId] };
  return {
    intent: effort.intent ?? '',
    good: effort.fullText,
    ordinary: effort.smallText,
    floor: effort.smallestText,
    time: effort.defaultTime,
  };
}

/** Same rules as onboarding's intent and sizes steps: an intent and a lowest day are required. */
export function canSaveDraft(areaId: AreaId, draft: EffortDraft): boolean {
  const onboarding = createInitialDraft();
  onboarding.areas[areaId] = draft;
  return canContinue({ kind: 'intent', areaId }, onboarding) && canContinue({ kind: 'sizes', areaId }, onboarding);
}

/**
 * Decides how to save. Past thread entries read their words through the check-in's effort id,
 * so any change to a size text must make a new effort; the old one is archived untouched.
 * Intent and time are not shown in the thread, so they update in place.
 */
export function planSave(areaId: AreaId, effort: Effort | null | undefined, draft: EffortDraft): SavePlan {
  if (!canSaveDraft(areaId, draft)) return { kind: 'invalid' };
  const sizes = resolveSizes(draft);
  const intent = normalizeText(draft.intent);
  const defaultTime = draft.time;

  if (!effort) return { kind: 'replace', input: { areaId, ...sizes, defaultTime, intent } };

  const sizesChanged =
    sizes.fullText !== effort.fullText ||
    sizes.smallText !== effort.smallText ||
    sizes.smallestText !== effort.smallestText;
  if (sizesChanged) return { kind: 'replace', input: { areaId, ...sizes, defaultTime, intent } };

  const fields: InPlaceFields = {};
  if (intent !== (effort.intent ?? '')) fields.intent = intent;
  if (defaultTime !== effort.defaultTime) fields.defaultTime = defaultTime;
  if (Object.keys(fields).length === 0) return { kind: 'unchanged' };
  return { kind: 'update', effortId: effort.id, fields };
}
