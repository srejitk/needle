import { Redirect, useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { ScrollView, View } from 'react-native';
import { Directions, GestureDetector, useFlingGesture } from 'react-native-gesture-handler';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../src/components/AppText';
import { AreaHairline, type HairlineState } from '../src/components/AreaHairline';
import { AreaLabel } from '../src/components/AreaLabel';
import { PressableFade } from '../src/components/PressableFade';
import { TextAction } from '../src/components/TextAction';
import { TroubleLine } from '../src/components/TroubleLine';
import type { Area, AreaId, Effort, Size } from '../src/db/types';
import { useClock } from '../src/hooks/useClock';
import { formatDayLabel, parseLogDate } from '../src/logic/dates';
import { areaMarks, nowState, sortEffortsByArea, type NowState } from '../src/logic/now';
import { useAreaStore } from '../src/store/useAreaStore';
import { useCheckinStore } from '../src/store/useCheckinStore';
import { useEffortStore } from '../src/store/useEffortStore';
import { useSettingsStore } from '../src/store/useSettingsStore';
import { screenPadding } from '../src/theme/tokens';
import { useColors } from '../src/theme/useTheme';

const FADE_MS = 400;

interface BodyProps {
  state: NowState;
  area: Area | undefined;
  /** `commit` records the check-in at once, without the form. */
  onOpen: (effort: Effort, size?: Size, commit?: boolean) => void;
  onLetBe: () => void;
  /** Takes "Let it be" back. */
  onChangeMind: () => void;
  /** The first area without an effort, offered when there is nothing else to do. */
  nextArea: Area | undefined;
  onSetUp: (area: Area) => void;
}

function Body({ state, area, onOpen, onLetBe, onChangeMind, nextArea, onSetUp }: BodyProps): ReactElement {
  switch (state.kind) {
    case 'noEfforts':
      return (
        <>
          <AppText variant="title" ink="quiet">
            Nothing to move yet.
          </AppText>
          {nextArea ? (
            <View style={{ paddingTop: 36 }}>
              <TextAction label={`Start with ${nextArea.name}`} onPress={() => onSetUp(nextArea)} />
            </View>
          ) : null}
        </>
      );
    case 'allMoved':
      return (
        <>
          <AppText variant="display">{state.headline}</AppText>
          <AppText ink="quiet" style={{ paddingTop: 20 }}>
            {state.subline}
          </AppText>
          {nextArea ? (
            <View style={{ paddingTop: 36 }}>
              <TextAction label={`Add ${nextArea.name} too`} onPress={() => onSetUp(nextArea)} />
            </View>
          ) : null}
        </>
      );
    case 'letBe':
      return (
        <>
          <AppText variant="title" ink="quiet">
            {state.headline}
          </AppText>
          <View style={{ paddingTop: 36 }}>
            <TextAction label="Changed my mind" onPress={onChangeMind} tone="quiet" />
          </View>
        </>
      );
    case 'late':
      return (
        <>
          <AppText variant="display">Still time for the small one.</AppText>
          <PressableFade
            onPress={() => onOpen(state.effort, 'smallest')}
            accessibilityRole="button"
            accessibilityLabel={`Check in: ${state.sentence}`}
            style={{ paddingTop: 36 }}
          >
            {area ? <AreaLabel key={area.id} area={area.id} name={area.name} intent={state.effort.intent} /> : null}
            <AppText variant="lead" style={{ paddingTop: 12 }}>
              {state.sentence}
            </AppText>
          </PressableFade>
          <AppText variant="label" style={{ paddingTop: 36, maxWidth: 340 }}>
            {state.movedToday ? 'Or leave it there. Tomorrow starts fresh.' : 'Or let today be quiet. Tomorrow starts fresh.'}
          </AppText>
          <View style={{ flexDirection: 'row', gap: 32, paddingTop: 36 }}>
            <TextAction label="Done it" onPress={() => onOpen(state.effort, 'smallest', true)} />
            <TextAction label="Let it be" onPress={onLetBe} />
          </View>
        </>
      );
    case 'now':
      return (
        <PressableFade
          onPress={() => onOpen(state.effort)}
          accessibilityRole="button"
          accessibilityLabel={`Check in: ${state.sentence}`}
          accessibilityHint="Opens the check-in"
        >
          {area ? <AreaLabel key={area.id} area={area.id} name={area.name} intent={state.effort.intent} /> : null}
          <AppText variant="display" style={{ paddingTop: 24 }}>
            {state.sentence}
          </AppText>
          <AppText variant="label" style={{ paddingTop: 28 }}>
            {state.hint}
          </AppText>
        </PressableFade>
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
  const areas = useAreaStore(s => s.areas);
  const colors = useColors();
  const storedCheckins = useCheckinStore(s => s.todayCheckins);
  const yesterdayMoved = useCheckinStore(s => s.yesterdayMoved);
  const hasHistory = useCheckinStore(s => s.hasHistory);
  const loadToday = useCheckinStore(s => s.loadToday);

  // The stores are filled before this screen first draws; this covers the day turning over.
  useEffect(() => {
    loadToday().catch(e => console.warn('Could not read today', e));
  }, [loadToday, clock.today]);
  // Until that lands, last night's check-ins must not pass for this morning's.
  const todayCheckins = useMemo(
    () => storedCheckins.filter(c => c.logDate === clock.today),
    [storedCheckins, clock.today],
  );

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
    (Object.keys(marks) as AreaId[]).map(id => [id, marks[id] satisfies HairlineState]),
  ) as Record<AreaId, HairlineState>;
  const activeArea = areas.find(a => a.id === activeEffort?.areaId);

  // One push per visit, so a double tap on "Done it" can't open two check-ins.
  const checkinOpening = useRef(false);
  const openCheckin = useCallback(
    (effort: Effort, size?: Size, commit?: boolean) => {
      if (checkinOpening.current) return;
      checkinOpening.current = true;
      const query = size ? `?size=${size}${commit ? '&commit=1' : ''}` : '';
      router.push(`/checkin/${effort.id}${query}` as Href);
    },
    [router],
  );
  // One push per visit: the fling and the footer tap can both fire for the same touch.
  const threadOpening = useRef(false);
  useFocusEffect(
    useCallback(() => {
      threadOpening.current = false;
      checkinOpening.current = false;
    }, []),
  );
  const openThread = useCallback(() => {
    if (threadOpening.current) return;
    threadOpening.current = true;
    router.push('/thread');
  }, [router]);
  // In sort order, as the store keeps them.
  const nextArea = areas.find(a => !efforts.some(e => e.areaId === a.id));
  const setUpArea = useCallback(
    (target: Area) => {
      if (checkinOpening.current) return;
      checkinOpening.current = true;
      router.push(`/effort/${target.id}` as Href);
    },
    [router],
  );
  const selectArea = useCallback(
    (areaId: AreaId) => {
      const effort = sorted.find(e => e.areaId === areaId);
      const area = areas.find(a => a.id === areaId);
      if (effort) openCheckin(effort);
      else if (area) setUpArea(area);
    },
    [sorted, areas, openCheckin, setUpArea],
  );
  const openSettings = useCallback(() => {
    if (checkinOpening.current) return;
    checkinOpening.current = true;
    router.push('/settings' as Href);
  }, [router]);
  const [trouble, setTrouble] = useState<string | null>(null);
  const setLetBe = (date: string | null): void => {
    setTrouble(null);
    setSetting('letBeDate', date).catch(e => {
      console.warn('Could not save that', e);
      setTrouble("That didn't save. Try again.");
    });
  };

  // Large text can outgrow the screen. Only then does the middle scroll, so that otherwise a
  // swipe up is always the way to the thread.
  const [roomFor, setRoomFor] = useState(0);
  const [bodyHeight, setBodyHeight] = useState(0);

  const swipeUp = useFlingGesture({
    direction: Directions.UP,
    runOnJS: true,
    onActivate: openThread,
  });

  if (!onboarded) return <Redirect href="/onboarding" />;

  const footer = 'footer' in state ? state.footer : 'Swipe up for your thread';

  return (
    <GestureDetector gesture={swipeUp}>
      <View
        style={{
          flex: 1,
          backgroundColor: colors.linen,
          paddingTop: insets.top + 36,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            columnGap: 24,
            paddingHorizontal: screenPadding,
          }}
        >
          <AppText variant="label">{formatDayLabel(parseLogDate(clock.today))}</AppText>
          <TextAction label="Settings" onPress={openSettings} tone="quiet" />
        </View>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: screenPadding, paddingVertical: 24 }}
          showsVerticalScrollIndicator={false}
          scrollEnabled={bodyHeight > roomFor}
          onLayout={e => setRoomFor(e.nativeEvent.layout.height)}
          onContentSizeChange={(_, height) => setBodyHeight(Math.floor(height))}
        >
          <Animated.View key={bodyKey(state)} entering={FadeIn.duration(FADE_MS)}>
            <Body
              state={state}
              area={activeArea}
              onOpen={openCheckin}
              onLetBe={() => setLetBe(clock.today)}
              onChangeMind={() => setLetBe(null)}
              nextArea={nextArea}
              onSetUp={setUpArea}
            />
          </Animated.View>
          {trouble ? (
            <View style={{ paddingTop: 24 }}>
              <TroubleLine>{trouble}</TroubleLine>
            </View>
          ) : null}
        </ScrollView>
        <AreaHairline
          areas={areas.map(a => ({ id: a.id, name: a.name }))}
          states={hairlineStates}
          onSelect={selectArea}
        />
        <View style={{ alignSelf: 'center', marginTop: 44, marginBottom: insets.bottom + 19 }}>
          <TextAction label={footer} onPress={openThread} tone="quiet" />
        </View>
      </View>
    </GestureDetector>
  );
}
