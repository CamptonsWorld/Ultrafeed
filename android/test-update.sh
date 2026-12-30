#!/usr/bin/env bash
# Installs an old build on the connected emulator, serves a newer one, and checks that the app replaces itself unasked.
# Needs old.apk and new.apk (code 1001) in the current folder, both built to look at http://10.0.2.2:8000/.
set -u
app=world.campton.ultrafeed
fail() { echo "FAILED: $1"; adb logcat -d | grep -E " Ultrafeed *:|E AndroidRuntime|PackageInstallerSession" | tail -40; exit 1; }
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

echo "== Not allowed yet: it waits"
adb shell input keyevent HOME; sleep 3; adb shell am kill $app; sleep 2
adb shell cmd jobscheduler run -f $app 1; sleep 12
[ "$(code)" = 1000 ] || fail "it installed without being allowed to"

echo "== The one switch the person turns on, in Android's settings"
adb shell am start -W -a android.settings.MANAGE_UNKNOWN_APP_SOURCES -d package:$app; sleep 5
adb shell uiautomator dump /sdcard/s.xml >/dev/null; adb shell cat /sdcard/s.xml > settings.xml
at=$(python3 -c '
import re
x = [n for n in re.findall(r"<node [^>]*>", open("settings.xml").read()) if "checkable=\"true\"" in n]
if x: l, t, r, b = map(int, re.search(r"bounds=.\[(\d+),(\d+)\]\[(\d+),(\d+)\]", x[0]).groups()); print((l + r) // 2, (t + b) // 2)
')
[ -n "$at" ] || { head -c 3000 settings.xml; fail "no switch on Android's page"; }
adb shell input tap $at; sleep 3
adb shell appops get $app REQUEST_INSTALL_PACKAGES | grep allow || fail "the switch didn't turn on"

echo "== Out of sight and allowed: it installs without asking"
adb shell run-as $app sh -c "'echo kept > files/mark'"
adb shell input keyevent HOME; sleep 3; adb shell am kill $app; sleep 2
adb shell cmd jobscheduler run -f $app 1
for i in $(seq 40); do [ "$(code)" = 1001 ] && break; sleep 2; done
[ "$(code)" = 1001 ] || fail "it didn't update itself"
[ "$(adb shell run-as $app cat files/mark | tr -d '\r')" = kept ] || fail "its data is gone"

adb shell am start -W -n $app/.MainActivity; sleep 3
adb shell uiautomator dump /sdcard/w.xml >/dev/null; adb shell cat /sdcard/w.xml | grep -o "Updated to 9.9.9" || echo "(the 'Updated' line had gone by the time of the check)"
echo "UPDATED ITSELF on Android $(adb shell getprop ro.build.version.release)"
