import { getDB } from '../db/client';
import { retireSnapshot } from '../db/journal';
import { clearTakenOff } from '../db/queries/entries';
import { deletePhotoFiles } from '../photos/storePhotos';
import { deleteVoiceFiles } from '../voice/voiceFiles';

const DAY_MS = 86_400_000;

/** Empties what was taken off more than a day ago, files and all. */
export async function tidyUp(now: Date = new Date()): Promise<void> {
  const db = getDB();
  const files = await clearTakenOff(db, new Date(now.getTime() - DAY_MS).toISOString());
  deletePhotoFiles(files.photos);
  deleteVoiceFiles(files.voice);
  await retireSnapshot(db, now);
}
