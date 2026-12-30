import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useMemo, useState, type ReactElement } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { AppText } from '../src/components/AppText';
import { AreaGlyph } from '../src/components/AreaGlyph';
import { PressableFade } from '../src/components/PressableFade';
import { Screen } from '../src/components/Screen';
import { TextAction } from '../src/components/TextAction';
import { TopBar } from '../src/components/TopBar';
import { useClock } from '../src/hooks/useClock';
import { useLeave } from '../src/hooks/useLeave';
import { WEEKDAYS } from '../src/logic/dates';
import { calendarMonth, entryLine, formatFullDate, formatMonth, monthsFrom, type CalendarDay } from '../src/logic/journal';
import { photoUri } from '../src/photos/photoUri';
import { useJournalStore } from '../src/store/useJournalStore';
import { screenPadding, spacing } from '../src/theme/tokens';
import { useColors } from '../src/theme/useTheme';

const GAP = 5;
const SIDE = 24;
/** Monday first. */
const HEADS = [1, 2, 3, 4, 5, 6, 0].map(i => WEEKDAYS[i].slice(0, 2));

function Cell({ day, size, today, onPress }: { day: CalendarDay; size: number; today: string; onPress: () => void }): ReactElement {
  const colors = useColors();
  const photo = day.entries.flatMap(e => e.photos)[0];
  const [first] = day.entries;
  const isToday = day.date === today;
  return (
    <PressableFade
      onPress={onPress}
      disabled={day.future}
      accessibilityRole="button"
      accessibilityLabel={`${formatFullDate(day.date, today)}. ${first ? entryLine(first) : 'Nothing kept'}`}
      accessibilityState={{ disabled: day.future }}
      style={{
        width: size,
        height: Math.max(48, size),
        borderRadius: 4,
        borderWidth: isToday ? 1.5 : 1,
        borderColor: isToday ? colors.stone : first && !photo ? colors.rule : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      {photo ? (
        <>
          <Image source={{ uri: photoUri(photo.thumbName) }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} contentFit="cover" />
          {/* The number stays readable on any photo. */}
          <View style={{ position: 'absolute', left: 3, bottom: 3, borderRadius: 3, paddingHorizontal: 4, backgroundColor: colors.linen }}>
            <AppText variant="caption" ink="stone" maxFontSizeMultiplier={1.2}>
              {day.day}
            </AppText>
          </View>
        </>
      ) : (
        <>
          <AppText variant="label" ink={first ? 'stone' : 'quiet'} maxFontSizeMultiplier={1.4} style={{ opacity: day.future ? 0.45 : 1 }}>
            {day.day}
          </AppText>
          {first ? <AreaGlyph area={first.areaId} size={10} /> : null}
        </>
      )}
    </PressableFade>
  );
}

/** A month at a glance. Any day opens, the blank ones too. */
export default function CalendarScreen(): ReactElement {
  const router = useRouter();
  const leave = useLeave();
  const { today } = useClock();
  const { width } = useWindowDimensions();
  const entries = useJournalStore(s => s.entries);
  const thisMonth = today.slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const { lead, days } = useMemo(() => calendarMonth(month, entries, today), [month, entries, today]);
  const size = Math.floor((width - SIDE * 2 - GAP * 6) / 7);
  const weeks = Math.ceil((lead + days.length) / 7);

  const open = (day: CalendarDay): void => {
    if (day.entries.length > 0) router.push(`/entry/${day.entries[0].id}`);
    else if (day.date === today) router.dismissTo('/');
    else router.push(`/blank/${day.date}`);
  };

  return (
    <Screen>
      <TopBar label="Close" onPress={leave} />
      <ScrollView contentContainerStyle={{ paddingBottom: 48 }} showsVerticalScrollIndicator={false}>
        <AppText variant="display" accessibilityRole="header" accessibilityLiveRegion="polite" style={{ paddingHorizontal: screenPadding }}>
          {formatMonth(month, today)}
        </AppText>
        <View style={{ paddingHorizontal: SIDE, paddingTop: spacing.xl, gap: GAP }}>
          <View style={{ flexDirection: 'row', gap: GAP }} importantForAccessibility="no-hide-descendants">
            {HEADS.map(head => (
              <AppText key={head} variant="caption" maxFontSizeMultiplier={1.3} style={{ width: size, textAlign: 'center' }}>
                {head}
              </AppText>
            ))}
          </View>
          {Array.from({ length: weeks }, (_, w) => (
            <View key={w} style={{ flexDirection: 'row', gap: GAP }}>
              {Array.from({ length: 7 }, (__, d) => {
                const day = days[w * 7 + d - lead];
                return day ? (
                  <Cell key={day.date} day={day} size={size} today={today} onPress={() => open(day)} />
                ) : (
                  <View key={d} style={{ width: size }} />
                );
              })}
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: screenPadding, paddingTop: 36 }}>
          <TextAction label="Earlier" accessibilityLabel="The month before" onPress={() => setMonth(m => monthsFrom(m, -1))} />
          {month < thisMonth ? (
            <TextAction label="Later" accessibilityLabel="The month after" onPress={() => setMonth(m => monthsFrom(m, 1))} />
          ) : null}
        </View>
        <AppText variant="label" style={{ paddingHorizontal: screenPadding, paddingTop: 36 }}>
          Tap any day, even a blank one.
        </AppText>
      </ScrollView>
    </Screen>
  );
}
