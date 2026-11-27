# Subscriber Race (Team Red vs Team Blue)

A YouTube points race between **Team Red** (@TeamRedForTheWinYT) and **Team Blue** (Calvin).

**Points:** view = 1 · like = 5 · comment = 10 · subscriber = 125. Likes and comments are added up across every public video.

## The web app (GitHub Pages): updates every 60 seconds
`index.html`, `style.css` and `app.js` make up the app. It calls the YouTube Data API v3 straight from your phone and refreshes every minute while it's open. You add the API key and Calvin's handle in the app's ⚙️ Settings, and they're saved only on that phone, never in this repo.

Live at: https://chuckduck215-cell.github.io/snack-shack/ (once GitHub Pages is turned on)

On iPhone: open it in Safari, then tap Share → Add to Home Screen. Then open it from the home screen and enter the settings once there, because iOS keeps home-screen apps' data separate from Safari. To set up a friend's phone, use **Send setup link to a friend** in Settings.

## The Claude artifact (optional): updates hourly
`race.html` is the same race as a Claude artifact. An hourly Claude scheduled task runs `scripts/fetch_race.py @Red @Blue` and saves the numbers into the artifact's database.

## Quota
The free YouTube API limit is 10,000 units a day. The web app spends about 1 unit per refresh, plus 1 for every 50 videos. It pauses while it's closed, so two phones stay well within the limit.
