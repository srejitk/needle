import { create } from 'zustand';
import { getDB } from '../db/client';
import {
  archiveEffort,
  createEffort,
  getActiveEfforts,
  updateEffort,
  type EffortInput,
} from '../db/queries/efforts';
import type { Effort } from '../db/types';

interface EffortState {
  efforts: Effort[];
  loaded: boolean;
  load: () => Promise<void>;
  create: (input: EffortInput) => Promise<Effort>;
  update: (id: string, fields: Partial<Omit<EffortInput, 'areaId'>>) => Promise<void>;
  archive: (id: string) => Promise<void>;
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
}));
