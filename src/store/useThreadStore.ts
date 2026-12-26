import { create } from 'zustand';
import { getDB } from '../db/client';
import { getThreadPage } from '../db/queries/checkins';
import { getThreadNotes } from '../db/queries/dayNotes';
import { getThreadDayPhotos } from '../db/queries/dayPhotos';
import { getPhotosForCheckins } from '../db/queries/photos';
import type { DayPhoto, Photo, ThreadEntry } from '../db/types';
import { nextDay, todayString } from '../logic/dates';
import { groupByCheckin, groupByDay } from '../logic/photos';
import { WHOLE_THREAD, keptDays, monthEnd, type ThreadView } from '../logic/thread';
import { keepDay, type DayPhotoChoice } from './keepDay';

/** Active days fetched per page. The first page also has room for today. */
export const PAGE_DAYS = 14;

interface ThreadState {
  /** What part of the thread is on show. */
  view: ThreadView;
  /** Newest first, as the query returns them. */
  entries: ThreadEntry[];
  /** Photos of the loaded entries, by check-in id, in print order. */
  photosByCheckin: Record<string, Photo[]>;
  /** The person's own words for the loaded days, by log date. Empty when only one area is on show. */
  notes: Record<string, string>;
  /** Photos kept with the loaded days themselves, by log date. Empty when only one area is on show. */
  dayPhotos: Record<string, DayPhoto[]>;
  /** The oldest loaded day with anything on it. */
  oldestLoaded: string | null;
  reachedEnd: boolean;
  loaded: boolean;
  loadFirst: () => Promise<void>;
  loadMore: () => Promise<void>;
  /** Reloads what is already on screen, so a new check-in appears. */
  refresh: () => Promise<void>;
  /** Shows another part of the thread, from its top. */
  setView: (view: ThreadView) => Promise<void>;
  /** Keeps a day's own words (null takes them off) and its photos (null leaves them as they are). Resolves to the photos it now has. */
  keepDay: (logDate: string, note: string | null, photos: DayPhotoChoice[] | null) => Promise<DayPhoto[]>;
}

async function loadPhotos(entries: ThreadEntry[]): Promise<Record<string, Photo[]>> {
  return groupByCheckin(await getPhotosForCheckins(getDB(), entries.map(e => e.id)));
}

interface Page {
  entries: ThreadEntry[];
  notes: Record<string, string>;
  dayPhotos: Record<string, DayPhoto[]>;
}

async function loadPage(before: string, days: number, areaId: ThreadView['areaId']): Promise<Page> {
  const db = getDB();
  const [entries, notes, photos] = await Promise.all([
    getThreadPage(db, before, days, areaId),
    areaId ? {} : getThreadNotes(db, before, days),
    areaId ? [] : getThreadDayPhotos(db, before, days),
  ]);
  return { entries, notes, dayPhotos: groupByDay(photos) };
}

/** The days a page has anything on, oldest first. */
function daysOf(page: Page): string[] {
  return [...new Set([...page.entries.map(e => e.logDate), ...keptDays(page)])].sort();
}

// A newer reload makes an older, slower one stale.
let generation = 0;
let loadingMore = false;

export const useThreadStore = create<ThreadState>((set, get) => {
  async function reload(days: number): Promise<void> {
    const run = ++generation;
    const { areaId, month } = get().view;
    const before = month ? monthEnd(month) : nextDay(todayString());
    const page = await loadPage(before, days, areaId);
    const photosByCheckin = await loadPhotos(page.entries);
    if (run !== generation) return;
    const found = daysOf(page);
    set({
      ...page,
      photosByCheckin,
      oldestLoaded: found[0] ?? null,
      reachedEnd: found.length < days,
      loaded: true,
    });
  }

  return {
    view: WHOLE_THREAD,
    entries: [],
    photosByCheckin: {},
    notes: {},
    dayPhotos: {},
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
        const page = await loadPage(oldestLoaded, PAGE_DAYS, get().view.areaId);
        const pagePhotos = await loadPhotos(page.entries);
        if (run !== generation) return;
        const found = daysOf(page);
        set({
          entries: [...get().entries, ...page.entries],
          notes: { ...get().notes, ...page.notes },
          dayPhotos: { ...get().dayPhotos, ...page.dayPhotos },
          photosByCheckin: { ...get().photosByCheckin, ...pagePhotos },
          oldestLoaded: found[0] ?? oldestLoaded,
          reachedEnd: found.length < PAGE_DAYS,
        });
      } finally {
        loadingMore = false;
      }
    },
    setView: async view => {
      set({ view, loaded: false });
      await reload(PAGE_DAYS + 1);
    },
    refresh: () => reload(Math.max(daysOf(get()).length, PAGE_DAYS + 1)),
    keepDay: async (logDate, note, photos) => {
      const kept = await keepDay(getDB(), logDate, note, photos);
      if (!get().loaded) return kept;
      // The day is safe by now, so a failed reload is not a failed save.
      await get()
        .refresh()
        .catch(e => console.warn('Could not refresh the thread', e));
      return kept;
    },
  };
});
