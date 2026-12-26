import * as ImagePicker from 'expo-image-picker';
import type { PickedImage } from './storePhotos';

/** Lets the person choose up to `limit` photos. Opens the system photo picker (no permission needed). Resolves to null when cancelled. */
export async function pickPhotos(limit: number): Promise<PickedImage[] | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    // Android's multiple picker refuses a limit of one.
    allowsMultipleSelection: limit > 1,
    selectionLimit: limit,
    allowsEditing: false,
    quality: 1,
  });
  if (result.canceled) return null;
  return result.assets
    .slice(0, limit)
    .map(asset => ({ uri: asset.uri, width: asset.width, height: asset.height }));
}
