import { create } from 'zustand';
import { getDB } from '../db/client';
import { DEFAULT_SETTINGS, getSettings, setSetting } from '../db/queries/settings';
import type { Settings } from '../db/types';

interface SettingsState {
  settings: Settings;
  loaded: boolean;
  load: () => Promise<void>;
  set: <K extends keyof Settings>(key: K, value: Settings[K]) => Promise<void>;
}

export const useSettingsStore = create<SettingsState>(setState => ({
  settings: DEFAULT_SETTINGS,
  loaded: false,
  load: async () => {
    const settings = await getSettings(getDB());
    setState({ settings, loaded: true });
  },
  set: async (key, value) => {
    await setSetting(getDB(), key, value);
    setState(state => ({ settings: { ...state.settings, [key]: value } }));
  },
}));
