import Constants from 'expo-constants';
import { useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { AppState, Linking, ScrollView, View } from 'react-native';
import { chooseCopyFolder, makeAutoCopy, stopAutoCopy } from '../src/backup/autoCopy';
import { exportBackup, openBackup, type ReadyBackup } from '../src/backup/backup';
import { AppText } from '../src/components/AppText';
import { AreaGlyph } from '../src/components/AreaGlyph';
import { ChoiceRow } from '../src/components/ChoiceRow';
import { PressableFade } from '../src/components/PressableFade';
import { Screen } from '../src/components/Screen';
import { TextAction } from '../src/components/TextAction';
import { TimeControl } from '../src/components/TimeControl';
import { TopBar } from '../src/components/TopBar';
import { TroubleLine } from '../src/components/TroubleLine';
import { getDB } from '../src/db/client';
import { DEFAULT_SETTINGS } from '../src/db/queries/settings';
import type { Settings, ThemeChoice } from '../src/db/types';
import { getReminderPermission, requestReminderPermission, type ReminderPermission } from '../src/reminders/reminders';
import { loadAll } from '../src/store/loadAll';
import { useAreaStore } from '../src/store/useAreaStore';
import { useDraftStore } from '../src/store/useDraftStore';
import { useEffortStore } from '../src/store/useEffortStore';
import { useSettingsStore } from '../src/store/useSettingsStore';
import { useThreadStore } from '../src/store/useThreadStore';
import { useTimeFormat } from '../src/time/useTimeFormat';
import { autoCopyText, parseAutoCopy } from '../src/logic/autoCopy';
import { todayString } from '../src/logic/dates';
import { WHOLE_THREAD } from '../src/logic/thread';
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

function Efforts(): ReactElement {
  const router = useRouter();
  const areas = useAreaStore(s => s.areas);
  const efforts = useEffortStore(s => s.efforts);
  const format = useTimeFormat();
  return (
    <Section title="Your efforts">
      {areas.map(area => {
        const effort = efforts.find(e => e.areaId === area.id);
        return (
          <PressableFade
            key={area.id}
            onPress={() => router.push(`/effort/${area.id}` as Href)}
            accessibilityRole="button"
            accessibilityHint={effort ? 'Edits this effort' : 'Sets up this area'}
            style={{ flexDirection: 'row', gap: spacing.md, minHeight: 48 }}
          >
            <View style={{ paddingTop: 1 }}>
              <AreaGlyph area={area.id} size={18} variant={effort ? 'filled' : 'outline'} />
            </View>
            <View style={{ flex: 1, gap: spacing.xs }}>
              <AppText variant="label">{effort ? `${area.name} · ${format(effort.defaultTime)}` : area.name}</AppText>
              <AppText variant="body" ink={effort ? 'stone' : 'quiet'}>
                {effort ? effort.smallestText : 'Add when you\'re ready'}
              </AppText>
            </View>
          </PressableFade>
        );
      })}
    </Section>
  );
}

type Save = <K extends keyof Settings>(key: K, value: Settings[K]) => Promise<void>;

function Nudges({ save }: { save: Save }): ReactElement {
  const remindersOn = useSettingsStore(s => s.settings.remindersOn);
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
    try {
      setPermission(await requestReminderPermission());
    } catch (e) {
      console.warn('Could not ask about notifications', e);
    }
  };

  return (
    <Section title="Gentle nudges">
      <View accessibilityRole="radiogroup" style={{ gap: 21 }}>
        <ChoiceRow selected={remindersOn} onPress={turnOn}>
          Yes, around each time
        </ChoiceRow>
        <ChoiceRow selected={!remindersOn} onPress={() => save('remindersOn', false)}>
          No, I'll open it myself
        </ChoiceRow>
      </View>
      {remindersOn && permission === 'off' ? (
        <View style={{ gap: spacing.lg }}>
          <AppText variant="label" ink="stone">
            Your phone is blocking them, so none will arrive.
          </AppText>
          <TextAction label="Open the phone's settings" onPress={() => Linking.openSettings()} />
        </View>
      ) : null}
    </Section>
  );
}

function WorkHours({ save }: { save: Save }): ReactElement {
  const start = useSettingsStore(s => s.settings.workStart);
  const end = useSettingsStore(s => s.settings.workEnd);
  const setHours = async (from: string | null, to: string | null): Promise<void> => {
    await save('workStart', from);
    await save('workEnd', to);
  };
  return (
    <Section title="Work hours">
      {start && end ? (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.xxxl, rowGap: spacing.lg }}>
            <TimeControl size="lead" value={start} name="Work starts" caption="From" onChange={t => save('workStart', t)} />
            <TimeControl size="lead" value={end} name="Work ends" caption="To" onChange={t => save('workEnd', t)} />
          </View>
          <AppText variant="label">Needle tells you when an effort's time falls inside them.</AppText>
          <TextAction label="I don't have set hours" onPress={() => setHours(null, null)} tone="quiet" />
        </>
      ) : (
        <>
          <AppText variant="body">No set hours.</AppText>
          <TextAction
            label="Add my hours"
            onPress={() => setHours(DEFAULT_SETTINGS.workStart, DEFAULT_SETTINGS.workEnd)}
          />
        </>
      )}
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

function moments(count: number): string {
  return count === 1 ? 'one moment' : `${count} moments`;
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
        const count = ready.moments;
        setReady(null);
        useDraftStore.setState({ checkins: {}, efforts: {} });
        await Promise.all([loadAll(), useThreadStore.getState().setView(WHOLE_THREAD)]);
        setDone(`Your thread is back, with ${moments(count)}.`);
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
            {`This copy holds ${moments(ready.moments)}. Bringing it back replaces everything in Needle now.`}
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
            Needle has no account and no server. Your thread is on this phone, in the phone's own backup if you use one,
            and in any copy you save.
          </AppText>
          <TextAction
            label={busy === 'saving' ? 'Saving a copy…' : 'Save a copy'}
            accessibilityHint="One file with everything in it, photos too"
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
  const router = useRouter();
  const set = useSettingsStore(s => s.set);
  const [trouble, setTrouble] = useState<string | null>(null);
  const leaving = useRef(false);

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

  const close = (): void => {
    if (leaving.current) return;
    leaving.current = true;
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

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
        <Efforts />
        <Nudges save={save} />
        <WorkHours save={save} />
        <Look save={save} />
        <YourThread />
        <AppText variant="caption" style={{ paddingTop: 56 }}>
          {`Needle ${Constants.expoConfig?.version ?? ''}`}
        </AppText>
      </ScrollView>
    </Screen>
  );
}
