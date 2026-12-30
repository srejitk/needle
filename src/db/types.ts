export type AreaId = 'work' | 'love' | 'health' | 'money';

export interface Area {
  id: AreaId;
  name: string;
  color: string;
  glyph: string;
  sort: number;
}

/** A photo in the photos folder. */
export interface PhotoFile {
  id: string;
  fileName: string;
  thumbName: string;
  width: number;
  height: number;
}

/** A voice note in the voice folder. */
export interface VoiceNote {
  id: string;
  fileName: string;
  seconds: number;
  /** How loud it was from start to end, 0 to 1, for drawing it as the thread. */
  peaks: number[];
}

/** 'slow' and 'hard' are days kept with one tap. They can carry words and a voice note too. */
export type EntryKind = 'entry' | 'slow' | 'hard';

/** What a person puts into an entry. */
export interface EntryContent {
  /** 'YYYY-MM-DD' */
  logDate: string;
  kind: EntryKind;
  text: string | null;
  place: string | null;
  /** 'HH:MM' when its first photo says so. */
  at: string | null;
  /** Where its first photo was taken, when the phone shared it. */
  lat: number | null;
  lon: number | null;
  /** In print order. */
  photos: PhotoFile[];
  voice: VoiceNote | null;
}

export interface Entry extends EntryContent {
  id: string;
  /** What was done, for a check-in from before the journal. */
  did: string | null;
  areaId: AreaId | null;
  createdAt: string;
}

export type ThemeChoice = 'system' | 'light' | 'dark';

export interface Settings {
  theme: ThemeChoice;
  /** The one evening reminder. */
  remindersOn: boolean;
  /** 'HH:MM' */
  reminderTime: string;
  /** They answered the offer of a reminder, either way. */
  reminderAsked: boolean;
  /** They answered the offer of a weekly copy, either way. */
  copyAsked: boolean;
  /** They are past the welcome. */
  onboarded: boolean;
  /** The entry being written, as JSON, so closing the app part-way loses nothing. */
  draft: string | null;
  /** Where Needle saves copies by itself, as JSON (see logic/autoCopy); null when it doesn't. */
  autoCopy: string | null;
}
