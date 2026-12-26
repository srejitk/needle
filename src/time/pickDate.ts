import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { parseLogDate, toLogDate } from '../logic/dates';

/** Midday, so no clock change can push the day over an edge. */
function noonOf(logDate: string): Date {
  const date = parseLogDate(logDate);
  date.setHours(12);
  return date;
}

/** Opens the phone's own calendar at `logDate`, up to `latest`. Resolves to null when cancelled. */
export function pickDate(logDate: string, latest: string): Promise<string | null> {
  return new Promise((resolve, reject) => {
    DateTimePickerAndroid.open({
      value: noonOf(logDate),
      mode: 'date',
      maximumDate: noonOf(latest),
      onChange: (event, picked) => resolve(event.type === 'set' && picked ? toLogDate(picked) : null),
      onError: reject,
    });
  });
}
