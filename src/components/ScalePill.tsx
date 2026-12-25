import type { ReactElement } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { YearScale } from '../logic/yearReview';
import { useColors } from '../theme/useTheme';
import { AppText } from './AppText';
import { PressableFade } from './PressableFade';
import { TARGET_SIZE } from './TextAction';

const LABELS: Record<YearScale, string> = { months: 'Months', moments: 'Moments', days: 'Every day' };

interface StepProps {
  sign: 'minus' | 'plus';
  /** The scale it leads to; undefined at the end of the range. */
  to: YearScale | undefined;
  onChange: (scale: YearScale) => void;
}

function Step({ sign, to, onChange }: StepProps): ReactElement {
  const colors = useColors();
  return (
    <PressableFade
      onPress={() => to && onChange(to)}
      disabled={!to}
      accessibilityRole="button"
      accessibilityLabel={sign === 'minus' ? 'Look from further away' : 'Look closer'}
      accessibilityHint={to ? `Shows ${LABELS[to].toLowerCase()}` : undefined}
      accessibilityState={{ disabled: !to }}
      style={{ width: TARGET_SIZE, height: TARGET_SIZE, alignItems: 'center', justifyContent: 'center' }}
    >
      <Svg width={16} height={16}>
        <Path
          d={sign === 'minus' ? 'M2 8H14' : 'M2 8H14M8 2V14'}
          stroke={to ? colors.stone : colors.fog}
          strokeOpacity={to ? 1 : 0.5}
          strokeWidth={1.5}
          strokeLinecap="round"
        />
      </Svg>
    </PressableFade>
  );
}

interface Props {
  /** Furthest first. */
  scales: YearScale[];
  scale: YearScale;
  onChange: (scale: YearScale) => void;
}

/** Steps between months, moments and every day. */
export function ScalePill({ scales, scale, onChange }: Props): ReactElement {
  const colors = useColors();
  const at = scales.indexOf(scale);
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'center',
        borderRadius: TARGET_SIZE / 2 + 1,
        borderWidth: 1,
        borderColor: colors.pillBorder,
        backgroundColor: colors.linen,
      }}
    >
      <Step sign="minus" to={scales[at - 1]} onChange={onChange} />
      <View accessibilityLiveRegion="polite" style={{ minWidth: 92, alignItems: 'center' }}>
        <AppText variant="label" ink="stone">
          {LABELS[scale]}
        </AppText>
      </View>
      <Step sign="plus" to={scales[at + 1]} onChange={onChange} />
    </View>
  );
}
