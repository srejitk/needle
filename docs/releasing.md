# Releasing Needle

Releases are APKs on this repository's GitHub Releases page. Obtainium on the phone watches that page and offers each new one as an update.

## Make a release

1. In a pull request, raise the version: `npm version minor --no-git-tag-version` (or `patch`). The Android build number follows from it.
2. In the same pull request, write `docs/releases/v<version>.md`. It becomes the text of the release. See [below](#release-notes).
3. Put that branch on your phone and go through the [phone check](phone-check.md). Fix what it finds, then merge to main.
4. On GitHub, open **Actions → Release → Run workflow**, on `main`. Or run `gh workflow run release.yml`.
5. Update through Obtainium, open Needle, and look at one old day.

The workflow refuses to run from another branch, without the signing key, without release notes, or for a version that is already released.

## Release notes

Write them for someone deciding whether to update, not for a developer:

- Start with one or two sentences on what this version is about.
- Then what is new, a line each, in the app's own words: "Bring a copy back", not "backup import".
- Say what to know before updating: a new permission, anything that looks or works differently, and whether an older version can still open the thread. It can't after a database change.
- Leave out changes nobody can see.

## Once: the signing key

Android only accepts an update signed with the same key as the installed app. **If this key is lost, nobody can update Needle without uninstalling it, which deletes their entries.** Keep the file and its password somewhere safe outside this repository, such as a password manager.

```sh
keytool -genkeypair -v -storetype PKCS12 -keystore needle-release.keystore \
  -alias needle -keyalg RSA -keysize 4096 -validity 10000

openssl base64 -A -in needle-release.keystore | gh secret set RELEASE_KEYSTORE_BASE64
gh secret set RELEASE_KEYSTORE_PASSWORD
```

Run them in this repository's folder. The first command asks for a password, and the last one asks for the same password again. Git ignores `*.keystore`. If Needle goes to Google Play later, give Play this same key, so installed copies can keep updating.

## Once: Obtainium

While the repository is private, Obtainium needs a token:

1. On GitHub, create a [fine-grained token](https://github.com/settings/personal-access-tokens/new) with access to **only this repository** and one permission, **Contents: Read-only**.
2. In Obtainium, open Settings and paste it as the GitHub personal access token.
3. Add an app with the address `https://github.com/srejitk/needle`.

The token expires, and updates stop until it is replaced.

## A test app from a pull request

The **Try it** workflow builds a pull request as **Needle Dev** when it changes something native, or when you start it by hand. Open the run in the phone's browser, signed in to GitHub, tap the download link in its summary and open the APK. The GitHub app may not show it. It is signed with the public debug key, so it is only for testing.

## Two apps

Anything built on a computer (`npm run android`) or by **Try it** is **Needle Dev**, with its own ID and its own data. Only the release workflow builds **Needle**. After pulling the change that introduced this, run `npx expo prebuild --platform android` once so an old `android` folder doesn't keep the old ID.

## Moving from the first development builds

Builds from before this change used the real app's ID and a different key, so a release can't install over them. Uninstalling one deletes its data. To keep it:

1. Check out the last commit before this change and run `npx expo run:android`. It updates the app on the phone in place.
2. In Settings, save a copy, and check that the zip is somewhere outside the app, such as Drive.
3. Uninstall the old app, install the release, and bring the copy back from Settings.
