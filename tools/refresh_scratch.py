"""Refreshes the artifact's "My Scratch" data from Scratch's public API.

Only public data is read. No password or login is ever used.

Usage:
  python3 -I refresh_scratch.py WORKDIR USERNAME [USERNAME ...]
      Fetches every linked account and prints {"summary", "push", "batches"}:
      the database writes to make (split into batches that fit) and a
      phone-notification message, if anything worth one happened.
  python3 -I refresh_scratch.py --commit WORKDIR BATCH_NUMBER
      Call after a batch was written, so the next run knows the versions.
  python3 -I refresh_scratch.py --done WORKDIR
      Call after every batch was written: saves the new state.

Database documents:
  accounts/<name>                profile, followers, projects, own picture
  accounts/<name>/avatars/<n>    followers' pictures, 40 per document
  accounts/<name>/thumbs/<n>     project thumbnails, 20 per document
  scratch/notifications          the latest 100 notifications
  scratch/status                 when the last check happened
(scratch/accounts, the list of linked usernames, is written by the page.)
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
from io import BytesIO

API = "https://api.scratch.mit.edu"
CDN = "https://cdn2.scratch.mit.edu/get_image/project/{}_480x360.png"
UA = {"User-Agent": "scratch-tutorials-profile/1.0"}
CAP = 2000                 # most followers / following to read
AVATARS_PER_DOC = 40
MAX_AVATARS = 200          # pictures only for the newest 200 followers
THUMBS_PER_DOC = 20
NEW_DAYS = 7               # how long someone stays a "new follower"
PIC_MAX_AGE = 6 * 3600     # re-download pictures after 6 hours
MAX_NOTES = 100
BATCH_BYTES = 900_000      # stay under the 1 MiB batch limit
BATCH_WRITES = 45          # and under 50 writes per batch


# ---------- downloading ----------

def get_json(path):
    with urllib.request.urlopen(urllib.request.Request(API + path, headers=UA), timeout=30) as r:
        return json.load(r)


def get_picture(url, size, jpeg=False):
    """Download a picture, shrink it, and return it as a data: URL."""
    from PIL import Image  # Pillow
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
        data = r.read(3_000_000)
    img = Image.open(BytesIO(data))
    img.seek(0)  # first frame of animated pictures
    buf = BytesIO()
    if jpeg:
        img.convert("RGB").resize(size, Image.LANCZOS).save(buf, "JPEG", quality=72, optimize=True)
        kind = "jpeg"
    else:
        img.convert("RGBA").resize(size, Image.LANCZOS).save(buf, "PNG", optimize=True)
        kind = "png"
    return f"data:image/{kind};base64," + base64.b64encode(buf.getvalue()).decode()


def cached_picture(work, key, url, size, jpeg=False, stamp="", quick=False):
    """Re-download a picture only when it's old (or `stamp` changed).
    quick=True never downloads: it only uses pictures we already have."""
    path = os.path.join(work, "pics", hashlib.sha1(key.encode()).hexdigest() + ".json")
    old = load(path, None)
    if quick:
        return (old or {}).get("uri") or None
    if old and old.get("stamp") == stamp and time.time() - old.get("t", 0) < PIC_MAX_AGE:
        return old.get("uri") or None
    try:
        uri = get_picture(url, size, jpeg)
    except Exception:
        uri = (old or {}).get("uri", "")
    save(path, {"uri": uri, "t": time.time(), "stamp": stamp})
    return uri or None


def paged(path, cap):
    items, offset = [], 0
    while offset < cap:
        page = get_json(f"{path}?limit=40&offset={offset}")
        items.extend(page)
        if len(page) < 40:
            return items, False
        offset += 40
    return items[:cap], True


# ---------- files ----------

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


def digest(data):
    return hashlib.sha1(json.dumps(data, sort_keys=True).encode()).hexdigest()


# ---------- one account ----------

def fetch_account(work, username, prev, now, notes):
    # A brand-new account is shown as fast as possible: profile, followers and
    # projects now, followers' pictures and project thumbnails on the next check.
    quick = not prev
    u = urllib.parse.quote(username)
    user = get_json(f"/users/{u}")
    followers, f_capped = paged(f"/users/{u}/followers", CAP)
    following, g_capped = paged(f"/users/{u}/following", CAP)
    projects, _ = paged(f"/users/{u}/projects", 1000)
    name = user["username"]
    names = [x["username"] for x in followers]
    events = []

    # New followers stay "new" for a week.
    recent = [r for r in prev.get("newFollowers", []) if isinstance(r, dict)]
    if prev:
        old = {n.lower() for n in prev.get("followers", [])}
        known = {r["name"].lower() for r in recent}
        for n in names:
            if n.lower() not in old and n.lower() not in known:
                recent.insert(0, {"name": n, "at": now})
                events.append({"type": "follower", "account": name, "name": n,
                               "text": f"{n} started following {name}"})
        now_set = {n.lower() for n in names}
        if not f_capped:
            for n in prev.get("followers", []):
                if n.lower() not in now_set:
                    events.append({"type": "unfollow", "account": name, "name": n,
                                   "text": f"{n} unfollowed {name}"})
    cutoff = (datetime.now(timezone.utc) - timedelta(days=NEW_DAYS)).isoformat()[:19]
    current = {n.lower() for n in names}
    recent = [r for r in recent if r["at"] >= cutoff and r["name"].lower() in current][:50]

    plist = [{
        "id": p["id"],
        "title": p.get("title", ""),
        "views": p.get("stats", {}).get("views", 0),
        "loves": p.get("stats", {}).get("loves", 0),
        "favorites": p.get("stats", {}).get("favorites", 0),
        "remixes": p.get("stats", {}).get("remixes", 0),
        "shared": p.get("history", {}).get("shared"),
        "modified": p.get("history", {}).get("modified"),
    } for p in projects]

    # Project events: new projects, new loves, new favorites.
    if prev:
        old_projects = {p["id"]: p for p in prev.get("projects", [])}
        for p in plist:
            o = old_projects.get(p["id"])
            if not o:
                events.append({"type": "project", "account": name, "projectId": p["id"],
                               "text": f"{name} shared a new project: {p['title']}"})
                continue
            for field, word in (("loves", "love"), ("favorites", "favorite")):
                gained = p[field] - o.get(field, 0)
                if gained > 0:
                    events.append({"type": field, "account": name, "projectId": p["id"],
                                   "text": f"{p['title']} got {gained} new {word}{'s' if gained > 1 else ''}"})

    try:
        me = get_picture(user["profile"]["images"]["90x90"], (90, 90))
    except Exception:
        me = prev.get("avatar")

    profile = {
        "username": name,
        "avatar": me,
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
        "projects": plist,
    }

    # Followers' pictures and project thumbnails, a few per document.
    by_name = {x["username"]: x for x in followers}
    avatar_docs = []
    with_pics = names[:MAX_AVATARS]
    for i in range(0, len(with_pics), AVATARS_PER_DOC):
        pics = {}
        for n in with_pics[i:i + AVATARS_PER_DOC]:
            url = by_name[n].get("profile", {}).get("images", {}).get("32x32")
            pic = cached_picture(work, "u:" + n.lower(), url, (32, 32), quick=quick) if url else None
            if pic:
                pics[n] = pic
        avatar_docs.append({"pictures": pics})
    thumb_docs = []
    for i in range(0, len(plist), THUMBS_PER_DOC):
        pics = {}
        for p in plist[i:i + THUMBS_PER_DOC]:
            pic = cached_picture(work, f"p:{p['id']}", CDN.format(p["id"]), (160, 120),
                                 jpeg=True, stamp=str(p.get("modified")), quick=quick)
            if pic:
                pics[str(p["id"])] = pic
        thumb_docs.append({"pictures": pics})

    for e in events:
        notes.append(e)
    return profile, avatar_docs, thumb_docs, events


# ---------- the whole refresh ----------

def refresh(work, usernames):
    for d in ("pics", "state", "out"):
        os.makedirs(os.path.join(work, d), exist_ok=True)
    out = os.path.join(work, "out")
    for f in os.listdir(out):
        os.remove(os.path.join(out, f))

    versions = load(os.path.join(work, "versions.json"), {})
    hashes = load(os.path.join(work, "hashes.json"), {})
    notifications = load(os.path.join(work, "notifications.json"), {"items": []})
    now = now_iso()
    writes, new_hashes, events, lines, new_states = [], {}, [], [], {}

    def put(collection, doc_id, data):
        key = f"{collection}/{doc_id}"
        h = digest(data)
        new_hashes[key] = h
        if hashes.get(key) == h:
            return
        path = os.path.join(out, key.replace("/", "__") + ".json")
        save(path, data)
        entry = {"op": "set", "collection": collection, "doc_id": doc_id, "file_path": path}
        if key in versions:
            entry["if_version"] = versions[key]
        writes.append(entry)

    seen = set()
    for username in usernames:
        low = username.lower()
        if low in seen:
            continue
        seen.add(low)
        prev = load(os.path.join(work, "state", low + ".json"), {})
        try:
            profile, avatar_docs, thumb_docs, ev = fetch_account(work, username, prev, now, events)
        except Exception as err:  # e.g. a username that doesn't exist
            lines.append(f"{username}: could not load ({err})")
            put("accounts", low, {"username": username, "error": "not_found", "checkedAt": now})
            continue
        new_states[low] = profile
        put("accounts", low, profile)
        for i, doc in enumerate(avatar_docs):
            put(f"accounts/{low}/avatars", str(i), doc)
        for i, doc in enumerate(thumb_docs):
            put(f"accounts/{low}/thumbs", str(i), doc)
        lines.append(f"{profile['username']}: {profile['followerCount']} followers, "
                     f"{len(profile['projects'])} projects, {len(ev)} new events")

    # Remove documents of extra chunks or unlinked accounts.
    for key, v in versions.items():
        if key in new_hashes or key.startswith("scratch/"):
            continue
        collection, doc_id = key.rsplit("/", 1)
        writes.append({"op": "delete", "collection": collection, "doc_id": doc_id, "if_version": v})

    if events:
        for e in events:
            e["at"] = now
            e["id"] = hashlib.sha1((now + e["text"]).encode()).hexdigest()[:12]
        notifications["items"] = (list(reversed(events)) + notifications["items"])[:MAX_NOTES]
    put("scratch", "notifications", notifications)
    put("scratch", "status", {"checkedAt": now, "everyMinutes": 1, "accounts": sorted(seen)})

    # Split into batches that fit.
    batches, current, size = [], [], 0
    for w in writes:
        s = os.path.getsize(w["file_path"]) if "file_path" in w else 100
        if current and (size + s > BATCH_BYTES or len(current) >= BATCH_WRITES):
            batches.append(current)
            current, size = [], 0
        current.append(w)
        size += s
    if current:
        batches.append(current)

    # One phone notification for followers, loves and favorites.
    push = ""
    follows = [e for e in events if e["type"] == "follower"]
    loves = sum(1 for e in events if e["type"] in ("loves", "favorites"))
    if follows or loves:
        parts = []
        if follows:
            who = ", ".join(e["name"] for e in follows[:3]) + (" and more" if len(follows) > 3 else "")
            parts.append(f"New Scratch follower{'s' if len(follows) > 1 else ''}: {who}")
        if loves:
            parts.append(f"{loves} project{'s' if loves > 1 else ''} got new loves or favorites")
        push = " · ".join(parts)[:190]

    save(os.path.join(work, "pending.json"), {
        "batches": batches, "hashes": new_hashes, "states": new_states, "notifications": notifications,
    })
    print(json.dumps({"summary": "; ".join(lines) or "no accounts linked", "push": push, "batches": batches}))


def commit(work, n):
    pending = load(os.path.join(work, "pending.json"), {})
    versions = load(os.path.join(work, "versions.json"), {})
    for w in pending["batches"][n]:
        key = f"{w['collection']}/{w['doc_id']}"
        if w["op"] == "delete":
            versions.pop(key, None)
        else:
            versions[key] = versions.get(key, 0) + 1
    save(os.path.join(work, "versions.json"), versions)
    print("committed batch", n)


def done(work):
    pending = load(os.path.join(work, "pending.json"), {})
    save(os.path.join(work, "hashes.json"), pending["hashes"])
    save(os.path.join(work, "notifications.json"), pending["notifications"])
    for low, state in pending["states"].items():
        save(os.path.join(work, "state", low + ".json"), state)
    print("saved state for", ", ".join(pending["states"]) or "no accounts")


if sys.argv[1] == "--commit":
    commit(sys.argv[2], int(sys.argv[3]))
elif sys.argv[1] == "--done":
    done(sys.argv[2])
else:
    refresh(sys.argv[1], sys.argv[2:])
