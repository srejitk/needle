import type { ReactElement, ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import type { Photo, ThreadEntry } from '../db/types';
import { useThreadTextWidth } from '../hooks/useThreadTextWidth';
import { extraCount, tiltFor } from '../logic/photos';
import { entryText, type ChapterItem } from '../logic/thread';
import { colors, fontFamilies, typeScale } from '../theme/tokens';
import { THREAD_TEXT_X, THREAD_X } from '../theme/thread';
import { AppText } from './AppText';
import { AreaGlyph } from './AreaGlyph';
import { Print } from './Print';
import { THREAD_COLOR, ThreadFrame } from './ThreadSegment';

const FADE_MS = 300;

const titleStyle = {
  fontFamily: fontFamilies.display,
  fontSize: 32,
  lineHeight: 38,
  color: colors.stone,
} as const;

const dateStyle = { fontSize: 13, lineHeight: 16 } as const;
const entryTextStyle = { ...typeScale.body, fontSize: 19, lineHeight: 27 } as const;
const quietStyle = { fontSize: 14, lineHeight: 18 } as const;

/** Fades a row in as it mounts (not at all with reduced motion). */
function FadeRow({ children }: { children: ReactNode }): ReactElement {
  const reduceMotion = useReducedMotion();
  return <Animated.View entering={reduceMotion ? undefined : FadeIn.duration(FADE_MS)}>{children}</Animated.View>;
}

interface ChapterRowProps {
  chapter: ChapterItem;
  paddingTop: number;
  /** Start the thread at the tick, not the top of the row (the first chapter of an empty thread). */
  threadFromTick?: boolean;
}

const TICK_OFFSET = 19;

export function ChapterRow({ chapter, paddingTop, threadFromTick = false }: ChapterRowProps): ReactElement {
  return (
    <FadeRow>
      <ThreadFrame seed={chapter.key} top={threadFromTick ? paddingTop + TICK_OFFSET : 0}>
        <View style={{ paddingTop }}>
          <Svg
            width={22}
            height={2}
            style={{ position: 'absolute', left: THREAD_X - 11, top: paddingTop + TICK_OFFSET - 1 }}
          >
            <Path d="M1 1H21" stroke={THREAD_COLOR} strokeWidth={1.5} strokeLinecap="round" />
          </Svg>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 12, paddingLeft: THREAD_TEXT_X }}>
            <AppText style={{ ...titleStyle, flexShrink: 1 }} numberOfLines={1}>
              {chapter.title}
            </AppText>
            <AppText variant="label" style={{ ...dateStyle, flexShrink: 0 }} numberOfLines={1}>
              {chapter.date}
            </AppText>
          </View>
          {chapter.quiet === 'one' ? (
            <AppText variant="label" style={{ ...quietStyle, paddingLeft: THREAD_TEXT_X, paddingTop: 18 }}>
              A quiet day.
            </AppText>
          ) : null}
        </View>
      </ThreadFrame>
    </FadeRow>
  );
}

interface EntryRowProps {
  entry: ThreadEntry;
  /** The entry's photos, in order; the first hangs under the text as a print. */
  photos?: Photo[];
  paddingTop: number;
  onPress: (entry: ThreadEntry) => void;
}

const GLYPH_SIZE = 18;
const GLYPH_CENTER = 22;
const PRINT_WIDTH = 132;
const PRINT_HEIGHT = 96;
const PRINT_BORDER = 6;
const PRINT_GAP = 14;

export function EntryRow({ entry, photos, paddingTop, onPress }: EntryRowProps): ReactElement {
  const textWidth = useThreadTextWidth();
  const text = entryText(entry);
  const first = photos?.[0];
  const extra = extraCount(photos?.length ?? 0);
  return (
    <FadeRow>
      <ThreadFrame seed={entry.id}>
        <Pressable
          onPress={() => onPress(entry)}
          accessibilityRole="button"
          accessibilityLabel={`${entry.areaName}. ${text}`}
          style={{ paddingTop }}
        >
          <View
            style={{
              position: 'absolute',
              left: THREAD_X - GLYPH_SIZE / 2,
              top: paddingTop + GLYPH_CENTER - GLYPH_SIZE / 2,
            }}
          >
            <AreaGlyph area={entry.areaId} size={GLYPH_SIZE} />
          </View>
          <View style={{ paddingLeft: THREAD_TEXT_X, width: THREAD_TEXT_X + textWidth, gap: 3 }}>
            <AppText variant="label">{entry.areaName}</AppText>
            <AppText style={entryTextStyle}>{text}</AppText>
          </View>
          {first ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 18,
                paddingTop: PRINT_GAP,
                paddingBottom: 4,
                paddingLeft: THREAD_TEXT_X + 4,
              }}
            >
              <Print
                fileName={first.thumbName}
                width={PRINT_WIDTH}
                height={PRINT_HEIGHT}
                border={PRINT_BORDER}
                radius={2}
                tilt={tiltFor(first.id)}
                accessibilityLabel="Photo"
              />
              {extra > 0 ? <AppText variant="label">{`+${extra}`}</AppText> : null}
            </View>
          ) : null}
        </Pressable>
      </ThreadFrame>
    </FadeRow>
  );
}

const EMPTY_HEIGHT = 330;
const EMPTY_TOP = 66;
const KNOT_CENTER = 16;

/** Z4: today, and nothing has been tied yet. A hollow knot and a thread that fades out. */
export function EmptyRow(): ReactElement {
  return (
    <FadeRow>
      <ThreadFrame seed="empty" fadeOut>
        <View style={{ height: EMPTY_HEIGHT, paddingTop: EMPTY_TOP }}>
          <Svg
            width={16}
            height={16}
            style={{ position: 'absolute', left: THREAD_X - 8, top: EMPTY_TOP + KNOT_CENTER - 8 }}
          >
            <Circle cx={8} cy={8} r={5.6} fill={colors.linen} stroke="rgba(58, 63, 68, 0.55)" strokeWidth={1.4} />
          </Svg>
          <View style={{ paddingLeft: THREAD_TEXT_X, paddingRight: 8, gap: 14 }}>
            <AppText style={{ ...typeScale.sentence, lineHeight: 38, letterSpacing: -0.26 }}>
              Your thread starts here.
            </AppText>
            <AppText variant="label" style={{ fontSize: 14, lineHeight: 21, maxWidth: 296 }}>
              Each time you move something, it ties a knot.
            </AppText>
          </View>
        </View>
      </ThreadFrame>
    </FadeRow>
  );
}

/** Today, nothing moved yet, earlier days exist. */
export function StillOpenRow(): ReactElement {
  return (
    <FadeRow>
      <ThreadFrame seed="still-open">
        <View style={{ paddingTop: 18 }}>
          <AppText variant="label" style={{ ...quietStyle, paddingLeft: THREAD_TEXT_X }}>
            Still open.
          </AppText>
        </View>
      </ThreadFrame>
    </FadeRow>
  );
}

const END_TAIL = 72;

/** The very end of the thread: it fades away above a quiet word. */
export function EndRow(): ReactElement {
  return (
    <FadeRow>
      <ThreadFrame seed="beginning" fadeOut>
        <View style={{ height: END_TAIL + 32 + 18, paddingTop: END_TAIL + 32, alignItems: 'center' }}>
          <AppText variant="label" style={{ fontSize: 14, lineHeight: 18 }}>
            The beginning.
          </AppText>
        </View>
      </ThreadFrame>
    </FadeRow>
  );
}
