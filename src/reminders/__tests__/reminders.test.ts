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
const reminder = (id: string): Reminder => ({
  id: `nudge:${id}`,
  effortId: 'e1',
  logDate: '2026-10-20',
  at: new Date(2026, 9, 20, 7),
  title: '10 push-ups',
});

beforeEach(() => jest.clearAllMocks());

describe('syncReminders', () => {
  it('books what is missing, cancels what is stale, and leaves the rest alone', async () => {
    mocked.getAllScheduledNotificationsAsync.mockResolvedValueOnce([
      { identifier: 'nudge:keep' },
      { identifier: 'nudge:stale' },
      { identifier: 'someone-else' },
    ] as never);
    await syncReminders([reminder('keep'), reminder('new')], new Map([['e1', 'Health']]), []);
    expect(mocked.cancelScheduledNotificationAsync.mock.calls).toEqual([['nudge:stale']]);
    expect(mocked.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    expect(mocked.scheduleNotificationAsync.mock.calls[0][0]).toMatchObject({
      identifier: 'nudge:new',
      content: { title: '10 push-ups', body: "Health. Whenever you're ready." },
      trigger: { type: 'date', channelId: 'gentle-nudges' },
    });
  });

  it('takes a shown nudge away once its effort moved', async () => {
    mocked.getPresentedNotificationsAsync.mockResolvedValueOnce([
      { request: { identifier: 'nudge:e1:2026-10-20T07:00' } },
      { request: { identifier: 'nudge:e2:2026-10-20T07:00' } },
    ] as never);
    await syncReminders([], new Map(), ['e1']);
    expect(mocked.dismissNotificationAsync.mock.calls).toEqual([['nudge:e1:2026-10-20T07:00']]);
  });

  it('skips a call overtaken by a newer one', async () => {
    await Promise.all([syncReminders([reminder('old')], new Map(), []), syncReminders([reminder('new')], new Map(), [])]);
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
