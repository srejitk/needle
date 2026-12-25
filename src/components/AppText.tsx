import type { ReactElement } from 'react';
import { Text, type TextProps } from 'react-native';
import { typeScale, variantInk, type TextVariant } from '../theme/tokens';
import { useColors } from '../theme/useTheme';

interface Props extends TextProps {
  variant?: TextVariant;
  /** Overrides the variant's own colour. */
  ink?: 'stone' | 'quiet';
}

const BALANCED_VARIANTS: readonly TextVariant[] = ['figure', 'display', 'title', 'lead'];

export function AppText({ variant = 'body', ink, style, ...rest }: Props): ReactElement {
  const colors = useColors();
  const strategy = BALANCED_VARIANTS.includes(variant) ? 'balanced' : undefined;
  return (
    <Text
      textBreakStrategy={strategy}
      {...rest}
      style={[typeScale[variant], { color: colors[ink ?? variantInk[variant]] }, style]}
    />
  );
}
