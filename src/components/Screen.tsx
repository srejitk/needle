import type { ReactElement, ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '../theme/useTheme';

interface Props {
  children: ReactNode;
}

/** Linen background, top safe-area padding; the bottom is left to the screen's footer. */
export function Screen({ children }: Props): ReactElement {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.linen, paddingTop: insets.top }}>{children}</View>
  );
}
