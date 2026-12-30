import { useRouter } from 'expo-router';
import { useEffect, useState, type ReactElement } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../src/components/AppText';
import { HangingThread } from '../src/components/HangingThread';
import { Screen } from '../src/components/Screen';
import { SoftButton } from '../src/components/SoftButton';
import { TextAction } from '../src/components/TextAction';
import { TroubleLine } from '../src/components/TroubleLine';
import { useAdding } from '../src/hooks/useAdding';
import { useDraftStore } from '../src/store/useDraftStore';
import { useSettingsStore } from '../src/store/useSettingsStore';
import { screenPadding, spacing } from '../src/theme/tokens';
import { useColors } from '../src/theme/useTheme';

/** The first thing anyone sees: what Needle is for, and one photo to begin with. */
export default function WelcomeScreen(): ReactElement {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const adding = useAdding();
  const setSetting = useSettingsStore(s => s.set);
  const [trouble, setTrouble] = useState<string | null>(null);

  // A photo opened the composer: the welcome is over, and Today waits underneath.
  const started = useDraftStore(s => s.draft !== null);
  useEffect(() => {
    if (started) setSetting('onboarded', true).catch(e => console.warn('Could not finish the welcome', e));
  }, [started, setSetting]);

  const lookAround = (): void => {
    setTrouble(null);
    setSetting('onboarded', true)
      .then(() => router.replace('/'))
      .catch(e => {
        console.warn('Could not finish the welcome', e);
        setTrouble("That didn't save. Try again.");
      });
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 32 }} showsVerticalScrollIndicator={false}>
        <HangingThread length={120}>
          <View
            style={{
              width: 188,
              height: 148,
              borderRadius: 3,
              borderWidth: 1,
              borderColor: colors.pillBorder,
              backgroundColor: colors.paper,
            }}
          />
        </HangingThread>
        <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: screenPadding, paddingTop: 40, gap: spacing.xl }}>
          <AppText variant="display" accessibilityRole="header">
            Needle remembers your days, and why they mattered.
          </AppText>
          <AppText variant="body" ink="quiet">
            Start with one photo you’d hate to lose. However old it is.
          </AppText>
          <View style={{ alignItems: 'flex-start', gap: spacing.lg }}>
            <SoftButton
              label={adding.busy ? 'Opening your photo…' : 'Choose a photo'}
              onPress={adding.photos}
              disabled={adding.busy}
            />
            <TextAction label="Look around first" onPress={lookAround} />
          </View>
          <TroubleLine>{adding.trouble ?? trouble}</TroubleLine>
          <AppText variant="caption">No account and no server. It all stays on this phone.</AppText>
        </View>
      </ScrollView>
    </Screen>
  );
}
