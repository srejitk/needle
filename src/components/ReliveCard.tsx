import type { ReactElement } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useColors } from '../theme/useTheme';
import { AppText } from './AppText';
import { PressableFade } from './PressableFade';

/** Shapes on the 24x24 grid. */
export const RELIVE_ICON = { play: 'M8.5 6v12l10-6z', plus: 'M12 5v14M5 12h14' } as const;

/** Something to sit back and watch. */
export function ReliveCard({ title, caption, onPress }: { title: string; caption: string; onPress: () => void }): ReactElement {
  const colors = useColors();
  return (
    <PressableFade
      onPress={onPress}
      accessibilityRole="button"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
        paddingVertical: 16,
        borderTopWidth: 1,
        borderBottomWidth: 1,
        borderColor: colors.hairline,
      }}
    >
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: 22,
          borderWidth: 1,
          borderColor: colors.pillBorder,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Svg width={22} height={22} viewBox="0 0 24 24">
          <Path d={RELIVE_ICON.play} fill={colors.stone} />
        </Svg>
      </View>
      <View style={{ flex: 1 }}>
        <AppText variant="lead">{title}</AppText>
        <AppText variant="caption">{caption}</AppText>
      </View>
    </PressableFade>
  );
}
