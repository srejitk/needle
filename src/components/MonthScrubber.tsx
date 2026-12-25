import type { ReactElement } from 'react';
import { View } from 'react-native';
import { MONTHS, pad } from '../logic/dates';
import { useColors } from '../theme/useTheme';
import { AppText } from './AppText';
import { PressableFade } from './PressableFade';
import { TARGET_SIZE } from './TextAction';

interface Props {
  year: number;
  /** The months with something on them, 'YYYY-MM'. */
  months: string[];
  /** The one in the middle of the screen; null on the cover and the last page. */
  current: string | null;
  onSelect: (month: string) => void;
}

/** The twelve months in a row: where you are in the year, and the quick way to another part of it. */
export function MonthScrubber({ year, months, current, onSelect }: Props): ReactElement {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', paddingHorizontal: 20 }}>
      {MONTHS.map((name, i) => {
        const key = `${year}-${pad(i + 1)}`;
        const here = key === current;
        if (!months.includes(key)) {
          return (
            <View
              key={key}
              accessible={false}
              importantForAccessibility="no-hide-descendants"
              style={{ flex: 1, height: TARGET_SIZE, alignItems: 'center', justifyContent: 'center' }}
            >
              <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: colors.rule }} />
            </View>
          );
        }
        return (
          <PressableFade
            key={key}
            onPress={() => onSelect(key)}
            accessibilityRole="button"
            accessibilityLabel={name}
            accessibilityState={{ selected: here }}
            style={{ flex: 1, height: TARGET_SIZE, alignItems: 'center', justifyContent: 'center' }}
          >
            <AppText variant="label" ink={here ? 'stone' : 'quiet'} maxFontSizeMultiplier={1.4}>
              {name[0]}
            </AppText>
            <View
              style={{ width: 14, height: 1.5, borderRadius: 1, backgroundColor: here ? colors.stone : 'transparent' }}
            />
          </PressableFade>
        );
      })}
    </View>
  );
}
