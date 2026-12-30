import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { chooseCopyFolder, makeAutoCopy } from '../../src/backup/autoCopy';
import { AppText } from '../../src/components/AppText';
import { AreaChips } from '../../src/components/AreaChips';
import { EntryPaper } from '../../src/components/EntryPaper';
import { HangingThread, SpanningThread } from '../../src/components/HangingThread';
import { MemoryCard } from '../../src/components/MemoryCard';
import { Screen } from '../../src/components/Screen';
import { TextAction } from '../../src/components/TextAction';
import { TroubleLine } from '../../src/components/TroubleLine';
import { VoicePlayer } from '../../src/components/VoicePlayer';
import { tied } from '../../src/components/tick';
import { getDB } from '../../src/db/client';
import { useClock } from '../../src/hooks/useClock';
import { formatShortDate, giveBack, hasWhy, isRestDay, restDayName } from '../../src/logic/journal';
import { requestReminderPermission } from '../../src/reminders/reminders';
import { useDraftStore } from '../../src/store/useDraftStore';
import { useJournalStore } from '../../src/store/useJournalStore';
import { useSettingsStore } from '../../src/store/useSettingsStore';
import { screenPadding, spacing } from '../../src/theme/tokens';
import { useColors } from '../../src/theme/useTheme';
import { useTimeFormat } from '../../src/time/useTimeFormat';

const LAND_MS = 280;
const FIRST_LAND_MS = 650;
/** A copy is offered once there is this much to lose. */
const DAYS_BEFORE_COPY = 3;

/** Puts a print down on the thread from a little above it. */
function Landing({ ms, children }: { ms: number; children: ReactNode }): ReactElement {
  const down = useSharedValue(0);
  useEffect(() => {
    down.value = withTiming(1, { duration: ms, easing: Easing.out(Easing.cubic) });
  }, [down, ms]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.4 + down.value * 0.6,
    transform: [{ translateY: (1 - down.value) * 60 }, { scale: 1.16 - down.value * 0.16 }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

function Offer({ text, children }: { text: string; children: ReactNode }): ReactElement {
  const colors = useColors();
  return (
    <Animated.View
      entering={FadeIn.duration(400).delay(500)}
      style={{ borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: 20, gap: spacing.xl }}
    >
      <AppText variant="body">{text}</AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 28, rowGap: 24 }}>{children}</View>
    </Animated.View>
  );
}

/** It is on the thread now. The place to undo it, change it, or say what kind of day it was. */
export default function KeptScreen(): ReactElement {
  const { id, landed } = useLocalSearchParams<{ id: string; landed?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const format = useTimeFormat();
  const { today } = useClock();
  const { width, height } = useWindowDimensions();
  const entries = useJournalStore(s => s.entries);
  const kept = useJournalStore(s => s.justKept);
  const settings = useSettingsStore(s => s.settings);
  const setSetting = useSettingsStore(s => s.set);
  const [trouble, setTrouble] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const entry = entries.find(e => e.id === id);
  const first = kept?.id === id && kept.first;
  const changed = kept?.id === id && kept.before !== null;

  useEffect(tied, []);

  const memory = useMemo(() => (entry && !first ? giveBack(entries, today, entry) : null), [entries, today, entry, first]);
  const days = useMemo(() => new Set(entries.map(e => e.logDate)).size, [entries]);

  const attempt = (work: () => Promise<unknown>): void => {
    setTrouble(null);
    work().catch(e => {
      console.warn('That did not work', e);
      setTrouble("That didn't save. Try again.");
    });
  };

  if (!entry) return <Screen>{null}</Screen>;
  const rest = isRestDay(entry);

  const undo = (): void =>
    attempt(async () => {
      await useJournalStore.getState().undo();
      router.replace(changed ? `/entry/${entry.id}` : `/gone/${entry.id}`);
    });
  const change = (): void => {
    useDraftStore.getState().change(entry);
    router.replace('/write');
  };

  const offerReminder = !settings.reminderAsked;
  const offerCopy = !offerReminder && !settings.copyAsked && !settings.autoCopy && days >= DAYS_BEFORE_COPY;
  const yesRemind = (): void =>
    attempt(async () => {
      const permission = await requestReminderPermission();
      await setSetting('remindersOn', permission === 'granted');
      await setSetting('reminderAsked', true);
      setNote(
        permission === 'granted'
          ? `Set for around ${format(settings.reminderTime)}. You can change it in Settings.`
          : 'Your phone is keeping notifications off. You can turn the reminder on in Settings later.',
      );
    });
  const yesCopy = (): void =>
    attempt(async () => {
      if (!(await chooseCopyFolder())) return;
      await setSetting('copyAsked', true);
      const saved = await makeAutoCopy(getDB());
      setNote(saved ? 'The first copy is in that folder.' : "The copy didn't save. You can choose another folder in Settings.");
    });

  const paper = <EntryPaper entry={entry} maxWidth={Math.min(300, width - screenPadding * 2)} maxHeight={height * 0.34} />;

  return (
    <Screen>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: screenPadding, paddingTop: 20, paddingBottom: 12, zIndex: 1 }}>
        <TextAction label="Done" onPress={() => router.dismissTo('/')} side="end" />
      </View>
      <ScrollView
        contentContainerStyle={{ paddingTop: 20, paddingBottom: insets.bottom + 40, gap: spacing.xl }}
        showsVerticalScrollIndicator={false}
      >
        {rest ? (
          <SpanningThread hard={entry.kind === 'hard'} />
        ) : (
          <HangingThread length={76} knot={{ area: entry.areaId }} landing={landed ? (first ? 'first' : 'next') : null}>
            {landed && !reduceMotion ? (
              <Landing ms={first ? FIRST_LAND_MS : LAND_MS}>{paper}</Landing>
            ) : (
              paper
            )}
          </HangingThread>
        )}
        <View style={{ paddingHorizontal: screenPadding, gap: spacing.xl }}>
          <View style={{ gap: spacing.md }}>
            {rest ? (
              <>
                <AppText variant="display" accessibilityLiveRegion="polite">
                  {restDayName(entry)}
                </AppText>
                <AppText variant="label">Kept. That’s all it needs.</AppText>
              </>
            ) : (
              <AppText variant="label" accessibilityLiveRegion="polite">
                {entry.logDate === today ? 'Kept today' : `Kept on ${formatShortDate(entry.logDate, today)}`}
              </AppText>
            )}
            {entry.voice ? <VoicePlayer voice={entry.voice} /> : null}
            {entry.text && (rest || entry.photos.length > 0) ? <AppText variant="quoteSmall">{entry.text}</AppText> : null}
            {!rest && !hasWhy(entry) && !entry.did ? (
              <AppText variant="body">The why can wait. You’ll find it in Look back.</AppText>
            ) : null}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 28, rowGap: 24 }}>
            {kept?.id === id ? <TextAction label="Undo" onPress={undo} /> : null}
            {rest ? (
              <TextAction
                label={entry.kind === 'hard' ? 'It was just slow' : 'It was a hard day'}
                onPress={() => attempt(() => useJournalStore.getState().setKind(entry.id, entry.kind === 'hard' ? 'slow' : 'hard'))}
              />
            ) : null}
            <TextAction label={rest ? 'Say a little more' : 'Change it'} onPress={change} />
          </View>
          <TroubleLine>{trouble}</TroubleLine>
          {rest ? null : (
            <View>
              <AppText variant="label">Part of your life, if you like</AppText>
              <AreaChips value={entry.areaId} onChange={area => attempt(() => useJournalStore.getState().setArea(entry.id, area))} />
            </View>
          )}
          <TroubleLine>{note}</TroubleLine>
          {note ? null : offerReminder ? (
            <Offer text="Want a quiet reminder in the evening? Only on days with nothing kept.">
              <TextAction label={`Yes, around ${format(settings.reminderTime)}`} onPress={yesRemind} />
              <TextAction label="Not now" onPress={() => attempt(() => setSetting('reminderAsked', true))} tone="quiet" />
            </Offer>
          ) : offerCopy ? (
            <Offer text={`${days} days kept. A weekly copy brings them back if you lose this phone.`}>
              <TextAction label="Choose a folder" onPress={yesCopy} />
              <TextAction label="Not now" onPress={() => attempt(() => setSetting('copyAsked', true))} tone="quiet" />
            </Offer>
          ) : memory ? (
            <MemoryCard
              entry={memory.entry}
              when={memory.sameDate ? memory.when : `And here’s one back, from ${formatShortDate(memory.entry.logDate, today)}`}
            />
          ) : null}
        </View>
      </ScrollView>
    </Screen>
  );
}
