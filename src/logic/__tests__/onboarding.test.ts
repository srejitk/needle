import type { AreaId } from '../../db/types';
import {
  buildSteps,
  canContinue,
  createInitialDraft,
  describeSlot,
  draftToEfforts,
  nextStep,
  normalizeText,
  prevStep,
  resolveSizes,
  stepTime,
  stepWorkHours,
  type OnboardingDraft,
  type Step,
} from '../onboarding';

const ORDER: AreaId[] = ['health', 'work', 'love', 'money'];
const steps = buildSteps(ORDER);

function draftWith(patch: Partial<Record<AreaId, Partial<OnboardingDraft['areas'][AreaId]>>>): OnboardingDraft {
  const draft = createInitialDraft();
  for (const id of ORDER) draft.areas[id] = { ...draft.areas[id], ...patch[id] };
  return draft;
}

describe('step sequence', () => {
  it('runs welcome, work hours, three steps per area, reminders, ready', () => {
    expect(steps).toHaveLength(2 + 4 * 3 + 2);
    expect(steps[0]).toEqual({ kind: 'welcome' });
    expect(steps[1]).toEqual({ kind: 'workHours' });
    expect(steps.slice(2, 5)).toEqual([
      { kind: 'intent', areaId: 'health' },
      { kind: 'sizes', areaId: 'health' },
      { kind: 'when', areaId: 'health' },
    ]);
    expect(steps[5]).toEqual({ kind: 'intent', areaId: 'work' });
    expect(steps[steps.length - 3]).toEqual({ kind: 'when', areaId: 'money' });
    expect(steps[steps.length - 2]).toEqual({ kind: 'reminders' });
    expect(steps[steps.length - 1]).toEqual({ kind: 'ready' });
  });

  it('follows the order of area ids it is given', () => {
    const custom = buildSteps(['money', 'health']);
    expect(custom[2]).toEqual({ kind: 'intent', areaId: 'money' });
    expect(custom[5]).toEqual({ kind: 'intent', areaId: 'health' });
  });

  it('nextStep walks forward through every step and ends with null', () => {
    const seen: Step[] = [steps[0]];
    let current: Step | null = steps[0];
    while ((current = nextStep(steps, current))) seen.push(current);
    expect(seen).toEqual(steps);
    expect(nextStep(steps, steps[steps.length - 1])).toBeNull();
  });

  it('prevStep walks backward and is null on the first step', () => {
    expect(prevStep(steps, steps[0])).toBeNull();
    expect(prevStep(steps, { kind: 'workHours' })).toEqual({ kind: 'welcome' });
    expect(prevStep(steps, { kind: 'intent', areaId: 'work' })).toEqual({ kind: 'when', areaId: 'health' });
    expect(prevStep(steps, { kind: 'ready' })).toEqual({ kind: 'reminders' });
  });

  it('next then prev returns to the same step', () => {
    for (const step of steps.slice(0, -1)) {
      expect(prevStep(steps, nextStep(steps, step)!)).toEqual(step);
    }
  });

  it('returns null for a step that is not in the sequence', () => {
    expect(nextStep(buildSteps(['health']), { kind: 'intent', areaId: 'money' })).toBeNull();
    expect(prevStep(buildSteps(['health']), { kind: 'intent', areaId: 'money' })).toBeNull();
  });
});

describe('normalizeText', () => {
  it('trims and collapses whitespace', () => {
    expect(normalizeText('  Getting   strong\n again \t')).toBe('Getting strong again');
    expect(normalizeText('   ')).toBe('');
  });
});

describe('canContinue', () => {
  it('requires a non-blank intent', () => {
    const step: Step = { kind: 'intent', areaId: 'health' };
    expect(canContinue(step, draftWith({}))).toBe(false);
    expect(canContinue(step, draftWith({ health: { intent: '   \n ' } }))).toBe(false);
    expect(canContinue(step, draftWith({ health: { intent: ' Getting strong ' } }))).toBe(true);
  });

  it('only looks at the area being asked about', () => {
    expect(canContinue({ kind: 'intent', areaId: 'love' }, draftWith({ health: { intent: 'x' } }))).toBe(false);
  });

  it('requires the floor on the sizes step, whatever the other fields say', () => {
    const step: Step = { kind: 'sizes', areaId: 'work' };
    expect(canContinue(step, draftWith({ work: { good: 'a', ordinary: 'b' } }))).toBe(false);
    expect(canContinue(step, draftWith({ work: { floor: '  ' } }))).toBe(false);
    expect(canContinue(step, draftWith({ work: { floor: 'One email' } }))).toBe(true);
  });

  it('never blocks welcome, work hours, when, reminders or ready', () => {
    const draft = draftWith({});
    const free: Step[] = [
      { kind: 'welcome' },
      { kind: 'workHours' },
      { kind: 'when', areaId: 'money' },
      { kind: 'reminders' },
      { kind: 'ready' },
    ];
    for (const step of free) expect(canContinue(step, draft)).toBe(true);
  });
});

describe('resolveSizes', () => {
  it('keeps all three when filled, trimmed', () => {
    expect(resolveSizes({ good: ' Gym,  1 hour ', ordinary: 'A walk', floor: '10 push-ups' })).toEqual({
      fullText: 'Gym, 1 hour',
      smallText: 'A walk',
      smallestText: '10 push-ups',
    });
  });

  it('empty ordinary falls back to the floor; empty good falls back to ordinary', () => {
    expect(resolveSizes({ good: 'Big', ordinary: '', floor: 'Tiny' })).toEqual({
      fullText: 'Big',
      smallText: 'Tiny',
      smallestText: 'Tiny',
    });
    expect(resolveSizes({ good: '', ordinary: 'Middle', floor: 'Tiny' })).toEqual({
      fullText: 'Middle',
      smallText: 'Middle',
      smallestText: 'Tiny',
    });
  });

  it('with only the floor, all three are the floor', () => {
    expect(resolveSizes({ good: '', ordinary: '  ', floor: 'Tiny' })).toEqual({
      fullText: 'Tiny',
      smallText: 'Tiny',
      smallestText: 'Tiny',
    });
  });

  it('treats whitespace-only fields as empty', () => {
    expect(resolveSizes({ good: '\n', ordinary: ' ', floor: 'x' }).fullText).toBe('x');
  });
});

describe('stepTime', () => {
  it('moves 15 minutes at a time', () => {
    expect(stepTime('07:00', 1)).toBe('07:15');
    expect(stepTime('07:00', -1)).toBe('06:45');
    expect(stepTime('09:45', 1)).toBe('10:00');
    expect(stepTime('10:00', -1)).toBe('09:45');
  });

  it('clamps at 05:00 and 23:00', () => {
    expect(stepTime('05:00', -1)).toBe('05:00');
    expect(stepTime('05:15', -1)).toBe('05:00');
    expect(stepTime('23:00', 1)).toBe('23:00');
    expect(stepTime('22:45', 1)).toBe('23:00');
  });

  it('pulls an out-of-range time back into range', () => {
    expect(stepTime('03:00', 1)).toBe('05:00');
    expect(stepTime('23:30', -1)).toBe('23:00');
  });
});

describe('stepWorkHours', () => {
  const hours = { start: '09:00', end: '18:00' };

  it('moves an edge by 30 minutes in either direction', () => {
    expect(stepWorkHours(hours, 'start', 1)).toEqual({ start: '09:30', end: '18:00' });
    expect(stepWorkHours(hours, 'start', -1)).toEqual({ start: '08:30', end: '18:00' });
    expect(stepWorkHours(hours, 'end', 1)).toEqual({ start: '09:00', end: '18:30' });
    expect(stepWorkHours(hours, 'end', -1)).toEqual({ start: '09:00', end: '17:30' });
  });

  it('keeps the span at least four hours and start before end', () => {
    // start may go up to end - 4h = 14:00, then wraps to 05:00
    expect(stepWorkHours({ start: '13:30', end: '18:00' }, 'start', 1)).toEqual({ start: '14:00', end: '18:00' });
    expect(stepWorkHours({ start: '14:00', end: '18:00' }, 'start', 1)).toEqual({ start: '05:00', end: '18:00' });
    // end may go down to start + 4h = 13:00, then wraps to 23:00
    expect(stepWorkHours({ start: '09:00', end: '13:30' }, 'end', -1)).toEqual({ start: '09:00', end: '13:00' });
    expect(stepWorkHours({ start: '09:00', end: '13:00' }, 'end', -1)).toEqual({ start: '09:00', end: '23:00' });
  });

  it('cycles within 05:00-23:00', () => {
    expect(stepWorkHours({ start: '05:00', end: '18:00' }, 'start', -1)).toEqual({ start: '14:00', end: '18:00' });
    expect(stepWorkHours({ start: '09:00', end: '23:00' }, 'end', 1)).toEqual({ start: '09:00', end: '13:00' });
  });

  it('never produces an invalid pair, from any starting point', () => {
    let current = { ...hours };
    const edges = ['start', 'end'] as const;
    for (let i = 0; i < 300; i++) {
      current = stepWorkHours(current, edges[i % 2], i % 3 === 0 ? -1 : 1);
      const s = Number(current.start.slice(0, 2)) * 60 + Number(current.start.slice(3));
      const e = Number(current.end.slice(0, 2)) * 60 + Number(current.end.slice(3));
      expect(s).toBeGreaterThanOrEqual(5 * 60);
      expect(e).toBeLessThanOrEqual(23 * 60);
      expect(e - s).toBeGreaterThanOrEqual(240);
    }
  });

  it('does not mutate its input', () => {
    const input = { start: '09:00', end: '18:00' };
    stepWorkHours(input, 'start', 1);
    expect(input).toEqual({ start: '09:00', end: '18:00' });
  });
});

describe('describeSlot', () => {
  it('before work, names the configured hours', () => {
    expect(describeSlot('health', '07:00', '09:00', '18:00')).toBe("Before work. I'll keep it out of 09:00–18:00.");
    expect(describeSlot('health', '07:00', '08:30', '17:00')).toBe("Before work. I'll keep it out of 08:30–17:00.");
  });

  it('inside work hours: plain for work, a gentle note for the rest', () => {
    expect(describeSlot('work', '09:15', '09:00', '18:00')).toBe('During work hours.');
    expect(describeSlot('love', '13:00', '09:00', '18:00')).toBe("During work hours — fine if it's a break.");
    expect(describeSlot('money', '12:00', '09:00', '18:00')).toBe("During work hours — fine if it's a break.");
  });

  it('after work', () => {
    expect(describeSlot('money', '19:30', '09:00', '18:00')).toBe('After work.');
    expect(describeSlot('work', '21:00', '09:00', '18:00')).toBe('After work.');
  });

  it('treats the start as inside and the end as after', () => {
    expect(describeSlot('work', '09:00', '09:00', '18:00')).toBe('During work hours.');
    expect(describeSlot('work', '17:45', '09:00', '18:00')).toBe('During work hours.');
    expect(describeSlot('work', '18:00', '09:00', '18:00')).toBe('After work.');
  });
});

describe('draft', () => {
  it('starts with the agreed defaults', () => {
    const draft = createInitialDraft();
    expect(draft.workStart).toBe('09:00');
    expect(draft.workEnd).toBe('18:00');
    expect(draft.remindersOn).toBe(true);
    expect(draft.areas.health.time).toBe('07:00');
    expect(draft.areas.work.time).toBe('09:15');
    expect(draft.areas.love.time).toBe('13:00');
    expect(draft.areas.money.time).toBe('19:30');
  });

  it('returns independent drafts', () => {
    const a = createInitialDraft();
    a.areas.health.intent = 'x';
    expect(createInitialDraft().areas.health.intent).toBe('');
  });

  it('draftToEfforts builds one input per area, resolved and trimmed, in order', () => {
    const draft = draftWith({
      health: { intent: ' Getting  strong ', good: '', ordinary: 'A walk', floor: '10 push-ups', time: '07:15' },
      work: { intent: 'Ship', floor: 'Top three' },
    });
    const efforts = draftToEfforts(draft, ['health', 'work']);
    expect(efforts).toEqual([
      {
        areaId: 'health',
        intent: 'Getting strong',
        fullText: 'A walk',
        smallText: 'A walk',
        smallestText: '10 push-ups',
        defaultTime: '07:15',
      },
      {
        areaId: 'work',
        intent: 'Ship',
        fullText: 'Top three',
        smallText: 'Top three',
        smallestText: 'Top three',
        defaultTime: '09:15',
      },
    ]);
  });
});
