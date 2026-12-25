import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { minutesOf, pad } from '../logic/dates';

/** Opens the phone's own time picker at 'HH:MM'. Resolves to null when cancelled. */
export function pickTime(time: string, is24Hour: boolean): Promise<string | null> {
  const value = new Date();
  const minutes = minutesOf(time);
  value.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return new Promise((resolve, reject) => {
    DateTimePickerAndroid.open({
      value,
      mode: 'time',
      is24Hour,
      onChange: (event, picked) =>
        resolve(event.type === 'set' && picked ? `${pad(picked.getHours())}:${pad(picked.getMinutes())}` : null),
      onError: reject,
    });
  });
}
