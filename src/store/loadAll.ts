import { useAreaStore } from './useAreaStore';
import { useDraftStore } from './useDraftStore';
import { useJournalStore } from './useJournalStore';
import { useSettingsStore } from './useSettingsStore';

/** Reads everything the first screen needs, so nothing is drawn from an empty store. */
export async function loadAll(): Promise<void> {
  await Promise.all([
    useSettingsStore.getState().load(),
    useAreaStore.getState().load(),
    useJournalStore.getState().load(),
  ]);
  await useDraftStore.getState().recover();
}
