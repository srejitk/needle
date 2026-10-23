import { useRef, type ReactElement } from 'react';
import { View } from 'react-native';
import { AppText } from '../components/AppText';
import { ChoiceRow } from '../components/ChoiceRow';
import { AreaGlyph } from '../components/AreaGlyph';
import { AreaLabel } from '../components/AreaLabel';
import { LineInput, type LineInputRef } from '../components/LineInput';
import type { Area } from '../db/types';
import { describeSlot, resolveSizes, type AreaDraft, type OnboardingDraft } from '../logic/onboarding';
import { useOnboardingStore } from '../store/useOnboardingStore';
import { colors, screenPadding, spacing } from '../theme/tokens';
import { StepFrame } from './StepFrame';
import { TimeControl } from './TimeControl';

/** Floor-field placeholders, taken from the designs. */
export const FLOOR_EXAMPLES = {
  health: 'e.g. 10 push-ups',
  work: "e.g. Write tomorrow's top three",
  love: 'e.g. Send Anu a thoughtful text',
  money: 'e.g. Check one balance',
} as const;

function areaEyebrow(area: Area): ReactElement {
  return <AreaLabel area={area.id} name={area.name} />;
}

export function WelcomeStep(): ReactElement {
  return (
    <StepFrame title="Four parts of your life. One small move in each, every day.">
      <AppText variant="label">Even on your lowest day, a small move counts.</AppText>
    </StepFrame>
  );
}

export function WorkHoursStep(): ReactElement {
  const { workStart, workEnd } = useOnboardingStore(s => s.draft);
  const nudge = useOnboardingStore(s => s.nudgeWorkHours);

  return (
    <StepFrame title="When are you at work?" bleed>
      <View
        style={{
          backgroundColor: colors.workTint,
          flexDirection: 'row',
          gap: spacing.lg,
          paddingVertical: spacing.xl,
          paddingHorizontal: screenPadding,
        }}
      >
        <View style={{ flex: 1 }}>
          <TimeControl
            value={workStart}
            name="Work starts"
            caption="Work starts"
            align="center"
            onEarlier={() => nudge('start', -1)}
            onLater={() => nudge('start', 1)}
          />
        </View>
        <View style={{ flex: 1 }}>
          <TimeControl
            value={workEnd}
            name="Work ends"
            caption="Work ends"
            align="center"
            onEarlier={() => nudge('end', -1)}
            onLater={() => nudge('end', 1)}
          />
        </View>
      </View>
      <View style={{ paddingHorizontal: screenPadding, paddingTop: spacing.xl }}>
        <AppText variant="label">
          These stay fixed. Nothing gets planned on top of them unless you choose.
        </AppText>
      </View>
    </StepFrame>
  );
}

interface IntentStepProps {
  area: Area;
  onSubmit: () => void;
}

export function IntentStep({ area, onSubmit }: IntentStepProps): ReactElement {
  const intent = useOnboardingStore(s => s.draft.areas[area.id].intent);
  const setIntent = useOnboardingStore(s => s.setIntent);

  return (
    <StepFrame eyebrow={areaEyebrow(area)} title="What do you want to keep moving?">
      <View style={{ gap: spacing.md }}>
        <LineInput
          size="headline"
          value={intent}
          onChangeText={t => setIntent(area.id, t)}
          accent={area.color}
          autoFocus
          returnKeyType="next"
          onSubmitEditing={onSubmit}
          dismissOnSubmit
        />
        <AppText variant="smallItalic">One thing. You can change it later.</AppText>
      </View>
    </StepFrame>
  );
}

interface SizesStepProps {
  area: Area;
  draft: OnboardingDraft;
  onSubmit: () => void;
}

export function SizesStep({ area, draft, onSubmit }: SizesStepProps): ReactElement {
  const values = draft.areas[area.id];
  const setSize = useOnboardingStore(s => s.setSize);
  const ordinaryRef = useRef<LineInputRef>(null);
  const floorRef = useRef<LineInputRef>(null);

  return (
    <StepFrame eyebrow={areaEyebrow(area)} title="How big can it be?">
      <View style={{ gap: spacing.xxl }}>
        <LineInput
          label="On a good day"
          value={values.good}
          onChangeText={t => setSize(area.id, 'good', t)}
          accent={area.color}
          autoFocus
          returnKeyType="next"
          onSubmitEditing={() => ordinaryRef.current?.focus()}
        />
        <LineInput
          label="On an ordinary day"
          value={values.ordinary}
          onChangeText={t => setSize(area.id, 'ordinary', t)}
          accent={area.color}
          inputRef={ordinaryRef}
          returnKeyType="next"
          onSubmitEditing={() => floorRef.current?.focus()}
        />
        <View style={{ gap: spacing.xs }}>
          <LineInput
            size="floor"
            label="On your lowest day"
            emphasis
            value={values.floor}
            onChangeText={t => setSize(area.id, 'floor', t)}
            placeholder={FLOOR_EXAMPLES[area.id]}
            accent={area.color}
            accentAlways
            inputRef={floorRef}
            returnKeyType="next"
            onSubmitEditing={onSubmit}
            dismissOnSubmit
          />
          <AppText variant="smallItalic" style={{ paddingTop: spacing.xs }}>
            This one always counts.
          </AppText>
        </View>
      </View>
    </StepFrame>
  );
}

interface WhenStepProps {
  area: Area;
  draft: OnboardingDraft;
}

export function WhenStep({ area, draft }: WhenStepProps): ReactElement {
  const time = draft.areas[area.id].time;
  const nudge = useOnboardingStore(s => s.nudgeTime);

  return (
    <StepFrame eyebrow={areaEyebrow(area)} title="When does it fit?">
      <TimeControl
        value={time}
        name={`${area.name} time`}
        caption="Around"
        onEarlier={() => nudge(area.id, -1)}
        onLater={() => nudge(area.id, 1)}
      />
      <View style={{ paddingTop: spacing.lg }}>
        <AppText variant="label">
          {describeSlot(area.id, time, draft.workStart, draft.workEnd)}
        </AppText>
      </View>
    </StepFrame>
  );
}

export function RemindersStep(): ReactElement {
  const remindersOn = useOnboardingStore(s => s.draft.remindersOn);
  const setRemindersOn = useOnboardingStore(s => s.setRemindersOn);

  return (
    <StepFrame title="Should I nudge you, gently?">
      <View style={{ gap: spacing.xxl }}>
        <ChoiceRow variant="lead" selected={remindersOn} onPress={() => setRemindersOn(true)}>
          Yes, around each time
        </ChoiceRow>
        <ChoiceRow variant="lead" selected={!remindersOn} onPress={() => setRemindersOn(false)}>
          No, I'll open it myself
        </ChoiceRow>
        <AppText variant="label">
          One quiet notification per effort. No sound. Nothing if you've already moved it.
        </AppText>
      </View>
    </StepFrame>
  );
}

interface ReadyStepProps {
  areas: Area[];
  draft: OnboardingDraft;
}

interface ReadyRowProps {
  area: Area;
  draft: AreaDraft;
}

function ReadyRow({ area, draft }: ReadyRowProps): ReactElement {
  return (
    <View style={{ flexDirection: 'row', gap: spacing.md }}>
      <View style={{ width: 18, paddingTop: 1 }}>
        <AreaGlyph area={area.id} size={18} variant="filled" />
      </View>
      <View style={{ flex: 1, gap: spacing.xs }}>
        <AppText variant="label">{`${area.name} · ${draft.time}`}</AppText>
        <AppText variant="lead">{resolveSizes(draft).smallestText}</AppText>
      </View>
    </View>
  );
}

export function ReadyStep({ areas, draft }: ReadyStepProps): ReactElement {
  return (
    <StepFrame title="That's your four.">
      <View style={{ gap: spacing.xxl }}>
        {areas.map(area => (
          <ReadyRow key={area.id} area={area} draft={draft.areas[area.id]} />
        ))}
        <AppText variant="smallItalic">Start with these. Anything more is a bonus.</AppText>
      </View>
    </StepFrame>
  );
}
