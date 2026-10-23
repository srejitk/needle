import type { ReactElement, ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { AppText } from '../components/AppText';
import { lineHeights, screenPadding, spacing } from '../theme/tokens';

/**
 * One frame for every onboarding step, so the title sits at the same y on every screen and
 * Next never makes it jump: [top inset] [eyebrow slot] [gap] [title] [gap] [body].
 * The eyebrow slot keeps its height when empty, so steps without an area label align too.
 */
export const STEP_TOP = spacing.xxl;
export const EYEBROW_HEIGHT = lineHeights.label;
export const EYEBROW_GAP = spacing.lg;
export const TITLE_BODY_GAP = spacing.xxxl;
/** Title top, measured from the top of the step pane. */
export const TITLE_TOP = STEP_TOP + EYEBROW_HEIGHT + EYEBROW_GAP;

interface Props {
  title: string;
  /** The AreaLabel on per-area steps. */
  eyebrow?: ReactNode;
  children?: ReactNode;
  /** Let the body span the full width (it adds its own horizontal padding). */
  bleed?: boolean;
}

export function StepFrame({ title, eyebrow, children, bleed = false }: Props): ReactElement {
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ flexGrow: 1, paddingTop: STEP_TOP, paddingBottom: spacing.xl }}
    >
      <View style={{ paddingHorizontal: screenPadding, gap: EYEBROW_GAP }}>
        <View style={{ height: EYEBROW_HEIGHT, justifyContent: 'center' }}>{eyebrow}</View>
        <AppText variant="display">{title}</AppText>
      </View>
      <View
        style={{
          paddingTop: TITLE_BODY_GAP,
          paddingHorizontal: bleed ? 0 : screenPadding,
        }}
      >
        {children}
      </View>
    </ScrollView>
  );
}
