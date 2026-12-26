import type { ReactElement } from 'react';
import { View } from 'react-native';
import { lineHeights } from '../theme/tokens';
import { useColors } from '../theme/useTheme';
import { AppText } from './AppText';
import { PressableFade } from './PressableFade';

const ROW_MIN = 48;
const DOT = 6;
/** The dot hangs this far left of the row, in the gutter. */
const DOT_GUTTER = 16;
const LABEL_WIDTH = 88;

interface Props {
  selected: boolean;
  onPress: () => void;
  children: string;
  /** Small caption column to the left of the text. Wraps to two lines without moving the text. */
  label?: string;
  dotColor?: string;
  variant?: 'body' | 'lead';
}

/**
 * One radio row: the selected one gets a dot in the gutter and stone text, the rest are quiet.
 * At least 48dp tall; padding is cancelled by an equal negative margin, so rows sit in layout
 * like bare lines of text and the parent sets the visual spacing with gap.
 */
export function ChoiceRow({
  selected,
  onPress,
  children,
  label,
  dotColor,
  variant = 'body',
}: Props): ReactElement {
  const colors = useColors();
  const lineHeight = lineHeights[variant];
  const pad = (ROW_MIN - lineHeight) / 2;
  const ink = selected ? colors.stone : colors.quiet;

  return (
    <PressableFade
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={{ flexDirection: 'row', paddingVertical: pad, marginVertical: -pad }}
    >
      {label ? (
        <View style={{ width: LABEL_WIDTH, flexShrink: 0, paddingRight: 8, paddingTop: (lineHeight - lineHeights.caption) / 2 }}>
          <AppText variant="caption" style={{ color: ink }}>
            {label}
          </AppText>
        </View>
      ) : null}
      <AppText variant={variant} style={{ flex: 1, color: ink }}>
        {children}
      </AppText>
      {selected ? (
        <View
          style={{
            position: 'absolute',
            left: -DOT_GUTTER,
            // Middle of the first text line, less half the dot.
            top: pad + lineHeight / 2 - DOT / 2,
            width: DOT,
            height: DOT,
            borderRadius: DOT / 2,
            backgroundColor: dotColor ?? colors.stone,
          }}
        />
      ) : null}
    </PressableFade>
  );
}
