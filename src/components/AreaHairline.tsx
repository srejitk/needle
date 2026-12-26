import type { ReactElement } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import type { AreaId } from '../db/types';
import { screenPadding, typeScale } from '../theme/tokens';
import { useColors } from '../theme/useTheme';
import { AreaGlyph } from './AreaGlyph';
import { PressableFade } from './PressableFade';

export type HairlineState = 'active' | 'done' | 'idle' | 'faint' | 'unset';

export interface HairlineArea {
  id: AreaId;
  name: string;
}

interface Props {
  areas: readonly HairlineArea[];
  states: Record<AreaId, HairlineState>;
  /** Fade the whole line out (screens that don't show it). */
  hidden?: boolean;
  /** Makes each glyph tappable. Without it the line ignores touches. */
  onSelect?: (area: AreaId) => void;
}

const FADE_MS = 400;
const SLOT_WIDTH = 56;
const BOX_WIDTH = 36;
const BOX_HEIGHT = 24;

function Slot({
  area,
  state,
  onSelect,
}: {
  area: HairlineArea;
  state: HairlineState;
  onSelect?: (area: AreaId) => void;
}): ReactElement {
  const colors = useColors();
  // Faint dims the idle glyph only: the label stays readable, and so does the linen box.
  const idleStyle = useAnimatedStyle(() => ({
    opacity: withTiming(state === 'idle' ? 1 : state === 'faint' || state === 'unset' ? 0.65 : 0, {
      duration: FADE_MS,
    }),
  }));
  const activeStyle = useAnimatedStyle(() => ({
    opacity: withTiming(state === 'active' ? 1 : 0, { duration: FADE_MS }),
  }));
  const doneStyle = useAnimatedStyle(() => ({
    opacity: withTiming(state === 'done' ? 1 : 0, { duration: FADE_MS }),
  }));
  const labelStyle = useAnimatedStyle(() => ({
    color: withTiming(state === 'active' ? colors.stone : colors.quiet, {
      duration: FADE_MS,
    }),
  }));
  const layer = { position: 'absolute' as const };

  // The glyph and its linen box sit beside the pressable, not inside it, so pressing fades the
  // label and the tap target but never lets the hairline show through the glyph.
  const glyph = (
    <View
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{
        position: 'absolute',
        top: 0,
        left: (SLOT_WIDTH - BOX_WIDTH) / 2,
        width: BOX_WIDTH,
        height: BOX_HEIGHT,
        backgroundColor: colors.linen,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Animated.View style={[layer, idleStyle]}>
        <AreaGlyph area={area.id} size={18} variant="outline" />
      </Animated.View>
      <Animated.View style={[layer, activeStyle]}>
        <AreaGlyph area={area.id} size={18} variant="active" />
      </Animated.View>
      <Animated.View style={[layer, doneStyle]}>
        <AreaGlyph area={area.id} size={18} variant="filled" />
      </Animated.View>
    </View>
  );

  const body = (
    <View style={{ width: SLOT_WIDTH, alignItems: 'center', gap: 10 }}>
      <View style={{ width: BOX_WIDTH, height: BOX_HEIGHT }} />
      <Animated.Text style={[typeScale.caption, labelStyle]}>{area.name}</Animated.Text>
    </View>
  );

  if (!onSelect) {
    return (
      <View style={{ width: SLOT_WIDTH }}>
        {body}
        {glyph}
      </View>
    );
  }
  return (
    <View style={{ minHeight: 48, minWidth: SLOT_WIDTH }}>
      <PressableFade
        onPress={() => onSelect(area.id)}
        accessibilityRole="button"
        accessibilityLabel={area.name}
        accessibilityValue={state === 'done' ? { text: 'moved today' } : undefined}
        accessibilityHint={state === 'unset' ? 'Sets up this area' : 'Opens the check-in'}
        style={{ minHeight: 48, minWidth: SLOT_WIDTH }}
      >
        {body}
      </PressableFade>
      {glyph}
    </View>
  );
}

/** The four area glyphs on a hairline, labels beneath. */
export function AreaHairline({ areas, states, hidden = false, onSelect }: Props): ReactElement {
  const colors = useColors();
  const fadeStyle = useAnimatedStyle(() => ({
    opacity: withTiming(hidden ? 0 : 1, { duration: FADE_MS }),
  }));

  return (
    <Animated.View
      pointerEvents={onSelect && !hidden ? 'box-none' : 'none'}
      style={[
        {
          flexDirection: 'row',
          justifyContent: 'space-between',
          paddingHorizontal: screenPadding,
        },
        fadeStyle,
      ]}
    >
      <View
        style={{
          position: 'absolute',
          left: screenPadding,
          right: screenPadding,
          top: 12,
          height: 1,
          backgroundColor: colors.hairline,
        }}
      />
      {areas.map(area => (
        <Slot key={area.id} area={area} state={states[area.id]} onSelect={onSelect} />
      ))}
    </Animated.View>
  );
}
