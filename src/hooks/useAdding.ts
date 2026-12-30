import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import type { EntryKind } from '../db/types';
import { todayString } from '../logic/dates';
import { knownPlace } from '../logic/photoDetails';
import { MAX_PHOTOS } from '../logic/photos';
import { pickPhotos } from '../photos/pickPhotos';
import { storePhotos } from '../photos/storePhotos';
import { EMPTY_CONTENT, useDraftStore } from '../store/useDraftStore';
import { useJournalStore } from '../store/useJournalStore';

export interface Adding {
  /** Photos are being opened. */
  busy: boolean;
  trouble: string | null;
  /** Opens the phone's photo picker, then the composer. */
  photos: () => void;
  words: () => void;
  slowDay: () => void;
}

/** The three ways to put something on a day. Without `day` it is today, or the day a photo was taken. */
export function useAdding(day?: string): Adding {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [trouble, setTrouble] = useState<string | null>(null);
  // A second tap before the first has done its work must not add twice.
  const running = useRef(false);

  const run = (work: () => Promise<void>, failure: string) => (): void => {
    if (running.current) return;
    running.current = true;
    setTrouble(null);
    work()
      .catch(e => {
        console.warn(failure, e);
        setTrouble(failure);
      })
      .finally(() => {
        running.current = false;
        setBusy(false);
      });
  };

  return {
    busy,
    trouble,
    photos: run(async () => {
      const picked = await pickPhotos(MAX_PHOTOS);
      if (!picked) return;
      setBusy(true);
      const photos = await storePhotos(picked.images);
      const { at, lat, lon } = picked.details;
      const today = todayString();
      const taken = picked.details.day && picked.details.day <= today ? picked.details.day : null;
      const place = knownPlace(lat, lon, useJournalStore.getState().entries);
      useDraftStore.getState().begin({ logDate: day ?? taken ?? today, photos, at, lat, lon, place }, taken);
      router.push('/write');
    }, "That photo didn't open. Check there is room on the phone, or try another one."),
    words: run(async () => {
      useDraftStore.getState().begin({ logDate: day ?? todayString() });
      router.push('/write');
    }, "That didn't open. Try again."),
    slowDay: run(async () => {
      const kind: EntryKind = 'slow';
      const id = await useJournalStore.getState().keep({ ...EMPTY_CONTENT, kind, logDate: day ?? todayString() });
      router.push(`/kept/${id}`);
    }, "That didn't save. Try again."),
  };
}
