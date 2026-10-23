import { KNOT_CLEARANCE, buildThreadPath, threadXAt } from '../threadPath';

const X = 76;

describe('buildThreadPath', () => {
  it('keeps the old shape without a knot', () => {
    expect(buildThreadPath(X, 100, 3, 1)).toBe('M76 0 C76 40 79 55 79 70 S76 90 76 100 V101');
  });

  it.each([
    ['1 line', 92],
    ['2 lines', 119],
    ['with a print', 220],
  ])('sits on the centre line at the knot (%s)', (_n, h) => {
    const knotY = 66;
    for (const sway of [-4, -1, 3, 4]) {
      expect(threadXAt(X, h, sway, 0, knotY)).toBe(X);
      expect(threadXAt(X, h, sway, knotY, knotY)).toBe(X);
      expect(threadXAt(X, h, sway, knotY + 8, knotY)).toBe(X);
      expect(threadXAt(X, h, sway, h, knotY)).toBeCloseTo(X, 5);
    }
  });

  it('runs straight past the knot, then sways, ending on the centre line', () => {
    const d = buildThreadPath(X, 220, 4, 1, 66);
    expect(d.startsWith(`M${X} 0 V${66 + KNOT_CLEARANCE} C`)).toBe(true);
    expect(d.endsWith(`${X} 220 V221`)).toBe(true);
    expect(threadXAt(X, 220, 4, 150, 66)).not.toBe(X);
  });

  it('stays straight when too little is left below the knot', () => {
    expect(buildThreadPath(X, 92, 4, 1, 66)).toBe('M76 0 V92 V93');
    expect(buildThreadPath(X, 92, 4, 0, 66)).toBe('M76 0 V92');
  });
});
