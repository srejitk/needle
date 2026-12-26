import { memo, type ReactElement } from 'react';
import { View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import type { PhotoFile } from '../db/types';
import type { Moment } from '../logic/yearReview';
import { arrangePrints, threadDrift, threadPathAcross, type MonthStrip } from '../logic/yearStrip';
import { useColors } from '../theme/useTheme';
import { AppText } from './AppText';
import { AreaGlyph } from './AreaGlyph';
import { STRIP_FONT_SCALE, ScatteredPrints, YearMoment } from './YearMoment';

const KNOT = 16;
const DOT = 3;

interface MonthProps {
  strip: MonthStrip;
  height: number;
  /** The middle line of the thread. */
  threadY: number;
  swing: SharedValue<number>;
  onPress: (moment: Moment) => void;
}

/** One month's stretch of the strip: its name, its moments, and a knot for every day that had anything. */
export const MonthPage = memo(function MonthPage({ strip, height, threadY, swing, onPress }: MonthProps): ReactElement {
  const colors = useColors();
  const { month, width, placed, dots } = strip;
  const yAt = (x: number): number => threadY + threadDrift(x, width, month.key);
  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
        <Path d={threadPathAcross(width, month.key, threadY)} fill="none" stroke={colors.thread} strokeWidth={1.5} />
        {placed.map(p => {
          const y = yAt(p.knotX);
          return (
            <Path
              key={p.moment.key}
              d={`M${p.knotX} ${y}V${p.lane === 'below' ? y + p.stem : y - p.stem}`}
              stroke={colors.thread}
              strokeWidth={1}
            />
          );
        })}
        {dots.map(d => (
          <Circle
            key={d.key}
            cx={d.x}
            cy={yAt(d.x)}
            r={DOT}
            fill={d.areaId ? colors[d.areaId] : colors.linen}
            stroke={d.areaId ? undefined : colors.quiet}
          />
        ))}
        {placed.map(p =>
          p.moment.entry ? null : (
            <Circle
              key={p.moment.key}
              cx={p.knotX}
              cy={yAt(p.knotX)}
              r={5}
              fill={colors.linen}
              stroke={colors.quiet}
              strokeWidth={1.4}
            />
          ),
        )}
      </Svg>
      <View style={{ position: 'absolute', left: 28, bottom: height - threadY + 12 }}>
        <AppText variant="figure" accessibilityRole="header" maxFontSizeMultiplier={STRIP_FONT_SCALE}>
          {month.name}
        </AppText>
      </View>
      {placed.map(p => (
        <YearMoment
          key={p.moment.key}
          placed={p}
          height={height}
          threadY={yAt(p.knotX)}
          swing={swing}
          onPress={onPress}
        />
      ))}
      {placed.map(p =>
        p.moment.entry ? (
          <View
            key={p.moment.key}
            pointerEvents="none"
            accessible={false}
            importantForAccessibility="no-hide-descendants"
            style={{ position: 'absolute', left: p.knotX - KNOT / 2, top: yAt(p.knotX) - KNOT / 2 }}
          >
            <AreaGlyph area={p.moment.entry.areaId} size={KNOT} />
          </View>
        ) : null,
      )}
    </View>
  );
});

interface CoverProps {
  width: number;
  height: number;
  threadY: number;
  year: number;
  days: number;
  photos: PhotoFile[];
}

const COVER_LEFT = 36;
const COVER_STEM = 26;

/** Where the thread begins: the year, how many days are on it, and a few of its photos. */
export function CoverPage({ width, height, threadY, year, days, photos }: CoverProps): ReactElement {
  const colors = useColors();
  const seed = `cover:${year}`;
  const knotX = COVER_LEFT + 90;
  const knotY = threadY + threadDrift(knotX, width, seed);
  const prints =
    photos.length > 0
      ? arrangePrints(photos, width - COVER_LEFT * 2, Math.min(260, height - threadY - COVER_STEM - 24))
      : null;
  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
        <Path
          d={threadPathAcross(width, seed, threadY, COVER_LEFT)}
          fill="none"
          stroke={colors.thread}
          strokeWidth={1.5}
          strokeLinecap="round"
        />
        {prints ? <Path d={`M${knotX} ${knotY}V${threadY + COVER_STEM}`} stroke={colors.thread} strokeWidth={1} /> : null}
        <Circle
          cx={COVER_LEFT}
          cy={threadY + threadDrift(COVER_LEFT, width, seed)}
          r={5}
          fill={colors.linen}
          stroke={colors.quiet}
          strokeWidth={1.4}
        />
      </Svg>
      <View style={{ position: 'absolute', left: COVER_LEFT, right: 8, bottom: height - threadY + 28 }}>
        <AppText variant="year" accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1}>
          {year}
        </AppText>
        <AppText variant="lead" maxFontSizeMultiplier={STRIP_FONT_SCALE} style={{ paddingLeft: 6 }}>
          {days === 1 ? 'One day, on one thread.' : `${days} days, on one thread.`}
        </AppText>
      </View>
      {prints ? (
        <View style={{ position: 'absolute', left: COVER_LEFT, top: threadY + COVER_STEM }}>
          <ScatteredPrints photos={photos} boxes={prints.boxes} width={prints.size.width} height={prints.size.height} />
        </View>
      ) : null}
    </View>
  );
}
