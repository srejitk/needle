import type { ReactElement } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { colors } from '../theme/tokens';

const FADE_HEIGHT = 16;

/** A linen band over the status bar, with a soft edge, so content scrolls away under it gently. */
export function StatusBarFade(): ReactElement {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
      <View style={{ height: insets.top, backgroundColor: colors.linen }} />
      <Svg width="100%" height={FADE_HEIGHT}>
        <Defs>
          <LinearGradient id="status-fade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.linen} stopOpacity={1} />
            <Stop offset="1" stopColor={colors.linen} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height={FADE_HEIGHT} fill="url(#status-fade)" />
      </Svg>
    </View>
  );
}
