import type { SQLiteDatabase } from 'expo-sqlite';
import { getEntries, setEntryArea, writeEntry } from '../db/queries/entries';
import { setSetting } from '../db/queries/settings';
import type { AreaId, EntryContent } from '../db/types';
import { daysBefore, todayString } from '../logic/dates';
import { plainPeaks } from '../logic/voice';

type Seed = [daysAgo: number, content: Partial<EntryContent>, area?: AreaId];

const DAYS: Seed[] = [
  [1, { text: 'Mira laughed so hard at dinner that the next table joined in.', place: 'The corner place', at: '20:40' }, 'love'],
  [2, { kind: 'slow' }],
  [4, { text: 'Walked home the long way. Nobody was waiting, and that was nice for once.' }, 'health'],
  [5, { text: 'First page of the thing I kept putting off. It is not good yet. It exists.', at: '08:15' }, 'work'],
  [9, { voice: { id: 'seed-1', fileName: 'seed-1.aac', seconds: 34, peaks: plainPeaks('seed-1') }, place: 'The lake' }, 'health'],
  [12, { kind: 'hard', text: 'Hospital all day. We came home together.' }],
  [16, { text: 'Paid the last of it off. Bought one good mango to celebrate.' }, 'money'],
  [24, { text: 'Rain on the tin roof, and no power, so we just talked.', place: 'Mira’s kitchen' }, 'love'],
  [41, { text: 'Ran to the bridge and back without stopping.' }, 'health'],
  [58, { text: 'They said yes to the proposal. I read the message four times.' }, 'work'],
  [90, { text: 'Papa taught me to make his tea. The secret is patience, he says. It is cardamom.' }, 'love'],
  [130, { text: 'Swam in the sea in all my clothes.' }],
  [365, { text: 'Moved in. One mattress, one lamp, and all this light.', place: 'Home' }, 'love'],
];

/** DEV only: a believable year to look back on, with nothing for today. Does nothing when there are entries already. */
export async function seedJournal(db: SQLiteDatabase): Promise<void> {
  if ((await getEntries(db)).length > 0) return;
  const today = todayString();
  for (const [ago, content, area] of DAYS) {
    const id = `seed-${ago}`;
    const base = { kind: 'entry', text: null, place: null, at: null, lat: null, lon: null, photos: [], voice: null } as const;
    await writeEntry(db, id, { ...base, photos: [], logDate: daysBefore(today, ago), ...content });
    if (area) await setEntryArea(db, id, area);
  }
  await setSetting(db, 'onboarded', true);
}
