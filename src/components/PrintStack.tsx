import type { ReactElement } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import type { Photo } from '../db/types';
import { fitPrint, tiltFor } from '../logic/photos';
import { Print } from './Print';

const BORDER = 6;
const MAX_HEIGHT = 230;
/** Room around the prints for their tilt. */
const INSET = 10;
// How far the prints behind lean out: closed, and with the column in the middle of the screen.
const CLOSED_TILT = 1.5;
const OPEN_TILT = 6;
const OPEN_SHIFT = 7;

interface LayerProps {
  photo: Photo;
  /** 0 is the front print. */
  depth: number;
  width: number;
  height: number;
  open: SharedValue<number>;
}

function Layer({ photo, depth, width, height, open }: LayerProps): ReactElement {
  const side = depth === 0 ? 0 : depth % 2 === 1 ? 1 : -1;
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: side * OPEN_SHIFT * open.value },
      { rotate: `${side * (CLOSED_TILT + (OPEN_TILT - CLOSED_TILT) * open.value)}deg` },
    ],
  }));
  return (
    <Animated.View style={[{ position: 'absolute', top: INSET, left: INSET }, style]}>
      <Print
        // Only the edges of the ones behind show, so the thumb is enough.
        fileName={depth === 0 ? photo.fileName : photo.thumbName}
        width={width}
        height={height}
        border={BORDER}
        radius={3}
        tilt={depth === 0 ? tiltFor(photo.id) * 0.4 : 0}
      />
    </Animated.View>
  );
}

interface Props {
  photos: Photo[];
  /** The room there is; the stack is centred in it. */
  width: number;
  /** 0 to 1: how far the prints behind have fanned out. */
  open: SharedValue<number>;
}

/** A small pile of prints, the first on top. The others lean out as `open` grows. */
export function PrintStack({ photos, width, open }: Props): ReactElement {
  const box = fitPrint(photos[0], width - INSET * 2, MAX_HEIGHT, BORDER);
  return (
    <View style={{ width: box.width + INSET * 2, height: box.height + INSET * 2, alignSelf: 'center' }}>
      {photos
        .map((photo, depth) => (
          <Layer key={photo.id} photo={photo} depth={depth} width={box.width} height={box.height} open={open} />
        ))
        .reverse()}
    </View>
  );
}
