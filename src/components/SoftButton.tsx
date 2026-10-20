import type { ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { colors, fontFamilies } from '../theme/tokens';

interface Props {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}

/** The outlined pill ("Begin", "Next", "Start today"). Faded, not hidden, when disabled. */
export function SoftButton({ label, onPress, disabled = false }: Props): ReactElement {
  const labelStyle = useAnimatedStyle(() => ({
    color: withTiming(disabled ? colors.fog : colors.stone, { duration: 250 }),
  }));
  const pillStyle = useAnimatedStyle(() => ({
    opacity: withTiming(disabled ? 0.7 : 1, { duration: 250 }),
  }));

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={{ minHeight: 48, minWidth: 48, alignItems: 'center', justifyContent: 'center' }}
    >
      <Animated.View
        style={[
          {
            borderColor: colors.pillBorder,
            borderWidth: 1,
            borderRadius: 20,
            paddingVertical: 7,
            paddingHorizontal: 22,
          },
          pillStyle,
        ]}
      >
        <View>
          <Animated.Text
            style={[
              { fontFamily: fontFamilies.ui, fontSize: 15, lineHeight: 18, letterSpacing: 0.3 },
              labelStyle,
            ]}
          >
            {label}
          </Animated.Text>
        </View>
      </Animated.View>
    </Pressable>
  );
}
