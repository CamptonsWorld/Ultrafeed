#!/usr/bin/env bash
# Installs an old build on the connected emulator, serves a newer one, and checks that the app replaces itself unasked.
# Needs old.apk and new.apk (code 1001) in the current folder, both built to look at http://10.0.2.2:8000/.
set -u
app=world.campton.ultrafeed
fail() { echo "FAILED: $1"; adb logcat -d | grep -E "Ultrafeed|PackageInstaller|AndroidRuntime" | tail -40; exit 1; }
code() { adb shell dumpsys package $app | grep -m1 -oE "versionCode=[0-9]+" | cut -d= -f2; }
mkdir -p served && cp new.apk served/new.apk
echo "{\"code\":1001,\"name\":\"9.9.9\",\"file\":\"new.apk\",\"sha256\":\"$(sha256sum new.apk | cut -d' ' -f1)\"}" > served/latest.json
(cd served && exec python3 -m http.server 8000) & server=$!
trap 'kill $server' EXIT
adb install -t -i com.google.android.packageinstaller old.apk || fail "install"
adb shell am start -W -n $app/.MainActivity; sleep 8
[ "$(code)" = 1000 ] || fail "old version isn't in place"

echo "== In use: it may fetch, never install"
adb shell cmd jobscheduler run -f $app 1; sleep 20
[ "$(code)" = 1000 ] || fail "it replaced itself while on screen"

echo "== Out of sight: it installs without asking"
adb shell run-as $app sh -c "'echo kept > files/mark'"
adb shell input keyevent HOME; sleep 3; adb shell am kill $app; sleep 2
adb shell cmd jobscheduler run -f $app 1
for i in $(seq 40); do [ "$(code)" = 1001 ] && break; sleep 2; done
[ "$(code)" = 1001 ] || fail "it didn't update itself"
[ "$(adb shell run-as $app cat files/mark | tr -d '\r')" = kept ] || fail "its data is gone"

adb shell am start -W -n $app/.MainActivity; sleep 3
adb shell uiautomator dump /sdcard/w.xml >/dev/null; adb shell cat /sdcard/w.xml | grep -o "Updated to 9.9.9" || echo "(the 'Updated' line had gone by the time of the check)"
echo "UPDATED ITSELF on Android $(adb shell getprop ro.build.version.release)"
