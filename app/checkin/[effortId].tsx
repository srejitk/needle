import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../../src/components/AppText';
import { AreaGlyph } from '../../src/components/AreaGlyph';
import { AreaLabel } from '../../src/components/AreaLabel';
import { LineInput } from '../../src/components/LineInput';
import { Screen } from '../../src/components/Screen';
import { SoftButton } from '../../src/components/SoftButton';
import type { Effort, Size } from '../../src/db/types';
import { useClock } from '../../src/hooks/useClock';
import { nowState, sentenceFor, sortEffortsByArea } from '../../src/logic/now';
import { useKeyboardHeight } from '../../src/onboarding/useKeyboardHeight';
import { useAreaStore } from '../../src/store/useAreaStore';
import { useCheckinStore } from '../../src/store/useCheckinStore';
import { useEffortStore } from '../../src/store/useEffortStore';
import { useSettingsStore } from '../../src/store/useSettingsStore';
import { colors, fontFamilies, screenPadding, typeScale } from '../../src/theme/tokens';

const ACK_FADE_MS = 400;
const ACK_HOLD_MS = 1800;
const NOTE_MAX = 140;
const DEFAULT_SIZE: Size = 'small';

const SIZE_LABELS: Record<Size, string> = { full: 'Full', small: 'Small', smallest: 'Smallest' };
const SIZE_ORDER: Size[] = ['full', 'small', 'smallest'];

function sizeText(effort: Effort, size: Size): string {
  if (size === 'full') return effort.fullText;
  return size === 'small' ? effort.smallText : effort.smallestText;
}

function parseSize(value: string | string[] | undefined): Size | null {
  const v = Array.isArray(value) ? value[0] : value;
  return v === 'full' || v === 'small' || v === 'smallest' ? v : null;
}

interface SizeRowProps {
  label: string;
  text: string;
  selected: boolean;
  color: string;
  onPress: () => void;
}

function SizeRow({ label, text, selected, color, onPress }: SizeRowProps): ReactElement {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={{ flexDirection: 'row' }}
    >
      <View style={{ width: 68, flexShrink: 0, paddingTop: 5 }}>
        <AppText variant="label" style={{ fontSize: 12, color: selected ? colors.stone : colors.fog }}>
          {label}
        </AppText>
      </View>
      <AppText
        style={{
          flex: 1,
          fontFamily: fontFamilies.display,
          fontSize: 19,
          lineHeight: 28,
          color: selected ? colors.stone : colors.inkMuted,
        }}
      >
        {text}
      </AppText>
      {selected ? (
        <View
          style={{ position: 'absolute', left: -16, top: 12, width: 6, height: 6, borderRadius: 3, backgroundColor: color }}
        />
      ) : null}
    </Pressable>
  );
}

export default function CheckinScreen(): ReactElement | null {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ effortId: string; size?: string }>();
  const keyboardHeight = useKeyboardHeight();
  const clock = useClock();

  const efforts = useEffortStore(s => s.efforts);
  const areas = useAreaStore(s => s.areas);
  const todayCheckins = useCheckinStore(s => s.todayCheckins);
  const yesterdayMoved = useCheckinStore(s => s.yesterdayMoved);
  const hasHistory = useCheckinStore(s => s.hasHistory);
  const checkIn = useCheckinStore(s => s.checkIn);
  const undo = useCheckinStore(s => s.undo);
  const letBeDate = useSettingsStore(s => s.settings.letBeDate);

  const effort = efforts.find(e => e.id === params.effortId);
  const area = areas.find(a => a.id === effort?.areaId);
  const existing = todayCheckins.find(c => c.effortId === params.effortId);

  const [size, setSize] = useState<Size>(existing?.size ?? parseSize(params.size) ?? DEFAULT_SIZE);
  const [note, setNote] = useState(existing?.note ?? '');
  const [saved, setSaved] = useState<{ note: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  // The sentence shown on Now, frozen so it doesn't change once this check-in lands.
  const [sentence] = useState<string | null>(() => {
    if (!effort) return null;
    const state = nowState({
      efforts: sortEffortsByArea(efforts, areas.map(a => a.id)),
      todaysCheckins: todayCheckins,
      nowMinutes: clock.nowMinutes,
      hasAnyCheckinBeforeToday: hasHistory,
      yesterdayMoved,
      letBeDate,
      today: clock.today,
    });
    return sentenceFor(state, effort);
  });
  const leaving = useRef(false);

  const close = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);

  useEffect(() => {
    if (!effort) close();
  }, [effort, close]);

  useEffect(() => {
    if (!saved) return;
    const id = setTimeout(close, ACK_HOLD_MS);
    return () => clearTimeout(id);
  }, [saved, close]);

  const keep = useCallback(async () => {
    if (!effort || busy) return;
    setBusy(true);
    try {
      const trimmed = note.trim();
      await checkIn(effort.id, size, trimmed || null);
      Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm).catch(() => {});
      setSaved({ note: trimmed || null });
    } catch (e) {
      console.warn('Could not save check-in', e);
      setBusy(false);
    }
  }, [effort, busy, note, size, checkIn]);

  const remove = useCallback(async () => {
    if (!existing || busy) return;
    setBusy(true);
    try {
      await undo(existing.id);
      close();
    } catch (e) {
      console.warn('Could not undo check-in', e);
      setBusy(false);
    }
  }, [existing, busy, undo, close]);

  if (!effort || !area || sentence === null) return <Screen>{null}</Screen>;

  return (
    <Screen>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: screenPadding }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ paddingTop: 48, gap: 16 }}>
          <AreaLabel area={area.id} name={area.name} />
          <AppText style={{ ...typeScale.sentence, letterSpacing: -0.26 }}>{sentence}</AppText>
        </View>

        {saved ? null : (
          <Animated.View exiting={FadeOut.duration(200)}>
            <View style={{ paddingTop: 40, gap: 26 }}>
              {SIZE_ORDER.map(s => (
                <SizeRow
                  key={s}
                  label={SIZE_LABELS[s]}
                  text={sizeText(effort, s)}
                  selected={size === s}
                  color={area.color}
                  onPress={() => setSize(s)}
                />
              ))}
            </View>
            <View style={{ paddingTop: 44, gap: 10 }}>
              <LineInput
                size="note"
                value={note}
                onChangeText={setNote}
                placeholder="One line, if you like"
                accent={area.color}
                maxLength={NOTE_MAX}
                returnKeyType="done"
                dismissOnSubmit
              />
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                {existing ? (
                  <Pressable onPress={remove} accessibilityRole="button" hitSlop={12} disabled={busy}>
                    <AppText variant="label" style={{ fontSize: 13 }}>
                      Undo
                    </AppText>
                  </Pressable>
                ) : (
                  <View />
                )}
                <SoftButton label="Keep it" onPress={keep} disabled={busy} />
              </View>
            </View>
          </Animated.View>
        )}

        {saved ? (
          <Animated.View
            entering={FadeIn.duration(ACK_FADE_MS)}
            style={{ marginTop: 'auto', paddingBottom: insets.bottom + 52, gap: 14 }}
          >
            <View style={{ height: 1, backgroundColor: colors.hairline, marginBottom: 14 }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <AreaGlyph area={area.id} size={14} />
              <AppText style={{ ...typeScale.body, fontSize: 20, lineHeight: 28 }}>{area.name} moved today.</AppText>
            </View>
            {saved.note ? (
              <AppText
                style={{
                  ...typeScale.note,
                  fontSize: 16,
                  lineHeight: 24,
                  color: colors.inkMuted,
                  paddingLeft: 24,
                }}
              >
                {saved.note}
              </AppText>
            ) : null}
          </Animated.View>
        ) : null}
      </ScrollView>
      {saved ? (
        <Pressable
          onPress={close}
          accessibilityLabel="Close"
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
        />
      ) : null}
      <View style={{ height: keyboardHeight > 0 ? keyboardHeight : insets.bottom }} />
    </Screen>
  );
}
