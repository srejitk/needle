import {
  MAX_TILT,
  PRINT_MAX_SIDE,
  THUMB_MAX_SIDE,
  extraCount,
  fitPrint,
  photoFileNames,
  targetSize,
  tiltFor,
} from '../photos';

describe('targetSize', () => {
  it('scales a landscape image to the longest side', () => {
    expect(targetSize(4000, 3000, PRINT_MAX_SIDE)).toEqual({ width: 1600, height: 1200 });
  });
  it('scales a portrait image to the longest side', () => {
    expect(targetSize(3000, 4000, THUMB_MAX_SIDE)).toEqual({ width: 300, height: 400 });
  });
  it('does not enlarge a small image', () => {
    expect(targetSize(800, 600, PRINT_MAX_SIDE)).toEqual({ width: 800, height: 600 });
  });
  it('keeps at least one pixel on a thin image', () => {
    expect(targetSize(10000, 2, PRINT_MAX_SIDE).height).toBe(1);
  });
});

describe('photoFileNames', () => {
  it('names the print and the thumb after the id', () => {
    expect(photoFileNames('abc')).toEqual({ fileName: 'abc.jpg', thumbName: 'abc_t.jpg' });
  });
});

describe('tiltFor', () => {
  it('is deterministic', () => {
    expect(tiltFor('photo-1')).toBe(tiltFor('photo-1'));
  });
  it('stays within the range and varies', () => {
    const tilts = Array.from({ length: 200 }, (_, i) => tiltFor(`id-${i}`));
    expect(tilts.every(t => t >= -MAX_TILT && t <= MAX_TILT)).toBe(true);
    expect(new Set(tilts).size).toBeGreaterThan(5);
  });
});

describe('extraCount', () => {
  it('counts photos beyond the first', () => {
    expect(extraCount(0)).toBe(0);
    expect(extraCount(1)).toBe(0);
    expect(extraCount(3)).toBe(2);
  });
});

describe('fitPrint', () => {
  it('fills the width for a landscape photo', () => {
    expect(fitPrint({ width: 1600, height: 1200 }, 272, 380, 8)).toEqual({ width: 272, height: 208 });
  });
  it('is held by the max height for a tall photo', () => {
    const p = fitPrint({ width: 1000, height: 2000 }, 272, 380, 8);
    expect(p.height).toBe(380);
    expect(p.width).toBeLessThan(272);
  });
});
