import { create } from 'zustand';
import { getDB } from '../db/client';
import { getThreadPage } from '../db/queries/checkins';
import type { ThreadEntry } from '../db/types';
import { nextDay, todayString } from '../logic/dates';
import { oldestLogDate } from '../logic/thread';

/** Active days fetched per page. The first page also has room for today. */
export const PAGE_DAYS = 14;

interface ThreadState {
  /** Newest first, as the query returns them. */
  entries: ThreadEntry[];
  /** The oldest day with a check-in among `entries`. */
  oldestLoaded: string | null;
  reachedEnd: boolean;
  loaded: boolean;
  loadFirst: () => Promise<void>;
  loadMore: () => Promise<void>;
  /** Reloads what is already on screen, so a new check-in appears. */
  refresh: () => Promise<void>;
}

function distinctDays(entries: ThreadEntry[]): number {
  return new Set(entries.map(e => e.logDate)).size;
}

// A newer reload makes an older, slower one stale.
let generation = 0;
let loadingMore = false;

export const useThreadStore = create<ThreadState>((set, get) => {
  async function reload(days: number): Promise<void> {
    const run = ++generation;
    const entries = await getThreadPage(getDB(), nextDay(todayString()), days);
    if (run !== generation) return;
    set({ entries, oldestLoaded: oldestLogDate(entries), reachedEnd: distinctDays(entries) < days, loaded: true });
  }

  return {
    entries: [],
    oldestLoaded: null,
    reachedEnd: false,
    loaded: false,
    loadFirst: () => reload(PAGE_DAYS + 1),
    loadMore: async () => {
      const { oldestLoaded, reachedEnd, loaded } = get();
      if (loadingMore || reachedEnd || !loaded || oldestLoaded === null) return;
      loadingMore = true;
      const run = generation;
      try {
        const page = await getThreadPage(getDB(), oldestLoaded, PAGE_DAYS);
        if (run !== generation) return;
        const entries = [...get().entries, ...page];
        set({ entries, oldestLoaded: oldestLogDate(entries), reachedEnd: distinctDays(page) < PAGE_DAYS });
      } finally {
        loadingMore = false;
      }
    },
    refresh: () => reload(Math.max(distinctDays(get().entries), PAGE_DAYS + 1)),
  };
});
