import type { ReactElement } from 'react';
import { View } from 'react-native';
import { AppText } from '../components/AppText';
import { TextAction } from '../components/TextAction';
import { colors, spacing } from '../theme/tokens';

/**
 * Fraunces ships no tabular figures (no tnum in GSUB), so each character gets its own fixed
 * cell instead. Widths are the widest digit ('0', 27.4dp at 44dp) and the colon (9.8dp),
 * rounded up, so '00:00' is the widest value and nothing moves as digits change.
 */
export const DIGIT_CELL = 28;
export const COLON_CELL = 12;
export const TIME_WIDTH = DIGIT_CELL * 4 + COLON_CELL;

interface Props {
  /** 'HH:MM'. */
  value: string;
  /** Spoken name, e.g. 'Work starts'. Earlier/later buttons read '<name> earlier'/'<name> later'. */
  name: string;
  /** Small caption above the time (e.g. 'Around'). */
  caption?: string;
  align?: 'start' | 'center';
  onEarlier: () => void;
  onLater: () => void;
}

export function TimeControl({ value, name, caption, align = 'start', onEarlier, onLater }: Props): ReactElement {
  const alignItems = align === 'center' ? 'center' : 'flex-start';
  return (
    <View style={{ alignItems }}>
      {caption ? <AppText variant="label">{caption}</AppText> : null}
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={name}
        accessibilityValue={{ text: value }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={e => (e.nativeEvent.actionName === 'increment' ? onLater() : onEarlier())}
        style={{ flexDirection: 'row', width: TIME_WIDTH }}
      >
        {value.split('').map((ch, i) => (
          <View key={i} style={{ width: ch === ':' ? COLON_CELL : DIGIT_CELL, alignItems: 'center' }}>
            <AppText variant="figure" importantForAccessibility="no">
              {ch}
            </AppText>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md }}>
        <TextAction label="earlier" accessibilityLabel={`${name} earlier`} onPress={onEarlier} tone="quiet" />
        <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: colors.pillBorder }} />
        <TextAction label="later" accessibilityLabel={`${name} later`} onPress={onLater} tone="quiet" />
      </View>
    </View>
  );
}
