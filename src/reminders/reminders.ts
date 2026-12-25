import * as Notifications from 'expo-notifications';
import { REMINDER_PREFIX, reminderPrefix, type Reminder } from '../logic/reminders';

const CHANNEL_ID = 'gentle-nudges';

/** 'off': the phone is blocking them, and only its own settings can change that. */
export type ReminderPermission = 'granted' | 'unasked' | 'off';

async function ensureChannel(): Promise<void> {
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Gentle nudges',
    description: 'One quiet notification around each time you set.',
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

async function apply(wanted: Reminder[], areaNames: Map<string, string>, movedEffortIds: string[]): Promise<void> {
  const booked = (await Notifications.getAllScheduledNotificationsAsync())
    .map(n => n.identifier)
    .filter(id => id.startsWith(REMINDER_PREFIX));
  const wantedIds = new Set(wanted.map(r => r.id));
  for (const id of booked) {
    if (!wantedIds.has(id)) await Notifications.cancelScheduledNotificationAsync(id);
  }
  // A nudge still on the lock screen has nothing left to say once its effort moved.
  if (movedEffortIds.length > 0) {
    for (const shown of await Notifications.getPresentedNotificationsAsync()) {
      const id = shown.request.identifier;
      if (movedEffortIds.some(e => id.startsWith(reminderPrefix(e)))) await Notifications.dismissNotificationAsync(id);
    }
  }
  if (wanted.length === 0) return;
  await ensureChannel();
  const already = new Set(booked);
  for (const reminder of wanted) {
    if (already.has(reminder.id)) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: reminder.id,
      content: {
        title: reminder.title,
        body: `${areaNames.get(reminder.effortId) ?? 'Needle'}. Whenever you're ready.`,
        data: { effortId: reminder.effortId, logDate: reminder.logDate },
      },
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
 * Makes the phone's booked nudges match `wanted`, touching only the ones that differ. Calls run
 * one after another, and one overtaken by a newer call is skipped.
 */
export function syncReminders(
  wanted: Reminder[],
  areaNames: Map<string, string>,
  movedEffortIds: string[],
): Promise<void> {
  const run = ++latest;
  running = running.then(async () => {
    if (run !== latest) return;
    try {
      await apply(wanted, areaNames, movedEffortIds);
    } catch (e) {
      console.warn('Could not book the reminders', e);
    }
  });
  return running;
}

