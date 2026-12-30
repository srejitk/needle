import type { ReactElement } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import type { Entry } from '../db/types';
import { formatFullDate, isRestDay, restDayName } from '../logic/journal';
import { fitPrint } from '../logic/photos';
import { useColors } from '../theme/useTheme';
import { AppText } from './AppText';
import { Print } from './Print';
import { VoicePlayer } from './VoicePlayer';

/** A closer look at a day for as long as it is held, without opening it. */
export function Peek({ entry, today }: { entry: Entry; today: string }): ReactElement {
  const colors = useColors();
  const { width, height } = useWindowDimensions();
  const [photo] = entry.photos;
  const size = photo && fitPrint(photo, width - 72, height * 0.48, 9);
  return (
    <Animated.View
      entering={FadeIn.duration(120)}
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: colors.linen, justifyContent: 'center', paddingHorizontal: 36, gap: 18 }]}
    >
      {photo && size ? (
        <View style={{ alignItems: 'center' }}>
          <Print fileName={photo.fileName} width={size.width} height={size.height} border={9} radius={3} tilt={0} />
        </View>
      ) : null}
      <AppText variant="label">{formatFullDate(entry.logDate, today)}</AppText>
      {isRestDay(entry) ? <AppText variant="lead">{restDayName(entry)}</AppText> : null}
      {entry.voice ? <VoicePlayer voice={entry.voice} autoPlay /> : null}
      {entry.text ? (
        <AppText variant="quoteSmall" numberOfLines={10}>
          {entry.text}
        </AppText>
      ) : null}
      {entry.did ? <AppText variant="body">{entry.did}</AppText> : null}
    </Animated.View>
  );
}
