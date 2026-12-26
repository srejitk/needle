<p align="center">
  <img src="docs/images/logo.png" width="112" alt="Needle's mark: a square, a circle, a leaf and a diamond, each drawn as woven thread">
</p>

<h1 align="center">Needle</h1>

<p align="center">One small move a day in each part of your life, kept on one long thread.</p>

<p align="center">
  <img src="docs/images/now.png" width="240" alt="The Now screen, showing one thing to do: 10 push-ups, or a 20-minute walk if you have the time">
  &nbsp;
  <img src="docs/images/thread.png" width="240" alt="The Thread, a vertical line of days with short notes and photos hanging off it">
  &nbsp;
  <img src="docs/images/year.png" width="240" alt="The year 2026 as a sideways strip of photos along a thread">
</p>

<p align="center"><sub>Every entry and picture shown here is made up.</sub></p>

Needle is a quiet journal for Android. You pick one effort for each of four areas: health, work, love and money. Each effort comes in three sizes, for a good day, an ordinary day and your lowest day, so there is always one you can manage.

It keeps no streaks or scores, and a day you skip is just a gap in the thread.

## What it does

- **Now:** one sentence with the next thing to do. Tap it when it's done.
- **Check-in:** choose the size you managed, then add a line or up to three photos if you like.
- **Thread:** everything you've kept, newest first.
- **Any day:** open a past day to add what you forgot, write a few words, or keep up to six photos of the day itself.
- **Your year:** the whole year as one strip you pull sideways, ending in a picture you can share. That picture has none of your words or photos in it.
- **Gentle nudges:** one silent notification around each effort's time, and none once it's done. You can turn them off.
- **A widget:** the next small thing, on your home screen. Tap it to check in.
- **Your own copy:** save everything as one zip file, and bring it back on any Android phone. Needle can also save one every week in a folder you choose.
- **Light and dark:** follow the phone, or choose one.

## Privacy

Needle has no account, no server, no ads and no analytics. Your entries and photos are stored on your phone. [The privacy page](PRIVACY.md) explains what your phone's own backup can include and which permissions Needle has.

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

This installs **Needle Dev**, a separate app with its own data, so it can sit beside a released Needle.

```sh
npm test           # unit tests
npm run typecheck  # TypeScript
```

Needle is built with Expo, React Native and SQLite. The [design notes](docs/implementation-research.md) explain why it works the way it does, and [Releasing Needle](docs/releasing.md) covers how a version goes out.

## Questions and problems

Please [open an issue](https://github.com/srejitk/needle/issues). Issues are public, so leave out anything private from your journal.

## Licence

Needle is free software under the [GNU General Public License, version 3](LICENSE). You can use, change and share it. If you share a changed version, you have to share its source under the same licence.
