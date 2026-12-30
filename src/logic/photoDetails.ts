import { DAY_START_HOUR, previousDay } from './dates';

/** What a photo says about itself. Every part may be missing. */
export interface PhotoDetails {
  /** The day it belongs to: a photo from 01:30 goes with the evening before, like everything else in Needle. */
  day: string | null;
  /** 'HH:MM' */
  at: string | null;
  lat: number | null;
  lon: number | null;
}

export const NO_DETAILS: PhotoDetails = { day: null, at: null, lat: null, lon: null };

type Exif = Record<string, unknown>;

function coordinate(value: unknown, ref: unknown, negative: string, most: number): number | null {
  const n = typeof value === 'number' ? value : NaN;
  if (!Number.isFinite(n) || Math.abs(n) > most) return null;
  // Some phones give the size and the side apart, others a signed number.
  return ref === negative && n > 0 ? -n : n;
}

/** Reads the picker's EXIF. Anything odd counts as missing. */
export function readDetails(exif: Exif | null | undefined): PhotoDetails {
  if (!exif) return NO_DETAILS;
  const taken = exif.DateTimeOriginal ?? exif.DateTimeDigitized;
  const m = typeof taken === 'string' ? /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d)/.exec(taken) : null;
  let day: string | null = null;
  let at: string | null = null;
  if (m && m[1] !== '0000' && Number(m[2]) >= 1 && Number(m[2]) <= 12 && Number(m[3]) >= 1 && Number(m[3]) <= 31) {
    const date = `${m[1]}-${m[2]}-${m[3]}`;
    day = Number(m[4]) < DAY_START_HOUR ? previousDay(date) : date;
    at = `${m[4]}:${m[5]}`;
  }
  const lat = coordinate(exif.GPSLatitude, exif.GPSLatitudeRef, 'S', 90);
  const lon = coordinate(exif.GPSLongitude, exif.GPSLongitudeRef, 'W', 180);
  // Android answers 0, 0 when it keeps the place to itself.
  const somewhere = lat !== null && lon !== null && (lat !== 0 || lon !== 0);
  return { day, at, lat: somewhere ? lat : null, lon: somewhere ? lon : null };
}

/** Metres between two places, close enough for telling a home from a café. */
export function metresApart(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const rad = Math.PI / 180;
  const x = (b.lon - a.lon) * rad * Math.cos(((a.lat + b.lat) / 2) * rad);
  const y = (b.lat - a.lat) * rad;
  return Math.hypot(x, y) * 6_371_000;
}

const SAME_PLACE_METRES = 150;

interface Placed {
  place: string | null;
  lat: number | null;
  lon: number | null;
}

/** What they called this spot before, from their own entries (newest first). Nothing is looked up online. */
export function knownPlace(lat: number | null, lon: number | null, entries: Placed[]): string | null {
  if (lat === null || lon === null) return null;
  const here = { lat, lon };
  const known = entries.find(
    e => e.place && e.lat !== null && e.lon !== null && metresApart(here, { lat: e.lat, lon: e.lon }) <= SAME_PLACE_METRES,
  );
  return known?.place ?? null;
}
