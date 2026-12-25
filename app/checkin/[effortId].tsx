import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useIsFocused, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { AccessibilityInfo, Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../../src/components/AppText';
import { AreaGlyph } from '../../src/components/AreaGlyph';
import { ChoiceRow } from '../../src/components/ChoiceRow';
import { AreaLabel } from '../../src/components/AreaLabel';
import { GraceLine } from '../../src/components/GraceLine';
import { LineInput } from '../../src/components/LineInput';
import { Print } from '../../src/components/Print';
import { Screen } from '../../src/components/Screen';
import { SoftButton } from '../../src/components/SoftButton';
import { TextAction } from '../../src/components/TextAction';
import { TopBar } from '../../src/components/TopBar';
import { TroubleLine } from '../../src/components/TroubleLine';
import { getDB } from '../../src/db/client';
import { getCheckinForEffortOn } from '../../src/db/queries/checkins';
import { getEffortById } from '../../src/db/queries/efforts';
import { getPhotosForCheckins } from '../../src/db/queries/photos';
import type { Checkin, Effort, Photo, Size } from '../../src/db/types';
import { useClock } from '../../src/hooks/useClock';
import { nowState, sentenceFor, sortEffortsByArea } from '../../src/logic/now';
import { canCheckInOn, dayLabel, pastDayCopy } from '../../src/logic/pastDays';
import { MAX_PHOTOS, tiltFor } from '../../src/logic/photos';
import { SIZE_ORDER, sizeLabel, sizeText } from '../../src/logic/sizes';
import { useKeyboardHeight } from '../../src/hooks/useKeyboardHeight';
import { photoUri } from '../../src/photos/photoUri';
import { pickPhotos } from '../../src/photos/pickPhotos';
import { useAreaStore } from '../../src/store/useAreaStore';
import { useCheckinStore, type PhotoChoice } from '../../src/store/useCheckinStore';
import { checkinDraftKey, useDraftStore } from '../../src/store/useDraftStore';
import { useEffortStore } from '../../src/store/useEffortStore';
import { useSettingsStore } from '../../src/store/useSettingsStore';
import { screenPadding } from '../../src/theme/tokens';
import { useColors } from '../../src/theme/useTheme';

const ACK_FADE_MS = 400;
const ACK_HOLD_MS = 1800;
/** With their own words or photo on it, there is more to take in. */
const ACK_HOLD_LONG_MS = 3500;
/** Long enough for a screen reader to finish the sentence. */
const ACK_HOLD_SPOKEN_MS = 7000;
const REMOVE_GRACE_MS = 5000;
const NOTE_MAX = 140;
const THUMB_HEIGHT = 96;
const THUMB_GAP = 12;
const PHOTO_FADE_MS = 300;
const ACK_PRINT = { width: 96, height: 70, border: 5 } as const;

function parseSize(value: string | string[] | undefined): Size | null {
  const v = Array.isArray(value) ? value[0] : value;
  return v === 'full' || v === 'small' || v === 'smallest' ? v : null;
}

/** The size the sentence names: today's always leads with the lowest day, a past day's list with the ordinary one. */
function defaultSize(isPast: boolean): Size {
  return isPast ? 'small' : 'smallest';
}

function uriOf(choice: PhotoChoice): string {
  return 'fileName' in choice ? photoUri(choice.thumbName) : choice.uri;
}

interface PhotoSlotProps {
  photos: PhotoChoice[];
  busy: boolean;
  onAdd: () => void;
  onRemove: (index: number) => void;
}

/** The check-in's photos, each with its own Remove, and a quiet way to add more while there is room. */
function PhotoSlot({ photos, busy, onAdd, onRemove }: PhotoSlotProps): ReactElement {
  const colors = useColors();
  return (
    <View style={{ paddingTop: 30, gap: 22 }}>
      {photos.length > 0 ? (
        <Animated.View entering={FadeIn.duration(PHOTO_FADE_MS)} style={{ flexDirection: 'row', gap: THUMB_GAP }}>
          {Array.from({ length: MAX_PHOTOS }, (_, i) => {
            const photo = photos[i];
            if (!photo) return <View key={`room-${i}`} style={{ flex: 1 }} />;
            const uri = uriOf(photo);
            return (
              <View key={uri} style={{ flex: 1, gap: 10 }}>
                <Image
                  source={{ uri }}
                  style={{ height: THUMB_HEIGHT, borderRadius: 6, backgroundColor: colors.hairline }}
                  contentFit="cover"
                  transition={PHOTO_FADE_MS}
                  accessibilityLabel={`Photo ${i + 1} of ${photos.length}`}
                />
                <TextAction
                  label="Remove"
                  accessibilityLabel={`Remove photo ${i + 1}`}
                  onPress={() => onRemove(i)}
                  disabled={busy}
                  tone="quiet"
                />
              </View>
            );
          })}
        </Animated.View>
      ) : null}
      {photos.length < MAX_PHOTOS ? (
        <TextAction
          label={photos.length === 0 ? 'Add photos, up to three' : 'Add another photo'}
          onPress={onAdd}
          disabled={busy}
          tone="quiet"
        />
      ) : null}
    </View>
  );
}

/** What a past day's check-in screen starts from, read from the database. */
interface PastDay {
  date: string;
  effort: Effort;
  existing: Checkin | null;
  photos: Photo[];
}

/**
 * Edits a check-in on another day (`?date=`). Loads the day's check-in, its photos and its
 * effort from the database first: the effort may have been replaced since, so it can be missing
 * from the active ones. Closes when that day may not be checked in on.
 */
function PastCheckin({ date }: { date: string }): ReactElement {
  const router = useRouter();
  const clock = useClock();
  const { effortId } = useLocalSearchParams<{ effortId: string }>();
  const [past, setPast] = useState<PastDay | null>(null);
  const leaving = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const close = (): void => {
      if (cancelled || leaving.current) return;
      leaving.current = true;
      if (router.canGoBack()) router.back();
      else router.replace('/');
    };
    const db = getDB();
    (async () => {
      const [effort, existing] = await Promise.all([
        getEffortById(db, effortId),
        getCheckinForEffortOn(db, effortId, date),
      ]);
      // A new check-in only goes to an effort that is still in use.
      if (!effort || (!existing && effort.archivedAt) || !canCheckInOn(date, clock.today, existing !== null)) {
        close();
        return;
      }
      const photos = existing ? await getPhotosForCheckins(db, [existing.id]) : [];
      if (!cancelled) setPast({ date, effort, existing, photos });
    })().catch(e => {
      console.warn('Could not open that day', e);
      close();
    });
    return () => {
      cancelled = true;
    };
  }, [effortId, date, clock.today, router]);

  if (!past) return <Screen>{null}</Screen>;
  return <CheckinForm past={past} />;
}

export default function CheckinScreen(): ReactElement {
  const { date } = useLocalSearchParams<{ date?: string }>();
  const clock = useClock();
  const logDate = Array.isArray(date) ? date[0] : date;
  if (logDate && logDate !== clock.today) return <PastCheckin date={logDate} />;
  return <CheckinForm />;
}

function CheckinForm({ past }: { past?: PastDay }): ReactElement | null {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ effortId: string; size?: string; commit?: string }>();
  const keyboardHeight = useKeyboardHeight();
  const clock = useClock();

  const efforts = useEffortStore(s => s.efforts);
  const areas = useAreaStore(s => s.areas);
  const todayCheckins = useCheckinStore(s => s.todayCheckins);
  const todayPhotos = useCheckinStore(s => s.todayPhotos);
  const yesterdayMoved = useCheckinStore(s => s.yesterdayMoved);
  const hasHistory = useCheckinStore(s => s.hasHistory);
  const checkIn = useCheckinStore(s => s.checkIn);
  const scheduleRemoval = useCheckinStore(s => s.scheduleRemoval);
  const cancelRemoval = useCheckinStore(s => s.cancelRemoval);
  const commitRemoval = useCheckinStore(s => s.commitRemoval);
  const letBeDate = useSettingsStore(s => s.settings.letBeDate);
  const keepDraft = useDraftStore(s => s.setCheckin);
  const colors = useColors();

  const effort = past ? past.effort : efforts.find(e => e.id === params.effortId);
  const area = areas.find(a => a.id === effort?.areaId);
  const existing = past ? (past.existing ?? undefined) : todayCheckins.find(c => c.effortId === params.effortId);
  const copy = past && area ? pastDayCopy(past.date, clock.today, area.name) : null;

  // Fixed for the visit: a check-in left open past the end of the day still belongs to its day.
  const [logDate] = useState(past?.date ?? clock.today);
  const draftKey = checkinDraftKey(params.effortId, logDate);
  const [draft] = useState(() => (params.commit === '1' ? null : (useDraftStore.getState().checkins[draftKey] ?? null)));
  const [base] = useState(() => ({
    size: existing?.size ?? parseSize(params.size) ?? defaultSize(past !== undefined),
    note: existing?.note ?? '',
  }));
  const [size, setSize] = useState<Size>(draft?.size ?? base.size);
  const [note, setNote] = useState(draft?.note ?? base.note);
  // null leaves the photos of an existing check-in as they are; a list (even an empty one) replaces them.
  const [pickedPhotos, setPickedPhotos] = useState<PhotoChoice[] | null>(draft?.photos ?? null);
  const [trouble, setTrouble] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ note: string | null; printFile: string | null; printId: string | null } | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  // "Done it" on Now: record the lowest-day size straight away, never showing the form first.
  const [committing, setCommitting] = useState(() => !past && params.commit === '1' && !existing);
  const commitStarted = useRef(false);
  const [removed, setRemoved] = useState(false);
  // When the grace period began; the draining line and the commit timers share it.
  const [removedAt, setRemovedAt] = useState(0);
  const reduceMotion = useReducedMotion();
  // The sentence shown on Now, frozen so it doesn't change once this check-in lands.
  const [sentence] = useState<string | null>(() => {
    if (!effort) return null;
    if (past) return dayLabel(past.date, clock.today);
    // Already done: the sentence asking for it has nothing left to ask.
    if (existing && area) return `${area.name} moved today.`;
    const state = nowState({
      efforts: sortEffortsByArea(efforts, areas.map(a => a.id)),
      todaysCheckins: todayCheckins,
      nowMinutes: clock.nowMinutes,
      hasAnyCheckinBeforeToday: hasHistory,
      yesterdayMoved,
      letBeDate,
      today: clock.today,
    });
    return sentenceFor(state, effort);
  });
  const ackText = copy ? copy.moved : `${area?.name ?? ''} moved today.`;
  const leaving = useRef(false);
  const existingPhotos = existing ? (past ? past.photos : (todayPhotos[existing.id] ?? [])) : [];
  const shownPhotos: PhotoChoice[] = pickedPhotos ?? existingPhotos;

  // Leaving without keeping it holds on to what was typed; keeping or removing it lets go.
  const settled = saved !== null || removed || committing;
  useEffect(() => {
    const changed = size !== base.size || note !== base.note || pickedPhotos !== null;
    keepDraft(draftKey, changed && !settled ? { size, note, photos: pickedPhotos } : null);
  }, [size, note, pickedPhotos, settled, base, draftKey, keepDraft]);

  const close = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);

  // Changing the effort (from here) replaces it while this screen waits underneath, so only
  // close once it is on top again.
  const focused = useIsFocused();
  useEffect(() => {
    if (!effort && focused) close();
  }, [effort, focused, close]);

  // One push per visit, so a double tap can't stack two edit screens.
  const changeOpening = useRef(false);
  useEffect(() => {
    if (focused) changeOpening.current = false;
  }, [focused]);
  const change = useCallback(() => {
    if (!area || leaving.current || changeOpening.current) return;
    changeOpening.current = true;
    router.push(`/effort/${area.id}` as Href);
  }, [area, router]);

  useEffect(() => {
    if (!saved) return;
    let id = setTimeout(close, saved.note || saved.printFile ? ACK_HOLD_LONG_MS : ACK_HOLD_MS);
    let gone = false;
    AccessibilityInfo.announceForAccessibility(ackText);
    AccessibilityInfo.isScreenReaderEnabled()
      .then(on => {
        if (!on || gone) return;
        clearTimeout(id);
        id = setTimeout(close, ACK_HOLD_SPOKEN_MS);
      })
      .catch(() => {});
    return () => {
      gone = true;
      clearTimeout(id);
    };
  }, [saved, close, ackText]);

  const choosePhotos = useCallback(async () => {
    if (busy) return;
    setTrouble(null);
    try {
      const picked = await pickPhotos(MAX_PHOTOS - shownPhotos.length);
      if (picked && picked.length > 0) setPickedPhotos([...shownPhotos, ...picked]);
    } catch (e) {
      console.warn('Could not open the photo picker', e);
      setTrouble("Your photos didn't open. Try again.");
    }
  }, [busy, shownPhotos]);

  const keep = useCallback(async () => {
    if (!effort || busy) return;
    setBusy(true);
    setTrouble(null);
    try {
      const trimmed = note.trim();
      const result = await checkIn(effort.id, size, trimmed || null, pickedPhotos, logDate);
      Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm).catch(() => {});
      const first = result.photos[0];
      setSaved({ note: trimmed || null, printFile: first?.thumbName ?? null, printId: first?.id ?? null });
    } catch (e) {
      console.warn('Could not save check-in', e);
      setTrouble("That didn't save. Try again.");
      setBusy(false);
    }
  }, [effort, busy, note, size, pickedPhotos, checkIn, logDate]);

  // Done it: one save on mount. The ref keeps a re-run of the effect from saving twice.
  useEffect(() => {
    if (!committing || !effort || commitStarted.current) return;
    commitStarted.current = true;
    checkIn(effort.id, 'smallest', null, null)
      .then(result => {
        Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm).catch(() => {});
        const first = result.photos[0];
        setSaved({ note: null, printFile: first?.thumbName ?? null, printId: first?.id ?? null });
      })
      .catch(e => {
        console.warn('Could not save check-in', e);
        setTrouble("That didn't save. Try again.");
        setSize('smallest');
        setCommitting(false);
      });
  }, [committing, effort, checkIn]);

  const checkinId = existing?.id;
  const remove = useCallback(() => {
    if (!checkinId || busy) return;
    scheduleRemoval(checkinId, REMOVE_GRACE_MS);
    setRemovedAt(Date.now());
    setRemoved(true);
  }, [checkinId, busy, scheduleRemoval]);

  const putBack = useCallback(() => {
    if (checkinId) cancelRemoval(checkinId);
    setRemoved(false);
  }, [checkinId, cancelRemoval]);

  useEffect(() => {
    if (removed) {
      AccessibilityInfo.announceForAccessibility(
        copy ? copy.announce : 'Taken off today. You can put it back for a few seconds.',
      );
    }
  }, [removed, copy]);

  // After the grace period the removal commits (in the store) and the screen closes.
  useEffect(() => {
    if (!removed) return;
    const id = setTimeout(close, REMOVE_GRACE_MS);
    return () => clearTimeout(id);
  }, [removed, close]);

  // Leaving in any way (back, tap-outside, unmount) commits a pending removal. A no-op otherwise.
  useEffect(() => {
    if (!checkinId) return;
    return () => {
      commitRemoval(checkinId);
    };
  }, [checkinId, commitRemoval]);

  if (!effort || !area || sentence === null) return <Screen>{null}</Screen>;

  return (
    <Screen>
      <TopBar label="Close" onPress={close} disabled={busy && !saved}>
        {past ? null : (
          <TextAction
            label="Edit effort"
            onPress={change}
            disabled={busy || committing || saved !== null || removed}
            tone="quiet"
          />
        )}
      </TopBar>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: screenPadding }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ paddingTop: 16, gap: 16 }}>
          <AreaLabel area={area.id} name={area.name} />
          <AppText variant="title">{sentence}</AppText>
        </View>

        {saved || removed || committing ? null : (
          <Animated.View exiting={FadeOut.duration(200)}>
            <View style={{ paddingTop: 40, gap: 26 }}>
              {SIZE_ORDER.map(s => (
                <ChoiceRow
                  key={s}
                  label={sizeLabel(s)}
                  selected={size === s}
                  dotColor={colors[area.id]}
                  onPress={() => setSize(s)}
                >
                  {sizeText(effort, s)}
                </ChoiceRow>
              ))}
            </View>
            <PhotoSlot
              photos={shownPhotos}
              busy={busy}
              onAdd={choosePhotos}
              onRemove={index => setPickedPhotos(shownPhotos.filter((_, i) => i !== index))}
            />
            <View style={{ paddingTop: 30, gap: 10 }}>
              <LineInput
                size="note"
                value={note}
                onChangeText={setNote}
                placeholder="One line, if you like"
                accent={colors[area.id]}
                maxLength={NOTE_MAX}
                returnKeyType="done"
                dismissOnSubmit
              />
              <TroubleLine>{trouble}</TroubleLine>
              <View
                style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}
              >
                {existing ? (
                  <TextAction label={copy ? copy.remove : 'Remove from today'} onPress={remove} disabled={busy} tone="quiet" />
                ) : (
                  <View />
                )}
                <SoftButton label="Keep it" onPress={keep} disabled={busy} />
              </View>
            </View>
          </Animated.View>
        )}

        {removed ? (
          <Animated.View
            entering={FadeIn.duration(ACK_FADE_MS)}
            style={{ marginTop: 'auto', paddingBottom: insets.bottom + 52, gap: 14 }}
          >
            <GraceLine color={colors[area.id]} durationMs={REMOVE_GRACE_MS} startedAt={removedAt} />
            <AppText variant="lead" ink="quiet">
              {copy ? copy.taken : 'Taken off today.'}
            </AppText>
            {reduceMotion ? <AppText variant="caption">Gone in a few seconds.</AppText> : null}
            <TextAction label="Put it back" onPress={putBack} />
          </Animated.View>
        ) : null}

        {saved ? (
          <Animated.View
            entering={FadeIn.duration(ACK_FADE_MS)}
            style={{ marginTop: 'auto', paddingBottom: insets.bottom + 52, gap: 14 }}
          >
            <View style={{ height: 1, backgroundColor: colors.hairline, marginBottom: 14 }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <AreaGlyph area={area.id} size={14} />
              <AppText variant="lead">{ackText}</AppText>
            </View>
            {saved.note ? (
              <AppText variant="smallItalic" style={{ paddingLeft: 24 }}>
                {saved.note}
              </AppText>
            ) : null}
            {saved.printFile && saved.printId ? (
              <View style={{ paddingLeft: 24, paddingTop: 10, alignSelf: 'flex-start' }}>
                <Print
                  fileName={saved.printFile}
                  width={ACK_PRINT.width}
                  height={ACK_PRINT.height}
                  border={ACK_PRINT.border}
                  radius={2}
                  tilt={tiltFor(saved.printId)}
                  accessibilityLabel="Your photo"
                />
              </View>
            ) : null}
          </Animated.View>
        ) : null}
      </ScrollView>
      {saved ? (
        <Pressable
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel="Close"
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
        />
      ) : null}
      <View style={{ height: keyboardHeight > 0 ? keyboardHeight : insets.bottom }} />
    </Screen>
  );
}
