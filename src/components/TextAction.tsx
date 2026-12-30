import type { ReactElement } from 'react';
import { View } from 'react-native';
import { lineHeights } from '../theme/tokens';
import { useColors } from '../theme/useTheme';
import { AppText } from './AppText';
import { PressableFade } from './PressableFade';

export const TARGET_SIZE = 48;
const UNDERLINE_GAP = 3;
const UNDERLINE_WIDTH = 1;
// Quiet at 70% on linen is about 2.7:1, under the 4.5:1 text floor. Disabled controls are exempt,
// and any visible change has to cross that line: 70% reads clearly as off yet stays legible.
const DISABLED_OPACITY = 0.7;

interface Props {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  /** Which edge the words sit on, when they are shorter than the target. */
  side?: 'start' | 'end';
  /** default: stone text on a thin underline. quiet: quiet text, no underline. */
  tone?: 'default' | 'quiet';
}

/**
 * The quiet alternative to a button. Always a 48dp target; the extra height is taken back with
 * a negative margin, so in layout it is just a line of text (plus its underline), and the
 * parent needs no maths. Disabled drops the underline (default tone) or dims the text to 70% (quiet tone).
 */
export function TextAction({
  label,
  onPress,
  disabled = false,
  accessibilityLabel,
  accessibilityHint,
  tone = 'default',
  side = 'start',
}: Props): ReactElement {
  const colors = useColors();
  const underlined = tone === 'default' && !disabled;
  const lineHeight = tone === 'default' ? lineHeights.label + UNDERLINE_GAP + UNDERLINE_WIDTH : lineHeights.label;
  const color = tone === 'default' && !disabled ? colors.stone : colors.quiet;

  return (
    <PressableFade
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      style={{
        alignSelf: 'flex-start',
        minHeight: TARGET_SIZE,
        minWidth: TARGET_SIZE,
        justifyContent: 'center',
        alignItems: side === 'end' ? 'flex-end' : 'flex-start',
        marginVertical: -(TARGET_SIZE - lineHeight) / 2,
      }}
    >
      <View
        style={{
          // The underline is always laid out (transparent when off), so disabling never shifts text.
          borderBottomWidth: tone === 'default' ? UNDERLINE_WIDTH : 0,
          borderBottomColor: underlined ? colors.pillBorder : 'transparent',
          paddingBottom: tone === 'default' ? UNDERLINE_GAP : 0,
          // Quiet has no underline to drop, so disabled dims the text. On the inner view, so it never
          // fights PressableFade (which owns pressed opacity) and moves nothing.
          opacity: tone === 'quiet' && disabled ? DISABLED_OPACITY : 1,
        }}
      >
        <AppText variant="label" style={{ color }}>
          {label}
        </AppText>
      </View>
    </PressableFade>
  );
}
