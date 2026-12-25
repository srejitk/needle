import { useState, type ComponentRef, type ReactElement, type Ref } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';
import { fontFamilies, typeScale, type TextVariant } from '../theme/tokens';
import { useColors } from '../theme/useTheme';
import { AppText } from './AppText';

export type LineInputRef = ComponentRef<typeof TextInput>;

type Size = 'headline' | 'field' | 'floor' | 'note';

const SIZES: Record<Size, { variant: TextVariant; paddingBottom: number }> = {
  headline: { variant: 'title', paddingBottom: 12 },
  field: { variant: 'lead', paddingBottom: 8 },
  floor: { variant: 'title', paddingBottom: 8 },
  note: { variant: 'body', paddingBottom: 10 },
};

interface Props {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  size?: Size;
  /** Spoken name for a field without a visible label; the placeholder is only an example. */
  accessibilityLabel?: string;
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
  /** Return starts a new line, for longer writing. */
  newlines?: boolean;
}

/**
 * Fraunces text on a hairline rule, optional label above. The placeholder is a separate layer
 * (italic, quiet) so the input's own font and size never change when typing starts.
 */
export function LineInput({
  value,
  onChangeText,
  placeholder,
  size = 'field',
  accessibilityLabel,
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
  newlines = false,
}: Props): ReactElement {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  const metrics = SIZES[size];
  const scale = typeScale[metrics.variant];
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
        <View>
          {value ? null : (
            <AppText
              variant={metrics.variant}
              accessible={false}
              importantForAccessibility="no-hide-descendants"
              pointerEvents="none"
              numberOfLines={size === 'floor' ? 1 : undefined}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                includeFontPadding: false,
                fontFamily: fontFamilies.displayItalic,
                color: colors.quiet,
                // The floor's example is smaller so it stays on one line. It is its own layer,
                // so this moves nothing; the line height is the input's.
                ...(size === 'floor' ? { fontSize: typeScale.lead.fontSize, letterSpacing: 0 } : null),
              }}
            >
              {placeholder}
            </AppText>
          )}
          <TextInput
            ref={inputRef}
            value={value}
            onChangeText={onChangeText}
            accessibilityLabel={label ?? accessibilityLabel ?? placeholder}
            accessibilityHint={(label ?? accessibilityLabel) ? placeholder : undefined}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            autoFocus={autoFocus}
            maxLength={maxLength}
            multiline
            submitBehavior={newlines ? 'newline' : dismissOnSubmit ? 'blurAndSubmit' : 'submit'}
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
              ...scale,
              // Constant for the life of the field. The note has always been set in italic.
              fontFamily: size === 'note' ? fontFamilies.displayItalic : fontFamilies.display,
              color: emphasis || size !== 'field' ? colors.stone : colors.quiet,
            }}
          />
        </View>
      </View>
    </View>
  );
}
