import { useRouter } from 'expo-router';
import type { ReactElement } from 'react';
import { View } from 'react-native';
import type { Entry } from '../db/types';
import { entryLine } from '../logic/journal';
import { tiltFor } from '../logic/photos';
import { useColors } from '../theme/useTheme';
import { AppText } from './AppText';
import { PressableFade } from './PressableFade';
import { Print } from './Print';

/** One old day, given back. */
export function MemoryCard({ entry, when }: { entry: Entry; when: string }): ReactElement {
  const router = useRouter();
  const colors = useColors();
  const [photo] = entry.photos;
  return (
    <PressableFade
      onPress={() => router.push(`/entry/${entry.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`${when}. ${entryLine(entry)}`}
      accessibilityHint="Opens this day"
      style={{ borderTopWidth: 1, borderTopColor: colors.hairline, paddingVertical: 16, gap: 12 }}
    >
      <AppText variant="caption">{when}</AppText>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
        {photo ? (
          <Print fileName={photo.thumbName} width={84} height={84} border={5} radius={2} tilt={tiltFor(photo.id)} />
        ) : null}
        <AppText variant={entry.text ? 'quoteSmall' : 'body'} numberOfLines={3} style={{ flex: 1 }}>
          {entryLine(entry)}
        </AppText>
      </View>
    </PressableFade>
  );
}
