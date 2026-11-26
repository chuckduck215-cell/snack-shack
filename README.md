# Subscriber Race 🔴 vs 🔵

A small web app showing a YouTube points race between **Team Red** (@TeamRedForTheWinYT) and **Team Blue** (Calvin).

**Points:** view = 1 · like = 5 · comment = 10 · subscriber = 50  
Likes and comments are added up across every public video on each channel. The numbers refresh every 60 seconds while the app is open.

It's just `index.html`, `style.css` and `app.js`, so there's nothing to install or build.

## Setup

1. Get a YouTube Data API key (see the walkthrough in the chat, or the short version below).
2. Turn on GitHub Pages: repo **Settings → Pages → Source: Deploy from a branch** → pick the branch → `/ (root)` → Save.
3. Open the Pages URL in Safari on your iPhone, tap ⚙️, and paste in the key and Calvin's handle.
4. Tap **Share → Add to Home Screen**. Then open the app from the home screen and check the settings once more, because iOS gives home-screen apps their own storage.
5. In Settings, tap **Send setup link to a friend** and text it to Calvin. He opens it in Safari and adds it to his home screen, with no typing needed.

### Short version of the API key steps
console.cloud.google.com → create a project → APIs & Services → Library → **YouTube Data API v3** → Enable →
Credentials → Create credentials → API key → Edit key → *Application restrictions: Websites* (add `https://<you>.github.io/*`) and
*API restrictions: YouTube Data API v3* → Save.

## Notes
- **Quota:** the free daily limit is 10,000 units. Each refresh costs about 1 unit, plus 1 for every 50 videos. The video list is re-checked every 15 minutes, and the app stops refreshing while it's closed or in the background. That leaves plenty of room for two phones.
- YouTube rounds subscriber counts it shares publicly (for example, 1,234 shows as 1,230).
- Videos with hidden likes or comments turned off count as 0 for that stat.
- The chart's history is saved on each phone, so it starts from the first time that phone opened the app.
- To change the default handles, edit `DEFAULTS` at the top of `app.js`.
