import { Image } from 'expo-image';
import type { ReactElement } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import type { PhotoFile } from '../db/types';
import { photoUri } from '../photos/photoUri';
import type { PickedImage } from '../photos/storePhotos';
import { useColors } from '../theme/useTheme';
import { TextAction } from './TextAction';

const COLUMNS = 3;
const THUMB_HEIGHT = 96;
const THUMB_GAP = 12;
const PHOTO_FADE_MS = 300;

/** A photo on show while something is being kept: newly picked, or already stored. */
type Shown = PickedImage | PhotoFile;

function uriOf(choice: Shown): string {
  return 'fileName' in choice ? photoUri(choice.thumbName) : choice.uri;
}

interface Props {
  photos: Shown[];
  /** Most photos it takes. */
  max: number;
  /** What the action says while there are none. */
  emptyLabel: string;
  busy: boolean;
  onAdd: () => void;
  onRemove: (index: number) => void;
}

/** Photos in rows of three, each with its own Remove, and a quiet way to add more while there is room. */
export function PhotoSlot({ photos, max, emptyLabel, busy, onAdd, onRemove }: Props): ReactElement {
  const colors = useColors();
  const rows = Array.from({ length: Math.ceil(photos.length / COLUMNS) }, (_, r) => r * COLUMNS);
  return (
    <View style={{ gap: 22 }}>
      {rows.map(from => (
        <Animated.View key={from} entering={FadeIn.duration(PHOTO_FADE_MS)} style={{ flexDirection: 'row', gap: THUMB_GAP }}>
          {Array.from({ length: COLUMNS }, (_, column) => {
            const i = from + column;
            const photo = photos[i];
            if (!photo) return <View key={`room-${column}`} style={{ flex: 1 }} />;
            const uri = uriOf(photo);
            return (
              <View key={uri} style={{ flex: 1, gap: 10 }}>
                <Image
                  source={{ uri }}
                  style={{ height: THUMB_HEIGHT, borderRadius: 6, backgroundColor: colors.hairline }}
                  contentFit="cover"
                  transition={PHOTO_FADE_MS}
                  accessibilityLabel={`Photo ${i + 1} of ${photos.length}`}
                />
                <TextAction
                  label="Remove"
                  accessibilityLabel={`Remove photo ${i + 1}`}
                  onPress={() => onRemove(i)}
                  disabled={busy}
                  tone="quiet"
                />
              </View>
            );
          })}
        </Animated.View>
      ))}
      {photos.length < max ? (
        <TextAction
          label={photos.length === 0 ? emptyLabel : 'Add another photo'}
          onPress={onAdd}
          disabled={busy}
          tone="quiet"
        />
      ) : null}
    </View>
  );
}
