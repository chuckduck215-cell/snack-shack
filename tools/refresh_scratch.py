"""Builds the scratch/profile snapshot from Scratch's public API.

Usage: python3 -I refresh_scratch.py USERNAME OUT.json [PREVIOUS.json]
Only public data is read. No password or login is used.
"""
import json
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timezone

API = "https://api.scratch.mit.edu"
CAP = 2000  # most followers / following to read


def get(path):
    req = urllib.request.Request(API + path, headers={"User-Agent": "scratch-tutorials-profile/1.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def paged(path, cap):
    items, offset = [], 0
    while offset < cap:
        page = get(f"{path}?limit=40&offset={offset}")
        items.extend(page)
        if len(page) < 40:
            return items, False
        offset += 40
    return items[:cap], True


def main():
    username, out = sys.argv[1], sys.argv[2]
    prev = {}
    if len(sys.argv) > 3:
        try:
            with open(sys.argv[3]) as f:
                prev = json.load(f)
        except (OSError, ValueError):
            prev = {}
        if str(prev.get("username", "")).lower() != username.lower():
            prev = {}

    u = urllib.parse.quote(username)
    user = get(f"/users/{u}")
    followers, f_capped = paged(f"/users/{u}/followers", CAP)
    following, g_capped = paged(f"/users/{u}/following", CAP)
    projects, _ = paged(f"/users/{u}/projects", 1000)

    names = [x["username"] for x in followers]
    new = []
    if prev:
        old = {n.lower() for n in prev.get("followers", [])}
        new = [n for n in names if n.lower() not in old]

    now = datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
    history = (prev.get("history") or []) + [{"date": now, "followers": len(names)}]

    snap = {
        "username": user["username"],
        "fetchedAt": now,
        "previousFetchedAt": prev.get("fetchedAt"),
        "joined": user.get("history", {}).get("joined"),
        "country": user.get("profile", {}).get("country", ""),
        "bio": user.get("profile", {}).get("bio", ""),
        "status": user.get("profile", {}).get("status", ""),
        "followerCount": len(names),
        "followerCountCapped": f_capped,
        "followingCount": len(following),
        "followingCountCapped": g_capped,
        "followers": names,
        "newFollowers": new,
        "projects": [
            {
                "id": p["id"],
                "title": p.get("title", ""),
                "views": p.get("stats", {}).get("views", 0),
                "loves": p.get("stats", {}).get("loves", 0),
                "favorites": p.get("stats", {}).get("favorites", 0),
                "remixes": p.get("stats", {}).get("remixes", 0),
                "shared": p.get("history", {}).get("shared"),
            }
            for p in projects
        ],
        "history": history[-60:],
    }
    with open(out, "w") as f:
        json.dump(snap, f)
    print(f"{snap['username']}: {len(names)}{'+' if f_capped else ''} followers, "
          f"{len(following)} following, {len(projects)} projects, {len(new)} new followers")


main()
