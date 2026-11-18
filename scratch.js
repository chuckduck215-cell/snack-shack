// scratch.js — the "My Scratch" profile page.
//
// SAFETY: this page only ever asks for a Scratch USERNAME. Never a password.
// Scratch profiles, followers and projects are public, so a username is enough.
//
// How the data gets here:
//   - Your username is saved in the artifact's database ("scratch/link").
//   - Scratch doesn't let other websites load its data directly, so Claude
//     loads your followers, projects and profile pictures and saves them into
//     the database: "scratch/profile", "scratch/status" (when it last checked)
//     and "scratch-avatars/..." (followers' pictures).
//   - If there's no database (for example, the plain website version), the
//     username is kept in this browser and you get a link to your profile.

let scratchDb = null;          // the artifact database, or null
let scratchCanWrite = true;    // can this viewer save their username?
let linkedUsername = "";       // the linked Scratch username
let profile = null;            // the latest data Claude saved
let scratchLoading = true;     // still waiting for the database?
let showAllFollowers = false;
let projectSort = "newest";
let scratchError = "";
let checkedAt = null;          // when Claude last checked Scratch
let followerPics = {};         // username -> picture

const REFRESH_ASK = "Refresh my Scratch profile every minute";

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
  src = src || followerPics[name];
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

// Scratch usernames are 3-20 letters, numbers, - or _.
function isValidUsername(name) {
  return /^[A-Za-z0-9_-]{3,20}$/.test(name);
}

function saveLocal(name) {
  try { name ? localStorage.setItem("scratchUsername", name) : localStorage.removeItem("scratchUsername"); } catch (e) {}
}
function loadLocal() {
  try { return localStorage.getItem("scratchUsername") || ""; } catch (e) { return ""; }
}

// ---------- Linking and unlinking ----------

async function linkAccount(name) {
  name = name.trim().replace(/^@/, "");
  if (!isValidUsername(name)) {
    scratchError = "That doesn't look like a Scratch username. Usernames are 3 to 20 letters, numbers, - or _.";
    renderScratch();
    return;
  }
  scratchError = "";
  linkedUsername = name;
  saveLocal(name);
  renderScratch();
  if (scratchDb && scratchCanWrite) {
    try {
      await scratchDb.doc("scratch/link").set({ username: name, linkedAt: new Date().toISOString() });
    } catch (e) {
      scratchCanWrite = false;
      scratchError = "Your username is saved in this browser only. Claude can't see it, so tell Claude your username when you ask for a refresh.";
      renderScratch();
    }
  }
}

async function unlinkAccount() {
  linkedUsername = "";
  saveLocal("");
  renderScratch();
  if (scratchDb && scratchCanWrite) {
    try { await scratchDb.doc("scratch/link").delete(); } catch (e) {}
  }
}

// ---------- Drawing the page ----------

function renderScratch() {
  const box = $("scratch-content");
  if (!box) return;

  if (!linkedUsername) {
    box.innerHTML = scratchLoading && scratchDb ? `<p class="muted">Loading…</p>` : linkForm();
    const form = $("link-form");
    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        linkAccount($("scratch-username").value);
      });
    }
    return;
  }

  const hasData = profile && profile.username && profile.username.toLowerCase() === linkedUsername.toLowerCase();
  box.innerHTML = hasData ? fullProfile() : waitingForData();

  // Hook up the buttons we just drew.
  const unlink = $("unlink-button");
  if (unlink) unlink.addEventListener("click", unlinkAccount);
  const copy = $("copy-ask");
  if (copy) copy.addEventListener("click", copyAsk);
  const more = $("more-followers");
  if (more) more.addEventListener("click", () => { showAllFollowers = !showAllFollowers; renderScratch(); });
  for (const b of box.querySelectorAll("[data-sort]")) {
    b.addEventListener("click", () => { projectSort = b.dataset.sort; renderScratch(); });
  }
}

function safetyNote() {
  return `<div class="safety">🔒 <strong>We will never ask for your password.</strong> Your Scratch profile is public, so your username is all we need. If anything here ever asks for your Scratch password, don't type it!</div>`;
}

function linkForm() {
  return `
    <div class="step-box link-box">
      <h2>Link your Scratch account</h2>
      <p>See your followers, your projects, and who started following you.</p>
      ${safetyNote()}
      <form id="link-form" class="link-form">
        <label for="scratch-username">Your Scratch username</label>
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

function profileHeader(extra) {
  return `
    <div class="step-box profile-head">
      ${avatar(linkedUsername, 72, profile && profile.avatar)}
      <div class="profile-name">
        <h2>${esc(profile && profile.username ? profile.username : linkedUsername)}</h2>
        ${extra || ""}
      </div>
      <div class="profile-actions">
        <a class="link-button" href="${profileUrl(linkedUsername)}" target="_blank" rel="noopener">Open on Scratch ↗</a>
        <button id="unlink-button" class="plain-button">Unlink</button>
      </div>
    </div>`;
}

function waitingForData() {
  const intro = scratchDb
    ? "Your account is linked! To load your followers and projects, send this message to Claude in your chat:"
    : "Your account is linked! This version of the page can't load Scratch data by itself, but you can open your profile on Scratch any time.";
  return `
    ${profileHeader(`<p class="muted">Linked ✔</p>`)}
    ${scratchDb ? askClaudeBox(intro) : `<div class="ask-box"><p>${intro}</p></div>`}
    ${scratchError ? `<p class="error">${esc(scratchError)}</p>` : ""}
    ${safetyNote()}`;
}

function fullProfile() {
  const p = profile;
  const joined = p.joined ? "Joined " + niceDate(p.joined) : "";
  const meta = [joined, p.country].filter(Boolean).map(esc).join(" · ");
  // New followers: [{name, at}] (older saves used plain names).
  const recent = (p.newFollowers || []).map((x) => (typeof x === "string" ? { name: x, at: p.fetchedAt } : x));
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

  // New followers banner
  let newBanner = "";
  if (recent.length) {
    const n = recent.length;
    newBanner = `
      <div class="new-banner">
        <strong>🎉 ${n} new follower${n === 1 ? "" : "s"} this week!</strong>
        <div class="chip-row">${recent.slice(0, 30).map((x) =>
          `<a class="chip new" href="${profileUrl(x.name)}" target="_blank" rel="noopener">${avatar(x.name, 22)}${esc(x.name)}<span class="chip-time" data-ago="${esc(x.at)}">${esc(timeAgo(x.at))}</span></a>`).join("")}</div>
      </div>`;
  } else {
    const since = p.trackingSince || p.previousFetchedAt;
    newBanner = `<div class="new-banner quiet">No new followers ${since ? "since " + esc(niceDate(since)) : "yet"}. When someone follows you, they'll pop up here.</div>`;
  }

  return `
    ${profileHeader(`<p class="muted">${meta}</p>`)}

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
      <h3>Followers <span class="count">${niceNumber(p.followerCount)}${plus}</span></h3>
      ${followers.length ? `
        <div class="chip-row">${shownFollowers.map((f) =>
          `<a class="chip ${newSet.has(f.toLowerCase()) ? "new" : ""}" href="${profileUrl(f)}" target="_blank" rel="noopener">${avatar(f, 22)}${esc(f)}${newSet.has(f.toLowerCase()) ? `<span class="new-tag">NEW</span>` : ""}</a>`).join("")}</div>
        ${followers.length > 24 ? `<button id="more-followers" class="plain-button">${showAllFollowers ? "Show fewer" : "Show all " + niceNumber(followers.length)}</button>` : ""}`
        : `<p class="muted">No followers yet. Share a project to get your first one!</p>`}
    </div>

    <div class="step-box">
      <div class="projects-top">
        <h3>Shared projects <span class="count">${niceNumber(projects.length)}</span></h3>
        <div class="sort-row">
          <button class="sort ${projectSort === "newest" ? "on" : ""}" data-sort="newest">Newest</button>
          <button class="sort ${projectSort === "views" ? "on" : ""}" data-sort="views">Most viewed</button>
          <button class="sort ${projectSort === "loves" ? "on" : ""}" data-sort="loves">Most loved</button>
        </div>
      </div>
      ${projects.length ? `<ul class="project-list">${projects.map((x) => `
        <li>
          <a href="https://scratch.mit.edu/projects/${encodeURIComponent(x.id)}/" target="_blank" rel="noopener" class="project-title">${esc(x.title || "Untitled")}</a>
          <span class="project-stats">👁 ${niceNumber(x.views)} · ❤️ ${niceNumber(x.loves)} · ⭐ ${niceNumber(x.favorites)} · 🔁 ${niceNumber(x.remixes)}</span>
          <span class="project-date">Shared ${esc(niceDate(x.shared))}</span>
        </li>`).join("")}</ul>`
        : `<p class="muted">No shared projects yet. Build one from a tutorial and share it!</p>`}
    </div>

    ${safetyNote()}`;
}

// "Checked 1 min ago". If Claude hasn't checked in 5 minutes, auto-refresh is off.
function statusLine() {
  const last = checkedAt || (profile && (profile.updatedAt || profile.fetchedAt));
  const live = last && Date.now() - new Date(last).getTime() < 5 * 60000;
  if (live) {
    return `<p class="updated"><span class="live-dot"></span>Auto-refresh is on. Checked <span data-ago="${esc(last)}">${esc(timeAgo(last))}</span>.</p>`;
  }
  return `
    <p class="updated">Last checked <span data-ago="${esc(last || "")}">${last ? esc(timeAgo(last)) : "never"}</span>. Auto-refresh is off right now.</p>
    ${askClaudeBox("To turn it back on, send this to Claude:")}`;
}

// Keep the "x min ago" labels fresh without redrawing the whole page.
setInterval(() => {
  if ($("scratch-page").hidden) return;
  for (const el of document.querySelectorAll("[data-ago]")) {
    if (el.dataset.ago) el.textContent = timeAgo(el.dataset.ago);
  }
  // Switch between "on" and "off" when the last check gets old.
  const last = checkedAt || (profile && (profile.updatedAt || profile.fetchedAt));
  const live = !!last && Date.now() - new Date(last).getTime() < 5 * 60000;
  const shownLive = !!document.querySelector(".live-dot");
  if (profile && live !== shownLive) renderScratch();
}, 20000);

// ---------- Opening the page and connecting to the database ----------

function openScratchPage() {
  showPage("scratch-page");
  renderScratch();
}

async function startScratch() {
  $("scratch-button").addEventListener("click", openScratchPage);
  $("scratch-home-button").addEventListener("click", () => showPage("game-list"));

  linkedUsername = loadLocal();
  renderScratch();

  // window.claude only exists inside an artifact.
  scratchDb = window.claude ? await window.claude.use("db") : null;
  if (!scratchDb) {
    scratchLoading = false;
    renderScratch();
    return;
  }

  const user = await window.claude.use("user");
  if (user && (await user.can("data.write")) === false) scratchCanWrite = false;

  // Stop showing "Loading…" after 10 seconds even if the database is slow.
  const timer = setTimeout(() => { scratchLoading = false; renderScratch(); }, 10000);

  scratchDb.doc("scratch/link").onSnapshot((snap) => {
    if (snap.metadata.fromCache) return;
    clearTimeout(timer);
    scratchLoading = false;
    const data = snap.exists ? snap.data() : null;
    linkedUsername = data && data.username ? data.username : "";
    saveLocal(linkedUsername);
    renderScratch();
  }, () => { scratchLoading = false; renderScratch(); });

  scratchDb.doc("scratch/profile").onSnapshot((snap) => {
    profile = snap.exists ? snap.data() : null;
    renderScratch();
  }, () => {});

  scratchDb.doc("scratch/status").onSnapshot((snap) => {
    const data = snap.exists ? snap.data() : null;
    const next = data && data.checkedAt ? data.checkedAt : null;
    if (next === checkedAt) return;
    checkedAt = next;
    // Only the time changed, so just update the labels if we can.
    const label = document.querySelector(".updated [data-ago]");
    if (label && document.querySelector(".live-dot")) {
      label.dataset.ago = next;
      label.textContent = timeAgo(next);
    } else {
      renderScratch();
    }
  }, () => {});

  // Followers' pictures, saved in a few documents.
  scratchDb.collection("scratch-avatars").onSnapshot((snap) => {
    const pics = {};
    for (const doc of snap.docs) Object.assign(pics, (doc.data() || {}).pictures || {});
    followerPics = pics;
    renderScratch();
  }, () => {});
}

startScratch();
