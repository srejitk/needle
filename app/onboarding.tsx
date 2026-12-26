import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState, type ReactElement } from 'react';
import { BackHandler, Keyboard, View } from 'react-native';
import Animated, { FadeIn, FadeOut, Keyframe, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../src/components/AppText';
import { Screen } from '../src/components/Screen';
import { SoftButton } from '../src/components/SoftButton';
import { TopBar } from '../src/components/TopBar';
import { TroubleLine } from '../src/components/TroubleLine';
import { useKeyboardHeight } from '../src/hooks/useKeyboardHeight';
import { canContinue, type StepKind } from '../src/logic/onboarding';
import { EffortStep, RemindersStep, WelcomeStep } from '../src/onboarding/steps';
import { useAreaStore } from '../src/store/useAreaStore';
import { useOnboardingStore } from '../src/store/useOnboardingStore';
import { screenPadding, spacing } from '../src/theme/tokens';
import { useColors } from '../src/theme/useTheme';

const STEP_MS = 400;
const drift = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: 8 }] },
  100: { opacity: 1, transform: [{ translateY: 0 }] },
}).duration(STEP_MS);

const BUTTON_LABELS: Record<StepKind, string> = { welcome: 'Begin', effort: 'Next', reminders: 'Start today' };

export default function OnboardingScreen(): ReactElement {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const colors = useColors();
  const areas = useAreaStore(s => s.areas);
  const draft = useOnboardingStore(s => s.draft);
  const start = useOnboardingStore(s => s.start);
  const goNext = useOnboardingStore(s => s.goNext);
  const goBack = useOnboardingStore(s => s.goBack);
  const chooseArea = useOnboardingStore(s => s.chooseArea);
  const setArea = useOnboardingStore(s => s.setArea);
  const setRemindersOn = useOnboardingStore(s => s.setRemindersOn);
  const finish = useOnboardingStore(s => s.finish);
  const [saving, setSaving] = useState(false);
  const [trouble, setTrouble] = useState<string | null>(null);
  const keyboardHeight = useKeyboardHeight();
  const { step } = draft;
  const area = areas.find(a => a.id === draft.areaId);

  useEffect(() => {
    start();
  }, [start]);

  // Back = previous step; on the first step the system handles it.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => saving || goBack());
    return () => sub.remove();
  }, [goBack, saving]);

  // Steps without a text field should not leave the keyboard hanging open.
  useEffect(() => {
    if (step !== 'effort') Keyboard.dismiss();
  }, [step]);

  const ready = canContinue(draft);

  const advance = useCallback(async () => {
    if (!ready || saving) return;
    if (step !== 'reminders') {
      goNext();
      return;
    }
    setSaving(true);
    setTrouble(null);
    try {
      await finish();
      Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm).catch(() => {});
      router.replace('/');
    } catch (e) {
      console.warn('Could not finish onboarding', e);
      setTrouble("That didn't save. Try again.");
      setSaving(false);
    }
  }, [ready, saving, step, finish, goNext, router]);

  return (
    <Screen>
      {step === 'welcome' ? (
        <View style={{ height: spacing.xl }} />
      ) : (
        <TopBar label="Back" onPress={goBack} disabled={saving} />
      )}
      <View style={{ flex: 1 }}>
        <Animated.View
          key={step}
          entering={reduceMotion ? FadeIn.duration(STEP_MS) : drift}
          exiting={FadeOut.duration(200)}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
        >
          {step === 'welcome' ? <WelcomeStep areas={areas} chosen={draft.areaId} onChoose={chooseArea} /> : null}
          {step === 'effort' && area ? (
            <EffortStep area={area} draft={draft.areas[area.id]} onChange={next => setArea(area.id, next)} />
          ) : null}
          {step === 'reminders' ? <RemindersStep on={draft.remindersOn} onChange={setRemindersOn} /> : null}
        </Animated.View>
      </View>
      <View
        style={{
          alignItems: 'center',
          gap: spacing.md,
          paddingTop: spacing.lg,
          paddingHorizontal: screenPadding,
          paddingBottom: keyboardHeight > 0 ? 12 : insets.bottom + 32,
          backgroundColor: colors.linen,
        }}
      >
        <TroubleLine>{trouble}</TroubleLine>
        {step === 'effort' && !ready ? (
          <AppText variant="label" style={{ textAlign: 'center' }}>
            The first line and your lowest day are all it needs.
          </AppText>
        ) : null}
        <SoftButton label={BUTTON_LABELS[step]} onPress={advance} disabled={!ready || saving} />
      </View>
      <View style={{ height: keyboardHeight }} />
    </Screen>
  );
}
