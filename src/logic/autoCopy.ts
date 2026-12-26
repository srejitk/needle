import { daysBefore, formatDayLabel, parseLogDate } from './dates';

/** Days between two copies Needle makes by itself. */
export const COPY_EVERY_DAYS = 7;
/** How many of them stay in the folder. */
export const COPIES_KEPT = 3;

export interface SavedCopy {
  uri: string;
  /** 'YYYY-MM-DD' */
  day: string;
}

/** Everything about the copies Needle makes by itself. It speaks of this phone, so it is never part of a copy. */
export interface AutoCopy {
  /** The folder the person chose, as Android names it. */
  folder: string;
  /** The copies made there and still kept, newest first. Only files named here are ever deleted. */
  copies: SavedCopy[];
  /** A copy that was begun. Still set on the next run when the app was closed half-way. */
  writing: string | null;
  /** The last try failed. */
  trouble: boolean;
}

export function startAutoCopy(folder: string): AutoCopy {
  return { folder, copies: [], writing: null, trouble: false };
}

/** Reads the stored setting. Null when it is off, or not something we wrote. */
export function parseAutoCopy(json: string | null): AutoCopy | null {
  if (!json) return null;
  try {
    const raw = JSON.parse(json) as Partial<AutoCopy> | null;
    if (typeof raw?.folder !== 'string') return null;
    return {
      folder: raw.folder,
      copies: Array.isArray(raw.copies) ? raw.copies : [],
      writing: typeof raw.writing === 'string' ? raw.writing : null,
      trouble: raw.trouble === true,
    };
  } catch {
    return null;
  }
}

/** Whether a copy should be made now. After a failure, every opening tries again. */
export function copyIsDue(state: AutoCopy, today: string): boolean {
  const last = state.copies[0]?.day;
  // A last copy from "tomorrow" means the phone's clock was wrong then.
  return state.trouble || !last || last > today || last <= daysBefore(today, COPY_EVERY_DAYS);
}

/** Puts a finished copy at the front, and says which files have had their time. */
export function addCopy(state: AutoCopy, copy: SavedCopy): { next: AutoCopy; expired: SavedCopy[] } {
  const copies = [copy, ...state.copies];
  return {
    next: { ...state, copies: copies.slice(0, COPIES_KEPT), writing: null, trouble: false },
    expired: copies.slice(COPIES_KEPT),
  };
}

/** The chosen folder's own name, when Android's address for it holds one. Cloud apps use codes instead. */
export function folderName(uri: string): string | null {
  if (!uri.startsWith('content://com.android.externalstorage.documents/tree/')) return null;
  const last = uri.split('/').filter(Boolean).pop() ?? '';
  try {
    return decodeURIComponent(last).split(/[/:]/).filter(Boolean).pop() ?? null;
  } catch {
    return null;
  }
}

/** What Settings says about them. */
export function autoCopyText(state: AutoCopy, today: string): string {
  const name = folderName(state.folder);
  const where = name ? `your ${name} folder` : 'the folder you chose';
  const last = state.copies[0]?.day;
  if (!last) return `Needle saves a copy to ${where} once a week.`;
  const when = last === today ? 'today' : `on ${formatDayLabel(parseLogDate(last))}`;
  return `Needle saves a copy to ${where} once a week. The last one was ${when}.`;
}
