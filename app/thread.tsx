import { FlashList, type ListRenderItemInfo } from '@shopify/flash-list';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useMemo, type ReactElement } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBarFade } from '../src/components/StatusBarFade';
import { ChapterRow, EmptyRow, EndRow, EntryRow, StillOpenRow } from '../src/components/ThreadRows';
import type { ThreadEntry } from '../src/db/types';
import { useClock } from '../src/hooks/useClock';
import { buildChapters, type ThreadItem } from '../src/logic/thread';
import { useThreadStore } from '../src/store/useThreadStore';
import { colors } from '../src/theme/tokens';

const FIRST_CHAPTER_GAP = 26;
const CHAPTER_GAP = 84;
const AFTER_QUIET_GAP = 62;
const FIRST_ENTRY_GAP = 42;
const ENTRY_GAP = 49;

function chapterGap(items: ThreadItem[], index: number, topInset: number): number {
  if (index === 0) return topInset + FIRST_CHAPTER_GAP;
  const previous = items[index - 1];
  const quietBefore = previous.kind === 'chapter' && previous.quiet === 'one';
  return quietBefore || previous.kind === 'stillOpen' ? AFTER_QUIET_GAP : CHAPTER_GAP;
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

  const openMemory = useCallback(
    (entry: ThreadEntry) => router.push(`/memory/${entry.id}` as Href),
    [router],
  );
  const loadMore = useCallback(() => {
    useThreadStore.getState().loadMore();
  }, []);

  const renderItem = useCallback(
    ({ item, index }: ListRenderItemInfo<ThreadItem>): ReactElement => {
      switch (item.kind) {
        case 'chapter':
          return (
            <ChapterRow
              chapter={item}
              paddingTop={chapterGap(items, index, insets.top)}
              threadFromTick={isEmpty && index === 0}
            />
          );
        case 'entry': {
          const first = items[index - 1]?.kind !== 'entry';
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
      }
    },
    [items, insets.top, isEmpty, openMemory, photosByCheckin],
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.linen }}>
      {loaded ? (
        <FlashList
          data={items}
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
        />
      ) : null}
      <StatusBarFade />
    </View>
  );
}
