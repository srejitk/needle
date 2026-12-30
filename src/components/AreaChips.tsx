import type { ReactElement } from 'react';
import { View } from 'react-native';
import type { AreaId } from '../db/types';
import { useAreaStore } from '../store/useAreaStore';
import { useColors } from '../theme/useTheme';
import { AppText } from './AppText';
import { AreaGlyph } from './AreaGlyph';
import { PressableFade } from './PressableFade';

interface Props {
  value: AreaId | null;
  onChange: (area: AreaId | null) => void;
  /** For choosing what to see: starts with "All". Without it, tapping the chosen one again takes the label off. */
  filter?: boolean;
}

export function AreaChips({ value, onChange, filter = false }: Props): ReactElement {
  const areas = useAreaStore(s => s.areas);
  const colors = useColors();
  const chip = (id: AreaId | null, name: string): ReactElement => {
    const chosen = id === value;
    return (
      <PressableFade
        key={name}
        onPress={() => onChange(chosen && !filter ? null : id)}
        accessibilityRole={filter ? 'radio' : 'checkbox'}
        accessibilityState={filter ? { selected: chosen } : { checked: chosen }}
        style={{ minHeight: 48, justifyContent: 'center' }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 7,
            minHeight: 34,
            paddingHorizontal: 13,
            paddingVertical: 5,
            borderRadius: 18,
            borderWidth: 1,
            borderColor: chosen ? colors.stone : colors.rule,
          }}
        >
          {id && !filter ? <AreaGlyph area={id} size={13} outline={!chosen} /> : null}
          <AppText variant="label" ink={chosen ? 'stone' : 'quiet'}>
            {name}
          </AppText>
        </View>
      </PressableFade>
    );
  };
  return (
    <View
      accessibilityRole={filter ? 'radiogroup' : undefined}
      style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 8 }}
    >
      {filter ? chip(null, 'All') : null}
      {areas.map(a => chip(a.id, a.name))}
    </View>
  );
}
