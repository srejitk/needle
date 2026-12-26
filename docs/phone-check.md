# Phone check

Go through this on a real phone before each release. The tests can't see a screen, a home screen or a folder picker.

Build from the branch you're about to merge with `npm ci`, `npx expo prebuild --platform android`, then `npm run android`. The middle one matters when a version adds something outside the app itself, like the widget. That installs **Needle Dev**, beside your real Needle and with its own data, so nothing here can touch your entries.

If something fails, fix it before merging, or write it down in the release notes if people can live with it.

## Every release

About ten minutes.

**First run and a day**

- [ ] Clear Needle Dev's data, open it and go through the first run. The first effort appears on Now.
- [ ] Check in with a line and a photo. Both are on the thread.
- [ ] Remove that check-in, then tap **Put it back**. It returns.
- [ ] Open yesterday from **Look back** and keep something there.
- [ ] Open the year and pull it from end to end. It stays smooth.

**Your thread is safe**

- [ ] In Settings, tap **Save a copy** and put it in Downloads.
- [ ] Clear Needle Dev's data, then **Bring a copy back**. The words and photos are all there.

**How it looks**

- [ ] Look at Now, a check-in, the thread and Settings in light and in dark.
- [ ] Set the phone's text to its largest. Nothing is cut off, and every button can still be reached.
- [ ] Turn on TalkBack. You can find and make a check-in by ear.

**Nudges**

- [ ] Set an effort's time to a few minutes from now and lock the phone. One silent nudge arrives, and a tap opens its check-in.

## When weekly copies or the backup changed

- [ ] Tap **Save one every week** and pick a folder. A `needle-auto` zip appears there, and Settings says the last one was today.
- [ ] Back out of the folder picker. Nothing changes, and no error shows.
- [ ] Restart the phone and open Needle Dev. Set the phone's date eight days ahead, open it again and wait ten seconds. A second copy appears. Put the date back.
- [ ] Do that until there are four. The oldest goes, and other files in the folder stay.
- [ ] Bring one of these copies back.
- [ ] Delete or rename the folder, then make a copy fall due. Settings says it didn't save. Choosing a folder again puts it right.
- [ ] Try a folder that syncs, such as one from a cloud app, if the picker offers it.
- [ ] Try it with a few hundred photos. Needle stays usable while it saves.

## When the widget changed

- [ ] Add it from the phone's widget list. The preview looks like the real thing.
- [ ] It shows the same effort as Now.
- [ ] Make it as small as it goes, then as large. The words fit each time.
- [ ] Close Needle Dev fully and tap the widget. The check-in opens, and going back shows Now.
- [ ] Check in. The widget moves on to the next effort.
- [ ] Switch the phone to dark, then choose light in Needle's Settings. The widget follows both.
- [ ] Set the phone's text to its largest. The widget is still readable.
- [ ] With TalkBack on, it says the area, the effort and what a tap does.
- [ ] Leave it overnight. In the morning it shows the new day before you open Needle.

## After the release

- [ ] Update through Obtainium. Your entries are still there.
- [ ] Open one old day with a photo.
