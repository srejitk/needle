import type { ReactElement, Ref } from 'react';
import Svg, { Circle, G, Path, Rect, Text } from 'react-native-svg';
import { threadDrift, type PosterLayout } from '../logic/yearStrip';
import { fontFamilies } from '../theme/tokens';
import { useColors } from '../theme/useTheme';
import { GlyphShape } from './AreaGlyph';

/** The poster is drawn on this grid and scaled to wherever it is shown or saved. */
export const POSTER = { width: 360, height: 640 } as const;

const LEFT = 30;
const TRACK_X = 74;
const TITLE_Y = 92;
const ROWS_TOP = 122;
const ROWS_BOTTOM = 588;
const ROW_MAX = 60;
const TRACK_WIDTH = 260;
const GLYPH_MAX = 14;
/** Most knots on one day. */
const MOST_AREAS = 4;
/** How deep the thread wanders here, next to the strip's. */
const DEPTH = 0.35;

interface Props {
  year: number;
  layout: PosterLayout;
  days: number;
  width: number;
  svgRef?: Ref<Svg>;
}

/** The whole year at once: a thread for each month, and a knot for everything on it. Shapes only, no words of theirs. */
export function YearPoster({ year, layout, days, width, svgRef }: Props): ReactElement {
  const colors = useColors();
  const { across, rows } = layout;
  const pitch = Math.min(ROW_MAX, (ROWS_BOTTOM - ROWS_TOP) / Math.max(1, rows.length));
  // A short thread sits in the middle of its picture.
  const top = ROWS_TOP + (ROWS_BOTTOM - ROWS_TOP - pitch * rows.length) / 2;
  const dayWidth = TRACK_WIDTH / across;
  const glyph = Math.min(GLYPH_MAX, dayWidth * 0.92, (pitch * 0.92) / MOST_AREAS);
  const xOf = (place: number): number => dayWidth * (place - 0.5);
  const count = days === 1 ? 'One day, on one thread' : `${days} days, on one thread`;
  return (
    <Svg
      ref={svgRef}
      width={width}
      height={(width * POSTER.height) / POSTER.width}
      viewBox={`0 0 ${POSTER.width} ${POSTER.height}`}
      accessibilityRole="image"
      accessibilityLabel={`Your ${year} as a picture. ${count}.`}
    >
      <Rect x={0} y={0} width={POSTER.width} height={POSTER.height} fill={colors.linen} />
      <Text x={LEFT - 3} y={TITLE_Y} fill={colors.stone} fontFamily={fontFamilies.display} fontSize={64}>
        {String(year)}
      </Text>
      {rows.map((row, i) => {
        const y = top + pitch * (i + 0.5);
        const yAt = (x: number): number => y + threadDrift(x, TRACK_WIDTH, row.key) * DEPTH;
        return (
          <G key={row.key}>
            <Text x={LEFT} y={y + 3.5} fill={colors.quiet} fontFamily={fontFamilies.ui} fontSize={10}>
              {row.label.slice(0, 3)}
            </Text>
            <Path
              d={pathThrough(xOf(row.from), xOf(row.to), yAt)}
              fill="none"
              stroke={colors.thread}
              strokeWidth={1}
              strokeLinecap="round"
            />
            {row.days.map(({ place, areas }) =>
              areas.length === 0 ? (
                <Circle key={place} cx={TRACK_X + xOf(place)} cy={yAt(xOf(place))} r={glyph * 0.32} fill={colors.linen} stroke={colors.quiet} strokeWidth={1} />
              ) : (
                areas.map((area, k) => (
                  <G
                    key={`${place}:${area}`}
                    x={TRACK_X + xOf(place) - glyph / 2}
                    y={yAt(xOf(place)) - glyph / 2 + (k - (areas.length - 1) / 2) * glyph}
                    scale={glyph / 18}
                  >
                    <GlyphShape area={area} paint={{ fill: colors[area] }} />
                  </G>
                ))
              ),
            )}
          </G>
        );
      })}
      <Text x={LEFT} y={616} fill={colors.quiet} fontFamily={fontFamilies.ui} fontSize={10}>
        {count}
      </Text>
      <Text x={POSTER.width - LEFT} y={616} textAnchor="end" fill={colors.quiet} fontFamily={fontFamilies.ui} fontSize={10}>
        Needle
      </Text>
    </Svg>
  );
}

/** The thread along one row, `yAt` giving its height at each step. */
function pathThrough(from: number, to: number, yAt: (x: number) => number): string {
  const points: string[] = [];
  for (let x = from; x < to; x += 4) points.push(`${(TRACK_X + x).toFixed(1)} ${yAt(x).toFixed(2)}`);
  points.push(`${(TRACK_X + to).toFixed(1)} ${yAt(to).toFixed(2)}`);
  return `M${points.join('L')}`;
}
