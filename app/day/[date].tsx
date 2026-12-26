import { useFocusEffect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../../src/components/AppText';
import { AreaLabel } from '../../src/components/AreaLabel';
import { KeepDayField } from '../../src/components/KeepDayField';
import { PressableFade } from '../../src/components/PressableFade';
import { Screen } from '../../src/components/Screen';
import { TextAction } from '../../src/components/TextAction';
import { TopBar } from '../../src/components/TopBar';
import { TroubleLine } from '../../src/components/TroubleLine';
import { getDB } from '../../src/db/client';
import { getDayEntries } from '../../src/db/queries/checkins';
import { getDayNote } from '../../src/db/queries/dayNotes';
import { getDayPhotos } from '../../src/db/queries/dayPhotos';
import { getPhotosForCheckins } from '../../src/db/queries/photos';
import type { DayPhoto, ThreadEntry } from '../../src/db/types';
import { useClock } from '../../src/hooks/useClock';
import { useKeyboardHeight } from '../../src/hooks/useKeyboardHeight';
import { formatDayLabel, nextDay, parseLogDate, previousDay } from '../../src/logic/dates';
import { sortEffortsByArea } from '../../src/logic/now';
import { canCheckInOn, dayLabel, unmovedEfforts } from '../../src/logic/pastDays';
import { groupByCheckin } from '../../src/logic/photos';
import { sizeText } from '../../src/logic/sizes';
import { entryText } from '../../src/logic/thread';
import { useAreaStore } from '../../src/store/useAreaStore';
import { useCheckinStore } from '../../src/store/useCheckinStore';
import { useEffortStore } from '../../src/store/useEffortStore';
import { pickDate } from '../../src/time/pickDate';
import { screenPadding } from '../../src/theme/tokens';

interface Day {
  date: string;
  entries: ThreadEntry[];
  /** How many photos each check-in has, by its id. */
  photoCounts: Record<string, number>;
  note: string | null;
  /** Kept with the day itself. */
  photos: DayPhoto[];
}

async function readDay(date: string): Promise<Day> {
  const db = getDB();
  const [entries, note, dayPhotos] = await Promise.all([
    getDayEntries(db, date),
    getDayNote(db, date),
    getDayPhotos(db, date),
  ]);
  const photos = groupByCheckin(await getPhotosForCheckins(db, entries.map(e => e.id)));
  const photoCounts = Object.fromEntries(Object.entries(photos).map(([id, list]) => [id, list.length]));
  return { date, entries, photoCounts, note, photos: dayPhotos };
}

/** One day, however long ago: change what is on it, add what is missing, or write something down. */
export default function DayScreen(): ReactElement {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight();
  const clock = useClock();
  const params = useLocalSearchParams<{ date: string }>();
  const efforts = useEffortStore(s => s.efforts);
  const areas = useAreaStore(s => s.areas);
  const [date, setDate] = useState(params.date);
  const [read, setRead] = useState<Day | null>(null);
  const [trouble, setTrouble] = useState<string | null>(null);
  const valid = canCheckInOn(date, clock.today);
  const day = read?.date === date ? read : null;

  // One step away per visit, so a double tap can't stack two screens.
  const leaving = useRef(false);
  const load = useCallback(() => {
    leaving.current = false;
    if (!valid) return;
    let cancelled = false;
    readDay(date)
      .then(found => {
        if (!cancelled) setRead(found);
      })
      .catch(e => {
        console.warn('Could not read that day', e);
        if (!cancelled) setTrouble("That day didn't open. Close this and try again.");
      });
    return () => {
      cancelled = true;
    };
  }, [date, valid]);

  // On every focus, so coming back from a check-in shows what it changed.
  useFocusEffect(load);

  // A removal commits as the check-in closes, which can land after this screen has focus again.
  const checkins = useCheckinStore(s => s.todayCheckins);
  const seenCheckins = useRef(checkins);
  useEffect(() => {
    if (seenCheckins.current === checkins) return;
    seenCheckins.current = checkins;
    return load();
  }, [checkins, load]);

  const close = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);

  useEffect(() => {
    if (!valid) close();
  }, [valid, close]);

  const missing = useMemo(
    () => (day ? unmovedEfforts(sortEffortsByArea(efforts, areas.map(a => a.id)), day.entries.map(e => e.areaId)) : []),
    [day, efforts, areas],
  );

  const open = (effortId: string): void => {
    if (leaving.current) return;
    leaving.current = true;
    router.push(`/checkin/${effortId}?date=${date}` as Href);
  };

  const show = (next: string): void => {
    setTrouble(null);
    setDate(next);
  };

  const choose = (): void => {
    pickDate(date, clock.today)
      .then(picked => {
        if (picked) show(picked);
      })
      .catch(e => {
        console.warn('Could not open the calendar', e);
        setTrouble("The calendar didn't open. Try again.");
      });
  };

  if (!valid) return <Screen>{null}</Screen>;

  const isToday = date === clock.today;
  const title = isToday ? 'Today' : dayLabel(date, clock.today);
  const named = isToday || date === previousDay(clock.today);

  return (
    <Screen>
      <TopBar label="Close" onPress={close}>
        <TextAction label="Choose a day" onPress={choose} tone="quiet" />
      </TopBar>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, paddingTop: 16, paddingHorizontal: screenPadding, paddingBottom: 48 }}
        showsVerticalScrollIndicator={false}
      >
        <AppText variant="display" accessibilityRole="header">
          {title}
        </AppText>
        {named ? (
          <AppText variant="label" style={{ paddingTop: 4 }}>
            {formatDayLabel(parseLogDate(date))}
          </AppText>
        ) : null}
        <TroubleLine>{trouble}</TroubleLine>
        {day ? (
          <>
            {day.entries.length > 0 ? (
              <View style={{ paddingTop: 36, gap: 30 }}>
                {day.entries.map(entry => {
                  const photos = day.photoCounts[entry.id] ?? 0;
                  const photoText = photos === 0 ? null : photos === 1 ? '1 photo' : `${photos} photos`;
                  return (
                    <PressableFade
                      key={entry.id}
                      onPress={() => open(entry.effortId)}
                      accessibilityRole="button"
                      accessibilityLabel={[`${entry.areaName}: ${entryText(entry)}`, photoText].filter(Boolean).join(', ')}
                      accessibilityHint="Opens it to change"
                      style={{ gap: 8 }}
                    >
                      <AreaLabel area={entry.areaId} name={entry.areaName} />
                      <AppText variant="body">{entryText(entry)}</AppText>
                      {photoText ? <AppText variant="caption">{photoText}</AppText> : null}
                    </PressableFade>
                  );
                })}
              </View>
            ) : null}
            {missing.length > 0 ? (
              <View style={{ paddingTop: 44, gap: 30 }}>
                <AppText variant="label" ink="stone">
                  Add to this day
                </AppText>
                {missing.map(effort => {
                  const area = areas.find(a => a.id === effort.areaId);
                  if (!area) return null;
                  return (
                    <PressableFade
                      key={effort.id}
                      onPress={() => open(effort.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`${area.name}: ${sizeText(effort, 'small')}`}
                      accessibilityHint="Adds it to this day"
                      style={{ gap: 8 }}
                    >
                      <AreaLabel area={area.id} name={area.name} />
                      <AppText variant="body" ink="quiet">
                        {sizeText(effort, 'small')}
                      </AppText>
                    </PressableFade>
                  );
                })}
              </View>
            ) : null}
            <View style={{ paddingTop: 48 }}>
              <KeepDayField key={date} logDate={date} stored={day} />
            </View>
          </>
        ) : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 32, rowGap: 28, paddingTop: 56 }}>
          <TextAction label="Earlier day" onPress={() => show(previousDay(date))} />
          <TextAction label="Later day" onPress={() => show(nextDay(date))} disabled={isToday} />
        </View>
      </ScrollView>
      <View style={{ height: keyboardHeight > 0 ? keyboardHeight : insets.bottom }} />
    </Screen>
  );
}
