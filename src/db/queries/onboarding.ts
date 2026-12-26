import type { SQLiteDatabase } from 'expo-sqlite';
import { replaceEffort, type EffortInput } from './efforts';
import { setSetting } from './settings';

export interface OnboardingResult {
  remindersOn: boolean;
  efforts: EffortInput[];
}

/**
 * Writes everything onboarding collected in one transaction: the settings,
 * the efforts, and finally the onboarded flag. All or nothing.
 */
export async function completeOnboarding(db: SQLiteDatabase, result: OnboardingResult): Promise<void> {
  await db.withTransactionAsync(async () => {
    await setSetting(db, 'remindersOn', result.remindersOn);
    for (const effort of result.efforts) {
      await replaceEffort(db, effort);
    }
    await setSetting(db, 'onboardingDraft', null);
    await setSetting(db, 'onboarded', true);
  });
}
