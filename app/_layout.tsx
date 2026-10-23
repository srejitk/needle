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
import { useEffect, useState, type ReactElement } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useReducedMotion } from 'react-native-reanimated';
import { initDB } from '../src/db/client';
import { runMigrations } from '../src/db/migrations';
import { useSettingsStore } from '../src/store/useSettingsStore';
import { colors, fontFamilies } from '../src/theme/tokens';

SplashScreen.preventAutoHideAsync();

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
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState<Error | null>(null);

  useEffect(() => {
    initDB()
      .then(async db => {
        await runMigrations(db);
        return db;
      })
      // Settings decide where index sends you, so load them before the splash hides.
      .then(async db => {
        if (__DEV__ && process.env.EXPO_PUBLIC_SEED_THREAD === '1') {
          const { seedThread } = await import('../src/dev/seedThread');
          await seedThread(db);
        }
      })
      .then(() => useSettingsStore.getState().load())
      .then(() => setDbReady(true))
      .catch(e => setDbError(e instanceof Error ? e : new Error(String(e))));
  }, []);

  const ready = (fontsLoaded || fontError) && dbReady;

  useEffect(() => {
    if (ready || dbError) SplashScreen.hideAsync();
  }, [ready, dbError]);

  if (dbError) throw dbError;
  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.linen }}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.linen } }}>
        {/* Thread sits below Now: it rises from the bottom, and goes back down. */}
        <Stack.Screen name="thread" options={{ animation: reduceMotion ? 'none' : 'slide_from_bottom' }} />
        {/* A closer look at the same thread, not a new place: one quiet fade, no slide. */}
        <Stack.Screen name="memory/[checkinId]" options={{ animation: reduceMotion ? 'none' : 'fade' }} />
        {/* Changing an effort is the same kind of quiet step as opening a memory: one fade. */}
        <Stack.Screen name="effort/[areaId]" options={{ animation: reduceMotion ? 'none' : 'fade' }} />
        {/* Adding a forgotten check-in is the same kind of quiet step: one fade. */}
        <Stack.Screen name="yesterday" options={{ animation: reduceMotion ? 'none' : 'fade' }} />
        <Stack.Screen name="checkin/[effortId]" options={{ presentation: 'transparentModal', animation: 'fade' }} />
      </Stack>
    </GestureHandlerRootView>
  );
}
