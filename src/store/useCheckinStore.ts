import { create } from 'zustand';
import { getDB } from '../db/client';
import {
  countCheckinsOn,
  deleteCheckin,
  getCheckinsForDate,
  hasCheckinsBefore,
  upsertCheckin,
} from '../db/queries/checkins';
import { addPhoto, deletePhotosForCheckin, getPhotosForCheckins } from '../db/queries/photos';
import type { Checkin, Photo, Size } from '../db/types';
import { previousDay, todayString } from '../logic/dates';
import { groupByCheckin } from '../logic/photos';
import { deletePhotoFiles, storePhotos, type PickedImage } from '../photos/storePhotos';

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
   * Keeps today's check-in. `photos` replaces the check-in's photos: null leaves them as they
   * are, an empty list removes them. Photo files are written first and removed again if the
   * database write fails, so a failure never leaves half a check-in.
   */
  checkIn: (
    effortId: string,
    size: Size,
    note?: string | null,
    photos?: PickedImage[] | null,
  ) => Promise<{ checkin: Checkin; photos: Photo[] }>;
  /** Deletes the check-in, its photo rows and its photo files. */
  undo: (checkinId: string) => Promise<void>;
}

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
  checkIn: async (effortId, size, note = null, photos = null) => {
    const db = getDB();
    const stored = photos === null ? [] : await storePhotos(photos);
    const saved: { checkin?: Checkin } = {};
    let replaced: Photo[] = [];
    const kept: Photo[] = [];
    try {
      await db.withTransactionAsync(async () => {
        const checkin = await upsertCheckin(db, effortId, todayString(), size, note);
        saved.checkin = checkin;
        if (photos === null) {
          kept.push(...(await getPhotosForCheckins(db, [checkin.id])));
          return;
        }
        replaced = await getPhotosForCheckins(db, [checkin.id]);
        await deletePhotosForCheckin(db, checkin.id);
        for (const [sort, photo] of stored.entries()) {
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
    if (!saved.checkin) throw new Error('Check-in was not saved');
    return { checkin: saved.checkin, photos: kept };
  },
  undo: async checkinId => {
    const db = getDB();
    const photos = await getPhotosForCheckins(db, [checkinId]);
    await deleteCheckin(db, checkinId);
    deletePhotoFiles(photos);
    await get().loadToday();
  },
}));
