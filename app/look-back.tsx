import { useRouter } from 'expo-router';
import { useCallback, useDeferredValue, useMemo, useRef, useState, type ReactElement } from 'react';
import { FlatList, ScrollView, View } from 'react-native';
import { AppText } from '../src/components/AppText';
import { AreaChips } from '../src/components/AreaChips';
import { EntryRow, dayInMonth } from '../src/components/EntryRow';
import { LineInput } from '../src/components/LineInput';
import { Peek } from '../src/components/Peek';
import { PressableFade } from '../src/components/PressableFade';
import { EntryPaper } from '../src/components/EntryPaper';
import { ReliveCard } from '../src/components/ReliveCard';
import { Screen } from '../src/components/Screen';
import { Tabs } from '../src/components/Tabs';
import { TextAction } from '../src/components/TextAction';
import type { AreaId, Entry } from '../src/db/types';
import { useAreaNames } from '../src/hooks/useAreaNames';
import { useClock } from '../src/hooks/useClock';
import { MONTHS } from '../src/logic/dates';
import { entryLine, formatMonth, formatShortDate, hasWhy, listRows, matches, ofArea, reliveList, waitingForWhy, type ListRow } from '../src/logic/journal';
import { MIN_REVIEW_DAYS, yearsOf } from '../src/logic/yearReview';
import { useDraftStore } from '../src/store/useDraftStore';
import { useJournalStore } from '../src/store/useJournalStore';
import { screenPadding, spacing } from '../src/theme/tokens';

/** Fewer months than this need no shortcut. */
const MONTHS_TO_JUMP = 4;
const RELIVE_AT_LEAST = 3;

/** One area from its first entry to its latest, side by side. */
function ThenAndNow({ then, now, today, onOpen }: { then: Entry; now: Entry; today: string; onOpen: (entry: Entry) => void }): ReactElement {
  return (
    <View style={{ flexDirection: 'row', gap: 20 }}>
      {[{ name: 'Then', entry: then }, { name: 'Now', entry: now }].map(({ name, entry }) => (
        <PressableFade
          key={name}
          onPress={() => onOpen(entry)}
          accessibilityRole="button"
          accessibilityLabel={`${name}, ${formatShortDate(entry.logDate, today)}. ${entryLine(entry)}`}
          style={{ flex: 1, gap: 10 }}
        >
          <EntryPaper entry={entry} maxWidth={148} maxHeight={170} />
          <AppText variant="caption">{`${name}, ${formatShortDate(entry.logDate, today)}`}</AppText>
        </PressableFade>
      ))}
    </View>
  );
}

export default function LookBackScreen(): ReactElement {
  const router = useRouter();
  const { today } = useClock();
  const names = useAreaNames();
  const entries = useJournalStore(s => s.entries);
  const [area, setArea] = useState<AreaId | null>(null);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const [peek, setPeek] = useState<Entry | null>(null);
  const list = useRef<FlatList<ListRow>>(null);
  const wanted = useDeferredValue(query.trim());

  const shown = useMemo(() => ofArea(entries, area), [entries, area]);
  const rows = useMemo(
    () => listRows(wanted ? shown.filter(e => matches(e, wanted, e.areaId ? names.get(e.areaId) : undefined)) : shown),
    [shown, wanted, names],
  );
  const months = useMemo(() => rows.flatMap((row, index) => (row.kind === 'month' ? [{ month: row.month, index }] : [])), [rows]);
  const toRelive = useMemo(() => reliveList(entries, area), [entries, area]);
  const told = useMemo(() => toRelive.filter(hasWhy), [toRelive]);
  const waiting = useMemo(() => waitingForWhy(entries), [entries]);
  const years = useMemo(
    () => yearsOf(entries).filter(y => new Set(entries.filter(e => e.logDate.startsWith(`${y}-`)).map(e => e.logDate)).size >= MIN_REVIEW_DAYS),
    [entries],
  );

  const open = useCallback((entry: Entry) => router.push(`/entry/${entry.id}`), [router]);
  // Rows further down have never been measured. Go about as far as it should be, then exactly there.
  const reach = ({ index, averageItemLength }: { index: number; averageItemLength: number }): void => {
    list.current?.scrollToOffset({ offset: averageItemLength * index, animated: false });
    setTimeout(() => list.current?.scrollToIndex({ index, animated: false }), 60);
  };
  const endPeek = useCallback(() => setPeek(null), []);
  const sayOne = (): void => {
    useDraftStore.getState().change(waiting[0]);
    router.push('/write');
  };
  const areaName = area && names.get(area);

  const header = (
    <View style={{ paddingHorizontal: screenPadding, gap: spacing.xl, paddingBottom: spacing.sm }}>
      {searching ? (
        <LineInput
          label="Search your words and places"
          value={query}
          onChangeText={setQuery}
          placeholder="Papa, the sea, June"
          autoFocus
          emphasis
          returnKeyType="search"
          dismissOnSubmit
        />
      ) : (
        <AppText variant="display" accessibilityRole="header">
          {areaName ?? 'Look back'}
        </AppText>
      )}
      {entries.length > 0 ? <AreaChips value={area} onChange={setArea} filter /> : null}
      {wanted ? null : (
        <>
          {toRelive.length >= RELIVE_AT_LEAST ? (
            <ReliveCard
              title={areaName ? `Relive ${areaName.toLocaleLowerCase()}` : 'Relive your days'}
              caption={`${toRelive.length} photos and words, from the start`}
              onPress={() => router.push(area ? `/relive?area=${area}` : '/relive')}
            />
          ) : null}
          {area && told.length > 1 ? <ThenAndNow then={told[0]} now={told[told.length - 1]} today={today} onOpen={open} /> : null}
          {!area && years.length > 0 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 28, rowGap: 24 }}>
              {years.map(year => (
                <TextAction key={year} label={`Your ${year}`} onPress={() => router.push(`/year/${year}`)} accessibilityHint="Opens the year as one long thread" />
              ))}
            </View>
          ) : null}
          {!area && waiting.length > 0 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 16, rowGap: 14 }}>
              <AppText variant="label">
                {waiting.length === 1 ? 'One photo has no why yet.' : `${waiting.length} photos have no why yet.`}
              </AppText>
              <TextAction label="Say one now" onPress={sayOne} />
            </View>
          ) : null}
          {months.length >= MONTHS_TO_JUMP ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -screenPadding }} contentContainerStyle={{ paddingHorizontal: screenPadding, gap: 22 }}>
              {months.map(({ month, index }) => (
                <TextAction
                  key={month}
                  label={[MONTHS[Number(month.slice(5)) - 1].slice(0, 3), month.slice(0, 4) !== today.slice(0, 4) && month.slice(0, 4)].filter(Boolean).join(' ')}
                  accessibilityLabel={`Go to ${formatMonth(month, today)}`}
                  onPress={() => list.current?.scrollToIndex({ index, animated: false })}
                  tone="quiet"
                />
              ))}
            </ScrollView>
          ) : null}
        </>
      )}
    </View>
  );

  const nothing = wanted
    ? 'Nothing with those words.'
    : entries.length > 0
      ? `Nothing under ${areaName} yet.`
      : 'Your days will hang here, once you keep one.';

  return (
    <Screen>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: screenPadding, paddingTop: 20, paddingBottom: 16 }}>
        <TextAction
          label={searching ? 'Close search' : 'Search'}
          onPress={() => {
            setSearching(!searching);
            setQuery('');
          }}
          tone="quiet"
        />
        <TextAction label="Calendar" onPress={() => router.push('/calendar')} tone="quiet" />
      </View>
      <View style={{ flex: 1 }}>
        <FlatList
          ref={list}
          data={rows}
          keyExtractor={row => row.key}
          renderItem={({ item }) => (
            <View style={{ paddingHorizontal: screenPadding }}>
              {item.kind === 'month' ? (
                <AppText variant="lead" accessibilityRole="header" style={{ paddingTop: 28, paddingBottom: 6 }}>
                  {formatMonth(item.month, today)}
                </AppText>
              ) : (
                <EntryRow entry={item.entry} title={dayInMonth(item.entry, today)} onPress={open} onPeek={setPeek} onPeekEnd={endPeek} />
              )}
            </View>
          )}
          initialNumToRender={8}
          onScrollToIndexFailed={reach}
          ListHeaderComponent={header}
          ListEmptyComponent={
            <AppText variant="lead" ink="quiet" style={{ paddingHorizontal: screenPadding, paddingTop: 28 }}>
              {nothing}
            </AppText>
          }
          contentContainerStyle={{ paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        />
      </View>
      <Tabs current="back" />
      {peek ? <Peek entry={peek} today={today} /> : null}
    </Screen>
  );
}
