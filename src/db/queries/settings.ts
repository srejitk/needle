import type { SQLiteDatabase } from 'expo-sqlite';
import type { Settings } from '../types';

export const DEFAULT_SETTINGS: Settings = {
  workStart: '09:00',
  workEnd: '18:00',
  remindersOn: true,
  onboarded: false,
  letBeDate: null,
};

const KEYS: Record<keyof Settings, string> = {
  workStart: 'work_start',
  workEnd: 'work_end',
  remindersOn: 'reminders_on',
  onboarded: 'onboarded',
  letBeDate: 'let_be_date',
};

interface SettingRow {
  key: string;
  value: string;
}

function rowsToSettings(rows: SettingRow[]): Settings {
  const map = new Map(rows.map(r => [r.key, r.value]));
  function flag(key: string, fallback: boolean): boolean {
    return map.has(key) ? map.get(key) === '1' : fallback;
  }
  return {
    workStart: map.get(KEYS.workStart) ?? DEFAULT_SETTINGS.workStart,
    workEnd: map.get(KEYS.workEnd) ?? DEFAULT_SETTINGS.workEnd,
    remindersOn: flag(KEYS.remindersOn, DEFAULT_SETTINGS.remindersOn),
    onboarded: flag(KEYS.onboarded, DEFAULT_SETTINGS.onboarded),
    letBeDate: map.get(KEYS.letBeDate) ?? DEFAULT_SETTINGS.letBeDate,
  };
}

export async function getSettings(db: SQLiteDatabase): Promise<Settings> {
  const rows = await db.getAllAsync<SettingRow>('SELECT key, value FROM settings');
  return rowsToSettings(rows);
}

export async function setSetting<K extends keyof Settings>(
  db: SQLiteDatabase,
  key: K,
  value: Settings[K],
): Promise<void> {
  if (value === null) {
    await db.runAsync('DELETE FROM settings WHERE key = ?', [KEYS[key]]);
    return;
  }
  let stored: string;
  if (typeof value === 'boolean') {
    stored = value ? '1' : '0';
  } else {
    stored = String(value);
  }
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [KEYS[key], stored],
  );
}
