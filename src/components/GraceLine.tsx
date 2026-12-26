import { useEffect, type ReactElement } from 'react';
import { View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useColors } from '../theme/useTheme';

interface Props {
  /** Colour of the draining line (the area colour). */
  color: string;
  /** Total length of the grace period. */
  durationMs: number;
  /** Date.now() at the moment the grace period began, so the line shares the commit timer\x27s start. */
  startedAt: number;
}

const LINE_HEIGHT = 1.5;

/**
 * A hairline divider that doubles as a quiet countdown: a line in the area colour drains
 * left-ward over the grace period. Linear, because it represents time. With reduced motion
 * it is just the static hairline.
 */
export function GraceLine({ color, durationMs, startedAt }: Props): ReactElement {
  const colors = useColors();
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) return;
    const remaining = Math.max(0, durationMs - (Date.now() - startedAt));
    progress.value = remaining / durationMs;
    progress.value = withTiming(0, { duration: remaining, easing: Easing.linear });
    return () => cancelAnimation(progress);
  }, [reduceMotion, durationMs, startedAt, progress]);

  const lineStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: progress.value }] }));

  return (
    <View
      accessible={false}
      importantForAccessibility='no-hide-descendants'
      style={{ height: 1, backgroundColor: colors.hairline, marginBottom: 14 }}
    >
      {reduceMotion ? null : (
        <Animated.View
          style={[
            {
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: LINE_HEIGHT,
              backgroundColor: color,
              transformOrigin: 'left',
            },
            lineStyle,
          ]}
        />
      )}
    </View>
  );
}
