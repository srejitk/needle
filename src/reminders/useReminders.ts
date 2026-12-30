import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useClock } from '../hooks/useClock';
import { planReminders } from '../logic/reminders';
import { useDraftStore } from '../store/useDraftStore';
import { useJournalStore } from '../store/useJournalStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { syncReminders } from './reminders';

/**
 * Keeps the evening reminder in step with the settings and with what today holds, and opens Today
 * when one is tapped. Mount once, after the stores have loaded.
 */
export function useReminders(): void {
  const router = useRouter();
  const { today } = useClock();
  const keptToday = useJournalStore(s => s.entries.some(e => e.logDate === today));
  const on = useSettingsStore(s => s.settings.remindersOn && s.settings.onboarded);
  const time = useSettingsStore(s => s.settings.reminderTime);

  useEffect(() => {
    syncReminders(on ? planReminders({ time, keptToday, today, now: new Date() }) : [], keptToday);
  }, [on, time, keptToday, today]);

  // Also covers the tap that started the app.
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!response) return;
    Notifications.clearLastNotificationResponse();
    // Never out from under something they are in the middle of.
    if (!useDraftStore.getState().draft) router.dismissTo('/');
  }, [response, router]);
}
