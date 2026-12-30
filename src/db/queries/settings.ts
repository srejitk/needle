import type { SQLiteDatabase } from 'expo-sqlite';
import type { Settings } from '../types';

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  remindersOn: false,
  reminderTime: '21:00',
  reminderAsked: false,
  copyAsked: false,
  onboarded: false,
  draft: null,
  autoCopy: null,
};

const KEYS: Record<keyof Settings, string> = {
  theme: 'theme',
  remindersOn: 'reminders_on',
  reminderTime: 'reminder_time',
  reminderAsked: 'reminder_asked',
  copyAsked: 'copy_asked',
  onboarded: 'onboarded',
  draft: 'draft',
  autoCopy: 'auto_copy',
};

/** The settings that are about this phone, so copies leave them out. */
export const PHONE_KEYS = [KEYS.autoCopy, KEYS.draft, 'snapshot_at'];

const UPSERT =
  'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value';

interface SettingRow {
  key: string;
  value: string;
}

function rowsToSettings(rows: SettingRow[]): Settings {
  const map = new Map(rows.map(r => [r.key, r.value]));
  const flag = (key: keyof Settings): boolean => map.get(KEYS[key]) === '1';
  const theme = map.get(KEYS.theme);
  return {
    theme: theme === 'light' || theme === 'dark' ? theme : 'system',
    remindersOn: flag('remindersOn'),
    reminderTime: map.get(KEYS.reminderTime) ?? DEFAULT_SETTINGS.reminderTime,
    reminderAsked: flag('reminderAsked'),
    copyAsked: flag('copyAsked'),
    onboarded: flag('onboarded'),
    draft: map.get(KEYS.draft) ?? null,
    autoCopy: map.get(KEYS.autoCopy) ?? null,
  };
}

export async function getSettings(db: SQLiteDatabase): Promise<Settings> {
  return rowsToSettings(await db.getAllAsync<SettingRow>('SELECT key, value FROM settings'));
}

export async function setSetting<K extends keyof Settings>(db: SQLiteDatabase, key: K, value: Settings[K]): Promise<void> {
  if (value === null) {
    await db.runAsync('DELETE FROM settings WHERE key = ?', [KEYS[key]]);
    return;
  }
  await db.runAsync(UPSERT, [KEYS[key], typeof value === 'boolean' ? (value ? '1' : '0') : String(value)]);
}
