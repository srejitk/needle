import { WAVE_POINTS, formatSeconds, loudness, plainPeaks, toPeaks, wavePath } from '../voice';

it('turns decibels into 0 to 1', () => {
  expect([loudness(undefined), loudness(-160), loudness(0)]).toEqual([0, 0, 1]);
  expect(loudness(-26)).toBeCloseTo(0.5);
});
it.each([0, 1, 10, 56, 3000])('makes the same number of points from %i levels, within bounds', n => {
  const peaks = toPeaks(Array.from({ length: n }, (_, i) => (i % 7) / 7));
  expect(peaks).toHaveLength(WAVE_POINTS);
  expect(Math.min(...peaks)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...peaks)).toBeLessThanOrEqual(1);
  expect(wavePath(peaks)).not.toMatch(/NaN|undefined/);
});
it('draws something for a voice whose levels were lost', () => {
  expect(plainPeaks('a')).toEqual(plainPeaks('a'));
  expect(wavePath([])).toBe('M0 24H300');
});
it('writes lengths like a clock', () => {
  expect([0, 7.9, 75].map(formatSeconds)).toEqual(['0:00', '0:07', '1:15']);
});
