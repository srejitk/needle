import { CARD_TINT, palettes, tint } from '../tokens';

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map(at => parseInt(hex.slice(at, at + 2), 16) / 255)
    .map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

it('tint mixes from the base to the colour', () => {
  expect(tint('#ffffff', '#000000', 0)).toBe('#000000');
  expect(tint('#ffffff', '#000000', 0.5)).toBe('#808080');
  expect(tint('#0a0b0c', '#ffffff', 1)).toBe('#0a0b0c');
});

it.each(['light', 'dark'] as const)('stone text is readable on every area card (%s)', scheme => {
  const p = palettes[scheme];
  for (const area of ['work', 'love', 'health', 'money'] as const) {
    expect(contrast(p.stone, tint(p[area], p.linen, CARD_TINT))).toBeGreaterThan(4.5);
  }
});
