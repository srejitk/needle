import type { ReactElement } from 'react';
import { View } from 'react-native';
import { pickTime } from '../time/pickTime';
import { useIs24Hour, useTimeFormat } from '../time/useTimeFormat';
import { useColors } from '../theme/useTheme';
import { AppText } from './AppText';
import { PressableFade } from './PressableFade';

interface Props {
  /** 'HH:MM'. */
  value: string;
  /** Spoken name, e.g. 'Work starts'. */
  name: string;
  /** Small caption above the time (e.g. 'Around'). */
  caption?: string;
  /** figure: the big one. lead: for a line among others. */
  size?: 'figure' | 'lead';
  onChange: (time: string) => void;
}

/** A time on a thin underline. Tapping it opens the phone's own time picker. */
export function TimeControl({ value, name, caption, size = 'figure', onChange }: Props): ReactElement {
  const colors = useColors();
  const is24Hour = useIs24Hour();
  const format = useTimeFormat();
  const shown = format(value);

  const open = (): void => {
    pickTime(value, is24Hour)
      .then(picked => {
        if (picked) onChange(picked);
      })
      .catch(e => console.warn('Could not open the time picker', e));
  };

  return (
    <PressableFade
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityValue={{ text: shown }}
      accessibilityHint="Opens the time picker"
      style={{ alignSelf: 'flex-start', minHeight: 48, justifyContent: 'center' }}
    >
      {caption ? <AppText variant="label">{caption}</AppText> : null}
      <View style={{ alignSelf: 'flex-start', borderBottomWidth: 1, borderBottomColor: colors.pillBorder }}>
        <AppText variant={size}>{shown}</AppText>
      </View>
    </PressableFade>
  );
}
