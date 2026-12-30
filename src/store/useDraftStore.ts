import { create } from 'zustand';
import type { Entry, EntryContent, PhotoFile } from '../db/types';
import { plainPeaks } from '../logic/voice';
import { deletePhotoFiles } from '../photos/storePhotos';
import { deleteVoiceFiles, keepRecording } from '../voice/voiceFiles';
import { useJournalStore } from './useJournalStore';
import { useSettingsStore } from './useSettingsStore';

/** The entry being written. Saved as it changes, so closing the app part-way loses nothing. */
export interface Draft {
  /** The entry being changed; null for a new one. */
  entryId: string | null;
  content: EntryContent;
  /** The day its photo says it was taken, when that is where it was put. */
  photoDay: string | null;
  /** A recording in progress, to be found again if the app closes on it. */
  recording: string | null;
  /** Files made for this draft. The ones it doesn't end up with are deleted. */
  made: { photos: PhotoFile[]; voice: string[] };
}

export const EMPTY_CONTENT: Omit<EntryContent, 'logDate'> = {
  kind: 'entry',
  text: null,
  place: null,
  at: null,
  lat: null,
  lon: null,
  photos: [],
  voice: null,
};

export function hasContent({ text, photos, voice }: Pick<EntryContent, 'text' | 'photos' | 'voice'>): boolean {
  return Boolean(text?.trim() || voice || photos.length > 0);
}

const SAVE_MS = 400;
let timer: ReturnType<typeof setTimeout> | undefined;

function save(draft: Draft | null): Promise<void> {
  clearTimeout(timer);
  return useSettingsStore
    .getState()
    .set('draft', draft && JSON.stringify(draft))
    .catch(e => console.warn('Could not save the draft', e));
}

/** Deletes what this draft made and `kept` doesn't use. */
function clearUp(draft: Draft, kept: EntryContent | null): void {
  const photos = new Set(kept?.photos.map(p => p.id));
  deletePhotoFiles(draft.made.photos.filter(p => !photos.has(p.id)).flatMap(p => [p.fileName, p.thumbName]));
  deleteVoiceFiles(draft.made.voice.filter(name => name !== kept?.voice?.fileName));
}

function parse(json: string | null): Draft | null {
  if (!json) return null;
  try {
    const draft = JSON.parse(json) as Partial<Draft>;
    return draft.content?.logDate && Array.isArray(draft.content.photos) && draft.made ? (draft as Draft) : null;
  } catch {
    return null;
  }
}

interface DraftState {
  draft: Draft | null;
  /** Finds what the app was closed on. */
  recover: () => Promise<void>;
  /** Starts a new entry. */
  begin: (content: Partial<EntryContent> & Pick<EntryContent, 'logDate'>, photoDay?: string | null) => void;
  /** Starts changing an entry. */
  change: (entry: Entry) => void;
  set: (patch: Partial<EntryContent>) => void;
  addPhotos: (photos: PhotoFile[]) => void;
  /** Remembers the recording that is about to start. Resolves once that is on disk. */
  startRecording: (name: string) => Promise<void>;
  /** Turns the finished recording into the voice note. Resolves to false when there was nothing in it. */
  finishRecording: (peaks: number[], seconds: number) => Promise<boolean>;
  /** Puts it on the thread. */
  keep: () => Promise<string>;
  discard: () => void;
}

export const useDraftStore = create<DraftState>((setState, get) => {
  const put = (draft: Draft, soon = false): void => {
    setState({ draft });
    clearTimeout(timer);
    if (soon) timer = setTimeout(() => save(get().draft), SAVE_MS);
    else save(draft);
  };
  return {
    draft: null,
    recover: async () => {
      const draft = parse(useSettingsStore.getState().settings.draft);
      if (!draft) {
        setState({ draft: null });
        return;
      }
      if (draft.recording) {
        const voice = await keepRecording(draft.recording, plainPeaks(draft.recording)).catch(() => null);
        if (voice) {
          draft.content.voice = voice;
          draft.made.voice.push(voice.fileName);
        }
        draft.recording = null;
      }
      if (hasContent(draft.content)) {
        put(draft);
        return;
      }
      setState({ draft: null });
      await save(null);
    },
    begin: (content, photoDay = null) => {
      const photos = content.photos ?? [];
      put({
        entryId: null,
        content: { ...EMPTY_CONTENT, ...content },
        photoDay,
        recording: null,
        made: { photos, voice: [] },
      });
    },
    change: entry => {
      const { logDate, kind, text, place, at, lat, lon, photos, voice } = entry;
      put({
        entryId: entry.id,
        content: { logDate, kind, text, place, at, lat, lon, photos, voice },
        photoDay: null,
        recording: null,
        made: { photos: [], voice: [] },
      });
    },
    set: patch => {
      const { draft } = get();
      if (draft) put({ ...draft, content: { ...draft.content, ...patch } }, 'text' in patch || 'place' in patch);
    },
    addPhotos: photos => {
      const { draft } = get();
      if (!draft) return;
      put({
        ...draft,
        content: { ...draft.content, photos: [...draft.content.photos, ...photos] },
        made: { ...draft.made, photos: [...draft.made.photos, ...photos] },
      });
    },
    startRecording: async name => {
      const { draft } = get();
      if (!draft) return;
      const next = { ...draft, recording: name };
      setState({ draft: next });
      await save(next);
    },
    finishRecording: async (peaks, seconds) => {
      const name = get().draft?.recording;
      if (!name) return false;
      const voice = await keepRecording(name, peaks, seconds);
      const { draft } = get();
      if (!draft) {
        if (voice) deleteVoiceFiles([voice.fileName]);
        return false;
      }
      put({
        ...draft,
        recording: null,
        content: voice ? { ...draft.content, voice } : draft.content,
        made: voice ? { ...draft.made, voice: [...draft.made.voice, voice.fileName] } : draft.made,
      });
      return voice !== null;
    },
    keep: async () => {
      const { draft } = get();
      if (!draft) throw new Error('Nothing to keep');
      const content: EntryContent = {
        ...draft.content,
        text: draft.content.text?.trim() || null,
        place: draft.content.place?.trim() || null,
      };
      const id = await useJournalStore.getState().keep(content, draft.entryId ?? undefined);
      clearUp(draft, content);
      setState({ draft: null });
      await save(null);
      return id;
    },
    discard: () => {
      const { draft } = get();
      if (!draft) return;
      clearUp(draft, null);
      setState({ draft: null });
      save(null);
    },
  };
});
