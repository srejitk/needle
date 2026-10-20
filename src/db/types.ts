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

export interface Photo {
  id: string;
  checkinId: string;
  fileName: string;
  thumbName: string;
  width: number;
  height: number;
  sort: number;
  createdAt: string;
}

export interface Settings {
  /** 'HH:MM' */
  workStart: string;
  workEnd: string;
  remindersOn: boolean;
  onboarded: boolean;
  /** 'YYYY-MM-DD' of the day the person chose to let be; null when never. */
  letBeDate: string | null;
}
