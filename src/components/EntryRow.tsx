import { memo, type ReactElement } from 'react';
import { View } from 'react-native';
import type { Entry } from '../db/types';
import { WEEKDAYS, parseLogDate } from '../logic/dates';
import { entryLine, hasWhy, isRestDay, isTheirWords } from '../logic/journal';
import { tiltFor } from '../logic/photos';
import { formatSeconds } from '../logic/voice';
import { useColors } from '../theme/useTheme';
import { AppText } from './AppText';
import { AreaGlyph } from './AreaGlyph';
import { PressableFade } from './PressableFade';
import { Print } from './Print';
import { Wave } from './Wave';

const GLYPH = 16;
const PRINT = 72;

interface Props {
  entry: Entry;
  /** The day, or what else sets it apart. */
  title: string;
  onPress: (entry: Entry) => void;
  onPeek?: (entry: Entry) => void;
  onPeekEnd?: () => void;
}

/** 'Sunday 18', for a list that already says which month. */
export function dayInMonth(entry: Entry, today: string): string {
  const d = parseLogDate(entry.logDate);
  return entry.logDate === today ? 'Today' : `${WEEKDAYS[d.getDay()]} ${d.getDate()}`;
}

/** One entry on the thread that runs down the left of a list. */
export const EntryRow = memo(function EntryRow({ entry, title, onPress, onPeek, onPeekEnd }: Props): ReactElement {
  const colors = useColors();
  const [photo] = entry.photos;
  const waiting = !hasWhy(entry) && !entry.did && !isRestDay(entry);
  const caption = [title, entry.voice && formatSeconds(entry.voice.seconds), entry.photos.length > 1 && `${entry.photos.length} photos`]
    .filter(Boolean)
    .join(' · ');
  return (
    <PressableFade
      onPress={() => onPress(entry)}
      onLongPress={onPeek ? () => onPeek(entry) : undefined}
      onPressOut={onPeekEnd}
      delayLongPress={350}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${entryLine(entry)}${photo ? '. With a photo' : ''}`}
      accessibilityHint="Opens this day"
      style={{ flexDirection: 'row', gap: 16, minHeight: 56 }}
    >
      <View style={{ width: GLYPH, alignItems: 'center' }}>
        <View style={{ position: 'absolute', top: 0, bottom: 0, width: 1.5, backgroundColor: colors.thread }} />
        <View style={{ marginTop: 18 }}>
          <AreaGlyph area={entry.areaId} size={GLYPH} />
        </View>
      </View>
      <View style={{ flex: 1, flexDirection: 'row', gap: 16, paddingVertical: 16 }}>
        {photo ? (
          <Print fileName={photo.thumbName} width={PRINT} height={PRINT} border={4} radius={2} tilt={tiltFor(photo.id)} />
        ) : null}
        <View style={{ flex: 1, gap: 4 }}>
          <AppText variant="caption">{caption}</AppText>
          {entry.voice && !entry.text ? (
            <Wave peaks={entry.voice.peaks} height={30} />
          ) : (
            <AppText
              variant={isTheirWords(entry) ? 'quoteSmall' : 'body'}
              ink={waiting ? 'quiet' : 'stone'}
              numberOfLines={3}
            >
              {entryLine(entry)}
            </AppText>
          )}
        </View>
      </View>
    </PressableFade>
  );
});
