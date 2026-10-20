import { Redirect, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, type ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import { Directions, GestureDetector, useFlingGesture } from 'react-native-gesture-handler';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../src/components/AppText';
import { AreaHairline, type HairlineState } from '../src/components/AreaHairline';
import { AreaLabel } from '../src/components/AreaLabel';
import type { Area, AreaId, Effort, Size } from '../src/db/types';
import { useClock } from '../src/hooks/useClock';
import { formatDayLabel, parseLogDate } from '../src/logic/dates';
import { areaMarks, nowState, sortEffortsByArea, type NowState } from '../src/logic/now';
import { useAreaStore } from '../src/store/useAreaStore';
import { useCheckinStore } from '../src/store/useCheckinStore';
import { useEffortStore } from '../src/store/useEffortStore';
import { useSettingsStore } from '../src/store/useSettingsStore';
import { colors, fontFamilies, screenPadding, typeScale } from '../src/theme/tokens';

const FADE_MS = 400;

const displayStyle = { ...typeScale.display, lineHeight: 46, letterSpacing: -0.34 };
const smallLabel = { fontSize: 14, lineHeight: 18 };

interface TextActionProps {
  label: string;
  onPress: () => void;
}

/** Stone text on a thin underline, the quiet alternative to a button. */
function TextAction({ label, onPress }: TextActionProps): ReactElement {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={12}>
      <View style={{ borderBottomWidth: 1, borderBottomColor: '#CFCAC2', paddingBottom: 3 }}>
        <AppText variant="label" style={{ fontFamily: fontFamilies.ui, fontSize: 15, lineHeight: 20, color: colors.stone }}>
          {label}
        </AppText>
      </View>
    </Pressable>
  );
}

interface BodyProps {
  state: NowState;
  area: Area | undefined;
  onOpen: (effort: Effort, size?: Size) => void;
  onLetBe: () => void;
}

function Body({ state, area, onOpen, onLetBe }: BodyProps): ReactElement {
  switch (state.kind) {
    case 'noEfforts':
      return <AppText variant="body">No efforts yet.</AppText>;
    case 'allMoved':
      return (
        <>
          <AppText style={displayStyle}>{state.headline}</AppText>
          <AppText style={{ ...typeScale.body, fontSize: 20, lineHeight: 28, color: colors.fog, paddingTop: 20 }}>
            {state.subline}
          </AppText>
        </>
      );
    case 'letBe':
      return <AppText style={{ ...typeScale.display, fontSize: 28, lineHeight: 38, color: colors.fog }}>{state.headline}</AppText>;
    case 'late':
      return (
        <>
          <AppText style={displayStyle}>Still time for the smallest one.</AppText>
          <Pressable
            onPress={() => onOpen(state.effort, 'smallest')}
            accessibilityRole="button"
            style={{ paddingTop: 36 }}
          >
            {area ? <AreaLabel key={area.id} area={area.id} name={area.name} /> : null}
            <AppText style={{ ...typeScale.display, fontSize: 22, lineHeight: 30, paddingTop: 12 }}>
              {state.sentence}
            </AppText>
          </Pressable>
          <AppText variant="label" style={{ ...smallLabel, lineHeight: 21, paddingTop: 36, maxWidth: 340 }}>
            Or let today be quiet. Tomorrow starts fresh.
          </AppText>
          <View style={{ flexDirection: 'row', gap: 32, paddingTop: 36 }}>
            <TextAction label="Done it" onPress={() => onOpen(state.effort, 'smallest')} />
            <TextAction label="Let it be" onPress={onLetBe} />
          </View>
        </>
      );
    case 'now':
      return (
        <Pressable
          onPress={() => onOpen(state.effort)}
          accessibilityRole="button"
          accessibilityHint="Opens the check-in"
        >
          {area ? <AreaLabel key={area.id} area={area.id} name={area.name} /> : null}
          <AppText style={{ ...displayStyle, paddingTop: 24 }}>{state.sentence}</AppText>
          <AppText variant="label" style={{ ...smallLabel, paddingTop: 28 }}>
            {state.hint}
          </AppText>
        </Pressable>
      );
  }
}

function bodyKey(state: NowState): string {
  return 'effort' in state ? `${state.kind}:${state.effort.id}:${'framing' in state ? state.framing : ''}` : state.kind;
}

export default function NowScreen(): ReactElement {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const clock = useClock();
  const onboarded = useSettingsStore(s => s.settings.onboarded);
  const letBeDate = useSettingsStore(s => s.settings.letBeDate);
  const setSetting = useSettingsStore(s => s.set);
  const efforts = useEffortStore(s => s.efforts);
  const loadEfforts = useEffortStore(s => s.load);
  const areas = useAreaStore(s => s.areas);
  const loadAreas = useAreaStore(s => s.load);
  const todayCheckins = useCheckinStore(s => s.todayCheckins);
  const yesterdayMoved = useCheckinStore(s => s.yesterdayMoved);
  const hasHistory = useCheckinStore(s => s.hasHistory);
  const loadToday = useCheckinStore(s => s.loadToday);

  useEffect(() => {
    loadEfforts();
    loadAreas();
  }, [loadEfforts, loadAreas]);

  // Also covers the date rolling over while the app stays open.
  useEffect(() => {
    loadToday();
  }, [loadToday, clock.today]);

  const sorted = useMemo(
    () => sortEffortsByArea(efforts, areas.map(a => a.id)),
    [efforts, areas],
  );
  const state = nowState({
    efforts: sorted,
    todaysCheckins: todayCheckins,
    nowMinutes: clock.nowMinutes,
    hasAnyCheckinBeforeToday: hasHistory,
    yesterdayMoved,
    letBeDate,
    today: clock.today,
  });
  const activeEffort = 'effort' in state ? state.effort : null;
  const marks = areaMarks(sorted, todayCheckins, activeEffort?.id ?? null);
  const hairlineStates = Object.fromEntries(
    (Object.keys(marks) as AreaId[]).map(id => [id, marks[id] as HairlineState]),
  ) as Record<AreaId, HairlineState>;
  const activeArea = areas.find(a => a.id === activeEffort?.areaId);

  const openCheckin = useCallback(
    (effort: Effort, size?: Size) => {
      router.push(`/checkin/${effort.id}${size ? `?size=${size}` : ''}` as Href);
    },
    [router],
  );
  const openThread = useCallback(() => router.push('/thread'), [router]);
  const selectArea = useCallback(
    (areaId: AreaId) => {
      const effort = sorted.find(e => e.areaId === areaId);
      if (effort) openCheckin(effort);
    },
    [sorted, openCheckin],
  );
  const letBe = useCallback(() => {
    setSetting('letBeDate', clock.today);
  }, [setSetting, clock.today]);

  const swipeUp = useFlingGesture({
    direction: Directions.UP,
    runOnJS: true,
    onActivate: openThread,
  });

  if (!onboarded) return <Redirect href="/onboarding" />;

  const footer = 'footer' in state ? state.footer : 'Swipe up for your days';

  return (
    <GestureDetector gesture={swipeUp}>
      <View
        style={{
          flex: 1,
          backgroundColor: colors.linen,
          paddingTop: insets.top + 36,
        }}
      >
        <View style={{ paddingHorizontal: screenPadding }}>
          <AppText variant="label" style={smallLabel}>
            {formatDayLabel(parseLogDate(clock.today))}
          </AppText>
        </View>
        <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: screenPadding }}>
          <Animated.View key={bodyKey(state)} entering={FadeIn.duration(FADE_MS)}>
            <Body state={state} area={activeArea} onOpen={openCheckin} onLetBe={letBe} />
          </Animated.View>
        </View>
        <AreaHairline
          areas={areas.map(a => ({ id: a.id, name: a.name }))}
          states={hairlineStates}
          onSelect={selectArea}
        />
        <Pressable
          onPress={openThread}
          accessibilityRole="button"
          style={{ alignItems: 'center', paddingTop: 44 - 12, paddingBottom: insets.bottom + 8 }}
        >
          <View style={{ paddingVertical: 12, paddingHorizontal: 24 }}>
            <AppText variant="label" style={{ fontSize: 13, opacity: 0.85 }}>
              {footer}
            </AppText>
          </View>
        </Pressable>
      </View>
    </GestureDetector>
  );
}
