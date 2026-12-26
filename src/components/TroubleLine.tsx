import type { ReactElement } from 'react';
import Animated, { FadeIn } from 'react-native-reanimated';
import { AppText } from './AppText';

interface Props {
  /** What went wrong and what to do, or null when all is well. */
  children: string | null;
}

/** One quiet line when something did not work, read out by screen readers as it appears. */
export function TroubleLine({ children }: Props): ReactElement | null {
  if (!children) return null;
  return (
    <Animated.View entering={FadeIn.duration(200)} accessibilityLiveRegion="polite" accessibilityRole="alert">
      <AppText variant="label" ink="stone">
        {children}
      </AppText>
    </Animated.View>
  );
}
