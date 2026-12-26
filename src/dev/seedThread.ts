import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';
import { getActiveEfforts } from '../db/queries/efforts';
import { hasCheckinsBefore } from '../db/queries/checkins';
import type { AreaId, Size } from '../db/types';
import { toLogDate, todayString } from '../logic/dates';

// Days back from today that have check-ins. The gaps are single quiet days (2, 20)
// and runs of quiet days (5-6, 9-10, 15-17), and the list reaches past one page.
const ACTIVE_OFFSETS = [
  1, 3, 4, 7, 8, 11, 12, 13, 14, 18, 19, 21, 22, 23, 24, 26, 27, 30, 31, 33, 34, 38, 39, 41, 45,
];

const SIZES: Size[] = ['small', 'smallest', 'full', 'small', 'smallest'];
const HOURS: [number, number][] = [[7, 30], [12, 10], [19, 20], [21, 5]];

const NOTES: Record<AreaId, string[]> = {
  health: [
    'Long walk at Cubbon Park. First full gym day in a week.',
    '20-minute walk before the rain came in.',
    '10 push-ups. That counts.',
    'Stretched while the kettle boiled.',
  ],
  love: [
    'Called Mira on the walk to the station.',
    'Dinner at Toit. Phones stayed in the bag.',
    'A short message, and a long reply.',
  ],
  work: ['Phone in a drawer. It helped.', 'One page, written slowly.', 'Closed the loop on the proposal.'],
  money: ["Spent ₹640 — chai and a cab I didn't need.", 'Looked at the numbers. Calmly.', 'Moved a little into savings.'],
};

/** Local date-time for `daysBack` days ago at hour:minute, as an ISO string. */
function createdAtFor(daysBack: number, hour: number, minute: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysBack);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

/**
 * DEV only: fills the past weeks with a believable thread. Does nothing when a
 * check-in older than today already exists, or when there are no efforts yet.
 */
export async function seedThread(db: SQLiteDatabase): Promise<boolean> {
  const today = todayString();
  if (await hasCheckinsBefore(db, today)) return false;
  const efforts = await getActiveEfforts(db);
  if (efforts.length === 0) return false;

  await db.withTransactionAsync(async () => {
    for (const [i, daysBack] of ACTIVE_OFFSETS.entries()) {
      const date = new Date();
      date.setDate(date.getDate() - daysBack);
      const logDate = toLogDate(date);
      // One to four efforts a day, a different mix each time.
      const count = 1 + ((i * 7 + 3) % efforts.length);
      for (let k = 0; k < count; k += 1) {
        const effort = efforts[(i + k) % efforts.length];
        const [hour, minute] = HOURS[k % HOURS.length];
        const withNote = (i + k) % 2 === 0;
        const pool = NOTES[effort.areaId];
        await db.runAsync(
          `INSERT OR IGNORE INTO checkins (id, effort_id, log_date, size, note, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            randomUUID(),
            effort.id,
            logDate,
            SIZES[(i + k) % SIZES.length],
            withNote ? pool[(i + k) % pool.length] : null,
            createdAtFor(daysBack, hour, minute),
          ],
        );
      }
    }
  });
  return true;
}
