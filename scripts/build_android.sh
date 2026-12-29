#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
SDK="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}"
if [[ -z "$SDK" ]]; then echo "Set ANDROID_SDK_ROOT to an SDK with platform 35 and build-tools 35.0.0." >&2; exit 1; fi
TOOLS="${ANDROID_BUILD_TOOLS:-$SDK/build-tools/35.0.0}"
JAR="$SDK/platforms/android-35/android.jar"
WORK="$PWD/android/build"
OUT="${APK_OUTPUT:-$PWD/artifacts/android/Amherst-Run-3D-Controller.apk}"
[[ "$OUT" = /* ]] || OUT="$PWD/$OUT"
KEY="${ANDROID_KEYSTORE:-$PWD/android/.signing/amherst-run-controller.jks}"
ALIAS="${ANDROID_KEY_ALIAS:-amherst}"
PASS="${ANDROID_KEY_PASSWORD:-android}"
if [[ "${SKIP_WEB_BUILD:-0}" != 1 ]]; then npm ci; npm run build; fi
test -f dist/index.html
test -f dist/world/tiles/manifest.json
rm -rf "$WORK"; mkdir -p "$WORK"/{compiled,classes,dex,assets/game} "$(dirname "$OUT")" "$(dirname "$KEY")"
cp -a dist/. "$WORK/assets/game/"
"$TOOLS/aapt2" compile --dir android/app/src/main/res -o "$WORK/compiled/res.zip"
"$TOOLS/aapt2" link -o "$WORK/base.apk" -I "$JAR" --manifest android/app/src/main/AndroidManifest.xml -A "$WORK/assets" "$WORK/compiled/res.zip"
mapfile -t SOURCES < <(find android/app/src/main/java -name '*.java' | sort)
if [[ -n "${ECJ_JAR:-}" ]]; then java -jar "$ECJ_JAR" -source 8 -target 8 -bootclasspath "$JAR" -d "$WORK/classes" "${SOURCES[@]}"
else javac -source 8 -target 8 -bootclasspath "$JAR" -d "$WORK/classes" "${SOURCES[@]}"; fi
find "$WORK/classes" -name '*.class' -print0 | xargs -0 "$TOOLS/d8" --min-api 26 --lib "$JAR" --output "$WORK/dex"
(cd "$WORK/dex"; zip -q "$WORK/base.apk" classes.dex)
"$TOOLS/zipalign" -f 4 "$WORK/base.apk" "$WORK/aligned.apk"
if [[ ! -f "$KEY" ]]; then (umask 077; keytool -genkeypair -keystore "$KEY" -storepass "$PASS" -keypass "$PASS" -alias "$ALIAS" -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Amherst Run 3D Controller Development"); fi
"$TOOLS/apksigner" sign --ks "$KEY" --ks-key-alias "$ALIAS" --ks-pass "pass:$PASS" --key-pass "pass:$PASS" --out "$OUT" "$WORK/aligned.apk"
"$TOOLS/apksigner" verify --verbose "$OUT"
"$TOOLS/zipalign" -c 4 "$OUT"
"$TOOLS/aapt2" dump badging "$OUT" | sed -n '1,15p'
sha256sum "$OUT"
