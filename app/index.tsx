import { Redirect, useRouter } from 'expo-router';
import { useEffect, useRef, type ReactElement, type ReactNode } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { AppText } from '../src/components/AppText';
import { Developing } from '../src/components/Developing';
import { EntryPaper } from '../src/components/EntryPaper';
import { EntryRow } from '../src/components/EntryRow';
import { HangingThread, SpanningThread } from '../src/components/HangingThread';
import { MemoryCard } from '../src/components/MemoryCard';
import { PressableFade } from '../src/components/PressableFade';
import { RELIVE_ICON, ReliveCard } from '../src/components/ReliveCard';
import { Tabs } from '../src/components/Tabs';
import { TextAction } from '../src/components/TextAction';
import { Tint } from '../src/components/Tint';
import { TroubleLine } from '../src/components/TroubleLine';
import { VoicePlayer } from '../src/components/VoicePlayer';
import type { Entry } from '../src/db/types';
import { useAdding, type Adding } from '../src/hooks/useAdding';
import { useAreaNames } from '../src/hooks/useAreaNames';
import { useClock } from '../src/hooks/useClock';
import { formatDayLabel, parseLogDate, previousDay } from '../src/logic/dates';
import { dayPart, entryLine, entryMeta, giveBack, hasWhy, isRestDay, lastWeek, restDayName, weekIsReady, type GivenBack } from '../src/logic/journal';
import { useDraftStore } from '../src/store/useDraftStore';
import { useJournalStore } from '../src/store/useJournalStore';
import { useSettingsStore } from '../src/store/useSettingsStore';
import { screenPadding, spacing } from '../src/theme/tokens';
import { useColors } from '../src/theme/useTheme';
import { useTimeFormat } from '../src/time/useTimeFormat';

/** How many of the days before are tied above what hangs now. */
const KNOTS = 4;

function Padded({ children, gap = 0 }: { children: ReactNode; gap?: number }): ReactElement {
  return <View style={{ paddingHorizontal: screenPadding, gap }}>{children}</View>;
}

/** The empty print at the end of the thread. */
function BlankPrint({ adding }: { adding: Adding }): ReactElement {
  const colors = useColors();
  return (
    <PressableFade
      onPress={adding.photos}
      disabled={adding.busy}
      accessibilityRole="button"
      accessibilityHint="Opens your photos. Needle sees only what you choose."
      style={{
        width: 216,
        minHeight: 172,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        padding: 16,
        borderRadius: 3,
        borderWidth: 1,
        borderColor: colors.pillBorder,
        backgroundColor: colors.paper,
      }}
    >
      <Svg width={30} height={30} viewBox="0 0 24 24">
        <Path d={RELIVE_ICON.plus} stroke={colors.stone} strokeWidth={1.3} strokeLinecap="round" />
      </Svg>
      <AppText variant="body">{adding.busy ? 'Opening your photo…' : 'Add a photo'}</AppText>
    </PressableFade>
  );
}

/** Mornings give a day back. */
function Morning({ memory, today, adding, openYesterday, knots }: { memory: GivenBack; today: string; adding: Adding; openYesterday: boolean; knots: Entry[] }): ReactElement {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const { entry } = memory;
  const paper = (
    <PressableFade
      onPress={() => router.push(`/entry/${entry.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`${memory.when}. ${entryLine(entry)}`}
      accessibilityHint="Opens this day"
    >
      <EntryPaper entry={entry} maxWidth={Math.min(300, width - screenPadding * 2)} maxHeight={height * 0.34} />
    </PressableFade>
  );
  return (
    <>
      <HangingThread length={64} before={knots.map(e => e.areaId)}>
        {memory.sameDate ? <Developing today={today}>{paper}</Developing> : paper}
      </HangingThread>
      <Padded gap={spacing.md}>
        <AppText variant="caption" style={{ paddingTop: spacing.lg }}>
          {memory.when}
        </AppText>
        {entry.voice ? <VoicePlayer voice={entry.voice} /> : null}
        {entry.text && entry.photos.length > 0 ? (
          <AppText variant="quoteSmall" numberOfLines={5}>
            {entry.text}
          </AppText>
        ) : null}
        <View style={{ paddingTop: spacing.xxl, gap: spacing.xl }}>
          <AppText variant="lead">And today?</AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 28, rowGap: 24 }}>
            <TextAction label={adding.busy ? 'Opening your photo…' : 'Add a photo'} onPress={adding.photos} disabled={adding.busy} />
            <TextAction label="Say or write it" onPress={adding.words} />
            <TextAction label="A slow day" onPress={adding.slowDay} />
          </View>
          {openYesterday ? (
            <TextAction
              label="Yesterday is still open, if you want it"
              onPress={() => router.push(`/blank/${previousDay(today)}`)}
              tone="quiet"
            />
          ) : null}
        </View>
      </Padded>
    </>
  );
}

/** Evenings ask for one. */
function Asking({ adding, knots }: { adding: Adding; knots: Entry[] }): ReactElement {
  return (
    <>
      <HangingThread length={112} before={knots.map(e => e.areaId)}>
        <BlankPrint adding={adding} />
      </HangingThread>
      <View style={{ alignItems: 'center', gap: spacing.xl, paddingTop: 36, paddingHorizontal: screenPadding }}>
        <TextAction label="Just say or write it" onPress={adding.words} />
        <TextAction label="It was a slow day" onPress={adding.slowDay} tone="quiet" />
      </View>
    </>
  );
}

/** What today holds, hanging there. */
function KeptToday({ entry, knots }: { entry: Entry; knots: Entry[] }): ReactElement {
  const router = useRouter();
  const names = useAreaNames();
  const format = useTimeFormat();
  const { width, height } = useWindowDimensions();
  const rest = isRestDay(entry);
  const meta = entryMeta(entry, entry.areaId ? names.get(entry.areaId) : undefined, format);
  const saySomething = (): void => {
    useDraftStore.getState().change(entry);
    router.push('/write');
  };
  return (
    <>
      {rest ? (
        <SpanningThread hard={entry.kind === 'hard'} />
      ) : (
        <HangingThread length={88} before={knots.map(e => e.areaId)} knot={{ area: entry.areaId }}>
          <PressableFade
            onPress={() => router.push(`/entry/${entry.id}`)}
            accessibilityRole="button"
            accessibilityLabel={`Today. ${entryLine(entry)}`}
            accessibilityHint="Opens this day"
          >
            <EntryPaper entry={entry} maxWidth={Math.min(300, width - screenPadding * 2)} maxHeight={height * 0.36} />
          </PressableFade>
        </HangingThread>
      )}
      <View style={{ paddingHorizontal: screenPadding, paddingTop: spacing.xl, gap: spacing.md }}>
        {rest ? <AppText variant="display">{restDayName(entry)}</AppText> : null}
        {entry.voice ? <VoicePlayer voice={entry.voice} /> : null}
        {entry.text && (rest || entry.photos.length > 0) ? <AppText variant="quoteSmall">{entry.text}</AppText> : null}
        {meta ? <AppText variant="caption">{meta}</AppText> : null}
        {!hasWhy(entry) && !entry.did ? (
          <View style={{ paddingTop: spacing.sm }}>
            <TextAction label={rest ? 'Say a little more' : 'Say why'} onPress={saySomething} />
          </View>
        ) : null}
      </View>
    </>
  );
}

export default function TodayScreen(): ReactElement {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const { today, nowMinutes } = useClock();
  const onboarded = useSettingsStore(s => s.settings.onboarded);
  const entries = useJournalStore(s => s.entries);
  const adding = useAdding();
  const hour = Math.floor(nowMinutes / 60);

  // What Needle was closed on part-way opens again, once.
  const resumed = useRef(false);
  useEffect(() => {
    if (resumed.current) return;
    resumed.current = true;
    if (useDraftStore.getState().draft) router.push('/write');
  }, [router]);

  if (!onboarded) return <Redirect href="/welcome" />;

  const ofToday = entries.filter(e => e.logDate === today);
  const earlier = entries.filter(e => e.logDate < today);
  const knots = earlier.slice(0, KNOTS);
  const memory = ofToday.length === 0 ? giveBack(entries, today) : null;
  const morning = hour >= 3 && hour < 12;
  const week = weekIsReady(entries, today) && !morning ? lastWeek(entries, today).length : 0;
  const yesterday = previousDay(today);
  const openYesterday = earlier.length > 0 && !entries.some(e => e.logDate === yesterday);

  let body: ReactElement;
  if (ofToday.length === 0) {
    body =
      morning && memory ? (
        <Morning memory={memory} today={today} adding={adding} openYesterday={openYesterday} knots={knots} />
      ) : (
        <Asking adding={adding} knots={knots} />
      );
  } else if (ofToday.length === 1) {
    body = <KeptToday entry={ofToday[0]} knots={knots} />;
  } else {
    body = (
      <Padded>
        {ofToday.map((entry, i) => (
          <EntryRow
            key={entry.id}
            entry={entry}
            title={i === 0 ? 'The latest' : 'Before that'}
            onPress={e => router.push(`/entry/${e.id}`)}
          />
        ))}
      </Padded>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.linen, paddingTop: insets.top }}>
      <Tint part={dayPart(hour)} />
      <View
        style={{
          zIndex: 1,
          flexDirection: 'row',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          columnGap: 24,
          paddingHorizontal: screenPadding,
          paddingTop: 20,
          paddingBottom: 12,
        }}
      >
        <TextAction
          label={formatDayLabel(parseLogDate(today))}
          onPress={() => router.push('/calendar')}
          accessibilityHint="Opens the calendar"
          tone="quiet"
        />
        <TextAction label="Settings" onPress={() => router.push('/settings')} tone="quiet" />
      </View>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1, paddingTop: 20, paddingBottom: 28 }}
        showsVerticalScrollIndicator={false}
      >
        {body}
        <View style={{ flexGrow: 1, minHeight: 28 }} />
        <Padded gap={spacing.md}>
          <TroubleLine>{adding.trouble}</TroubleLine>
          {week > 0 ? (
            <ReliveCard title="Your week" caption={`${week} things kept. Watch them together.`} onPress={() => router.push('/relive?week=1')} />
          ) : null}
          {ofToday.length === 0 && !morning && memory && week === 0 ? <MemoryCard entry={memory.entry} when={memory.when} /> : null}
          {ofToday.length > 0 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 28, rowGap: 24, paddingTop: 12 }}>
              <TextAction label={adding.busy ? 'Opening your photo…' : 'Add another photo'} onPress={adding.photos} disabled={adding.busy} />
              <TextAction label="Say or write more" onPress={adding.words} />
            </View>
          ) : null}
        </Padded>
      </ScrollView>
      <Tabs current="today" />
    </View>
  );
}
