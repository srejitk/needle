/** Half a glyph plus a few dp: how far the thread keeps straight past a knot's centre. */
export const KNOT_CLEARANCE = 13;
/** A piece shorter than this stays straight; a sway would read as a kink. */
export const MIN_SWAY_HEIGHT = 60;

const round2 = (n: number): number => Math.round(n * 100) / 100;

function straightUntil(h: number, knotY?: number): number {
  return knotY === undefined ? 0 : Math.min(Math.max(knotY + KNOT_CLEARANCE, 0), h);
}

/**
 * The path of one row's piece of the thread, in the segment's own coordinates
 * (0 is its top, h its bottom). It starts and ends on the centre line x with a
 * vertical tangent. With a knot, the thread runs straight past it and only
 * sways in what is left below. Without one it is the whole-row sway as before.
 */
export function buildThreadPath(x: number, h: number, sway: number, overlap = 0, knotY?: number): string {
  const tail = overlap ? ` V${h + overlap}` : '';
  const start = straightUntil(h, knotY);
  const r = h - start;
  const a = r < MIN_SWAY_HEIGHT ? 0 : sway;
  if (knotY !== undefined && a === 0) return `M${x} 0 V${h}${tail}`;
  const y = (f: number): number => round2(start + r * f);
  const lead = start > 0 ? `V${start} ` : '';
  return `M${x} 0 ${lead}C${x} ${y(0.4)} ${x + a} ${y(0.55)} ${x + a} ${y(0.7)} S${x} ${y(0.9)} ${x} ${h}${tail}`;
}

const bezier = (p0: number, p1: number, p2: number, p3: number, t: number): number =>
  (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t ** 2 * p2 + t ** 3 * p3;

/** The x the thread is at, at row height y, for the path buildThreadPath draws. */
export function threadXAt(x: number, h: number, sway: number, y: number, knotY?: number): number {
  const start = straightUntil(h, knotY);
  const r = h - start;
  const a = r < MIN_SWAY_HEIGHT ? 0 : sway;
  if (a === 0 || y <= start) return x;
  const p = (f: number): number => start + r * f;
  const solve = (ys: number[], xs: number[]): number | undefined => {
    if (y < ys[0] || y > ys[3]) return undefined;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 40; i += 1) {
      const mid = (lo + hi) / 2;
      if (bezier(ys[0], ys[1], ys[2], ys[3], mid) < y) lo = mid;
      else hi = mid;
    }
    return bezier(xs[0], xs[1], xs[2], xs[3], (lo + hi) / 2);
  };
  return (
    solve([start, p(0.4), p(0.55), p(0.7)], [x, x, x + a, x + a]) ??
    solve([p(0.7), p(0.85), p(0.9), h], [x + a, x + a, x, x]) ??
    x
  );
}
