import { create } from 'zustand';
import type { Size } from '../db/types';
import type { EffortDraft } from '../logic/effortEdit';
import type { DayPhotoChoice } from './keepDay';
import type { PhotoChoice } from './useCheckinStore';

/** What a check-in screen held when it was left without keeping it. */
export interface CheckinDraft {
  size: Size;
  note: string;
  /** null: the check-in's own photos, untouched. */
  photos: PhotoChoice[] | null;
}

/** A day's own words and photos, not kept yet. */
export interface DayDraft {
  note: string;
  /** null: the day's own photos, untouched. */
  photos: DayPhotoChoice[] | null;
}

interface DraftState {
  checkins: Record<string, CheckinDraft>;
  efforts: Record<string, EffortDraft>;
  /** What a day's own field held, by log date. */
  days: Record<string, DayDraft>;
  /** null forgets the draft. */
  setCheckin: (key: string, draft: CheckinDraft | null) => void;
  setEffort: (areaId: string, draft: EffortDraft | null) => void;
  setDay: (logDate: string, draft: DayDraft | null) => void;
}

function put<T>(record: Record<string, T>, key: string, value: T | null): Record<string, T> {
  const next = { ...record };
  if (value === null) delete next[key];
  else next[key] = value;
  return next;
}

/** The key names the day, so a draft never turns up on another one. */
export function checkinDraftKey(effortId: string, logDate: string): string {
  return `${effortId}:${logDate}`;
}

/** Unfinished edits, kept while the app is open, so going back never throws words away. */
export const useDraftStore = create<DraftState>(set => ({
  checkins: {},
  efforts: {},
  days: {},
  setCheckin: (key, draft) => set(s => ({ checkins: put(s.checkins, key, draft) })),
  setEffort: (areaId, draft) => set(s => ({ efforts: put(s.efforts, areaId, draft) })),
  setDay: (logDate, draft) => set(s => ({ days: put(s.days, logDate, draft) })),
}));
