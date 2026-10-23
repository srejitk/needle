import type { ReactElement } from 'react';
import { Pressable, type GestureResponderEvent, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const PRESSED_OPACITY = 0.55;
const IN_MS = 100;
const OUT_MS = 200;

interface Props extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
}

/** A Pressable that fades to 55% while held, so every tap answers back. Instant with reduced motion. */
export function PressableFade({ style, onPressIn, onPressOut, ...rest }: Props): ReactElement {
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(1);
  const fadeStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  const setOpacity = (value: number, duration: number): void => {
    opacity.value = reduceMotion ? value : withTiming(value, { duration });
  };

  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e: GestureResponderEvent) => {
        setOpacity(PRESSED_OPACITY, IN_MS);
        onPressIn?.(e);
      }}
      onPressOut={(e: GestureResponderEvent) => {
        setOpacity(1, OUT_MS);
        onPressOut?.(e);
      }}
      style={[style, fadeStyle]}
    />
  );
}
