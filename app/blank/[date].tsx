import { Redirect, useLocalSearchParams } from 'expo-router';
import { type ReactElement } from 'react';
import { ScrollView, View } from 'react-native';
import { AppText } from '../../src/components/AppText';
import { Screen } from '../../src/components/Screen';
import { SoftButton } from '../../src/components/SoftButton';
import { TextAction } from '../../src/components/TextAction';
import { TopBar } from '../../src/components/TopBar';
import { TroubleLine } from '../../src/components/TroubleLine';
import { useAdding } from '../../src/hooks/useAdding';
import { useClock } from '../../src/hooks/useClock';
import { useLeave } from '../../src/hooks/useLeave';
import { formatFullDate } from '../../src/logic/journal';
import { screenPadding, spacing } from '../../src/theme/tokens';

/** A day with nothing on it. It may stay that way. */
export default function BlankDayScreen(): ReactElement {
  const { date } = useLocalSearchParams<{ date: string }>();
  const { today } = useClock();
  const leave = useLeave();
  const adding = useAdding(date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today) return <Redirect href="/" />;
  return (
    <Screen>
      <TopBar label="Close" onPress={leave} />
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: screenPadding, paddingBottom: 80, gap: spacing.xl }}
      >
        <AppText variant="display" accessibilityRole="header">
          {formatFullDate(date, today)}
        </AppText>
        <AppText variant="body" ink="quiet">
          Nothing kept here. You can leave it blank, or add something you remember.
        </AppText>
        <View style={{ alignItems: 'flex-start', gap: spacing.xl }}>
          <SoftButton label={adding.busy ? 'Opening your photo…' : 'Add a photo'} onPress={adding.photos} disabled={adding.busy} />
          <TextAction label="Just say or write it" onPress={adding.words} />
          <TextAction label="It was a slow day" onPress={adding.slowDay} />
        </View>
        <TroubleLine>{adding.trouble}</TroubleLine>
      </ScrollView>
    </Screen>
  );
}
