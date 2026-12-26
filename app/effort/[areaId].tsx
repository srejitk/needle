import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { BackHandler, View } from 'react-native';
import { AppText } from '../../src/components/AppText';
import { AreaLabel } from '../../src/components/AreaLabel';
import { EffortFields } from '../../src/components/EffortFields';
import { Screen } from '../../src/components/Screen';
import { SoftButton } from '../../src/components/SoftButton';
import { TextAction } from '../../src/components/TextAction';
import { TopBar } from '../../src/components/TopBar';
import { TroubleLine } from '../../src/components/TroubleLine';
import type { Area, Effort } from '../../src/db/types';
import { useKeyboardHeight } from '../../src/hooks/useKeyboardHeight';
import { draftFromEffort, planSave, type EffortDraft } from '../../src/logic/effortEdit';
import { isEffortReady } from '../../src/logic/onboarding';
import { StepFrame } from '../../src/onboarding/StepFrame';
import { useAreaStore } from '../../src/store/useAreaStore';
import { useCheckinStore } from '../../src/store/useCheckinStore';
import { useDraftStore } from '../../src/store/useDraftStore';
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
  const keepDraft = useDraftStore(s => s.setEffort);
  const [unfinished] = useState(() => useDraftStore.getState().efforts[area.id] ?? null);
  const [draft, setDraft] = useState<EffortDraft>(() => unfinished ?? draftFromEffort(area.id, effort));
  const [saving, setSaving] = useState(false);
  const [trouble, setTrouble] = useState<string | null>(null);
  const ready = isEffortReady(draft);

  // Closing or going back keeps what was typed for next time; only the last line lets go of it.
  const change = (next: EffortDraft): void => {
    setDraft(next);
    keepDraft(area.id, next);
  };
  const letGo = (): void => {
    keepDraft(area.id, null);
    onDone();
  };

  // Android back closes the screen, except while a save is landing.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => saving);
    return () => sub.remove();
  }, [saving]);

  const keep = useCallback(async () => {
    if (saving) return;
    const plan = planSave(area.id, effort, draft);
    if (plan.kind === 'invalid') return;
    if (plan.kind === 'unchanged') {
      keepDraft(area.id, null);
      onDone();
      return;
    }
    setSaving(true);
    setTrouble(null);
    try {
      await saveEdit(plan);
      // Today's check-in may now point at a new effort, and the thread reads its words through it.
      await Promise.all([
        useCheckinStore.getState().loadToday(),
        useThreadStore.getState().loaded ? useThreadStore.getState().refresh() : Promise.resolve(),
      ]);
      Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm).catch(() => {});
      keepDraft(area.id, null);
      onDone();
    } catch (e) {
      console.warn('Could not save the change', e);
      setTrouble("That didn't save. Try again.");
      setSaving(false);
    }
  }, [saving, area.id, effort, draft, saveEdit, keepDraft, onDone]);

  return (
    <Screen>
      <TopBar label="Close" onPress={onDone} disabled={saving} />
      <View style={{ flex: 1 }}>
        <StepFrame eyebrow={<AreaLabel area={area.id} name={area.name} />} title="What do you want to keep moving?">
          <View style={{ gap: spacing.xxl }}>
            {unfinished ? <AppText variant="smallItalic">Picked up where you left off.</AppText> : null}
            <EffortFields area={area} draft={draft} onChange={change} />
            <View style={{ alignItems: 'center', gap: spacing.md, paddingTop: spacing.md }}>
              <TroubleLine>{trouble}</TroubleLine>
              {ready ? null : (
                <AppText variant="label" style={{ textAlign: 'center' }}>
                  The first line and your lowest day are all it needs.
                </AppText>
              )}
              <SoftButton label="Keep it" onPress={keep} disabled={!ready || saving} />
              <View style={{ alignItems: 'center' }}>
                <TextAction
                  label={effort ? 'Leave it as it was' : 'Not now'}
                  onPress={letGo}
                  disabled={saving}
                  tone="quiet"
                />
              </View>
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
  const area = areas.find(a => a.id === params.areaId);

  const leaving = useRef(false);
  const close = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);

  // Not a real area: nothing to edit.
  useEffect(() => {
    if (!area) close();
  }, [area, close]);

  if (!area) return <Screen>{null}</Screen>;
  const effort = efforts.find(e => e.areaId === area.id) ?? null;
  return <EffortForm key={area.id} area={area} effort={effort} onDone={close} />;
}
