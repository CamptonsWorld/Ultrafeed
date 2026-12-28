# Ultrafeed for Android

Instagram and TikTok in one feed you swipe, with no likes, views or comments. For your own phone, Android 10 or newer.

## What it does

- **Feed:** posts from your own Instagram and TikTok, one at a time, full screen. The next one is ready before you swipe. Ads are left out, and a post you've seen doesn't come back.
- **Tap** to pause, **double-tap** to save, **hold** for 2x speed, **drag the bottom edge** to move through a video.
- **Save** writes the MP4 to `Movies/Ultrafeed/<group>` (pictures go to `Pictures/Ultrafeed/<group>`), so each group is also an album in your gallery. Hold Save to pick the group.
- **Any link:** in Instagram or TikTok press Share, then "Save MP4 in Ultrafeed". Or paste the link in Saved.
- **Claude:** queue the picture on screen, add your own, write a note, pick a project, send.
- **Mix:** which feeds, their order (Learns from you, Even mix, Newest first), topics you want more or none of, length, pictures or only videos.

## What it can't do

- No app can choose a project inside the Claude app. **Send** opens the Claude app with the pictures and names the project in the message. **Copy picture and open** goes to the project itself, where you paste.
- Instagram and TikTok have no official way to read your home feed. This reads what their own web pages load after you sign in. Both ban automated reading in their terms, so an account could be limited or suspended. A second account keeps your main one out of it.
- When a site changes its page, the feed can stop until this is updated.

## How it reads the feeds

Each site's own web page sits behind the feed, signed in by you on that site. `reader.js` listens to what the page loads. When fewer than 10 posts are waiting, the app scrolls that page one step, at most every 2.5 seconds, and stops after 30 steps without a swipe from you. It never likes, follows, comments or clicks, never sees your password, and stops for at least 15 minutes when a site says slow down. Taste, saves and history stay on the phone. There is no server.

Clean video comes from the address the site plays, which has no watermark. TikTok's own Save uses a different, watermarked file.

## Build it

Needs JDK 21, Gradle 8.14 and Android SDK 36.

    gradle :app:assembleDebug

`test/android.test.js` checks how posts are read. `FeedTest` runs the whole app in an emulator against a stand-in Instagram and TikTok. A release build is signed when `ULTRAFEED_KEY` and `ULTRAFEED_KEY_PASS` point at a key, which never goes in the repo.
