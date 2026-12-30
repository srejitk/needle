# Phone check

Go through this on a real phone before each release. The tests can't see a screen, hear a recording or open a folder picker.

Build from the branch you're about to merge with `npm ci`, `npx expo prebuild --platform android`, then `npm run android`. The middle one matters when a version adds something outside the app itself such as a permission. That installs **Needle Dev**, beside your real Needle and with its own data, so nothing here can touch your entries.

If something fails, fix it before merging, or write it down in the release notes if people can live with it.

## Every release

About ten minutes.

**First run and a day**

- [ ] Clear Needle Dev's data, open it and choose a first photo. It lands on the thread.
- [ ] Say yes to the evening reminder. The phone asks about notifications.
- [ ] Add a photo with a few words. Both are on Today and in **Look back**.
- [ ] Take it off, then tap **Put it back**. It returns.
- [ ] Keep a slow day, then change it to a hard one. The thread pulls tight.
- [ ] Open yesterday from the calendar and keep something there.
- [ ] Open the year and pull it from end to end. It stays smooth.
- [ ] Close and open Needle Dev. Nothing moves until you touch it.

**Voice**

- [ ] Record a voice note. The phone asks about the microphone the first time, and the wave follows your voice.
- [ ] Play it. Pause, play again, and let it end.
- [ ] Leave Needle Dev while recording, then come back. What you said so far is there.
- [ ] Say no to the microphone. You can still write, and the screen says what to do.

**Photos**

- [ ] Pick a photo from last week. Needle offers to put it on that day.
- [ ] On Android 13 or later, pick one taken with location on, and allow it. Name the place, then pick another from the same spot. The name is filled in.
- [ ] Pick three at once. All three are in the entry.

**Your thread is safe**

- [ ] In Settings, tap **Save a copy** and put it in Downloads.
- [ ] Clear Needle Dev's data, then **Bring a copy back**. The words, photos and voice notes are all there.

**How it looks**

- [ ] Look at Today, an entry, **Look back** and Settings in light and in dark.
- [ ] Set the phone's text to its largest. Nothing is cut off, and every button can still be reached.
- [ ] Turn on TalkBack. You can add an entry and find it again by ear.

**Reminder**

- [ ] Set it to a few minutes from now on a day with nothing kept, and lock the phone. One silent notification arrives, and a tap opens Needle.
- [ ] Do it again, but keep something first. Nothing arrives.

## When weekly copies or the backup changed

- [ ] Tap **Save one every week** and pick a folder. A `needle-auto` zip appears there, and Settings says the last one was today.
- [ ] Back out of the folder picker. Nothing changes, and no error shows.
- [ ] Restart the phone and open Needle Dev. Set the phone's date eight days ahead, open it again and wait ten seconds. A second copy appears. Put the date back.
- [ ] Do that until there are four. The oldest goes, and other files in the folder stay.
- [ ] Bring one of these copies back.
- [ ] Delete or rename the folder, then make a copy fall due. Settings says it didn't save. Choosing a folder again puts it right.
- [ ] Try a folder that syncs, such as one from a cloud app, if the picker offers it.
- [ ] Try it with a few hundred photos. Needle stays usable while it saves.

## When the database changed

- [ ] Install the last release or an older build as Needle Dev, and add a few entries with photos.
- [ ] Install this branch over it. Every entry is there, with its day, words and photos.
- [ ] Bring back a copy made by the older build. Those are there too.

## After the release

- [ ] Update through Obtainium. Your entries are still there.
- [ ] Open one old day with a photo.
