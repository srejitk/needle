import { useFocusEffect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { FlatList, ScrollView, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../../src/components/AppText';
import { AreaGlyph } from '../../src/components/AreaGlyph';
import { Print } from '../../src/components/Print';
import { TextAction } from '../../src/components/TextAction';
import { ThreadFrame } from '../../src/components/ThreadSegment';
import { getDB } from '../../src/db/client';
import { getThreadEntry } from '../../src/db/queries/checkins';
import { getPhotosForCheckins } from '../../src/db/queries/photos';
import type { Photo, ThreadEntry } from '../../src/db/types';
import { useClock } from '../../src/hooks/useClock';
import { useThreadTextWidth } from '../../src/hooks/useThreadTextWidth';
import { fitPrint, tiltFor } from '../../src/logic/photos';
import { sizeText } from '../../src/logic/sizes';
import { formatMemoryMeta } from '../../src/logic/thread';
import { useCheckinStore } from '../../src/store/useCheckinStore';
import { useIs24Hour } from '../../src/time/useTimeFormat';
import { lineHeights } from '../../src/theme/tokens';
import { useColors } from '../../src/theme/useTheme';
import { THREAD_TEXT_X, THREAD_X } from '../../src/theme/thread';

const KNOT_SIZE = 18;
const PRINT_BORDER = 8;
const PRINT_MAX_HEIGHT = 380;
/** Room around a print so its tilt is not clipped inside the pager. */
const PRINT_INSET = 6;
const PRINT_TILT_SCALE = 0.4;
const PAGER_HEIGHT_MS = 250;
// Centre of the area name's line.
const LABEL_CENTER = lineHeights.label / 2;
const PRINT_TOP = 68;
const PRINT_KNOT_OFFSET = 24;

interface PrintsProps {
  photos: Photo[];
  width: number;
}

/** The photos of a memory as large prints: one in place, or a row to page through. */
function Prints({ photos, width }: PrintsProps): ReactElement {
  const [page, setPage] = useState(0);
  const boxes = photos.map(photo => fitPrint(photo, width - PRINT_INSET * 2, PRINT_MAX_HEIGHT, PRINT_BORDER));
  const reduceMotion = useReducedMotion();
  const heightOf = (index: number): number => boxes[index].height + PRINT_INSET * 2;
  // The pager is as tall as the print on show, so the counter and text sit right under it.
  const pagerHeight = useSharedValue(heightOf(0));
  const pagerStyle = useAnimatedStyle(() => ({ height: pagerHeight.value }));

  const showPage = (next: number): void => {
    setPage(next);
    pagerHeight.value = reduceMotion
      ? heightOf(next)
      : withTiming(heightOf(next), { duration: PAGER_HEIGHT_MS });
  };

  const renderPrint = (photo: Photo, index: number): ReactElement => (
    <View
      style={{
        width,
        height: heightOf(index),
        alignItems: 'center',
        justifyContent: 'flex-start',
        paddingTop: PRINT_INSET,
      }}
    >
      <Print
        fileName={photo.fileName}
        width={boxes[index].width}
        height={boxes[index].height}
        border={PRINT_BORDER}
        radius={3}
        tilt={tiltFor(photo.id) * PRINT_TILT_SCALE}
        accessibilityLabel={`Photo ${index + 1} of ${photos.length}`}
      />
    </View>
  );

  if (photos.length === 1) return renderPrint(photos[0], 0);
  return (
    <View>
      <Animated.View style={[{ width }, pagerStyle]}>
        <FlatList
          data={photos}
          keyExtractor={photo => photo.id}
          renderItem={({ item, index }) => renderPrint(item, index)}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          style={{ width }}
          onMomentumScrollEnd={e => showPage(Math.round(e.nativeEvent.contentOffset.x / width))}
        />
      </Animated.View>
      <AppText variant="caption" style={{ paddingTop: 10, paddingLeft: PRINT_INSET }}>
        {`${page + 1} / ${photos.length}`}
      </AppText>
    </View>
  );
}

export default function MemoryScreen(): ReactElement | null {
  const { checkinId, from } = useLocalSearchParams<{ checkinId: string; from?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const textWidth = useThreadTextWidth();
  const clock = useClock();
  const colors = useColors();
  const is24Hour = useIs24Hour();
  const [entry, setEntry] = useState<ThreadEntry | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);

  const leaving = useRef(false);
  const load = useCallback(() => {
    let cancelled = false;
    const goBack = (): void => {
      if (cancelled || leaving.current) return;
      leaving.current = true;
      router.back();
    };
    const db = getDB();
    Promise.all([getThreadEntry(db, checkinId), getPhotosForCheckins(db, [checkinId])])
      .then(([found, foundPhotos]) => {
        if (cancelled) return;
        if (found) {
          setPhotos(foundPhotos);
          setEntry(found);
        } else goBack();
      })
      .catch(goBack);
    return () => {
      cancelled = true;
    };
  }, [checkinId, router]);

  // On every focus, so coming back from an edit shows what it changed (or leaves if it was removed).
  useFocusEffect(load);

  // A removal commits as the edit screen closes, which can land after this screen has focus again.
  const checkins = useCheckinStore(s => s.todayCheckins);
  const seenCheckins = useRef(checkins);
  useEffect(() => {
    if (seenCheckins.current === checkins) return;
    seenCheckins.current = checkins;
    return load();
  }, [checkins, load]);

  if (!entry) return <View style={{ flex: 1, backgroundColor: colors.linen }} />;

  const note = entry.note?.trim() ?? '';
  const done = sizeText(entry, entry.size);
  const text = note || done;
  const showDone = note !== '' && note !== done;
  const hasPhotos = photos.length > 0;
  const top = hasPhotos ? insets.top + PRINT_TOP : insets.top + 120;
  const knotTop = hasPhotos ? top + PRINT_KNOT_OFFSET : top + LABEL_CENTER;

  return (
    <View style={{ flex: 1, backgroundColor: colors.linen }}>
      <View style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          showsVerticalScrollIndicator={false}
          bounces={false}
          overScrollMode="never"
        >
          <ThreadFrame seed={`memory:${entry.id}`} knotY={knotTop} style={{ flexGrow: 1, paddingTop: top }}>
            <View
              style={{
                position: 'absolute',
                left: THREAD_X - KNOT_SIZE / 2,
                top: knotTop - KNOT_SIZE / 2,
              }}
            >
              <AreaGlyph area={entry.areaId} size={KNOT_SIZE} />
            </View>
            <View
              style={{
                paddingLeft: THREAD_TEXT_X,
                width: THREAD_TEXT_X + textWidth,
              }}
            >
              {hasPhotos ? <Prints photos={photos} width={textWidth} /> : null}
              <View style={{ paddingTop: hasPhotos ? 28 : 0 }}>
                <AppText variant="label">{entry.areaName}</AppText>
              </View>
              <AppText variant="title" style={{ paddingTop: 12 }}>
                {text}
              </AppText>
              {showDone ? (
                <AppText ink="quiet" style={{ paddingTop: 14 }}>{done}</AppText>
              ) : null}
              <AppText variant="label" style={{ paddingTop: 24 }}>
                {formatMemoryMeta(entry, clock.today, is24Hour)}
              </AppText>
            </View>
            <View style={{ height: 48 }} />
            <View style={{ marginLeft: THREAD_TEXT_X, marginTop: 'auto', marginBottom: insets.bottom + 64 }}>
              <View style={{ gap: 22 }}>
                <TextAction
                  label="Edit"
                  tone="quiet"
                  onPress={() => router.push(`/checkin/${entry.effortId}?date=${entry.logDate}` as Href)}
                />
                <TextAction label={from === 'year' ? 'Back to the year' : 'Back to the thread'} onPress={() => router.back()} />
              </View>
            </View>
          </ThreadFrame>
        </ScrollView>
      </View>
    </View>
  );
}
