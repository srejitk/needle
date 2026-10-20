import type { TextStyle } from 'react-native';

export const colors = {
  linen: '#F4F1EC',
  stone: '#3A3F44',
  fog: '#8A8F94',
  hairline: '#E2DDD5',
  rule: '#D4CEC4',
  print: '#FAF8F4',
  pillBorder: '#CFC9BF',
  inkMuted: '#6B7075',
  work: '#6E8196',
  love: '#C08A86',
  health: '#86A08A',
  money: '#C2A36B',
} as const;

// Static font instances; names match the keys passed to useFonts in app/_layout.tsx.
export const fontFamilies = {
  display: 'Fraunces_300Light',
  displayItalic: 'Fraunces_300Light_Italic',
  displayRegular: 'Fraunces_400Regular',
  ui: 'InterTight_400Regular',
  uiMedium: 'InterTight_500Medium',
} as const;

export type TextVariant = 'display' | 'sentence' | 'body' | 'note' | 'label';

export const typeScale: Record<TextVariant, TextStyle> = {
  display: { fontFamily: fontFamilies.display, fontSize: 34, lineHeight: 42, color: colors.stone },
  sentence: { fontFamily: fontFamilies.display, fontSize: 26, lineHeight: 36, color: colors.stone },
  body: { fontFamily: fontFamilies.display, fontSize: 18, lineHeight: 26, color: colors.stone },
  note: { fontFamily: fontFamilies.displayItalic, fontSize: 18, lineHeight: 26, color: colors.stone },
  label: { fontFamily: fontFamilies.ui, fontSize: 13, lineHeight: 16, letterSpacing: 0.26, color: colors.fog },
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48, huge: 64 } as const;

export const screenPadding = 36;
