import type { ReactElement } from 'react';
import { View } from 'react-native';
import { AppText } from '../components/AppText';
import { AreaGlyph } from '../components/AreaGlyph';
import { AreaLabel } from '../components/AreaLabel';
import { ChoiceRow } from '../components/ChoiceRow';
import { EffortFields } from '../components/EffortFields';
import { PressableFade } from '../components/PressableFade';
import type { Area, AreaId } from '../db/types';
import type { AreaDraft } from '../logic/onboarding';
import { spacing } from '../theme/tokens';
import { StepFrame } from './StepFrame';

interface WelcomeStepProps {
  areas: Area[];
  chosen: AreaId | null;
  onChoose: (areaId: AreaId) => void;
}

export function WelcomeStep({ areas, chosen, onChoose }: WelcomeStepProps): ReactElement {
  return (
    <StepFrame title="Four parts of your life. One small move in each, every day.">
      <View style={{ gap: spacing.xl }}>
        <AppText variant="label">Where would you like to start? The others can wait.</AppText>
        <View accessibilityRole="radiogroup">
          {areas.map(area => {
            const selected = area.id === chosen;
            return (
              <PressableFade
                key={area.id}
                onPress={() => onChoose(area.id)}
                accessibilityRole="radio"
                accessibilityLabel={area.name}
                accessibilityState={{ selected }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg, minHeight: 56 }}
              >
                <AreaGlyph area={area.id} size={20} variant={selected ? 'filled' : 'outline'} />
                <AppText variant="lead" ink={selected ? 'stone' : 'quiet'}>
                  {area.name}
                </AppText>
              </PressableFade>
            );
          })}
        </View>
      </View>
    </StepFrame>
  );
}

interface EffortStepProps {
  area: Area;
  draft: AreaDraft;
  onChange: (draft: AreaDraft) => void;
}

export function EffortStep({ area, draft, onChange }: EffortStepProps): ReactElement {
  return (
    <StepFrame
      eyebrow={<AreaLabel area={area.id} name={area.name} />}
      title="What do you want to keep moving?"
    >
      <EffortFields area={area} draft={draft} onChange={onChange} />
    </StepFrame>
  );
}

interface RemindersStepProps {
  on: boolean;
  onChange: (on: boolean) => void;
}

export function RemindersStep({ on, onChange }: RemindersStepProps): ReactElement {
  return (
    <StepFrame title="Should I nudge you, gently?">
      <View style={{ gap: spacing.xxl }}>
        <ChoiceRow variant="lead" selected={on} onPress={() => onChange(true)}>
          Yes, around the time
        </ChoiceRow>
        <ChoiceRow variant="lead" selected={!on} onPress={() => onChange(false)}>
          No, I'll open it myself
        </ChoiceRow>
        <AppText variant="label">
          One quiet notification per effort. No sound. Nothing if you've already moved it.
        </AppText>
      </View>
    </StepFrame>
  );
}
