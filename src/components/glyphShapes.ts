import type { AreaId } from '../db/types';

export const LEAF = 'M3 15 C2.5 8 7 3 15 3 C15 11 11 15.5 3 15Z';

/** The area shapes as plain SVG on the 18x18 grid, for the home screen widget, which React can't draw in. */
const SHAPES: Record<AreaId, string> = {
  work: '<rect x="3" y="3" width="12" height="12" rx="3.5"/>',
  love: '<circle cx="9" cy="9" r="6"/>',
  health: `<path d="${LEAF}"/>`,
  money: '<rect x="5" y="5" width="8" height="8" transform="rotate(45 9 9)"/>',
};

export function glyphSvg(area: AreaId, color: string, variant: 'filled' | 'active' | 'outline' | 'faint'): string {
  const paint =
    variant === 'filled'
      ? `fill="${color}"`
      : `fill="none" stroke="${color}" stroke-width="${variant === 'active' ? 2.2 : 1.5}" stroke-linejoin="round"`;
  const opacity = variant === 'faint' ? ' opacity="0.65"' : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 18 18"><g ${paint}${opacity}>${SHAPES[area]}</g></svg>`;
}
