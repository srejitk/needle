import type { ReactElement } from 'react';
import Svg, { Path, type PathProps } from 'react-native-svg';
import type { AreaId } from '../db/types';
import { useColors } from '../theme/useTheme';
import { GLYPHS } from './glyphShapes';

interface Props {
  /** Null for an entry without an area: a plain ring. */
  area: AreaId | null;
  size?: number;
  outline?: boolean;
}

/** An area's shape alone, on the 18x18 grid. For drawing inside another Svg. */
export function GlyphShape({ area, paint }: { area: AreaId; paint: Pick<PathProps, 'fill'> }): ReactElement {
  return <Path d={GLYPHS[area]} {...paint} />;
}

export function AreaGlyph({ area, size = 12, outline = false }: Props): ReactElement {
  const colors = useColors();
  const color = area ? colors[area] : colors.pillBorder;
  const fill = !area ? colors.linen : outline ? 'none' : color;
  return (
    <Svg width={size} height={size} viewBox="0 0 18 18">
      <Path d={GLYPHS[area ?? 'none']} fill={fill} stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
    </Svg>
  );
}
