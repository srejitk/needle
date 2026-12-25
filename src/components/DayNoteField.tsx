import { useEffect, useState, type ReactElement } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { useDraftStore } from '../store/useDraftStore';
import { useThreadStore } from '../store/useThreadStore';
import { AppText } from './AppText';
import { LineInput } from './LineInput';
import { SoftButton } from './SoftButton';
import { TroubleLine } from './TroubleLine';

const DAY_NOTE_MAX = 1000;

interface Props {
  logDate: string;
  /** What the day already says, or null. Read once: give the field a key per day. */
  stored: string | null;
}

/** The person's own words for a day, tied to no effort. Emptying it and keeping it takes them off. */
export function DayNoteField({ logDate, stored }: Props): ReactElement {
  const keepNote = useThreadStore(s => s.keepNote);
  const keepDraft = useDraftStore(s => s.setDay);
  const [kept, setKept] = useState(stored ?? '');
  const [text, setText] = useState(() => useDraftStore.getState().days[logDate] ?? stored ?? '');
  const [busy, setBusy] = useState(false);
  const [justKept, setJustKept] = useState(false);
  const [trouble, setTrouble] = useState<string | null>(null);
  const changed = text.trim() !== kept;

  // Leaving without keeping it holds on to what was typed.
  useEffect(() => {
    keepDraft(logDate, changed ? text : null);
  }, [changed, text, logDate, keepDraft]);

  const keep = (): void => {
    if (busy) return;
    const words = text.trim();
    setBusy(true);
    setTrouble(null);
    keepNote(logDate, words || null)
      .then(() => {
        setKept(words);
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
    <View style={{ gap: 14 }}>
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
