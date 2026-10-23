import type { ReactElement } from 'react';
import { Text, type TextProps } from 'react-native';
import { typeScale, type TextVariant } from '../theme/tokens';

interface Props extends TextProps {
  variant?: TextVariant;
}

const BALANCED_VARIANTS: readonly TextVariant[] = ['figure', 'display', 'title', 'lead'];

export function AppText({ variant = 'body', style, ...rest }: Props): ReactElement {
  const strategy = BALANCED_VARIANTS.includes(variant) ? 'balanced' : undefined;
  return <Text textBreakStrategy={strategy} {...rest} style={[typeScale[variant], style]} />;
}
