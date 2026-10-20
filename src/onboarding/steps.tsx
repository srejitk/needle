import { useRef, type ReactElement, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { AppText } from '../components/AppText';
import { AreaGlyph } from '../components/AreaGlyph';
import { AreaLabel } from '../components/AreaLabel';
import { LineInput, type LineInputRef } from '../components/LineInput';
import type { Area } from '../db/types';
import { describeSlot, resolveSizes, type AreaDraft, type OnboardingDraft } from '../logic/onboarding';
import { useOnboardingStore } from '../store/useOnboardingStore';
import { colors, fontFamilies, screenPadding } from '../theme/tokens';

const WORK_TINT = '#DEE2E5';
const WORK_RULE = '#A9B3BD';

function display(fontSize: number, lineHeight: number, letterSpacing: number) {
  return { fontFamily: fontFamilies.display, fontSize, lineHeight, letterSpacing, color: colors.stone } as const;
}

function ui(fontSize: number, lineHeight: number) {
  return {
    fontFamily: fontFamilies.ui,
    fontSize,
    lineHeight,
    letterSpacing: fontSize * 0.02,
    color: colors.fog,
  } as const;
}

const hintStyle = {
  fontFamily: fontFamilies.displayItalic,
  fontSize: 16,
  lineHeight: 24,
  color: colors.fog,
} as const;

/** Floor-field placeholders, taken from the designs. */
const FLOOR_EXAMPLES = {
  health: 'e.g. 10 push-ups',
  work: "e.g. Write tomorrow's top three",
  love: 'e.g. Send Anu a thoughtful text',
  money: 'e.g. Check one balance',
} as const;

interface StepScrollProps {
  children: ReactNode;
  /** Let children span the full width; they add their own horizontal padding. */
  fullWidth?: boolean;
}

function StepScroll({ children, fullWidth = false }: StepScrollProps): ReactElement {
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ flexGrow: 1, paddingHorizontal: fullWidth ? 0 : screenPadding }}
    >
      {children}
    </ScrollView>
  );
}

export function WelcomeStep(): ReactElement {
  return (
    <StepScroll>
      <View style={{ flex: 1, justifyContent: 'center', gap: 28 }}>
        <AppText style={display(36, 48, -0.36)}>
          Four parts of your life. One small move in each, every day.
        </AppText>
        <AppText style={ui(15, 22)}>Even on your lowest day, the smallest move counts.</AppText>
      </View>
    </StepScroll>
  );
}

interface WorkTimeProps {
  value: string;
  label: string;
  onLater: () => void;
  onEarlier: () => void;
}

function WorkTime({ value, label, onLater, onEarlier }: WorkTimeProps): ReactElement {
  return (
    <Pressable
      onPress={onLater}
      onLongPress={onEarlier}
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={e => (e.nativeEvent.actionName === 'increment' ? onLater() : onEarlier())}
      style={{ minHeight: 48, justifyContent: 'center' }}
    >
      <View style={{ borderBottomWidth: 1, borderBottomColor: WORK_RULE, paddingBottom: 2 }}>
        <AppText style={display(38, 48, -0.38)}>{value}</AppText>
      </View>
    </Pressable>
  );
}

export function WorkHoursStep(): ReactElement {
  const { workStart, workEnd } = useOnboardingStore(s => s.draft);
  const nudge = useOnboardingStore(s => s.nudgeWorkHours);

  return (
    <StepScroll fullWidth>
      <View style={{ paddingHorizontal: screenPadding, paddingTop: 70 }}>
        <AppText style={display(32, 42, -0.32)}>When are you at work?</AppText>
      </View>
      <View style={{ paddingTop: 120, gap: 18 }}>
        <View
          style={{
            backgroundColor: WORK_TINT,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 20,
            paddingVertical: 28,
            paddingHorizontal: screenPadding,
          }}
        >
          <WorkTime
            value={workStart}
            label="Work starts"
            onLater={() => nudge('start', 1)}
            onEarlier={() => nudge('start', -1)}
          />
          <AppText style={{ ...display(30, 48, 0), color: colors.fog }}>{'—'}</AppText>
          <WorkTime
            value={workEnd}
            label="Work ends"
            onLater={() => nudge('end', 1)}
            onEarlier={() => nudge('end', -1)}
          />
        </View>
        <View style={{ paddingHorizontal: screenPadding, paddingTop: 6, gap: 10 }}>
          <AppText style={ui(14, 21)}>
            These stay fixed. Nothing gets planned on top of them unless you choose.
          </AppText>
          <AppText style={{ ...hintStyle, fontSize: 14, lineHeight: 20 }}>
            Tap a time to move it later. Press and hold to move it earlier.
          </AppText>
        </View>
      </View>
    </StepScroll>
  );
}

interface AreaHeaderProps {
  area: Area;
  title: string;
}

function AreaHeader({ area, title }: AreaHeaderProps): ReactElement {
  return (
    <View style={{ gap: 16, paddingTop: 36 }}>
      <AreaLabel area={area.id} name={area.name} />
      <AppText style={display(32, 42, -0.32)}>{title}</AppText>
    </View>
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
    <StepScroll>
      <AreaHeader area={area} title="What do you want to keep moving?" />
      <View style={{ paddingTop: 64, gap: 14 }}>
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
        <AppText style={hintStyle}>One thing. You can change it later.</AppText>
      </View>
    </StepScroll>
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
    <StepScroll>
      <AreaHeader area={area} title="How big can it be?" />
      <View style={{ paddingTop: 48, gap: 30 }}>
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
        <View style={{ paddingTop: 14, gap: 4 }}>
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
          <AppText style={{ ...hintStyle, paddingTop: 4 }}>This one is the floor. It always counts.</AppText>
        </View>
      </View>
    </StepScroll>
  );
}

interface WhenStepProps {
  area: Area;
  draft: OnboardingDraft;
}

export function WhenStep({ area, draft }: WhenStepProps): ReactElement {
  const time = draft.areas[area.id].time;
  const nudge = useOnboardingStore(s => s.nudgeTime);
  const side = { paddingVertical: 15, paddingHorizontal: 14 } as const;

  return (
    <StepScroll>
      <AreaHeader area={area} title="When does it fit?" />
      <View style={{ paddingTop: 100, gap: 10 }}>
        <AppText accessibilityLiveRegion="polite" style={display(48, 60, -0.96)}>
          {`Around ${time}`}
        </AppText>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: -14 }}>
          <Pressable onPress={() => nudge(area.id, -1)} accessibilityRole="button" style={side}>
            <AppText style={ui(14, 18)}>earlier</AppText>
          </Pressable>
          <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: colors.pillBorder }} />
          <Pressable onPress={() => nudge(area.id, 1)} accessibilityRole="button" style={side}>
            <AppText style={ui(14, 18)}>later</AppText>
          </Pressable>
        </View>
        <View style={{ paddingTop: 24 }}>
          <AppText style={ui(14, 21)}>
            {describeSlot(area.id, time, draft.workStart, draft.workEnd)}
          </AppText>
        </View>
      </View>
    </StepScroll>
  );
}

interface ChoiceProps {
  label: string;
  selected: boolean;
  onSelect: () => void;
}

function Choice({ label, selected, onSelect }: ChoiceProps): ReactElement {
  return (
    <Pressable
      onPress={onSelect}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={{ minHeight: 48, justifyContent: 'center' }}
    >
      <View>
        <AppText style={{ ...display(24, 34, 0), color: selected ? colors.stone : colors.fog }}>
          {label}
        </AppText>
        {selected ? (
          <View
            style={{
              position: 'absolute',
              left: -16,
              top: 14,
              width: 6,
              height: 6,
              borderRadius: 3,
              backgroundColor: colors.stone,
            }}
          />
        ) : null}
      </View>
    </Pressable>
  );
}

export function RemindersStep(): ReactElement {
  const remindersOn = useOnboardingStore(s => s.draft.remindersOn);
  const setRemindersOn = useOnboardingStore(s => s.setRemindersOn);

  return (
    <StepScroll>
      <View style={{ paddingTop: 84 }}>
        <AppText style={display(34, 46, -0.34)}>Should I nudge you, gently?</AppText>
      </View>
      <View style={{ paddingTop: 58, gap: 16 }}>
        <Choice label="Yes, around each time" selected={remindersOn} onSelect={() => setRemindersOn(true)} />
        <Choice label="No, I'll open it myself" selected={!remindersOn} onSelect={() => setRemindersOn(false)} />
        <View style={{ paddingTop: 14 }}>
          <AppText style={ui(14, 21)}>
            One quiet notification per effort. No sound. Nothing if you've already moved it.
          </AppText>
        </View>
      </View>
    </StepScroll>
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
    <View style={{ flexDirection: 'row', gap: 14 }}>
      <View style={{ width: 18, paddingTop: 1 }}>
        <AreaGlyph area={area.id} size={18} variant="filled" />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <AppText variant="label">{`${area.name} · ${draft.time}`}</AppText>
        <AppText style={display(22, 30, 0)}>{resolveSizes(draft).smallestText}</AppText>
      </View>
    </View>
  );
}

export function ReadyStep({ areas, draft }: ReadyStepProps): ReactElement {
  return (
    <StepScroll>
      <View style={{ paddingTop: 60 }}>
        <AppText style={display(36, 48, -0.36)}>That's your four.</AppText>
      </View>
      <View style={{ paddingTop: 56, gap: 30 }}>
        {areas.map(area => (
          <ReadyRow key={area.id} area={area} draft={draft.areas[area.id]} />
        ))}
      </View>
      <View style={{ paddingTop: 52 }}>
        <AppText style={hintStyle}>Start with the smallest. Anything more is a bonus.</AppText>
      </View>
    </StepScroll>
  );
}
