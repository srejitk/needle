import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState, type ReactElement } from 'react';
import { BackHandler, Keyboard, View } from 'react-native';
import Animated, { FadeIn, FadeOut, Keyframe, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AreaHairline, type HairlineState } from '../src/components/AreaHairline';
import { Screen } from '../src/components/Screen';
import { SoftButton } from '../src/components/SoftButton';
import type { Area, AreaId } from '../src/db/types';
import { canContinue, stepIndex, type OnboardingDraft, type Step } from '../src/logic/onboarding';
import {
  IntentStep,
  ReadyStep,
  RemindersStep,
  SizesStep,
  WelcomeStep,
  WhenStep,
  WorkHoursStep,
} from '../src/onboarding/steps';
import { useKeyboardHeight } from '../src/onboarding/useKeyboardHeight';
import { useOnboardingStore } from '../src/store/useOnboardingStore';
import { colors } from '../src/theme/tokens';

const STEP_MS = 400;
const drift = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: 8 }] },
  100: { opacity: 1, transform: [{ translateY: 0 }] },
}).duration(STEP_MS);

function stepKey(step: Step): string {
  return 'areaId' in step ? `${step.kind}:${step.areaId}` : step.kind;
}

function buttonLabel(step: Step): string {
  if (step.kind === 'welcome') return 'Begin';
  if (step.kind === 'ready') return 'Start today';
  return 'Next';
}

function areaState(index: number, current: number): HairlineState {
  if (index < current) return 'done';
  return index === current ? 'active' : 'faint';
}

function hairlineStates(step: Step, order: AreaId[]): Record<AreaId, HairlineState> {
  const current = 'areaId' in step ? order.indexOf(step.areaId) : -1;
  const states = {} as Record<AreaId, HairlineState>;
  order.forEach((id, i) => {
    if (step.kind === 'welcome') states[id] = 'idle';
    else if (step.kind === 'reminders') states[id] = 'done';
    else if (current < 0) states[id] = 'faint';
    else states[id] = areaState(i, current);
  });
  return states;
}

interface StepContentProps {
  step: Step;
  areas: Area[];
  draft: OnboardingDraft;
  onSubmit: () => void;
}

function StepContent({ step, areas, draft, onSubmit }: StepContentProps): ReactElement | null {
  const area = 'areaId' in step ? areas.find(a => a.id === step.areaId) : undefined;
  switch (step.kind) {
    case 'welcome':
      return <WelcomeStep />;
    case 'workHours':
      return <WorkHoursStep />;
    case 'intent':
      return area ? <IntentStep area={area} onSubmit={onSubmit} /> : null;
    case 'sizes':
      return area ? <SizesStep area={area} draft={draft} onSubmit={onSubmit} /> : null;
    case 'when':
      return area ? <WhenStep area={area} draft={draft} /> : null;
    case 'reminders':
      return <RemindersStep />;
    case 'ready':
      return <ReadyStep areas={areas} draft={draft} />;
  }
}

export default function OnboardingScreen(): ReactElement | null {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const areas = useOnboardingStore(s => s.areas);
  const step = useOnboardingStore(s => s.step);
  const steps = useOnboardingStore(s => s.steps);
  const draft = useOnboardingStore(s => s.draft);
  const start = useOnboardingStore(s => s.start);
  const goNext = useOnboardingStore(s => s.goNext);
  const goBack = useOnboardingStore(s => s.goBack);
  const finish = useOnboardingStore(s => s.finish);
  const [saving, setSaving] = useState(false);
  const keyboardHeight = useKeyboardHeight();

  useEffect(() => {
    start();
  }, [start]);

  // Back = previous step; on the first step the system handles it.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => goBack());
    return () => sub.remove();
  }, [goBack]);

  // Steps without a text field should not leave the keyboard hanging open.
  useEffect(() => {
    if (step.kind !== 'intent' && step.kind !== 'sizes') Keyboard.dismiss();
  }, [step]);

  const enabled = canContinue(step, draft) && !saving;

  const advance = useCallback(async () => {
    const { step: current, draft: d, steps: all } = useOnboardingStore.getState();
    if (!canContinue(current, d)) return;
    if (current.kind !== 'ready') {
      goNext();
      return;
    }
    if (stepIndex(all, current) < 0) return;
    setSaving(true);
    try {
      await finish();
      Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm).catch(() => {});
      router.replace('/');
    } catch (e) {
      console.warn('Could not finish onboarding', e);
      setSaving(false);
    }
  }, [finish, goNext, router]);

  if (areas.length === 0) return <Screen>{null}</Screen>;

  const order = areas.map(a => a.id);
  const showHairline = step.kind !== 'workHours' && step.kind !== 'ready';

  return (
    <Screen>
      <View style={{ flex: 1 }}>
        <Animated.View
          key={stepKey(step)}
          entering={reduceMotion ? FadeIn.duration(STEP_MS) : drift}
          exiting={FadeOut.duration(200)}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
        >
          <StepContent step={step} areas={areas} draft={draft} onSubmit={advance} />
        </Animated.View>
      </View>
      <AreaHairline
        areas={areas.map(a => ({ id: a.id, name: a.name }))}
        states={hairlineStates(step, order)}
        hidden={!showHairline}
      />
      <View
        style={{
          alignItems: 'center',
          paddingTop: 37,
          paddingBottom: keyboardHeight > 0 ? 12 : insets.bottom + 40,
          backgroundColor: colors.linen,
        }}
      >
        <SoftButton label={buttonLabel(step)} onPress={advance} disabled={!enabled} />
      </View>
      <View style={{ height: keyboardHeight }} />
    </Screen>
  );
}
