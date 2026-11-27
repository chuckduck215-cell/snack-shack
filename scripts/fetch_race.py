#!/usr/bin/env python3
"""Fetch both teams' YouTube stats and print the race scores as JSON.

Usage: python3 scripts/fetch_race.py @RedHandle @BlueHandle

The API key is sent in the X-Goog-Api-Key header. In the Claude cloud
environment the network proxy fills in the real key that was saved with
the secure credential form, so the value here is only a placeholder.
To run it anywhere else, set YT_API_KEY.
"""
import json, os, sys, time, urllib.error, urllib.parse, urllib.request

API = "https://www.googleapis.com/youtube/v3/"
KEY = os.environ.get("YT_API_KEY", "injected-by-proxy")
POINTS = {"views": 1, "likes": 5, "comments": 10, "subs": 125}


def yt(path, **params):
    req = urllib.request.Request(API + path + "?" + urllib.parse.urlencode(params),
                                 headers={"X-Goog-Api-Key": KEY})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        if e.code == 404 and path == "playlistItems":
            return {"items": []}  # channel has no uploads yet
        sys.exit(f"YouTube API error {e.code} on {path}: {e.read().decode()[:500]}")


def team(handle):
    handle = "@" + handle.strip().lstrip("@")
    r = yt("channels", part="snippet,statistics,contentDetails", forHandle=handle)
    if not r.get("items"):
        sys.exit(f"No YouTube channel found for {handle}")
    c = r["items"][0]
    ids, token = [], None
    while True:
        p = {"part": "contentDetails", "maxResults": 50,
             "playlistId": c["contentDetails"]["relatedPlaylists"]["uploads"]}
        if token:
            p["pageToken"] = token
        page = yt("playlistItems", **p)
        ids += [i["contentDetails"]["videoId"] for i in page.get("items", [])]
        token = page.get("nextPageToken")
        if not token:
            break
    likes = comments = 0
    for i in range(0, len(ids), 50):
        for v in yt("videos", part="statistics", id=",".join(ids[i:i + 50])).get("items", []):
            likes += int(v["statistics"].get("likeCount", 0))       # hidden likes -> 0
            comments += int(v["statistics"].get("commentCount", 0))  # comments off -> 0
    s = c["statistics"]
    d = {"handle": handle, "title": c["snippet"]["title"], "videos": len(ids),
         "hiddenSubs": bool(s.get("hiddenSubscriberCount")),
         "subs": int(s.get("subscriberCount", 0)), "views": int(s.get("viewCount", 0)),
         "likes": likes, "comments": comments}
    d["points"] = sum(d[k] * POINTS[k] for k in POINTS)
    return d


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    now = int(time.time() * 1000)
    red, blue = team(sys.argv[1]), team(sys.argv[2])
    print(json.dumps({
        "latest": {"t": now, "red": red, "blue": blue},
        "hist_doc": "hist/" + time.strftime("%Y-%m", time.gmtime(now / 1000)),
        "point": {"t": now, "r": red["points"], "b": blue["points"]},
    }, indent=2))
