import { create } from 'zustand';
import { getDB } from '../db/client';
import { getAreas } from '../db/queries/areas';
import type { Area } from '../db/types';

interface AreaState {
  /** In sort order. */
  areas: Area[];
  load: () => Promise<void>;
}

export const useAreaStore = create<AreaState>(set => ({
  areas: [],
  load: async () => {
    set({ areas: await getAreas(getDB()) });
  },
}));
