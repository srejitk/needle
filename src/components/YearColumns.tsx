import { memo, type ReactElement, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useDerivedValue, useSharedValue, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import type { AreaId, Photo, ThreadEntry } from '../db/types';
import { formatDayLabel, parseLogDate } from '../logic/dates';
import { hash } from '../logic/hash';
import { entryText } from '../logic/thread';
import { isQuote, isShort, momentMeta, type DayNote, type YearColumn, type YearSummary } from '../logic/yearReview';
import { CARD_TINT, spacing, tint } from '../theme/tokens';
import { useColors } from '../theme/useTheme';
import { AppText } from './AppText';
import { AreaGlyph } from './AreaGlyph';
import { PressableFade } from './PressableFade';
import { PrintStack } from './PrintStack';
import { TextAction } from './TextAction';

/** Half the gap between one column's cards and the next's. */
const GUTTER = 6;
const CARD_PADDING = 14;
const STRIP_HEIGHT = 32;
const MIDDLE = STRIP_HEIGHT / 2;
const SWAY = 5;
const KNOT_SIZE = 16;

/** The thread runs sideways here: level at both edges, so columns join, and straight past the knots. */
function stripPath(width: number, sway: number, starts: boolean, ends: boolean): string {
  const x = (f: number): number => Math.round(width * f);
  const wave = (from: number, a: number): string =>
    `C${x(from + 0.08)} ${MIDDLE} ${x(from + 0.09)} ${MIDDLE + a} ${x(from + 0.14)} ${MIDDLE + a} ` +
    `S${x(from + 0.2)} ${MIDDLE} ${x(from + 0.28)} ${MIDDLE}`;
  const before = starts ? `M${x(0.5)} ${MIDDLE}` : `M0 ${MIDDLE} ${wave(0, sway)}`;
  const after = ends ? `H${x(0.5)}` : `H${x(0.72)} ${wave(0.72, -sway)}`;
  return `${before} ${after}`;
}

interface StripProps {
  width: number;
  seed: string;
  areas?: AreaId[];
  starts?: boolean;
  ends?: boolean;
}

function ThreadStrip({ width, seed, areas = [], starts = false, ends = false }: StripProps): ReactElement {
  const colors = useColors();
  const sway = (hash(seed) % (SWAY * 2 + 1)) - SWAY;
  return (
    <View
      style={{ height: STRIP_HEIGHT, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={width} height={STRIP_HEIGHT} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Path d={stripPath(width, sway, starts, ends)} fill="none" stroke={colors.thread} strokeWidth={1.5} />
      </Svg>
      {areas.map(area => (
        <View key={area}>
          <AreaGlyph area={area} size={KNOT_SIZE} />
        </View>
      ))}
    </View>
  );
}

interface MomentProps {
  entry: ThreadEntry;
  photos: Photo[];
  /** Say which day it was. */
  dated: boolean;
  width: number;
  open: SharedValue<number>;
  onPress: (entry: ThreadEntry) => void;
}

/** One check-in: a card in its area's colour, or a line of handwriting. */
function Moment({ entry, photos, dated, width, open, onPress }: MomentProps): ReactElement {
  const colors = useColors();
  const text = entryText(entry);
  const meta = momentMeta(entry, dated);
  const quote = isQuote(entry, photos.length);
  const photoLabel = photos.length === 0 ? '' : photos.length === 1 ? ', with a photo' : `, with ${photos.length} photos`;
  return (
    <PressableFade
      onPress={() => onPress(entry)}
      accessibilityRole="button"
      accessibilityLabel={`${text}. ${meta}${photoLabel}`}
      accessibilityHint="Opens this memory"
      style={
        quote
          ? { paddingHorizontal: CARD_PADDING, paddingVertical: spacing.md, gap: spacing.sm }
          : {
              padding: CARD_PADDING,
              gap: spacing.xs,
              borderRadius: 14,
              backgroundColor: tint(colors[entry.areaId], colors.linen, CARD_TINT),
            }
      }
    >
      <AppText variant={quote ? 'quote' : 'body'}>{text}</AppText>
      <AppText variant="caption" ink={quote ? 'quiet' : 'stone'}>
        {meta}
      </AppText>
      {photos.length > 0 ? (
        <View style={{ paddingTop: spacing.sm }}>
          <PrintStack photos={photos} width={width - CARD_PADDING * 2} open={open} />
        </View>
      ) : null}
    </PressableFade>
  );
}

/** The person's own words for a day: always loose, as they belong to no area. */
function DayWords({ note, dated, onPress }: { note: DayNote; dated: boolean; onPress: (date: string) => void }): ReactElement {
  const day = formatDayLabel(parseLogDate(note.date));
  return (
    <PressableFade
      onPress={() => onPress(note.date)}
      accessibilityRole="button"
      accessibilityLabel={dated ? `${note.text}. ${day}` : note.text}
      accessibilityHint="Opens this day"
      style={{ paddingHorizontal: CARD_PADDING, paddingVertical: spacing.md, gap: spacing.sm }}
    >
      <AppText variant={isShort(note.text) ? 'quote' : 'smallItalic'} ink="stone">
        {note.text}
      </AppText>
      {dated ? <AppText variant="caption">{day}</AppText> : null}
    </PressableFade>
  );
}

// Where a column's cards sit in the room that is left, so neighbours step up and down.
const LEANS = [0, 0.45, 0.15, 0.7, 0.3];

interface FrameProps {
  width: number;
  bottomInset: number;
  lean: number;
  header: ReactNode;
  strip: ReactNode;
  children: ReactNode;
}

function ColumnFrame({ width, bottomInset, lean, header, strip, children }: FrameProps): ReactElement {
  return (
    <View style={{ width, flex: 1 }}>
      <View style={{ alignItems: 'center', paddingHorizontal: GUTTER, paddingBottom: spacing.sm }}>{header}</View>
      {strip}
      <ScrollView
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: GUTTER,
          paddingTop: spacing.md,
          paddingBottom: bottomInset,
          gap: spacing.sm,
        }}
      >
        <View style={{ flexGrow: lean }} />
        {children}
        <View style={{ flexGrow: 1 - lean }} />
      </ScrollView>
    </View>
  );
}

const NO_PHOTOS: Photo[] = [];

interface ColumnProps {
  column: YearColumn;
  /** Its place in the whole carousel, the opening page included. */
  index: number;
  width: number;
  bottomInset: number;
  photosByCheckin: Record<string, Photo[]>;
  scrollX: SharedValue<number>;
  reduceMotion: boolean;
  onPress: (entry: ThreadEntry) => void;
  onPressDay: (date: string) => void;
}

/** A day or a month: its name, its knots on the thread, and what is kept there. */
export const MomentColumn = memo(function MomentColumn({
  column,
  index,
  width,
  bottomInset,
  photosByCheckin,
  scrollX,
  reduceMotion,
  onPress,
  onPressDay,
}: ColumnProps): ReactElement {
  const open = useDerivedValue(() =>
    reduceMotion ? 1 : Math.max(0, 1 - Math.abs(scrollX.value / width - index)),
  );
  return (
    <ColumnFrame
      width={width}
      bottomInset={bottomInset}
      lean={LEANS[index % LEANS.length]}
      header={
        <View accessible accessibilityRole="header" style={{ alignItems: 'center' }}>
          <AppText variant="lead">{column.title}</AppText>
          <AppText variant="caption">{column.subtitle}</AppText>
        </View>
      }
      strip={<ThreadStrip width={width} seed={column.key} areas={column.areas} />}
    >
      {column.notes.map(note => (
        <DayWords key={note.date} note={note} dated={column.span === 'month'} onPress={onPressDay} />
      ))}
      {column.entries.map(entry => (
        <Moment
          key={entry.id}
          entry={entry}
          photos={photosByCheckin[entry.id] ?? NO_PHOTOS}
          dated={column.span === 'month'}
          width={width - GUTTER * 2}
          open={open}
          onPress={onPress}
        />
      ))}
    </ColumnFrame>
  );
});

interface PageProps {
  width: number;
  bottomInset: number;
}

const count = (n: number, one: string, many: string): string => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;

// Holds the place of the day and weekday, so the thread is level with the columns beside it.
function HeaderSpace(): ReactElement {
  return (
    <View style={{ opacity: 0 }} accessible={false} importantForAccessibility="no-hide-descendants">
      <AppText variant="lead"> </AppText>
      <AppText variant="caption"> </AppText>
    </View>
  );
}

interface OpeningProps extends PageProps {
  year: number;
  summary: YearSummary;
  photos: Photo[];
}

export function OpeningPage({ width, bottomInset, year, summary, photos }: OpeningProps): ReactElement {
  const open = useSharedValue(1);
  return (
    <ColumnFrame
      width={width}
      bottomInset={bottomInset}
      lean={0.4}
      header={<HeaderSpace />}
      strip={<ThreadStrip width={width} seed="opening" starts />}
    >
      <View style={{ paddingHorizontal: CARD_PADDING, gap: spacing.md }}>
        <AppText variant="figure" accessibilityRole="header">{`Your ${year}`}</AppText>
        <AppText variant="lead">
          {`${count(summary.moments, 'moment', 'moments')},\nover ${count(summary.days, 'day', 'days')}.`}
        </AppText>
        <AppText variant="label">Swipe to walk through it.</AppText>
      </View>
      {photos.length > 0 ? (
        <View style={{ paddingTop: spacing.lg }}>
          <PrintStack photos={photos} width={width - (GUTTER + CARD_PADDING) * 2} open={open} />
        </View>
      ) : null}
    </ColumnFrame>
  );
}

interface ClosingProps extends PageProps {
  year: number;
  summary: YearSummary;
  daysLeft: number;
  onRestart: () => void;
}

export function ClosingPage({ width, bottomInset, year, summary, daysLeft, onRestart }: ClosingProps): ReactElement {
  return (
    <ColumnFrame
      width={width}
      bottomInset={bottomInset}
      lean={0.4}
      header={<HeaderSpace />}
      strip={<ThreadStrip width={width} seed="closing" ends />}
    >
      <View style={{ paddingHorizontal: CARD_PADDING, gap: spacing.xl }}>
        <View style={{ gap: spacing.sm }}>
          <AppText variant="display" accessibilityRole="header">
            {daysLeft > 0 ? `${year}, so far` : `That was your ${year}.`}
          </AppText>
          {daysLeft > 0 ? <AppText variant="lead">{`${count(daysLeft, 'day', 'days')} still to come.`}</AppText> : null}
        </View>
        <View style={{ gap: spacing.md }}>
          {summary.byArea.map(area => (
            <View key={area.areaId} accessible style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
              <AreaGlyph area={area.areaId} size={KNOT_SIZE} />
              <AppText variant="body">{`${area.name}, ${count(area.moments, 'moment', 'moments')}`}</AppText>
            </View>
          ))}
        </View>
        <TextAction label="Back to the start" onPress={onRestart} />
      </View>
    </ColumnFrame>
  );
}
