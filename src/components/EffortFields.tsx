import { useRef, type ReactElement } from 'react';
import { View } from 'react-native';
import type { Area, AreaId } from '../db/types';
import { describeSlot, type AreaDraft } from '../logic/onboarding';
import { useSettingsStore } from '../store/useSettingsStore';
import { spacing } from '../theme/tokens';
import { useColors } from '../theme/useTheme';
import { AppText } from './AppText';
import { LineInput, type LineInputRef } from './LineInput';
import { TimeControl } from './TimeControl';

const INTENT_EXAMPLES: Record<AreaId, string> = {
  health: 'e.g. Get stronger',
  work: 'e.g. Finish the portfolio',
  love: 'e.g. Stay close to family',
  money: 'e.g. Know where it goes',
};

const FLOOR_EXAMPLES: Record<AreaId, string> = {
  health: 'e.g. 10 push-ups',
  work: "e.g. Write tomorrow's top three",
  love: 'e.g. Text a friend',
  money: 'e.g. Check one balance',
};

interface Props {
  area: Area;
  draft: AreaDraft;
  onChange: (draft: AreaDraft) => void;
}

/** Everything that makes an effort: what it is for, its three sizes, and when. */
export function EffortFields({ area, draft, onChange }: Props): ReactElement {
  const colors = useColors();
  const accent = colors[area.id];
  const workStart = useSettingsStore(s => s.settings.workStart);
  const workEnd = useSettingsStore(s => s.settings.workEnd);
  const goodRef = useRef<LineInputRef>(null);
  const ordinaryRef = useRef<LineInputRef>(null);
  const floorRef = useRef<LineInputRef>(null);
  const slot = describeSlot(area.id, draft.time, workStart, workEnd);
  const patch = (fields: Partial<AreaDraft>): void => onChange({ ...draft, ...fields });

  return (
    <View style={{ gap: spacing.xxl }}>
      <LineInput
        size="headline"
        value={draft.intent}
        onChangeText={intent => patch({ intent })}
        placeholder={INTENT_EXAMPLES[area.id]}
        accessibilityLabel="What do you want to keep moving?"
        accent={accent}
        accentAlways
        returnKeyType="next"
        onSubmitEditing={() => goodRef.current?.focus()}
      />
      <LineInput
        label="On a good day, if you like"
        value={draft.good}
        onChangeText={good => patch({ good })}
        accent={accent}
        inputRef={goodRef}
        returnKeyType="next"
        onSubmitEditing={() => ordinaryRef.current?.focus()}
      />
      <LineInput
        label="On an ordinary day, if you like"
        value={draft.ordinary}
        onChangeText={ordinary => patch({ ordinary })}
        accent={accent}
        inputRef={ordinaryRef}
        returnKeyType="next"
        onSubmitEditing={() => floorRef.current?.focus()}
      />
      <View style={{ gap: spacing.xs }}>
        <LineInput
          size="floor"
          label="On your lowest day"
          emphasis
          value={draft.floor}
          onChangeText={floor => patch({ floor })}
          placeholder={FLOOR_EXAMPLES[area.id]}
          accent={accent}
          accentAlways
          inputRef={floorRef}
          returnKeyType="done"
          dismissOnSubmit
        />
        <AppText variant="smallItalic" style={{ paddingTop: spacing.xs }}>
          This one always counts.
        </AppText>
      </View>
      <View style={{ gap: spacing.md }}>
        <TimeControl value={draft.time} name={`${area.name} time`} caption="Around" onChange={time => patch({ time })} />
        {slot ? <AppText variant="label">{slot}</AppText> : null}
      </View>
    </View>
  );
}
