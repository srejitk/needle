import { Image } from 'expo-image';
import { useKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { AccessibilityInfo, AppState, ScrollView, View } from 'react-native';
import { Directions, GestureDetector, useFlingGesture, useSimultaneousGestures } from 'react-native-gesture-handler';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../src/components/AppText';
import { RoundButton } from '../src/components/RoundButton';
import { Screen } from '../src/components/Screen';
import { SoftButton } from '../src/components/SoftButton';
import { TextAction } from '../src/components/TextAction';
import { TopBar } from '../src/components/TopBar';
import { VoicePlayer } from '../src/components/VoicePlayer';
import type { AreaId, Entry } from '../src/db/types';
import { useAreaNames } from '../src/hooks/useAreaNames';
import { useClock } from '../src/hooks/useClock';
import { useLeave } from '../src/hooks/useLeave';
import { entryLine, entryMeta, formatFullDate, lastWeek, reliveList, reliveMs } from '../src/logic/journal';
import { photoUri } from '../src/photos/photoUri';
import { useJournalStore } from '../src/store/useJournalStore';
import { screenPadding, spacing } from '../src/theme/tokens';
import { FixedScheme, useColors } from '../src/theme/useTheme';
import { useTimeFormat } from '../src/time/useTimeFormat';

/** A breath after a voice, before the next day. */
const AFTER_VOICE_MS = 1100;

/** One day of it, still on screen until the next. */
function Frame({ entry, playing, today, onVoiceEnd }: { entry: Entry; playing: boolean; today: string; onVoiceEnd: () => void }): ReactElement {
  const names = useAreaNames();
  const format = useTimeFormat();
  const [photo] = entry.photos;
  const meta = entryMeta(entry, entry.areaId ? names.get(entry.areaId) : undefined, format);
  return (
    <View style={{ flex: 1 }}>
      {photo ? (
        <Image
          source={{ uri: photoUri(photo.fileName) }}
          style={{ flex: 1.5 }}
          contentFit="contain"
          accessibilityLabel="Your photo"
        />
      ) : null}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1, justifyContent: photo ? 'flex-start' : 'center', paddingHorizontal: screenPadding, paddingVertical: spacing.xl, gap: spacing.md }}
      >
        <View>
          <AppText variant="lead" accessibilityRole="header">
            {formatFullDate(entry.logDate, today)}
          </AppText>
          {meta ? <AppText variant="caption">{meta}</AppText> : null}
        </View>
        {entry.voice ? <VoicePlayer key={String(playing)} voice={entry.voice} autoPlay={playing} onEnd={onVoiceEnd} /> : null}
        {entry.text || (!photo && !entry.voice) || entry.did ? (
          <AppText variant={photo || (entry.text?.length ?? 0) > 160 ? 'quoteSmall' : 'quote'}>{entryLine(entry)}</AppText>
        ) : null}
      </ScrollView>
    </View>
  );
}

function Player(): ReactElement {
  const { area, week } = useLocalSearchParams<{ area?: AreaId; week?: string }>();
  const leave = useLeave();
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const reduceMotion = useReducedMotion();
  const { today } = useClock();
  // As it was when they sat down: nothing shifts under them.
  const [list] = useState(() => {
    const { entries } = useJournalStore.getState();
    return week ? lastWeek(entries, today) : reliveList(entries, area ?? null);
  });
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const entry = list[index];
  useKeepAwake();

  // Someone listening to the screen sets the pace themselves.
  useEffect(() => {
    AccessibilityInfo.isScreenReaderEnabled()
      .then(on => {
        if (on) setPlaying(false);
      })
      .catch(() => {});
    const sub = AppState.addEventListener('change', state => {
      if (state !== 'active') setPlaying(false);
    });
    return () => sub.remove();
  }, []);

  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const step = useCallback(
    (by: number) => setIndex(i => Math.max(0, Math.min(list.length, i + by))),
    [list.length],
  );
  useEffect(() => {
    if (playing && entry && !entry.voice) timer.current = setTimeout(() => step(1), reliveMs(entry));
    return () => clearTimeout(timer.current);
  }, [entry, playing, step]);
  const voiceEnded = (): void => {
    if (playing) timer.current = setTimeout(() => step(1), AFTER_VOICE_MS);
  };

  const next = useFlingGesture({ direction: Directions.LEFT, runOnJS: true, onActivate: () => step(1) });
  const previous = useFlingGesture({ direction: Directions.RIGHT, runOnJS: true, onActivate: () => step(-1) });
  const swipes = useSimultaneousGestures(next, previous);

  if (!entry) {
    return (
      <Screen>
        <TopBar label="Close" onPress={leave} />
        <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: screenPadding, gap: spacing.lg }}>
          <AppText variant="display">{week ? 'That was your week.' : 'That’s your thread so far.'}</AppText>
          <AppText variant="body" ink="quiet">
            The next piece is today’s.
          </AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 28, paddingTop: spacing.md }}>
            {list.length > 0 ? <SoftButton label="Watch again" onPress={() => setIndex(0)} /> : null}
            <View>
              <TextAction label="Close" onPress={leave} tone="quiet" />
            </View>
          </View>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <TopBar label="Close" onPress={leave}>
        <AppText variant="label">{`${index + 1} of ${list.length}`}</AppText>
      </TopBar>
      <GestureDetector gesture={swipes}>
        <View style={{ flex: 1 }}>
          <Animated.View key={entry.id} entering={reduceMotion ? undefined : FadeIn.duration(350)} style={{ flex: 1 }}>
            <Frame entry={entry} playing={playing} today={today} onVoiceEnd={voiceEnded} />
          </Animated.View>
        </View>
      </GestureDetector>
      <View style={{ paddingHorizontal: screenPadding, paddingBottom: insets.bottom + 20, paddingTop: 12, gap: 16 }}>
        <View style={{ height: 1.5, backgroundColor: colors.rule }}>
          <View style={{ height: 1.5, width: `${((index + 1) / list.length) * 100}%`, backgroundColor: colors.stone }} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View>
            <TextAction label="Earlier" onPress={() => step(-1)} disabled={index === 0} tone="quiet" />
          </View>
          <RoundButton icon={playing ? 'pause' : 'play'} label={playing ? 'Pause' : 'Go on by itself'} onPress={() => setPlaying(!playing)} />
          <View>
            <TextAction label="Later" onPress={() => step(1)} tone="quiet" side="end" />
          </View>
        </View>
      </View>
    </Screen>
  );
}

/** Their days one after another, in a darkened room. */
export default function ReliveScreen(): ReactElement {
  return (
    <FixedScheme value="dark">
      <StatusBar style="light" />
      <Player />
    </FixedScheme>
  );
}
