import { useColorScheme } from 'react-native';
import { useSettingsStore } from '../store/useSettingsStore';
import { palettes, type Palette, type Scheme } from './tokens';

/** Light or dark: the person's choice in Settings, or the phone's when they left it to the phone. */
export function useScheme(): Scheme {
  const system = useColorScheme();
  const choice = useSettingsStore(s => s.settings.theme);
  if (choice !== 'system') return choice;
  return system === 'dark' ? 'dark' : 'light';
}

export function useColors(): Palette {
  return palettes[useScheme()];
}
