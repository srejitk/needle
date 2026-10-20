import type { ReactElement } from 'react';
import { View } from 'react-native';
import type { AreaId } from '../db/types';
import { AppText } from './AppText';
import { AreaGlyph } from './AreaGlyph';

interface Props {
  area: AreaId;
  name: string;
}

/** Glyph and area name, the small header of per-area steps. */
export function AreaLabel({ area, name }: Props): ReactElement {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <AreaGlyph area={area} size={14} />
      <AppText variant="label" style={{ fontSize: 14, lineHeight: 18, paddingRight: 2 }}>
        {name}
      </AppText>
    </View>
  );
}
