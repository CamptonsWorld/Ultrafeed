# Ultrafeed for Android

Instagram, TikTok and X videos in one feed you swipe, and a news briefing, with no likes, views or comments. For your own phone, Android 10 or newer.

## What it does

- **Feed:** posts from your own Instagram and TikTok, and videos from your own X, one at a time, full screen. The next one is ready before you swipe. Ads are left out, and a post you've seen doesn't come back.
- **Slide sideways** on a video for volume. All the way left is silent.
- **Flick the phone forward** (tip its top away from you, quickly) to save the post and line it up for Claude to explain and sort. Mix turns this off.
- **Tap** to pause, **double-tap** to save, **hold** for 2x speed, **drag the bottom edge** to move through a video.
- **Save** writes the MP4 to `Movies/Ultrafeed/<group>` (pictures go to `Pictures/Ultrafeed/<group>`), so each group is also an album in your gallery. Hold Save to pick the group.
- **News:** the briefing Ultrafeed publishes three times a day: what happened, both sides, and the sources. A dot on the tab means a new one.
- **Any link:** in Instagram, TikTok or X press Share, then "Save MP4 in Ultrafeed". Or paste the link in Saved.
- **Copy list:** in Saved, copies the posts it is showing as plain text, each with its @name, words and link, to paste anywhere.
- **Claude:** queue the picture on screen, add your own, write a note, pick a project, send.
- **Three dots:** the side buttons widen into a square with everything you can do with the post, and all of the Mix settings.
- **Mix:** which feeds, their order (Learns from you, Even mix, Newest first), topics you want more or none of, length, pictures or only videos.

## What it can't do

- No app can choose a project inside the Claude app. **Send** opens the Claude app with the pictures and names the project in the message. **Copy picture and open** goes to the project itself, where you paste.
- The sites have no free official way to read your home feed. This reads what their own web pages load after you sign in. All three ban automated reading in their terms, and X names scripting its website as grounds for permanent suspension, so an account could be limited or suspended. A second account keeps your main one out of it.
- When a site changes its page, the feed can stop until this is updated.

## How it reads the feeds

Each site's own web page sits behind the feed, signed in by you on that site. `reader.js` listens to what the page loads. When fewer than 10 posts are waiting, the app scrolls that page one step, at most every 2.5 seconds (7 on X), and stops after 30 steps without a swipe from you. It never likes, follows, comments or clicks, never sees your password, and stops for at least 15 minutes when a site says slow down. Taste, saves and history stay on the phone. There is no server: the app talks to the sites, and to this repository for updates (`android-updates` branch) and news (`news` branch).

Clean video comes from the address the site plays, which has no watermark. TikTok's own Save uses a different, watermarked file.

## How it updates itself

Allow it once: **Mix**, then **Allow updates**, then turn on Android's switch for Ultrafeed. From then on it looks at the [`android-updates` branch](https://github.com/CamptonsWorld/Ultrafeed/tree/android-updates) a few times a day over Wi-Fi, and installs a newer version once you've been out of the app for ten minutes. Android 12 and newer ask nothing; Android 10 and 11 ask each time. "Updates itself" in Mix turns it off.

The app checks the file against the hash in `latest.json`, and Android refuses any file not signed with the same key.

To ship a version: raise `versionCode` and `versionName` in `app/build.gradle.kts`, build and sign it, then push the APK and a new `latest.json` to the `android-updates` branch in one commit:

    {"code":7,"name":"0.3.1","file":"Ultrafeed-0.3.1.apk","sha256":"<sha256 of the APK>"}

## Build it

Needs JDK 21, Gradle 8.14 and Android SDK 36.

    gradle :app:assembleDebug

`test/android.test.js` checks how posts are read. `FeedTest` runs the whole app in an emulator against a stand-in Instagram, TikTok and X. `test-update.sh` installs an old version and checks that it replaces itself, on Android 12, 14 and 16. A release build is signed when `ULTRAFEED_KEY` and `ULTRAFEED_KEY_PASS` point at a key, which never goes in the repo.
