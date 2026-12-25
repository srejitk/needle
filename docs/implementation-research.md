# Needle — Implementation research

Date: 20 October 2026 · Platform: Android only · Design: **D "Just this" (Now) + E "Thread" (life log)**
Paper file: "Needle — Concepts (Android)" — pages R2 · D Just this, R2 · E Thread (screens 1–7 each).

## 1. What we're building (v1 scope)

| Screen | Source design | What it does |
|---|---|---|
| Now | D1 | One sentence: the next effort to move. Four area glyphs on a hairline. Swipe up → Thread. |
| Check-in | D2 / D5 | Pick Full / Small / Smallest, optional photo, optional one-line note, "Keep it". Quiet acknowledgement. |
| Thread | E3 / E6 | The life log: one continuous thread, newest at top, a knot per moved effort, prints hang off knots. |
| A memory | E7 | Tap a print → the single moment, photo large. |
| Efforts | *not designed yet* | Set the one effort per area: three sizes + default time. |
| Settings | *not designed yet* | Work hours, reminders on/off, export/import. |

Out of v1: one-off tasks, evening reflection, widget, cloud sync, desktop.

## 2. Stack decision

Start a **fresh Expo app on SDK 58** (React Native 0.88, New Architecture only). Do not fork QuarterMark — it's on SDK 54 / RN 0.81 and would need four SDK upgrades. Reuse its *patterns* (query files with `rowToX` mappers, Zustand stores, Jest mocks), not its code.

| Need | Choice | Why |
|---|---|---|
| App framework | Expo SDK 58 + dev client (`expo run:android`), expo-router | Same workflow as QuarterMark. Note: `expo prebuild` now wipes `android/` by default — keep native changes in config plugins. |
| Database | **expo-sqlite** | First-party, ships with the SDK, change listeners for live updates. op-sqlite (18.x) is still maintained and faster, but we don't need its extras; one less third-party native module. |
| State | Zustand 5 | Same as QuarterMark. |
| Photos – pick | expo-image-picker | Library uses the Android system photo picker — **no media permission needed**. Camera capture needs `CAMERA`; v1 can ship library-only and add camera later. |
| Photos – shrink | expo-image-manipulator (`manipulate().resize().renderAsync().saveAsync({ format: JPEG, compress: 0.8 })`) | Store a ~1600px print + ~400px thumb. Keeps storage small. |
| Photos – store | expo-file-system `File` / `Directory` / `Paths.document` | App-private, persistent. `copy()` is async since SDK 56. |
| Photos – show | expo-image (`cachePolicy`, blurhash placeholder, cross-dissolve) | Soft fade-in, no shimmering skeletons. |
| Reminders | expo-notifications, **daily inexact triggers** | Exact alarms need user-granted `SCHEDULE_EXACT_ALARM`, and `USE_EXACT_ALARM` would likely be rejected by Play for a habit app. "Around 7:00" fits the calm tone anyway. Reboot rescheduling is handled by the library. Notifee is archived (April 2026) — don't use it. |
| Fonts | `@expo-google-fonts/fraunces` (Light 300 + Light Italic) and `@expo-google-fonts/inter-tight` (400) as **static instances** | Variable-font weights are unreliable on Android < API 29. Verify exact export names after install. |
| Thread animation | Reanimated 4.6 + react-native-svg (`useAnimatedProps` → `strokeDashoffset`) | Documented pattern; one path doesn't need Skia. Test on a low-end phone. |
| Shared-element feel | Hand-built: keep the Love glyph/sentence in place within one screen and animate layout, rather than Reanimated's shared element transitions | Those are still behind an experimental flag. |
| Haptics | expo-haptics `performAndroidHapticsAsync(AndroidHaptics.Confirm)` (fallback `Clock_Tick`) | Uses system haptics, no VIBRATE permission, feels softer than `impactAsync` on Android. |
| Backup | Auto Backup for the DB only (exclude the photos folder) **plus** manual Export/Import zip | Auto Backup caps at 25 MB — photos will blow past it. Zip via react-native-zip-archive (verify its Expo plugin in a dev build), share via expo-sharing, restore via expo-document-picker. |

## 3. Data model (SQLite)

```sql
areas      (id TEXT PK, name, color, glyph, sort)              -- seeded: work, love, health, money
efforts    (id PK, area_id FK, full_text, small_text, smallest_text,
            default_time TEXT 'HH:MM', created_at, archived_at NULL)
           -- partial unique index: one active effort per area (WHERE archived_at IS NULL)
checkins   (id PK, effort_id FK, log_date TEXT 'YYYY-MM-DD',
            size CHECK IN ('full','small','smallest'), note TEXT NULL, created_at,
            UNIQUE(effort_id, log_date))
photos     (id PK, checkin_id FK ON DELETE CASCADE, file_name, thumb_name,
            width, height, sort, created_at)
settings   (key PK, value)   -- work_start, work_end, reminders_on, onboarded
```

- **No "missed" rows.** A day without a check-in simply has no knot, which matches the design.
- Store file *names*, not absolute paths, so restoring a backup on a new phone still works.
- Archiving an effort (instead of deleting it) keeps old thread entries readable.

## 4. App logic worth pinning down

- **Which sentence does Now show?** The next effort, by default time, that hasn't moved today. If its time has passed, it stays the "now" one until moved. If all four moved: a quiet "All four moved today." state.
- **Floor framing.** The Now sentence leads with Smallest ("Send Anu a thoughtful text — or call, if you have ten minutes"). After a blank day, the next morning stays exactly as calm. No catch-up, no guilt copy.
- **Suggested size** in check-in: default Small. Later this could learn from your recent sizes.
- **Work hours** only shape reminders (no Love nudge mid-meeting unless its time is set there) and the faint band on the thread.
- **Reminders:** one per effort at its default time, cancelled for the day once that effort moves. One channel ("Gentle nudges"), no sound by default.

## 5. Build order

1. **Scaffold:** Expo 58 app, expo-router, fonts, palette tokens, area glyph components, Jest setup.
2. **Data:** schema + migrations, queries, stores, seed areas; unit tests.
3. **Efforts setup:** a minimal first-run flow to enter four efforts (needs a quick design pass).
4. **Now + Check-in:** sentence logic, size choice, note, acknowledgement, haptic.
5. **Thread + A memory:** list with thread SVG (FlashList), knots, day chapters.
6. **Photos:** pick → resize → store → print on thread → memory view.
7. **Reminders + motion polish:** notifications, thread draw-in, fades.
8. **Backup:** Auto Backup rules for the DB + Export/Import zip.
9. (Later) widget, camera capture, one-off tasks, evening reflection.

## 6. Still to design before or while building

- ~~First-run~~ — designed: Paper page "R3 · First run" (S1–S9).
- ~~Empty states~~ — designed: Paper page "R3 · Empty states" (Z1–Z7: first morning, all four moved, late with nothing moved, empty thread, a quiet day, morning after, state rules).
- Editing or replacing an effort; settings screen.
- Notification copy and look.

## 7. Risks / verify early

- react-native-zip-archive with SDK 58 / New Architecture: prove it in a dev build in week 1, or fall back to exporting a folder through the Storage Access Framework.
- Thread performance with many days: virtualise with FlashList and draw the thread per row segment, not one giant path.
- Inexact reminders can drift by several minutes on some phones (fine for "around 7:00"). Revisit only if it annoys you.
- Fraunces Light on cheap Android screens: check readability at 13–14px. The design keeps body text at 18px+.

## 8. Notes from step 6 (photos)

- TODO (step 8): exclude `files/photos/` from Android Auto Backup (`dataExtractionRules` / `fullBackupContent`); the folder holds prints (`<id>.jpg`) and thumbs (`<id>_t.jpg`). The DB stores file names only.
- The image-picker plugin is set with `photosPermission/cameraPermission/microphonePermission: false`: no CAMERA or RECORD_AUDIO; the system photo picker needs no media permission.

## 9. Decisions from the UI/UX review (December 2026)

- **A day ends at 03:00**, not midnight (`DAY_START_HOUR`). Everything that asks for "today" goes through `todayString()`.
- **Reminders are booked as single dates, 14 days ahead**, not as a daily trigger: a daily one can't skip the day an effort already moved. `useReminders` re-plans on every change and whenever the app opens. After two weeks away they go quiet on purpose.
- **Backup is our own stored (uncompressed) zip** (`src/backup`), read and written one file at a time. This replaces the react-native-zip-archive and expo-document-picker plan: no extra native module to risk. A copy that was re-zipped with compression is refused with a message.
- **First run sets one area.** The others are added from Now or Settings, so "fewer than four efforts" is a normal state everywhere.
- **Work hours live in Settings** and only colour the line under an effort's time. They may be unset or cross midnight.
- **Colours come from `useColors()`**, never from `areas.color` in the database, so both themes keep their contrast.
- **Every past day can be opened** (`app/day/[date].tsx`), from its heading in the Thread, or by date from Look back. Check-ins can be added and changed on any of them. "Forgot one?" is still only offered for the past week, so the thread never asks about older gaps.
- **A day can hold the person's own words** (`day_notes`, one row per day, tied to no effort). They tie no knot and don't count as something moved. Backups are format 2 because of them; format 1 copies still restore.
- Still open: the Auto Backup exclusion for photos (section 8).

## 10. The year as a carousel (December 2026)

Reference: [amie.so/calendar](https://amie.so/calendar), a row of dated columns with coloured cards, piles of photos and loose handwritten lines.

- `/year/[year]` runs January to December, left to right, on one sideways thread. It reads only what is already in the database.
- **Three scales**: months, moments (the default) and every day. Moments are picked in `src/logic/yearReview.ts`: up to four days a month, a day's own words first, then photos, then notes, then good days, leaning away from repeats and neighbouring days. Every month with a check-in keeps at least one. A year of 12 days or fewer shows them all.
- **Ways in**: Look back lists every year, always. The thread offers the ending year at its top in December and January, once the year has three days on it.
- Counts are only what was kept. No missed days, streaks or comparisons.
