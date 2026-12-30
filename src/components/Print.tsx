import { Image } from 'expo-image';
import type { ReactElement } from 'react';
import { View } from 'react-native';
import { photoUri } from '../photos/photoUri';
import { useColors } from '../theme/useTheme';

export const PRINT_SHADOW =
  '0 0.5px 1px rgba(58,63,68,0.10), 0 2px 4px rgba(58,63,68,0.06), 0 6px 12px rgba(58,63,68,0.04)';

interface Props {
  /** File name in the photos folder (the thumb on the thread, the print where it is large). */
  fileName: string;
  /** Outer size, border included. */
  width: number;
  height: number;
  border: number;
  radius: number;
  /** Degrees; derive it from the photo with `tiltFor` so a print always hangs the same way. */
  tilt: number;
  accessibilityLabel?: string;
}

/** A photo with a white border, a soft shadow and a slight tilt. */
export function Print({
  fileName,
  width,
  height,
  border,
  radius,
  tilt,
  accessibilityLabel,
}: Props): ReactElement {
  const colors = useColors();
  return (
    <View
      accessible={accessibilityLabel != null}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityLabel != null ? 'image' : undefined}
      style={{
        width,
        height,
        padding: border,
        borderRadius: radius,
        backgroundColor: colors.print,
        transform: [{ rotate: `${tilt}deg` }],
        boxShadow: PRINT_SHADOW,
      }}
    >
      <Image
        source={{ uri: photoUri(fileName) }}
        style={{ flex: 1, backgroundColor: colors.hairline }}
        contentFit="cover"
        transition={300}
        cachePolicy="memory-disk"
      />
    </View>
  );
}
