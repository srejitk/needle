import type { Effort } from '../../db/types';
import { canSaveDraft, draftFromEffort, planSave, type EffortDraft } from '../effortEdit';
import { resolveSizes } from '../onboarding';

const effort: Effort = {
  id: 'e1',
  areaId: 'health',
  fullText: 'Run 5k',
  smallText: 'Run 2k',
  smallestText: '10 push-ups',
  defaultTime: '07:00',
  intent: 'Getting strong again',
  createdAt: '2026-10-01T00:00:00.000Z',
  archivedAt: null,
};

function draftWith(patch: Partial<EffortDraft>): EffortDraft {
  return { ...draftFromEffort('health', effort), ...patch };
}

describe('draftFromEffort', () => {
  it('prefills from the active effort', () => {
    expect(draftFromEffort('health', effort)).toEqual({
      intent: 'Getting strong again',
      good: 'Run 5k',
      ordinary: 'Run 2k',
      floor: '10 push-ups',
      time: '07:00',
    });
  });

  it('starts empty, at the area\'s usual time, when there is no effort', () => {
    expect(draftFromEffort('money', null)).toEqual({
      intent: '',
      good: '',
      ordinary: '',
      floor: '',
      time: '19:30',
    });
  });
});

describe('canSaveDraft (onboarding rules)', () => {
  it('needs an intent and a lowest day', () => {
    expect(canSaveDraft('health', draftWith({}))).toBe(true);
    expect(canSaveDraft('health', draftWith({ intent: '   ' }))).toBe(false);
    expect(canSaveDraft('health', draftWith({ floor: ' \n ' }))).toBe(false);
  });

  it('does not need the good or ordinary day', () => {
    expect(canSaveDraft('health', draftWith({ good: '', ordinary: '' }))).toBe(true);
  });
});

describe('planSave', () => {
  it('is invalid when a required field is empty', () => {
    expect(planSave('health', effort, draftWith({ floor: '' }))).toEqual({ kind: 'invalid' });
    expect(planSave('health', null, draftWith({ intent: '' }))).toEqual({ kind: 'invalid' });
  });

  it('does nothing when nothing changed', () => {
    expect(planSave('health', effort, draftWith({}))).toEqual({ kind: 'unchanged' });
  });

  it('ignores whitespace-only differences', () => {
    expect(planSave('health', effort, draftWith({ intent: '  Getting   strong again ' }))).toEqual({
      kind: 'unchanged',
    });
  });

  it('updates in place when only the intent changed', () => {
    expect(planSave('health', effort, draftWith({ intent: 'Staying well' }))).toEqual({
      kind: 'update',
      effortId: 'e1',
      fields: { intent: 'Staying well' },
    });
  });

  it('updates in place when only the time changed', () => {
    expect(planSave('health', effort, draftWith({ time: '07:15' }))).toEqual({
      kind: 'update',
      effortId: 'e1',
      fields: { defaultTime: '07:15' },
    });
  });

  it('updates both in place when intent and time changed', () => {
    const plan = planSave('health', effort, draftWith({ intent: 'x', time: '08:00' }));
    expect(plan).toEqual({ kind: 'update', effortId: 'e1', fields: { intent: 'x', defaultTime: '08:00' } });
  });

  it.each([
    ['good', { good: 'Run 6k' }],
    ['ordinary', { ordinary: 'Run 3k' }],
    ['floor', { floor: '5 push-ups' }],
  ] as const)('replaces the effort when the %s text changed', (_name, patch) => {
    const draft = draftWith(patch);
    const plan = planSave('health', effort, draft);
    expect(plan).toEqual({
      kind: 'replace',
      input: {
        areaId: 'health',
        ...resolveSizes(draft),
        defaultTime: '07:00',
        intent: 'Getting strong again',
      },
    });
  });

  it('replaces (rather than updates) even when the time changed too', () => {
    const plan = planSave('health', effort, draftWith({ floor: '5 push-ups', time: '08:00' }));
    expect(plan.kind).toBe('replace');
    if (plan.kind === 'replace') expect(plan.input.defaultTime).toBe('08:00');
  });

  it('reuses the onboarding fallbacks: ordinary falls back to lowest, good to ordinary', () => {
    const plan = planSave('health', effort, draftWith({ good: '', ordinary: '', floor: '5 push-ups' }));
    expect(plan).toMatchObject({
      kind: 'replace',
      input: { fullText: '5 push-ups', smallText: '5 push-ups', smallestText: '5 push-ups' },
    });
    const plan2 = planSave('health', effort, draftWith({ good: '', ordinary: 'Run 3k' }));
    expect(plan2).toMatchObject({ kind: 'replace', input: { fullText: 'Run 3k', smallText: 'Run 3k' } });
  });

  it('creates when the area has no effort', () => {
    const plan = planSave('love', null, {
      intent: ' Time with Anu ',
      good: '',
      ordinary: '',
      floor: 'Send a heart',
      time: '13:00',
    });
    expect(plan).toEqual({
      kind: 'replace',
      input: {
        areaId: 'love',
        fullText: 'Send a heart',
        smallText: 'Send a heart',
        smallestText: 'Send a heart',
        defaultTime: '13:00',
        intent: 'Time with Anu',
      },
    });
  });
});
