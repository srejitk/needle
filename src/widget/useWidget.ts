import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useClock } from '../hooks/useClock';
import { useCheckinStore } from '../store/useCheckinStore';
import { useEffortStore } from '../store/useEffortStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { refreshWidget } from './widget';

function refresh(): void {
  refreshWidget().catch(e => console.warn('Could not refresh the widget', e));
}

/** Keeps the widget in step with what happens in the app. Mount once, after the stores have loaded. */
export function useWidget(): void {
  const { today } = useClock();
  const efforts = useEffortStore(s => s.efforts);
  const todayCheckins = useCheckinStore(s => s.todayCheckins);
  const onboarded = useSettingsStore(s => s.settings.onboarded);
  const letBeDate = useSettingsStore(s => s.settings.letBeDate);
  const theme = useSettingsStore(s => s.settings.theme);

  // Every one of these is in the database before it is in its store.
  useEffect(refresh, [today, efforts, todayCheckins, onboarded, letBeDate, theme]);

  // On the way out, for the time that passed while the app was open.
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state === 'background') refresh();
    });
    return () => sub.remove();
  }, []);
}
