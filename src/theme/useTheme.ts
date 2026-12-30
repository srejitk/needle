import { createContext, use } from 'react';
import { useColorScheme } from 'react-native';
import { useSettingsStore } from '../store/useSettingsStore';
import { palettes, type Palette, type Scheme } from './tokens';

/** Set around something that is always dark or always light, whatever they chose. */
export const FixedScheme = createContext<Scheme | null>(null);

/** Light or dark: the person's choice in Settings, or the phone's when they left it to the phone. */
export function useScheme(): Scheme {
  const system = useColorScheme();
  const fixed = use(FixedScheme);
  const choice = useSettingsStore(s => s.settings.theme);
  if (fixed) return fixed;
  if (choice !== 'system') return choice;
  return system === 'dark' ? 'dark' : 'light';
}

export function useColors(): Palette {
  return palettes[useScheme()];
}
