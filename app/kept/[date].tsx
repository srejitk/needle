import { useFocusEffect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useRef, useState, type ReactElement } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../../src/components/AppText';
import { LargePrints } from '../../src/components/LargePrints';
import { TextAction } from '../../src/components/TextAction';
import { ThreadFrame } from '../../src/components/ThreadSegment';
import { getDB } from '../../src/db/client';
import { getDayNote } from '../../src/db/queries/dayNotes';
import { getDayPhotos } from '../../src/db/queries/dayPhotos';
import type { DayPhoto } from '../../src/db/types';
import { useClock } from '../../src/hooks/useClock';
import { useThreadTextWidth } from '../../src/hooks/useThreadTextWidth';
import { WEEKDAYS, parseLogDate } from '../../src/logic/dates';
import { formatShortDate } from '../../src/logic/thread';
import { THREAD_TEXT_X } from '../../src/theme/thread';
import { useColors } from '../../src/theme/useTheme';

const PHOTOS_TOP = 68;
const WORDS_TOP = 120;

/** What was kept with a day itself, looked at: its photos large, its words in full. */
export default function KeptScreen(): ReactElement {
  const { date, from } = useLocalSearchParams<{ date: string; from?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const textWidth = useThreadTextWidth();
  const clock = useClock();
  const colors = useColors();
  const [kept, setKept] = useState<{ note: string | null; photos: DayPhoto[] } | null>(null);

  // On every focus, so an edit shows; a day emptied by one has nothing left to look at.
  const leaving = useRef(false);
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      const goBack = (): void => {
        if (cancelled || leaving.current) return;
        leaving.current = true;
        if (router.canGoBack()) router.back();
        else router.replace('/');
      };
      const db = getDB();
      Promise.all([getDayNote(db, date), getDayPhotos(db, date)])
        .then(([note, photos]) => {
          if (cancelled) return;
          if (note || photos.length > 0) setKept({ note, photos });
          else goBack();
        })
        .catch(goBack);
      return () => {
        cancelled = true;
      };
    }, [date, router]),
  );

  if (!kept) return <View style={{ flex: 1, backgroundColor: colors.linen }} />;
  const hasPhotos = kept.photos.length > 0;

  return (
    <View style={{ flex: 1, backgroundColor: colors.linen }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false} overScrollMode="never">
        <ThreadFrame
          seed={`kept:${date}`}
          style={{ flexGrow: 1, paddingTop: insets.top + (hasPhotos ? PHOTOS_TOP : WORDS_TOP) }}
        >
          <View style={{ paddingLeft: THREAD_TEXT_X, width: THREAD_TEXT_X + textWidth, gap: 24 }}>
            {/* A new list of photos starts from its first page. */}
            {hasPhotos ? (
              <LargePrints key={kept.photos.map(p => p.id).join()} photos={kept.photos} width={textWidth} />
            ) : null}
            {kept.note ? <AppText variant={kept.note.length > 200 ? 'body' : 'quote'}>{kept.note}</AppText> : null}
            <AppText variant="label">
              {`${WEEKDAYS[parseLogDate(date).getDay()]}, ${formatShortDate(date, clock.today)}`}
            </AppText>
          </View>
          <View style={{ height: 48 }} />
          <View style={{ marginLeft: THREAD_TEXT_X, marginTop: 'auto', marginBottom: insets.bottom + 64, gap: 22 }}>
            <TextAction label="Edit" tone="quiet" onPress={() => router.push(`/day/${date}` as Href)} />
            <TextAction label={from === 'year' ? 'Back to the year' : 'Back to the thread'} onPress={() => router.back()} />
          </View>
        </ThreadFrame>
      </ScrollView>
    </View>
  );
}
