import type { DayPhoto, Photo } from '../db/types';
import { hash } from './hash';

/** Longest side of the stored print, in pixels. */
export const PRINT_MAX_SIDE = 1600;
/** Longest side of the stored thumb, in pixels. */
export const THUMB_MAX_SIDE = 400;
/** Most photos on one check-in. */
export const MAX_PHOTOS = 3;
/** Most photos kept with a day itself. */
export const MAX_DAY_PHOTOS = 6;
/** Largest tilt of a print on the thread, in degrees. */
export const MAX_TILT = 2.5;

export interface PixelSize {
  width: number;
  height: number;
}

/** Scales to a longest side of `maxSide`, keeping the aspect ratio. Never enlarges. */
export function targetSize(width: number, height: number, maxSide: number): PixelSize {
  const longest = Math.max(width, height);
  if (longest <= maxSide) return { width, height };
  const scale = maxSide / longest;
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export interface PhotoFileNames {
  fileName: string;
  thumbName: string;
}

export function photoFileNames(photoId: string): PhotoFileNames {
  return { fileName: `${photoId}.jpg`, thumbName: `${photoId}_t.jpg` };
}

/** A small deterministic tilt for a photo, between -MAX_TILT and +MAX_TILT degrees, in steps of a tenth. */
export function tiltFor(photoId: string): number {
  const steps = MAX_TILT * 10 * 2 + 1;
  return ((hash(photoId) % steps) - MAX_TILT * 10) / 10;
}

/** How many photos are not shown beside the first one. */
export function extraCount(total: number): number {
  return Math.max(0, total - 1);
}

/**
 * The size of a print (image plus its white border) that fits the box, keeping the
 * photo's aspect ratio.
 */
export function fitPrint(photo: PixelSize, maxWidth: number, maxHeight: number, border: number): PixelSize {
  const innerMaxW = Math.max(1, maxWidth - border * 2);
  const innerMaxH = Math.max(1, maxHeight - border * 2);
  const ratio = photo.width > 0 && photo.height > 0 ? photo.width / photo.height : 1;
  let width = innerMaxW;
  let height = width / ratio;
  if (height > innerMaxH) {
    height = innerMaxH;
    width = height * ratio;
  }
  return { width: Math.round(width + border * 2), height: Math.round(height + border * 2) };
}

/** Groups photos by the check-in they belong to, keeping their order. */
export function groupByCheckin(photos: Photo[]): Record<string, Photo[]> {
  const grouped: Record<string, Photo[]> = {};
  for (const photo of photos) {
    (grouped[photo.checkinId] ??= []).push(photo);
  }
  return grouped;
}

/** Groups photos by the day they are kept with, keeping their order. */
export function groupByDay(photos: DayPhoto[]): Record<string, DayPhoto[]> {
  const grouped: Record<string, DayPhoto[]> = {};
  for (const photo of photos) (grouped[photo.logDate] ??= []).push(photo);
  return grouped;
}
