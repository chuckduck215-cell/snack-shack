"""Refreshes the artifact's "My Scratch" data from Scratch's public API.

Only public data is read. No password or login is ever used.

Usage:
  python3 -I refresh_scratch.py USERNAME WORKDIR          fetch, then print the writes to make
  python3 -I refresh_scratch.py --commit WORKDIR          after the writes succeed, remember them

Files in WORKDIR:
  state.json        the last profile that was saved (to spot new followers)
  versions.json     the database version of each document we wrote
  avatars/          downloaded profile pictures, so we don't re-download them every time
  out/              the documents to write this time

Database documents:
  scratch/profile          the profile, followers, projects and your own picture
  scratch/status           when the last check happened (written every time)
  scratch-avatars/<n>      followers' pictures, 40 per document
"""
import base64
import hashlib
import json
import os
import sys
import time
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone

API = "https://api.scratch.mit.edu"
CAP = 2000            # most followers / following to read
PER_DOC = 40          # follower pictures per database document
NEW_DAYS = 7          # how long someone stays a "new follower"
AVATAR_MAX_AGE = 6 * 3600  # re-download a follower's picture after 6 hours


def get_json(path):
    req = urllib.request.Request(API + path, headers={"User-Agent": "scratch-tutorials-profile/1.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def get_image(url, size):
    """Download a picture, shrink it to a small still PNG, and return it as a data: URL."""
    from io import BytesIO
    from PIL import Image  # Pillow
    req = urllib.request.Request(url, headers={"User-Agent": "scratch-tutorials-profile/1.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        data = r.read(2_000_000)
    img = Image.open(BytesIO(data))
    img.seek(0)                       # first frame of animated pictures
    img = img.convert("RGBA").resize((size, size), Image.LANCZOS)
    buf = BytesIO()
    img.save(buf, "PNG", optimize=True)
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()


def paged(path, cap):
    items, offset = [], 0
    while offset < cap:
        page = get_json(f"{path}?limit=40&offset={offset}")
        items.extend(page)
        if len(page) < 40:
            return items, False
        offset += 40
    return items[:cap], True


def load(path, default):
    try:
        with open(path) as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def save(path, data):
    with open(path, "w") as f:
        json.dump(data, f)


def now_iso():
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def cached_avatar(work, name, url, force=False):
    """Return a follower's picture, re-downloading it only when it's old."""
    safe = hashlib.sha1(name.lower().encode()).hexdigest()
    path = os.path.join(work, "avatars", safe + ".txt")
    if not force and os.path.exists(path) and time.time() - os.path.getmtime(path) < AVATAR_MAX_AGE:
        with open(path) as f:
            return f.read() or None
    try:
        uri = get_image(url, 32) or ""
    except Exception:
        uri = ""
    with open(path, "w") as f:
        f.write(uri)
    return uri or None


def refresh(username, work):
    os.makedirs(os.path.join(work, "avatars"), exist_ok=True)
    out = os.path.join(work, "out")
    os.makedirs(out, exist_ok=True)
    for f in os.listdir(out):
        os.remove(os.path.join(out, f))

    prev = load(os.path.join(work, "state.json"), {})
    if str(prev.get("username", "")).lower() != username.lower():
        prev = {}
    versions = load(os.path.join(work, "versions.json"), {})

    u = urllib.parse.quote(username)
    user = get_json(f"/users/{u}")
    followers, f_capped = paged(f"/users/{u}/followers", CAP)
    following, g_capped = paged(f"/users/{u}/following", CAP)
    projects, _ = paged(f"/users/{u}/projects", 1000)
    now = now_iso()

    names = [x["username"] for x in followers]

    # New followers: anyone not in the last list. They stay "new" for a week.
    recent = []
    for item in prev.get("newFollowers", []):
        if isinstance(item, dict):
            recent.append(item)
    cutoff = (datetime.now(timezone.utc) - timedelta(days=NEW_DAYS)).isoformat()
    if prev:
        old = {n.lower() for n in prev.get("followers", [])}
        known = {r["name"].lower() for r in recent}
        for n in names:
            if n.lower() not in old and n.lower() not in known:
                recent.insert(0, {"name": n, "at": now})
    current = {n.lower() for n in names}
    recent = [r for r in recent if r["at"] >= cutoff[:19] and r["name"].lower() in current][:50]

    try:
        my_avatar = get_image(user["profile"]["images"]["90x90"], 90)
    except Exception:
        my_avatar = prev.get("avatar")

    profile = {
        "username": user["username"],
        "avatar": my_avatar,
        "joined": user.get("history", {}).get("joined"),
        "country": user.get("profile", {}).get("country", ""),
        "bio": user.get("profile", {}).get("bio", ""),
        "status": user.get("profile", {}).get("status", ""),
        "followerCount": len(names),
        "followerCountCapped": f_capped,
        "followingCount": len(following),
        "followingCountCapped": g_capped,
        "followers": names,
        "newFollowers": recent,
        "trackingSince": prev.get("trackingSince") or prev.get("fetchedAt") or now,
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
    }

    writes = []

    def add(collection, doc_id, data):
        key = f"{collection}/{doc_id}"
        path = os.path.join(out, key.replace("/", "__") + ".json")
        save(path, data)
        entry = {"op": "set", "collection": collection, "doc_id": doc_id, "file_path": path}
        if key in versions:
            entry["if_version"] = versions[key]
        writes.append(entry)

    # The profile is only rewritten when something in it changed.
    changed = {k: v for k, v in profile.items()} != {k: prev.get(k) for k in profile}
    if changed:
        profile["updatedAt"] = now
        add("scratch", "profile", profile)
    else:
        profile["updatedAt"] = prev.get("updatedAt", now)

    # Followers' pictures, 40 per document; only changed documents are rewritten.
    by_name = {x["username"]: x for x in followers}
    chunks = []
    for i in range(0, len(names), PER_DOC):
        pics = {}
        for n in names[i:i + PER_DOC]:
            url = by_name[n].get("profile", {}).get("images", {}).get("32x32")
            pic = cached_avatar(work, n, url) if url else None
            if pic:
                pics[n] = pic
        chunks.append({"pictures": pics})
    old_hashes = prev.get("_avatarHashes", [])
    hashes = []
    for i, chunk in enumerate(chunks):
        h = hashlib.sha1(json.dumps(chunk, sort_keys=True).encode()).hexdigest()
        hashes.append(h)
        if i >= len(old_hashes) or old_hashes[i] != h:
            add("scratch-avatars", str(i), chunk)
    for i in range(len(chunks), len(old_hashes)):
        key = f"scratch-avatars/{i}"
        if key in versions:
            writes.append({"op": "delete", "collection": "scratch-avatars", "doc_id": str(i), "if_version": versions[key]})

    # A small "last checked" note, every time.
    add("scratch", "status", {"checkedAt": now, "everyMinutes": 1})

    profile["_avatarHashes"] = hashes
    save(os.path.join(work, "pending_state.json"), profile)
    save(os.path.join(work, "pending_writes.json"), writes)
    print(json.dumps({
        "summary": f"{profile['username']}: {len(names)}{'+' if f_capped else ''} followers, "
                   f"{len(following)} following, {len(projects)} projects, "
                   f"{len(recent)} new this week, profile changed: {changed}",
        "writes": writes,
    }))


def commit(work):
    """Call after the batch write succeeded: remember versions and the new state."""
    versions = load(os.path.join(work, "versions.json"), {})
    for w in load(os.path.join(work, "pending_writes.json"), []):
        key = f"{w['collection']}/{w['doc_id']}"
        if w["op"] == "delete":
            versions.pop(key, None)
        else:
            versions[key] = versions.get(key, 0) + 1
    save(os.path.join(work, "versions.json"), versions)
    state = load(os.path.join(work, "pending_state.json"), None)
    if state:
        save(os.path.join(work, "state.json"), state)
    print("committed", versions)


if sys.argv[1] == "--commit":
    commit(sys.argv[2])
else:
    refresh(sys.argv[1], sys.argv[2])
