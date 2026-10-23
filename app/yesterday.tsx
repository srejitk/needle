import { useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { ScrollView, View } from 'react-native';
import { AppText } from '../src/components/AppText';
import { AreaLabel } from '../src/components/AreaLabel';
import { PressableFade } from '../src/components/PressableFade';
import { Screen } from '../src/components/Screen';
import { TextAction } from '../src/components/TextAction';
import { getDB } from '../src/db/client';
import { getAreasMovedOn } from '../src/db/queries/checkins';
import type { AreaId } from '../src/db/types';
import { useClock } from '../src/hooks/useClock';
import { sortEffortsByArea } from '../src/logic/now';
import { unmovedEfforts } from '../src/logic/pastDays';
import { previousDay } from '../src/logic/dates';
import { sizeText } from '../src/logic/sizes';
import { useAreaStore } from '../src/store/useAreaStore';
import { useEffortStore } from '../src/store/useEffortStore';
import { screenPadding } from '../src/theme/tokens';

/** Adds a forgotten check-in: just the areas that did not move yesterday. Tapping one opens its check-in for that day. */
export default function YesterdayScreen(): ReactElement {
  const router = useRouter();
  const clock = useClock();
  const efforts = useEffortStore(s => s.efforts);
  const areas = useAreaStore(s => s.areas);
  const [moved, setMoved] = useState<AreaId[] | null>(null);
  const leaving = useRef(false);
  const yesterday = previousDay(clock.today);

  useEffect(() => {
    let cancelled = false;
    getAreasMovedOn(getDB(), yesterday)
      .then(found => {
        if (!cancelled) setMoved(found);
      })
      .catch(e => {
        console.warn('Could not read yesterday', e);
        if (!cancelled) setMoved([]);
      });
    return () => {
      cancelled = true;
    };
  }, [yesterday]);

  const missing = useMemo(
    () => (moved ? sortEffortsByArea(unmovedEfforts(efforts, moved), areas.map(a => a.id)) : []),
    [moved, efforts, areas],
  );

  const close = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);

  useEffect(() => {
    if (moved && missing.length === 0) close();
  }, [moved, missing.length, close]);

  const open = useCallback(
    (effortId: string) => {
      if (leaving.current) return;
      leaving.current = true;
      router.replace(`/checkin/${effortId}?date=${yesterday}` as Href);
    },
    [router, yesterday],
  );

  if (!moved || missing.length === 0) return <Screen>{null}</Screen>;

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: screenPadding }} showsVerticalScrollIndicator={false}>
        <View style={{ paddingTop: 48, gap: 16 }}>
          <AppText variant="label">Yesterday</AppText>
          <AppText variant="title">What moved that you did not tie?</AppText>
        </View>
        <View style={{ paddingTop: 40, gap: 30 }}>
          {missing.map(effort => {
            const area = areas.find(a => a.id === effort.areaId);
            if (!area) return null;
            return (
              <PressableFade
                key={effort.id}
                onPress={() => open(effort.id)}
                accessibilityRole="button"
                accessibilityLabel={`${area.name}: ${sizeText(effort, 'small')}`}
                accessibilityHint="Adds it to yesterday"
                style={{ gap: 8 }}
              >
                <AreaLabel area={area.id} name={area.name} />
                <AppText variant="body">{sizeText(effort, 'small')}</AppText>
              </PressableFade>
            );
          })}
        </View>
        <View style={{ paddingTop: 44, paddingBottom: 48 }}>
          <TextAction label="Never mind" onPress={close} tone="quiet" />
        </View>
      </ScrollView>
    </Screen>
  );
}
