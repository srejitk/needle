import type { ReactElement } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { tiltFor } from '../logic/photos';
import { momentMeta, type Moment } from '../logic/yearReview';
import { PRINT_BORDER, isLargeWords, type Box, type MomentLook, type PlacedMoment } from '../logic/yearStrip';
import type { PhotoFile } from '../db/types';
import { CARD_TINT, tint, type TextVariant } from '../theme/tokens';
import { useColors } from '../theme/useTheme';
import { AppText } from './AppText';
import { PressableFade } from './PressableFade';
import { Print } from './Print';

/** The layout leaves room for text up to this much larger than designed. All of it is on the memory itself. */
export const STRIP_FONT_SCALE = 1.3;
/** A thumb is 400 pixels: sharp enough up to about this wide. */
const THUMB_WIDTH = 140;

interface PrintsProps {
  photos: PhotoFile[];
  boxes: Box[];
  width: number;
  height: number;
}

/** A few prints laid over each other, the first in front. */
export function ScatteredPrints({ photos, boxes, width, height }: PrintsProps): ReactElement {
  return (
    <View style={{ width, height }}>
      {boxes
        .map((box, i) => (
          <View key={photos[i].id} style={{ position: 'absolute', left: box.left, top: box.top }}>
            <Print
              fileName={box.width > THUMB_WIDTH ? photos[i].fileName : photos[i].thumbName}
              width={box.width}
              height={box.height}
              border={PRINT_BORDER}
              radius={3}
              tilt={tiltFor(photos[i].id) * (i === 0 ? 0.5 : 1.8)}
            />
          </View>
        ))
        .reverse()}
    </View>
  );
}

function variantOf(look: MomentLook, text: string): TextVariant {
  if (look !== 'words') return 'body';
  return isLargeWords(text) ? 'quote' : 'smallItalic';
}

function labelOf(moment: Moment): string {
  const count = moment.photos.length;
  const photos = count === 0 ? '' : count === 1 ? 'one photo' : `${count} photos`;
  return [moment.text, momentMeta(moment), photos].filter(Boolean).join('. ');
}

interface Props {
  placed: PlacedMoment;
  /** Height of the strip, and of the thread where this moment's knot is. */
  height: number;
  threadY: number;
  /** Degrees everything is swinging by, from the speed of the scroll. */
  swing: SharedValue<number>;
  onPress: (moment: Moment) => void;
}

/** One moment, pinned to its knot: it hangs below the thread or stands above it, and sways as the strip moves. */
export function YearMoment({ placed, height, threadY, swing, onPress }: Props): ReactElement {
  const colors = useColors();
  const { moment, look, lane, x, width, knotX, stem, prints, printsHeight, lines } = placed;
  const hangs = lane === 'below';
  const swayStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${hangs ? -swing.value : swing.value * 0.5}deg` }],
  }));
  const area = moment.entry?.areaId;
  const more = moment.photos.length - prints.length;
  const meta = more > 0 ? `${momentMeta(moment)} · ${moment.photos.length} photos` : momentMeta(moment);

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: x,
          width,
          transformOrigin: [knotX - x, hangs ? -stem : `100%`, 0],
        },
        hangs ? { top: threadY + stem } : { bottom: height - threadY + stem },
        swayStyle,
      ]}
    >
      <PressableFade
        onPress={() => onPress(moment)}
        accessibilityRole="button"
        accessibilityLabel={labelOf(moment)}
        accessibilityHint="Opens this memory"
        style={
          look === 'slip' && area
            ? { padding: 12, borderRadius: 10, backgroundColor: tint(colors[area], colors.linen, CARD_TINT) }
            : undefined
        }
      >
        {prints.length > 0 ? (
          <View style={{ paddingBottom: 8 }}>
            <ScatteredPrints photos={moment.photos} boxes={prints} width={width} height={printsHeight} />
          </View>
        ) : null}
        {moment.text && lines > 0 ? (
          <AppText
            variant={variantOf(look, moment.text)}
            ink={look === 'plain' ? 'quiet' : 'stone'}
            numberOfLines={lines}
            maxFontSizeMultiplier={STRIP_FONT_SCALE}
          >
            {moment.text}
          </AppText>
        ) : null}
        <AppText
          variant="caption"
          ink={look === 'slip' ? 'stone' : 'quiet'}
          numberOfLines={1}
          maxFontSizeMultiplier={STRIP_FONT_SCALE}
          style={{ paddingTop: 4 }}
        >
          {meta}
        </AppText>
      </PressableFade>
    </Animated.View>
  );
}
