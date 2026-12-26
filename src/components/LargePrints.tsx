import { useState, type ReactElement } from 'react';
import { FlatList, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import type { PhotoFile } from '../db/types';
import { fitPrint, tiltFor } from '../logic/photos';
import { AppText } from './AppText';
import { Print } from './Print';

const PRINT_BORDER = 8;
const PRINT_MAX_HEIGHT = 380;
/** Room around a print so its tilt is not clipped inside the pager. */
const PRINT_INSET = 6;
const PRINT_TILT_SCALE = 0.4;
const PAGER_HEIGHT_MS = 250;

interface Props {
  photos: PhotoFile[];
  width: number;
}

/** The photos of a memory as large prints: one in place, or a row to page through. */
export function LargePrints({ photos, width }: Props): ReactElement {
  const [page, setPage] = useState(0);
  const boxes = photos.map(photo => fitPrint(photo, width - PRINT_INSET * 2, PRINT_MAX_HEIGHT, PRINT_BORDER));
  const reduceMotion = useReducedMotion();
  const heightOf = (index: number): number => boxes[index].height + PRINT_INSET * 2;
  // The pager is as tall as the print on show, so the counter and text sit right under it.
  const pagerHeight = useSharedValue(heightOf(0));
  const pagerStyle = useAnimatedStyle(() => ({ height: pagerHeight.value }));

  const showPage = (next: number): void => {
    setPage(next);
    pagerHeight.value = reduceMotion
      ? heightOf(next)
      : withTiming(heightOf(next), { duration: PAGER_HEIGHT_MS });
  };

  const renderPrint = (photo: PhotoFile, index: number): ReactElement => (
    <View
      style={{
        width,
        height: heightOf(index),
        alignItems: 'center',
        justifyContent: 'flex-start',
        paddingTop: PRINT_INSET,
      }}
    >
      <Print
        fileName={photo.fileName}
        width={boxes[index].width}
        height={boxes[index].height}
        border={PRINT_BORDER}
        radius={3}
        tilt={tiltFor(photo.id) * PRINT_TILT_SCALE}
        accessibilityLabel={`Photo ${index + 1} of ${photos.length}`}
      />
    </View>
  );

  if (photos.length === 1) return renderPrint(photos[0], 0);
  return (
    <View>
      <Animated.View style={[{ width }, pagerStyle]}>
        <FlatList
          data={photos}
          keyExtractor={photo => photo.id}
          renderItem={({ item, index }) => renderPrint(item, index)}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          style={{ width }}
          onMomentumScrollEnd={e => showPage(Math.round(e.nativeEvent.contentOffset.x / width))}
        />
      </Animated.View>
      <AppText variant="caption" style={{ paddingTop: 10, paddingLeft: PRINT_INSET }}>
        {`${page + 1} / ${photos.length}`}
      </AppText>
    </View>
  );
}
