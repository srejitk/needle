import { FlashList, type ListRenderItemInfo } from '@shopify/flash-list';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { GestureDetector, GestureStateManager, usePanGesture } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../src/components/AppText';
import { StatusBarFade } from '../src/components/StatusBarFade';
import { ChapterRow, EmptyRow, EndRow, EntryRow, ForgotRow, NoteRow, StillOpenRow, YearRow } from '../src/components/ThreadRows';
import { TextAction } from '../src/components/TextAction';
import { TopBar } from '../src/components/TopBar';
import { getDB } from '../src/db/client';
import { getThreadYears } from '../src/db/queries/checkins';
import type { ThreadEntry } from '../src/db/types';
import { useClock } from '../src/hooks/useClock';
import { openDays } from '../src/logic/pastDays';
import { WHOLE_THREAD, buildChapters, buildViewChapters, keptDays, monthLabel, type ThreadItem } from '../src/logic/thread';
import { MIN_REVIEW_DAYS, reviewYear } from '../src/logic/yearReview';
import { useAreaStore } from '../src/store/useAreaStore';
import { useEffortStore } from '../src/store/useEffortStore';
import { useSettingsStore } from '../src/store/useSettingsStore';
import { useThreadStore } from '../src/store/useThreadStore';
import { screenPadding } from '../src/theme/tokens';
import { useColors } from '../src/theme/useTheme';

// The fade under the top bar already leaves some air.
const FIRST_CHAPTER_GAP = 8;
// Until the bar has been measured.
const BAR_HEIGHT = 68;
const CHAPTER_GAP = 84;
const AFTER_QUIET_GAP = 62;
const FIRST_ENTRY_GAP = 42;
const ENTRY_GAP = 49;
// Swipe down to return to Now: only from the very top of the list.
const AT_TOP = 1;
const CLOSE_DISTANCE = 56;
// The drag must be mostly vertical; an upward or sideways drag hands the touch back to the list.
const CLOSE_AXIS_RATIO = 1.5;
const GIVE_UP_DISTANCE = 12;

/** The thread's items, plus the line opening the year (around New Year) and the one offering to add a forgotten check-in. */
type ListItem = ThreadItem | { kind: 'forgot'; key: string } | { kind: 'year'; key: string; year: number };

function chapterGap(items: ListItem[], index: number, topInset: number): number {
  if (index === 0) return topInset + FIRST_CHAPTER_GAP;
  const previous = items[index - 1];
  const quietBefore = previous.kind === 'chapter' && previous.quiet === 'one';
  return quietBefore || previous.kind === 'stillOpen' || previous.kind === 'forgot' || previous.kind === 'year'
    ? AFTER_QUIET_GAP
    : CHAPTER_GAP;
}

export default function ThreadScreen(): ReactElement {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const clock = useClock();
  const colors = useColors();
  const view = useThreadStore(s => s.view);
  const setView = useThreadStore(s => s.setView);
  const letBe = useSettingsStore(s => s.settings.letBeDate) === clock.today;
  const areaName = useAreaStore(s => s.areas.find(a => a.id === view.areaId)?.name);
  const narrowed = view.areaId !== null || view.month !== null;
  const [barHeight, setBarHeight] = useState(insets.top + BAR_HEIGHT);
  const entries = useThreadStore(s => s.entries);
  const photosByCheckin = useThreadStore(s => s.photosByCheckin);
  const notes = useThreadStore(s => s.notes);
  const dayPhotos = useThreadStore(s => s.dayPhotos);
  const oldestLoaded = useThreadStore(s => s.oldestLoaded);
  const reachedEnd = useThreadStore(s => s.reachedEnd);
  const loaded = useThreadStore(s => s.loaded);

  useFocusEffect(
    useCallback(() => {
      const { loaded: already, refresh, loadFirst } = useThreadStore.getState();
      (already ? refresh : loadFirst)().catch(e => console.warn('Could not read the thread', e));
    }, []),
  );
  // From December to January, the year that is ending (or just ended) is offered at the top.
  const endingYear = reviewYear(clock.today);
  // Null until read. The list waits for it, so the line never pushes in above what is on screen.
  const [yearReady, setYearReady] = useState<boolean | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (endingYear === null) {
        setYearReady(false);
        return;
      }
      let cancelled = false;
      getThreadYears(getDB())
        .then(years => {
          if (!cancelled) setYearReady(years.some(y => y.year === endingYear && y.days >= MIN_REVIEW_DAYS));
        })
        .catch(e => {
          console.warn('Could not read the years', e);
          if (!cancelled) setYearReady(false);
        });
      return () => {
        cancelled = true;
      };
    }, [endingYear]),
  );
  // Next time it opens whole again.
  useEffect(
    () => () => {
      if (useThreadStore.getState().view !== WHOLE_THREAD) useThreadStore.setState({ view: WHOLE_THREAD, loaded: false });
    },
    [],
  );
  const showWhole = useCallback(() => {
    setView(WHOLE_THREAD).catch(e => console.warn('Could not read the thread', e));
  }, [setView]);

  const hasHistory = useMemo(
    () => entries.some(e => e.logDate < clock.today) || keptDays({ notes, dayPhotos }).some(day => day < clock.today),
    [entries, notes, dayPhotos, clock.today],
  );
  const items = useMemo(
    () =>
      narrowed
        ? buildViewChapters(entries, clock.today, { notes, dayPhotos })
        : buildChapters(entries, clock.today, oldestLoaded, hasHistory, letBe, { notes, dayPhotos }),
    [entries, clock.today, oldestLoaded, hasHistory, narrowed, letBe, notes, dayPhotos],
  );
  const isEmpty = items.some(i => i.kind === 'empty');

  // Offered only once there is a history, and only when the past week is missing a current effort.
  const efforts = useEffortStore(s => s.efforts);
  const forgotten = useMemo(() => {
    if (!hasHistory || narrowed) return undefined;
    return openDays(efforts, entries, clock.today)[0]?.date;
  }, [hasHistory, narrowed, entries, efforts, clock.today]);
  const listItems = useMemo<ListItem[]>(() => {
    const list: ListItem[] = [...items];
    // Just before the first day after today's block, so it sits where yesterday begins.
    const at = items.findIndex(i => i.kind === 'chapter' && i.key !== `day:${clock.today}`);
    if (forgotten && at >= 0) list.splice(at, 0, { kind: 'forgot', key: 'forgot' });
    if (yearReady && endingYear !== null && !narrowed && !isEmpty) list.unshift({ kind: 'year', key: 'year', year: endingYear });
    return list;
  }, [items, forgotten, clock.today, yearReady, endingYear, narrowed, isEmpty]);
  const openYear = useCallback((year: number) => router.push(`/year/${year}` as Href), [router]);
  const openDay = useCallback((day: string) => router.push(`/day/${day}` as Href), [router]);
  const openKept = useCallback((day: string) => router.push(`/kept/${day}` as Href), [router]);
  const openLookBack = useCallback(() => router.push('/look-back' as Href), [router]);

  const openMemory = useCallback(
    (entry: ThreadEntry) => router.push(`/memory/${entry.id}` as Href),
    [router],
  );
  const scrollY = useRef(0);
  // A fresh list starts at its top.
  useEffect(() => {
    if (!loaded) scrollY.current = 0;
  }, [loaded]);
  const closing = useRef(false);
  const touch = useRef<{ x: number; y: number; atTop: boolean } | null>(null);
  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollY.current = e.nativeEvent.contentOffset.y;
  }, []);

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);

  // Never competes with scrolling: it stays idle (list scrolls natively) and only takes the
  // touch when the list was at the top at touch-down and the drag is a clear downward pull.
  const swipeDown = usePanGesture({
    runOnJS: true,
    manualActivation: true,
    onTouchesDown: e => {
      const t = e.allTouches[0];
      touch.current = e.numberOfTouches === 1 && t ? { x: t.absoluteX, y: t.absoluteY, atTop: scrollY.current <= AT_TOP } : null;
    },
    onTouchesMove: e => {
      const start = touch.current;
      const t = e.allTouches[0];
      if (!start || !t) return;
      if (!start.atTop || scrollY.current > AT_TOP) {
        GestureStateManager.fail(e.handlerTag);
        return;
      }
      const dx = Math.abs(t.absoluteX - start.x);
      const dy = t.absoluteY - start.y;
      if (dy < -GIVE_UP_DISTANCE || dx > CLOSE_DISTANCE) GestureStateManager.fail(e.handlerTag);
      else if (dy >= CLOSE_DISTANCE && dy > dx * CLOSE_AXIS_RATIO) GestureStateManager.activate(e.handlerTag);
    },
    onActivate: () => close(),
  });

  const loadMore = useCallback(() => {
    useThreadStore
      .getState()
      .loadMore()
      .catch(e => console.warn('Could not read more of the thread', e));
  }, []);

  const renderItem = useCallback(
    ({ item, index }: ListRenderItemInfo<ListItem>): ReactElement => {
      switch (item.kind) {
        case 'chapter':
          return (
            <ChapterRow
              chapter={item}
              paddingTop={chapterGap(listItems, index, barHeight)}
              threadFromTick={isEmpty && index === 0}
              onPress={openDay}
            />
          );
        case 'note':
          return <NoteRow note={item} onPress={openKept} />;
        case 'entry': {
          const first = listItems[index - 1]?.kind !== 'entry';
          return (
            <EntryRow
              entry={item.entry}
              photos={photosByCheckin[item.entry.id]}
              paddingTop={first ? FIRST_ENTRY_GAP : ENTRY_GAP}
              onPress={openMemory}
            />
          );
        }
        case 'empty':
          return <EmptyRow />;
        case 'stillOpen':
          return <StillOpenRow />;
        case 'forgot':
          return <ForgotRow onPress={() => forgotten && openDay(forgotten)} />;
        case 'year':
          return <YearRow year={item.year} paddingTop={barHeight + FIRST_CHAPTER_GAP} onPress={openYear} />;
      }
    },
    [listItems, barHeight, isEmpty, openMemory, openDay, openKept, openYear, forgotten, photosByCheckin],
  );

  return (
    <GestureDetector gesture={swipeDown}>
    <View style={{ flex: 1, backgroundColor: colors.linen }}>
      {loaded && yearReady !== null ? (
        <FlashList
          data={listItems}
          renderItem={renderItem}
          keyExtractor={item => item.key}
          getItemType={item =>
            item.kind === 'entry' && photosByCheckin[item.entry.id] ? 'entryWithPhoto' : item.kind
          }
          onEndReached={loadMore}
          onEndReachedThreshold={1.5}
          ListFooterComponent={reachedEnd && hasHistory ? <EndRow /> : null}
          ListEmptyComponent={
            <AppText variant="label" style={{ paddingTop: barHeight + 40, paddingHorizontal: screenPadding }}>
              Nothing on this part of the thread yet.
            </AppText>
          }
          contentContainerStyle={{ paddingBottom: insets.bottom + 48 }}
          showsVerticalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
        />
      ) : null}
      <StatusBarFade onLayout={e => setBarHeight(e.nativeEvent.layout.height)}>
        <TopBar label="Close" onPress={close}>
          <TextAction label="Look back" onPress={openLookBack} tone="quiet" />
        </TopBar>
        {narrowed ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 24, paddingHorizontal: screenPadding, paddingVertical: 10 }}>
            <AppText variant="label" ink="stone">
              {[areaName, view.month ? `from ${monthLabel(view.month, clock.today)}` : null].filter(Boolean).join(', ')}
            </AppText>
            <TextAction label="Show everything" onPress={showWhole} />
          </View>
        ) : null}
      </StatusBarFade>
    </View>
    </GestureDetector>
  );
}
