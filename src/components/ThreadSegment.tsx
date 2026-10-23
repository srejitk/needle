import { useState, type ReactElement, type ReactNode } from 'react';
import { PixelRatio, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { buildThreadPath } from '../logic/threadPath';
import { THREAD_X } from '../theme/thread';

interface Props {
  /** Seeds the sway, so a row always draws the same wave. */
  seed: string;
  /** Fade the thread away towards the bottom (an open end). */
  fadeOut?: boolean;
  /** Start the thread this far below the top of the row. */
  top?: number;
  /** Where a knot sits on this row (row coordinates). The thread stays straight past it. */
  knotY?: number;
}

const SWAY = 4;
// Opaque on purpose: stone at 35% over linen. Row segments overlap by a pixel at the
// joins, and translucent strokes would show darker where they overlap.
export const THREAD_COLOR = '#B3B3B1';
const THREAD_MID_COLOR = '#CFCDCA';
const THREAD_END_COLOR = '#F4F1EC';

/** A small deterministic hash of the seed to a sway between -SWAY and SWAY. */
export function swayFor(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % (SWAY * 2 + 1)) - SWAY;
}

interface SegmentProps extends Props {
  height: number;
}

/**
 * One row's piece of the thread. It starts and ends on the centre line with a
 * vertical tangent, so neighbouring rows join into one continuous thread.
 */
function ThreadSegment({ seed, fadeOut = false, top = 0, knotY, height }: SegmentProps): ReactElement {
  const { width } = useWindowDimensions();
  const x = THREAD_X;
  const h = Math.max(PixelRatio.roundToNearestPixel(height) - top, 1);
  const overlap = fadeOut ? 0 : 1;
  // A short piece (the tail under a tick, or what is left below a knot) stays straight.
  const d = buildThreadPath(x, h, swayFor(seed), overlap, knotY === undefined ? undefined : knotY - top);
  const gradientId = `fade-${seed}`;

  return (
    <Svg
      width={width}
      height={h + overlap}
      style={{ position: 'absolute', left: 0, top }}
      pointerEvents="none"
    >
      {fadeOut ? (
        <Defs>
          <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={THREAD_COLOR} />
            <Stop offset="0.45" stopColor={THREAD_MID_COLOR} />
            <Stop offset="1" stopColor={THREAD_END_COLOR} />
          </LinearGradient>
        </Defs>
      ) : null}
      <Path
        d={d}
        fill="none"
        stroke={fadeOut ? `url(#${gradientId})` : THREAD_COLOR}
        strokeWidth={1.5}
        strokeLinecap="butt"
      />
    </Svg>
  );
}

interface FrameProps extends Props {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** A row with its piece of the thread drawn behind it, sized to the row. */
export function ThreadFrame({ children, style, ...segment }: FrameProps): ReactElement {
  const [height, setHeight] = useState(0);
  return (
    <View style={style} onLayout={e => setHeight(e.nativeEvent.layout.height)}>
      {height > 0 ? <ThreadSegment {...segment} height={height} /> : null}
      {children}
    </View>
  );
}
