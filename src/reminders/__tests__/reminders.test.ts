import * as Notifications from 'expo-notifications';
import type { Reminder } from '../../logic/reminders';
import { requestReminderPermission, syncReminders } from '../reminders';

jest.mock('expo-notifications', () => ({
  AndroidImportance: { LOW: 4 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  setNotificationChannelAsync: jest.fn(async () => null),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  getPresentedNotificationsAsync: jest.fn(async () => []),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  dismissNotificationAsync: jest.fn(async () => undefined),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
}));

const mocked = jest.mocked(Notifications);
const reminder = (id: string): Reminder => ({ id: `nudge:${id}`, at: new Date(2026, 9, 20, 21) });

beforeEach(() => jest.clearAllMocks());

describe('syncReminders', () => {
  it('books what is missing, cancels what is stale, and leaves the rest alone', async () => {
    mocked.getAllScheduledNotificationsAsync.mockResolvedValueOnce([
      { identifier: 'nudge:keep' },
      { identifier: 'nudge:stale' },
      { identifier: 'someone-else' },
    ] as never);
    await syncReminders([reminder('keep'), reminder('new')], false);
    expect(mocked.cancelScheduledNotificationAsync.mock.calls).toEqual([['nudge:stale']]);
    expect(mocked.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    expect(mocked.scheduleNotificationAsync.mock.calls[0][0]).toMatchObject({
      identifier: 'nudge:new',
      content: { title: 'Anything from today?' },
      trigger: { type: 'date', channelId: 'gentle-nudges' },
    });
  });

  it('takes a shown reminder away once today holds something', async () => {
    mocked.getPresentedNotificationsAsync.mockResolvedValue([
      { request: { identifier: 'nudge:evening:2026-10-20T21:00' } },
      { request: { identifier: 'someone-else' } },
    ] as never);
    await syncReminders([], false);
    expect(mocked.dismissNotificationAsync).not.toHaveBeenCalled();
    await syncReminders([], true);
    expect(mocked.dismissNotificationAsync.mock.calls).toEqual([['nudge:evening:2026-10-20T21:00']]);
  });

  it('skips a call overtaken by a newer one', async () => {
    await Promise.all([syncReminders([reminder('old')], false), syncReminders([reminder('new')], false)]);
    expect(mocked.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    expect(mocked.scheduleNotificationAsync.mock.calls[0][0].identifier).toBe('nudge:new');
  });
});

describe('requestReminderPermission', () => {
  it('makes the channel first, then asks', async () => {
    mocked.getPermissionsAsync.mockResolvedValueOnce({ granted: false, canAskAgain: true, status: 'undetermined' } as never);
    mocked.requestPermissionsAsync.mockResolvedValueOnce({ granted: true } as never);
    expect(await requestReminderPermission()).toBe('granted');
    expect(mocked.setNotificationChannelAsync).toHaveBeenCalled();
  });

  it('does not ask when the phone will not', async () => {
    mocked.getPermissionsAsync.mockResolvedValueOnce({ granted: false, canAskAgain: false, status: 'denied' } as never);
    expect(await requestReminderPermission()).toBe('off');
    expect(mocked.requestPermissionsAsync).not.toHaveBeenCalled();
  });
});
