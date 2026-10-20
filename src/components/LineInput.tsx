import { useState, type ComponentRef, type ReactElement, type Ref } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';
import { colors, fontFamilies } from '../theme/tokens';
import { AppText } from './AppText';

export type LineInputRef = ComponentRef<typeof TextInput>;

type Size = 'headline' | 'field' | 'floor' | 'note';

const SIZES: Record<Size, { fontSize: number; lineHeight: number; paddingBottom: number }> = {
  headline: { fontSize: 28, lineHeight: 38, paddingBottom: 12 },
  field: { fontSize: 22, lineHeight: 32, paddingBottom: 8 },
  floor: { fontSize: 28, lineHeight: 38, paddingBottom: 8 },
  note: { fontSize: 19, lineHeight: 28, paddingBottom: 10 },
};

interface Props {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  size?: Size;
  /** Small Inter label above the field. */
  label?: string;
  /** Darker label and text, for the field that matters most. */
  emphasis?: boolean;
  /** Area colour for the rule. Shown when focused, or always with `accentAlways`. */
  accent?: string;
  accentAlways?: boolean;
  inputRef?: Ref<LineInputRef>;
  autoFocus?: boolean;
  maxLength?: number;
  returnKeyType?: TextInputProps['returnKeyType'];
  onSubmitEditing?: () => void;
  /** Dismiss the keyboard on submit (last field). */
  dismissOnSubmit?: boolean;
}

/** Fraunces text on a hairline rule, italic fog placeholder, optional label above. */
export function LineInput({
  value,
  onChangeText,
  placeholder,
  size = 'field',
  label,
  emphasis = false,
  accent,
  accentAlways = false,
  inputRef,
  autoFocus,
  maxLength,
  returnKeyType,
  onSubmitEditing,
  dismissOnSubmit = false,
}: Props): ReactElement {
  const [focused, setFocused] = useState(false);
  const metrics = SIZES[size];
  const accented = accent !== undefined && (focused || accentAlways);

  return (
    <View style={{ gap: 6 }}>
      {label ? (
        <AppText variant="label" style={emphasis ? { color: colors.stone } : undefined}>
          {label}
        </AppText>
      ) : null}
      <View
        style={{
          borderBottomWidth: accentAlways ? 1.5 : 1,
          borderBottomColor: accented ? accent : colors.rule,
          paddingBottom: metrics.paddingBottom,
        }}
      >
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.fog}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          autoFocus={autoFocus}
          maxLength={maxLength}
          multiline
          submitBehavior={dismissOnSubmit ? 'blurAndSubmit' : 'submit'}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          underlineColorAndroid="transparent"
          cursorColor={accent ?? colors.stone}
          selectionColor={accent ?? colors.fog}
          style={{
            padding: 0,
            margin: 0,
            includeFontPadding: false,
            textAlignVertical: 'top',
            fontFamily: value && size !== 'note' ? fontFamilies.display : fontFamilies.displayItalic,
            // The floor's example is shown smaller so it stays on one line.
            fontSize: value || size !== 'floor' ? metrics.fontSize : 22,
            lineHeight: metrics.lineHeight,
            color: emphasis || size !== 'field' ? colors.stone : colors.inkMuted,
          }}
        />
      </View>
    </View>
  );
}
