import {
  Fraunces_300Light,
  Fraunces_300Light_Italic,
  Fraunces_400Regular,
} from '@expo-google-fonts/fraunces';
import { InterTight_400Regular, InterTight_500Medium } from '@expo-google-fonts/inter-tight';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useCallback, useEffect, useState, type ReactElement } from 'react';
import { Appearance, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useReducedMotion } from 'react-native-reanimated';
import { useAutoCopy } from '../src/backup/useAutoCopy';
import { openThread } from '../src/db/migrations';
import { AppText } from '../src/components/AppText';
import { Screen } from '../src/components/Screen';
import { TextAction } from '../src/components/TextAction';
import { useReminders } from '../src/reminders/useReminders';
import { tidyUp } from '../src/store/housekeeping';
import { loadAll } from '../src/store/loadAll';
import { useSettingsStore } from '../src/store/useSettingsStore';
import { fontFamilies, screenPadding } from '../src/theme/tokens';
import { useColors, useScheme } from '../src/theme/useTheme';

const TIDY_MS = 5000;

SplashScreen.preventAutoHideAsync();

/** Whatever opens first, Today waits underneath it. */
export const unstable_settings = { anchor: 'index' };

/** Lives beside the screens, once everything it reads has loaded. */
function Alongside(): null {
  useReminders();
  useEffect(() => {
    // Out of the way of the opening.
    const timer = setTimeout(() => {
      tidyUp().catch(e => console.warn('Could not tidy up', e));
    }, TIDY_MS);
    return () => clearTimeout(timer);
  }, []);
  useAutoCopy();
  return null;
}

/** The thread could not be opened. Nothing is lost by trying again, so say so. */
function Unopened({ onRetry }: { onRetry: () => void }): ReactElement {
  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: screenPadding, gap: 24 }}>
        <AppText variant="title">Needle couldn't open your thread.</AppText>
        <AppText variant="label">It is still on this phone. Trying again often helps.</AppText>
        <TextAction label="Try again" onPress={onRetry} />
      </View>
    </Screen>
  );
}

export default function RootLayout(): ReactElement | null {
  const [fontsLoaded, fontError] = useFonts({
    [fontFamilies.display]: Fraunces_300Light,
    [fontFamilies.displayItalic]: Fraunces_300Light_Italic,
    [fontFamilies.displayRegular]: Fraunces_400Regular,
    [fontFamilies.ui]: InterTight_400Regular,
    [fontFamilies.uiMedium]: InterTight_500Medium,
  });
  // Native-stack transitions are Android view animations and may ignore the system "remove
  // animations" setting, so honour it here.
  const reduceMotion = useReducedMotion();
  const colors = useColors();
  const scheme = useScheme();
  const themeChoice = useSettingsStore(s => s.settings.theme);
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState<Error | null>(null);

  const open = useCallback(() => {
    setDbError(null);
    openThread()
      .then(async db => {
        if (__DEV__ && process.env.EXPO_PUBLIC_SEED_JOURNAL === '1') {
          const { seedJournal } = await import('../src/dev/seedJournal');
          await seedJournal(db);
        }
      })
      // Everything the first screen reads, so it is never drawn half-empty behind the splash.
      .then(loadAll)
      .then(() => setDbReady(true))
      .catch(e => setDbError(e instanceof Error ? e : new Error(String(e))));
  }, []);
  useEffect(open, [open]);

  // The phone's own parts (keyboard, time picker, navigation buttons) follow the choice too.
  useEffect(() => {
    Appearance.setColorScheme(themeChoice === 'system' ? 'unspecified' : themeChoice);
  }, [themeChoice]);
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.linen).catch(() => {});
  }, [colors.linen]);

  const ready = (fontsLoaded || fontError) && dbReady;

  useEffect(() => {
    if (ready || dbError) SplashScreen.hideAsync();
  }, [ready, dbError]);

  if (dbError) return <Unopened onRetry={open} />;
  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.linen }}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.linen },
          // Everything else is one quiet fade: a closer look, not a new place.
          animation: reduceMotion ? 'none' : 'fade',
        }}
      >
        {/* The other half of the same place, so it is simply there. */}
        <Stack.Screen name="look-back" options={{ animation: 'none' }} />
        {/* Closing the composer asks first when something would be lost, so a swipe can't skip that. */}
        <Stack.Screen name="write" options={{ gestureEnabled: false }} />
        {/* The photo lands on the thread by itself here. A second movement would only blur it. */}
        <Stack.Screen name="kept/[id]" options={{ animation: 'none', gestureEnabled: false }} />
      </Stack>
      {/* After the screens, so a tapped nudge finds them ready. */}
      <Alongside />
    </GestureHandlerRootView>
  );
}
