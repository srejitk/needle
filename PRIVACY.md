# Privacy

Last updated: 26 December 2026

Needle keeps your journal on your phone. It has no account, no server, no ads, no analytics and no crash reporting. The people who make Needle never receive your entries, your photos or any information about how you use the app.

## What Needle stores

- **Your efforts, check-ins, notes and settings** are in a database in Needle's private storage on your phone.
- **Photos you add** are copied into the same private storage at a smaller size. Your originals stay where they were. Needle sees only the photos you pick.

Needle doesn't add its own lock or encryption, so anyone who can unlock your phone can open it. If you add the widget, your next effort is also readable by anyone who can see your home screen.

## When your journal can leave your phone

This happens in four ways, and you control all of them.

1. **Android's backup.** If backup is on in your phone's settings, Android can include Needle's database in the backup kept in your own Google account. That covers your efforts, check-ins, notes and settings. Needle asks Android to leave your photos out of it.
2. **Moving to a new phone.** On Android 12 and later, a direct move from phone to phone can include both your entries and your photos.
3. **What you share.** "Save a copy" makes a zip file with everything in it, photos included, and the year screen can make a picture of your year. Each goes only where you send it. **The zip file isn't encrypted**, so keep it somewhere you trust.
4. **Weekly copies, if you turn them on.** Needle saves the same kind of zip file in a folder you choose, once a week, and keeps the three newest. If that folder syncs to a cloud or a computer, the copies go there too. **They aren't encrypted either.** You can stop them in Settings, and the copies already made stay until you delete them.

Google handles Android's backup under its own privacy policy, and any app you share to handles the file under its own.

## Permissions

- **Notifications:** for the gentle nudges. Your phone may ask you first. Needle schedules them on the phone, and nothing is sent through a server.
- **Run at startup:** so the nudges still arrive after a restart.
- **Vibration:** for the small tap you feel when you keep something.
- **Run in the background:** this comes with the tool that draws the widget, so it can show a new day without you opening Needle.
- **Internet and network state:** these come with the tools Needle is built on. Needle's own code doesn't use the internet.
- **Storage, on Android 12 and earlier:** this also comes with those tools. Needle doesn't use it to look through your files. Weekly copies only reach the folder you pick.
- **Smaller ones from the same tools:** keeping the phone awake for a moment, receiving push messages, showing a count on the app icon, and asking Google Play how the app was installed. Needle's own code doesn't use push messages, icon counts or the install question.

Needle doesn't ask for your camera, microphone, location or contacts.

## Deleting your journal

You can remove a check-in, a note or a photo inside Needle. Uninstalling Needle, or clearing its data in your phone's settings, deletes everything it stored on the phone. Backups in your Google account and copies you saved are separate, and you delete those where they are kept.

## Changes and questions

If this page changes, the date at the top changes too, and earlier versions stay in [its history](https://github.com/srejitk/needle/commits/main/PRIVACY.md).

For questions, [open an issue](https://github.com/srejitk/needle/issues). Issues are public, so please leave out anything private.
