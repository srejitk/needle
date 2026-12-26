import { Directory, File } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';
import { addCopy, parseAutoCopy, startAutoCopy, type AutoCopy } from '../logic/autoCopy';
import { todayString } from '../logic/dates';
import { useSettingsStore } from '../store/useSettingsStore';
import { hasAnythingKept, writeBackup } from './backup';
import { oneAtATime } from './oneAtATime';

function current(): AutoCopy | null {
  return parseAutoCopy(useSettingsStore.getState().settings.autoCopy);
}

async function remember(state: AutoCopy | null): Promise<void> {
  await useSettingsStore.getState().set('autoCopy', state && JSON.stringify(state));
}

/** Deletes one of our own files. They may have moved or deleted it themselves, which is fine. */
function drop(uri: string): void {
  try {
    new File(uri).delete();
  } catch (e) {
    console.warn('Could not delete an old copy', e);
  }
}

/** Lets the person pick the folder. Resolves to false when they back out. */
export async function chooseCopyFolder(): Promise<boolean> {
  let folder: Directory;
  try {
    folder = await Directory.pickDirectoryAsync();
  } catch (e) {
    if ((e as { code?: string }).code === 'ERR_PICKER_CANCELLED') return false;
    throw e;
  }
  const before = current();
  // The same folder again (after trouble, say) keeps its list, so its old copies still make way.
  await remember(before?.folder === folder.uri ? before : startAutoCopy(folder.uri));
  return true;
}

/** Stops making copies. The ones already in the folder stay. */
export function stopAutoCopy(): Promise<void> {
  return remember(null);
}

/**
 * Writes a copy to the chosen folder and lets the oldest go. Resolves to false when it failed,
 * which is also remembered, so Settings can say so. Does nothing when copies are off, or while
 * there is nothing in Needle: an empty copy must never push out a full one.
 */
export function makeAutoCopy(db: SQLiteDatabase): Promise<boolean> {
  return oneAtATime(async () => {
    const state = current();
    if (!state || !(await hasAnythingKept(db))) return true;
    let file: File | null = null;
    try {
      if (state.writing) drop(state.writing);
      const day = todayString();
      file = new Directory(state.folder).createFile(`needle-auto-${day}.zip`, 'application/zip');
      await remember({ ...state, writing: file.uri });
      await writeBackup(db, file);

      // They may have picked another folder or stopped meanwhile. This copy is whole, so it stays.
      if (current()?.folder !== state.folder) return true;
      const { next, expired } = addCopy(state, { uri: file.uri, day });
      await remember(next);
      for (const copy of expired) drop(copy.uri);
      return true;
    } catch (e) {
      console.warn('Could not save a copy', e);
      if (file) drop(file.uri);
      if (current()?.folder === state.folder) await remember({ ...state, writing: null, trouble: true });
      return false;
    }
  });
}
