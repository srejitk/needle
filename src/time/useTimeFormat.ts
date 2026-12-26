import { useCalendars } from 'expo-localization';
import { useCallback } from 'react';
import { formatTime } from '../logic/dates';

/** Whether the phone is set to 24-hour time. */
export function useIs24Hour(): boolean {
  return useCalendars()[0]?.uses24hourClock ?? true;
}

/** Turns 'HH:MM' into the way the phone shows times. */
export function useTimeFormat(): (time: string) => string {
  const is24Hour = useIs24Hour();
  return useCallback((time: string) => formatTime(time, is24Hour), [is24Hour]);
}
