import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState, type ReactElement } from 'react';
import { FlatList, Pressable, ScrollView, View } from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../../src/components/AppText';
import { AreaGlyph } from '../../src/components/AreaGlyph';
import { AreaLabel } from '../../src/components/AreaLabel';
import { Print } from '../../src/components/Print';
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
import { colors, fontFamilies, typeScale } from '../../src/theme/tokens';
import { THREAD_TEXT_X, THREAD_X } from '../../src/theme/thread';

const FADE_MS = 400;
const KNOT_SIZE = 18;
const PRINT_BORDER = 8;
const PRINT_MAX_HEIGHT = 380;
/** Room around a print so its tilt is not clipped inside the pager. */
const PRINT_INSET = 6;
const PRINT_TILT_SCALE = 0.4;
const PAGER_HEIGHT_MS = 250;
const LABEL_CENTER = 9;
const PRINT_TOP = 68;
const PRINT_KNOT_OFFSET = 24;

const memoryTextStyle = {
  ...typeScale.display,
  fontSize: 28,
  lineHeight: 36,
} as const;
const quietLineStyle = {
  ...typeScale.body,
  fontSize: 17,
  lineHeight: 25,
  color: colors.fog,
} as const;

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
      <AppText variant="label" style={{ paddingTop: 10, paddingLeft: PRINT_INSET }}>
        {`${page + 1} / ${photos.length}`}
      </AppText>
    </View>
  );
}

export default function MemoryScreen(): ReactElement | null {
  const { checkinId } = useLocalSearchParams<{ checkinId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const textWidth = useThreadTextWidth();
  const clock = useClock();
  const reduceMotion = useReducedMotion();
  const [entry, setEntry] = useState<ThreadEntry | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);

  useEffect(() => {
    let cancelled = false;
    const db = getDB();
    Promise.all([getThreadEntry(db, checkinId), getPhotosForCheckins(db, [checkinId])])
      .then(([found, foundPhotos]) => {
        if (cancelled) return;
        if (found) {
          setPhotos(foundPhotos);
          setEntry(found);
        } else router.back();
      })
      .catch(() => {
        if (!cancelled) router.back();
      });
    return () => {
      cancelled = true;
    };
  }, [checkinId, router]);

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
      <Animated.View entering={reduceMotion ? undefined : FadeIn.duration(FADE_MS)} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          showsVerticalScrollIndicator={false}
          bounces={false}
          overScrollMode="never"
        >
          <ThreadFrame seed={`memory:${entry.id}`} style={{ flexGrow: 1, paddingTop: top }}>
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
                <AreaLabel area={entry.areaId} name={entry.areaName} />
              </View>
              <AppText style={{ ...memoryTextStyle, paddingTop: 12 }}>{text}</AppText>
              {showDone ? <AppText style={{ ...quietLineStyle, paddingTop: 14 }}>{done}</AppText> : null}
              <AppText variant="label" style={{ paddingTop: 24 }}>
                {formatMemoryMeta(entry, clock.today)}
              </AppText>
            </View>
            <View style={{ height: 48 }} />
            <Pressable
              onPress={() => router.back()}
              accessibilityRole="button"
              hitSlop={16}
              style={{
                marginLeft: THREAD_TEXT_X,
                marginTop: 'auto',
                marginBottom: insets.bottom + 64,
                alignSelf: 'flex-start',
              }}
            >
              <View
                style={{
                  borderBottomWidth: 1,
                  borderBottomColor: colors.stone,
                  paddingBottom: 2,
                }}
              >
                <AppText
                  style={{
                    fontFamily: fontFamilies.display,
                    fontSize: 20,
                    lineHeight: 26,
                    color: colors.stone,
                  }}
                >
                  Back to the thread
                </AppText>
              </View>
            </Pressable>
          </ThreadFrame>
        </ScrollView>
      </Animated.View>
    </View>
  );
}
