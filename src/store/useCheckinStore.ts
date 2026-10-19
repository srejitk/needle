import { create } from 'zustand';
import { getDB } from '../db/client';
import { deleteCheckin, getCheckinsForDate, upsertCheckin } from '../db/queries/checkins';
import type { Checkin, Size } from '../db/types';
import { todayString } from '../logic/dates';

interface CheckinState {
  todayCheckins: Checkin[];
  loaded: boolean;
  loadToday: () => Promise<void>;
  checkIn: (effortId: string, size: Size, note?: string | null) => Promise<Checkin>;
  undo: (checkinId: string) => Promise<void>;
}

export const useCheckinStore = create<CheckinState>((set, get) => ({
  todayCheckins: [],
  loaded: false,
  loadToday: async () => {
    const todayCheckins = await getCheckinsForDate(getDB(), todayString());
    set({ todayCheckins, loaded: true });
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
