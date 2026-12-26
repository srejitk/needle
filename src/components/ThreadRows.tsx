import type { ReactElement, ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import type { Photo, PhotoFile, ThreadEntry } from '../db/types';
import { useThreadTextWidth } from '../hooks/useThreadTextWidth';
import { extraCount, tiltFor } from '../logic/photos';
import { entryText, type ChapterItem, type NoteItem } from '../logic/thread';
import { lineHeights } from '../theme/tokens';
import { useColors } from '../theme/useTheme';
import { THREAD_TEXT_X, THREAD_X } from '../theme/thread';
import { AppText } from './AppText';
import { AreaGlyph } from './AreaGlyph';
import { Print } from './Print';
import { PressableFade } from './PressableFade';
import { TextAction } from './TextAction';
import { ThreadFrame } from './ThreadSegment';

const FADE_MS = 300;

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
  /** Opens the day, to change it or add to it. */
  onPress: (day: string) => void;
}

// The tick sits at the middle of the chapter title line.
const TICK_OFFSET = lineHeights.display / 2;

export function ChapterRow({ chapter, paddingTop, threadFromTick = false, onPress }: ChapterRowProps): ReactElement {
  const colors = useColors();
  return (
    <FadeRow>
      <ThreadFrame seed={chapter.key} top={threadFromTick ? paddingTop + TICK_OFFSET : 0}>
        <View style={{ paddingTop }}>
          <Svg
            width={22}
            height={2}
            style={{
              position: 'absolute',
              left: THREAD_X - 11,
              top: paddingTop + TICK_OFFSET - 1,
            }}
          >
            <Path d="M1 1H21" stroke={colors.thread} strokeWidth={1.5} strokeLinecap="round" />
          </Svg>
          <PressableFade
            onPress={() => onPress(chapter.day)}
            accessibilityRole="button"
            accessibilityLabel={`${chapter.title}, ${chapter.date}`}
            accessibilityHint={chapter.quiet ? 'Opens it, to add something' : 'Opens this day, to change or add to it'}
            style={{
              flexDirection: 'row',
              alignItems: 'baseline',
              // At large text sizes the date drops below the day, rather than cutting it short.
              flexWrap: 'wrap',
              columnGap: 12,
              paddingLeft: THREAD_TEXT_X,
              paddingRight: 8,
            }}
          >
            <AppText variant="display">
              {chapter.title}
            </AppText>
            {/* One group, so on a narrow phone they drop below the day together. */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12 }}>
              <AppText variant="caption">{chapter.date}</AppText>
              <AppText variant="caption" style={{ textDecorationLine: 'underline' }}>
                {chapter.quiet ? 'Add' : 'Edit'}
              </AppText>
            </View>
          </PressableFade>
          {chapter.quiet === 'one' ? (
            <AppText variant="label" style={{ paddingLeft: THREAD_TEXT_X, paddingTop: 18 }}>
              A quiet day.
            </AppText>
          ) : null}
        </View>
      </ThreadFrame>
    </FadeRow>
  );
}

const PRINT_WIDTH = 132;
const PRINT_HEIGHT = 96;
const PRINT_BORDER = 6;
const PRINT_GAP = 14;

/** The first of some photos as a small print, and how many more there are. */
function HungPrint({ photos }: { photos: PhotoFile[] }): ReactElement {
  const [first] = photos;
  const extra = extraCount(photos.length);
  return (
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
      />
      {extra > 0 ? <AppText variant="caption">{`+${extra}`}</AppText> : null}
    </View>
  );
}

function photosLabel(count: number): string {
  return count === 0 ? '' : count === 1 ? 'a photo' : `${count} photos`;
}

/** A day's own words and photos, above its knots. They tie none of their own. */
export function NoteRow({ note, onPress }: { note: NoteItem; onPress: (day: string) => void }): ReactElement {
  const textWidth = useThreadTextWidth();
  return (
    <FadeRow>
      <ThreadFrame seed={note.key}>
        <PressableFade
          onPress={() => onPress(note.day)}
          accessibilityRole="button"
          accessibilityLabel={[note.text, photosLabel(note.photos.length)].filter(Boolean).join(', with ')}
          accessibilityHint="Opens what you kept that day"
          style={{ paddingTop: 22 }}
        >
          {note.text ? (
            <AppText
              variant="smallItalic"
              ink="stone"
              style={{ paddingLeft: THREAD_TEXT_X, width: THREAD_TEXT_X + textWidth }}
            >
              {note.text}
            </AppText>
          ) : null}
          {note.photos.length > 0 ? <HungPrint photos={note.photos} /> : null}
        </PressableFade>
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
// Middle of the text block: the area label, the gap and the first entry line, less 1dp.
const GLYPH_CENTER = (lineHeights.label + 3 + lineHeights.body) / 2 - 1;

function entryLabel(areaName: string, text: string, photoCount: number): string {
  return [`${areaName}: ${text}`, photosLabel(photoCount)].filter(Boolean).join(', with ');
}

export function EntryRow({ entry, photos, paddingTop, onPress }: EntryRowProps): ReactElement {
  const textWidth = useThreadTextWidth();
  const text = entryText(entry);
  return (
    <FadeRow>
      <ThreadFrame seed={entry.id} knotY={paddingTop + GLYPH_CENTER}>
        <View>
          <PressableFade
            onPress={() => onPress(entry)}
            accessibilityRole="button"
            accessibilityLabel={entryLabel(entry.areaName, text, photos?.length ?? 0)}
            accessibilityHint="Opens this memory"
            style={{ paddingTop }}
          >
            <View
              style={{
                paddingLeft: THREAD_TEXT_X,
                width: THREAD_TEXT_X + textWidth,
                gap: 3,
              }}
            >
              <AppText variant="label">{entry.areaName}</AppText>
              <AppText variant="body">{text}</AppText>
            </View>
            {photos && photos.length > 0 ? <HungPrint photos={photos} /> : null}
          </PressableFade>
          {/* Outside the pressable, so the thread never shows through the glyph while pressed. */}
          <View
            pointerEvents="none"
            accessible={false}
            importantForAccessibility="no-hide-descendants"
            style={{
              position: 'absolute',
              left: THREAD_X - GLYPH_SIZE / 2,
              top: paddingTop + GLYPH_CENTER - GLYPH_SIZE / 2,
            }}
          >
            <AreaGlyph area={entry.areaId} size={GLYPH_SIZE} />
          </View>
        </View>
      </ThreadFrame>
    </FadeRow>
  );
}

const EMPTY_HEIGHT = 330;
const EMPTY_TOP = 66;
const KNOT_CENTER = 16;

/** Z4: today, and nothing has been tied yet. A hollow knot and a thread that fades out. */
export function EmptyRow(): ReactElement {
  const colors = useColors();
  return (
    <FadeRow>
      <ThreadFrame seed="empty" fadeOut>
        <View style={{ height: EMPTY_HEIGHT, paddingTop: EMPTY_TOP }}>
          <Svg
            width={16}
            height={16}
            style={{
              position: 'absolute',
              left: THREAD_X - 8,
              top: EMPTY_TOP + KNOT_CENTER - 8,
            }}
          >
            <Circle cx={8} cy={8} r={5.6} fill={colors.linen} stroke={colors.knotStroke} strokeWidth={1.4} />
          </Svg>
          <View style={{ paddingLeft: THREAD_TEXT_X, paddingRight: 8, gap: 14 }}>
            <AppText variant="title">Your thread starts here.</AppText>
            <AppText variant="label" style={{ maxWidth: 296 }}>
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
          <AppText variant="label" style={{ paddingLeft: THREAD_TEXT_X }}>
            Still open.
          </AppText>
        </View>
      </ThreadFrame>
    </FadeRow>
  );
}

/** One quiet line between today and the days before, when the past week is missing something. */
export function ForgotRow({ onPress }: { onPress: () => void }): ReactElement {
  return (
    <FadeRow>
      <ThreadFrame seed="forgot">
        <View style={{ paddingTop: 18, paddingLeft: THREAD_TEXT_X }}>
          <TextAction label="Forgot one? Add it" onPress={onPress} tone="quiet" />
        </View>
      </ThreadFrame>
    </FadeRow>
  );
}

interface YearRowProps {
  year: number;
  paddingTop: number;
  onPress: (year: number) => void;
}

/** Around New Year, the way into the year's carousel, above everything else. */
export function YearRow({ year, paddingTop, onPress }: YearRowProps): ReactElement {
  return (
    <FadeRow>
      <ThreadFrame seed={`year:${year}`} top={paddingTop}>
        <View style={{ paddingTop, paddingLeft: THREAD_TEXT_X, paddingRight: 8 }}>
          <AppText variant="lead">{`Your ${year}, in moments`}</AppText>
          <View style={{ paddingTop: 10 }}>
            <TextAction label="Look through it" onPress={() => onPress(year)} accessibilityHint="Opens the year as a carousel" />
          </View>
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
        <View
          style={{
            height: END_TAIL + 32 + lineHeights.label,
            paddingTop: END_TAIL + 32,
            alignItems: 'center',
          }}
        >
          <AppText variant="label">The beginning.</AppText>
        </View>
      </ThreadFrame>
    </FadeRow>
  );
}
