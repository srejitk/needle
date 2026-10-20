import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState, type ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../../src/components/AppText';
import { AreaGlyph } from '../../src/components/AreaGlyph';
import { AreaLabel } from '../../src/components/AreaLabel';
import { ThreadFrame } from '../../src/components/ThreadSegment';
import { getDB } from '../../src/db/client';
import { getThreadEntry } from '../../src/db/queries/checkins';
import type { ThreadEntry } from '../../src/db/types';
import { useClock } from '../../src/hooks/useClock';
import { useThreadTextWidth } from '../../src/hooks/useThreadTextWidth';
import { sizeText } from '../../src/logic/sizes';
import { formatMemoryMeta } from '../../src/logic/thread';
import { colors, fontFamilies, typeScale } from '../../src/theme/tokens';
import { THREAD_TEXT_X, THREAD_X } from '../../src/theme/thread';

const FADE_MS = 400;
const KNOT_SIZE = 18;
const LABEL_CENTER = 9;

const memoryTextStyle = { ...typeScale.display, fontSize: 28, lineHeight: 36 } as const;
const quietLineStyle = { ...typeScale.body, fontSize: 17, lineHeight: 25, color: colors.fog } as const;

export default function MemoryScreen(): ReactElement | null {
  const { checkinId } = useLocalSearchParams<{ checkinId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const textWidth = useThreadTextWidth();
  const clock = useClock();
  const reduceMotion = useReducedMotion();
  const [entry, setEntry] = useState<ThreadEntry | null>(null);

  useEffect(() => {
    let cancelled = false;
    getThreadEntry(getDB(), checkinId)
      .then(found => {
        if (cancelled) return;
        if (found) setEntry(found);
        else router.back();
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
  const top = insets.top + 120;

  return (
    <View style={{ flex: 1, backgroundColor: colors.linen }}>
      <Animated.View entering={reduceMotion ? undefined : FadeIn.duration(FADE_MS)} style={{ flex: 1 }}>
        <ThreadFrame seed={`memory:${entry.id}`} style={{ flex: 1, paddingTop: top }}>
          <View
            style={{
              position: 'absolute',
              left: THREAD_X - KNOT_SIZE / 2,
              top: top + LABEL_CENTER - KNOT_SIZE / 2,
            }}
          >
            <AreaGlyph area={entry.areaId} size={KNOT_SIZE} />
          </View>
          <View style={{ paddingLeft: THREAD_TEXT_X, width: THREAD_TEXT_X + textWidth }}>
            <AreaLabel area={entry.areaId} name={entry.areaName} />
            <AppText style={{ ...memoryTextStyle, paddingTop: 12 }}>{text}</AppText>
            {showDone ? <AppText style={{ ...quietLineStyle, paddingTop: 14 }}>{done}</AppText> : null}
            <AppText variant="label" style={{ paddingTop: 24 }}>
              {formatMemoryMeta(entry, clock.today)}
            </AppText>
          </View>
          <View style={{ flex: 1 }} />
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            hitSlop={16}
            style={{ marginLeft: THREAD_TEXT_X, marginBottom: insets.bottom + 64, alignSelf: 'flex-start' }}
          >
            <View style={{ borderBottomWidth: 1, borderBottomColor: colors.stone, paddingBottom: 2 }}>
              <AppText style={{ fontFamily: fontFamilies.display, fontSize: 20, lineHeight: 26, color: colors.stone }}>
                Back to the thread
              </AppText>
            </View>
          </Pressable>
        </ThreadFrame>
      </Animated.View>
    </View>
  );
}
