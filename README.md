<p align="center"><img src="docs/logo.svg" width="112" alt="Ultrafeed logo"></p>
<h1 align="center">Ultrafeed</h1>
<p align="center">X and Pinterest with only the videos, Facebook with only the people and groups you pick, and your Messenger and Instagram messages.</p>
<p align="center"><a href="https://camptonsworld.github.io/Ultrafeed/"><b>Website</b></a> · <a href="https://github.com/CamptonsWorld/Ultrafeed/archive/refs/heads/main.zip"><b>Download</b></a> · <a href="#install"><b>Install</b></a></p>

![Ultrafeed playing every video in the feed at once, then a search for night sky, the deck, one video filling the window, and the news briefing with both sides](docs/header.gif)

Ultrafeed is a browser extension for Chrome, Edge and Brave, in the [Lens](https://github.com/CamptonsWorld/LensUI) look. Open x.com or pinterest.com and the likes, views and captions are gone. The videos in these pictures are drawn samples, and the names are made up.

## Install

About two minutes, in Chrome, Edge or Brave on a computer. [The same guide as a page](https://camptonsworld.github.io/Ultrafeed/install/) has copy buttons.

X has suspended people for using extensions before. Read [what it will and won't do](#what-it-will-and-wont-do) first, and don't use an account you can't afford to lose.

### 1. Download Ultrafeed

**[Download Ultrafeed](https://github.com/CamptonsWorld/Ultrafeed/archive/refs/heads/main.zip)**, then click **Ultrafeed-main** in the browser's download list to open it.

![The browser's download list with Ultrafeed-main.zip in it](guide/download.webp)

### 2. Double-click Start Here

Open the **Ultrafeed-main** folder and double-click **Start Here**. You don't have to extract anything. It puts Ultrafeed in a folder that stays, copies the address for step 3, and opens the guide with your folder filled in.

![The Ultrafeed-main folder, with Start Here ringed at the bottom](guide/start.webp)

<details><summary><b>Windows shows a warning?</b></summary>

That's normal for a small script that isn't from a store. If you got it from this page, press **More info**, then **Run anyway**. If it asks "Do you want to run this file?", press **Run**. You can [read the script](Start%20Here.bat) first.

![Windows protected your PC: More info, then Run anyway](guide/warning.webp)

</details>

<details><summary><b>On a Mac or Linux?</b></summary>

Start Here is for Windows. Extract the zip, move the **Ultrafeed-main** folder somewhere it can stay, such as Documents, and open **Install Guide** inside it.

</details>

### 3. Open your extensions page

Press `Ctrl` `T` for a new tab, then `Ctrl` `V` and `Enter`. If something else gets pasted, type `chrome://extensions` (or `edge://extensions`).

![A new tab with chrome://extensions in the address bar](guide/address.webp)

### 4. Turn on Developer mode

The switch is at the top right of that page. In Edge it's in the menu on the left.

![The extensions page, with the Developer mode switch ringed at the top right](guide/developer.webp)

### 5. Load Ultrafeed

Press **Load unpacked**. Press Copy in the guide, paste into the **Folder** box and press **Select Folder**. The folder is `C:\Users\your name\Ultrafeed`.

![Load unpacked, then the folder's address in the Folder box, then Select Folder](guide/load.webp)

### 6. Open X, Pinterest or Facebook

Sign in as usual and Ultrafeed is already there. Tabs that were already open need a reload.

![Ultrafeed on x.com, with only the videos](guide/done.webp)

### Later

**Newer version:** double-click **Start Here** in your Ultrafeed folder. It downloads the newest one. Then press the round arrow on Ultrafeed's card on the extensions page. What you saved stays.

<details><summary><b>Where's the round arrow?</b></summary>

![Ultrafeed's card on the extensions page, with the round arrow ringed](guide/update.webp)

</details>

**Something's off?** The guide has a list of what can go wrong, or [say what you see](https://github.com/CamptonsWorld/Ultrafeed/issues).

Pinterest (0.4) and Facebook (0.5) have only been tested on stand-in sites so far.

If the browser asks where to save every file, turn that off in its download settings and saves go straight to `Downloads\Ultrafeed`.

## Get to it fast

- `Alt+U` or the toolbar button, from any tab: goes to Ultrafeed if it's open, or opens the site you used last. Change the key at `chrome://extensions/shortcuts`.
- Address bar: type `uf`, a space, then a topic. `uf pin storm` searches Pinterest, `uf x storm` searches X.
- **X | Pinterest** in the top bar changes site.

## Use it

- **Feed:** the videos in your home feed. Refresh loads it again.
- **Hunt:** a topic, or `@name` for one person's videos. X's own search words work too.
- **Deck:** your feed and your topics side by side, each with its own refresh.
- **Play all:** in the top bar, or `E`. Every video on screen plays at once, up to 48. Point at one to hear it: only one has sound. Turn it off to play one at a time.
- **Under each video:** its @name, which copies when you press it, and the yellow arrow beside it, which opens the post's own words with no replies and no counts (`T`). Then, as pictures: the heart, send to Claude, copy the link, and more options. Point at one to see its name.
- **Heart:** keeps the video in Saved, or `L` on the one that's playing. It's only in Ultrafeed: nobody on the site sees it, and nothing is downloaded.
- **Send to Claude:** the Claude button under a video, or `N` on the one that's playing. Type a note or leave it empty, and press Enter. Claude opens in your browser with the note, the link, the post's words and six moments of the video in the message box. You press send. **To** picks where it goes: a new chat, or a chat, project or thread you've had open on claude.ai. You can paste a link there too, with a name before it if you like. It remembers the last one. If the picture doesn't show up in Claude, `Ctrl+V` adds it: it's on your clipboard, in place of what you had copied.
- **⋯ More options:** under each video. **Save MP4** puts the file in `Downloads\Ultrafeed` (`S`). **Make into a GIF** takes 3, 6 or 10 seconds from where the video is now and saves the GIF beside your MP4s (`G` makes a 6 second one). Also: copy the frame that's showing, open in Watch, open the post, more from that person, and hide the video or the person.
- **Send to a friend:** first in the ⋯ menu, or `D` on the one that's playing. Pick Messenger or Instagram and the small chat window opens. Open a chat there and the link goes in its message box. You press Enter to send. That friend is then at the top of the menu, so next time it's one press. WhatsApp, Telegram, X messages, text message and email open with the link filled in, and you pick the friend there. Discord takes no links this way, so you paste it. The link is copied every time.
- **Watch:** one video at a time. With Autoplay on it moves to the next by itself.
- **Saved:** everything with a heart and every MP4 you saved, sorted by topic: AI, Science and space, Animals and so on. The topic comes from the post's words, or from what you were hunting, and it's worked out in your browser. Move a video from its ⋯ menu, to a topic that's there or a new one. Press a topic to see only that one, and Watch plays just those. **Copy list** copies what's showing as plain text, each video's @name, words and link under its topic, to paste into a chat or a document.
- **News:** a short briefing, updated three times a day: world news, AI, and what's moving forward in America. Each story says what happened, why it matters and what each side says, with links to the reports. Find videos hunts the story. A dot on News means it changed since you read it, and the stories that are new to you say New.
- **Messages:** beside X and Pinterest in the top bar. Goes to your [Messenger or Instagram chats](#messages), whichever you used last.
- **View:** the player's look, video length, tile size, and what you've hidden.
- **Plain X**, **Plain Pinterest:** the normal site. `Alt+U` or the toolbar button switches either way.

### Messages

Messenger and Instagram messages, each in its own tab that stays open. **Videos**, **Messenger** and **Instagram** switch between them.

- They are the sites' own chats, signed in as you are, so replies, photos and calls work as usual. Ultrafeed puts its switcher in place of Instagram's menu, and gives both its dark colours if the site is set to dark.
- Ultrafeed doesn't read, send or keep messages. When you send a video to a friend, it puts the link in the box and keeps that chat's name and address for the ⋯ menu, in this browser only. The × beside a name removes it. On Instagram it does nothing outside your messages.
- **Plain** or `Alt+U` gives the normal page back.

**Chat window:** the two round buttons at the bottom right of Ultrafeed open Messenger or Instagram as a small window there. Press again to bring it back to the front. It remembers its size.

Facebook and Instagram don't let their pages load inside another site, which is why they get their own tabs and windows. This has only been tested on stand-in sites so far.

### Facebook

Facebook isn't a video deck. It's the normal site with most of it left out:

- **Feed:** newest first, with posts from friends and your groups. Pages, ads, suggestions, and rows of reels and stories are left out until you ask for them.
- **Filter:** every choice in one place: Friends, Groups, Pages, Suggestions, Reels, Stories, Ads, Facebook's menus and the right column. Each choice shows how many posts it hid, and one press shows them. Suggestions, reels and stories need Facebook's own Home, which isn't newest first.
- **Messenger:** your chats, full page.
- Search, notifications and your profile stay. The other tabs, the side columns and the Menu button go.
- **Plain**, `Alt+U` or the toolbar button: the normal Facebook, and back.

It reads Facebook's labels in English only. Whether an author is a Page comes from the data Facebook sends with the feed; an author it can't tell counts as a friend.

Each video site has its own feed and topics. Saved, seen and hidden videos are shared.

A video you've seen (2 seconds played, or 4 on screen) is left out after the next refresh. "Show seen" brings them back.

![Watch: one video fills the window](docs/watch.webp)

Hover a video for the MP4 button beside Play, sound, back and forward 5 seconds, speed, copy link, full screen and Open in Watch. Small tiles show fewer. It puts the MP4 in your folder and the video in Saved.

Keys: `R` refresh, `A` autoplay, `E` play all, `M` sound, `Space` play, arrows move, `,` `.` speed, `F` full screen, `L` heart, `S` save the MP4, `T` read the post, `C` copy link, `N` send to Claude, `D` send to a friend, `G` GIF, `H` hide. `?` lists them all.

## What it will and won't do

- Every search is one normal X or Pinterest page, opened by one press. It never searches or clicks by itself.
- As you near the bottom of the feed, it scrolls the site's page underneath so the site loads its next part, one step every 2 seconds at most. After 6 steps with no scroll, key or press from you it waits, and it stops in a hidden tab. View has the switch: Off, Feed, or Feed and Hunt.
- It reads what the site already sent the page. It doesn't call private endpoints or copy your sign-in.
- To compare clips it fetches their covers, and the smallest file of up to 12 look-alikes per pass, from the site's media servers.
- When the site says slow down, it stops for a while.
- Autoplay loads the video on screen from the site's media server, as the site does. Play all loads every video on screen, so it uses more data. Watch also loads the next one early.
- Topics, saved and seen videos and fingerprints stay in this browser. There is no server and no telemetry. A video goes to Claude only when you press its button. On claude.ai, Ultrafeed keeps the names and links of your chats for that list, in this browser only. It doesn't read what's in them.
- The briefing is one public file, `news.json` on this repository's `news` branch. The extension downloads it from GitHub when you open Ultrafeed or News, at most twice an hour unless you press Refresh, and sends nothing about you. An AI writes it from published reports, and it can be wrong, so each story links to its sources.
- X's terms ban reading its site with outside tools, and X has suspended people for using extensions before. Pinterest's [guidelines](https://policy.pinterest.com/en/community-guidelines) ban automation it hasn't approved. The risk is lower this way, not zero.

## How it's built

| Part | Job |
|---|---|
| `src/page/reader.js` | Listens to what X loads, in the old app and the rewritten one |
| `src/lib/parse.js` | Turns X's data into video records, leaving ads out |
| `src/page/pins-reader.js`, `src/lib/pins.js` | The same two jobs for Pinterest |
| `src/lib/topics.js` | What differs between the two sites |
| `src/lib/match.js` | Copies, same moment, and Also try |
| `src/lib/claude.js` | The message Claude gets, and which claude.ai links it can go to |
| `src/claude/` | Puts it in the message box on claude.ai |
| `src/lib/friends.js` | The apps a video can be sent through, and what a chat's address looks like |
| `src/lib/typing.js` | Puts words in a site's message box |
| `src/lib/shelves.js` | Which topic a saved video goes under |
| `src/lib/news.js` | What a story needs before it's shown: both sides, two sources, safe links |
| `src/facebook/` | Leaves out the parts of Facebook you don't use |
| `src/messages/` | The switcher on Instagram's messages, the dark colours for both inboxes, and the link for a friend |
| `src/bg/` | Downloads, cover and frame fingerprints |
| `src/app/` | The screens |

`npm test` checks the logic. `npm run test:browser` loads the extension in Chromium against a stand-in x.com, pinterest.com and facebook.com with made-up posts (needs Playwright). `node tools/check-news.mjs news.json` checks a briefing before it's published. `node tools/header-gif.mjs news.json` films the picture at the top. `node tools/guide-pics.mjs` draws the guide's pictures. `npm run pack` makes the zip, and the website's copy of the guide. The website is `docs/`.

Learned from, with no code copied: [x-media-downloader](https://github.com/wangsen2020/x-media-downloader), [twitter-web-exporter](https://github.com/prinsss/twitter-web-exporter), [twitter-improvements](https://github.com/usyless/twitter-improvements), [Control Panel for Twitter](https://github.com/insin/control-panel-for-twitter), [minimal-twitter](https://github.com/typefully/minimal-twitter), [videohash](https://github.com/akamhy/videohash). GIFs are made with [gifenc](https://github.com/mattdesl/gifenc) (MIT), which is included. Icons follow [Lucide](https://lucide.dev).
