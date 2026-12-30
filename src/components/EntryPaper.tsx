import type { ReactElement } from 'react';
import { View } from 'react-native';
import type { Entry } from '../db/types';
import { entryLine } from '../logic/journal';
import { fitPrint, tiltFor } from '../logic/photos';
import { useColors } from '../theme/useTheme';
import { AppText } from './AppText';
import { PRINT_SHADOW, Print } from './Print';
import { Wave } from './Wave';

interface Props {
  entry: Entry;
  maxWidth: number;
  maxHeight: number;
}

const BORDER = 9;
const THUMB_WIDTH = 140;

/** An entry as something to hang on the thread: its first photo, or its words or voice on a slip of paper. */
export function EntryPaper({ entry, maxWidth, maxHeight }: Props): ReactElement {
  const colors = useColors();
  const [photo] = entry.photos;
  if (photo) {
    const size = fitPrint(photo, maxWidth, maxHeight, BORDER);
    return (
      <Print
        fileName={size.width > THUMB_WIDTH ? photo.fileName : photo.thumbName}
        width={size.width}
        height={size.height}
        border={BORDER}
        radius={3}
        tilt={tiltFor(photo.id) * 0.3}
      />
    );
  }
  return (
    <View
      style={{
        width: Math.min(maxWidth, 250),
        minHeight: 110,
        justifyContent: 'center',
        padding: 20,
        borderRadius: 3,
        backgroundColor: colors.paper,
        boxShadow: PRINT_SHADOW,
      }}
    >
      {entry.text || !entry.voice ? (
        <AppText variant="quoteSmall" numberOfLines={6}>
          {entryLine(entry)}
        </AppText>
      ) : (
        <Wave peaks={entry.voice.peaks} />
      )}
    </View>
  );
}
