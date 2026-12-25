import { useFocusEffect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useMemo, useRef, useState, type ReactElement } from 'react';
import { View, useWindowDimensions, type FlatList, type ListRenderItemInfo } from 'react-native';
import Animated, { FadeIn, useAnimatedScrollHandler, useReducedMotion, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../../src/components/AppText';
import { ScalePill } from '../../src/components/ScalePill';
import { Screen } from '../../src/components/Screen';
import { TopBar } from '../../src/components/TopBar';
import { TroubleLine } from '../../src/components/TroubleLine';
import { ClosingPage, MomentColumn, OpeningPage } from '../../src/components/YearColumns';
import { getDB } from '../../src/db/client';
import { getEntriesBetween } from '../../src/db/queries/checkins';
import { getNotesBetween } from '../../src/db/queries/dayNotes';
import { getPhotosBetween } from '../../src/db/queries/photos';
import type { ThreadEntry } from '../../src/db/types';
import { useClock } from '../../src/hooks/useClock';
import { groupByCheckin } from '../../src/logic/photos';
import {
  columnAt,
  coverPhotos,
  daysLeftIn,
  parseYear,
  summarise,
  yearBounds,
  yearColumns,
  yearScales,
  type YearColumn,
  type YearData,
  type YearScale,
} from '../../src/logic/yearReview';
import { screenPadding } from '../../src/theme/tokens';

// A column leaves its neighbours showing at both edges, so it is clear there is more either way.
const COLUMN_SHARE = 0.74;
const COLUMN_MAX = 320;
const PILL_GAP = 16;
const PILL_HEIGHT = 50;
const FADE_MS = 300;

const NOTHING: YearData = { entries: [], photosByCheckin: {}, notes: {} };

type Page = { kind: 'opening'; key: string } | { kind: 'closing'; key: string } | { kind: 'column'; key: string; column: YearColumn };

/** A year as a carousel: a column for each day or month, on one thread, January to December. */
export default function YearScreen(): ReactElement {
  const params = useLocalSearchParams<{ year: string }>();
  const year = parseYear(params.year);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const clock = useClock();
  const reduceMotion = useReducedMotion();
  const { width: screenWidth } = useWindowDimensions();
  const width = Math.round(Math.min(COLUMN_MAX, screenWidth * COLUMN_SHARE));
  const [data, setData] = useState<YearData | null>(null);
  const [trouble, setTrouble] = useState<string | null>(null);
  const [chosen, setChosen] = useState<YearScale | null>(null);
  /** Where the list starts when the scale changes. */
  const [startAt, setStartAt] = useState(0);
  const list = useRef<FlatList<Page>>(null);
  const scrollX = useSharedValue(0);

  // On every focus, so a memory edited from here comes back changed.
  useFocusEffect(
    useCallback(() => {
      if (year === null) {
        setTrouble("That year isn't on your thread.");
        return;
      }
      let cancelled = false;
      const { from, before } = yearBounds(year);
      const db = getDB();
      Promise.all([getEntriesBetween(db, from, before), getPhotosBetween(db, from, before), getNotesBetween(db, from, before)])
        .then(([entries, photos, notes]) => {
          if (cancelled) return;
          setTrouble(null);
          setData({ entries, photosByCheckin: groupByCheckin(photos), notes });
        })
        .catch(e => {
          console.warn('Could not read the year', e);
          if (!cancelled) setTrouble("Your year didn't open. Close this and try again.");
        });
      return () => {
        cancelled = true;
      };
    }, [year]),
  );

  const scales = useMemo(() => yearScales(data ?? NOTHING), [data]);
  // The picked moments, when there are enough days to pick from.
  const scale = chosen && scales.includes(chosen) ? chosen : scales.includes('moments') ? 'moments' : 'days';
  const columns = useMemo(() => yearColumns(data ?? NOTHING, scale), [data, scale]);
  const summary = useMemo(() => summarise(data ?? NOTHING), [data]);
  const cover = useMemo(() => coverPhotos(data ?? NOTHING), [data]);
  const pages = useMemo<Page[]>(
    () => [
      { kind: 'opening', key: 'opening' },
      ...columns.map((column): Page => ({ kind: 'column', key: column.key, column })),
      { kind: 'closing', key: 'closing' },
    ],
    [columns],
  );

  /** The day last looked at, so going out to its month and back in returns to it. */
  const place = useRef<string | null>(null);
  const changeScale = (next: YearScale): void => {
    if (!data) return;
    const page = Math.round(scrollX.value / width);
    const nextColumns = yearColumns(data, next);
    // The opening and closing pages keep their places; a column goes to the one nearest its day.
    let at = page <= 0 ? 0 : nextColumns.length + 1;
    if (page > 0 && page <= columns.length) {
      const { span, key, date } = columns[page - 1];
      if (span === 'day' || !place.current?.startsWith(key)) place.current = date;
      at = columnAt(nextColumns, place.current) + 1;
    }
    scrollX.value = at * width;
    setStartAt(at);
    setChosen(next);
  };

  const onScroll = useAnimatedScrollHandler(e => {
    scrollX.value = e.contentOffset.x;
  });

  const leaving = useRef(false);
  const close = (): void => {
    if (leaving.current) return;
    leaving.current = true;
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };
  const openMemory = useCallback(
    (entry: ThreadEntry) => router.push(`/memory/${entry.id}?from=year` as Href),
    [router],
  );
  const openDay = useCallback((date: string) => router.push(`/day/${date}` as Href), [router]);
  const restart = useCallback(
    () => list.current?.scrollToOffset({ offset: 0, animated: !reduceMotion }),
    [reduceMotion],
  );

  const bottomInset = insets.bottom + (scales.length > 1 ? PILL_GAP * 2 + PILL_HEIGHT : PILL_GAP);
  const photosByCheckin = data?.photosByCheckin;
  const renderItem = useCallback(
    ({ item, index }: ListRenderItemInfo<Page>): ReactElement | null => {
      if (year === null || !photosByCheckin) return null;
      switch (item.kind) {
        case 'opening':
          return <OpeningPage width={width} bottomInset={bottomInset} year={year} summary={summary} photos={cover} />;
        case 'closing':
          return (
            <ClosingPage
              width={width}
              bottomInset={bottomInset}
              year={year}
              summary={summary}
              daysLeft={daysLeftIn(year, clock.today)}
              onRestart={restart}
            />
          );
        case 'column':
          return (
            <MomentColumn
              column={item.column}
              index={index}
              width={width}
              bottomInset={bottomInset}
              photosByCheckin={photosByCheckin}
              scrollX={scrollX}
              reduceMotion={reduceMotion}
              onPress={openMemory}
              onPressDay={openDay}
            />
          );
      }
    },
    [year, photosByCheckin, width, bottomInset, summary, cover, clock.today, restart, scrollX, reduceMotion, openMemory, openDay],
  );

  return (
    <Screen>
      <TopBar label="Close" onPress={close}>
        {year !== null ? <AppText variant="label">{year}</AppText> : null}
      </TopBar>
      {trouble ? (
        <View style={{ paddingHorizontal: screenPadding, paddingTop: 16 }}>
          <TroubleLine>{trouble}</TroubleLine>
        </View>
      ) : data && summary.days === 0 ? (
        <AppText variant="title" ink="quiet" style={{ paddingHorizontal: screenPadding, paddingTop: 40 }}>
          {`Nothing on your thread from ${year}.`}
        </AppText>
      ) : data ? (
        <>
          <Animated.View key={scale} entering={reduceMotion ? undefined : FadeIn.duration(FADE_MS)} style={{ flex: 1 }}>
            <Animated.FlatList
              ref={list}
              data={pages}
              renderItem={renderItem}
              keyExtractor={page => page.key}
              horizontal
              // Offsets leave the side padding out: scrolling to one puts that column in the middle.
              getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
              initialScrollIndex={startAt}
              contentContainerStyle={{ paddingHorizontal: (screenWidth - width) / 2 }}
              snapToInterval={width}
              decelerationRate="fast"
              showsHorizontalScrollIndicator={false}
              onScroll={onScroll}
              scrollEventThrottle={16}
              initialNumToRender={3}
              windowSize={7}
            />
          </Animated.View>
          {scales.length > 1 ? (
            <View
              pointerEvents="box-none"
              style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + PILL_GAP }}
            >
              <ScalePill scales={scales} scale={scale} onChange={changeScale} />
            </View>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}
