import { useEffect, type ReactElement, type ReactNode } from 'react';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

const DEVELOP_MS = 2600;
/** Once a day is enough, however often Today is opened. */
let shownOn: string | null = null;

/** The same date a year on: the photo comes up slowly, like a print in its bath. The first time that day only. */
export function Developing({ today, children }: { today: string; children: ReactNode }): ReactElement {
  const reduceMotion = useReducedMotion();
  const still = reduceMotion || shownOn === today;
  const shown = useSharedValue(still ? 1 : 0.06);
  useEffect(() => {
    if (still) return;
    shownOn = today;
    shown.value = withDelay(350, withTiming(1, { duration: DEVELOP_MS, easing: Easing.inOut(Easing.quad) }));
    // `still` turns true as soon as this has run, and must not stop it.
  }, [today, shown, still]);
  const style = useAnimatedStyle(() => ({ opacity: shown.value }));
  return <Animated.View style={style}>{children}</Animated.View>;
}
