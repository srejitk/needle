import type { ReactElement } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';
import { useColors } from '../theme/useTheme';
import { PressableFade } from './PressableFade';

type Icon = 'mic' | 'stop' | 'play' | 'pause';

interface Props {
  icon: Icon;
  /** What it does, for screen readers. */
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** Filled with the colour of the voice, while listening. */
  live?: boolean;
}

const SIZE = 52;

export function RoundButton({ icon, label, onPress, disabled = false, live = false }: Props): ReactElement {
  const colors = useColors();
  const ink = live ? colors.linen : colors.stone;
  return (
    <PressableFade
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={{
        width: SIZE,
        height: SIZE,
        borderRadius: SIZE / 2,
        borderWidth: 1,
        borderColor: live ? colors.love : colors.pillBorder,
        backgroundColor: live ? colors.love : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Svg width={24} height={24} viewBox="0 0 24 24">
        {icon === 'mic' ? (
          <Path
            d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3ZM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"
            fill="none"
            stroke={ink}
            strokeWidth={1.6}
            strokeLinecap="round"
          />
        ) : null}
        {icon === 'stop' ? <Rect x={7} y={7} width={10} height={10} rx={2} fill={ink} /> : null}
        {icon === 'play' ? <Path d="M8.5 6v12l10-6z" fill={ink} /> : null}
        {icon === 'pause' ? <Path d="M7.5 6h3v12h-3zM13.5 6h3v12h-3z" fill={ink} /> : null}
      </Svg>
    </PressableFade>
  );
}
