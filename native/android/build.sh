#!/usr/bin/env bash
# Build signed Android files for Google Play (.aab) and for direct install/testing (.apk).
#   KEYSTORE=/path/upload.keystore KEYSTORE_PASSWORD=... ./android/build.sh [pawly|partner]
# Needs: Node 18+, JDK 17+, ANDROID_HOME with platforms;android-36 + build-tools.
# Output: native/dist/android/<app>-<version>.aab / .apk
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ANDROID_HOME:?set ANDROID_HOME to the Android SDK}"
: "${KEYSTORE:?set KEYSTORE to the upload keystore}"
: "${KEYSTORE_PASSWORD:?set KEYSTORE_PASSWORD}"
ALIAS="${KEY_ALIAS:-upload}"
BT="$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)"
VERSION="$(node -p "require('./apps.json').version")"
APPS="${*:-$(node -p "Object.keys(require('./apps.json').apps).join(' ')")}"
[ -d node_modules/@bubblewrap/core ] || npm ci --silent
node android/make-twa.mjs $APPS
mkdir -p dist/android
for APP in $APPS; do
  echo "== $APP"
  ( cd "build/android/$APP" && echo "sdk.dir=$ANDROID_HOME" > local.properties && ./gradlew --no-daemon -q bundleRelease assembleRelease )
  OUT="build/android/$APP/app/build/outputs"
  AAB="dist/android/$APP-$VERSION.aab"; APK="dist/android/$APP-$VERSION.apk"
  cp "$OUT/bundle/release/app-release.aab" "$AAB"
  jarsigner -sigalg SHA256withRSA -digestalg SHA-256 -keystore "$KEYSTORE" -storepass "$KEYSTORE_PASSWORD" "$AAB" "$ALIAS" >/dev/null
  "$BT/zipalign" -f -p 4 "$OUT/apk/release/app-release-unsigned.apk" "$APK.tmp"
  "$BT/apksigner" sign --ks "$KEYSTORE" --ks-pass env:KEYSTORE_PASSWORD --ks-key-alias "$ALIAS" --out "$APK" "$APK.tmp"
  rm -f "$APK.tmp" "$APK.idsig"
  "$BT/apksigner" verify "$APK"
  jarsigner -verify "$AAB" | tail -1
  echo "✓ $AAB  $APK"
done
