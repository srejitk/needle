import { File, Paths } from 'expo-file-system';

export const PHOTOS_DIR = 'photos';

/** The on-device URI of a stored photo file (the db keeps file names only). */
export function photoUri(fileName: string): string {
  return new File(Paths.document, PHOTOS_DIR, fileName).uri;
}
