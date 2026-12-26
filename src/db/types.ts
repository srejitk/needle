export type AreaId = 'work' | 'love' | 'health' | 'money';
export type Size = 'full' | 'small' | 'smallest';

export interface Area {
  id: AreaId;
  name: string;
  color: string;
  glyph: string;
  sort: number;
}

export interface Effort {
  id: string;
  areaId: AreaId;
  fullText: string;
  smallText: string;
  smallestText: string;
  /** 'HH:MM' */
  defaultTime: string;
  /** What the person wants to keep moving here (asked during onboarding). */
  intent: string | null;
  createdAt: string;
  archivedAt: string | null;
}

export interface Checkin {
  id: string;
  effortId: string;
  /** 'YYYY-MM-DD' */
  logDate: string;
  size: Size;
  note: string | null;
  createdAt: string;
}

/** A check-in joined with its effort and area, for the Thread. */
export interface ThreadEntry extends Checkin {
  areaId: AreaId;
  areaName: string;
  areaColor: string;
  fullText: string;
  smallText: string;
  smallestText: string;
}

/** A photo in the photos folder. */
export interface PhotoFile {
  id: string;
  fileName: string;
  thumbName: string;
  width: number;
  height: number;
  sort: number;
  createdAt: string;
}

/** A photo on a check-in. */
export interface Photo extends PhotoFile {
  checkinId: string;
}

/** A photo kept with a day itself. */
export interface DayPhoto extends PhotoFile {
  logDate: string;
}

export type ThemeChoice = 'system' | 'light' | 'dark';

export interface Settings {
  /** 'HH:MM'. Both null when the person has no set hours. An end before the start is a night shift. */
  workStart: string | null;
  workEnd: string | null;
  theme: ThemeChoice;
  remindersOn: boolean;
  onboarded: boolean;
  /** 'YYYY-MM-DD' of the day the person chose to let be; null when never. */
  letBeDate: string | null;
  /** First-run answers so far, as JSON, so closing the app part-way loses nothing. */
  onboardingDraft: string | null;
  /** Where Needle saves copies by itself, as JSON (see logic/autoCopy); null when it doesn't. */
  autoCopy: string | null;
}
