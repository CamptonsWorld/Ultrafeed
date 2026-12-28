#!/usr/bin/env bash
# Runs the app on the connected emulator against stand-in sites and pulls its screenshots into ./shots.
set -u
apk=android/app/build/outputs/apk
adb install -r -t $apk/debug/app-debug.apk
adb install -r -t $apk/androidTest/debug/app-debug-androidTest.apk
adb logcat -c
adb shell am instrument -w world.campton.ultrafeed.test/androidx.test.runner.AndroidJUnitRunner | tee result.txt
adb root; adb wait-for-device
mkdir -p shots
adb pull /sdcard/Android/data/world.campton.ultrafeed/files/shots/. shots
adb logcat -d | grep -E "AndroidRuntime|chromium|[Uu]ltrafeed|ExoPlayer" | tail -150 | tee shots/log.txt
grep -q "^OK" result.txt
