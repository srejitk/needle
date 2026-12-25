import type { ReactElement } from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { AreaId } from '../db/types';
import { useColors } from '../theme/useTheme';

export type GlyphVariant = 'filled' | 'outline' | 'active' | 'faint';

interface Props {
  area: AreaId;
  size?: number;
  variant?: GlyphVariant;
}

const LEAF = 'M3 15 C2.5 8 7 3 15 3 C15 11 11 15.5 3 15Z';

// Shapes are drawn on the 18x18 grid used in the Paper designs.
export function AreaGlyph({ area, size = 12, variant = 'filled' }: Props): ReactElement {
  const colors = useColors();
  const color = colors[area];
  const filled = variant === 'filled';
  const paint = filled
    ? { fill: color }
    : { fill: 'none', stroke: color, strokeWidth: variant === 'active' ? 2.2 : 1.5, strokeLinejoin: 'round' as const };
  const opacity = variant === 'faint' ? 0.7 : 1;

  return (
    <Svg width={size} height={size} viewBox="0 0 18 18" opacity={opacity}>
      {area === 'work' && <Rect x={3} y={3} width={12} height={12} rx={3.5} {...paint} />}
      {area === 'love' && <Circle cx={9} cy={9} r={6} {...paint} />}
      {area === 'health' && <Path d={LEAF} {...paint} />}
      {area === 'money' && (
        <Rect x={5} y={5} width={8} height={8} transform="rotate(45 9 9)" {...paint} />
      )}
    </Svg>
  );
}
