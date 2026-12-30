import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import type { VoiceNote } from '../db/types';

export const VOICE_DIR = 'voice';
/** Where the recorder writes. It adds the folder itself, one name on Android and another on iOS. */
const RECORDER_DIRS = ['Audio', 'ExpoAudio'];
/** AAC as a plain stream: whatever was written before a crash still plays. An .m4a would not. */
export const VOICE_EXTENSION = '.aac';
export const VOICE_BITS_PER_SECOND = 64_000;
/** Less than about half a second is a slip of the finger. */
const LEAST_BYTES = 4_000;

export function voiceUri(fileName: string): string {
  return new File(Paths.document, VOICE_DIR, fileName).uri;
}

export function deleteVoiceFiles(fileNames: string[]): void {
  for (const name of fileNames) {
    try {
      const file = new File(Paths.document, VOICE_DIR, name);
      if (file.exists) file.delete();
    } catch (e) {
      console.warn('Could not delete a voice note', name, e);
    }
  }
}

function recorded(name: string): File | null {
  return RECORDER_DIRS.map(dir => new File(Paths.document, dir, name + VOICE_EXTENSION)).find(f => f.exists) ?? null;
}

/**
 * Takes what the recorder wrote under `name` into the voice folder. Null when there is nothing worth
 * keeping. Without `seconds`, for a recording the app was closed on, the length comes from its size.
 */
export async function keepRecording(name: string, peaks: number[], seconds?: number): Promise<VoiceNote | null> {
  const file = recorded(name);
  if (!file) return null;
  if ((file.size ?? 0) < LEAST_BYTES) {
    file.delete();
    return null;
  }
  const length = seconds ?? ((file.size ?? 0) * 8) / VOICE_BITS_PER_SECOND;
  const folder = new Directory(Paths.document, VOICE_DIR);
  if (!folder.exists) folder.create({ intermediates: true, idempotent: true });
  const fileName = name + VOICE_EXTENSION;
  await file.move(new File(folder, fileName), { overwrite: true });
  return { id: name, fileName, seconds: Math.max(1, Math.round(length)), peaks };
}

export function newRecordingName(): string {
  return randomUUID();
}

export function voiceExists(fileName: string): boolean {
  return new File(Paths.document, VOICE_DIR, fileName).exists;
}
