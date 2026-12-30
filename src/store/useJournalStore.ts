import { randomUUID } from 'expo-crypto';
import { create } from 'zustand';
import { getDB } from '../db/client';
import { getEntries, putBackEntry, setEntryArea, setEntryKind, takeOffEntry, writeEntry } from '../db/queries/entries';
import type { AreaId, Entry, EntryContent, EntryKind } from '../db/types';

/** What was just kept, for the screen that says so and its Undo. */
export interface JustKept {
  id: string;
  /** How the entry was before a change; null when it is new. */
  before: Entry | null;
  /** The very first thing on this thread. */
  first: boolean;
}

interface JournalState {
  /** Everything on the thread, newest first. */
  entries: Entry[];
  justKept: JustKept | null;
  load: () => Promise<void>;
  /** Adds an entry, or changes the one with `id`. Resolves to its id. */
  keep: (content: EntryContent, id?: string) => Promise<string>;
  /** Takes the last keep back: a new entry comes off, a changed one is as it was. */
  undo: () => Promise<void>;
  setKind: (id: string, kind: EntryKind) => Promise<void>;
  setArea: (id: string, areaId: AreaId | null) => Promise<void>;
  takeOff: (id: string) => Promise<void>;
  putBack: (id: string) => Promise<void>;
}

export const useJournalStore = create<JournalState>((set, get) => {
  const load = async (): Promise<void> => set({ entries: await getEntries(getDB()) });
  return {
    entries: [],
    justKept: null,
    load,
    keep: async (content, id = randomUUID()) => {
      const { entries } = get();
      const before = entries.find(e => e.id === id) ?? null;
      await writeEntry(getDB(), id, content);
      set({ justKept: { id, before, first: entries.length === 0 } });
      await load();
      return id;
    },
    undo: async () => {
      const kept = get().justKept;
      if (!kept) return;
      if (kept.before) await writeEntry(getDB(), kept.id, kept.before);
      else await takeOffEntry(getDB(), kept.id);
      set({ justKept: null });
      await load();
    },
    setKind: async (id, kind) => {
      await setEntryKind(getDB(), id, kind);
      await load();
    },
    setArea: async (id, areaId) => {
      await setEntryArea(getDB(), id, areaId);
      await load();
    },
    takeOff: async id => {
      await takeOffEntry(getDB(), id);
      await load();
    },
    putBack: async id => {
      await putBackEntry(getDB(), id);
      await load();
    },
  };
});
