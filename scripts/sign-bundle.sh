#!/bin/sh
# Signs release/app-release.aab with your own upload key, creating the key the first time.
# keytool and jarsigner ask you for the password; it is never stored or passed on a command line.
set -eu
cd "$(dirname "$0")/.."

JAVA_HOME=${JAVA_HOME:-/opt/homebrew/opt/openjdk@17}
KEYSTORE=${KEYSTORE:-$HOME/familyvault-upload.jks}
IN=release/app-release.aab
OUT=release/app-release-signed.aab

[ -f "$IN" ] || { echo "Missing $IN. Build it first with: cd app/android && ./gradlew :app:bundleRelease"; exit 1; }

if [ ! -f "$KEYSTORE" ]; then
  echo "Creating your upload key at $KEYSTORE. Choose a strong password."
  "$JAVA_HOME/bin/keytool" -genkeypair -keystore "$KEYSTORE" -alias upload \
    -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=Upload key"
  echo "Back up $KEYSTORE and its password somewhere safe."
fi

cp "$IN" "$OUT"
# The build signs with a test key; Play needs yours to be the only signature.
zip -q -d "$OUT" 'META-INF/*.SF' 'META-INF/*.RSA' 'META-INF/*.MF'
"$JAVA_HOME/bin/jarsigner" -keystore "$KEYSTORE" -sigalg SHA256withRSA -digestalg SHA-256 "$OUT" upload
echo "Ready to upload: $OUT"
