import { create } from 'zustand';
import { getDB } from '../db/client';
import {
  countCheckinsOn,
  deleteCheckin,
  getCheckinsForDate,
  hasCheckinsBefore,
  upsertCheckin,
} from '../db/queries/checkins';
import type { Checkin, Size } from '../db/types';
import { previousDay, todayString } from '../logic/dates';

interface CheckinState {
  todayCheckins: Checkin[];
  /** How many efforts moved yesterday. */
  yesterdayMoved: number;
  /** Any check-in before today. */
  hasHistory: boolean;
  loaded: boolean;
  loadToday: () => Promise<void>;
  checkIn: (effortId: string, size: Size, note?: string | null) => Promise<Checkin>;
  undo: (checkinId: string) => Promise<void>;
}

export const useCheckinStore = create<CheckinState>((set, get) => ({
  todayCheckins: [],
  yesterdayMoved: 0,
  hasHistory: false,
  loaded: false,
  loadToday: async () => {
    const db = getDB();
    const today = todayString();
    const [todayCheckins, yesterdayMoved, hasHistory] = await Promise.all([
      getCheckinsForDate(db, today),
      countCheckinsOn(db, previousDay(today)),
      hasCheckinsBefore(db, today),
    ]);
    set({ todayCheckins, yesterdayMoved, hasHistory, loaded: true });
  },
  checkIn: async (effortId, size, note = null) => {
    const checkin = await upsertCheckin(getDB(), effortId, todayString(), size, note);
    await get().loadToday();
    return checkin;
  },
  undo: async checkinId => {
    await deleteCheckin(getDB(), checkinId);
    await get().loadToday();
  },
}));
