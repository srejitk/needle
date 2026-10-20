import { create } from 'zustand';
import { getDB } from '../db/client';
import { getThreadPage } from '../db/queries/checkins';
import { getPhotosForCheckins } from '../db/queries/photos';
import type { Photo, ThreadEntry } from '../db/types';
import { nextDay, todayString } from '../logic/dates';
import { groupByCheckin } from '../logic/photos';
import { oldestLogDate } from '../logic/thread';

/** Active days fetched per page. The first page also has room for today. */
export const PAGE_DAYS = 14;

interface ThreadState {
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
    const entries = await getThreadPage(getDB(), nextDay(todayString()), days);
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
        const page = await getThreadPage(getDB(), oldestLoaded, PAGE_DAYS);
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
    refresh: () => reload(Math.max(distinctDays(get().entries), PAGE_DAYS + 1)),
  };
});
