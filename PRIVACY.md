# Privacy

Last updated: 30 December 2026

Needle keeps your journal on your phone. It has no account, no server, no ads, no analytics and no crash reporting. The people who make Needle never receive your entries, your photos, your voice or any information about how you use the app.

## What Needle stores

- **Your entries and settings** are in a database in Needle's private storage on your phone: your words, the day, the names you give to places, and which part of life something belongs to.
- **Photos you add** are copied into the same private storage at a smaller size. Your originals stay where they were. Needle sees only the photos you pick.
- **When and where a photo was taken**, if the photo says so. Needle uses the time to put the photo on the right day. On Android 13 and later your phone can ask whether to share the place too, and you can say no. If you share it, Needle keeps the coordinates with that entry, so it can suggest a name you gave the same spot before. It never looks a place up online, and never asks your phone where you are now.
- **Voice notes** are recorded only after you tap to record, and are kept in the same private storage. Needle doesn't turn them into text.

Needle doesn't add its own lock or encryption, so anyone who can unlock your phone can open it.

## When your journal can leave your phone

This happens in four ways, and you control all of them.

1. **Android's backup.** If backup is on in your phone's settings, Android can include Needle's database in the backup kept in your own Google account. That covers your words, places and settings. Needle asks Android to leave your photos and voice notes out of it.
2. **Moving to a new phone.** On Android 12 and later, a direct move from phone to phone can include everything: entries, photos and voice notes.
3. **What you share.** "Save a copy" makes a zip file with everything in it, including photos, voice notes and places, and the year screen can make a picture of your year. Each goes only where you send it. **The zip file isn't encrypted**, so keep it somewhere you trust.
4. **Weekly copies, if you turn them on.** Needle saves the same kind of zip file in a folder you choose, once a week, and keeps the three newest. If that folder syncs to a cloud or a computer, the copies go there too. **They aren't encrypted either.** You can stop them in Settings, and the copies already made stay until you delete them.

Google handles Android's backup under its own privacy policy, and any app you share to handles the file under its own.

## Permissions

- **Microphone:** to record a voice note. Your phone asks the first time you record. Needle listens only while the recording screen shows it, and stops when you leave the app.
- **Audio settings:** so a voice note plays and records at the right volume.
- **Notifications:** for the one evening reminder, if you want it. Needle schedules it on the phone, and nothing is sent through a server.
- **Run at startup:** so the reminder still arrives after a restart.
- **Vibration:** for the small tap you feel when you keep something.
- **Internet and network state:** these come with the tools Needle is built on. Needle's own code doesn't use the internet.
- **Storage, on Android 12 and earlier:** this also comes with those tools. Needle doesn't use it to look through your files. Weekly copies only reach the folder you pick.
- **Smaller ones from the same tools:** keeping the phone awake for a moment, receiving push messages, showing a count on the app icon, and asking Google Play how the app was installed. Needle's own code doesn't use push messages, icon counts or the install question.

Needle doesn't ask for your camera, your phone's location or your contacts.

## Deleting your journal

You can take anything off inside Needle. It can be put back for a day. After that, the next time you open Needle, its words, photos and voice are deleted, and only an empty marker is left.

If you used Needle before it became a journal, it keeps one copy of the old database on the phone for 30 days in case something went wrong with the move, and then deletes it.

Uninstalling Needle, or clearing its data in your phone's settings, deletes everything it stored on the phone. Backups in your Google account and copies you saved are separate, and you delete those where they are kept.

## Changes and questions

If this page changes, the date at the top changes too, and earlier versions stay in [its history](https://github.com/srejitk/needle/commits/main/PRIVACY.md).

For questions, [open an issue](https://github.com/srejitk/needle/issues). Issues are public, so please leave out anything private.
