import * as Notifications from 'expo-notifications';
import { useRouter, type Href } from 'expo-router';
import { useEffect } from 'react';
import { useClock } from '../hooks/useClock';
import { todayString } from '../logic/dates';
import { planReminders } from '../logic/reminders';
import { useAreaStore } from '../store/useAreaStore';
import { useCheckinStore } from '../store/useCheckinStore';
import { useEffortStore } from '../store/useEffortStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { getReminderPermission, requestReminderPermission, syncReminders } from './reminders';

/**
 * Keeps the booked nudges in step with the efforts, today's check-ins and the settings, and opens
 * the check-in when one is tapped. Mount once, after the stores have loaded.
 */
export function useReminders(): void {
  const router = useRouter();
  const { today } = useClock();
  const areas = useAreaStore(s => s.areas);
  const efforts = useEffortStore(s => s.efforts);
  const todayCheckins = useCheckinStore(s => s.todayCheckins);
  const remindersOn = useSettingsStore(s => s.settings.remindersOn);
  const onboarded = useSettingsStore(s => s.settings.onboarded);
  const letBeToday = useSettingsStore(s => s.settings.letBeDate) === today;

  // Someone who said yes before the app could ask (or before it sent any) is asked once.
  useEffect(() => {
    if (!onboarded || !remindersOn) return;
    getReminderPermission()
      .then(permission => (permission === 'unasked' ? requestReminderPermission() : null))
      .catch(e => console.warn('Could not ask about notifications', e));
  }, [onboarded, remindersOn]);

  useEffect(() => {
    if (!onboarded) return;
    const movedEffortIds = todayCheckins.map(c => c.effortId);
    const wanted = remindersOn
      ? planReminders({ efforts, movedEffortIds, letBeToday, today, now: new Date() })
      : [];
    const names = new Map(efforts.map(e => [e.id, areas.find(a => a.id === e.areaId)?.name ?? '']));
    syncReminders(wanted, names, movedEffortIds);
  }, [onboarded, remindersOn, efforts, areas, todayCheckins, letBeToday, today]);

  // Also covers the tap that started the app.
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!response || !onboarded) return;
    const { effortId, logDate } = response.notification.request.content.data ?? {};
    Notifications.clearLastNotificationResponse();
    if (typeof effortId !== 'string' || logDate !== todayString()) return;
    const open = useEffortStore.getState().efforts.some(e => e.id === effortId);
    const moved = useCheckinStore.getState().todayCheckins.some(c => c.effortId === effortId);
    if (open && !moved) router.navigate(`/checkin/${effortId}` as Href);
  }, [response, onboarded, router]);
}
