import * as Haptics from 'expo-haptics';

/** The smallest buzz the phone has, for something that moved under a finger. */
export function tick(): void {
  Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Segment_Tick).catch(() => {});
}

/** For something that is now kept. */
export function tied(): void {
  Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm).catch(() => {});
}
