import { NO_DETAILS, knownPlace, readDetails } from '../photoDetails';

it('reads the day, the time and the place', () => {
  expect(readDetails({ DateTimeOriginal: '2026:12:20 16:40:05', GPSLatitude: 12.97, GPSLongitude: 77.59 })).toEqual({
    day: '2026-12-20', at: '16:40', lat: 12.97, lon: 77.59,
  });
});
it('puts a photo from after midnight with the evening before', () => {
  expect(readDetails({ DateTimeOriginal: '2026:01:01 01:30:00' })).toMatchObject({ day: '2025-12-31', at: '01:30' });
});
it('takes south and west either way they are written', () => {
  const at = (lat: number, lon: number) => readDetails({ GPSLatitude: lat, GPSLongitude: lon, GPSLatitudeRef: 'S', GPSLongitudeRef: 'W' });
  expect(at(33.4, 70.6)).toMatchObject({ lat: -33.4, lon: -70.6 });
  expect(at(-33.4, -70.6)).toMatchObject({ lat: -33.4, lon: -70.6 });
});
it('counts a hidden place and a broken date as missing', () => {
  expect(readDetails(null)).toEqual(NO_DETAILS);
  expect(readDetails({ GPSLatitude: 0, GPSLongitude: 0, DateTimeOriginal: '0000:00:00 00:00:00' })).toEqual(NO_DETAILS);
  expect(readDetails({ GPSLatitude: NaN, GPSLongitude: 4, DateTimeOriginal: 'yesterday' })).toEqual(NO_DETAILS);
  expect(readDetails({ GPSLatitude: 12, DateTimeOriginal: '2026:13:40 10:00:00' })).toEqual(NO_DETAILS);
});
it('remembers what they called a spot, and only that spot', () => {
  const entries = [{ place: null, lat: 12.97, lon: 77.59 }, { place: 'Home', lat: 12.97, lon: 77.59 }];
  expect(knownPlace(12.9705, 77.5905, entries)).toBe('Home');
  expect(knownPlace(12.98, 77.59, entries)).toBeNull();
  expect(knownPlace(null, null, entries)).toBeNull();
});
