import type { ReactElement, ReactNode } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useColors } from '../theme/useTheme';

const FADE_HEIGHT = 16;

interface Props {
  /** Actions that stay put while the content scrolls. */
  children: ReactNode;
  onLayout: (event: LayoutChangeEvent) => void;
}

/** A linen band over the status bar and a row of actions, with a soft edge, so content scrolls away under it gently. */
export function StatusBarFade({ children, onLayout }: Props): ReactElement {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" onLayout={onLayout} style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
      <View style={{ paddingTop: insets.top, backgroundColor: colors.linen }}>{children}</View>
      <Svg width="100%" height={FADE_HEIGHT} pointerEvents="none">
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
