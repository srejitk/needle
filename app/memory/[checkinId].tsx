import { useFocusEffect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../../src/components/AppText';
import { AreaGlyph } from '../../src/components/AreaGlyph';
import { LargePrints } from '../../src/components/LargePrints';
import { TextAction } from '../../src/components/TextAction';
import { ThreadFrame } from '../../src/components/ThreadSegment';
import { getDB } from '../../src/db/client';
import { getThreadEntry } from '../../src/db/queries/checkins';
import { getPhotosForCheckins } from '../../src/db/queries/photos';
import type { Photo, ThreadEntry } from '../../src/db/types';
import { useClock } from '../../src/hooks/useClock';
import { useThreadTextWidth } from '../../src/hooks/useThreadTextWidth';
import { sizeText } from '../../src/logic/sizes';
import { formatMemoryMeta } from '../../src/logic/thread';
import { useCheckinStore } from '../../src/store/useCheckinStore';
import { useIs24Hour } from '../../src/time/useTimeFormat';
import { lineHeights } from '../../src/theme/tokens';
import { useColors } from '../../src/theme/useTheme';
import { THREAD_TEXT_X, THREAD_X } from '../../src/theme/thread';

const KNOT_SIZE = 18;
// Centre of the area name's line.
const LABEL_CENTER = lineHeights.label / 2;
const PRINT_TOP = 68;
const PRINT_KNOT_OFFSET = 24;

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
              {hasPhotos ? <LargePrints photos={photos} width={textWidth} /> : null}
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
