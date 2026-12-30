#!/usr/bin/env bash
# Runs the app on the connected emulator against stand-in sites and pulls its screenshots into ./shots.
set -u
apk=android/app/build/outputs/apk
adb install -r -t $apk/debug/app-debug.apk
adb install -r -t $apk/androidTest/debug/app-debug-androidTest.apk
adb logcat -c
adb shell settings put global hide_error_dialogs 1
# The emulator's own home app sometimes hangs at start, and its dialog then takes every touch.
adb shell am force-stop com.google.android.apps.nexuslauncher; adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS
adb root; adb wait-for-device
mkdir -p shots
# Each test starts as a fresh install would.
for t in oneFeedFromTwoSites screens; do
  adb shell pm clear world.campton.ultrafeed
  adb shell am instrument -w -e class world.campton.ultrafeed.FeedTest#$t world.campton.ultrafeed.test/androidx.test.runner.AndroidJUnitRunner | tee -a result.txt
  adb pull /sdcard/Android/data/world.campton.ultrafeed/files/shots/. shots
done
adb logcat -d | grep -E "AndroidRuntime|chromium|[Uu]ltrafeed|ExoPlayer" | tail -150 | tee shots/log.txt
[ "$(grep -c "^OK" result.txt)" = 2 ]
