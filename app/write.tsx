import { Image } from 'expo-image';
import { Redirect, useRouter } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState, type ReactElement } from 'react';
import { BackHandler, Keyboard, Linking, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../src/components/AppText';
import { LineInput } from '../src/components/LineInput';
import { PressableFade } from '../src/components/PressableFade';
import { Print } from '../src/components/Print';
import { RoundButton } from '../src/components/RoundButton';
import { Screen } from '../src/components/Screen';
import { SoftButton } from '../src/components/SoftButton';
import { TextAction } from '../src/components/TextAction';
import { TopBar } from '../src/components/TopBar';
import { TroubleLine } from '../src/components/TroubleLine';
import { VoicePlayer } from '../src/components/VoicePlayer';
import { Wave } from '../src/components/Wave';
import type { PhotoFile } from '../src/db/types';
import { useClock } from '../src/hooks/useClock';
import { useKeyboardHeight } from '../src/hooks/useKeyboardHeight';
import { QUESTIONS, WORD_QUESTIONS, formatFullDate, formatShortDate } from '../src/logic/journal';
import { MAX_PHOTOS, fitPrint } from '../src/logic/photos';
import { formatSeconds } from '../src/logic/voice';
import { photoUri } from '../src/photos/photoUri';
import { pickPhotos } from '../src/photos/pickPhotos';
import { storePhotos } from '../src/photos/storePhotos';
import { hasContent, useDraftStore, type Draft } from '../src/store/useDraftStore';
import { useJournalStore } from '../src/store/useJournalStore';
import { screenPadding, spacing } from '../src/theme/tokens';
import { useColors } from '../src/theme/useTheme';
import { pickDate } from '../src/time/pickDate';
import { useRecorder, type VoiceRecorder } from '../src/voice/useRecorder';

const MAX_WORDS = 4000;
const MAX_PLACE = 80;

function titleOf({ content }: Draft): string {
  if (content.kind === 'hard') return 'A hard day';
  if (content.kind === 'slow') return 'A slow day';
  if (content.photos.length > 1) return 'Why these?';
  return content.photos.length === 1 ? 'Why this one?' : 'What do you want to remember?';
}

function goesOn({ content, photoDay }: Draft, today: string): string {
  if (content.logDate === photoDay && photoDay !== today) return `Taken ${formatShortDate(photoDay, today)}, so it goes there.`;
  return content.logDate === today ? 'Goes on today.' : `Goes on ${formatFullDate(content.logDate, today)}.`;
}

/** The photos, the first one large. Tapping another makes it the first. */
function Photos({ photos, busy, onAdd }: { photos: PhotoFile[]; busy: boolean; onAdd: () => void }): ReactElement {
  const { width, height } = useWindowDimensions();
  const colors = useColors();
  const set = useDraftStore(s => s.set);
  const [first] = photos;
  const size = fitPrint(first, width - screenPadding * 2, height * 0.4, 9);
  return (
    <View style={{ gap: spacing.lg }}>
      <View style={{ alignItems: 'center' }}>
        <Print fileName={first.fileName} width={size.width} height={size.height} border={9} radius={3} tilt={0} accessibilityLabel="Your photo" />
      </View>
      {photos.length > 1 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {photos.map((photo, i) => (
            <PressableFade
              key={photo.id}
              onPress={() => set({ photos: [photo, ...photos.filter(p => p.id !== photo.id)] })}
              accessibilityRole="button"
              accessibilityLabel={`Photo ${i + 1} of ${photos.length}`}
              accessibilityHint="Puts it first"
              accessibilityState={{ selected: i === 0 }}
              style={{ padding: 3, borderWidth: 1, borderColor: i === 0 ? colors.stone : 'transparent', borderRadius: 3 }}
            >
              <Image source={{ uri: photoUri(photo.thumbName) }} style={{ width: 48, height: 48 }} contentFit="cover" />
            </PressableFade>
          ))}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 28, rowGap: 20 }}>
        {photos.length < MAX_PHOTOS ? (
          <TextAction label={busy ? 'Opening your photo…' : 'Add another'} onPress={onAdd} disabled={busy} tone="quiet" />
        ) : null}
        <TextAction label="Take this one out" onPress={() => set({ photos: photos.slice(1) })} tone="quiet" />
      </View>
    </View>
  );
}

function Voice({ draft, recorder }: { draft: Draft; recorder: VoiceRecorder }): ReactElement {
  const set = useDraftStore(s => s.set);
  const { recording, trouble, blocked, start, stop } = recorder;
  const { voice } = draft.content;
  const record = (): void => {
    Keyboard.dismiss();
    start();
  };
  return (
    <View style={{ gap: spacing.lg }}>
      {recording ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <RoundButton icon="stop" label="Stop recording" onPress={stop} live />
          <View style={{ flex: 1, gap: 2 }}>
            <Wave peaks={[0, ...recording.levels, 0]} live />
            <AppText variant="caption">{`Listening, ${formatSeconds(recording.seconds)}`}</AppText>
          </View>
        </View>
      ) : voice ? (
        <>
          <VoicePlayer key={voice.id} voice={voice} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 28, rowGap: 20 }}>
            <TextAction label="Say it again" onPress={record} />
            <TextAction label="Remove it" onPress={() => set({ voice: null })} tone="quiet" />
          </View>
        </>
      ) : (
        <PressableFade
          onPress={record}
          accessible={false}
          importantForAccessibility="no"
          style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}
        >
          <RoundButton icon="mic" label="Say it out loud" onPress={record} />
          <AppText variant="lead">Say it out loud</AppText>
        </PressableFade>
      )}
      <TroubleLine>{trouble}</TroubleLine>
      {blocked ? <TextAction label="Open the phone's settings" onPress={() => Linking.openSettings()} /> : null}
    </View>
  );
}

function Composer({ draft }: { draft: Draft }): ReactElement {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { today } = useClock();
  const keyboard = useKeyboardHeight();
  const set = useDraftStore(s => s.set);
  const recorder = useRecorder();
  const { content } = draft;
  const { photos } = content;
  const [question, setQuestion] = useState(0);
  const [naming, setNaming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [asking, setAsking] = useState(false);
  const [trouble, setTrouble] = useState<string | null>(null);
  const opened = useRef(JSON.stringify(content));
  const before = useJournalStore(s => s.entries.find(e => e.id === draft.entryId));

  const listening = recorder.recording !== null;
  const canKeep = hasContent(content) || listening || content.kind !== 'entry' || Boolean(before?.did);
  const questions = photos.length > 0 ? QUESTIONS : WORD_QUESTIONS;
  const told = Boolean(content.text?.trim() || content.voice || listening);

  const addPhotos = async (): Promise<void> => {
    if (busy) return;
    setTrouble(null);
    try {
      const picked = await pickPhotos(MAX_PHOTOS - photos.length);
      if (!picked) return;
      setBusy(true);
      useDraftStore.getState().addPhotos(await storePhotos(picked.images));
    } catch (e) {
      console.warn('Could not add the photo', e);
      setTrouble("That photo didn't open. Try another one.");
    } finally {
      setBusy(false);
    }
  };

  const keep = async (): Promise<void> => {
    if (saving || busy) return;
    setSaving(true);
    setTrouble(null);
    try {
      await recorder.stop();
      const { draft: latest } = useDraftStore.getState();
      // A recording that was too short leaves nothing behind.
      if (latest && !hasContent(latest.content) && content.kind === 'entry' && !before?.did) {
        setSaving(false);
        return;
      }
      const id = await useDraftStore.getState().keep();
      router.replace(`/kept/${id}?landed=1`);
    } catch (e) {
      console.warn('Could not keep it', e);
      setTrouble("That didn't save. Try again.");
      setSaving(false);
    }
  };

  const letGo = async (): Promise<void> => {
    await recorder.stop();
    useDraftStore.getState().discard();
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };
  /** Nothing said or added is thrown away without asking. */
  const close = (): void => {
    const touched = listening || JSON.stringify(content) !== opened.current || (!draft.entryId && hasContent(content));
    if (touched && !asking) setAsking(true);
    else if (asking) setAsking(false);
    else letGo();
  };
  const onBack = useEffectEvent(() => {
    close();
    return true;
  });
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => onBack());
    return () => sub.remove();
  }, []);

  const changeDay = (): void => {
    pickDate(content.logDate, today)
      .then(day => {
        if (day) set({ logDate: day });
      })
      .catch(e => {
        console.warn('Could not open the calendar', e);
        setTrouble("The calendar didn't open. Try again.");
      });
  };

  return (
    <Screen>
      <TopBar label="Close" onPress={close} disabled={saving} />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: screenPadding, paddingTop: spacing.sm, paddingBottom: spacing.xxxl, gap: spacing.xxl }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {photos.length > 0 ? <Photos photos={photos} busy={busy} onAdd={addPhotos} /> : null}
        <View style={{ gap: spacing.lg }}>
          <AppText variant="display" accessibilityRole="header">
            {titleOf(draft)}
          </AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 14 }}>
            <AppText variant="label">{goesOn(draft, today)}</AppText>
            <TextAction label="Change the day" onPress={changeDay} />
          </View>
        </View>
        <Voice draft={draft} recorder={recorder} />
        <View style={{ gap: spacing.lg }}>
          <LineInput
            label="Or write it"
            value={content.text ?? ''}
            onChangeText={text => set({ text })}
            placeholder={questions[question % questions.length]}
            size="note"
            maxLength={MAX_WORDS}
            newlines
          />
          {told ? null : <TextAction label="Ask me something else" onPress={() => setQuestion(q => q + 1)} tone="quiet" />}
        </View>
        {content.place !== null || naming || content.lat !== null ? (
          <LineInput
            label="Where was this?"
            value={content.place ?? ''}
            onChangeText={place => set({ place: place || null })}
            placeholder={content.lat !== null ? 'Name it once, and Needle knows it next time' : 'Home, the lake, Mira’s kitchen'}
            size="note"
            maxLength={MAX_PLACE}
            autoFocus={naming}
            returnKeyType="done"
            dismissOnSubmit
          />
        ) : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 28, rowGap: 20 }}>
          {photos.length === 0 && content.kind === 'entry' ? (
            <TextAction label={busy ? 'Opening your photo…' : 'Add a photo'} onPress={addPhotos} disabled={busy} tone="quiet" />
          ) : null}
          {content.place === null && !naming && content.lat === null ? (
            <TextAction label="Add a place" onPress={() => setNaming(true)} tone="quiet" />
          ) : null}
        </View>
      </ScrollView>
      <View
        style={{
          paddingHorizontal: screenPadding,
          paddingTop: spacing.md,
          paddingBottom: keyboard > 0 ? 8 : insets.bottom + 16,
          gap: spacing.md,
        }}
      >
        <TroubleLine>{trouble}</TroubleLine>
        {asking ? (
          <View accessibilityLiveRegion="polite" style={{ gap: spacing.lg }}>
            <AppText variant="body">{draft.entryId ? 'Your changes aren’t kept yet.' : 'This isn’t kept yet.'}</AppText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 24, rowGap: 8 }}>
              <SoftButton label="Keep it" onPress={keep} disabled={!canKeep || saving} />
              <View>
                <TextAction label="Let it go" onPress={letGo} />
              </View>
              <View>
                <TextAction label="Carry on" onPress={() => setAsking(false)} tone="quiet" />
              </View>
            </View>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.lg }}>
            <AppText variant="caption" style={{ flex: 1 }}>
              {photos.length > 0 && !told ? 'You can say why another day.' : ''}
            </AppText>
            <SoftButton label={saving ? 'Keeping it…' : 'Keep it'} onPress={keep} disabled={!canKeep || saving || busy} />
          </View>
        )}
      </View>
      <View style={{ height: keyboard }} />
    </Screen>
  );
}

/** Adding to a day, or changing what is there. */
export default function WriteScreen(): ReactElement {
  const draft = useDraftStore(s => s.draft);
  const [started] = useState(draft !== null);
  if (!started) return <Redirect href="/" />;
  // On the way out the draft is already gone. An empty page, for the moment that takes.
  return draft ? <Composer draft={draft} /> : <Screen>{null}</Screen>;
}
