import { create } from 'zustand';
import { getDB } from '../db/client';
import {
  archiveEffort,
  createEffort,
  getActiveEfforts,
  replaceEffortKeepingDay,
  updateEffort,
  type EffortInput,
} from '../db/queries/efforts';
import type { Effort } from '../db/types';
import { todayString } from '../logic/dates';
import type { SavePlan } from '../logic/effortEdit';

interface EffortState {
  efforts: Effort[];
  loaded: boolean;
  load: () => Promise<void>;
  create: (input: EffortInput) => Promise<Effort>;
  update: (id: string, fields: Partial<Omit<EffortInput, 'areaId'>>) => Promise<void>;
  archive: (id: string) => Promise<void>;
  /** Applies an edit-screen plan: in place, or as a new effort that takes over today's check-in. */
  saveEdit: (plan: SavePlan) => Promise<void>;
}

export const useEffortStore = create<EffortState>((set, get) => ({
  efforts: [],
  loaded: false,
  load: async () => {
    const efforts = await getActiveEfforts(getDB());
    set({ efforts, loaded: true });
  },
  create: async input => {
    const effort = await createEffort(getDB(), input);
    await get().load();
    return effort;
  },
  update: async (id, fields) => {
    await updateEffort(getDB(), id, fields);
    await get().load();
  },
  archive: async id => {
    await archiveEffort(getDB(), id);
    await get().load();
  },
  saveEdit: async plan => {
    if (plan.kind === 'update') await updateEffort(getDB(), plan.effortId, plan.fields);
    else if (plan.kind === 'replace') await replaceEffortKeepingDay(getDB(), plan.input, todayString());
    else return;
    await get().load();
  },
}));
