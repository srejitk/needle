/**
 * The thread as a small rope: points held at a fixed distance, pulled down, moved by their own
 * momentum. It runs on the UI thread, so every function here is a worklet. It has no motion of its
 * own: a fresh rope is already at rest, and only a touch or a change sets it going.
 */
export interface Rope {
  x: number[];
  y: number[];
  px: number[];
  py: number[];
  /** How freely each point moves. 0 is tied down. */
  free: number[];
  /** Distance between two points, now and where it is heading. */
  rest: number;
  goal: number;
  /** Both ends held, or one end hanging. */
  span: boolean;
  width: number;
  /** The last point is in someone's hand. */
  held: boolean;
  /** Frames in a row with next to no movement. One is not enough: a swing stops for a moment at each end. */
  calm: number;
}

const HANG_POINTS = 13;
const SPAN_POINTS = 26;
const SPAN_Y = 26;
const PULL = 0.32;
const ROUNDS = 22;
const STILL = 0.01;
const CALM_FRAMES = 12;
/** Something as light as a print still pulls the thread straight. */
const PRINT_FREEDOM = 0.06;

function barelyMoves(r: Rope): boolean {
  'worklet';
  if (r.held || Math.abs(r.goal - r.rest) > STILL / 10) return false;
  for (let i = 0; i < r.x.length; i += 1) {
    if (Math.abs(r.x[i] - r.px[i]) > STILL || Math.abs(r.y[i] - r.py[i]) > STILL * 4) return false;
  }
  return true;
}

export function stepRope(r: Rope): void {
  'worklet';
  const n = r.x.length;
  const keep = r.span ? 0.9 : 0.955;
  r.rest += (r.goal - r.rest) * 0.045;
  for (let i = 0; i < n; i += 1) {
    if (r.free[i] === 0 || (r.held && i === n - 1)) continue;
    const vx = (r.x[i] - r.px[i]) * keep;
    const vy = (r.y[i] - r.py[i]) * keep;
    r.px[i] = r.x[i];
    r.py[i] = r.y[i];
    r.x[i] += vx;
    r.y[i] += vy + PULL;
  }
  for (let k = 0; k < ROUNDS; k += 1) {
    for (let i = 0; i < n - 1; i += 1) {
      const a = r.free[i];
      const b = r.held && i + 1 === n - 1 ? 0 : r.free[i + 1];
      const sum = a + b;
      if (sum === 0) continue;
      const dx = r.x[i + 1] - r.x[i];
      const dy = r.y[i + 1] - r.y[i];
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const f = (d - r.rest) / d / sum;
      r.x[i] += dx * f * a;
      r.y[i] += dy * f * a;
      r.x[i + 1] -= dx * f * b;
      r.y[i + 1] -= dy * f * b;
    }
  }
  r.calm = barelyMoves(r) ? r.calm + 1 : 0;
}

export function isStill(r: Rope): boolean {
  'worklet';
  return r.calm >= CALM_FRAMES;
}

function settle(r: Rope): Rope {
  for (let i = 0; i < 400; i += 1) stepRope(r);
  r.px = [...r.x];
  r.py = [...r.y];
  r.calm = CALM_FRAMES;
  return r;
}

/** A thread of `length` hanging from the middle of the top, with a print on its end when `loaded`. */
export function hangingRope(width: number, length: number, loaded: boolean): Rope {
  const n = HANG_POINTS;
  const rest = length / (n - 1);
  const x = Array.from({ length: n }, () => width / 2);
  const y = Array.from({ length: n }, (_, i) => i * rest);
  const free = Array.from({ length: n }, (_, i) => (i === 0 ? 0 : i === n - 1 && loaded ? PRINT_FREEDOM : 1));
  return settle({ x, y, px: [...x], py: [...y], free, rest, goal: rest, span: false, width, held: false, calm: 0 });
}

/** How long a thread between two walls is, next to the gap: slack on a slow day, tight on a hard one. */
export const SLACK = 1.16;
export const TIGHT = 1.012;

export function spanGoal(width: number, ratio: number): number {
  'worklet';
  return (width / (SPAN_POINTS - 1)) * ratio;
}

/** A thread held at both sides of the screen. */
export function spanningRope(width: number, ratio: number): Rope {
  const n = SPAN_POINTS;
  const x = Array.from({ length: n }, (_, i) => (i * width) / (n - 1));
  const y = Array.from({ length: n }, () => SPAN_Y);
  const free = Array.from({ length: n }, (_, i) => (i === 0 || i === n - 1 ? 0 : 1));
  const goal = spanGoal(width, ratio);
  return settle({ x, y, px: [...x], py: [...y], free, rest: goal, goal, span: true, width, held: false, calm: 0 });
}

/** A smooth line through the points. A hanging thread comes in from above the top edge. */
export function ropePath(r: Rope): string {
  'worklet';
  const n = r.x.length;
  let d = `M${r.x[0].toFixed(1)} ${(r.y[0] - (r.span ? 0 : 24)).toFixed(1)}`;
  for (let i = 0; i < n - 1; i += 1) {
    const mx = (r.x[i] + r.x[i + 1]) / 2;
    const my = (r.y[i] + r.y[i + 1]) / 2;
    d += `Q${r.x[i].toFixed(1)} ${r.y[i].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  return `${d}L${r.x[n - 1].toFixed(1)} ${r.y[n - 1].toFixed(1)}`;
}

/** The point `share` of the way along, 0 to 1. */
export function pointAt(r: Rope, share: number): { x: number; y: number } {
  'worklet';
  const last = r.x.length - 1;
  const at = Math.max(0, Math.min(1, share)) * last;
  const i = Math.min(last - 1, Math.floor(at));
  const f = at - i;
  return { x: r.x[i] + (r.x[i + 1] - r.x[i]) * f, y: r.y[i] + (r.y[i + 1] - r.y[i]) * f };
}

/** How far the end leans, in degrees, for turning what hangs on it. */
export function endAngle(r: Rope): number {
  'worklet';
  const n = r.x.length;
  return -Math.atan2(r.x[n - 1] - r.x[n - 4], r.y[n - 1] - r.y[n - 4]) * 57.3 * 0.8;
}

/** Someone flicks the thread at `y`, towards `direction` (1 or -1). */
export function pluck(r: Rope, y: number, direction: number): void {
  'worklet';
  r.calm = 0;
  const n = r.x.length;
  const middle = r.span
    ? Math.floor(n / 2)
    : Math.max(2, Math.min(n - 3, Math.round(y / r.rest)));
  for (let k = -2; k <= 2; k += 1) {
    const i = middle + k;
    if (r.free[i] !== 1) continue;
    const push = direction * (20 - 6 * Math.abs(k));
    if (r.span) r.y[i] += push;
    else r.x[i] += push;
  }
}

/** A small push to what hangs on the end. */
export function nudge(r: Rope, speed: number): void {
  'worklet';
  r.calm = 0;
  const last = r.x.length - 1;
  r.px[last] = r.x[last] - speed;
}

/** Holds the end `dx` from the middle, as far as the thread reaches. */
export function dragEnd(r: Rope, dx: number): void {
  'worklet';
  const n = r.x.length;
  const length = r.rest * (n - 1);
  const reach = length * 0.42;
  const h = Math.max(-reach, Math.min(reach, dx));
  const last = n - 1;
  r.calm = 0;
  r.held = true;
  r.px[last] = r.x[last];
  r.py[last] = r.y[last];
  r.x[last] += (r.width / 2 + h - r.x[last]) * 0.55;
  r.y[last] = Math.sqrt(Math.max(100, length * length - h * h));
}
