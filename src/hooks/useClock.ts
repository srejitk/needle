import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { todayString } from '../logic/dates';

export interface Clock {
  /** 'YYYY-MM-DD' */
  today: string;
  nowMinutes: number;
}

// DEV only: EXPO_PUBLIC_NOW_OVERRIDE='HH:MM' pins the time of day, to test late-evening states.
const OVERRIDE = __DEV__ ? process.env.EXPO_PUBLIC_NOW_OVERRIDE : undefined;

function readClock(): Clock {
  const now = new Date();
  let nowMinutes = now.getHours() * 60 + now.getMinutes();
  if (OVERRIDE && /^\d{1,2}:\d{2}$/.test(OVERRIDE)) {
    const [h, m] = OVERRIDE.split(':').map(Number);
    nowMinutes = h * 60 + m;
  }
  return { today: todayString(now), nowMinutes };
}

function sameClock(a: Clock, b: Clock): boolean {
  return a.today === b.today && a.nowMinutes === b.nowMinutes;
}

/** The current date and minute of day, refreshed every minute and when the app returns to the foreground. */
export function useClock(): Clock {
  const [clock, setClock] = useState(readClock);

  useEffect(() => {
    const tick = (): void => {
      const next = readClock();
      setClock(prev => (sameClock(prev, next) ? prev : next));
    };
    const id = setInterval(tick, 60_000);
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') tick();
    });
    tick();
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, []);

  return clock;
}
