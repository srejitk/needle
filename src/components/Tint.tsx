import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import type { DayPart } from '../logic/journal';
import { useColors } from '../theme/useTheme';

/** The light of the hour, faint behind the top of Today. */
export function Tint({ part }: { part: DayPart }): ReactElement {
  const colors = useColors();
  const color = { dawn: colors.love, day: colors.health, dusk: colors.money, night: colors.work }[part];
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessible={false}>
      <Svg width="100%" height="46%">
        <Defs>
          <LinearGradient id="tint" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color} stopOpacity={0.16} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#tint)" />
      </Svg>
    </View>
  );
}
