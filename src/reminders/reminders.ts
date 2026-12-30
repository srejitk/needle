import * as Notifications from 'expo-notifications';
import { REMINDER_PREFIX, type Reminder } from '../logic/reminders';

const CHANNEL_ID = 'gentle-nudges';

/** 'off': the phone is blocking them, and only its own settings can change that. */
export type ReminderPermission = 'granted' | 'unasked' | 'off';

async function ensureChannel(): Promise<void> {
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Evening reminder',
    description: 'One quiet notification in the evening, only on days with nothing kept.',
    // Low: shown, but without a sound or a buzz.
    importance: Notifications.AndroidImportance.LOW,
    sound: null,
    enableVibrate: false,
    showBadge: false,
  });
}

function read(status: Notifications.NotificationPermissionsStatus): ReminderPermission {
  if (status.granted) return 'granted';
  return status.status === 'undetermined' ? 'unasked' : 'off';
}

export async function getReminderPermission(): Promise<ReminderPermission> {
  return read(await Notifications.getPermissionsAsync());
}

/** Asks once if the phone allows asking. Android only shows the question when a channel exists. */
export async function requestReminderPermission(): Promise<ReminderPermission> {
  await ensureChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted || !current.canAskAgain) return read(current);
  return read(await Notifications.requestPermissionsAsync());
}

async function apply(wanted: Reminder[], keptToday: boolean): Promise<void> {
  const booked = (await Notifications.getAllScheduledNotificationsAsync())
    .map(n => n.identifier)
    .filter(id => id.startsWith(REMINDER_PREFIX));
  const wantedIds = new Set(wanted.map(r => r.id));
  for (const id of booked) {
    if (!wantedIds.has(id)) await Notifications.cancelScheduledNotificationAsync(id);
  }
  // A reminder still on the lock screen has nothing left to say once today holds something.
  if (keptToday) {
    for (const shown of await Notifications.getPresentedNotificationsAsync()) {
      const id = shown.request.identifier;
      if (id.startsWith(REMINDER_PREFIX)) await Notifications.dismissNotificationAsync(id);
    }
  }
  if (wanted.length === 0) return;
  await ensureChannel();
  const already = new Set(booked);
  for (const reminder of wanted) {
    if (already.has(reminder.id)) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: reminder.id,
      content: { title: 'Anything from today?', body: 'A photo, a word, or just “slow day”.' },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: reminder.at,
        channelId: CHANNEL_ID,
      },
    });
  }
}

let running: Promise<void> = Promise.resolve();
let latest = 0;

/**
 * Makes the phone's booked reminders match `wanted`, touching only the ones that differ. Calls run
 * one after another, and one overtaken by a newer call is skipped.
 */
export function syncReminders(wanted: Reminder[], keptToday: boolean): Promise<void> {
  const run = ++latest;
  running = running.then(async () => {
    if (run !== latest) return;
    try {
      await apply(wanted, keptToday);
    } catch (e) {
      console.warn('Could not book the reminders', e);
    }
  });
  return running;
}
