import { pad } from './dates';
import { hash } from './hash';

/** Longest voice note, in seconds. */
export const MAX_VOICE_SECONDS = 300;
/** How many points a voice is drawn with. */
export const WAVE_POINTS = 56;
/** The wave is drawn on this grid and stretched to where it is shown. */
export const WAVE = { width: 300, height: 48 } as const;

/** The recorder's level, in decibels below full, as 0 to 1. Speech at arm's length lands around the middle. */
export function loudness(decibels: number | undefined): number {
  if (decibels === undefined || !Number.isFinite(decibels)) return 0;
  return Math.min(1, Math.max(0, (decibels + 48) / 44));
}

/** Any number of levels as `WAVE_POINTS` of them, the loudest near the top. Both ends rest on the line. */
export function toPeaks(levels: number[]): number[] {
  const top = Math.max(0.2, ...levels);
  return Array.from({ length: WAVE_POINTS }, (_, i) => {
    if (i === 0 || i === WAVE_POINTS - 1) return 0;
    const from = Math.floor((i * levels.length) / WAVE_POINTS);
    const to = Math.max(from + 1, Math.floor(((i + 1) * levels.length) / WAVE_POINTS));
    const loudest = Math.max(0, ...levels.slice(from, to));
    return Math.round(Math.max(0.06, loudest / top) * 100) / 100;
  });
}

/** For a voice note whose levels were lost: a quiet, steady wave of its own. */
export function plainPeaks(id: string): number[] {
  return Array.from({ length: WAVE_POINTS }, (_, i) =>
    i === 0 || i === WAVE_POINTS - 1 ? 0 : 0.2 + (hash(`${id}:${i}`) % 30) / 100,
  );
}

/** The voice as thread: one line that swings further the louder it was. */
export function wavePath(peaks: number[]): string {
  const n = peaks.length;
  if (n < 2) return `M0 ${WAVE.height / 2}H${WAVE.width}`;
  const x = (i: number): number => (i * WAVE.width) / (n - 1);
  const y = (i: number): number => WAVE.height / 2 + (i % 2 ? 1 : -1) * Math.min(1, peaks[i]) * (WAVE.height / 2 - 3);
  let d = `M0 ${WAVE.height / 2}`;
  for (let i = 1; i < n; i += 1) {
    d += `Q${x(i - 1).toFixed(1)} ${y(i - 1).toFixed(1)} ${((x(i - 1) + x(i)) / 2).toFixed(1)} ${((y(i - 1) + y(i)) / 2).toFixed(1)}`;
  }
  return `${d}L${WAVE.width} ${y(n - 1).toFixed(1)}`;
}

/** '0:07', '2:15' */
export function formatSeconds(seconds: number): string {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${pad(whole % 60)}`;
}
