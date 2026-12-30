import type { ReactElement } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { WAVE, wavePath } from '../logic/voice';
import { useColors } from '../theme/useTheme';

interface Props {
  peaks: number[];
  height?: number;
  /** How much has been heard, 0 to 1. Without it, all of it is drawn plainly. */
  heard?: number;
  /** While recording. */
  live?: boolean;
}

/** A voice, drawn as a piece of thread. */
export function Wave({ peaks, height = 40, heard, live = false }: Props): ReactElement {
  const colors = useColors();
  const path = wavePath(peaks);
  const line = (color: string): ReactElement => (
    <Svg width="100%" height={height} viewBox={`0 0 ${WAVE.width} ${WAVE.height}`} preserveAspectRatio="none">
      <Path d={path} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
  const share = Math.min(1, Math.max(0, heard ?? 0));
  return (
    <View style={{ height }} accessible={false} importantForAccessibility="no-hide-descendants">
      {line(live ? colors.love : heard === undefined ? colors.quiet : colors.thread)}
      {share > 0 ? (
        // The heard part is the same line, in ink, seen through a window as wide as what was heard.
        <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${share * 100}%`, overflow: 'hidden' }}>
          <View style={{ width: `${100 / share}%` }}>{line(colors.stone)}</View>
        </View>
      ) : null}
    </View>
  );
}
