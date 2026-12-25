import { useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { ScrollView, View } from 'react-native';
import { AppText } from '../src/components/AppText';
import { AreaLabel } from '../src/components/AreaLabel';
import { PressableFade } from '../src/components/PressableFade';
import { Screen } from '../src/components/Screen';
import { TextAction } from '../src/components/TextAction';
import { TopBar } from '../src/components/TopBar';
import { TroubleLine } from '../src/components/TroubleLine';
import { getDB } from '../src/db/client';
import { getMovedSince } from '../src/db/queries/checkins';
import type { AreaId } from '../src/db/types';
import { useClock } from '../src/hooks/useClock';
import { daysBefore } from '../src/logic/dates';
import { sortEffortsByArea } from '../src/logic/now';
import { CATCH_UP_DAYS, dayLabel, onDay, openDays } from '../src/logic/pastDays';
import { sizeText } from '../src/logic/sizes';
import { useAreaStore } from '../src/store/useAreaStore';
import { useEffortStore } from '../src/store/useEffortStore';
import { screenPadding } from '../src/theme/tokens';

/** Adds a forgotten check-in to one of the past seven days: just the areas that did not move then. */
export default function CatchUpScreen(): ReactElement {
  const router = useRouter();
  const clock = useClock();
  const efforts = useEffortStore(s => s.efforts);
  const areas = useAreaStore(s => s.areas);
  const [moved, setMoved] = useState<{ logDate: string; areaId: AreaId }[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [index, setIndex] = useState(0);
  const leaving = useRef(false);

  useEffect(() => {
    let cancelled = false;
    getMovedSince(getDB(), daysBefore(clock.today, CATCH_UP_DAYS))
      .then(found => {
        if (!cancelled) setMoved(found);
      })
      .catch(e => {
        console.warn('Could not read the past week', e);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [clock.today]);

  const days = useMemo(
    () => (moved ? openDays(sortEffortsByArea(efforts, areas.map(a => a.id)), moved, clock.today) : []),
    [moved, efforts, areas, clock.today],
  );
  const day = days[Math.min(index, days.length - 1)];

  const close = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);

  useEffect(() => {
    if (moved && days.length === 0) close();
  }, [moved, days.length, close]);

  const open = (effortId: string, date: string): void => {
    if (leaving.current) return;
    leaving.current = true;
    router.replace(`/checkin/${effortId}?date=${date}` as Href);
  };

  return (
    <Screen>
      <TopBar label="Close" onPress={close} />
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: screenPadding, paddingBottom: 48 }}
        showsVerticalScrollIndicator={false}
      >
        <TroubleLine>{failed ? "Those days didn't open. Close this and try again." : null}</TroubleLine>
        {day ? (
          <>
            <View style={{ paddingTop: 16, gap: 16 }}>
              <AppText variant="label">{dayLabel(day.date, clock.today)}</AppText>
              <AppText variant="title">{`What did you do ${onDay(day.date, clock.today)}?`}</AppText>
            </View>
            <View style={{ paddingTop: 40, gap: 30 }}>
              {day.efforts.map(effort => {
                const area = areas.find(a => a.id === effort.areaId);
                if (!area) return null;
                return (
                  <PressableFade
                    key={effort.id}
                    onPress={() => open(effort.id, day.date)}
                    accessibilityRole="button"
                    accessibilityLabel={`${area.name}: ${sizeText(effort, 'small')}`}
                    accessibilityHint="Adds it to this day"
                    style={{ gap: 8 }}
                  >
                    <AreaLabel area={area.id} name={area.name} />
                    <AppText variant="body">{sizeText(effort, 'small')}</AppText>
                  </PressableFade>
                );
              })}
            </View>
            {days.length > 1 ? (
              <View style={{ flexDirection: 'row', gap: 32, paddingTop: 56 }}>
                <TextAction
                  label="Earlier day"
                  onPress={() => setIndex(i => i + 1)}
                  disabled={index >= days.length - 1}
                />
                <TextAction label="Later day" onPress={() => setIndex(i => i - 1)} disabled={index <= 0} />
              </View>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
