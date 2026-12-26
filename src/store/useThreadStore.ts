import { create } from 'zustand';
import { getDB } from '../db/client';
import { getThreadPage } from '../db/queries/checkins';
import { getPhotosForCheckins } from '../db/queries/photos';
import type { Photo, ThreadEntry } from '../db/types';
import { nextDay, todayString } from '../logic/dates';
import { groupByCheckin } from '../logic/photos';
import { WHOLE_THREAD, monthEnd, oldestLogDate, type ThreadView } from '../logic/thread';

/** Active days fetched per page. The first page also has room for today. */
export const PAGE_DAYS = 14;

interface ThreadState {
  /** What part of the thread is on show. */
  view: ThreadView;
  /** Newest first, as the query returns them. */
  entries: ThreadEntry[];
  /** Photos of the loaded entries, by check-in id, in print order. */
  photosByCheckin: Record<string, Photo[]>;
  /** The oldest day with a check-in among `entries`. */
  oldestLoaded: string | null;
  reachedEnd: boolean;
  loaded: boolean;
  loadFirst: () => Promise<void>;
  loadMore: () => Promise<void>;
  /** Reloads what is already on screen, so a new check-in appears. */
  refresh: () => Promise<void>;
  /** Shows another part of the thread, from its top. */
  setView: (view: ThreadView) => Promise<void>;
}

async function loadPhotos(entries: ThreadEntry[]): Promise<Record<string, Photo[]>> {
  return groupByCheckin(await getPhotosForCheckins(getDB(), entries.map(e => e.id)));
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
    const { areaId, month } = get().view;
    const before = month ? monthEnd(month) : nextDay(todayString());
    const entries = await getThreadPage(getDB(), before, days, areaId);
    const photosByCheckin = await loadPhotos(entries);
    if (run !== generation) return;
    set({
      entries,
      photosByCheckin,
      oldestLoaded: oldestLogDate(entries),
      reachedEnd: distinctDays(entries) < days,
      loaded: true,
    });
  }

  return {
    view: WHOLE_THREAD,
    entries: [],
    photosByCheckin: {},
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
        const page = await getThreadPage(getDB(), oldestLoaded, PAGE_DAYS, get().view.areaId);
        const pagePhotos = await loadPhotos(page);
        if (run !== generation) return;
        const entries = [...get().entries, ...page];
        set({
          entries,
          photosByCheckin: { ...get().photosByCheckin, ...pagePhotos },
          oldestLoaded: oldestLogDate(entries),
          reachedEnd: distinctDays(page) < PAGE_DAYS,
        });
      } finally {
        loadingMore = false;
      }
    },
    setView: async view => {
      set({ view, loaded: false });
      await reload(PAGE_DAYS + 1);
    },
    refresh: () => reload(Math.max(distinctDays(get().entries), PAGE_DAYS + 1)),
  };
});
