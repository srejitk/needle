import type { TextStyle } from 'react-native';

export interface Palette {
  linen: string;
  stone: string;
  quiet: string;
  fog: string;
  hairline: string;
  rule: string;
  print: string;
  /** A slip of paper with words on it. Stone reads on it in both schemes. */
  paper: string;
  pillBorder: string;
  pillBorderDisabled: string;
  knotStroke: string;
  thread: string;
  threadMid: string;
  work: string;
  love: string;
  health: string;
  money: string;
}

// Contrast ratios are WCAG 2 against the palette's own linen. Text must be at least 4.5:1, and
// the parts of a control you need to see (area glyphs, the pill's outline) at least 3:1.
const light: Palette = {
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
  paper: '#FAF8F4',
  pillBorder: '#8C877F',
  pillBorderDisabled: '#E2DDD5',
  // The empty-thread knot outline (stone at 55%).
  knotStroke: 'rgba(58, 63, 68, 0.55)',
  // Opaque on purpose: stone at 35% over linen. Row segments overlap by a pixel at the
  // joins, and translucent strokes would show darker where they overlap.
  thread: '#B3B3B1',
  threadMid: '#CFCDCA',
  work: '#6E8196',
  love: '#B0736E',
  health: '#6C8A71',
  money: '#A07E45',
};

/** The same room with the lamp off: warm greys, never pure black or white. */
const dark: Palette = {
  linen: '#1B1D1F',
  stone: '#E4DFD6',
  quiet: '#A5A7A6',
  fog: '#6F7375',
  hairline: '#33373A',
  rule: '#45494C',
  print: '#DAD5CB',
  paper: '#26292B',
  pillBorder: '#74787A',
  pillBorderDisabled: '#33373A',
  knotStroke: 'rgba(228, 223, 214, 0.55)',
  thread: '#5E6264',
  threadMid: '#3D4143',
  work: '#8FA3B8',
  love: '#D09C97',
  health: '#94B099',
  money: '#CFB27C',
};

/** `color` laid over `base` at `amount` (0 to 1), as an opaque colour. Both are '#RRGGBB'. */
export function tint(color: string, base: string, amount: number): string {
  const channel = (hex: string, at: number): number => parseInt(hex.slice(at, at + 2), 16);
  return `#${[1, 3, 5]
    .map(at => Math.round(channel(base, at) + (channel(color, at) - channel(base, at)) * amount))
    .map(n => n.toString(16).padStart(2, '0'))
    .join('')}`;
}

/** How strongly an area colours its card. Stone text stays above 4.5:1 on all of them. */
export const CARD_TINT = 0.26;

export type Scheme = 'light' | 'dark';

export const palettes: Record<Scheme, Palette> = { light, dark };

// Static font instances; names match the keys passed to useFonts in app/_layout.tsx.
export const fontFamilies = {
  display: 'Fraunces_300Light',
  displayItalic: 'Fraunces_300Light_Italic',
  displayRegular: 'Fraunces_400Regular',
  ui: 'InterTight_400Regular',
  uiMedium: 'InterTight_500Medium',
} as const;

export type TextVariant =
  | 'year'
  | 'figure'
  | 'display'
  | 'title'
  | 'lead'
  | 'body'
  | 'quote'
  | 'quoteSmall'
  | 'small'
  | 'smallItalic'
  | 'label'
  | 'caption';

/**
 * The one type scale. Screens pass only layout props (padding, flex, state colour) to
 * AppText; sizes, line heights and tracking come from here, and the colour from `variantInk`.
 */
export const typeScale: Record<TextVariant, TextStyle> = {
  // The year, on the first page of its carousel.
  year: { fontFamily: fontFamilies.display, fontSize: 104, lineHeight: 112, letterSpacing: -3 },
  // Big times.
  figure: { fontFamily: fontFamilies.display, fontSize: 44, lineHeight: 56, letterSpacing: -0.44 },
  // Screen headlines.
  display: { fontFamily: fontFamilies.display, fontSize: 34, lineHeight: 44, letterSpacing: -0.34 },
  // The sentences a person reads and writes.
  title: { fontFamily: fontFamilies.display, fontSize: 28, lineHeight: 38, letterSpacing: -0.28 },
  lead: { fontFamily: fontFamilies.display, fontSize: 22, lineHeight: 30 },
  body: { fontFamily: fontFamilies.display, fontSize: 19, lineHeight: 27 },
  // A person's own words, set loose from any card.
  quote: { fontFamily: fontFamilies.displayItalic, fontSize: 25, lineHeight: 34 },
  // The same, where there is more of it or less room.
  quoteSmall: { fontFamily: fontFamilies.displayItalic, fontSize: 19, lineHeight: 28 },
  // Hints and quiet notes.
  small: { fontFamily: fontFamilies.displayRegular, fontSize: 16, lineHeight: 24 },
  smallItalic: { fontFamily: fontFamilies.displayItalic, fontSize: 16, lineHeight: 24 },
  // Inter Tight: dates, area names and actions; captions for the smallest print.
  label: { fontFamily: fontFamilies.ui, fontSize: 14, lineHeight: 20, letterSpacing: 0.28 },
  caption: { fontFamily: fontFamilies.ui, fontSize: 13, lineHeight: 18, letterSpacing: 0.26 },
};

/** The colour each variant is set in. */
export const variantInk: Record<TextVariant, 'stone' | 'quiet'> = {
  year: 'stone',
  figure: 'stone',
  display: 'stone',
  title: 'stone',
  lead: 'stone',
  body: 'stone',
  quote: 'stone',
  quoteSmall: 'stone',
  small: 'quiet',
  smallItalic: 'quiet',
  label: 'quiet',
  caption: 'quiet',
};

/** Line heights as numbers, for layout tuned against a line (offsets, negative margins). */
export const lineHeights = {
  year: 112,
  figure: 56,
  display: 44,
  title: 38,
  lead: 30,
  body: 27,
  quote: 34,
  quoteSmall: 28,
  small: 24,
  smallItalic: 24,
  label: 20,
  caption: 18,
} as const satisfies Record<TextVariant, number>;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48, huge: 64 } as const;

export const screenPadding = 36;
