import type { SQLiteDatabase } from 'expo-sqlite';
import { replaceEffort, type EffortInput } from './efforts';
import { setSetting } from './settings';

export interface OnboardingResult {
  workStart: string;
  workEnd: string;
  remindersOn: boolean;
  efforts: EffortInput[];
}

/**
 * Writes everything onboarding collected in one transaction: the settings,
 * one effort per area, and finally the onboarded flag. All or nothing.
 */
export async function completeOnboarding(db: SQLiteDatabase, result: OnboardingResult): Promise<void> {
  await db.withTransactionAsync(async () => {
    await setSetting(db, 'workStart', result.workStart);
    await setSetting(db, 'workEnd', result.workEnd);
    await setSetting(db, 'remindersOn', result.remindersOn);
    for (const effort of result.efforts) {
      await replaceEffort(db, effort);
    }
    await setSetting(db, 'onboarded', true);
  });
}
