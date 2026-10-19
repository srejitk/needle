import type { ReactElement } from 'react';
import { Text, type TextProps } from 'react-native';
import { typeScale, type TextVariant } from '../theme/tokens';

interface Props extends TextProps {
  variant?: TextVariant;
}

export function AppText({ variant = 'body', style, ...rest }: Props): ReactElement {
  return <Text {...rest} style={[typeScale[variant], style]} />;
}
