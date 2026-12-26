import { useEffect, useState, type ReactElement } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import type { DayPhoto } from '../db/types';
import { MAX_DAY_PHOTOS } from '../logic/photos';
import { pickPhotos } from '../photos/pickPhotos';
import type { DayPhotoChoice } from '../store/keepDay';
import { useDraftStore } from '../store/useDraftStore';
import { useThreadStore } from '../store/useThreadStore';
import { AppText } from './AppText';
import { LineInput } from './LineInput';
import { PhotoSlot } from './PhotoSlot';
import { SoftButton } from './SoftButton';
import { TroubleLine } from './TroubleLine';

const DAY_NOTE_MAX = 1000;

interface Props {
  logDate: string;
  /** What the day already has. Read once: give the field a key per day. */
  stored: { note: string | null; photos: DayPhoto[] };
}

/** A day's own words and photos, tied to no effort. Emptying it and keeping it takes them off. */
export function KeepDayField({ logDate, stored }: Props): ReactElement {
  const keepDay = useThreadStore(s => s.keepDay);
  const keepDraft = useDraftStore(s => s.setDay);
  const [kept, setKept] = useState(stored.note ?? '');
  const [text, setText] = useState(() => useDraftStore.getState().days[logDate]?.note ?? stored.note ?? '');
  // null leaves the day's photos as they are; a list (even an empty one) replaces them.
  const [picked, setPicked] = useState<DayPhotoChoice[] | null>(
    () => useDraftStore.getState().days[logDate]?.photos ?? null,
  );
  const [keptPhotos, setKeptPhotos] = useState(stored.photos);
  const photos: DayPhotoChoice[] = picked ?? keptPhotos;
  const [busy, setBusy] = useState(false);
  const [justKept, setJustKept] = useState(false);
  const [trouble, setTrouble] = useState<string | null>(null);
  const changed = text.trim() !== kept || picked !== null;

  // Leaving without keeping it holds on to what was typed.
  useEffect(() => {
    keepDraft(logDate, changed ? { note: text, photos: picked } : null);
  }, [changed, text, picked, logDate, keepDraft]);

  const choosePhotos = (): void => {
    if (busy) return;
    setTrouble(null);
    pickPhotos(MAX_DAY_PHOTOS - photos.length)
      .then(found => {
        if (!found || found.length === 0) return;
        setPicked([...photos, ...found]);
        setJustKept(false);
      })
      .catch(e => {
        console.warn('Could not open the photo picker', e);
        setTrouble("Your photos didn't open. Try again.");
      });
  };

  const keep = (): void => {
    if (busy) return;
    const words = text.trim();
    setBusy(true);
    setTrouble(null);
    keepDay(logDate, words || null, picked)
      .then(found => {
        setKept(words);
        setKeptPhotos(found);
        setPicked(null);
        setJustKept(true);
        AccessibilityInfo.announceForAccessibility('Kept.');
      })
      .catch(e => {
        console.warn('Could not save the day', e);
        setTrouble("That didn't save. Try again.");
      })
      .finally(() => setBusy(false));
  };

  return (
    <View style={{ gap: 22 }}>
      <LineInput
        size="note"
        label="In your own words"
        placeholder="Anything else about this day"
        value={text}
        onChangeText={next => {
          setText(next);
          setJustKept(false);
        }}
        maxLength={DAY_NOTE_MAX}
        newlines
      />
      <PhotoSlot
        photos={photos}
        max={MAX_DAY_PHOTOS}
        emptyLabel="Add photos of this day, up to six"
        busy={busy}
        onAdd={choosePhotos}
        onRemove={index => {
          setPicked(photos.filter((_, i) => i !== index));
          setJustKept(false);
        }}
      />
      <TroubleLine>{trouble}</TroubleLine>
      {changed ? (
        <View style={{ alignSelf: 'flex-end' }}>
          <SoftButton label="Keep it" onPress={keep} disabled={busy} />
        </View>
      ) : justKept ? (
        <AppText variant="label">Kept.</AppText>
      ) : null}
    </View>
  );
}
