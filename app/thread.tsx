import { FlashList, type ListRenderItemInfo } from '@shopify/flash-list';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useMemo, useRef, type ReactElement } from 'react';
import { View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { GestureDetector, GestureStateManager, usePanGesture } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBarFade } from '../src/components/StatusBarFade';
import { ChapterRow, EmptyRow, EndRow, EntryRow, ForgotRow, StillOpenRow } from '../src/components/ThreadRows';
import type { ThreadEntry } from '../src/db/types';
import { useClock } from '../src/hooks/useClock';
import { previousDay } from '../src/logic/dates';
import { unmovedEfforts } from '../src/logic/pastDays';
import { buildChapters, type ThreadItem } from '../src/logic/thread';
import { useEffortStore } from '../src/store/useEffortStore';
import { useThreadStore } from '../src/store/useThreadStore';
import { colors } from '../src/theme/tokens';

const FIRST_CHAPTER_GAP = 26;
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

/** The thread's items, plus the one line offering to add a forgotten check-in to yesterday. */
type ListItem = ThreadItem | { kind: 'forgot'; key: string };

function chapterGap(items: ListItem[], index: number, topInset: number): number {
  if (index === 0) return topInset + FIRST_CHAPTER_GAP;
  const previous = items[index - 1];
  const quietBefore = previous.kind === 'chapter' && previous.quiet === 'one';
  return quietBefore || previous.kind === 'stillOpen' || previous.kind === 'forgot' ? AFTER_QUIET_GAP : CHAPTER_GAP;
}

export default function ThreadScreen(): ReactElement {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const clock = useClock();
  const entries = useThreadStore(s => s.entries);
  const photosByCheckin = useThreadStore(s => s.photosByCheckin);
  const oldestLoaded = useThreadStore(s => s.oldestLoaded);
  const reachedEnd = useThreadStore(s => s.reachedEnd);
  const loaded = useThreadStore(s => s.loaded);

  useFocusEffect(
    useCallback(() => {
      const { loaded: already, refresh, loadFirst } = useThreadStore.getState();
      (already ? refresh : loadFirst)();
    }, []),
  );

  const hasHistory = useMemo(() => entries.some(e => e.logDate < clock.today), [entries, clock.today]);
  const items = useMemo(
    () => buildChapters(entries, clock.today, oldestLoaded, hasHistory),
    [entries, clock.today, oldestLoaded, hasHistory],
  );
  const isEmpty = items.some(i => i.kind === 'empty');

  // Offered only once there is a history, and only for current efforts whose area did not move yesterday.
  const efforts = useEffortStore(s => s.efforts);
  const yesterday = previousDay(clock.today);
  const forgotten = useMemo(() => {
    if (!hasHistory) return false;
    const moved = entries.filter(e => e.logDate === yesterday).map(e => e.areaId);
    return unmovedEfforts(efforts, moved).length > 0;
  }, [hasHistory, entries, efforts, yesterday]);
  const listItems = useMemo<ListItem[]>(() => {
    if (!forgotten) return items;
    // Just before the first day after today's block, so it sits where yesterday begins.
    const at = items.findIndex(i => i.kind === 'chapter' && i.key !== `day:${clock.today}`);
    if (at < 0) return items;
    return [...items.slice(0, at), { kind: 'forgot', key: 'forgot' }, ...items.slice(at)];
  }, [items, forgotten, clock.today]);
  const openYesterday = useCallback(() => router.push('/yesterday' as Href), [router]);

  const openMemory = useCallback(
    (entry: ThreadEntry) => router.push(`/memory/${entry.id}` as Href),
    [router],
  );
  const scrollY = useRef(0);
  const closing = useRef(false);
  const touch = useRef<{ x: number; y: number; atTop: boolean } | null>(null);
  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollY.current = e.nativeEvent.contentOffset.y;
  }, []);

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
    onActivate: () => {
      if (closing.current) return;
      closing.current = true;
      router.back();
    },
  });

  const loadMore = useCallback(() => {
    useThreadStore.getState().loadMore();
  }, []);

  const renderItem = useCallback(
    ({ item, index }: ListRenderItemInfo<ListItem>): ReactElement => {
      switch (item.kind) {
        case 'chapter':
          return (
            <ChapterRow
              chapter={item}
              paddingTop={chapterGap(listItems, index, insets.top)}
              threadFromTick={isEmpty && index === 0}
            />
          );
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
          return <ForgotRow onPress={openYesterday} />;
      }
    },
    [listItems, insets.top, isEmpty, openMemory, openYesterday, photosByCheckin],
  );

  return (
    <GestureDetector gesture={swipeDown}>
    <View style={{ flex: 1, backgroundColor: colors.linen }}>
      {loaded ? (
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
          contentContainerStyle={{ paddingBottom: insets.bottom + 48 }}
          showsVerticalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
        />
      ) : null}
      <StatusBarFade />
    </View>
    </GestureDetector>
  );
}
