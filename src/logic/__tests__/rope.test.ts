import { SLACK, TIGHT, dragEnd, hangingRope, isStill, nudge, pluck, pointAt, ropePath, spanGoal, spanningRope, stepRope, type Rope } from '../rope';

const run = (r: Rope, most = 2000) => {
  let steps = 0;
  while (!isStill(r) && steps < most) {
    stepRope(r);
    steps += 1;
  }
  return steps;
};

it('is already at rest, so a screen opens still', () => {
  expect(isStill(hangingRope(400, 74, true))).toBe(true);
  expect(isStill(spanningRope(400, SLACK))).toBe(true);
  expect(isStill(spanningRope(400, TIGHT))).toBe(true);
});

it('hangs straight down, about as long as it was made', () => {
  const end = pointAt(hangingRope(400, 74, true), 1);
  expect(end.x).toBeCloseTo(200, 0);
  expect(Math.abs(end.y - 74)).toBeLessThan(8);
});

it.each([
  ['a nudge', (r: Rope) => nudge(r, 3)],
  ['a flick', (r: Rope) => pluck(r, 40, 1)],
  ['letting go of the print', (r: Rope) => { for (let i = 0; i < 20; i += 1) { dragEnd(r, 60); stepRope(r); } r.held = false; }],
])('moves after %s, then comes to rest within ten seconds', (_, touch) => {
  const r = hangingRope(400, 74, true);
  touch(r);
  expect(isStill(r)).toBe(false);
  expect(run(r)).toBeLessThan(600);
  expect(pointAt(r, 1).x).toBeCloseTo(200, 0);
});

it('never lets the print be pulled past the reach of the thread', () => {
  const r = hangingRope(400, 100, true);
  for (let i = 0; i < 60; i += 1) { dragEnd(r, 5000); stepRope(r); }
  expect(pointAt(r, 1).x - 200).toBeLessThanOrEqual(43);
});

it('sags on a slow day and pulls tight on a hard one', () => {
  const r = spanningRope(400, SLACK);
  const slack = pointAt(r, 0.5).y;
  r.goal = spanGoal(400, TIGHT);
    r.calm = 0;
  run(r);
  expect(slack).toBeGreaterThan(90);
  expect(pointAt(r, 0.5).y).toBeLessThan(80);
});

it('draws a line without a broken number in it', () => {
  expect(ropePath(hangingRope(400, 74, true))).not.toMatch(/NaN|undefined|Infinity/);
});
