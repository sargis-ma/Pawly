# Pawly in the app stores and on computers

One folder builds **Pawly** (for pet owners) and **Pawly Partner** (for clinics and salons)
for every platform. Every app opens the live site (`https://sargis-ma.github.io/Pawly/`),
so a change merged to `main` reaches all apps at once, with no store update.

| Platform | What we build | How it's made | Where it goes |
|---|---|---|---|
| Android | `.aab` (Google Play), `.apk` (direct install) | Trusted Web Activity (`android/`) | Google Play Console |
| iPhone / iPad | Xcode project | Capacitor (`ios/`) | App Store Connect (via Xcode on a Mac) |
| Windows | `.exe` installer | Electron (`desktop/`) | GitHub Releases; Microsoft Store optional |
| Mac | `.dmg` / `.zip` (Intel + Apple Silicon) | Electron (`desktop/`) | GitHub Releases |
| Linux | `.AppImage`, `.deb` | Electron (`desktop/`) | GitHub Releases |

## Change a name or id
Everything is in [`apps.json`](apps.json): `name`, `appId`, colours, icon, `version`, `build`.
`appId` (e.g. `am.pawly.app`) **can't change after the first store upload**; the shown name can.
Raise `build` by 1 (and `version` if you like) before every new store upload.

## Build
```bash
cd native && npm ci                       # Node 24+
# Android (needs JDK 17+ and ANDROID_HOME):
KEYSTORE=~/upload.keystore KEYSTORE_PASSWORD=... ./android/build.sh   # → dist/android/
npm run assetlinks                        # → site-root/.well-known/assetlinks.json
# iPhone (generate anywhere, build on a Mac with Xcode):
node ios/make-ios.mjs                     # → build/ios/<app>/ios/App/App.xcodeproj
# Desktop:
(cd desktop && npm ci) && node desktop/build.mjs --linux   # or --win / --mac
```
GitHub Actions (`.github/workflows/native-apps.yml`) builds all of it on every PR that
touches `native/`, and on a `v*` tag publishes the installers to GitHub Releases.

## Android: full-screen needs `assetlinks.json` at the domain root
Without it the Android app shows a browser address bar. The file must be at
`https://sargis-ma.github.io/.well-known/assetlinks.json`, i.e. in a separate repository
named `sargis-ma.github.io`. Ready files: [`site-root/`](site-root/). After the first upload,
add the Play **app signing** SHA-256 for each app to `apps.json` → `playSigning` and run
`npm run assetlinks` again.

## Notifications per platform
- Android app, Windows/Mac/Linux browsers: web push works as today.
- Desktop apps (Electron): reminders show while the app is open (no server push in Electron).
- iPhone app: Apple doesn't give web push to apps; a native push step is a follow-up.
