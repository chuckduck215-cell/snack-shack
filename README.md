# Subscriber Race (Team Red vs Team Blue)

A Claude artifact that shows a YouTube points race between **Team Red** (@TeamRedForTheWinYT) and **Team Blue** (Calvin).

**Points:** view = 1 · like = 5 · comment = 10 · subscriber = 50. Likes and comments are added up across every public video.

## How it works
- `race.html` is the artifact page. It reads the scores from the artifact's built-in database, `race/latest` and `hist/<YYYY-MM>`, and updates live when new numbers arrive.
- An hourly Claude scheduled task runs `scripts/fetch_race.py @Red @Blue`, which calls the YouTube Data API v3 and prints JSON. The task then writes that JSON into the artifact's database.
- The API key is stored as a network secret in the Claude cloud environment for `www.googleapis.com`. It's never written into the page or this repo.

## Quota
A run costs about 1 unit per channel, plus 2 for every 50 videos. Running hourly uses well under 1% of the free 10,000 daily units.
