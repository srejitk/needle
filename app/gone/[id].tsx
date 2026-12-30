import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState, type ReactElement } from 'react';
import { View } from 'react-native';
import { AppText } from '../../src/components/AppText';
import { HangingThread } from '../../src/components/HangingThread';
import { Screen } from '../../src/components/Screen';
import { SoftButton } from '../../src/components/SoftButton';
import { TextAction } from '../../src/components/TextAction';
import { TroubleLine } from '../../src/components/TroubleLine';
import { useJournalStore } from '../../src/store/useJournalStore';
import { screenPadding, spacing } from '../../src/theme/tokens';

/** After taking something off: the empty end of the thread, and the way back. */
export default function GoneScreen(): ReactElement {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [trouble, setTrouble] = useState<string | null>(null);
  const putBack = (): void => {
    useJournalStore
      .getState()
      .putBack(id)
      .then(() => router.replace(`/entry/${id}`))
      .catch(e => {
        console.warn('Could not put it back', e);
        setTrouble("That didn't work. Try again.");
      });
  };
  return (
    <Screen>
      <View style={{ height: 52 }} />
      <HangingThread length={180} />
      <View style={{ paddingHorizontal: screenPadding, paddingTop: 72, gap: spacing.xl }}>
        <AppText variant="display" accessibilityLiveRegion="polite">
          Taken off your thread.
        </AppText>
        <AppText variant="label">Once you leave this page it can’t be brought back, except from a copy.</AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 28, rowGap: 12 }}>
          <SoftButton label="Put it back" onPress={putBack} />
          <View>
            <TextAction label="Leave it off" onPress={() => router.dismissTo('/')} />
          </View>
        </View>
        <TroubleLine>{trouble}</TroubleLine>
      </View>
    </Screen>
  );
}
