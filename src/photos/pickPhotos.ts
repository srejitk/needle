import * as ImagePicker from 'expo-image-picker';
import { NO_DETAILS, readDetails, type PhotoDetails } from '../logic/photoDetails';
import type { PickedImage } from './storePhotos';

export interface Picked {
  images: PickedImage[];
  /** When and where the first photo that says so was taken. */
  details: PhotoDetails;
}

/** Lets the person choose up to `limit` photos. Opens the system photo picker (no permission needed). Resolves to null when cancelled. */
export async function pickPhotos(limit: number): Promise<Picked | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    // Android's multiple picker refuses a limit of one.
    allowsMultipleSelection: limit > 1,
    selectionLimit: limit,
    allowsEditing: false,
    quality: 1,
    exif: true,
  });
  if (result.canceled) return null;
  const assets = result.assets.slice(0, limit);
  const details = assets.map(asset => readDetails(asset.exif));
  return {
    images: assets.map(asset => ({ uri: asset.uri, width: asset.width, height: asset.height })),
    details: details.find(d => d.day) ?? details.find(d => d.lat !== null) ?? NO_DETAILS,
  };
}
