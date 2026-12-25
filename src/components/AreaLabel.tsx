import type { ReactElement } from 'react';
import { View } from 'react-native';
import type { AreaId } from '../db/types';
import { AppText } from './AppText';
import { AreaGlyph } from './AreaGlyph';

interface Props {
  area: AreaId;
  name: string;
  /** What the person wants to keep moving there, after the name. */
  intent?: string | null;
}

/** Glyph and area name, the small header of anything about one area. */
export function AreaLabel({ area, name, intent }: Props): ReactElement {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <AreaGlyph area={area} size={14} />
      <AppText variant="label" numberOfLines={intent ? 2 : undefined} style={{ paddingRight: 2, flexShrink: 1 }}>
        {intent ? `${name} · ${intent}` : name}
      </AppText>
    </View>
  );
}
