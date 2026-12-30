import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState, type ReactElement } from 'react';
import { PixelRatio, View, useWindowDimensions, type FlatList, type LayoutChangeEvent, type ListRenderItemInfo } from 'react-native';
import Animated, {
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type Svg from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { AppText } from '../../src/components/AppText';
import { MonthScrubber } from '../../src/components/MonthScrubber';
import { Screen } from '../../src/components/Screen';
import { TextAction } from '../../src/components/TextAction';
import { TopBar } from '../../src/components/TopBar';
import { TroubleLine } from '../../src/components/TroubleLine';
import { STRIP_FONT_SCALE } from '../../src/components/YearMoment';
import { CoverPage, MonthPage } from '../../src/components/YearPages';
import { POSTER, YearPoster } from '../../src/components/YearPoster';
import { useAreaNames } from '../../src/hooks/useAreaNames';
import { useClock } from '../../src/hooks/useClock';
import { useLeave } from '../../src/hooks/useLeave';
import {
  areasByDay,
  coverPhotos,
  entriesOf,
  parseYear,
  yearMonths,
  type Moment,
} from '../../src/logic/yearReview';
import { layoutMonth, posterLayout, type MonthStrip } from '../../src/logic/yearStrip';
import { sharePicture } from '../../src/photos/sharePicture';
import { useJournalStore } from '../../src/store/useJournalStore';
import { screenPadding, spacing } from '../../src/theme/tokens';
import { useColors } from '../../src/theme/useTheme';

/** The cover leaves the first month showing at the edge, so it is clear which way to go. */
const COVER_SHARE = 0.88;
/** The thread runs a little above the middle: what hangs is taller than what stands. */
const THREAD_AT = 0.47;
const MAX_SWING = 5;
/** Beyond this many screens a jump is a cut: a long scroll would only be a blur. */
const GLIDE_SCREENS = 4;
const ACTIONS_HEIGHT = 112;
const PICTURE = { width: 1080, height: 1920 };

type Page = { kind: 'cover'; key: string } | { kind: 'end'; key: string } | { kind: 'month'; key: string; strip: MonthStrip };

/** A year as one long strip to pull through: the thread sideways, with what was kept hanging from it. */
export default function YearScreen(): ReactElement {
  const params = useLocalSearchParams<{ year: string }>();
  const year = parseYear(params.year);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const clock = useClock();
  const colors = useColors();
  const reduceMotion = useReducedMotion();
  const { width: screenWidth } = useWindowDimensions();
  const names = useAreaNames();
  const entries = useJournalStore(s => s.entries);
  const data = useMemo(() => (year === null ? [] : entriesOf(year, entries)), [year, entries]);
  const [height, setHeight] = useState(0);
  const [current, setCurrent] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [shareTrouble, setShareTrouble] = useState<string | null>(null);
  const list = useRef<FlatList<Page>>(null);
  const poster = useRef<Svg>(null);
  const scrollX = useSharedValue(0);
  const swing = useSharedValue(0);

  // A hidden screen can measure as nothing. Taking that would drop the strip, and its place with it.
  const measure = (e: LayoutChangeEvent): void => {
    const next = Math.round(e.nativeEvent.layout.height);
    if (next > 0) setHeight(next);
  };

  const threadY = Math.round(height * THREAD_AT);
  const areas = useMemo(() => areasByDay(data), [data]);
  const cover = useMemo(() => coverPhotos(data), [data]);
  const picture = useMemo(() => posterLayout(areas, year ?? 0, clock.today), [areas, year, clock.today]);
  const pages = useMemo<Page[]>(() => {
    const lanes = {
      above: threadY,
      below: height - threadY,
      maxPrint: Math.min(300, screenWidth * 0.68),
      fontScale: Math.min(STRIP_FONT_SCALE, PixelRatio.getFontScale()),
    };
    return [
      { kind: 'cover', key: 'cover' },
      ...yearMonths(data, names).map((m): Page => ({ kind: 'month', key: m.key, strip: layoutMonth(m, lanes) })),
      { kind: 'end', key: 'end' },
    ];
  }, [data, names, height, threadY, screenWidth]);

  const coverWidth = Math.round(Math.min(480, screenWidth * COVER_SHARE));
  // Where each page starts, and where the last one ends.
  const offsets = useMemo(() => {
    const starts = [0];
    for (const page of pages) {
      const width = page.kind === 'month' ? page.strip.width : page.kind === 'cover' ? coverWidth : screenWidth;
      starts.push(starts[starts.length - 1] + width);
    }
    return starts;
  }, [pages, coverWidth, screenWidth]);

  const showCurrent = useCallback(
    (index: number) => setCurrent(pages[index]?.kind === 'month' ? pages[index].key : null),
    [pages],
  );
  useAnimatedReaction(
    () => {
      const middle = scrollX.value + screenWidth / 2;
      let index = 0;
      while (index < offsets.length - 2 && offsets[index + 1] <= middle) index += 1;
      return index;
    },
    (index, previous) => {
      if (index !== previous) scheduleOnRN(showCurrent, index);
    },
    [offsets, screenWidth, showCurrent],
  );

  // What hangs from the thread lags behind the pull, then settles.
  const settle = { damping: 7, stiffness: 70, mass: 0.8 };
  const onScroll = useAnimatedScrollHandler({
    onScroll: e => {
      const pull = e.contentOffset.x - scrollX.value;
      scrollX.value = e.contentOffset.x;
      if (reduceMotion) return;
      const target = Math.max(-MAX_SWING, Math.min(MAX_SWING, pull * 0.16));
      swing.value += (target - swing.value) * 0.18;
    },
    onEndDrag: () => {
      if (!reduceMotion) swing.value = withSpring(0, settle);
    },
    onMomentumEnd: () => {
      if (!reduceMotion) swing.value = withSpring(0, settle);
    },
  });

  const goTo = (offset: number): void => {
    const far = Math.abs(offset - scrollX.value) > screenWidth * GLIDE_SCREENS;
    list.current?.scrollToOffset({ offset, animated: !far && !reduceMotion });
  };
  const goToMonth = (month: string): void => {
    const index = pages.findIndex(p => p.key === month);
    if (index >= 0) goTo(offsets[index]);
  };

  const close = useLeave();
  const open = useCallback((moment: Moment) => router.push(`/entry/${moment.key}`), [router]);

  const share = (): void => {
    if (sharing || !poster.current) return;
    setSharing(true);
    setShareTrouble(null);
    sharePicture(poster.current, `needle-${year}`, PICTURE)
      .catch(e => {
        console.warn('Could not share the picture', e);
        setShareTrouble("The picture didn't come out. Try again.");
      })
      .finally(() => setSharing(false));
  };

  const posterWidth = Math.round(
    Math.min(screenWidth - screenPadding * 2, ((height - ACTIONS_HEIGHT) * POSTER.width) / POSTER.height),
  );
  const renderPage = ({ item }: ListRenderItemInfo<Page>): ReactElement | null => {
    if (year === null) return null;
    switch (item.kind) {
      case 'cover':
        return (
          <CoverPage width={coverWidth} height={height} threadY={threadY} year={year} days={areas.size} photos={cover} />
        );
      case 'month':
        return <MonthPage strip={item.strip} height={height} threadY={threadY} swing={swing} onPress={open} />;
      case 'end':
        return (
          <View style={{ width: screenWidth, height, alignItems: 'center', justifyContent: 'center', gap: spacing.xl }}>
            {/* The thread runs into the picture. */}
            <View
              style={{
                position: 'absolute',
                left: 0,
                top: threadY - 0.75,
                width: (screenWidth - posterWidth) / 2,
                height: 1.5,
                backgroundColor: colors.thread,
              }}
            />
            <View style={{ borderWidth: 1, borderColor: colors.hairline, borderRadius: 4, overflow: 'hidden' }}>
              <YearPoster svgRef={poster} year={year} layout={picture} days={areas.size} width={posterWidth} />
            </View>
            <View style={{ flexDirection: 'row', gap: spacing.xxl }}>
              <TextAction
                label={sharing ? 'Drawing it…' : 'Share this picture'}
                onPress={share}
                disabled={sharing}
                accessibilityHint="It shows the shape of your year, and none of your words or photos"
              />
              <TextAction label="Back to the start" onPress={() => goTo(0)} tone="quiet" />
            </View>
            <TroubleLine>{shareTrouble}</TroubleLine>
          </View>
        );
    }
  };

  const months = pages.flatMap(p => (p.kind === 'month' ? [p.key] : []));

  return (
    <Screen>
      <TopBar label="Close" onPress={close} />
      {year === null || areas.size === 0 ? (
        <AppText variant="title" ink="quiet" style={{ paddingHorizontal: screenPadding, paddingTop: 40 }}>
          {year === null ? "That year isn't on your thread." : `Nothing on your thread from ${year}.`}
        </AppText>
      ) : (
        <>
          <View style={{ flex: 1 }} onLayout={measure}>
            {height > 0 ? (
              <Animated.FlatList
                ref={list}
                data={pages}
                renderItem={renderPage}
                keyExtractor={page => page.key}
                horizontal
                getItemLayout={(_, index) => ({
                  length: offsets[index + 1] - offsets[index],
                  offset: offsets[index],
                  index,
                })}
                showsHorizontalScrollIndicator={false}
                onScroll={onScroll}
                scrollEventThrottle={16}
                initialNumToRender={2}
                windowSize={5}
              />
            ) : null}
          </View>
          <View style={{ paddingBottom: insets.bottom + 8, minHeight: insets.bottom + 24 }}>
            {months.length > 1 ? (
              <MonthScrubber year={year} months={months} current={current} onSelect={goToMonth} />
            ) : null}
          </View>
        </>
      )}
    </Screen>
  );
}
