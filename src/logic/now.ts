import type { Checkin, Effort } from '../db/types';
import { minutesOf } from './dates';

function remaining(efforts: Effort[], todaysCheckins: Pick<Checkin, 'effortId'>[]): Effort[] {
  const moved = new Set(todaysCheckins.map(c => c.effortId));
  return efforts.filter(e => !moved.has(e.id));
}

/** True when there is at least one effort and every one has moved today. */
export function allMoved(
  efforts: Effort[],
  todaysCheckins: Pick<Checkin, 'effortId'>[],
): boolean {
  return efforts.length > 0 && remaining(efforts, todaysCheckins).length === 0;
}

/**
 * The effort to show on Now: among those not moved today, ordered by default time,
 * the earliest whose time has passed (it stays "now" until moved); otherwise the
 * next upcoming one. Null when there are no efforts or all have moved.
 * Ties keep the input order.
 */
export function pickNowEffort(
  efforts: Effort[],
  todaysCheckins: Pick<Checkin, 'effortId'>[],
  nowMinutes: number,
): Effort | null {
  const pending = remaining(efforts, todaysCheckins)
    .map((effort, index) => ({ effort, index, at: minutesOf(effort.defaultTime) }))
    .sort((a, b) => a.at - b.at || a.index - b.index);
  if (pending.length === 0) return null;
  const overdue = pending.find(p => p.at <= nowMinutes);
  return (overdue ?? pending[0]).effort;
}

/** Floor-first copy: the smallest version leads, the ordinary one is the stretch. */
export function nowSentence(effort: Effort): { floor: string; ordinary: string } {
  return { floor: effort.smallestText, ordinary: effort.smallText };
}
