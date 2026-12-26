import { useAreaStore } from './useAreaStore';
import { useCheckinStore } from './useCheckinStore';
import { useEffortStore } from './useEffortStore';
import { useSettingsStore } from './useSettingsStore';

/** Reads everything the first screen needs, so nothing is drawn from an empty store. */
export async function loadAll(): Promise<void> {
  await Promise.all([
    useSettingsStore.getState().load(),
    useAreaStore.getState().load(),
    useEffortStore.getState().load(),
    useCheckinStore.getState().loadToday(),
  ]);
}
