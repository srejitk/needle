import {
  STEPS,
  canContinue,
  createInitialDraft,
  describeSlot,
  isEffortReady,
  nextStep,
  normalizeText,
  parseDraft,
  prevStep,
  resolveSizes,
  type OnboardingDraft,
} from '../onboarding';

describe('steps', () => {
  it('walks forward and back through all of them', () => {
    expect(STEPS).toEqual(['welcome', 'effort', 'reminders']);
    expect(nextStep('welcome')).toBe('effort');
    expect(nextStep('reminders')).toBeNull();
    expect(prevStep('reminders')).toBe('effort');
    expect(prevStep('welcome')).toBeNull();
  });
});

describe('canContinue', () => {
  it('needs an area, then its first line and lowest day, and nothing after that', () => {
    const draft = createInitialDraft();
    expect(canContinue(draft)).toBe(false);
    draft.areaId = 'health';
    expect(canContinue(draft)).toBe(true);
    draft.step = 'effort';
    expect(canContinue(draft)).toBe(false);
    draft.areas.work = { ...draft.areas.work, intent: 'x', floor: 'y' };
    expect(canContinue(draft)).toBe(false);
    draft.areas.health = { ...draft.areas.health, intent: 'Get stronger', floor: '10 push-ups' };
    expect(canContinue(draft)).toBe(true);
    draft.step = 'reminders';
    expect(canContinue(draft)).toBe(true);
  });

  it('does not count blank text', () => {
    const { health } = createInitialDraft().areas;
    expect(isEffortReady({ ...health, intent: '  ', floor: 'x' })).toBe(false);
    expect(isEffortReady({ ...health, intent: 'x', floor: ' \n ' })).toBe(false);
  });
});

describe('parseDraft', () => {
  it('reads back what was saved', () => {
    const draft: OnboardingDraft = { ...createInitialDraft(), step: 'effort', areaId: 'love', remindersOn: false };
    draft.areas.love = { ...draft.areas.love, intent: 'Stay close', time: '20:00' };
    expect(parseDraft(JSON.stringify(draft))).toEqual(draft);
  });

  it.each([null, '', 'not json', 'null', '[]', '{"step":"effort"}', '{"areaId":"nope","step":"effort"}'])(
    'starts over from %p',
    json => {
      expect(parseDraft(json)).toEqual(createInitialDraft());
    },
  );

  it('drops only the area it cannot read', () => {
    const saved = JSON.stringify({ step: 'effort', areaId: 'work', areas: { work: { intent: 3 } } });
    const draft = parseDraft(saved);
    expect(draft).toMatchObject({ step: 'effort', areaId: 'work' });
    expect(draft.areas.work).toEqual(createInitialDraft().areas.work);
  });
});

describe('normalizeText', () => {
  it('trims and collapses whitespace', () => {
    expect(normalizeText('  a \n\n b\t c ')).toBe('a b c');
  });
});

describe('resolveSizes', () => {
  it('keeps all three when filled, trimmed', () => {
    expect(resolveSizes({ good: ' Run 5k ', ordinary: 'Run 2k', floor: ' Walk ' })).toEqual({
      fullText: 'Run 5k',
      smallText: 'Run 2k',
      smallestText: 'Walk',
    });
  });

  it('falls back towards the lowest day', () => {
    expect(resolveSizes({ good: '', ordinary: ' ', floor: 'Walk' })).toEqual({
      fullText: 'Walk',
      smallText: 'Walk',
      smallestText: 'Walk',
    });
    expect(resolveSizes({ good: '', ordinary: 'Jog', floor: 'Walk' }).fullText).toBe('Jog');
  });
});

describe('describeSlot', () => {
  it('places a time against the work hours', () => {
    expect(describeSlot('health', '07:00', '09:00', '18:00')).toBe('Before work.');
    expect(describeSlot('work', '09:00', '09:00', '18:00')).toBe('During work hours.');
    expect(describeSlot('love', '13:00', '09:00', '18:00')).toContain("Fine if it's a break");
    expect(describeSlot('money', '18:00', '09:00', '18:00')).toBe('After work.');
  });

  it('follows a night shift past midnight', () => {
    expect(describeSlot('work', '23:30', '22:00', '06:00')).toBe('During work hours.');
    expect(describeSlot('work', '05:59', '22:00', '06:00')).toBe('During work hours.');
    expect(describeSlot('health', '19:00', '22:00', '06:00')).toBe('Before work.');
  });

  it('says nothing without set hours', () => {
    expect(describeSlot('health', '07:00', null, null)).toBeNull();
  });
});

it('no default time but work falls inside the default work hours', () => {
  const { areas } = createInitialDraft();
  for (const id of ['health', 'love', 'money'] as const) {
    expect(describeSlot(id, areas[id].time, '09:00', '18:00')).not.toContain('During');
  }
});
