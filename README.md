<p align="center">
  <img src="docs/images/logo.png" width="112" alt="Needle's mark: a square, a circle, a leaf and a diamond, each drawn as woven thread">
</p>

<h1 align="center">Needle</h1>

<p align="center">Android journaling app. Entries are stored on your phone.</p>

<p align="center">
  <img src="docs/images/now.png" width="240" alt="The Now screen, showing one thing to do: 10 push-ups, or a 20-minute walk if you have the time">
  &nbsp;
  <img src="docs/images/thread.png" width="240" alt="The Thread, a vertical line of days with short notes and photos hanging off it">
  &nbsp;
  <img src="docs/images/year.png" width="240" alt="The year 2026 as a sideways strip of photos along a thread">
</p>

<p align="center"><sub>Every entry and picture shown here is made up.</sub></p>

Set a daily task for each of four areas: health, work, love and money. Each task has three versions, for a good day, an ordinary day and your lowest day. When you check in, you pick the one you did, and the entry goes on a timeline.

## Features

- **Now screen:** shows the next task for today.
- **Check-ins:** pick a version, then add a note of up to 140 characters and up to three photos.
- **Timeline:** all entries, newest first.
- **Past days:** add or edit entries for earlier days, with up to six photos per day.
- **Year view:** a year of entries on one horizontal timeline, with an image you can share. The image has no notes or photos in it.
- **Reminders:** one silent notification per task, skipped if the task is done. You can turn them off.
- **Home screen widget:** shows the next task. Tap it to check in.
- **Backup:** export everything to a zip file and import it on another Android phone. Needle can also save a backup to a folder every week.
- **Themes:** light, dark or same as the phone.

## Privacy

No account, ads or analytics. Entries and photos are stored on your phone. The [privacy page](PRIVACY.md) covers Android's own backup, exported files and permissions.

## Install

**There is no release yet.** The first one will appear on the [Releases page](https://github.com/srejitk/needle/releases) as an APK for 64-bit phones with Android 7 or later.

To get updates after that, add `https://github.com/srejitk/needle` to [Obtainium](https://github.com/ImranR98/Obtainium), which watches the Releases page for you.

## Build it yourself

You need Node 22, JDK 17, the Android SDK, and a phone or emulator.

```sh
git clone https://github.com/srejitk/needle.git
cd needle
npm ci
npm run android
```

This installs **Needle Dev**, a separate app with its own data. It can be installed alongside a released Needle.

```sh
npm test           # unit tests
npm run typecheck  # TypeScript
```

Needle is built with Expo, React Native and SQLite. See the [design notes](docs/implementation-research.md) and the [release steps](docs/releasing.md).

## Questions and problems

Please [open an issue](https://github.com/srejitk/needle/issues). Issues are public, so leave out anything private from your journal.

## Licence

Needle is free software under the [GNU General Public License, version 3](LICENSE). You can use, change and share it. If you share a changed version, you have to share its source under the same licence.
