import type { ReactElement } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { typeScale } from '../theme/tokens';
import { useColors } from '../theme/useTheme';
import { PressableFade } from './PressableFade';

interface Props {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}

/** The outlined pill ("Begin", "Next", "Start today"). Quieter, not hidden, when disabled. */
export function SoftButton({ label, onPress, disabled = false }: Props): ReactElement {
  const colors = useColors();
  const labelStyle = useAnimatedStyle(() => ({
    // A disabled control is exempt from the text contrast floor, so it may use fog.
    color: withTiming(disabled ? colors.fog : colors.stone, { duration: 250 }),
  }));
  const pillStyle = useAnimatedStyle(() => ({
    borderColor: withTiming(disabled ? colors.pillBorderDisabled : colors.pillBorder, { duration: 250 }),
  }));

  return (
    <PressableFade
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={{ minHeight: 48, minWidth: 48, alignItems: 'center', justifyContent: 'center' }}
    >
      <Animated.View
        style={[
          {
            borderWidth: 1,
            borderRadius: 20,
            paddingVertical: 6,
            paddingHorizontal: 22,
          },
          pillStyle,
        ]}
      >
        <View>
          <Animated.Text
            style={[
              typeScale.label,
              labelStyle,
            ]}
          >
            {label}
          </Animated.Text>
        </View>
      </Animated.View>
    </PressableFade>
  );
}
