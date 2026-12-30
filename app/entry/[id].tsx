import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState, type ReactElement } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../../src/components/AppText';
import { AreaChips } from '../../src/components/AreaChips';
import { SpanningThread } from '../../src/components/HangingThread';
import { LargePrints } from '../../src/components/LargePrints';
import { Screen } from '../../src/components/Screen';
import { SoftButton } from '../../src/components/SoftButton';
import { TextAction } from '../../src/components/TextAction';
import { TopBar } from '../../src/components/TopBar';
import { TroubleLine } from '../../src/components/TroubleLine';
import { VoicePlayer } from '../../src/components/VoicePlayer';
import { useAreaNames } from '../../src/hooks/useAreaNames';
import { useClock } from '../../src/hooks/useClock';
import { useLeave } from '../../src/hooks/useLeave';
import { entryMeta, formatFullDate, hasWhy, isRestDay, restDayName } from '../../src/logic/journal';
import { useDraftStore } from '../../src/store/useDraftStore';
import { useJournalStore } from '../../src/store/useJournalStore';
import { screenPadding, spacing } from '../../src/theme/tokens';
import { useColors } from '../../src/theme/useTheme';
import { useTimeFormat } from '../../src/time/useTimeFormat';

/** One entry, whole, with the ones before and after it a tap away. */
export default function EntryScreen(): ReactElement {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const leave = useLeave();
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const { width } = useWindowDimensions();
  const { today } = useClock();
  const names = useAreaNames();
  const format = useTimeFormat();
  const entries = useJournalStore(s => s.entries);
  const [trouble, setTrouble] = useState<string | null>(null);
  const index = entries.findIndex(e => e.id === id);
  const entry = entries[index];

  if (!entry) {
    return (
      <Screen>
        <TopBar label="Close" onPress={leave} />
        <AppText variant="title" ink="quiet" style={{ paddingHorizontal: screenPadding, paddingTop: 40 }}>
          This isn’t on your thread any more.
        </AppText>
      </Screen>
    );
  }

  const attempt = (work: () => Promise<unknown>): void => {
    setTrouble(null);
    work().catch(e => {
      console.warn('That did not work', e);
      setTrouble("That didn't save. Try again.");
    });
  };
  const change = (): void => {
    useDraftStore.getState().change(entry);
    router.push('/write');
  };
  const takeOff = (): void =>
    attempt(async () => {
      await useJournalStore.getState().takeOff(entry.id);
      router.replace(`/gone/${entry.id}`);
    });

  const rest = isRestDay(entry);
  const waiting = entry.photos.length > 0 && !hasWhy(entry) && !entry.did;
  const meta = entryMeta(entry, entry.areaId ? names.get(entry.areaId) : undefined, format);
  const older = entries[index + 1];
  const newer = entries[index - 1];

  return (
    <Screen>
      <TopBar label="Close" onPress={leave} />
      <ScrollView key={entry.id} contentContainerStyle={{ paddingTop: 8, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        <View style={{ paddingHorizontal: screenPadding, gap: spacing.xl }}>
          <View style={{ gap: spacing.xs }}>
            <AppText variant="title" accessibilityRole="header">
              {formatFullDate(entry.logDate, today)}
            </AppText>
            {meta ? <AppText variant="label">{meta}</AppText> : null}
          </View>
          {entry.photos.length > 0 ? <LargePrints photos={entry.photos} width={width - screenPadding * 2} /> : null}
        </View>
        {rest ? <SpanningThread hard={entry.kind === 'hard'} /> : <View style={{ height: spacing.xl }} />}
        <View style={{ paddingHorizontal: screenPadding, gap: spacing.xl }}>
          {rest ? (
            <AppText variant="lead">
              {`${restDayName(entry)} ${entry.kind === 'hard' ? 'You got through it.' : 'You kept it anyway.'}`}
            </AppText>
          ) : null}
          {entry.voice ? <VoicePlayer voice={entry.voice} /> : null}
          {entry.text ? <AppText variant={entry.text.length > 160 ? 'quoteSmall' : 'quote'}>{entry.text}</AppText> : null}
          {entry.did ? <AppText variant={entry.text ? 'label' : 'lead'}>{entry.did}</AppText> : null}
          {waiting ? (
            <View style={{ gap: spacing.md, alignItems: 'flex-start' }}>
              <AppText variant="lead">Why this one? You can still say.</AppText>
              <SoftButton label="Say why" onPress={change} />
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 28, rowGap: 24, paddingTop: spacing.sm }}>
            {waiting ? null : <TextAction label={rest ? 'Say a little more' : 'Change this day'} onPress={change} />}
            {rest ? (
              <TextAction
                label={entry.kind === 'hard' ? 'It was just slow' : 'It was a hard day'}
                onPress={() => attempt(() => useJournalStore.getState().setKind(entry.id, entry.kind === 'hard' ? 'slow' : 'hard'))}
              />
            ) : null}
            <TextAction label="Take it off" onPress={takeOff} tone="quiet" />
          </View>
          <TroubleLine>{trouble}</TroubleLine>
          {rest ? null : (
            <AreaChips value={entry.areaId} onChange={area => attempt(() => useJournalStore.getState().setArea(entry.id, area))} />
          )}
        </View>
      </ScrollView>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          borderTopWidth: 1,
          borderTopColor: colors.hairline,
          paddingHorizontal: screenPadding,
          paddingTop: 20,
          paddingBottom: insets.bottom + 20,
        }}
      >
        {/* In place, so Close always leads back to where they came from. */}
        {older ? <TextAction label="Earlier" onPress={() => router.setParams({ id: older.id })} tone="quiet" /> : <View />}
        {newer ? <TextAction label="Later" onPress={() => router.setParams({ id: newer.id })} tone="quiet" side="end" /> : <View />}
      </View>
    </Screen>
  );
}
