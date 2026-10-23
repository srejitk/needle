import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { BackHandler, View } from 'react-native';
import { AppText } from '../../src/components/AppText';
import { AreaLabel } from '../../src/components/AreaLabel';
import { LineInput, type LineInputRef } from '../../src/components/LineInput';
import { Screen } from '../../src/components/Screen';
import { SoftButton } from '../../src/components/SoftButton';
import { TextAction } from '../../src/components/TextAction';
import type { Area, Effort } from '../../src/db/types';
import { canSaveDraft, draftFromEffort, planSave, type EffortDraft } from '../../src/logic/effortEdit';
import { stepTime } from '../../src/logic/onboarding';
import { StepFrame } from '../../src/onboarding/StepFrame';
import { FLOOR_EXAMPLES } from '../../src/onboarding/steps';
import { TimeControl } from '../../src/onboarding/TimeControl';
import { useKeyboardHeight } from '../../src/onboarding/useKeyboardHeight';
import { useAreaStore } from '../../src/store/useAreaStore';
import { useCheckinStore } from '../../src/store/useCheckinStore';
import { useEffortStore } from '../../src/store/useEffortStore';
import { useThreadStore } from '../../src/store/useThreadStore';
import { spacing } from '../../src/theme/tokens';

interface FormProps {
  area: Area;
  /** The area's active effort; null when it has none yet. */
  effort: Effort | null;
  onDone: () => void;
}

function EffortForm({ area, effort, onDone }: FormProps): ReactElement {
  const keyboardHeight = useKeyboardHeight();
  const saveEdit = useEffortStore(s => s.saveEdit);
  const [draft, setDraft] = useState<EffortDraft>(() => draftFromEffort(area.id, effort));
  const [saving, setSaving] = useState(false);
  const goodRef = useRef<LineInputRef>(null);
  const ordinaryRef = useRef<LineInputRef>(null);
  const floorRef = useRef<LineInputRef>(null);

  const patch = (fields: Partial<EffortDraft>): void => setDraft(d => ({ ...d, ...fields }));
  const valid = canSaveDraft(area.id, draft);

  // Android back is "Leave it as it was", except while a save is landing.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => saving);
    return () => sub.remove();
  }, [saving]);

  const keep = useCallback(async () => {
    if (saving) return;
    const plan = planSave(area.id, effort, draft);
    if (plan.kind === 'invalid') return;
    if (plan.kind === 'unchanged') {
      onDone();
      return;
    }
    setSaving(true);
    try {
      await saveEdit(plan);
      // Today's check-in may now point at a new effort, and the thread reads its words through it.
      await Promise.all([
        useCheckinStore.getState().loadToday(),
        useThreadStore.getState().loaded ? useThreadStore.getState().refresh() : Promise.resolve(),
      ]);
      Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm).catch(() => {});
      onDone();
    } catch (e) {
      console.warn('Could not save the change', e);
      setSaving(false);
    }
  }, [saving, area.id, effort, draft, saveEdit, onDone]);

  return (
    <Screen>
      <View style={{ flex: 1 }}>
        <StepFrame eyebrow={<AreaLabel area={area.id} name={area.name} />} title="What do you want to keep moving?">
          <View style={{ gap: spacing.xxl }}>
            <LineInput
              size="headline"
              value={draft.intent}
              onChangeText={intent => patch({ intent })}
              placeholder="One thing"
              accent={area.color}
              returnKeyType="next"
              onSubmitEditing={() => goodRef.current?.focus()}
            />
            <View style={{ gap: spacing.xxl }}>
              <LineInput
                label="On a good day"
                value={draft.good}
                onChangeText={good => patch({ good })}
                accent={area.color}
                inputRef={goodRef}
                returnKeyType="next"
                onSubmitEditing={() => ordinaryRef.current?.focus()}
              />
              <LineInput
                label="On an ordinary day"
                value={draft.ordinary}
                onChangeText={ordinary => patch({ ordinary })}
                accent={area.color}
                inputRef={ordinaryRef}
                returnKeyType="next"
                onSubmitEditing={() => floorRef.current?.focus()}
              />
              <View style={{ gap: spacing.xs }}>
                <LineInput
                  size="floor"
                  label="On your lowest day"
                  emphasis
                  value={draft.floor}
                  onChangeText={floor => patch({ floor })}
                  placeholder={FLOOR_EXAMPLES[area.id]}
                  accent={area.color}
                  accentAlways
                  inputRef={floorRef}
                  returnKeyType="done"
                  dismissOnSubmit
                />
                <AppText variant="smallItalic" style={{ paddingTop: spacing.xs }}>
                  This one always counts.
                </AppText>
              </View>
            </View>
            <TimeControl
              value={draft.time}
              name={`${area.name} time`}
              caption="Around"
              onEarlier={() => setDraft(d => ({ ...d, time: stepTime(d.time, -1) }))}
              onLater={() => setDraft(d => ({ ...d, time: stepTime(d.time, 1) }))}
            />
            <View style={{ alignItems: 'center', gap: spacing.md, paddingTop: spacing.md }}>
              <SoftButton label="Keep it" onPress={keep} disabled={!valid || saving} />
              <TextAction label="Leave it as it was" onPress={onDone} disabled={saving} tone="quiet" />
            </View>
          </View>
        </StepFrame>
      </View>
      <View style={{ height: keyboardHeight }} />
    </Screen>
  );
}

export default function EffortEditScreen(): ReactElement | null {
  const router = useRouter();
  const params = useLocalSearchParams<{ areaId: string }>();
  const areas = useAreaStore(s => s.areas);
  const efforts = useEffortStore(s => s.efforts);
  const effortsLoaded = useEffortStore(s => s.loaded);
  const area = areas.find(a => a.id === params.areaId);

  const leaving = useRef(false);
  const close = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);

  // Not a real area: nothing to edit.
  const unknown = areas.length > 0 && !area;
  useEffect(() => {
    if (unknown) close();
  }, [unknown, close]);

  // Wait for the stores so the fields are prefilled the first time they appear.
  if (!area || !effortsLoaded) return <Screen>{null}</Screen>;

  const effort = efforts.find(e => e.areaId === area.id) ?? null;
  return <EffortForm key={area.id} area={area} effort={effort} onDone={close} />;
}
