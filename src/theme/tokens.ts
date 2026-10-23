import type { TextStyle } from 'react-native';

// Contrast ratios are WCAG 2 against linen (#F4F1EC). Text must be at least 4.5:1.
export const colors = {
  linen: '#F4F1EC',
  // Body ink, 9.44:1.
  stone: '#3A3F44',
  // All secondary text (labels, dates, hints, placeholders), 4.71:1.
  quiet: '#676C71',
  // NON-TEXT ONLY (3.44:1, fails AA for text): the selection highlight and the disabled
  // button label, which is exempt as a disabled control. Never use it for readable text.
  fog: '#7D8287',
  // Non-text: rules, separators and borders.
  hairline: '#E2DDD5',
  rule: '#D4CEC4',
  print: '#FAF8F4',
  pillBorder: '#CFC9BF',
  pillBorderDisabled: '#E2DDD5',
  // The empty-thread knot outline (stone at 55%).
  knotStroke: 'rgba(58, 63, 68, 0.55)',
  // Work-hours band and the rule under its times. stone on the tint is 8.16:1; quiet is
  // 4.07:1, so quiet is used there only for the decorative dash.
  workTint: '#DEE2E5',
  workRule: '#A9B3BD',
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

export type TextVariant =
  | 'figure'
  | 'display'
  | 'title'
  | 'lead'
  | 'body'
  | 'small'
  | 'smallItalic'
  | 'label'
  | 'caption';

/**
 * The one type scale. Screens pass only layout props (padding, flex, state colour) to
 * AppText; sizes, line heights and tracking come from here.
 */
export const typeScale: Record<TextVariant, TextStyle> = {
  // Big times.
  figure: { fontFamily: fontFamilies.display, fontSize: 44, lineHeight: 56, letterSpacing: -0.44, color: colors.stone },
  // Screen headlines.
  display: { fontFamily: fontFamilies.display, fontSize: 34, lineHeight: 44, letterSpacing: -0.34, color: colors.stone },
  // The sentences a person reads and writes.
  title: { fontFamily: fontFamilies.display, fontSize: 28, lineHeight: 38, letterSpacing: -0.28, color: colors.stone },
  lead: { fontFamily: fontFamilies.display, fontSize: 22, lineHeight: 30, color: colors.stone },
  body: { fontFamily: fontFamilies.display, fontSize: 19, lineHeight: 27, color: colors.stone },
  // Hints and quiet notes.
  small: { fontFamily: fontFamilies.displayRegular, fontSize: 16, lineHeight: 24, color: colors.quiet },
  smallItalic: { fontFamily: fontFamilies.displayItalic, fontSize: 16, lineHeight: 24, color: colors.quiet },
  // Inter Tight: dates, area names and actions; captions for the smallest print.
  label: { fontFamily: fontFamilies.ui, fontSize: 14, lineHeight: 20, letterSpacing: 0.28, color: colors.quiet },
  caption: { fontFamily: fontFamilies.ui, fontSize: 13, lineHeight: 18, letterSpacing: 0.26, color: colors.quiet },
};

/** Line heights as numbers, for layout tuned against a line (offsets, negative margins). */
export const lineHeights = {
  figure: 56,
  display: 44,
  title: 38,
  lead: 30,
  body: 27,
  small: 24,
  smallItalic: 24,
  label: 20,
  caption: 18,
} as const satisfies Record<TextVariant, number>;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48, huge: 64 } as const;

export const screenPadding = 36;
