import { create } from 'zustand';
import { getDB } from '../db/client';
import { completeOnboarding } from '../db/queries/onboarding';
import { setSetting } from '../db/queries/settings';
import type { AreaId } from '../db/types';
import {
  createInitialDraft,
  nextStep,
  normalizeText,
  parseDraft,
  prevStep,
  resolveSizes,
  type AreaDraft,
  type OnboardingDraft,
} from '../logic/onboarding';
import { useEffortStore } from './useEffortStore';
import { useSettingsStore } from './useSettingsStore';

const SAVE_DELAY_MS = 400;

interface OnboardingState {
  draft: OnboardingDraft;
  /** Picks up where they left off, or starts at the welcome step. */
  start: () => void;
  goNext: () => void;
  /** Returns false when already on the first step. */
  goBack: () => boolean;
  chooseArea: (areaId: AreaId) => void;
  setArea: (areaId: AreaId, draft: AreaDraft) => void;
  setRemindersOn: (on: boolean) => void;
  /** Persists the effort in one transaction and refreshes the stores. */
  finish: () => Promise<void>;
}

let saving: ReturnType<typeof setTimeout> | undefined;

export const useOnboardingStore = create<OnboardingState>((set, get) => {
  /** Changes the draft and writes it down a moment later, so closing the app loses nothing. */
  function change(patch: Partial<OnboardingDraft>): void {
    set(s => ({ draft: { ...s.draft, ...patch } }));
    clearTimeout(saving);
    saving = setTimeout(() => {
      setSetting(getDB(), 'onboardingDraft', JSON.stringify(get().draft)).catch(e =>
        console.warn('Could not keep the first-run answers', e),
      );
    }, SAVE_DELAY_MS);
  }

  return {
    draft: createInitialDraft(),
    start: () => set({ draft: parseDraft(useSettingsStore.getState().settings.onboardingDraft) }),
    goNext: () => {
      const next = nextStep(get().draft.step);
      if (next) change({ step: next });
    },
    goBack: () => {
      const previous = prevStep(get().draft.step);
      if (!previous) return false;
      change({ step: previous });
      return true;
    },
    chooseArea: areaId => change({ areaId }),
    setArea: (areaId, draft) => change({ areas: { ...get().draft.areas, [areaId]: draft } }),
    setRemindersOn: on => change({ remindersOn: on }),
    finish: async () => {
      const { areaId, areas, remindersOn } = get().draft;
      if (!areaId) throw new Error('No area was chosen');
      clearTimeout(saving);
      const area = areas[areaId];
      await completeOnboarding(getDB(), {
        remindersOn,
        efforts: [
          { areaId, ...resolveSizes(area), defaultTime: area.time, intent: normalizeText(area.intent) },
        ],
      });
      await Promise.all([useEffortStore.getState().load(), useSettingsStore.getState().load()]);
    },
  };
});
