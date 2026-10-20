import type { ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import type { AreaId } from '../db/types';
import { colors, fontFamilies, screenPadding } from '../theme/tokens';
import { AreaGlyph } from './AreaGlyph';

export type HairlineState = 'active' | 'done' | 'idle' | 'faint';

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

function Slot({
  area,
  state,
  onSelect,
}: {
  area: HairlineArea;
  state: HairlineState;
  onSelect?: (area: AreaId) => void;
}): ReactElement {
  const wrapStyle = useAnimatedStyle(() => ({
    opacity: withTiming(state === 'faint' ? 0.65 : 1, { duration: FADE_MS }),
  }));
  const idleStyle = useAnimatedStyle(() => ({
    opacity: withTiming(state === 'idle' || state === 'faint' ? 1 : 0, { duration: FADE_MS }),
  }));
  const activeStyle = useAnimatedStyle(() => ({
    opacity: withTiming(state === 'active' ? 1 : 0, { duration: FADE_MS }),
  }));
  const doneStyle = useAnimatedStyle(() => ({
    opacity: withTiming(state === 'done' ? 1 : 0, { duration: FADE_MS }),
  }));
  const labelStyle = useAnimatedStyle(() => ({
    color: withTiming(state === 'active' ? colors.stone : colors.fog, { duration: FADE_MS }),
  }));
  const layer = { position: 'absolute' as const };

  const content = (
    <Animated.View style={[{ width: 56, alignItems: 'center', gap: 10 }, wrapStyle]}>
      <View
        style={{
          width: 36,
          height: 24,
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
      <Animated.Text
        style={[{ fontFamily: fontFamilies.ui, fontSize: 12, lineHeight: 16, letterSpacing: 0.24 }, labelStyle]}
      >
        {area.name}
      </Animated.Text>
    </Animated.View>
  );

  if (!onSelect) return content;
  return (
    <Pressable
      onPress={() => onSelect(area.id)}
      accessibilityRole="button"
      accessibilityLabel={area.name}
      hitSlop={{ top: 8, bottom: 12 }}
    >
      {content}
    </Pressable>
  );
}

/** The four area glyphs on a hairline, labels beneath. */
export function AreaHairline({ areas, states, hidden = false, onSelect }: Props): ReactElement {
  const fadeStyle = useAnimatedStyle(() => ({
    opacity: withTiming(hidden ? 0 : 1, { duration: FADE_MS }),
  }));

  return (
    <Animated.View
      pointerEvents={onSelect && !hidden ? 'box-none' : 'none'}
      style={[{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: screenPadding }, fadeStyle]}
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
