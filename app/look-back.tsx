import { useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { ScrollView, View } from 'react-native';
import { AppText } from '../src/components/AppText';
import { ChoiceRow } from '../src/components/ChoiceRow';
import { PressableFade } from '../src/components/PressableFade';
import { Screen } from '../src/components/Screen';
import { TextAction } from '../src/components/TextAction';
import { TopBar } from '../src/components/TopBar';
import { TroubleLine } from '../src/components/TroubleLine';
import { getDB } from '../src/db/client';
import { getThreadMonths, getThreadYears } from '../src/db/queries/checkins';
import type { AreaId } from '../src/db/types';
import { useClock } from '../src/hooks/useClock';
import { monthLabel } from '../src/logic/thread';
import { useAreaStore } from '../src/store/useAreaStore';
import { useThreadStore } from '../src/store/useThreadStore';
import { screenPadding } from '../src/theme/tokens';
import { useColors } from '../src/theme/useTheme';
import { pickDate } from '../src/time/pickDate';

/** Narrows the thread to one area, or takes it back to a month. */
export default function LookBackScreen(): ReactElement {
  const router = useRouter();
  const clock = useClock();
  const colors = useColors();
  const areas = useAreaStore(s => s.areas);
  const setView = useThreadStore(s => s.setView);
  const [areaId, setAreaId] = useState<AreaId | null>(() => useThreadStore.getState().view.areaId);
  const [months, setMonths] = useState<string[]>([]);
  const [years, setYears] = useState<number[]>([]);
  const [trouble, setTrouble] = useState<string | null>(null);
  const leaving = useRef(false);

  useEffect(() => {
    let cancelled = false;
    getThreadMonths(getDB(), areaId)
      .then(found => {
        if (!cancelled) setMonths(found);
      })
      .catch(e => {
        console.warn('Could not read the months', e);
        if (!cancelled) setTrouble("The months didn't open. Close this and try again.");
      });
    return () => {
      cancelled = true;
    };
  }, [areaId]);

  useEffect(() => {
    let cancelled = false;
    getThreadYears(getDB())
      .then(found => {
        if (!cancelled) setYears(found.map(y => y.year));
      })
      .catch(e => console.warn('Could not read the years', e));
    return () => {
      cancelled = true;
    };
  }, []);

  const close = (): void => {
    if (leaving.current) return;
    leaving.current = true;
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const show = (month: string | null): void => {
    setTrouble(null);
    setView({ areaId, month })
      .then(close)
      .catch(e => {
        console.warn('Could not open that part of the thread', e);
        setTrouble("That part didn't open. Try again.");
      });
  };

  const openYear = (year: number): void => {
    if (leaving.current) return;
    leaving.current = true;
    // In this screen's place, so closing the year lands back on the thread.
    router.replace(`/year/${year}` as Href);
  };

  const chooseDay = (): void => {
    setTrouble(null);
    pickDate(clock.today, clock.today)
      .then(day => {
        if (!day || leaving.current) return;
        leaving.current = true;
        router.replace(`/day/${day}` as Href);
      })
      .catch(e => {
        console.warn('Could not open the calendar', e);
        setTrouble("The calendar didn't open. Try again.");
      });
  };

  const rows: { key: string; label: string; month: string | null }[] = [
    { key: 'newest', label: 'From today', month: null },
    ...months.map(month => ({ key: month, label: monthLabel(month, clock.today), month })),
  ];

  return (
    <Screen>
      <TopBar label="Close" onPress={close}>
        <TextAction label="Choose a day" onPress={chooseDay} tone="quiet" />
      </TopBar>
      <ScrollView
        contentContainerStyle={{ paddingTop: 16, paddingHorizontal: screenPadding, paddingBottom: 64 }}
        showsVerticalScrollIndicator={false}
      >
        <AppText variant="display">Look back</AppText>
        {years.length > 0 ? (
          <View style={{ paddingTop: 28 }}>
            {years.map(year => (
              <PressableFade
                key={year}
                onPress={() => openYear(year)}
                accessibilityRole="button"
                accessibilityHint="Opens the year as a carousel"
                style={{ minHeight: 52, justifyContent: 'center' }}
              >
                <AppText variant="lead">{`Your ${year}`}</AppText>
              </PressableFade>
            ))}
          </View>
        ) : null}
        <View accessibilityRole="radiogroup" style={{ paddingTop: 40, gap: 21 }}>
          <ChoiceRow selected={areaId === null} onPress={() => setAreaId(null)}>
            Everything
          </ChoiceRow>
          {areas.map(area => (
            <ChoiceRow
              key={area.id}
              selected={areaId === area.id}
              dotColor={colors[area.id]}
              onPress={() => setAreaId(area.id)}
            >
              {`Only ${area.name}`}
            </ChoiceRow>
          ))}
        </View>
        <AppText variant="label" style={{ paddingTop: 48, paddingBottom: 12 }}>
          Start from
        </AppText>
        <TroubleLine>{trouble}</TroubleLine>
        {rows.map(row => (
          <PressableFade
            key={row.key}
            onPress={() => show(row.month)}
            accessibilityRole="button"
            accessibilityLabel={row.label}
            style={{ minHeight: 52, justifyContent: 'center' }}
          >
            <AppText variant="lead">{row.label}</AppText>
          </PressableFade>
        ))}
      </ScrollView>
    </Screen>
  );
}
