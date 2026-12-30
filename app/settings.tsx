import Constants from 'expo-constants';
import { useCallback, useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { AppState, Linking, ScrollView, View } from 'react-native';
import { chooseCopyFolder, makeAutoCopy, stopAutoCopy } from '../src/backup/autoCopy';
import { exportBackup, openBackup, type ReadyBackup } from '../src/backup/backup';
import { AppText } from '../src/components/AppText';
import { ChoiceRow } from '../src/components/ChoiceRow';
import { Screen } from '../src/components/Screen';
import { TextAction } from '../src/components/TextAction';
import { TimeControl } from '../src/components/TimeControl';
import { TopBar } from '../src/components/TopBar';
import { TroubleLine } from '../src/components/TroubleLine';
import { getDB } from '../src/db/client';
import { useLeave } from '../src/hooks/useLeave';
import type { Settings, ThemeChoice } from '../src/db/types';
import { getReminderPermission, requestReminderPermission, type ReminderPermission } from '../src/reminders/reminders';
import { loadAll } from '../src/store/loadAll';
import { useSettingsStore } from '../src/store/useSettingsStore';
import { autoCopyText, parseAutoCopy } from '../src/logic/autoCopy';
import { todayString } from '../src/logic/dates';
import { screenPadding, spacing } from '../src/theme/tokens';

const THEMES: { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: 'Same as the phone' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

function Section({ title, children }: { title: string; children: ReactNode }): ReactElement {
  return (
    <View style={{ paddingTop: 48, gap: spacing.xl }}>
      <AppText variant="label" accessibilityRole="header">
        {title}
      </AppText>
      {children}
    </View>
  );
}

type Save = <K extends keyof Settings>(key: K, value: Settings[K]) => Promise<void>;

function EveningReminder({ save }: { save: Save }): ReactElement {
  const remindersOn = useSettingsStore(s => s.settings.remindersOn);
  const time = useSettingsStore(s => s.settings.reminderTime);
  const [permission, setPermission] = useState<ReminderPermission>('granted');

  // Read again on return: they may be coming back from the phone's settings.
  useEffect(() => {
    const check = (): void => {
      getReminderPermission()
        .then(setPermission)
        .catch(e => console.warn('Could not read the notification permission', e));
    };
    check();
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') check();
    });
    return () => sub.remove();
  }, []);

  const turnOn = async (): Promise<void> => {
    await save('remindersOn', true);
    await save('reminderAsked', true);
    try {
      setPermission(await requestReminderPermission());
    } catch (e) {
      console.warn('Could not ask about notifications', e);
    }
  };
  const turnOff = async (): Promise<void> => {
    await save('remindersOn', false);
    await save('reminderAsked', true);
  };

  return (
    <Section title="Evening reminder">
      <View accessibilityRole="radiogroup" style={{ gap: 21 }}>
        <ChoiceRow selected={remindersOn} onPress={turnOn}>
          Remind me
        </ChoiceRow>
        <ChoiceRow selected={!remindersOn} onPress={turnOff}>
          No, I'll open it myself
        </ChoiceRow>
      </View>
      {remindersOn ? (
        <>
          <TimeControl size="lead" value={time} name="Reminder time" caption="Around" onChange={t => save('reminderTime', t)} />
          <AppText variant="label">Only on days with nothing kept. It never counts what you missed.</AppText>
        </>
      ) : null}
      {remindersOn && permission !== 'granted' ? (
        <View style={{ gap: spacing.lg }}>
          <AppText variant="label" ink="stone">
            Your phone is blocking it, so none will arrive.
          </AppText>
          <TextAction label="Open the phone's settings" onPress={() => Linking.openSettings()} />
        </View>
      ) : null}
    </Section>
  );
}

function Look({ save }: { save: Save }): ReactElement {
  const theme = useSettingsStore(s => s.settings.theme);
  return (
    <Section title="Look">
      <View accessibilityRole="radiogroup" style={{ gap: 21 }}>
        {THEMES.map(({ value, label }) => (
          <ChoiceRow key={value} selected={theme === value} onPress={() => save('theme', value)}>
            {label}
          </ChoiceRow>
        ))}
      </View>
    </Section>
  );
}

function things(count: number): string {
  return count === 1 ? 'one thing you kept' : `${count} things you kept`;
}

/** The copies Needle makes by itself, once a week. */
function WeeklyCopies(): ReactElement {
  const state = parseAutoCopy(useSettingsStore(s => s.settings.autoCopy));
  const [busy, setBusy] = useState(false);
  const [trouble, setTrouble] = useState<string | null>(null);

  const run = async (work: () => Promise<void>, failure: string): Promise<void> => {
    if (busy) return;
    setBusy(true);
    setTrouble(null);
    try {
      await work();
    } catch (e) {
      console.warn(failure, e);
      setTrouble(failure);
    }
    setBusy(false);
  };
  const choose = () =>
    run(async () => {
      if (await chooseCopyFolder()) await makeAutoCopy(getDB());
    }, "That folder didn't open. Try again.");
  const stop = () => run(stopAutoCopy, "That didn't save. Try again.");

  return (
    <View style={{ gap: spacing.xl }}>
      <AppText variant="label">
        {state
          ? autoCopyText(state, todayString())
          : 'Needle can also save a copy by itself once a week, in a folder you choose. One that syncs to your computer or a cloud keeps your thread safe even if the phone is lost.'}
      </AppText>
      {state?.trouble && !busy ? (
        <AppText variant="label" ink="stone">
          The last copy didn't save. Check that the folder is still there and the phone has room, or choose a folder again.
        </AppText>
      ) : null}
      <TextAction
        label={busy ? 'Saving a copy…' : state ? 'Choose another folder' : 'Save one every week'}
        accessibilityHint={state ? undefined : 'Asks which folder to use'}
        onPress={choose}
        disabled={busy}
      />
      {state ? <TextAction label="Stop the weekly copies" onPress={stop} disabled={busy} tone="quiet" /> : null}
      <TroubleLine>{trouble}</TroubleLine>
    </View>
  );
}

/** Saving a copy of everything, and bringing one back. */
function YourThread(): ReactElement {
  const [busy, setBusy] = useState<'saving' | 'opening' | 'restoring' | null>(null);
  const [trouble, setTrouble] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [ready, setReady] = useState<ReadyBackup | null>(null);

  // Leaving with a copy opened but not brought back throws the opened files away.
  const pending = useRef<ReadyBackup | null>(null);
  useEffect(() => {
    pending.current = ready;
  }, [ready]);
  useEffect(() => () => pending.current?.discard(), []);

  const run = async (kind: 'saving' | 'opening' | 'restoring', work: () => Promise<void>, failure: string) => {
    if (busy) return;
    setBusy(kind);
    setTrouble(null);
    setDone(null);
    try {
      await work();
    } catch (e) {
      console.warn(failure, e);
      setTrouble(failure);
    }
    setBusy(null);
  };

  const save = () => run('saving', () => exportBackup(getDB()), "The copy didn't save. Check there is room on the phone, then try again.");
  const open = () =>
    run('opening', async () => setReady(await openBackup()), "That file isn't a Needle copy, or it is damaged. Nothing was changed.");
  const restore = () =>
    run(
      'restoring',
      async () => {
        if (!ready) return;
        // From here the files belong to the restore, even if they leave the screen.
        pending.current = null;
        await ready.restore(getDB());
        const count = ready.entries;
        setReady(null);
        await loadAll();
        setDone(`Your thread is back, with ${things(count)}.`);
      },
      "The copy couldn't be brought back. Your thread is as it was.",
    );
  const cancel = (): void => {
    ready?.discard();
    setReady(null);
  };

  return (
    <Section title="Your thread">
      {ready ? (
        <View style={{ gap: spacing.xl }}>
          <AppText variant="body">
            {`This copy holds ${things(ready.entries)}. Bringing it back replaces everything in Needle now.`}
          </AppText>
          <TextAction
            label={busy === 'restoring' ? 'Bringing it back…' : 'Replace everything'}
            onPress={restore}
            disabled={busy !== null}
          />
          <TextAction label="Never mind" onPress={cancel} disabled={busy !== null} tone="quiet" />
        </View>
      ) : (
        <View style={{ gap: spacing.xl }}>
          <AppText variant="label">
            Needle has no account and no server. Your photos, voice and words are on this phone,
            and in any copy you save. The phone's own backup keeps the words, but not the photos and voice.
          </AppText>
          <TextAction
            label={busy === 'saving' ? 'Saving a copy…' : 'Save a copy'}
            accessibilityHint="One file with everything in it, photos and voice too"
            onPress={save}
            disabled={busy !== null}
          />
          <TextAction
            label={busy === 'opening' ? 'Opening the copy…' : 'Bring a copy back'}
            onPress={open}
            disabled={busy !== null}
          />
        </View>
      )}
      <TroubleLine>{trouble ?? done}</TroubleLine>
      {ready ? null : <WeeklyCopies />}
    </Section>
  );
}

export default function SettingsScreen(): ReactElement {
  const close = useLeave();
  const set = useSettingsStore(s => s.set);
  const [trouble, setTrouble] = useState<string | null>(null);

  const save = useCallback<Save>(
    async (key, value) => {
      setTrouble(null);
      try {
        await set(key, value);
      } catch (e) {
        console.warn('Could not save the setting', e);
        setTrouble("That didn't save. Try again.");
      }
    },
    [set],
  );

  return (
    <Screen>
      <TopBar label="Close" onPress={close} />
      {trouble ? (
        <View style={{ paddingHorizontal: screenPadding, paddingBottom: spacing.md }}>
          <TroubleLine>{trouble}</TroubleLine>
        </View>
      ) : null}
      <ScrollView
        contentContainerStyle={{ paddingTop: 16, paddingHorizontal: screenPadding, paddingBottom: 64 }}
        showsVerticalScrollIndicator={false}
      >
        <AppText variant="display">Settings</AppText>
        <EveningReminder save={save} />
        <YourThread />
        <Look save={save} />
        <AppText variant="caption" style={{ paddingTop: 56 }}>
          {`Needle ${Constants.expoConfig?.version ?? ''}`}
        </AppText>
      </ScrollView>
    </Screen>
  );
}
