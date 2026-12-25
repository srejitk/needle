import type { ReactElement, ReactNode } from 'react';
import { View } from 'react-native';
import { screenPadding } from '../theme/tokens';
import { TextAction } from './TextAction';

interface Props {
  /** The way out, always in the same corner. */
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** One action for the other corner. */
  children?: ReactNode;
}

/** The row at the top of every screen opened from another: the way back, and room for one action. */
export function TopBar({ label, onPress, disabled, children }: Props): ReactElement {
  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        columnGap: 24,
        paddingHorizontal: screenPadding,
        paddingTop: 20,
        paddingBottom: 12,
      }}
    >
      <TextAction label={label} onPress={onPress} disabled={disabled} tone="quiet" />
      {children}
    </View>
  );
}
