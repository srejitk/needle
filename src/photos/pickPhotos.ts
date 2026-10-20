import * as ImagePicker from 'expo-image-picker';
import { MAX_PHOTOS } from '../logic/photos';
import type { PickedImage } from './storePhotos';

/** Opens the system photo picker (no permission needed). Resolves to null when cancelled. */
export async function pickPhotos(): Promise<PickedImage[] | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: MAX_PHOTOS,
    allowsEditing: false,
    quality: 1,
  });
  if (result.canceled) return null;
  return result.assets
    .slice(0, MAX_PHOTOS)
    .map(asset => ({ uri: asset.uri, width: asset.width, height: asset.height }));
}
