import { create } from 'zustand';
import { getDB } from '../db/client';
import {
  countCheckinsOn,
  deleteCheckin,
  getCheckinsForDate,
  hasCheckinsBefore,
  upsertCheckin,
} from '../db/queries/checkins';
import { addPhoto, deletePhoto, getPhotosForCheckins, setPhotoSort } from '../db/queries/photos';
import type { Checkin, Photo, Size } from '../db/types';
import { previousDay, todayString } from '../logic/dates';
import { groupByCheckin } from '../logic/photos';
import { deletePhotoFiles, storePhotos, type PickedImage } from '../photos/storePhotos';
import { useThreadStore } from './useThreadStore';

/** One photo of a check-in being kept: newly picked, or already on it. */
export type PhotoChoice = PickedImage | Photo;

function isStored(choice: PhotoChoice): choice is Photo {
  return 'fileName' in choice;
}

interface CheckinState {
  todayCheckins: Checkin[];
  /** Photos of today's check-ins, by check-in id. */
  todayPhotos: Record<string, Photo[]>;
  /** How many efforts moved yesterday. */
  yesterdayMoved: number;
  /** Any check-in before today. */
  hasHistory: boolean;
  loaded: boolean;
  loadToday: () => Promise<void>;
  /**
   * Keeps a check-in, today's unless `logDate` is given. `photos` is every photo it should
   * end up with, in order: null leaves them as they are, an empty list removes them all. Photo files are written first and removed again if the
   * database write fails, so a failure never leaves half a check-in.
   */
  checkIn: (
    effortId: string,
    size: Size,
    note?: string | null,
    photos?: PhotoChoice[] | null,
    logDate?: string,
  ) => Promise<{ checkin: Checkin; photos: Photo[] }>;
  /** Deletes the check-in, its photo rows and its photo files. */
  undo: (checkinId: string) => Promise<void>;
  /**
   * Starts a deferred removal: the check-in stays until `graceMs` pass or `commitRemoval` is
   * called, whichever comes first. A second call for the same id does nothing.
   */
  scheduleRemoval: (checkinId: string, graceMs: number) => void;
  /** Cancels a scheduled removal. Returns false if it had already been committed. */
  cancelRemoval: (checkinId: string) => boolean;
  /** Commits a scheduled removal now. Safe to call any number of times: it deletes at most once. */
  commitRemoval: (checkinId: string) => Promise<void>;
}

/** Reloads the Thread if it has been opened, so a change to a past day shows when it is next seen. */
async function refreshThreadIfLoaded(): Promise<void> {
  if (!useThreadStore.getState().loaded) return;
  try {
    await useThreadStore.getState().refresh();
  } catch (e) {
    console.warn('Could not refresh the thread', e);
  }
}

/** Removals waiting out their grace period, by check-in id. Deleting from the map is what makes a commit happen once. */
const pendingRemovals = new Map<string, ReturnType<typeof setTimeout>>();

export const useCheckinStore = create<CheckinState>((set, get) => ({
  todayCheckins: [],
  todayPhotos: {},
  yesterdayMoved: 0,
  hasHistory: false,
  loaded: false,
  loadToday: async () => {
    const db = getDB();
    const today = todayString();
    const [todayCheckins, yesterdayMoved, hasHistory] = await Promise.all([
      getCheckinsForDate(db, today),
      countCheckinsOn(db, previousDay(today)),
      hasCheckinsBefore(db, today),
    ]);
    const todayPhotos = groupByCheckin(await getPhotosForCheckins(db, todayCheckins.map(c => c.id)));
    set({ todayCheckins, todayPhotos, yesterdayMoved, hasHistory, loaded: true });
  },
  checkIn: async (effortId, size, note = null, photos = null, logDate = todayString()) => {
    const db = getDB();
    const stored = photos === null ? [] : await storePhotos(photos.filter((p): p is PickedImage => !isStored(p)));
    const saved: { checkin?: Checkin } = {};
    let replaced: Photo[] = [];
    const kept: Photo[] = [];
    try {
      await db.withTransactionAsync(async () => {
        const checkin = await upsertCheckin(db, effortId, logDate, size, note);
        saved.checkin = checkin;
        if (photos === null) {
          kept.push(...(await getPhotosForCheckins(db, [checkin.id])));
          return;
        }
        const staying = new Set(photos.filter(isStored).map(p => p.id));
        replaced = (await getPhotosForCheckins(db, [checkin.id])).filter(p => !staying.has(p.id));
        for (const photo of replaced) await deletePhoto(db, photo.id);
        const files = stored.values();
        for (const [sort, choice] of photos.entries()) {
          if (isStored(choice)) {
            await setPhotoSort(db, choice.id, sort);
            kept.push({ ...choice, sort });
            continue;
          }
          const photo = files.next().value;
          if (!photo) throw new Error('A picked photo was not stored');
          kept.push(
            await addPhoto(db, {
              checkinId: checkin.id,
              fileName: photo.fileName,
              thumbName: photo.thumbName,
              width: photo.width,
              height: photo.height,
              sort,
            }),
          );
        }
      });
    } catch (e) {
      deletePhotoFiles(stored);
      throw e;
    }
    deletePhotoFiles(replaced);
    await get().loadToday();
    if (logDate !== todayString()) await refreshThreadIfLoaded();
    if (!saved.checkin) throw new Error('Check-in was not saved');
    return { checkin: saved.checkin, photos: kept };
  },
  undo: async checkinId => {
    const db = getDB();
    const photos = await getPhotosForCheckins(db, [checkinId]);
    await deleteCheckin(db, checkinId);
    deletePhotoFiles(photos);
    await get().loadToday();
    await refreshThreadIfLoaded();
  },
  scheduleRemoval: (checkinId, graceMs) => {
    if (pendingRemovals.has(checkinId)) return;
    pendingRemovals.set(
      checkinId,
      setTimeout(() => {
        get().commitRemoval(checkinId);
      }, graceMs),
    );
  },
  cancelRemoval: checkinId => {
    const timer = pendingRemovals.get(checkinId);
    if (timer === undefined) return false;
    clearTimeout(timer);
    pendingRemovals.delete(checkinId);
    return true;
  },
  commitRemoval: async checkinId => {
    const timer = pendingRemovals.get(checkinId);
    if (timer === undefined) return;
    clearTimeout(timer);
    pendingRemovals.delete(checkinId);
    try {
      await get().undo(checkinId);
    } catch (e) {
      console.warn('Could not remove check-in', e);
      await get().loadToday().catch(() => {});
    }
  },
}));
