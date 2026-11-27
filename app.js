// Subscriber Race — Team Red vs Team Blue
// Plain JavaScript, no build step. Data comes straight from the YouTube Data API v3.

const DEFAULTS = {
  red: '@TeamRedForTheWinYT',
  blue: '',               // Calvin's handle — set it in Settings (gear icon)
};

const POINTS = { views: 1, likes: 5, comments: 10, subs: 125 };
const REFRESH_MS = 60 * 1000;            // refresh numbers every 60 seconds
const VIDEO_LIST_TTL_MS = 15 * 60 * 1000; // re-check the list of videos every 15 minutes (saves API quota)
const HISTORY_MAX = 20000;
const API = 'https://www.googleapis.com/youtube/v3/';
const TEAMS = ['red', 'blue'];

// ---------- storage helpers (never let storage errors break the app) ----------
const store = {
  get(k, fallback) {
    try { const v = localStorage.getItem(k); return v == null ? fallback : JSON.parse(v); }
    catch { return fallback; }
  },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};

function normHandle(h) {
  h = (h || '').trim();
  // accept pasted URLs like https://www.youtube.com/@Name
  const m = h.match(/@([\w.\-]+)/);
  if (m) return '@' + m[1];
  return h ? '@' + h.replace(/^@/, '') : '';
}

function loadSettings() {
  const s = store.get('settings', {});
  return {
    key: s.key || '',
    red: normHandle(s.red || DEFAULTS.red),
    blue: normHandle(s.blue || DEFAULTS.blue),
  };
}

// A setup link looks like  .../#k=APIKEY&b=@Calvin  — it fills in Settings on a new phone.
// The fragment (#...) is never sent to any server.
function applySetupLink() {
  if (!location.hash.includes('k=')) return;
  const p = new URLSearchParams(location.hash.slice(1));
  const current = store.get('settings', {});
  if (current.key) return; // already set up on this device
  store.set('settings', {
    key: p.get('k') || '',
    red: p.get('r') || current.red || DEFAULTS.red,
    blue: p.get('b') || current.blue || DEFAULTS.blue,
  });
}

// ---------- YouTube API ----------
async function yt(path, params, key) {
  const url = new URL(API + path);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set('key', key);
  const res = await fetch(url);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(body?.error?.message || `YouTube API error ${res.status}`);
    err.reason = body?.error?.errors?.[0]?.reason;
    err.status = res.status;
    throw err;
  }
  return body;
}

// handle -> channel id (cached forever, ids never change)
async function resolveChannelId(handle, key) {
  const cache = store.get('idCache', {});
  if (cache[handle]) return cache[handle];
  const r = await yt('channels', { part: 'id', forHandle: handle }, key);
  const id = r.items?.[0]?.id;
  if (!id) throw new Error(`Couldn't find a YouTube channel called ${handle}. Check the spelling in Settings.`);
  cache[handle] = id;
  store.set('idCache', cache);
  return id;
}

// All public video ids in a channel's "uploads" playlist (cached for a while)
async function getVideoIds(uploadsId, key, force) {
  const cache = store.get('videoCache', {});
  const hit = cache[uploadsId];
  if (hit && !force && Date.now() - hit.t < VIDEO_LIST_TTL_MS) return hit.ids;
  const ids = [];
  let pageToken = '';
  try {
    do {
      const r = await yt('playlistItems', {
        part: 'contentDetails', playlistId: uploadsId, maxResults: 50,
        ...(pageToken ? { pageToken } : {}),
      }, key);
      for (const it of r.items || []) ids.push(it.contentDetails.videoId);
      pageToken = r.nextPageToken || '';
    } while (pageToken);
  } catch (e) {
    if (e.status === 404) { /* channel has no uploads yet */ } else throw e;
  }
  cache[uploadsId] = { t: Date.now(), ids };
  store.set('videoCache', cache);
  return ids;
}

async function sumVideoStats(ids, key) {
  let likes = 0, comments = 0;
  for (let i = 0; i < ids.length; i += 50) {
    const r = await yt('videos', { part: 'statistics', id: ids.slice(i, i + 50).join(','), maxResults: 50 }, key);
    for (const v of r.items || []) {
      likes += Number(v.statistics.likeCount || 0);        // hidden likes count as 0
      comments += Number(v.statistics.commentCount || 0);  // comments off count as 0
    }
  }
  return { likes, comments };
}

async function fetchTeams(settings) {
  const { key } = settings;
  const ids = {};
  for (const t of TEAMS) ids[t] = await resolveChannelId(settings[t], key);

  // One call (1 quota unit) for both channels' subs + views
  const r = await yt('channels', {
    part: 'snippet,statistics,contentDetails',
    id: TEAMS.map(t => ids[t]).join(','),
  }, key);
  const byId = Object.fromEntries((r.items || []).map(c => [c.id, c]));

  const out = {};
  for (const t of TEAMS) {
    const c = byId[ids[t]];
    if (!c) throw new Error(`Channel ${settings[t]} didn't come back from YouTube.`);
    const videoIds = await getVideoIds(c.contentDetails.relatedPlaylists.uploads, key, forceVideos);
    const { likes, comments } = await sumVideoStats(videoIds, key);
    const subs = Number(c.statistics.subscriberCount || 0);
    const views = Number(c.statistics.viewCount || 0);
    out[t] = {
      handle: settings[t],
      title: c.snippet.title,
      avatar: c.snippet.thumbnails?.default?.url || '',
      hiddenSubs: !!c.statistics.hiddenSubscriberCount,
      videos: videoIds.length,
      subs, views, likes, comments,
      points: views * POINTS.views + likes * POINTS.likes + comments * POINTS.comments + subs * POINTS.subs,
    };
  }
  return out;
}

// ---------- UI ----------
const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString('en-US');
const compact = n => new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n);

let settings = loadSettings();
let latest = store.get('latest', null);
let history = store.get('history', []);
let lastFetch = 0;
let timer = null;
let loading = false;
let forceVideos = false; // true when the Update button is pressed: also re-check for new videos
let rangeMs = store.get('range', 86400000);

function setStatus(text) { $('status').textContent = text; }
function showBanner(html, isError) {
  const b = $('banner');
  b.innerHTML = html;
  b.className = 'banner' + (isError ? ' error' : '');
  b.hidden = false;
}
function hideBanner() { $('banner').hidden = true; }

function render() {
  if (!latest) return;
  const { red, blue } = latest;

  for (const t of TEAMS) {
    const d = latest[t];
    const el = $('points-' + t);
    const newText = fmt(d.points);
    if (el.textContent !== newText && el.textContent !== '—') {
      el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
    }
    el.textContent = newText;
    $('handle-' + t).textContent = d.title ? `${d.title} · ${d.handle}` : d.handle;
    if (d.avatar) $('avatar-' + t).src = d.avatar;
  }

  const diff = red.points - blue.points;
  const leader = $('leader');
  const winner = diff > 0 ? 'red' : diff < 0 ? 'blue' : null;
  leader.className = 'leader' + (winner ? ' ' + winner : '');
  $('leaderText').textContent = winner
    ? `${winner === 'red' ? '🔴 Team Red' : '🔵 Team Blue'} is winning by ${fmt(Math.abs(diff))} pts`
    : 'It\'s a tie!';
  for (const t of TEAMS) {
    $('score-' + t).classList.toggle('winning', winner === t);
    $('crown-' + t).hidden = winner !== t;
  }

  const total = red.points + blue.points;
  const redShare = total ? red.points / total : 0.5;
  $('tug-red').style.flexGrow = Math.max(redShare, 0.02);
  $('tug-blue').style.flexGrow = Math.max(1 - redShare, 0.02);

  const rows = [
    ['Subscribers', 'subs'],
    ['Views', 'views'],
    ['Likes', 'likes'],
    ['Comments', 'comments'],
  ];
  const cell = (t, k) => {
    const v = latest[t][k];
    const other = latest[t === 'red' ? 'blue' : 'red'][k];
    const shown = k === 'subs' && latest[t].hiddenSubs ? 'hidden' : fmt(v);
    return `<td class="${v > other ? 'lead' : ''}">${shown}<span class="pts">${fmt(v * POINTS[k])} pts</span></td>`;
  };
  $('statsBody').innerHTML = rows.map(([label, k]) =>
    `<tr><td>${label}<span class="pts">×${POINTS[k]}</span></td>${cell('red', k)}${cell('blue', k)}</tr>`
  ).join('') +
    `<tr><td>Total</td><td class="c-red">${fmt(red.points)}</td><td class="c-blue">${fmt(blue.points)}</td></tr>`;

  drawChart();
}

// ---------- chart ----------
function niceTicks(min, max, count) {
  if (min === max) { min -= 1; max += 1; }
  const step0 = (max - min) / count;
  const mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= step0);
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(v);
  return ticks;
}

function timeLabel(t, span) {
  const d = new Date(t);
  if (span > 2 * 86400000) return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

let chartGeom = null;

function drawChart() {
  const svg = $('chart');
  const W = svg.clientWidth || 340, H = 220;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const now = Date.now();
  const pts = rangeMs ? history.filter(p => p.t >= now - rangeMs) : history.slice();
  const ns = 'http://www.w3.org/2000/svg';
  svg.innerHTML = '';
  $('tip').hidden = true;

  if (pts.length < 2) {
    chartGeom = null;
    const t = document.createElementNS(ns, 'text');
    t.setAttribute('x', W / 2); t.setAttribute('y', H / 2); t.setAttribute('text-anchor', 'middle');
    t.setAttribute('class', 'empty');
    t.textContent = history.length < 2 ? 'Collecting data… check back in a few minutes' : 'No data in this time range yet';
    svg.appendChild(t);
    return;
  }

  const padL = 46, padR = 58, padT = 10, padB = 24;
  const x0 = pts[0].t, x1 = pts[pts.length - 1].t;
  const vals = pts.flatMap(p => [p.red, p.blue]);
  const ticks = niceTicks(Math.min(...vals), Math.max(...vals), 4);
  const y0 = ticks[0], y1 = ticks[ticks.length - 1];
  const sx = t => padL + (x1 === x0 ? 0 : (t - x0) / (x1 - x0)) * (W - padL - padR);
  const sy = v => padT + (1 - (v - y0) / (y1 - y0)) * (H - padT - padB);

  let html = '';
  for (const v of ticks) {
    html += `<line class="grid" x1="${padL}" x2="${W - padR}" y1="${sy(v)}" y2="${sy(v)}"/>`;
    html += `<text class="axis" x="${padL - 6}" y="${sy(v) + 4}" text-anchor="end">${compact(v)}</text>`;
  }
  const span = x1 - x0;
  for (const f of [0, 0.5, 1]) {
    const t = x0 + span * f;
    html += `<text class="axis" x="${sx(t)}" y="${H - 6}" text-anchor="${f === 0 ? 'start' : f === 1 ? 'end' : 'middle'}">${timeLabel(t, span)}</text>`;
  }
  for (const team of TEAMS) {
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${sx(p.t).toFixed(1)},${sy(p[team]).toFixed(1)}`).join('');
    html += `<path class="line ${team}" d="${d}"/>`;
  }
  // end dots + direct labels (nudged apart if they'd overlap)
  const last = pts[pts.length - 1];
  let ly = { red: sy(last.red), blue: sy(last.blue) };
  if (Math.abs(ly.red - ly.blue) < 14) {
    const mid = (ly.red + ly.blue) / 2, up = last.red >= last.blue ? 'red' : 'blue';
    ly[up] = mid - 7; ly[up === 'red' ? 'blue' : 'red'] = mid + 7;
  }
  for (const team of TEAMS) {
    html += `<circle class="end ${team}" cx="${sx(last.t)}" cy="${sy(last[team])}" r="4.5"/>`;
    html += `<text class="lbl" x="${sx(last.t) + 8}" y="${ly[team] + 4}">${team === 'red' ? 'Red' : 'Blue'}</text>`;
  }
  html += `<line class="cross" id="cross" y1="${padT}" y2="${H - padB}" visibility="hidden"/>`;
  html += `<circle class="end red" id="hov-red" r="4.5" visibility="hidden"/><circle class="end blue" id="hov-blue" r="4.5" visibility="hidden"/>`;
  svg.innerHTML = html;
  chartGeom = { pts, sx, sy, W };
}

function onChartPointer(e) {
  if (!chartGeom) return;
  const svg = $('chart');
  const rect = svg.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (chartGeom.W / rect.width);
  const { pts, sx, sy } = chartGeom;
  let best = pts[0], bd = Infinity;
  for (const p of pts) { const d = Math.abs(sx(p.t) - x); if (d < bd) { bd = d; best = p; } }
  const cx = sx(best.t);
  const cross = $('cross');
  cross.setAttribute('x1', cx); cross.setAttribute('x2', cx); cross.setAttribute('visibility', 'visible');
  for (const t of TEAMS) {
    const c = $('hov-' + t);
    c.setAttribute('cx', cx); c.setAttribute('cy', sy(best[t])); c.setAttribute('visibility', 'visible');
  }
  const tip = $('tip');
  const when = new Date(best.t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  tip.innerHTML = `${when}<br><i style="background:var(--red)"></i>Red ${fmt(best.red)}<br><i style="background:var(--blue)"></i>Blue ${fmt(best.blue)}`;
  tip.hidden = false;
  const px = cx * (rect.width / chartGeom.W);
  const half = tip.offsetWidth / 2;
  tip.style.left = Math.min(Math.max(px, half), rect.width - half) + 'px';
}
function hideChartHover() {
  if (!chartGeom) return;
  $('tip').hidden = true;
  for (const id of ['cross', 'hov-red', 'hov-blue']) $(id)?.setAttribute('visibility', 'hidden');
}

// ---------- refresh loop ----------
function friendlyError(e) {
  if (e.reason === 'quotaExceeded') return 'YouTube\'s daily limit for this API key is used up. It resets at midnight Pacific time.';
  if (e.reason === 'keyInvalid' || /API key not valid/i.test(e.message)) return 'That API key isn\'t valid. Double-check it in Settings.';
  if (e.reason === 'ipRefererBlocked' || /referer/i.test(e.message)) return 'Your API key is restricted to a different website. Add this site\'s address to the key\'s "Website restrictions" in Google Cloud.';
  if (e.reason === 'accessNotConfigured' || /has not been used|disabled/i.test(e.message)) return 'The YouTube Data API isn\'t turned on for this key\'s project yet. Enable it in Google Cloud (step 3 of the setup).';
  if (e instanceof TypeError) return 'Can\'t reach YouTube right now — check your internet connection.';
  return e.message;
}

async function refresh(manual) {
  if (loading) return;
  forceVideos = !!manual;
  if (!settings.key || !settings.red || !settings.blue) {
    setStatus('Setup needed');
    showBanner(`Tap the ⚙️ button to add your API key${!settings.blue ? ' and Team Blue\'s handle' : ''}.`);
    return;
  }
  loading = true;
  $('refreshNow').disabled = true;
  $('refreshNow').classList.add('spin');
  setStatus('Updating…');
  try {
    latest = await fetchTeams(settings);
    latest.t = Date.now();
    store.set('latest', latest);
    lastFetch = Date.now();
    const lastH = history[history.length - 1];
    if (!lastH || latest.t - lastH.t >= 55000) {
      history.push({ t: latest.t, red: latest.red.points, blue: latest.blue.points });
      if (history.length > HISTORY_MAX) history = history.slice(-HISTORY_MAX);
      store.set('history', history);
    }
    hideBanner();
    render();
    setStatus('Updated ' + new Date(latest.t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }));
  } catch (e) {
    console.error(e);
    showBanner(friendlyError(e), true);
    setStatus(latest ? 'Showing last saved numbers' : 'Couldn\'t load');
  } finally {
    loading = false;
    forceVideos = false;
    $('refreshNow').disabled = false;
    $('refreshNow').classList.remove('spin');
  }
}

function startLoop() {
  clearInterval(timer);
  timer = setInterval(() => { if (!document.hidden) refresh(); }, REFRESH_MS);
}

function tickFooter() {
  if (!lastFetch) { $('foot').textContent = ''; return; }
  const s = Math.max(0, Math.ceil((lastFetch + REFRESH_MS - Date.now()) / 1000));
  $('foot').textContent = document.hidden ? '' : `Next refresh in ${s}s`;
}

// ---------- settings sheet ----------
function openSettings() {
  $('f-key').value = settings.key;
  $('f-red').value = settings.red;
  $('f-blue').value = settings.blue;
  $('sheet').hidden = false;
}
function closeSettings() { $('sheet').hidden = true; }

$('openSettings').onclick = openSettings;
// "Update" button: fetch fresh numbers right now and restart the 60-second timer
$('refreshNow').onclick = () => { refresh(true).then(startLoop); };
$('closeSettings').onclick = closeSettings;
$('sheet').addEventListener('click', e => { if (e.target === $('sheet')) closeSettings(); });
$('settingsForm').onsubmit = e => {
  e.preventDefault();
  const prev = settings;
  settings = {
    key: $('f-key').value.trim(),
    red: normHandle($('f-red').value),
    blue: normHandle($('f-blue').value),
  };
  store.set('settings', settings);
  if (prev.red !== settings.red || prev.blue !== settings.blue) {
    // different channels = different race; start the chart over
    history = []; store.set('history', history);
    latest = null; store.del('latest');
  }
  closeSettings();
  refresh();
};
$('shareSetup').onclick = async () => {
  const s = { key: $('f-key').value.trim(), red: normHandle($('f-red').value), blue: normHandle($('f-blue').value) };
  const url = `${location.origin}${location.pathname}#` + new URLSearchParams({ k: s.key, r: s.red, b: s.blue });
  try {
    if (navigator.share) await navigator.share({ title: 'Subscriber Race', text: 'Open this, then Share → Add to Home Screen', url });
    else { await navigator.clipboard.writeText(url); alert('Setup link copied!'); }
  } catch { /* user cancelled */ }
};
$('clearHistory').onclick = () => {
  if (!confirm('Clear the points chart on this device?')) return;
  history = []; store.set('history', history);
  drawChart();
};

// range buttons
for (const b of $('range').querySelectorAll('button')) {
  b.classList.toggle('on', Number(b.dataset.range) === rangeMs);
  b.onclick = () => {
    rangeMs = Number(b.dataset.range);
    store.set('range', rangeMs);
    for (const o of $('range').querySelectorAll('button')) o.classList.toggle('on', o === b);
    drawChart();
  };
}

const wrap = $('chartWrap');
wrap.addEventListener('pointermove', onChartPointer);
wrap.addEventListener('pointerdown', onChartPointer);
wrap.addEventListener('pointerleave', hideChartHover);
window.addEventListener('resize', drawChart);

// Pause while the app is in the background; catch up as soon as it's opened again.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && Date.now() - lastFetch >= REFRESH_MS) { refresh(); startLoop(); }
});

// ---------- go ----------
applySetupLink();
settings = loadSettings();
if (latest && latest.red?.handle === settings.red && latest.blue?.handle === settings.blue) {
  render();
  setStatus('Last saved numbers');
} else {
  latest = null;
  drawChart();
}
refresh();
startLoop();
setInterval(tickFooter, 1000);
