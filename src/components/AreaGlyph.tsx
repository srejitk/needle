import type { ReactElement } from 'react';
import Svg, { Circle, Path, Rect, type PathProps } from 'react-native-svg';
import type { AreaId } from '../db/types';
import { useColors } from '../theme/useTheme';

export type GlyphVariant = 'filled' | 'outline' | 'active' | 'faint';

interface Props {
  area: AreaId;
  size?: number;
  variant?: GlyphVariant;
}

const LEAF = 'M3 15 C2.5 8 7 3 15 3 C15 11 11 15.5 3 15Z';

/** An area's shape alone, on the 18x18 grid used in the Paper designs. For drawing inside another Svg. */
export function GlyphShape({ area, paint }: { area: AreaId; paint: Pick<PathProps, 'fill' | 'stroke' | 'strokeWidth' | 'strokeLinejoin'> }): ReactElement {
  switch (area) {
    case 'work':
      return <Rect x={3} y={3} width={12} height={12} rx={3.5} {...paint} />;
    case 'love':
      return <Circle cx={9} cy={9} r={6} {...paint} />;
    case 'health':
      return <Path d={LEAF} {...paint} />;
    case 'money':
      return <Rect x={5} y={5} width={8} height={8} transform="rotate(45 9 9)" {...paint} />;
  }
}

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
      <GlyphShape area={area} paint={paint} />
    </Svg>
  );
}
