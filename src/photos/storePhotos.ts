import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { Photo } from '../db/types';
import {
  PRINT_MAX_SIDE,
  THUMB_MAX_SIDE,
  photoFileNames,
  targetSize,
  type PixelSize,
} from '../logic/photos';
import { PHOTOS_DIR } from './photoUri';

const JPEG_QUALITY = 0.8;

/** An image chosen in the picker, not yet stored. */
export interface PickedImage {
  uri: string;
  width: number;
  height: number;
}

/** An image whose print and thumb files are in the photos folder. */
export interface StoredPhoto {
  id: string;
  fileName: string;
  thumbName: string;
  width: number;
  height: number;
}

function photosDirectory(): Directory {
  const dir = new Directory(Paths.document, PHOTOS_DIR);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

async function sourceSize(image: PickedImage): Promise<PixelSize> {
  if (image.width > 0 && image.height > 0) return image;
  const ref = await ImageManipulator.manipulate(image.uri).renderAsync();
  return { width: ref.width, height: ref.height };
}

/** Resizes `uri`, saves it as a JPEG and moves it to `destination`. */
async function writeJpeg(uri: string, size: PixelSize, destination: File): Promise<PixelSize> {
  const ref = await ImageManipulator.manipulate(uri).resize(size).renderAsync();
  const saved = await ref.saveAsync({ format: SaveFormat.JPEG, compress: JPEG_QUALITY });
  await new File(saved.uri).move(destination, { overwrite: true });
  return { width: saved.width, height: saved.height };
}

/** Removes photo files; a file that is already gone is not an error. */
export function deletePhotoFiles(photos: Pick<Photo, 'fileName' | 'thumbName'>[]): void {
  const dir = new Directory(Paths.document, PHOTOS_DIR);
  for (const photo of photos) {
    for (const name of [photo.fileName, photo.thumbName]) {
      try {
        const file = new File(dir, name);
        if (file.exists) file.delete();
      } catch (e) {
        console.warn('Could not delete photo file', name, e);
      }
    }
  }
}

/**
 * Writes a print (longest side 1600) and a thumb (400) for each image into the photos
 * folder. If any image fails, the files written so far are removed and the error is thrown.
 */
export async function storePhotos(images: PickedImage[]): Promise<StoredPhoto[]> {
  const dir = photosDirectory();
  const stored: StoredPhoto[] = [];
  try {
    for (const image of images) {
      const id = randomUUID();
      const { fileName, thumbName } = photoFileNames(id);
      const source = await sourceSize(image);
      // Recorded before writing, so a failure part-way still cleans up both files.
      const entry: StoredPhoto = { id, fileName, thumbName, width: source.width, height: source.height };
      stored.push(entry);
      const print = await writeJpeg(
        image.uri,
        targetSize(source.width, source.height, PRINT_MAX_SIDE),
        new File(dir, fileName),
      );
      entry.width = print.width;
      entry.height = print.height;
      await writeJpeg(
        image.uri,
        targetSize(source.width, source.height, THUMB_MAX_SIDE),
        new File(dir, thumbName),
      );
    }
    return stored;
  } catch (e) {
    deletePhotoFiles(stored);
    throw e;
  }
}
