import type { AreaId } from '../db/types';

/** Every area's shape as one path on the 18x18 grid, and a plain ring for an entry without an area. */
export const GLYPHS: Record<AreaId | 'none', string> = {
  work: 'M6.5 3H11.5A3.5 3.5 0 0 1 15 6.5V11.5A3.5 3.5 0 0 1 11.5 15H6.5A3.5 3.5 0 0 1 3 11.5V6.5A3.5 3.5 0 0 1 6.5 3Z',
  love: 'M3 9A6 6 0 1 0 15 9A6 6 0 1 0 3 9Z',
  health: 'M3 15C2.5 8 7 3 15 3C15 11 11 15.5 3 15Z',
  money: 'M9 3.34L14.66 9L9 14.66L3.34 9Z',
  none: 'M5.5 9A3.5 3.5 0 1 0 12.5 9A3.5 3.5 0 1 0 5.5 9Z',
};
