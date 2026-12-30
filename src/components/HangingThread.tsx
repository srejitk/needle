import { useCallback, useEffect, useId, useRef, type ReactElement, type ReactNode } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  type FrameCallback,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import type { AreaId } from '../db/types';
import {
  SLACK,
  TIGHT,
  dragEnd,
  endAngle,
  hangingRope,
  isStill,
  nudge,
  pluck,
  pointAt,
  ropePath,
  spanGoal,
  spanningRope,
  stepRope,
  type Rope,
} from '../logic/rope';
import { useColors } from '../theme/useTheme';
import { AreaGlyph } from './AreaGlyph';
import { PressableFade } from './PressableFade';
import { tick } from './tick';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** The thread comes in from this far above the box it hangs in. */
const ABOVE = 24;
const KNOT = 18;
/** From the print, or its own knot, to the first of the days before, and from each to the next. */
const FIRST_KNOT = 30;
const NEXT_KNOT = 24;
const STEP_MS = 1000 / 60;

interface Motion {
  rope: SharedValue<Rope>;
  /** Changes the rope and lets it move until it rests again. */
  wake: () => void;
}

/** Runs the rope only while it moves, at the same speed on every screen. */
function useRope(make: () => Rope): Motion {
  const rope = useSharedValue<Rope>(make());
  const owed = useSharedValue(0);
  const frames = useRef<FrameCallback | null>(null);
  const rest = useCallback(() => {
    // It may have been touched again while this was on its way.
    if (isStill(rope.value)) frames.current?.setActive(false);
  }, [rope]);
  const callback = useFrameCallback(frame => {
    owed.value = Math.min(owed.value + (frame.timeSincePreviousFrame ?? STEP_MS), STEP_MS * 3);
    const steps = Math.floor(owed.value / STEP_MS);
    if (steps === 0) return;
    owed.value -= steps * STEP_MS;
    rope.modify(r => {
      'worklet';
      for (let i = 0; i < steps; i += 1) stepRope(r as Rope);
      return r;
    }, true);
    if (isStill(rope.value)) scheduleOnRN(rest);
  }, false);
  useEffect(() => {
    frames.current = callback;
  }, [callback]);
  const wake = useCallback(() => frames.current?.setActive(true), []);
  return { rope, wake };
}

/** A knot, `share` of the way down. */
function Knot({ rope, share, children }: { rope: SharedValue<Rope>; share: number; children: ReactNode }): ReactElement {
  const style = useAnimatedStyle(() => {
    const p = pointAt(rope.value, share);
    return { transform: [{ translateX: p.x - KNOT / 2 }, { translateY: p.y - KNOT / 2 }] };
  });
  return (
    <Animated.View
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[{ position: 'absolute', left: 0, top: 0 }, style]}
    >
      {children}
    </Animated.View>
  );
}

function RopeLine({ rope, width, height, fade = false }: { rope: SharedValue<Rope>; width: number; height: number; fade?: boolean }): ReactElement {
  const colors = useColors();
  const id = `rope${useId().replace(/\W/g, '')}`;
  const props = useAnimatedProps(() => ({ d: ropePath(rope.value) }));
  return (
    <Svg
      width={width}
      height={height + ABOVE}
      style={{ position: 'absolute', left: 0, top: -ABOVE }}
      pointerEvents="none"
    >
      {fade ? (
        <Defs>
          <LinearGradient id={id} gradientUnits="userSpaceOnUse" x1={0} y1={-ABOVE} x2={0} y2={ABOVE}>
            <Stop offset="0" stopColor={colors.thread} stopOpacity={0} />
            <Stop offset="1" stopColor={colors.thread} stopOpacity={1} />
          </LinearGradient>
        </Defs>
      ) : null}
      <G y={ABOVE}>
        <AnimatedPath animatedProps={props} fill="none" stroke={fade ? `url(#${id})` : colors.thread} strokeWidth={1.75} strokeLinecap="round" />
      </G>
    </Svg>
  );
}

interface HangingProps {
  /** How far down the print hangs. */
  length: number;
  /** The areas of the days before, tied above it, newest first. */
  before?: (AreaId | null)[];
  /** The knot that holds the print. Left out for an empty thread. */
  knot?: { area: AreaId | null };
  /** Just kept: it lands with a small swing. 'first' is the first thing ever, and may take its time. */
  landing?: 'first' | 'next' | null;
  /** What a tap on the print does. A pull on it is not a tap. */
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  children?: ReactNode;
}

/** A tap that ends a pull arrives within this long after it. */
const AFTER_PULL_MS = 250;

/** A thread from the top of the screen with something on its end. It is still until someone touches it. */
export function HangingThread({
  length,
  before = [],
  knot,
  landing = null,
  onPress,
  disabled,
  accessibilityLabel,
  accessibilityHint,
  children,
}: HangingProps): ReactElement {
  const { width } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const { rope, wake } = useRope(() => hangingRope(width, length, children !== undefined));

  useEffect(() => {
    if (!landing || reduceMotion) return;
    rope.modify(r => {
      'worklet';
      nudge(r as Rope, landing === 'first' ? 3 : 0.8);
      return r;
    }, true);
    wake();
  }, [landing, reduceMotion, rope, wake]);

  const pulling = useRef(false);
  const pullStarts = useCallback(() => {
    pulling.current = true;
    tick();
    wake();
  }, [wake]);
  const pullEnds = useCallback(() => {
    setTimeout(() => {
      pulling.current = false;
    }, AFTER_PULL_MS);
  }, []);

  const start = useSharedValue(0);
  const touch = usePanGesture({
    enabled: !reduceMotion,
    activeOffsetX: [-8, 8],
    // Up and down is for scrolling.
    failOffsetY: [-14, 14],
    onActivate: e => {
      'worklet';
      const above = e.y < length - KNOT;
      start.value = above ? 0 : 1;
      if (above) {
        const direction = e.translationX > 0 ? 1 : -1;
        rope.modify(r => {
          'worklet';
          pluck(r as Rope, e.y, direction);
          return r;
        }, true);
      }
      scheduleOnRN(pullStarts);
    },
    onUpdate: e => {
      'worklet';
      if (start.value === 0) return;
      rope.modify(r => {
        'worklet';
        dragEnd(r as Rope, e.translationX);
        return r;
      }, true);
    },
    onFinalize: () => {
      'worklet';
      rope.modify(r => {
        'worklet';
        (r as Rope).held = false;
        return r;
      }, true);
      scheduleOnRN(pullEnds);
    },
  });

  const bob = useAnimatedStyle(() => {
    const end = pointAt(rope.value, 1);
    return {
      transform: [
        { translateX: end.x - width / 2 },
        { translateY: end.y - length },
        { rotate: `${endAngle(rope.value)}deg` },
      ],
    };
  });

  return (
    <GestureDetector gesture={touch}>
      <View style={{ width, paddingTop: length, alignItems: 'center' }}>
        <RopeLine rope={rope} width={width} height={length + 60} fade />
        <Animated.View style={[{ transformOrigin: 'top' }, bob]}>
          {onPress ? (
            <PressableFade
              onPress={() => {
                if (!pulling.current) onPress();
              }}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityLabel={accessibilityLabel}
              accessibilityHint={accessibilityHint}
            >
              {children}
            </PressableFade>
          ) : (
            children
          )}
        </Animated.View>
        {before.map((area, i) => {
          const down = length - FIRST_KNOT - i * NEXT_KNOT;
          return down > KNOT / 2 ? (
            <Knot key={i} rope={rope} share={down / length}>
              <AreaGlyph area={area} size={KNOT} />
            </Knot>
          ) : null;
        })}
        {knot ? (
          <Knot rope={rope} share={1}>
            <AreaGlyph area={knot.area} size={KNOT} />
          </Knot>
        ) : null}
      </View>
    </GestureDetector>
  );
}

const SPAN_HEIGHT = 132;

/** A slow or a hard day: a thread across the screen, slack or pulled tight. */
export function SpanningThread({ hard }: { hard: boolean }): ReactElement {
  const { width } = useWindowDimensions();
  const colors = useColors();
  const reduceMotion = useReducedMotion();
  const { rope, wake } = useRope(() => spanningRope(width, hard ? TIGHT : SLACK));

  // Marking a day as hard is one of the few moments the thread moves by itself.
  useEffect(() => {
    const ratio = hard ? TIGHT : SLACK;
    if (reduceMotion) {
      rope.value = spanningRope(width, ratio);
      return;
    }
    rope.modify(r => {
      'worklet';
      const goal = spanGoal(width, ratio);
      if (Math.abs((r as Rope).goal - goal) > 0.001) {
        (r as Rope).goal = goal;
        (r as Rope).calm = 0;
      }
      return r;
    }, true);
    wake();
  }, [hard, reduceMotion, width, rope, wake]);

  const touch = usePanGesture({
    enabled: !reduceMotion,
    activeOffsetX: [-8, 8],
    failOffsetY: [-14, 14],
    onActivate: () => {
      'worklet';
      rope.modify(r => {
        'worklet';
        pluck(r as Rope, 0, 1);
        return r;
      }, true);
      scheduleOnRN(tick);
      scheduleOnRN(wake);
    },
  });

  return (
    <GestureDetector gesture={touch}>
      <View style={{ width, height: SPAN_HEIGHT }}>
        <RopeLine rope={rope} width={width} height={SPAN_HEIGHT + 60} />
        <Knot rope={rope} share={0.5}>
          <View
            style={{
              margin: 4,
              width: KNOT - 8,
              height: KNOT - 8,
              borderRadius: KNOT,
              borderWidth: 1.5,
              borderColor: hard ? colors.stone : colors.pillBorder,
              backgroundColor: hard ? colors.stone : colors.linen,
            }}
          />
        </Knot>
      </View>
    </GestureDetector>
  );
}
