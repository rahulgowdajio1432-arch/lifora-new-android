# LIFORA signed APK release setup

LIFORA updates must be signed with the same private Android signing key for every version. Do not distribute debug APKs to customers.

## One-time signing key creation (Android with Termux)

1. Install Termux from its official F-Droid source.
2. Open Termux and run:

```sh
pkg update
pkg install openjdk-17
keytool -genkeypair -v -keystore lifora-release.jks -alias lifora -keyalg RSA -keysize 2048 -validity 10000
base64 -w 0 lifora-release.jks
```

3. Keep the keystore file and passwords in a safe offline place. Never share them in chat or commit them to GitHub.
4. In GitHub, open this repository → Settings → Secrets and variables → Actions → New repository secret. Add these four secrets:
   - `ANDROID_KEYSTORE_BASE64`: the complete one-line output from the base64 command.
   - `ANDROID_KEYSTORE_PASSWORD`: the keystore password you chose.
   - `ANDROID_KEY_ALIAS`: `lifora`
   - `ANDROID_KEY_PASSWORD`: the key password you chose.
5. Open Actions → Build and publish signed LIFORA APK → Run workflow. First release: version name `1.0.0`, version code `1`. For every later release, increase version code by at least 1 and keep the same keystore.

The workflow publishes an APK to a GitHub Release. The intended public download link is:
https://github.com/rahulgowdajio1432-arch/lifora-new-android/releases/latest/download/LIFORA.apk

Before enabling `downloadReady: true`, make sure the release asset has been named `LIFORA.apk` and the download link works.

## Important
- Never generate a new signing key for an update. Android will reject an APK signed with a different key as an update.
- The in-app update feature checks the root `lifora-update.json` manifest.
- Only enable `downloadReady: true` after a signed APK has been successfully published and verified.