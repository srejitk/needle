import type { SQLiteDatabase } from 'expo-sqlite';
import { setDayNote } from '../db/queries/dayNotes';
import { addDayPhoto, deleteDayPhoto, getDayPhotos, setDayPhotoSort } from '../db/queries/dayPhotos';
import type { DayPhoto } from '../db/types';
import { deletePhotoFiles, storePhotos, type PickedImage } from '../photos/storePhotos';

/** One photo of a day being kept: newly picked, or already on it. */
export type DayPhotoChoice = PickedImage | DayPhoto;

function isStored(choice: DayPhotoChoice): choice is DayPhoto {
  return 'fileName' in choice;
}

/**
 * Keeps a day's own words and photos. `photos` is every photo the day should end up with, in
 * order; null leaves them as they are. Files are written first and removed again if the database
 * write fails, so a failure never leaves half a day. Resolves to the photos it now has.
 */
export async function keepDay(
  db: SQLiteDatabase,
  logDate: string,
  note: string | null,
  photos: DayPhotoChoice[] | null,
): Promise<DayPhoto[]> {
  const stored = await storePhotos((photos ?? []).filter((p): p is PickedImage => !isStored(p)));
  let removed: DayPhoto[] = [];
  try {
    await db.withTransactionAsync(async () => {
      await setDayNote(db, logDate, note);
      if (photos === null) return;
      const staying = new Set(photos.filter(isStored).map(p => p.id));
      removed = (await getDayPhotos(db, logDate)).filter(p => !staying.has(p.id));
      for (const photo of removed) await deleteDayPhoto(db, photo.id);
      const files = stored.values();
      for (const [sort, choice] of photos.entries()) {
        if (isStored(choice)) {
          await setDayPhotoSort(db, choice.id, sort);
          continue;
        }
        const file = files.next().value;
        if (!file) throw new Error('A picked photo was not stored');
        const { fileName, thumbName, width, height } = file;
        await addDayPhoto(db, { logDate, fileName, thumbName, width, height, sort });
      }
    });
  } catch (e) {
    deletePhotoFiles(stored);
    throw e;
  }
  deletePhotoFiles(removed);
  return getDayPhotos(db, logDate);
}
