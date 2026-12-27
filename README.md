<p align="center"><img src="docs/logo.svg" width="112" alt="Ultrafeed logo"></p>
<h1 align="center">Ultrafeed</h1>
<p align="center">X with only the videos. Search a topic, see each video once, save the MP4.</p>
<p align="center"><a href="https://camptonsworld.github.io/Ultrafeed/"><b>Website</b></a> · <a href="https://camptonsworld.github.io/Ultrafeed/ultrafeed.zip"><b>Download</b></a> · <a href="#load-it"><b>Install</b></a></p>

![Ultrafeed searching for northern lights: 3 copies of one video shown once, a second angle beside it, and 6 more videos](docs/hunt.webp)

Ultrafeed is a browser extension for Chrome, Edge and Brave, in the [Lens](https://github.com/CamptonsWorld/LensUI) look. Open x.com and the likes, views and captions are gone. The videos in these pictures are drawn samples.

## Load it

1. [Download the zip](https://camptonsworld.github.io/Ultrafeed/ultrafeed.zip) and unzip it somewhere it can stay.
2. Open `chrome://extensions` (or `edge://extensions`, `brave://extensions`) and turn on **Developer mode**.
3. Press **Load unpacked** and pick the folder with `manifest.json` in it.
4. Open x.com, signed in as usual.

If the browser asks where to save every file, turn that off in its download settings and saves go straight to `Downloads\Ultrafeed`.

## Use it

- **Feed:** the videos in your home feed. Refresh loads it again.
- **Hunt:** a topic, or `@name` for one person's videos. X's own search words work too.
- **Deck:** your feed and your topics side by side, each with its own refresh.
- **Watch:** one video at a time. With Autoplay on it moves to the next by itself.
- **Saved:** everything you kept, searchable.
- **View:** the player's look, video length, tile size, and what you've hidden.
- **Plain X:** the normal site. `Alt+U` or the toolbar button switches either way.

A video you've seen (2 seconds played, or 4 on screen) is left out after the next refresh. "Show seen" brings them back.

![Watch: one video fills the window](docs/watch.webp)

Keys: `R` refresh, `A` autoplay, `M` sound, `Space` play, arrows move, `,` `.` speed, `F` full screen, `S` save, `H` hide. `?` lists them all.

## What it will and won't do

- Every search is one normal X page, opened by one press. It never searches or clicks by itself.
- As you near the bottom of the feed, it scrolls X's page underneath so X loads its next part, one step every 2 seconds at most. After 6 steps with no scroll, key or press from you it waits, and it stops in a hidden tab. View has the switch: Off, Feed, or Feed and Hunt.
- It reads what X already sent the page. It doesn't call X's private endpoints or copy your sign-in.
- To compare clips it fetches their covers, and the smallest file of up to 12 look-alikes per pass, from X's media servers.
- When X says slow down, it stops until the time X gives.
- Autoplay loads the video on screen from X's media server, as X does. Watch also loads the next one early.
- Topics, saved and seen videos and fingerprints stay in this browser. There is no server and no telemetry.
- X's terms ban reading its site with outside tools, and X has suspended people for using extensions before. The risk is lower this way, not zero.

## How it's built

| Part | Job |
|---|---|
| `src/page/reader.js` | Listens to what X loads, in the old app and the rewritten one |
| `src/lib/parse.js` | Turns X's data into video records, leaving ads out |
| `src/lib/match.js` | Copies, same moment, and Also try |
| `src/bg/` | Downloads, cover and frame fingerprints |
| `src/app/` | The screens |

`npm test` checks the logic. `npm run test:browser` loads the extension in Chromium against a stand-in x.com with made-up posts (needs Playwright). `npm run pack` makes the zip, and the copy the website serves. The website is `docs/`.

Learned from, with no code copied: [x-media-downloader](https://github.com/wangsen2020/x-media-downloader), [twitter-web-exporter](https://github.com/prinsss/twitter-web-exporter), [twitter-improvements](https://github.com/usyless/twitter-improvements), [Control Panel for Twitter](https://github.com/insin/control-panel-for-twitter), [minimal-twitter](https://github.com/typefully/minimal-twitter), [videohash](https://github.com/akamhy/videohash). Icons follow [Lucide](https://lucide.dev).
