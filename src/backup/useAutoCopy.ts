import { useEffect } from 'react';
import { AppState } from 'react-native';
import { getDB } from '../db/client';
import { copyIsDue, parseAutoCopy } from '../logic/autoCopy';
import { todayString } from '../logic/dates';
import { useSettingsStore } from '../store/useSettingsStore';
import { makeAutoCopy } from './autoCopy';

/** Out of the way of the opening, and of a quick check-in. */
const SETTLE_MS = 8000;

/** Makes the weekly copy when Needle is opened and one is due. Mount once, after the stores have loaded. */
export function useAutoCopy(): void {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const plan = (): void => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const state = parseAutoCopy(useSettingsStore.getState().settings.autoCopy);
        if (state && copyIsDue(state, todayString())) {
          makeAutoCopy(getDB()).catch(e => console.warn('Could not remember the copy', e));
        }
      }, SETTLE_MS);
    };
    plan();
    const sub = AppState.addEventListener('change', status => {
      if (status === 'active') plan();
      else clearTimeout(timer);
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, []);
}
