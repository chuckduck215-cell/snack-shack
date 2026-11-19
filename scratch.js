// scratch.js — the "My Scratch" page: linked accounts, followers, projects
// and notifications.
//
// SAFETY: this page only ever asks for Scratch USERNAMES. Never a password.
// Scratch profiles, followers and projects are public, so a username is enough.
//
// How the data gets here:
//   - The linked usernames are saved in the artifact's database ("scratch/accounts").
//   - Scratch doesn't let other websites load its data, so Claude checks Scratch
//     every minute and saves what it finds:
//       accounts/<name>               profile, followers, projects
//       accounts/<name>/avatars/...   followers' pictures
//       accounts/<name>/thumbs/...    project thumbnails
//       scratch/notifications         new followers, loves, favorites, projects
//       scratch/status                when Claude last checked
//   - Without a database (the plain website version) usernames are kept in
//     this browser and you get links to the profiles on Scratch.

const MAX_ACCOUNTS = 5;
const REFRESH_ASK = "Refresh my Scratch profile every minute";

let scratchDb = null;            // the artifact database, or null
let scratchCanWrite = true;      // can this viewer change the linked accounts?
let scratchLoading = true;       // still waiting for the database?
let accounts = [];               // linked usernames
let activeAccount = "";          // the tab being shown
let showingAddForm = false;      // is the "+ Add account" tab open?
let profiles = {};               // lowercase name -> profile Claude saved
let followerPics = {};           // lowercase name -> {username: picture}
let projectThumbs = {};          // lowercase name -> {projectId: picture}
let accountWatchers = {};        // lowercase name -> functions that stop listening
let notifications = [];          // newest first
let notesLoaded = false;
let checkedAt = null;
let showAllFollowers = false;
let showAllNotes = false;
let projectSort = "newest";
let scratchError = "";
let scratchComments = null;      // lets the Refresh button send a message to Claude
let refreshing = false;          // waiting for Claude to finish a refresh?
let refreshAskedAt = null;       // the "last checked" time when the button was pressed
let refreshNote = "";            // a short message under the Refresh button
let refreshTimer = null;

// ---------- Small helpers ----------

// Usernames, bios and project titles come from Scratch, so we escape them
// before putting them on the page.
function esc(text) {
  return String(text ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

function niceNumber(n) {
  return Number(n || 0).toLocaleString("en-US");
}

// Big numbers get shortened so they fit: 193745693 -> "193.7M".
function shortNumber(n) {
  n = Number(n || 0);
  if (n < 100000) return niceNumber(n);
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n);
}

function niceDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function timeAgo(iso) {
  if (!iso) return "never";
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return minutes + " min ago";
  const hours = Math.round(minutes / 60);
  if (hours < 24) return hours + (hours === 1 ? " hour ago" : " hours ago");
  const days = Math.round(hours / 24);
  return days + (days === 1 ? " day ago" : " days ago");
}

// Only pictures Claude saved as data: images are shown.
function isPicture(src) {
  return typeof src === "string" && /^data:image\/(png|jpeg|gif);base64,[A-Za-z0-9+/=]+$/.test(src);
}

// Someone's profile picture, or a colorful circle with their first letter.
function avatar(name, size, src) {
  if (isPicture(src)) {
    return `<img class="avatar" src="${src}" alt="" width="${size}" height="${size}" style="width:${size}px;height:${size}px">`;
  }
  const colors = ["#4c97ff", "#9966ff", "#ff5fa2", "#ff9f1a", "#2bb673", "#5cb1d6", "#e8455d"];
  let sum = 0;
  for (const ch of name) sum += ch.charCodeAt(0);
  const color = colors[sum % colors.length];
  return `<span class="avatar" style="background:${color};width:${size}px;height:${size}px;font-size:${size * 0.45}px">${esc(name.charAt(0).toUpperCase())}</span>`;
}

function profileUrl(name) {
  return "https://scratch.mit.edu/users/" + encodeURIComponent(name) + "/";
}

function projectUrl(id) {
  return "https://scratch.mit.edu/projects/" + encodeURIComponent(id) + "/";
}

// Scratch usernames are 3-20 letters, numbers, - or _.
function isValidUsername(name) {
  return typeof name === "string" && /^[A-Za-z0-9_-]{3,20}$/.test(name);
}

// Per-browser conveniences (which tab is open, which notifications you've seen).
function remember(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
}
function recall(key, fallback) {
  try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
}

// ---------- Linked accounts ----------

async function saveAccounts(list) {
  accounts = list;
  remember("scratchAccounts", list);
  if (scratchDb) watchAccounts();
  renderScratch();
  if (scratchDb && scratchCanWrite) {
    try {
      await scratchDb.doc("scratch/accounts").set({ usernames: list, updatedAt: new Date().toISOString() });
    } catch (e) {
      scratchCanWrite = false;
      scratchError = "Your accounts are saved in this browser only, so Claude can't see them.";
      renderScratch();
    }
  }
}

function addAccount(name) {
  name = name.trim().replace(/^@/, "");
  if (!isValidUsername(name)) {
    scratchError = "That doesn't look like a Scratch username. Usernames are 3 to 20 letters, numbers, - or _.";
  } else if (accounts.some((a) => a.toLowerCase() === name.toLowerCase())) {
    scratchError = name + " is already linked.";
  } else if (accounts.length >= MAX_ACCOUNTS) {
    scratchError = "You can link up to " + MAX_ACCOUNTS + " accounts.";
  } else {
    scratchError = "";
    showingAddForm = false;
    activeAccount = name;
    remember("scratchActive", name);
    saveAccounts([...accounts, name]);
    return;
  }
  renderScratch();
}

function removeAccount(name) {
  activeAccount = "";
  saveAccounts(accounts.filter((a) => a.toLowerCase() !== name.toLowerCase()));
}

// ---------- Notifications ----------

function lastSeenNote() {
  return recall("scratchNotesSeen", "");
}

function unreadCount() {
  const seen = lastSeenNote();
  return notifications.filter((n) => String(n.at) > seen).length;
}

function markAllRead() {
  if (notifications.length) remember("scratchNotesSeen", notifications[0].at);
  renderScratch();
}

function updateBadge() {
  const n = unreadCount();
  const badge = $("scratch-badge");
  if (badge) {
    badge.textContent = n > 99 ? "99+" : String(n);
    badge.hidden = n === 0;
  }
  document.title = (n ? `(${n}) ` : "") + "Scratch Game Tutorials";
}

const noteIcons = { follower: "👤", unfollow: "👋", loves: "❤️", favorites: "⭐", project: "🎮" };

// A pop-up in the corner when something new happens while the page is open.
function showToast(note) {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.setAttribute("role", "status");
  toast.textContent = (noteIcons[note.type] || "🔔") + " " + note.text;
  $("toasts").appendChild(toast);
  setTimeout(() => toast.remove(), 7000);
}

function noteText(n) {
  const text = String(n.text || "");
  if ((n.type === "follower" || n.type === "unfollow") && n.name && text.startsWith(n.name)) {
    return `<a href="${profileUrl(n.name)}" target="_blank" rel="noopener">${esc(n.name)}</a>${esc(text.slice(n.name.length))}`;
  }
  if (n.projectId) return `<a href="${projectUrl(n.projectId)}" target="_blank" rel="noopener">${esc(text)}</a>`;
  return esc(text);
}

function notificationsPanel() {
  if (!notifications.length) {
    return `<div class="step-box notes"><h3>🔔 Notifications</h3><p class="muted">Nothing yet. New followers, loves, favorites and projects will show up here.</p></div>`;
  }
  const seen = lastSeenNote();
  const unread = unreadCount();
  const list = showAllNotes ? notifications : notifications.slice(0, 8);
  return `
    <div class="step-box notes">
      <div class="notes-top">
        <h3>🔔 Notifications ${unread ? `<span class="count hot">${unread} new</span>` : ""}</h3>
        ${unread ? `<button id="mark-read" class="plain-button">Mark all as read</button>` : ""}
      </div>
      <ul class="note-list">${list.map((n) => `
        <li class="${String(n.at) > seen ? "unread" : ""}">
          <span class="note-icon">${noteIcons[n.type] || "🔔"}</span>
          <span class="note-text">${noteText(n)}</span>
          <span class="note-time" data-ago="${esc(n.at)}">${esc(timeAgo(n.at))}</span>
        </li>`).join("")}</ul>
      ${notifications.length > 8 ? `<button id="more-notes" class="plain-button">${showAllNotes ? "Show fewer" : "Show all " + notifications.length}</button>` : ""}
    </div>`;
}

// ---------- Drawing the page ----------

// Which account's tab is open (null = the "+ Add account" form).
function currentAccount() {
  if (showingAddForm || !accounts.length) return null;
  return accounts.find((a) => a.toLowerCase() === String(activeAccount).toLowerCase()) || accounts[0];
}

function renderScratch() {
  const box = $("scratch-content");
  if (!box) return;
  updateBadge();

  if (scratchLoading && scratchDb) {
    box.innerHTML = `<p class="muted">Loading…</p>`;
    return;
  }

  // Keep what's typed in the username box when the page redraws.
  const typing = $("scratch-username");
  const typed = typing ? typing.value : "";
  const hadFocus = typing && document.activeElement === typing;

  const active = currentAccount();
  let body;
  if (!active) body = linkForm();
  else {
    const p = profiles[active.toLowerCase()];
    if (p && p.error) body = notFound(active);
    else if (p && p.followers) body = fullProfile(active, p);
    else body = waitingForData(active);
  }

  box.innerHTML = `
    ${scratchDb && accounts.length ? notificationsPanel() : ""}
    ${accounts.length ? accountTabs(active) : ""}
    ${body}`;

  const input = $("scratch-username");
  if (input && typed) input.value = typed;
  if (input && hadFocus) input.focus();

  // Hook up the buttons we just drew.
  const on = (id, fn) => { const el = $(id); if (el) el.addEventListener("click", fn); };
  on("unlink-button", () => removeAccount(active));
  on("copy-ask", copyAsk);
  on("refresh-now", refreshNow);
  on("mark-read", markAllRead);
  on("more-notes", () => { showAllNotes = !showAllNotes; renderScratch(); });
  on("more-followers", () => { showAllFollowers = !showAllFollowers; renderScratch(); });
  for (const b of box.querySelectorAll("[data-sort]")) {
    b.addEventListener("click", () => { projectSort = b.dataset.sort; renderScratch(); });
  }
  for (const b of box.querySelectorAll("[data-account]")) {
    b.addEventListener("click", () => {
      showingAddForm = b.dataset.account === "";
      if (!showingAddForm) {
        activeAccount = b.dataset.account;
        remember("scratchActive", activeAccount);
      }
      showAllFollowers = false;
      scratchError = "";
      renderScratch();
    });
  }
  const form = $("link-form");
  if (form) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      addAccount($("scratch-username").value);
    });
  }
}

function accountTabs(active) {
  return `
    <div class="account-tabs" role="tablist">
      ${accounts.map((a) => {
        const p = profiles[a.toLowerCase()];
        const on = !!active && a.toLowerCase() === active.toLowerCase();
        return `<button class="account-tab ${on ? "on" : ""}" role="tab" aria-selected="${on}" data-account="${esc(a)}">${avatar(a, 26, p && p.avatar)}${esc(p && p.username ? p.username : a)}</button>`;
      }).join("")}
      ${accounts.length < MAX_ACCOUNTS ? `<button class="account-tab add ${active ? "" : "on"}" role="tab" aria-selected="${!active}" data-account="">＋ Add account</button>` : ""}
    </div>`;
}

function safetyNote() {
  return `<div class="safety">🔒 <strong>We will never ask for your password.</strong> Scratch profiles are public, so a username is all we need. If anything here ever asks for your Scratch password, don't type it!</div>`;
}

function linkForm() {
  const first = !accounts.length;
  return `
    <div class="step-box link-box">
      <h2>${first ? "Link your Scratch account" : "Add another account"}</h2>
      <p>See followers and projects, and get notified about new followers and loves. You can link up to ${MAX_ACCOUNTS} accounts.</p>
      ${safetyNote()}
      <form id="link-form" class="link-form">
        <label for="scratch-username">Scratch username</label>
        <div class="link-row">
          <input id="scratch-username" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="20" placeholder="e.g. ScratchCat123" ${scratchDb && !scratchCanWrite ? "disabled" : ""}>
          <button type="submit">Link account</button>
        </div>
        ${scratchError ? `<p class="error">${esc(scratchError)}</p>` : ""}
      </form>
    </div>`;
}

function askClaudeBox(intro) {
  return `
    <div class="ask-box">
      <p>${intro}</p>
      <div class="ask-row">
        <code id="ask-text">${REFRESH_ASK}</code>
        <button id="copy-ask" class="small-button">Copy</button>
      </div>
    </div>`;
}

async function copyAsk() {
  const button = $("copy-ask");
  try {
    await navigator.clipboard.writeText(REFRESH_ASK);
    button.textContent = "Copied!";
  } catch (e) {
    // Clipboard blocked: select the text so it can be copied by hand.
    const range = document.createRange();
    range.selectNodeContents($("ask-text"));
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    button.textContent = "Selected";
  }
}

// "in about 40 seconds": Claude checks once a minute after the last check.
function nextCheckText() {
  if (!checkedAt) return "in about a minute";
  const secs = Math.round((new Date(checkedAt).getTime() + 60000 - Date.now()) / 1000);
  return secs > 5 ? "in about " + secs + " seconds" : "any second now";
}

function isLive() {
  return !!checkedAt && Date.now() - new Date(checkedAt).getTime() < 5 * 60000;
}

// "Checked 1 min ago". If Claude hasn't checked in 5 minutes, auto-refresh is off.
function statusLine() {
  const when = checkedAt
    ? `Last checked <span data-ago="${esc(checkedAt)}">${esc(timeAgo(checkedAt))}</span>.`
    : "Not checked yet.";
  return `<div class="refresh-row"><p class="updated">${when}</p>${refreshButton()}</div>`;
}

// ---------- The Refresh button ----------
// Pressing it sends Claude a short message (through the page's comments).
// Claude then checks Scratch and saves what it finds, and the page updates.

function refreshButton() {
  if (!scratchDb) return "";
  return `
    <button id="refresh-now" class="refresh-button" ${refreshing ? "disabled" : ""}>${refreshing ? "⏳ Refreshing…" : "🔄 Refresh now"}</button>
    ${refreshNote ? `<p class="refresh-note">${esc(refreshNote)}</p>` : ""}`;
}

async function refreshNow() {
  if (refreshing) return;
  const button = $("refresh-now");
  if (!scratchComments) {
    refreshNote = "This view can't reach Claude. Ask in your chat: \"" + REFRESH_ASK + "\"";
    renderScratch();
    return;
  }
  let can = "off";
  try { can = await scratchComments.canSendToClaude(); } catch (e) {}
  if (can !== "available") {
    refreshNote = can === "no_session"
      ? "Claude isn't listening right now. Ask in your chat: \"" + REFRESH_ASK + "\""
      : "Refreshing from here isn't available in this view.";
    renderScratch();
    return;
  }
  refreshing = true;
  refreshAskedAt = checkedAt;
  refreshNote = "Claude is checking Scratch. This usually takes under a minute.";
  try {
    const anchor = await scratchComments.anchorFor(button);
    renderScratch();
    await scratchComments.sendToClaude({ anchor, text: "🔄 Refresh my Scratch accounts now" });
    // Give up waiting after 3 minutes.
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
      if (!refreshing) return;
      refreshing = false;
      refreshNote = "Claude hasn't answered yet. Try again in a bit.";
      renderScratch();
    }, 3 * 60000);
  } catch (e) {
    refreshing = false;
    refreshNote = e && e.code === "consent_required"
      ? "Allow the page to send messages to Claude, then press Refresh again."
      : e && e.code === "rate_limited"
        ? "That was a lot of refreshes! Wait a minute and try again."
        : "Couldn't reach Claude. Try again in a moment.";
  }
  renderScratch();
}

// Called when Claude saves a new "last checked" time.
function refreshFinished() {
  if (!refreshing || checkedAt === refreshAskedAt) return;
  refreshing = false;
  clearTimeout(refreshTimer);
  refreshNote = "Updated ✔";
  setTimeout(() => { if (refreshNote === "Updated ✔") { refreshNote = ""; renderScratch(); } }, 5000);
}

function profileHeader(name, p, extra) {
  return `
    <div class="step-box profile-head">
      ${avatar(name, 72, p && p.avatar)}
      <div class="profile-name">
        <h2>${esc(p && p.username ? p.username : name)}</h2>
        ${extra || ""}
      </div>
      <div class="profile-actions">
        <a class="link-button" href="${profileUrl(name)}" target="_blank" rel="noopener">Open on Scratch ↗</a>
        <button id="unlink-button" class="plain-button">Unlink</button>
      </div>
    </div>`;
}

function waitingForData(name) {
  const text = !scratchDb
    ? "This version of the page can't load Scratch data by itself, but you can open the profile on Scratch any time."
    : refreshing
      ? `Loading <strong>${esc(name)}</strong>… Claude is checking Scratch now. Pictures arrive at the next refresh.`
      : `Linked! Press <strong>🔄 Refresh now</strong> to load ${esc(name)}'s followers and projects.`;
  return `
    ${profileHeader(name, null, `<p class="muted">Linked ✔</p>`)}
    <div class="ask-box"><p>${text}</p>${scratchDb ? `<div class="refresh-row">${refreshButton()}</div>` : ""}</div>
    ${scratchError ? `<p class="error">${esc(scratchError)}</p>` : ""}
    ${safetyNote()}`;
}

function notFound(name) {
  return `
    ${profileHeader(name, null, `<p class="error">Couldn't find this account on Scratch.</p>`)}
    <div class="ask-box"><p>Check the spelling. If it's wrong, press Unlink and add it again.</p></div>`;
}

function fullProfile(name, p) {
  const low = name.toLowerCase();
  const pics = followerPics[low] || {};
  const thumbs = projectThumbs[low] || {};
  const joined = p.joined ? "Joined " + niceDate(p.joined) : "";
  const meta = [joined, p.country].filter(Boolean).map(esc).join(" · ");
  const recent = (p.newFollowers || []).filter((x) => x && typeof x === "object");
  const newSet = new Set(recent.map((x) => String(x.name).toLowerCase()));
  const projects = [...(p.projects || [])];
  const totalViews = projects.reduce((s, x) => s + (x.views || 0), 0);
  const totalLoves = projects.reduce((s, x) => s + (x.loves || 0), 0);

  if (projectSort === "views") projects.sort((a, b) => b.views - a.views);
  else if (projectSort === "loves") projects.sort((a, b) => b.loves - a.loves);
  else projects.sort((a, b) => String(b.shared).localeCompare(String(a.shared)));

  const followers = p.followers || [];
  const shownFollowers = showAllFollowers ? followers : followers.slice(0, 24);
  const plus = p.followerCountCapped ? "+" : "";

  let newBanner;
  if (recent.length) {
    const n = recent.length;
    newBanner = `
      <div class="new-banner">
        <strong>🎉 ${n} new follower${n === 1 ? "" : "s"} this week!</strong>
        <div class="chip-row">${recent.slice(0, 30).map((x) =>
          `<a class="chip new" href="${profileUrl(x.name)}" target="_blank" rel="noopener">${avatar(x.name, 22, pics[x.name])}${esc(x.name)}<span class="chip-time" data-ago="${esc(x.at)}">${esc(timeAgo(x.at))}</span></a>`).join("")}</div>
      </div>`;
  } else {
    newBanner = `<div class="new-banner quiet">No new followers ${p.trackingSince ? "since " + esc(niceDate(p.trackingSince)) : "yet"}. When someone follows, they'll pop up here.</div>`;
  }

  return `
    ${profileHeader(name, p, `<p class="muted">${meta}</p>`)}
    ${statusLine()}
    ${newBanner}

    <div class="stats">
      <div class="stat"><span class="num">${niceNumber(p.followerCount)}${plus}</span><span class="lbl">Followers</span></div>
      <div class="stat"><span class="num">${niceNumber(p.followingCount)}${p.followingCountCapped ? "+" : ""}</span><span class="lbl">Following</span></div>
      <div class="stat"><span class="num">${niceNumber(projects.length)}</span><span class="lbl">Projects</span></div>
      <div class="stat"><span class="num">${shortNumber(totalViews)}</span><span class="lbl">Total views</span></div>
      <div class="stat"><span class="num">${shortNumber(totalLoves)}</span><span class="lbl">Total loves</span></div>
    </div>

    ${p.bio || p.status ? `
    <div class="about-grid">
      ${p.bio ? `<div class="step-box"><h3>About me</h3><p class="prewrap">${esc(p.bio)}</p></div>` : ""}
      ${p.status ? `<div class="step-box"><h3>What I'm working on</h3><p class="prewrap">${esc(p.status)}</p></div>` : ""}
    </div>` : ""}

    <div class="step-box">
      <div class="projects-top">
        <h3>Shared projects <span class="count">${niceNumber(projects.length)}</span></h3>
        <div class="sort-row">
          <button class="sort ${projectSort === "newest" ? "on" : ""}" data-sort="newest">Newest</button>
          <button class="sort ${projectSort === "views" ? "on" : ""}" data-sort="views">Most viewed</button>
          <button class="sort ${projectSort === "loves" ? "on" : ""}" data-sort="loves">Most loved</button>
        </div>
      </div>
      ${projects.length ? `<div class="project-grid">${projects.map((x) => `
        <a class="project-card" href="${projectUrl(x.id)}" target="_blank" rel="noopener">
          ${isPicture(thumbs[x.id]) ? `<img class="thumb" src="${thumbs[x.id]}" alt="" width="160" height="120">` : `<span class="thumb blank">🎮</span>`}
          <span class="project-title">${esc(x.title || "Untitled")}</span>
          <span class="project-stats">👁 ${shortNumber(x.views)} · ❤️ ${shortNumber(x.loves)} · ⭐ ${shortNumber(x.favorites)}</span>
          <span class="project-date">Shared ${esc(niceDate(x.shared))}</span>
        </a>`).join("")}</div>`
        : `<p class="muted">No shared projects yet. Build one from a tutorial and share it!</p>`}
    </div>

    <div class="step-box">
      <h3>Followers <span class="count">${niceNumber(p.followerCount)}${plus}</span></h3>
      ${followers.length ? `
        <div class="chip-row">${shownFollowers.map((f) =>
          `<a class="chip ${newSet.has(f.toLowerCase()) ? "new" : ""}" href="${profileUrl(f)}" target="_blank" rel="noopener">${avatar(f, 22, pics[f])}${esc(f)}${newSet.has(f.toLowerCase()) ? `<span class="new-tag">NEW</span>` : ""}</a>`).join("")}</div>
        ${followers.length > 24 ? `<button id="more-followers" class="plain-button">${showAllFollowers ? "Show fewer" : "Show all " + niceNumber(followers.length)}</button>` : ""}`
        : `<p class="muted">No followers yet. Share a project to get your first one!</p>`}
    </div>

    ${safetyNote()}`;
}

// Count down to the next check every second while an account is loading.
setInterval(() => {
  for (const el of document.querySelectorAll("[data-countdown]")) el.textContent = nextCheckText();
}, 1000);

// Keep the "x min ago" labels fresh without redrawing the whole page.
setInterval(() => {
  for (const el of document.querySelectorAll("[data-ago]")) {
    if (el.dataset.ago) el.textContent = timeAgo(el.dataset.ago);
  }
}, 20000);

// ---------- Listening to the database ----------

// Pictures are split over a few documents; put them back together.
function gatherPictures(snap) {
  const all = {};
  for (const doc of snap.docs) Object.assign(all, (doc.data() || {}).pictures || {});
  return all;
}

// Watch each linked account's documents; stop watching unlinked ones.
function watchAccounts() {
  const wanted = new Set(accounts.map((a) => a.toLowerCase()));
  for (const low of Object.keys(accountWatchers)) {
    if (!wanted.has(low)) {
      accountWatchers[low].forEach((stop) => stop());
      delete accountWatchers[low];
      delete profiles[low];
    }
  }
  for (const low of wanted) {
    if (accountWatchers[low]) continue;
    accountWatchers[low] = [
      scratchDb.doc("accounts/" + low).onSnapshot((snap) => {
        if (snap.exists) profiles[low] = snap.data(); else delete profiles[low];
        renderScratch();
      }, () => {}),
      scratchDb.collection("accounts/" + low + "/avatars").onSnapshot((snap) => {
        followerPics[low] = gatherPictures(snap);
        renderScratch();
      }, () => {}),
      scratchDb.collection("accounts/" + low + "/thumbs").onSnapshot((snap) => {
        projectThumbs[low] = gatherPictures(snap);
        renderScratch();
      }, () => {}),
    ];
  }
}

function openScratchPage() {
  showPage("scratch-page");
  renderScratch();
}

async function startScratch() {
  $("scratch-button").addEventListener("click", openScratchPage);
  $("scratch-home-button").addEventListener("click", () => showPage("game-list"));

  const saved = recall("scratchAccounts", []);
  accounts = Array.isArray(saved) ? saved.filter(isValidUsername) : [];
  activeAccount = recall("scratchActive", "") || "";
  renderScratch();

  // window.claude only exists inside an artifact.
  scratchDb = window.claude ? await window.claude.use("db") : null;
  if (!scratchDb) {
    scratchLoading = false;
    renderScratch();
    return;
  }

  scratchComments = await window.claude.use("comments");
  const user = await window.claude.use("user");
  if (user && (await user.can("data.write")) === false) scratchCanWrite = false;

  // Stop showing "Loading…" after 10 seconds even if the database is slow.
  const timer = setTimeout(() => { scratchLoading = false; renderScratch(); }, 10000);

  scratchDb.doc("scratch/accounts").onSnapshot((snap) => {
    if (snap.metadata.fromCache) return;
    clearTimeout(timer);
    scratchLoading = false;
    const data = snap.exists ? snap.data() : null;
    accounts = data && Array.isArray(data.usernames) ? data.usernames.filter(isValidUsername).slice(0, MAX_ACCOUNTS) : [];
    remember("scratchAccounts", accounts);
    watchAccounts();
    renderScratch();
  }, () => { scratchLoading = false; renderScratch(); });

  scratchDb.doc("scratch/status").onSnapshot((snap) => {
    const data = snap.exists ? snap.data() : null;
    const next = data && data.checkedAt ? data.checkedAt : null;
    if (next === checkedAt) return;
    checkedAt = next;
    refreshFinished();
    renderScratch();
  }, () => {});

  scratchDb.doc("scratch/notifications").onSnapshot((snap) => {
    const data = snap.exists ? snap.data() : null;
    const items = data && Array.isArray(data.items) ? data.items : [];
    // Pop up anything that arrived while the page is open.
    if (notesLoaded) {
      const newest = notifications.length ? String(notifications[0].at) : "";
      items.filter((n) => String(n.at) > newest).slice(0, 3).forEach(showToast);
    }
    notesLoaded = true;
    notifications = items;
    renderScratch();
  }, () => {});
}

startScratch();
