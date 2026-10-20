import { create } from 'zustand';
import { getDB } from '../db/client';
import { getAreas } from '../db/queries/areas';
import { completeOnboarding } from '../db/queries/onboarding';
import type { Area, AreaId } from '../db/types';
import {
  buildSteps,
  createInitialDraft,
  draftToEfforts,
  nextStep,
  prevStep,
  stepTime,
  stepWorkHours,
  type AreaDraft,
  type OnboardingDraft,
  type SizeField,
  type Step,
  type WorkEdge,
} from '../logic/onboarding';
import { useEffortStore } from './useEffortStore';
import { useSettingsStore } from './useSettingsStore';

interface OnboardingState {
  areas: Area[];
  steps: Step[];
  step: Step;
  draft: OnboardingDraft;
  /** Loads the areas (in their sort order) and resets the flow to the welcome step. */
  start: () => Promise<void>;
  goNext: () => void;
  /** Returns false when already on the first step. */
  goBack: () => boolean;
  setIntent: (areaId: AreaId, text: string) => void;
  setSize: (areaId: AreaId, field: SizeField, text: string) => void;
  nudgeTime: (areaId: AreaId, direction: 1 | -1) => void;
  nudgeWorkHours: (edge: WorkEdge, direction: 1 | -1) => void;
  setRemindersOn: (on: boolean) => void;
  /** Persists the draft in one transaction and refreshes the stores. */
  finish: () => Promise<void>;
}

const WELCOME: Step = { kind: 'welcome' };

function patchArea(
  state: OnboardingState,
  areaId: AreaId,
  patch: Partial<AreaDraft>,
): Pick<OnboardingState, 'draft'> {
  const { draft } = state;
  return { draft: { ...draft, areas: { ...draft.areas, [areaId]: { ...draft.areas[areaId], ...patch } } } };
}

export const useOnboardingStore = create<OnboardingState>((set, get) => ({
  areas: [],
  steps: buildSteps([]),
  step: WELCOME,
  draft: createInitialDraft(),
  start: async () => {
    const areas = (await getAreas(getDB())).sort((a, b) => a.sort - b.sort);
    set({
      areas,
      steps: buildSteps(areas.map(a => a.id)),
      step: WELCOME,
      draft: createInitialDraft(),
    });
  },
  goNext: () => {
    const { steps, step } = get();
    const next = nextStep(steps, step);
    if (next) set({ step: next });
  },
  goBack: () => {
    const { steps, step } = get();
    const prev = prevStep(steps, step);
    if (!prev) return false;
    set({ step: prev });
    return true;
  },
  setIntent: (areaId, text) => set(s => patchArea(s, areaId, { intent: text })),
  setSize: (areaId, field, text) => set(s => patchArea(s, areaId, { [field]: text })),
  nudgeTime: (areaId, direction) =>
    set(s => patchArea(s, areaId, { time: stepTime(s.draft.areas[areaId].time, direction) })),
  nudgeWorkHours: (edge, direction) =>
    set(s => {
      const hours = stepWorkHours({ start: s.draft.workStart, end: s.draft.workEnd }, edge, direction);
      return { draft: { ...s.draft, workStart: hours.start, workEnd: hours.end } };
    }),
  setRemindersOn: on => set(s => ({ draft: { ...s.draft, remindersOn: on } })),
  finish: async () => {
    const { draft, areas } = get();
    await completeOnboarding(getDB(), {
      workStart: draft.workStart,
      workEnd: draft.workEnd,
      remindersOn: draft.remindersOn,
      efforts: draftToEfforts(draft, areas.map(a => a.id)),
    });
    await Promise.all([useEffortStore.getState().load(), useSettingsStore.getState().load()]);
  },
}));
