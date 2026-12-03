'use strict';

/* =====================================================================
   TimeBank — budget your day in time points (1 point = 1 minute).
   Everything is stored on this device in localStorage.
   ===================================================================== */

/* ---------------- Constants ---------------- */
const STORE_KEY = 'timebank:v1';
const PX = 1.6;            // pixels per minute on the day planner
const TOP_PAD = 10;        // px of padding above the first hour line
const MIN_BLOCK = 5;       // shortest block, in minutes
const MAX_BLOCK = 720;

const COLORS = ['violet', 'blue', 'teal', 'green', 'amber', 'pink'];
const EMOJIS = ['📚', '✏️', '🎮', '📖', '🏃', '⚽', '🎨', '🎸', '💻', '🧹', '🍎', '🛁', '📺', '🎧', '🧘', '🐶'];
const PRESETS = [
  { title: 'Homework', emoji: '📚', minutes: 30, color: 'blue' },
  { title: 'Gaming', emoji: '🎮', minutes: 45, color: 'violet' },
  { title: 'Reading', emoji: '📖', minutes: 20, color: 'teal' },
  { title: 'Exercise', emoji: '🏃', minutes: 30, color: 'green' },
  { title: 'Chores', emoji: '🧹', minutes: 15, color: 'amber' },
  { title: 'Screen time', emoji: '📺', minutes: 30, color: 'pink' },
  { title: 'Practice', emoji: '🎸', minutes: 20, color: 'teal' },
];

const THEMES = [
  { id: 'classic', name: 'Grape', cost: 0, colors: ['#6d4dff', '#b14dff'] },
  { id: 'ocean', name: 'Ocean', cost: 40, colors: ['#0891d1', '#14b8a6'] },
  { id: 'sunset', name: 'Sunset', cost: 40, colors: ['#f2600c', '#ec4899'] },
  { id: 'forest', name: 'Forest', cost: 40, colors: ['#15803d', '#65a30d'] },
  { id: 'candy', name: 'Cotton Candy', cost: 60, colors: ['#e0479e', '#8b5cf6'] },
  { id: 'mono', name: 'Midnight Ink', cost: 60, colors: ['#3f4663', '#8790b3'] },
  { id: 'gold', name: 'Gold Rush', cost: 100, colors: ['#f2a90b', '#f97316'] },
];
const BADGES = [
  { id: 'early-bird', emoji: '🌅', name: 'Early Bird', cost: 15 },
  { id: 'rocket', emoji: '🚀', name: 'Rocket', cost: 25 },
  { id: 'bullseye', emoji: '🎯', name: 'Bullseye', cost: 30 },
  { id: 'on-fire', emoji: '🔥', name: 'On Fire', cost: 40 },
  { id: 'big-brain', emoji: '🧠', name: 'Big Brain', cost: 50 },
  { id: 'unicorn', emoji: '🦄', name: 'Unicorn', cost: 75 },
  { id: 'royalty', emoji: '👑', name: 'Time Royalty', cost: 120 },
];
const BONUSES = [
  { id: 'bonus10', points: 10, cost: 15 },
  { id: 'bonus20', points: 20, cost: 25 },
  { id: 'bonus30', points: 30, cost: 35 },
];
const STREAK_EVERY = 3;
const STREAK_BONUS = 5;

/* ---------------- Small helpers ---------------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const pad = (n) => String(n).padStart(2, '0');
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function dateKey(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
const todayKey = () => dateKey();
function keyToDate(k) {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
}
function shiftKey(k, n) {
  const d = keyToDate(k);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}
function nowMinutes() {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}
function fmtClock(min) {
  min = ((Math.round(min) % 1440) + 1440) % 1440;
  const h = Math.floor(min / 60), m = min % 60;
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`;
}
function fmtRange(start, minutes) {
  const a = fmtClock(start), b = fmtClock(start + minutes);
  const [at, ap] = a.split(' '), [, bp] = b.split(' ');
  return ap === bp ? `${at} – ${b}` : `${a} – ${b}`;
}
function fmtHour(h) {
  if (h === 0 || h === 24) return '12 AM';
  if (h === 12) return '12 PM';
  return h < 12 ? `${h} AM` : `${h - 12} PM`;
}
function fmtDur(min) {
  min = Math.max(0, Math.round(min));
  const h = Math.floor(min / 60), m = min % 60;
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}
function fmtTimer(sec) {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}
const toTimeInput = (min) => `${pad(Math.floor(min / 60) % 24)}:${pad(min % 60)}`;
function fromTimeInput(v) {
  const m = /^(\d{1,2}):(\d{2})/.exec(v || '');
  return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
}
function dayLabel(k) {
  const t = todayKey();
  if (k === t) return 'Today';
  if (k === shiftKey(t, 1)) return 'Tomorrow';
  if (k === shiftKey(t, -1)) return 'Yesterday';
  return keyToDate(k).toLocaleDateString(undefined, { weekday: 'long' });
}
const longDate = (k) => keyToDate(k).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
const coinHtml = (n) => `<span class="price"><span class="coin" aria-hidden="true"></span>${n}</span>`;

/* ---------------- State & storage ---------------- */
function defaultState() {
  return {
    version: 1,
    settings: {
      dailyPoints: 240,
      passingMinutes: 7,
      appearance: 'auto',   // auto | light | dark
      skin: 'classic',
      dayStartHour: 7,
      dayEndHour: 22,
      sound: true,
      notify: false,
    },
    coins: 0,
    days: {},               // 'YYYY-MM-DD' -> { blocks: [], bonus: 0 }
    active: null,           // running timer
    passing: null,          // passing-time countdown
    owned: ['theme:classic'],
    customRewards: [],
    redemptions: [],
    stats: { blocksDone: 0, onTime: 0, streak: 0, bestStreak: 0, coinsEarned: 0 },
  };
}

function normalize(raw) {
  const d = defaultState();
  if (!raw || typeof raw !== 'object') return d;
  const s = {
    ...d,
    ...raw,
    settings: { ...d.settings, ...(raw.settings || {}) },
    stats: { ...d.stats, ...(raw.stats || {}) },
    days: raw.days && typeof raw.days === 'object' ? raw.days : {},
    owned: Array.isArray(raw.owned) ? raw.owned : d.owned,
    customRewards: Array.isArray(raw.customRewards) ? raw.customRewards : [],
    redemptions: Array.isArray(raw.redemptions) ? raw.redemptions : [],
  };
  const st = s.settings;
  st.dailyPoints = clamp(Math.round(Number(st.dailyPoints) || 0), 0, 1440);
  st.passingMinutes = clamp(Math.round(Number(st.passingMinutes) || 7), 5, 10);
  st.dayStartHour = clamp(Math.round(Number(st.dayStartHour) || 0), 0, 23);
  st.dayEndHour = clamp(Math.round(Number(st.dayEndHour) || 24), st.dayStartHour + 1, 24);
  if (!['auto', 'light', 'dark'].includes(st.appearance)) st.appearance = 'auto';
  if (!THEMES.some((t) => t.id === st.skin)) st.skin = 'classic';
  if (!s.owned.includes('theme:classic')) s.owned.push('theme:classic');
  s.coins = Math.max(0, Math.round(Number(s.coins) || 0));
  for (const k of Object.keys(s.days)) {
    const day = s.days[k];
    if (!day || !Array.isArray(day.blocks)) { delete s.days[k]; continue; }
    day.bonus = Math.max(0, Number(day.bonus) || 0);
  }
  return s;
}

function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return normalize(JSON.parse(raw));
  } catch (e) {
    console.warn('TimeBank: could not read saved data', e);
  }
  return defaultState();
}

let state = load();
let storageWarned = false;
/** True when running as a claude.ai artifact (data then syncs to the viewer's account). */
const IN_CLAUDE = typeof window.claude?.use === 'function';

function saveLocal() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch (e) {
    if (!storageWarned && !IN_CLAUDE) {
      storageWarned = true;
      toast('⚠️ Could not save on this device. Try exporting a backup in Settings.');
    }
  }
}
function save() {
  saveLocal();
  syncQueue();
}
const S = () => state.settings;

/* ---------------- Days, blocks & points ---------------- */
const EMPTY_DAY = Object.freeze({ blocks: [], bonus: 0 });
const peekDay = (k) => state.days[k] || EMPTY_DAY;
function ensureDay(k) {
  if (!state.days[k]) state.days[k] = { blocks: [], bonus: 0 };
  return state.days[k];
}
const sortedBlocks = (k) => [...peekDay(k).blocks].sort((a, b) => a.start - b.start);
const findBlock = (k, id) => peekDay(k).blocks.find((b) => b.id === id);

function timerElapsed(a = state.active) {
  if (!a) return 0;
  return a.accSec + (a.paused ? 0 : Math.max(0, (Date.now() - a.startedAt) / 1000));
}
function blockElapsed(k, b) {
  if (b.status === 'done') return b.actualSec || 0;
  if (b.status === 'active' && state.active && state.active.blockId === b.id && state.active.dateKey === k) return timerElapsed();
  return 0;
}
/** Points a block uses: its planned minutes, or more if it ran over. */
function blockCost(k, b) {
  if (b.status === 'planned') return b.minutes;
  return Math.max(b.minutes, Math.floor(blockElapsed(k, b) / 60));
}
const budget = (k) => S().dailyPoints + (peekDay(k).bonus || 0);
const spent = (k) => peekDay(k).blocks.reduce((sum, b) => sum + blockCost(k, b), 0);
const pointsLeft = (k) => budget(k) - spent(k);

/** First block that would collide with [start, start+minutes), counting passing time on both sides. */
function conflictWith(k, start, minutes, ignoreId) {
  const gap = S().passingMinutes;
  return sortedBlocks(k).find((o) => o.id !== ignoreId && start < o.start + o.minutes + gap && o.start < start + minutes + gap);
}
/** Earliest start >= from where a block of `minutes` fits. */
function findSlot(k, minutes, from, ignoreId) {
  const gap = S().passingMinutes;
  let t = Math.max(0, Math.round(from));
  for (let guard = 0; guard < 500; guard++) {
    const c = conflictWith(k, t, minutes, ignoreId);
    if (!c) break;
    t = c.start + c.minutes + gap;
  }
  return t + minutes <= 1440 ? t : null;
}
function defaultStart(k) {
  if (k === todayKey()) return Math.max(S().dayStartHour * 60, Math.ceil(nowMinutes() / 5) * 5);
  return S().dayStartHour * 60;
}

function validateBlock(k, start, minutes, ignoreId) {
  if (!Number.isFinite(minutes) || minutes < MIN_BLOCK) return { error: `Blocks need at least ${MIN_BLOCK} minutes.` };
  if (minutes > MAX_BLOCK) return { error: `Keep blocks to ${MAX_BLOCK / 60} hours or less.` };
  if (!Number.isFinite(start)) return { error: 'Pick a start time.' };
  const existing = ignoreId ? findBlock(k, ignoreId) : null;
  const available = pointsLeft(k) + (existing ? blockCost(k, existing) : 0);
  if (minutes > available) {
    return {
      error: available <= 0
        ? `No points left for ${dayLabel(k).toLowerCase()}. Remove a block or buy bonus points in the shop.`
        : `Not enough points — you only have ${available} left. Try ${available >= MIN_BLOCK ? `${available} minutes or less` : 'removing a block'}.`,
      maxMinutes: available >= MIN_BLOCK ? available : null,
    };
  }
  if (start + minutes > 1440) return { error: 'That block would run past midnight. Start earlier or make it shorter.' };
  const c = conflictWith(k, start, minutes, ignoreId);
  if (c) {
    const slot = findSlot(k, minutes, start, ignoreId) ?? findSlot(k, minutes, 0, ignoreId);
    return {
      error: `Overlaps ${c.emoji} ${c.title}. Blocks need ${S().passingMinutes} min of passing time between them.`,
      slot,
    };
  }
  return { ok: true, after: available - minutes };
}

/** The next planned block in a day, preferring ones after `afterBlock`. */
function nextPlanned(k, afterBlock) {
  const planned = sortedBlocks(k).filter((b) => b.status === 'planned');
  if (afterBlock) {
    const later = planned.find((b) => b.start >= afterBlock.start);
    if (later) return later;
  }
  return planned[0] || null;
}

/* ---------------- UI state ---------------- */
const ui = {
  tab: 'plan',
  viewDate: todayKey(),
  lastToday: todayKey(),
  scrollTimeline: true,
};
const TABS = ['plan', 'timer', 'shop', 'settings'];

/* ---------------- Rendering ---------------- */
function render() {
  applyAppearance();
  renderChrome();
  const view = $('#view');
  view.innerHTML = VIEWS[ui.tab]();
  AFTER[ui.tab]?.();
}

function applyAppearance() {
  const root = document.documentElement;
  root.dataset.appTheme = S().appearance;
  root.dataset.skin = S().skin;
  const host = root.dataset.theme; // set by the claude.ai viewer, if any
  const dark = S().appearance === 'dark' ||
    (S().appearance === 'auto' && (host === 'dark' || (host !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches)));
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.content = dark ? '#0d0e19' : '#f4f4fb';
}

function renderChrome() {
  $$('.tabbar [data-tab]').forEach((a) => {
    a.classList.toggle('on', a.dataset.tab === ui.tab);
    if (a.dataset.tab === ui.tab) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  $('.tabbar .live-dot').hidden = !(state.active || state.passing);
  $('#coin-count').textContent = state.coins;
  updateLeftDisplays();
}

function updateLeftDisplays() {
  const left = pointsLeft(todayKey());
  $$('[data-left-today]').forEach((el) => (el.textContent = left));
  $('.pill-points').classList.toggle('neg', left < 0);
}

/* ---------- Plan view ---------- */
function viewPlan() {
  const k = ui.viewDate;
  const t = todayKey();
  const isToday = k === t;
  const isPast = k < t;
  const day = peekDay(k);
  const b = budget(k);
  const left = pointsLeft(k);

  // Meter segments: done on plan / over / planned-not-done
  let doneMin = 0, overMin = 0, planMin = 0;
  for (const bl of day.blocks) {
    const cost = blockCost(k, bl);
    if (bl.status === 'planned') planMin += cost;
    else { doneMin += Math.min(cost, bl.minutes); overMin += cost - bl.minutes; }
  }
  const total = Math.max(b, doneMin + overMin + planMin, 1);
  const pct = (n) => `${(n / total) * 100}%`;

  return `
  <section class="card">
    <div class="day-nav">
      <button class="icon-btn" data-action="day-prev" aria-label="Previous day">‹</button>
      <div class="day-title"><strong>${dayLabel(k)}</strong><span>${esc(longDate(k))}</span></div>
      <button class="icon-btn" data-action="day-next" aria-label="Next day">›</button>
    </div>
    <div class="points-row">
      <div class="points-big ${left < 0 ? 'neg' : ''}">
        <span class="num" ${isToday ? 'data-left-today' : ''}>${left}</span>
        <span class="unit">points left</span>
      </div>
      <div class="points-sub">
        <div><b>${b}</b> budget${day.bonus ? ` <span class="tag on">+${day.bonus} bonus</span>` : ''}</div>
        <div>1 point = 1 minute</div>
      </div>
    </div>
    <div class="meter" role="img" aria-label="${b - Math.max(left, 0)} of ${b} points used">
      <i class="m-done" style="width:${pct(doneMin)}"></i>
      <i class="m-over" style="width:${pct(overMin)}"></i>
      <i class="m-plan" style="width:${pct(planMin)}"></i>
    </div>
    <div class="legend">
      <span><i style="background:linear-gradient(90deg,var(--accent),var(--accent-2))"></i>Planned ${planMin}</span>
      <span><i style="background:var(--good)"></i>Done ${doneMin}</span>
      ${overMin ? `<span><i style="background:var(--warn)"></i>Over ${overMin}</span>` : ''}
    </div>
    ${!isToday ? `<div style="margin-top:12px"><button class="link" data-action="day-today">Back to today</button></div>` : ''}
  </section>

  <section class="card">
    <div class="section-head">
      <h2>Day planner</h2>
      ${isPast ? '<span class="muted">Past day · view only</span>' : '<button class="btn primary sm" data-action="add-block">＋ Add block</button>'}
    </div>
    ${!isPast ? `<p class="timeline-hint">${day.blocks.length ? 'Tap a block to start its timer or edit it. Tap an empty spot to add one there.' : 'Tap anywhere on the timeline to add a block at that time.'} Striped gaps are ${S().passingMinutes}-min passing time.</p>` : ''}
    ${timelineHtml(k, isPast)}
  </section>`;
}

function timelineHtml(k, readOnly) {
  const gap = S().passingMinutes;
  const blocks = sortedBlocks(k);
  let startH = S().dayStartHour;
  let endH = S().dayEndHour;
  for (const b of blocks) {
    startH = Math.min(startH, Math.floor(b.start / 60));
    endH = Math.max(endH, Math.ceil((b.start + b.minutes) / 60));
  }
  endH = clamp(endH, startH + 1, 24);
  const r0 = startH * 60;
  const r1 = endH * 60;
  const y = (min) => TOP_PAD + (min - r0) * PX;

  let html = '';
  for (let h = startH; h <= endH; h++) {
    html += `<div class="hour" style="top:${y(h * 60)}px"><span>${fmtHour(h)}</span></div>`;
    if (h < endH) html += `<div class="hour half" style="top:${y(h * 60 + 30)}px"></div>`;
  }
  for (const b of blocks) {
    const end = b.start + b.minutes;
    const gapEnd = Math.min(end + gap, r1);
    if (gapEnd > end) {
      const hgt = (gapEnd - end) * PX;
      html += `<div class="passing-strip" style="top:${y(end)}px;height:${hgt}px">${hgt >= 11 ? `${gap}m passing` : ''}</div>`;
    }
  }
  for (const b of blocks) {
    const h = Math.max(b.minutes * PX, 26);
    const compact = h < 46;
    let tag = '';
    if (b.status === 'active') tag = '<span class="tag live">Live</span>';
    else if (b.status === 'done') tag = b.result === 'on' ? '<span class="tag on">✓ On plan</span>' : `<span class="tag over">+${overMinutes(b)}m over</span>`;
    html += `
      <button class="block c-${esc(b.color)} ${b.status} ${compact ? 'compact' : ''}" style="top:${y(b.start)}px;height:${h}px" data-action="open-block" data-id="${b.id}">
        <span class="b-emoji">${esc(b.emoji)}</span>
        <span class="b-main"><span class="b-title">${esc(b.title)}</span><span class="b-time">${fmtRange(b.start, b.minutes)} · ${b.minutes} pts</span></span>
        ${tag}
      </button>`;
  }
  if (k === todayKey()) {
    const n = nowMinutes();
    if (n >= r0 && n <= r1) html += `<div class="now-line" id="now-line" style="top:${y(n)}px"></div>`;
  }
  const height = TOP_PAD * 2 + (r1 - r0) * PX;
  return `<div class="timeline ${readOnly ? 'ro' : ''}" id="timeline" data-action="timeline-tap" data-r0="${r0}" style="height:${height}px">${html}</div>`;
}

const overMinutes = (b) => Math.max(0, Math.floor((b.actualSec || 0) / 60) - b.minutes);

function afterPlan() {
  if (!ui.scrollTimeline) return;
  ui.scrollTimeline = false;
  const tl = $('#timeline');
  if (!tl) return;
  const target = $('#now-line') || $('.block', tl);
  if (target) {
    const top = target.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.3;
    if (top > 0) window.scrollTo({ top });
  }
}

/* ---------- Timer view ---------- */
function viewTimer() {
  if (state.active) return timerActiveHtml();
  if (state.passing) return passingHtml();
  return timerIdleHtml();
}

const RING_DEFS = `<defs><linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--accent)"/><stop offset="1" style="stop-color:var(--accent-2)"/></linearGradient></defs>`;
const ringSvg = () => `
  <svg class="ring" viewBox="0 0 120 120" aria-hidden="true">${RING_DEFS}
    <circle class="track" cx="60" cy="60" r="52"/>
    <circle class="prog" id="ring-prog" cx="60" cy="60" r="52" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>
  </svg>`;

function timerActiveHtml() {
  const a = state.active;
  const b = findBlock(a.dateKey, a.blockId);
  if (!b) return timerIdleHtml();
  return `
  <section class="card timer-card" id="timer-card">
    <div class="eyebrow">Now doing</div>
    <h1 class="timer-title">${esc(b.emoji)} ${esc(b.title)}</h1>
    <div class="ring-wrap">
      ${ringSvg()}
      <div class="ring-center"><div class="t-main" id="t-main">0:00</div><div class="t-sub" id="t-sub"></div></div>
    </div>
    <div class="status-pill" id="t-status">On track</div>
    <div class="timer-stats">
      <div class="stat"><small>Planned</small><b>${fmtDur(b.minutes)}</b></div>
      <div class="stat"><small>Actual</small><b id="t-elapsed">0:00</b></div>
      <div class="stat"><small>Ends at</small><b id="t-ends">–</b></div>
    </div>
    <div class="btn-row">
      ${a.paused
        ? '<button class="btn lg" data-action="timer-resume">▶ Resume</button>'
        : '<button class="btn lg" data-action="timer-pause">❚❚ Pause</button>'}
      <button class="btn primary lg" data-action="timer-finish">✓ Done</button>
    </div>
    <button class="link danger" data-action="timer-cancel">Cancel timer</button>
  </section>
  <p class="muted" style="text-align:center">Finish within ${fmtDur(b.minutes)} to stay on plan and earn coins. Going over uses extra points.</p>`;
}

function updateTimerDom() {
  const a = state.active;
  const card = $('#timer-card');
  if (!a || !card) return;
  const b = findBlock(a.dateKey, a.blockId);
  if (!b) return;
  const sec = timerElapsed(a);
  const plannedSec = b.minutes * 60;
  const over = Math.floor(sec / 60) > b.minutes;
  const timeUp = sec >= plannedSec;
  card.classList.toggle('over', timeUp);
  card.classList.toggle('paused', !!a.paused);
  $('#t-main').textContent = timeUp ? `+${fmtTimer(sec - plannedSec)}` : fmtTimer(Math.ceil(plannedSec - sec));
  $('#t-sub').textContent = timeUp ? 'past your plan' : `left of ${fmtDur(b.minutes)}`;
  $('#t-elapsed').textContent = fmtTimer(sec);
  const endsAt = new Date(Date.now() + Math.max(0, plannedSec - sec) * 1000);
  $('#t-ends').textContent = timeUp ? 'Now' : a.paused ? 'Paused' : fmtClock(endsAt.getHours() * 60 + endsAt.getMinutes());
  $('#ring-prog').setAttribute('stroke-dashoffset', String(100 - Math.min(1, sec / plannedSec) * 100));
  $('#t-status').textContent = a.paused
    ? '❚❚ Paused'
    : over ? `Over by ${fmtDur(Math.floor(sec / 60) - b.minutes)} · using extra points`
    : timeUp ? "⏰ Time's up! Tap Done to start passing time"
    : '✓ On track';
}

function passingHtml() {
  const p = state.passing;
  const next = findBlock(p.dateKey, p.nextId);
  const remaining = (p.endsAt - Date.now()) / 1000;
  const done = remaining <= 0;
  return `
  <section class="card timer-card passing-card ${done ? 'done' : ''}" id="passing-card">
    <div class="eyebrow">Passing time</div>
    <h1 class="timer-title">${done ? "Time to switch! 🔔" : 'Wrap up & switch 🔄'}</h1>
    <div class="ring-wrap">
      ${ringSvg()}
      <div class="ring-center"><div class="t-main" id="p-main">${fmtTimer(Math.max(0, remaining))}</div><div class="t-sub">of ${p.minutes} min</div></div>
    </div>
    ${next ? `
      <div class="next-card">
        <span class="emoji-lg">${esc(next.emoji)}</span>
        <div><small>Up next</small><div><b>${esc(next.title)}</b> · ${fmtDur(next.minutes)}</div></div>
      </div>` : ''}
    <div class="btn-row">
      ${next ? `<button class="btn primary lg" data-action="start-block" data-k="${p.dateKey}" data-id="${next.id}">▶ Start ${esc(next.title)}${done ? '' : ' now'}</button>` : ''}
      <button class="btn lg" data-action="passing-skip">${done ? 'Not yet' : 'Skip'}</button>
    </div>
  </section>
  <p class="muted" style="text-align:center">Passing time doesn't use any points. Save your game, grab a snack, get ready.</p>`;
}

function updatePassingDom() {
  const p = state.passing;
  if (!p || !$('#passing-card')) return;
  const remaining = Math.max(0, (p.endsAt - Date.now()) / 1000);
  $('#p-main').textContent = fmtTimer(Math.ceil(remaining));
  $('#ring-prog').setAttribute('stroke-dashoffset', String(100 - (remaining / (p.minutes * 60)) * 100));
}

function timerIdleHtml() {
  const k = todayKey();
  const blocks = sortedBlocks(k);
  const planned = blocks.filter((b) => b.status === 'planned');
  const done = blocks.filter((b) => b.status === 'done');
  const next = planned[0];

  let hero;
  if (next) {
    hero = `
      <div class="eyebrow">Up next</div>
      <div class="up-next">
        <span class="emoji-xl">${esc(next.emoji)}</span>
        <div><h2>${esc(next.title)}</h2><p class="muted">${fmtRange(next.start, next.minutes)} · ${next.minutes} points</p></div>
      </div>
      <button class="btn primary lg wide" data-action="start-block" data-k="${k}" data-id="${next.id}">▶ Start timer</button>`;
  } else if (blocks.length) {
    hero = `<div class="empty"><div class="emoji-xl">🏁</div><h2>All done for today!</h2><p>Nice work. Plan more blocks if you still have points left.</p><button class="btn" data-action="go" data-tab="plan">Open planner</button></div>`;
  } else {
    hero = `<div class="empty"><div class="emoji-xl">🗓️</div><h2>Nothing planned yet</h2><p>Add blocks in the day planner, then start a timer here.</p><button class="btn primary" data-action="plan-and-add">＋ Plan my day</button></div>`;
  }

  const laterList = planned.slice(1).map((b) => `
    <li>
      <span class="emoji">${esc(b.emoji)}</span>
      <div class="l-main"><b>${esc(b.title)}</b><span>${fmtRange(b.start, b.minutes)} · ${b.minutes} pts</span></div>
      <button class="btn sm" data-action="start-block" data-k="${k}" data-id="${b.id}">▶ Start</button>
    </li>`).join('');

  const onCount = done.filter((b) => b.result === 'on').length;
  const coinsToday = done.reduce((s, b) => s + (b.coins || 0), 0);
  const results = done.map((b) => `
    <li>
      <span class="emoji">${esc(b.emoji)}</span>
      <div class="l-main"><b>${esc(b.title)}</b><span>Planned ${fmtDur(b.minutes)} · Actual ${fmtTimer(b.actualSec)}</span></div>
      ${b.result === 'on' ? '<span class="tag on">✓ On plan</span>' : `<span class="tag over">+${overMinutes(b)}m over</span>`}
      ${b.coins ? `<span class="coin-tag"><span class="coin"></span>+${b.coins}</span>` : ''}
    </li>`).join('');

  return `
  <section class="card">${hero}</section>
  ${laterList ? `<section class="card"><div class="section-head"><h2>Later today</h2></div><ul class="list">${laterList}</ul></section>` : ''}
  ${done.length ? `
  <section class="card">
    <div class="section-head"><h2>Today's results</h2></div>
    <div class="summary-row">
      <div class="stat"><small>On plan</small><b style="color:var(--good)">${onCount}</b></div>
      <div class="stat"><small>Went over</small><b style="color:var(--warn)">${done.length - onCount}</b></div>
      <div class="stat"><small>Coins</small><b>${coinsToday}</b></div>
    </div>
    <ul class="list">${results}</ul>
  </section>` : ''}`;
}

function afterTimer() {
  updateTimerDom();
  updatePassingDom();
}

/* ---------- Shop view ---------- */
function viewShop() {
  const owns = (id) => state.owned.includes(id);
  const canAfford = (n) => state.coins >= n;
  const buyBtn = (kind, id, cost) =>
    `<button class="btn sm ${canAfford(cost) ? 'primary' : ''}" data-action="buy" data-kind="${kind}" data-id="${id}" ${canAfford(cost) ? '' : 'disabled'}>${coinHtml(cost)}</button>`;

  const myBadges = BADGES.filter((b) => owns(`badge:${b.id}`));
  const today = todayKey();

  const bonusItems = BONUSES.map((b) => `
    <div class="item">
      <div class="i-icon">⚡</div>
      <div><div class="i-name">+${b.points} points</div><div class="i-desc">Extra minutes for today</div></div>
      ${buyBtn('bonus', b.id, b.cost)}
    </div>`).join('');

  const themeItems = THEMES.map((t) => {
    const owned = owns(`theme:${t.id}`);
    const equipped = S().skin === t.id;
    const btn = equipped
      ? '<button class="btn sm" disabled>✓ Using</button>'
      : owned
        ? `<button class="btn sm" data-action="equip" data-id="${t.id}">Use</button>`
        : buyBtn('theme', t.id, t.cost);
    return `
      <div class="item ${owned ? 'owned' : ''}">
        <div class="swatch" style="background:linear-gradient(135deg,${t.colors[0]},${t.colors[1]})"></div>
        <div class="i-name">${esc(t.name)}</div>
        ${btn}
      </div>`;
  }).join('');

  const badgeItems = BADGES.map((b) => {
    const owned = owns(`badge:${b.id}`);
    return `
      <div class="item ${owned ? 'owned' : ''}">
        <div class="i-icon">${b.emoji}</div>
        <div class="i-name">${esc(b.name)}</div>
        ${owned ? '<button class="btn sm" disabled>✓ Owned</button>' : buyBtn('badge', b.id, b.cost)}
      </div>`;
  }).join('');

  const customItems = state.customRewards.map((r) => `
    <li>
      <span class="emoji">${esc(r.emoji || '🎁')}</span>
      <div class="l-main"><b>${esc(r.name)}</b><span>${coinHtml(r.cost)}</span></div>
      <button class="btn sm ${canAfford(r.cost) ? 'primary' : ''}" data-action="buy" data-kind="custom" data-id="${r.id}" ${canAfford(r.cost) ? '' : 'disabled'}>Redeem</button>
      <button class="icon-btn" data-action="delete-reward" data-id="${r.id}" aria-label="Delete ${esc(r.name)}" title="Delete">🗑</button>
    </li>`).join('');

  const history = state.redemptions.slice(0, 12).map((r) => `
    <li>
      <span class="emoji">${esc(r.emoji || '🎁')}</span>
      <div class="l-main"><b>${esc(r.name)}</b><span>${new Date(r.at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span></div>
      <span class="coin-tag">−${r.cost}</span>
    </li>`).join('');

  return `
  <section class="card shop-hero">
    <span class="coin" aria-hidden="true"></span>
    <div>
      <div class="big">${state.coins} coins</div>
      <p>Finish a block on time to earn 1 coin per 5 minutes. Every ${STREAK_EVERY} in a row = +${STREAK_BONUS} bonus.${state.stats.streak ? ` Current streak: 🔥 ${state.stats.streak}` : ''}</p>
    </div>
  </section>

  <section class="card">
    <div class="section-head"><h2>My rewards</h2><span class="muted">Your own prizes</span></div>
    ${customItems ? `<ul class="list">${customItems}</ul>` : '<p class="muted">Add your own rewards, like “Pizza night” or “Stay up 30 min later”.</p>'}
    <form class="add-reward" id="reward-form" autocomplete="off">
      <input type="text" name="emoji" maxlength="8" placeholder="🎁" aria-label="Reward emoji">
      <input type="text" name="name" maxlength="40" placeholder="Reward name" aria-label="Reward name" required>
      <input type="number" name="cost" min="1" max="9999" inputmode="numeric" placeholder="Coins" aria-label="Cost in coins" required>
      <button class="btn" type="submit">＋ Add reward</button>
    </form>
  </section>

  <section class="card">
    <div class="section-head"><h2>Bonus points</h2><span class="muted">Today: ${budget(today)} pts budget</span></div>
    <div class="grid">${bonusItems}</div>
  </section>

  <section class="card">
    <div class="section-head"><h2>Themes</h2></div>
    <div class="grid">${themeItems}</div>
  </section>

  <section class="card">
    <div class="section-head"><h2>Badges</h2></div>
    ${myBadges.length ? `<div class="field-label" style="margin-bottom:8px">Trophy shelf</div><div class="shelf" style="margin-bottom:16px">${myBadges.map((b) => `<div class="badge"><span>${b.emoji}</span>${esc(b.name)}</div>`).join('')}</div>` : ''}
    <div class="grid">${badgeItems}</div>
  </section>

  ${history ? `<section class="card"><div class="section-head"><h2>Recent purchases</h2></div><ul class="list">${history}</ul></section>` : ''}`;
}

function afterShop() {
  const f = $('#reward-form');
  f?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = f.elements.name.value.trim();
    const cost = Math.round(Number(f.elements.cost.value));
    if (!name) return toast('Give your reward a name.');
    if (!Number.isFinite(cost) || cost < 1 || cost > 9999) return toast('Cost must be between 1 and 9999 coins.');
    state.customRewards.push({ id: uid(), name, cost, emoji: f.elements.emoji.value.trim() || '🎁' });
    save();
    render();
    toast(`Added “${name}” to your rewards`);
  });
}

/* ---------- Settings view ---------- */
function viewSettings() {
  const s = S();
  const st = state.stats;
  const rate = st.blocksDone ? Math.round((st.onTime / st.blocksDone) * 100) : 0;
  const hourOpts = (from, to, sel) => {
    let o = '';
    for (let h = from; h <= to; h++) o += `<option value="${h}" ${h === sel ? 'selected' : ''}>${fmtHour(h)}${h === 24 ? ' (midnight)' : ''}</option>`;
    return o;
  };
  const ownedThemes = THEMES.filter((t) => state.owned.includes(`theme:${t.id}`));
  const todayPlanned = spent(todayKey());

  return `
  <section class="card">
    <div class="section-head"><h2>Time points</h2></div>
    <div class="settings-list">
      <div class="setting">
        <div class="s-text"><b>Daily points</b><span>Points you get each day. ${s.dailyPoints} points = ${fmtDur(s.dailyPoints)}.</span></div>
        <div class="stepper">
          <button type="button" data-action="step-setting" data-key="dailyPoints" data-d="-15" aria-label="Less">−</button>
          <input type="number" inputmode="numeric" min="0" max="1440" value="${s.dailyPoints}" data-setting="dailyPoints" aria-label="Daily points">
          <button type="button" data-action="step-setting" data-key="dailyPoints" data-d="15" aria-label="More">+</button>
        </div>
        ${todayPlanned > s.dailyPoints + (peekDay(todayKey()).bonus || 0) ? `<p class="muted" style="color:var(--warn);width:100%">Today already has ${todayPlanned} points planned — more than your budget.</p>` : ''}
      </div>
      <div class="setting">
        <div class="s-text"><b>Passing time</b><span>Break between blocks to finish up and switch tasks. Doesn't cost points.</span></div>
        <div style="width:100%">
          <div class="range-wrap">
            <input type="range" min="5" max="10" step="1" value="${s.passingMinutes}" data-setting="passingMinutes" aria-label="Passing time in minutes">
            <span class="range-val" id="passing-val">${s.passingMinutes} min</span>
          </div>
          <div class="range-ticks"><span>5</span><span>6</span><span>7</span><span>8</span><span>9</span><span>10</span></div>
        </div>
      </div>
      <div class="setting">
        <div class="s-text"><b>Planner hours</b><span>The hours shown on your day planner.</span></div>
        <div class="row2" style="width:100%">
          <label class="field"><span>From</span><select data-setting="dayStartHour">${hourOpts(0, 23, s.dayStartHour)}</select></label>
          <label class="field"><span>To</span><select data-setting="dayEndHour">${hourOpts(1, 24, s.dayEndHour)}</select></label>
        </div>
      </div>
    </div>
  </section>

  <section class="card">
    <div class="section-head"><h2>Look & feel</h2></div>
    <div class="settings-list">
      <div class="setting">
        <div class="s-text"><b>Appearance</b><span>Auto follows your device.</span></div>
        <div class="segmented" role="group" aria-label="Appearance">
          ${['auto', 'light', 'dark'].map((m) => `<button type="button" class="${s.appearance === m ? 'on' : ''}" data-action="appearance" data-v="${m}" aria-pressed="${s.appearance === m}">${m === 'auto' ? 'Auto' : m === 'light' ? '☀️ Light' : '🌙 Dark'}</button>`).join('')}
        </div>
      </div>
      <div class="setting">
        <div class="s-text"><b>Color theme</b><span>Unlock more in the shop.</span></div>
        <div class="theme-dots">
          ${ownedThemes.map((t) => `<button type="button" class="theme-dot ${s.skin === t.id ? 'on' : ''}" style="background:linear-gradient(135deg,${t.colors[0]},${t.colors[1]})" data-action="equip" data-id="${t.id}" aria-label="${esc(t.name)} theme" title="${esc(t.name)}"></button>`).join('')}
          <button type="button" class="btn sm" data-action="go" data-tab="shop">Shop</button>
        </div>
      </div>
      <div class="setting">
        <div class="s-text"><b>Sounds</b><span>Chime when time's up and when you earn coins.</span></div>
        <label class="switch"><input type="checkbox" data-setting="sound" ${s.sound ? 'checked' : ''} aria-label="Sounds"><i></i></label>
      </div>
      ${IN_CLAUDE ? '' : `<div class="setting">
        <div class="s-text"><b>Notifications</b><span>Alert when a block or passing time ends while TimeBank is in the background. Keep the app open (it can be minimized).</span></div>
        <label class="switch"><input type="checkbox" data-setting="notify" ${s.notify ? 'checked' : ''} aria-label="Notifications"><i></i></label>
      </div>`}
    </div>
  </section>

  <section class="card">
    <div class="section-head"><h2>My stats</h2></div>
    <div class="stats-grid">
      <div class="stat"><small>Blocks done</small><b>${st.blocksDone}</b></div>
      <div class="stat"><small>On plan</small><b>${rate}%</b></div>
      <div class="stat"><small>Best streak</small><b>🔥 ${st.bestStreak}</b></div>
      <div class="stat"><small>Coins earned</small><b>${st.coinsEarned}</b></div>
    </div>
  </section>

  <section class="card">
    <div class="section-head"><h2>Your data</h2></div>
    <p class="muted" style="margin-bottom:12px"><span id="sync-note">${esc(syncNote())}</span> <span id="persist-note"></span></p>
    <div class="btn-row">
      ${!IN_CLAUDE || sync.downloads ? '<button class="btn" data-action="export">⬇ Export backup</button>' : ''}
      <button class="btn" data-action="import">⬆ Import backup</button>
    </div>
    <div style="margin-top:14px"><button class="link danger" data-action="reset">Reset everything…</button></div>
  </section>`;
}

function afterSettings() {
  if (IN_CLAUDE) return;
  navigator.storage?.persisted?.().then((p) => {
    const el = $('#persist-note');
    if (el && p) el.textContent = 'Storage is protected from automatic cleanup.';
  }).catch(() => {});
}

const VIEWS = { plan: viewPlan, timer: viewTimer, shop: viewShop, settings: viewSettings };
const AFTER = { plan: afterPlan, timer: afterTimer, shop: afterShop, settings: afterSettings };

/* ---------------- Modal helpers ---------------- */
const modal = () => $('#modal');
function openModal(html) {
  const d = modal();
  d.innerHTML = html;
  if (!d.open) d.showModal();
}
function closeModal() {
  const d = modal();
  if (d.open) d.close();
  d.innerHTML = '';
}

function confirmBox({ title, body = '', ok = 'OK', danger = false, onOk }) {
  openModal(`
    <div class="sheet">
      <div class="sheet-head"><h2>${title}</h2></div>
      ${body ? `<p class="muted" style="font-size:.95rem">${body}</p>` : ''}
      <div class="sheet-foot">
        <button class="btn ghost" data-action="close-modal">Cancel</button>
        <button class="btn ${danger ? 'danger' : 'primary'}" id="confirm-ok">${ok}</button>
      </div>
    </div>`);
  $('#confirm-ok').addEventListener('click', () => {
    closeModal();
    onOk();
  }, { once: true });
}

/* ---------- Add / edit block ---------- */
function openBlockForm({ k, block, start }) {
  const editing = !!block;
  const left = pointsLeft(k);
  const minutes = block?.minutes ?? clamp(Math.min(30, left), MIN_BLOCK, MAX_BLOCK);
  const startMin = block?.start ?? start ?? findSlot(k, minutes, defaultStart(k)) ?? findSlot(k, minutes, 0) ?? defaultStart(k);
  const b = {
    title: block?.title ?? '',
    emoji: block?.emoji ?? '📚',
    color: block?.color ?? 'violet',
    minutes,
    start: startMin,
  };

  openModal(`
  <form class="sheet" id="block-form" novalidate>
    <div class="sheet-head">
      <h2>${editing ? 'Edit block' : 'New block'} <span class="muted">· ${dayLabel(k)}</span></h2>
      <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">✕</button>
    </div>
    ${editing ? '' : `<div class="presets">${PRESETS.map((p, i) => `<button type="button" class="chip" data-action="preset" data-i="${i}">${p.emoji} ${esc(p.title)} <small>${p.minutes}m</small></button>`).join('')}</div>`}
    <label class="field"><span>What are you doing?</span>
      <input type="text" name="title" maxlength="40" value="${esc(b.title)}" placeholder="e.g. Homework" autocomplete="off" required>
    </label>
    <div class="field"><span>Icon</span>
      <div class="emoji-grid">${EMOJIS.map((e) => `<button type="button" class="emoji-opt ${e === b.emoji ? 'on' : ''}" data-action="pick-emoji" data-v="${e}" aria-label="${e}">${e}</button>`).join('')}</div>
    </div>
    <div class="row2">
      <label class="field"><span>Minutes = points</span>
        <div class="stepper">
          <button type="button" data-action="step-min" data-d="-5" aria-label="5 fewer minutes">−</button>
          <input type="number" name="minutes" inputmode="numeric" min="${MIN_BLOCK}" max="${MAX_BLOCK}" value="${b.minutes}">
          <button type="button" data-action="step-min" data-d="5" aria-label="5 more minutes">+</button>
        </div>
      </label>
      <label class="field"><span>Starts at</span>
        <input type="time" name="start" step="300" value="${toTimeInput(b.start)}">
      </label>
    </div>
    <div class="quick-min">${[15, 20, 30, 45, 60, 90].map((m) => `<button type="button" class="chip sm" data-action="set-min" data-v="${m}">${fmtDur(m)}</button>`).join('')}</div>
    <div class="field"><span>Color</span>
      <div class="color-row">${COLORS.map((c) => `<button type="button" class="color-opt c-${c} ${c === b.color ? 'on' : ''}" data-action="pick-color" data-v="${c}" aria-label="${c}"></button>`).join('')}</div>
    </div>
    <div class="form-status" id="form-status" aria-live="polite"></div>
    <div class="sheet-foot">
      ${editing ? `<button type="button" class="btn danger" data-action="delete-block" data-k="${k}" data-id="${block.id}">Delete</button>` : ''}
      <button type="submit" class="btn primary" id="form-submit">${editing ? 'Save changes' : 'Add block'}</button>
    </div>
  </form>`);

  const f = $('#block-form');
  f.dataset.k = k;
  f.dataset.id = block?.id || '';
  f.dataset.emoji = b.emoji;
  f.dataset.color = b.color;
  f.dataset.startTouched = editing || start != null ? '1' : '';
  f.elements.start.addEventListener('input', () => (f.dataset.startTouched = '1'));
  f.addEventListener('input', () => updateBlockForm(f));
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    submitBlockForm(f);
  });
  updateBlockForm(f);
}

function readBlockForm(f) {
  return {
    k: f.dataset.k,
    id: f.dataset.id || null,
    title: f.elements.title.value.trim(),
    minutes: Math.round(Number(f.elements.minutes.value)),
    start: fromTimeInput(f.elements.start.value),
    emoji: f.dataset.emoji,
    color: f.dataset.color,
  };
}

function updateBlockForm(f, { autoSlot = false } = {}) {
  let v = readBlockForm(f);
  // If the start time was picked automatically, slide it to the next free slot when the length changes.
  if (autoSlot && !f.dataset.startTouched && Number.isFinite(v.minutes)) {
    const slot = findSlot(v.k, v.minutes, defaultStart(v.k), v.id) ?? findSlot(v.k, v.minutes, 0, v.id);
    if (slot != null) {
      f.elements.start.value = toTimeInput(slot);
      v = readBlockForm(f);
    }
  }
  const res = validateBlock(v.k, v.start, v.minutes, v.id);
  const box = $('#form-status');
  const submit = $('#form-submit');
  if (res.ok) {
    box.className = 'form-status ok';
    box.innerHTML = `<span>${Number.isFinite(v.start) ? `${fmtRange(v.start, v.minutes)} · ` : ''}Uses <b>${v.minutes}</b> points · <b>${res.after}</b> left after</span>`;
    submit.disabled = !v.title;
  } else {
    box.className = 'form-status err';
    box.innerHTML = `<span>${esc(res.error)}</span>
      ${res.slot != null ? `<button type="button" class="link" data-action="use-slot" data-v="${res.slot}">Move to ${fmtClock(res.slot)}</button>` : ''}
      ${res.maxMinutes ? `<button type="button" class="link" data-action="set-min" data-v="${res.maxMinutes}">Use ${res.maxMinutes} minutes</button>` : ''}`;
    submit.disabled = true;
  }
}

function submitBlockForm(f) {
  const v = readBlockForm(f);
  if (!v.title) {
    toast('Give your block a name.');
    f.elements.title.focus();
    return;
  }
  const res = validateBlock(v.k, v.start, v.minutes, v.id);
  if (!res.ok) {
    updateBlockForm(f);
    return;
  }
  const day = ensureDay(v.k);
  if (v.id) {
    const b = findBlock(v.k, v.id);
    if (b) Object.assign(b, { title: v.title, minutes: v.minutes, start: v.start, emoji: v.emoji, color: v.color });
    toast('Block updated');
  } else {
    day.blocks.push({
      id: uid(), title: v.title, emoji: v.emoji, color: v.color,
      start: v.start, minutes: v.minutes, status: 'planned',
      actualSec: 0, result: null, coins: 0,
    });
    toast(`${v.emoji} ${v.title} added · ${v.minutes} points`);
  }
  save();
  closeModal();
  render();
}

/* ---------- Block details ---------- */
function openBlockSheet(k, id) {
  const b = findBlock(k, id);
  if (!b) return;
  const isPast = k < todayKey();
  const isToday = k === todayKey();
  let body = '';
  let actions = '';
  if (b.status === 'planned') {
    body = `<p class="muted">Uses ${b.minutes} points. Start the timer when you begin.</p>`;
    actions = `
      <button class="btn danger" data-action="delete-block" data-k="${k}" data-id="${b.id}">Delete</button>
      ${isPast ? '' : `<button class="btn" data-action="edit-block" data-k="${k}" data-id="${b.id}">Edit</button>`}
      ${isToday ? `<button class="btn primary" data-action="start-block" data-k="${k}" data-id="${b.id}">▶ Start timer</button>` : ''}`;
    if (!isToday && !isPast) body += '<p class="muted">You can start the timer on the day of this block.</p>';
  } else if (b.status === 'active') {
    body = `<p class="muted">The timer is running for this block.</p>`;
    actions = `<button class="btn primary" data-action="go" data-tab="timer">Go to timer</button>`;
  } else {
    body = `
      <div class="timer-stats">
        <div class="stat"><small>Planned</small><b>${fmtDur(b.minutes)}</b></div>
        <div class="stat"><small>Actual</small><b>${fmtTimer(b.actualSec)}</b></div>
        <div class="stat"><small>Result</small><b style="color:${b.result === 'on' ? 'var(--good)' : 'var(--warn)'}">${b.result === 'on' ? 'On plan' : `+${overMinutes(b)}m over`}</b></div>
      </div>
      ${b.coins ? `<p class="muted" style="text-align:center">Earned ${coinHtml(b.coins)} coins</p>` : ''}`;
    actions = `<button class="btn danger" data-action="delete-block" data-k="${k}" data-id="${b.id}">Delete</button><button class="btn" data-action="close-modal">Close</button>`;
  }
  openModal(`
    <div class="sheet">
      <div class="sheet-head">
        <div class="detail-head"><span class="emoji-xl">${esc(b.emoji)}</span><div><h2>${esc(b.title)}</h2><p>${dayLabel(k)} · ${fmtRange(b.start, b.minutes)}</p></div></div>
        <button class="icon-btn" data-action="close-modal" aria-label="Close">✕</button>
      </div>
      ${body}
      <div class="sheet-foot">${actions}</div>
    </div>`);
}

/* ---------------- Timer logic ---------------- */
function startBlock(k, id) {
  const b = findBlock(k, id);
  if (!b) return;
  if (k !== todayKey()) return toast('You can only start blocks planned for today.');
  if (state.active) {
    const cur = findBlock(state.active.dateKey, state.active.blockId);
    if (cur && cur.id !== id) {
      go('timer');
      return toast(`Finish or cancel ${cur.title} first.`);
    }
  }
  if (b.status !== 'planned') return;
  b.status = 'active';
  state.passing = null;
  state.active = { dateKey: k, blockId: id, startedAt: Date.now(), accSec: 0, paused: false, alerted: false };
  save();
  closeModal();
  unlockAudio();
  if (S().notify && !IN_CLAUDE) requestNotify(false);
  go('timer');
}

function pauseTimer() {
  const a = state.active;
  if (!a || a.paused) return;
  a.accSec = timerElapsed(a);
  a.paused = true;
  save();
  render();
}
function resumeTimer() {
  const a = state.active;
  if (!a || !a.paused) return;
  a.startedAt = Date.now();
  a.paused = false;
  save();
  render();
}
function cancelTimer() {
  const a = state.active;
  if (!a) return;
  const b = findBlock(a.dateKey, a.blockId);
  if (b) b.status = 'planned';
  state.active = null;
  save();
  render();
  toast('Timer cancelled — the block is back in your plan.');
}

function coinsFor(b, sec) {
  return Math.max(1, Math.round(Math.min(sec / 60, b.minutes) / 5));
}

function finishTimer() {
  const a = state.active;
  if (!a) return;
  const b = findBlock(a.dateKey, a.blockId);
  const sec = timerElapsed(a);
  state.active = null;
  if (!b) { save(); render(); return; }

  b.status = 'done';
  b.actualSec = Math.round(sec);
  b.finishedAt = Date.now();
  const onPlan = Math.floor(sec / 60) <= b.minutes;
  b.result = onPlan ? 'on' : 'over';

  const st = state.stats;
  st.blocksDone++;
  let earned = 0, streakBonus = 0;
  if (onPlan) {
    earned = coinsFor(b, sec);
    st.onTime++;
    st.streak++;
    st.bestStreak = Math.max(st.bestStreak, st.streak);
    if (st.streak % STREAK_EVERY === 0) streakBonus = STREAK_BONUS;
  } else {
    st.streak = 0;
  }
  b.coins = earned + streakBonus;
  state.coins += b.coins;
  st.coinsEarned += b.coins;

  const next = a.dateKey === todayKey() ? nextPlanned(a.dateKey, b) : null;
  const gap = S().passingMinutes;
  if (next) {
    state.passing = { dateKey: a.dateKey, fromId: b.id, nextId: next.id, endsAt: Date.now() + gap * 60000, minutes: gap, alerted: false };
  }
  save();
  render();
  showResult(b, { earned, streakBonus, next, gap });
  if (b.coins) {
    bumpCoins();
    confetti();
    chime('coins');
  }
}

function showResult(b, { earned, streakBonus, next, gap }) {
  const on = b.result === 'on';
  openModal(`
    <div class="sheet result">
      <div class="emoji-xl">${on ? '🎉' : '⏰'}</div>
      <h2>${on ? 'You stayed on plan!' : `You went over by ${fmtDur(overMinutes(b))}`}</h2>
      <div class="timer-stats">
        <div class="stat"><small>Planned</small><b>${fmtDur(b.minutes)}</b></div>
        <div class="stat"><small>Actual</small><b>${fmtTimer(b.actualSec)}</b></div>
        <div class="stat"><small>Coins</small><b>+${b.coins}</b></div>
      </div>
      ${on
        ? `<p class="muted">${earned} coin${earned === 1 ? '' : 's'} for ${esc(b.title)}${streakBonus ? ` + ${streakBonus} streak bonus 🔥${state.stats.streak} in a row!` : state.stats.streak > 1 ? ` · 🔥 ${state.stats.streak} in a row` : ''}</p>`
        : `<p class="muted">That used ${overMinutes(b)} extra point${overMinutes(b) === 1 ? '' : 's'}. Finish on time next block to earn coins.</p>`}
      ${next ? `<p><b>${gap} minutes of passing time</b> before ${esc(next.emoji)} ${esc(next.title)}.</p>` : '<p class="muted">No more blocks planned for today.</p>'}
      <button class="btn primary lg wide" data-action="close-modal">${next ? 'Got it' : 'Nice!'}</button>
    </div>`);
}

function skipPassing() {
  state.passing = null;
  save();
  render();
}

/* ---------------- Shop logic ---------------- */
function buy(kind, id) {
  let name, cost, emoji, apply;
  if (kind === 'bonus') {
    const it = BONUSES.find((x) => x.id === id);
    if (!it) return;
    name = `+${it.points} bonus points`; cost = it.cost; emoji = '⚡';
    apply = () => {
      ensureDay(todayKey()).bonus += it.points;
      toast(`⚡ +${it.points} points added to today!`);
    };
  } else if (kind === 'theme') {
    const it = THEMES.find((x) => x.id === id);
    if (!it || state.owned.includes(`theme:${id}`)) return;
    name = `${it.name} theme`; cost = it.cost; emoji = '🎨';
    apply = () => {
      state.owned.push(`theme:${id}`);
      S().skin = id;
      toast(`🎨 ${it.name} theme unlocked and applied!`);
    };
  } else if (kind === 'badge') {
    const it = BADGES.find((x) => x.id === id);
    if (!it || state.owned.includes(`badge:${id}`)) return;
    name = `${it.name} badge`; cost = it.cost; emoji = it.emoji;
    apply = () => {
      state.owned.push(`badge:${id}`);
      toast(`${it.emoji} ${it.name} added to your trophy shelf!`);
    };
  } else if (kind === 'custom') {
    const it = state.customRewards.find((x) => x.id === id);
    if (!it) return;
    name = it.name; cost = it.cost; emoji = it.emoji || '🎁';
    apply = () => toast(`${emoji} Enjoy your reward: ${it.name}!`);
  } else return;

  if (state.coins < cost) return toast(`You need ${cost - state.coins} more coins.`);
  confirmBox({
    title: `${kind === 'custom' ? 'Redeem' : 'Buy'} ${esc(name)}?`,
    body: `This costs ${cost} coins. You'll have ${state.coins - cost} left.`,
    ok: `${kind === 'custom' ? 'Redeem' : 'Buy'} for ${cost}`,
    onOk: () => {
      if (state.coins < cost) return;
      state.coins -= cost;
      apply();
      state.redemptions.unshift({ id: uid(), name, emoji, cost, at: Date.now() });
      state.redemptions = state.redemptions.slice(0, 100);
      save();
      render();
      confetti();
      chime('coins');
    },
  });
}

/* ---------------- Settings logic ---------------- */
function setSetting(key, value) {
  const s = S();
  switch (key) {
    case 'dailyPoints': s.dailyPoints = clamp(Math.round(Number(value) || 0), 0, 1440); break;
    case 'passingMinutes': s.passingMinutes = clamp(Math.round(Number(value) || 7), 5, 10); break;
    case 'dayStartHour':
      s.dayStartHour = clamp(Number(value), 0, 23);
      if (s.dayEndHour <= s.dayStartHour) s.dayEndHour = s.dayStartHour + 1;
      break;
    case 'dayEndHour':
      s.dayEndHour = clamp(Number(value), 1, 24);
      if (s.dayStartHour >= s.dayEndHour) s.dayStartHour = s.dayEndHour - 1;
      break;
    case 'sound': s.sound = !!value; if (value) { unlockAudio(); chime('coins'); } break;
    case 'notify':
      s.notify = !!value;
      if (value) requestNotify(true);
      break;
    default: return;
  }
  save();
}

async function requestNotify(fromToggle) {
  if (!('Notification' in window)) {
    if (fromToggle) {
      toast('Notifications are not supported in this browser.');
      S().notify = false; save(); render();
    }
    return;
  }
  if (Notification.permission === 'granted') return;
  if (Notification.permission === 'denied') {
    if (fromToggle) toast('Notifications are blocked. Allow them in your browser settings.');
    return;
  }
  try {
    const p = await Notification.requestPermission();
    if (p !== 'granted' && fromToggle) {
      S().notify = false; save(); render();
      toast('Notifications not allowed — you’ll still get sounds in the app.');
    }
  } catch (e) { /* ignore */ }
}

function exportData() {
  const json = JSON.stringify(state, null, 2);
  const filename = `timebank-backup-${todayKey()}.json`;
  if (IN_CLAUDE) {
    if (!sync.downloads) return toast('Backups can’t be saved from this view.');
    sync.downloads.save({ filename, data: json })
      .then(() => toast('Backup saved'))
      .catch((e) => { if (e?.code !== 'declined') toast('Could not save the backup here.'); });
    return;
  }
  const blob = new Blob([json], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast('Backup downloaded');
}

function importData(file) {
  const reader = new FileReader();
  reader.onload = () => {
    let data;
    try {
      data = JSON.parse(reader.result);
    } catch (e) {
      return toast('That file is not a TimeBank backup.');
    }
    if (!data || typeof data !== 'object' || !data.settings || !data.days) return toast('That file is not a TimeBank backup.');
    confirmBox({
      title: 'Replace your data?',
      body: 'This replaces everything in TimeBank on this device with the backup.',
      ok: 'Import backup',
      danger: true,
      onOk: () => {
        state = normalize(data);
        save();
        render();
        toast('Backup imported ✓');
      },
    });
  };
  reader.readAsText(file);
}

/* ---------------- Account sync (when running as a claude.ai artifact) ----------------
   Each person's data lives privately under data/users/<their id>/ in the artifact's db:
   one "state" document for settings/coins/shop, plus one document per day of blocks.
   localStorage stays as an instant-load cache. */
const CORE_KEYS = ['version', 'settings', 'coins', 'active', 'passing', 'owned', 'customRewards', 'redemptions', 'stats'];
const sync = {
  status: IN_CLAUDE ? 'connecting' : 'device',
  ready: false, readonly: false,
  coreRef: null, daysCol: null, downloads: null,
  lastCore: '', lastDays: {}, chains: {}, timer: null,
};
const coreOf = (s) => Object.fromEntries(CORE_KEYS.map((k) => [k, s[k] ?? null]));
const clone = (v) => JSON.parse(JSON.stringify(v));
/** JSON with sorted keys, so the store's key order never looks like a change. */
function stable(v) {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`;
  return JSON.stringify(v ?? null);
}

function syncNote() {
  return {
    device: 'Everything is saved on this device automatically — nothing is sent anywhere. Export a backup to move to another device.',
    connecting: 'Connecting to your Claude account…',
    synced: 'Saved privately to your Claude account, so it’s all there whenever you open TimeBank, on any device. Only you can see it.',
    slow: 'Can’t reach your Claude account right now. Changes are kept in this browser until it reconnects.',
    local: 'Sign in to claude.ai to keep your data in your account. For now it’s saved in this browser only.',
    readonly: 'You have view-only access to this page, so your changes are only kept in this browser.',
  }[sync.status];
}
function setSyncStatus(st) {
  sync.status = st;
  const el = $('#sync-note');
  if (el) el.textContent = syncNote();
}

function syncQueue() {
  if (!sync.ready || sync.readonly) return;
  clearTimeout(sync.timer);
  sync.timer = setTimeout(syncFlush, 400);
}
function writeDoc(ref, data) {
  const key = ref.path;
  sync.chains[key] = (sync.chains[key] || Promise.resolve())
    .then(() => (data ? ref.set(data) : ref.delete()))
    .catch(onWriteError);
}
function syncFlush() {
  if (!sync.ready || sync.readonly) return;
  const core = coreOf(state);
  const cj = stable(core);
  if (cj !== sync.lastCore) {
    sync.lastCore = cj;
    writeDoc(sync.coreRef, clone(core));
  }
  for (const [k, day] of Object.entries(state.days)) {
    const j = stable(day);
    if (j !== sync.lastDays[k]) {
      sync.lastDays[k] = j;
      writeDoc(sync.daysCol.doc(k), clone(day));
    }
  }
  for (const k of Object.keys(sync.lastDays)) {
    if (!state.days[k]) {
      delete sync.lastDays[k];
      writeDoc(sync.daysCol.doc(k), null);
    }
  }
}
function onWriteError(e) {
  const code = e?.code;
  if (code === 'invalid_argument') {
    sync.readonly = true;
    setSyncStatus('readonly');
  } else if (code === 'quota_exceeded') {
    toast('Your TimeBank storage is full. Delete old days or reset to keep saving.', 5000);
  } else if (code === 'revoked' || code === 'not_granted' || code === 'capability_disabled' || code === 'capability_removed') {
    sync.ready = false;
    setSyncStatus('local');
  } else {
    // Transient: forget what we think is stored and try again shortly.
    sync.lastCore = '';
    sync.lastDays = {};
    setTimeout(syncQueue, 2000 + Math.random() * 2000);
  }
}

async function connectSync() {
  let db = null, user = null;
  try {
    [db, user, sync.downloads] = await Promise.all([window.claude.use('db'), window.claude.use('user'), window.claude.use('downloads')]);
  } catch (e) { /* treated as unavailable */ }
  const uid = db && user ? await user.id() : null;
  if (!db || !uid) {
    setSyncStatus('local');
    if (ui.tab === 'settings') render();
    return;
  }
  sync.coreRef = db.doc(`data/users/${uid}/state`);
  sync.daysCol = sync.coreRef.collection('days');
  const slow = setTimeout(() => { if (!sync.ready) setSyncStatus('slow'); }, 10000);
  let firstCore = null, firstDays = null;

  const start = () => {
    if (!firstCore || !firstDays || sync.ready) return;
    clearTimeout(slow);
    if (firstCore.exists) {
      const days = {};
      for (const d of firstDays.docs) days[d.id] = clone(d.data());
      state = normalize({ ...clone(firstCore.data()), days });
      tidyState();
      sync.lastCore = stable(coreOf(state));
      sync.lastDays = Object.fromEntries(Object.entries(state.days).map(([k, v]) => [k, stable(v)]));
    }
    // A first visit leaves lastCore empty, so whatever is in this browser gets uploaded.
    sync.ready = true;
    setSyncStatus('synced');
    saveLocal();
    syncFlush();
    if (!modal().open) render(); else renderChrome();
  };

  const subError = () => {
    clearTimeout(slow);
    sync.ready = false;
    setSyncStatus('local');
  };

  sync.coreRef.onSnapshot((snap) => {
    if (!sync.ready) {
      if (!snap.exists && snap.metadata.fromCache) return; // wait for the store's real answer
      firstCore = snap;
      return start();
    }
    if (!snap.exists || snap.metadata.hasPendingWrites) return;
    const data = snap.data();
    if (stable(data) === sync.lastCore) return; // our own write coming back
    state = normalize({ ...clone(data), days: state.days });
    sync.lastCore = stable(coreOf(state));
    saveLocal();
    if (!modal().open) render(); else renderChrome();
  }, subError);

  sync.daysCol.onSnapshot((qs) => {
    if (!sync.ready) {
      firstDays = qs;
      return start();
    }
    let changed = false;
    for (const ch of qs.docChanges()) {
      const id = ch.doc.id;
      if (ch.type === 'removed') {
        if (state.days[id] && sync.lastDays[id]) {
          delete state.days[id];
          delete sync.lastDays[id];
          changed = true;
        }
        continue;
      }
      const j = stable(ch.doc.data());
      if (j === sync.lastDays[id]) continue;
      state.days[id] = clone(ch.doc.data());
      sync.lastDays[id] = j;
      changed = true;
    }
    if (changed) {
      saveLocal();
      if (!modal().open) render(); else renderChrome();
    }
  }, subError);
}

/* ---------------- Feedback: toasts, sound, confetti, notifications ---------------- */
function toast(msg, ms = 2800) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  $('#toasts').append(el);
  setTimeout(() => el.classList.add('out'), ms);
  setTimeout(() => el.remove(), ms + 400);
}

function bumpCoins() {
  const p = $('.pill-coins');
  p.classList.remove('bump');
  void p.offsetWidth;
  p.classList.add('bump');
}

let actx = null;
function unlockAudio() {
  if (!S().sound) return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!actx) actx = new AC();
  if (actx.state === 'suspended') actx.resume().catch(() => {});
  return actx;
}
function chime(kind = 'alert') {
  if (!S().sound) return;
  const ctx = unlockAudio();
  if (!ctx) return;
  const notes = kind === 'coins' ? [988, 1319, 1760] : [784, 988, 784, 988, 1175];
  notes.forEach((f, i) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = kind === 'coins' ? 'triangle' : 'sine';
    o.frequency.value = f;
    const t = ctx.currentTime + i * (kind === 'coins' ? 0.09 : 0.16);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + 0.4);
  });
}

function alertUser(title, body) {
  chime('alert');
  navigator.vibrate?.([200, 100, 200, 100, 300]);
  toast(`${title}${body ? ` — ${body}` : ''}`, 5000);
  if (S().notify && document.hidden && 'Notification' in window && Notification.permission === 'granted') {
    const opts = { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'timebank', renotify: true };
    if (navigator.serviceWorker?.controller) {
      navigator.serviceWorker.ready.then((r) => r.showNotification(title, opts)).catch(() => {});
    } else {
      try { new Notification(title, opts); } catch (e) { /* ignore */ }
    }
  }
}

function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = $('#confetti');
  const ctx = c.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const W = window.innerWidth, H = window.innerHeight;
  c.width = W * dpr;
  c.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cs = getComputedStyle(document.documentElement);
  const palette = [cs.getPropertyValue('--accent'), cs.getPropertyValue('--accent-2'), '#f5b301', '#22c55e', '#3b82f6', '#ec4899'].map((s) => s.trim());
  const parts = Array.from({ length: 150 }, () => ({
    x: W / 2 + (Math.random() - 0.5) * 80,
    y: H * 0.38,
    vx: (Math.random() - 0.5) * 14,
    vy: -Math.random() * 13 - 4,
    w: 6 + Math.random() * 6,
    h: 4 + Math.random() * 4,
    rot: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.3,
    color: palette[Math.floor(Math.random() * palette.length)],
  }));
  const t0 = performance.now();
  (function frame(t) {
    ctx.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.vy += 0.32;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    if (t - t0 < 2400) requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, W, H);
  })(t0);
}

/* ---------------- Ticking clock ---------------- */
function tick() {
  const t = todayKey();
  if (t !== ui.lastToday) {
    // A new day started: new points!
    if (ui.viewDate === ui.lastToday) ui.viewDate = t;
    if (state.passing && state.passing.dateKey !== t) state.passing = null;
    ui.lastToday = t;
    save();
    render();
    return;
  }

  const a = state.active;
  if (a) {
    const b = findBlock(a.dateKey, a.blockId);
    if (!b) {
      state.active = null;
      save();
      render();
      return;
    }
    const sec = timerElapsed(a);
    if (!a.alerted && sec >= b.minutes * 60) {
      a.alerted = true;
      save();
      alertUser(`⏰ Time's up: ${b.title}`, 'Tap Done to start your passing time.');
    }
    if (ui.tab === 'timer') updateTimerDom();
    const timeUp = sec >= b.minutes * 60;
    document.title = `${a.paused ? '❚❚ ' : ''}${timeUp ? '+' + fmtTimer(sec - b.minutes * 60) : fmtTimer(b.minutes * 60 - sec)} · ${b.title} — TimeBank`;
  } else if (state.passing) {
    const p = state.passing;
    const remaining = (p.endsAt - Date.now()) / 1000;
    if (remaining <= 0 && !p.alerted) {
      p.alerted = true;
      save();
      const next = findBlock(p.dateKey, p.nextId);
      alertUser('🔔 Passing time is over', next ? `Time to start ${next.emoji} ${next.title}` : '');
      if (ui.tab === 'timer') render();
    }
    if (ui.tab === 'timer') updatePassingDom();
    document.title = remaining > 0 ? `${fmtTimer(Math.ceil(remaining))} passing — TimeBank` : '🔔 Time to switch — TimeBank';
  } else if (document.title !== 'TimeBank') {
    document.title = 'TimeBank';
  }

  // Keep the "now" line and live points fresh.
  if (a) updateLeftDisplays();
  if (ui.tab === 'plan' && ui.viewDate === t) {
    const line = $('#now-line');
    const tl = $('#timeline');
    if (line && tl) line.style.top = `${TOP_PAD + (nowMinutes() - Number(tl.dataset.r0)) * PX}px`;
  }
}

/* ---------------- Events ---------------- */
const ACTIONS = {
  'close-modal': () => closeModal(),
  go: (el) => go(el.dataset.tab),

  'day-prev': () => { ui.viewDate = shiftKey(ui.viewDate, -1); ui.scrollTimeline = true; render(); },
  'day-next': () => { ui.viewDate = shiftKey(ui.viewDate, 1); ui.scrollTimeline = true; render(); },
  'day-today': () => { ui.viewDate = todayKey(); ui.scrollTimeline = true; render(); },

  'add-block': () => openBlockForm({ k: ui.viewDate }),
  'plan-and-add': () => {
    ui.viewDate = todayKey();
    go('plan');
    openBlockForm({ k: ui.viewDate });
  },
  'timeline-tap': (el, e) => {
    if (el.classList.contains('ro')) return;
    const rect = el.getBoundingClientRect();
    const r0 = Number(el.dataset.r0);
    const raw = r0 + (e.clientY - rect.top - TOP_PAD) / PX;
    const start = clamp(Math.floor(raw / 5) * 5, 0, 1440 - MIN_BLOCK);
    openBlockForm({ k: ui.viewDate, start });
  },
  'open-block': (el) => openBlockSheet(ui.viewDate, el.dataset.id),
  'edit-block': (el) => {
    const b = findBlock(el.dataset.k, el.dataset.id);
    if (b && b.status === 'planned') openBlockForm({ k: el.dataset.k, block: b });
  },
  'delete-block': (el) => {
    const k = el.dataset.k, b = findBlock(k, el.dataset.id);
    if (!b) return;
    const body = b.status === 'done' && b.coins
      ? `Its ${blockCost(k, b)} points go back to ${dayLabel(k).toLowerCase()}, and the ${b.coins} coins it earned are removed.`
      : `Its ${blockCost(k, b)} points go back to ${dayLabel(k).toLowerCase()}.`;
    confirmBox({
      title: `Delete ${esc(b.emoji)} ${esc(b.title)}?`,
      body,
      ok: 'Delete',
      danger: true,
      onOk: () => {
        const day = ensureDay(k);
        if (state.active?.blockId === b.id) state.active = null;
        if (state.passing && (state.passing.nextId === b.id)) state.passing = null;
        if (b.status === 'done' && b.coins) state.coins = Math.max(0, state.coins - b.coins);
        day.blocks = day.blocks.filter((x) => x.id !== b.id);
        save();
        render();
        toast('Block deleted');
      },
    });
  },

  preset: (el) => {
    const f = $('#block-form');
    const p = PRESETS[Number(el.dataset.i)];
    if (!f || !p) return;
    f.elements.title.value = p.title;
    f.elements.minutes.value = p.minutes;
    f.dataset.emoji = p.emoji;
    f.dataset.color = p.color;
    $$('.emoji-opt', f).forEach((b) => b.classList.toggle('on', b.dataset.v === p.emoji));
    $$('.color-opt', f).forEach((b) => b.classList.toggle('on', b.dataset.v === p.color));
    $$('.presets .chip', f).forEach((c) => c.classList.toggle('on', c === el));
    updateBlockForm(f, { autoSlot: true });
  },
  'pick-emoji': (el) => {
    const f = $('#block-form');
    f.dataset.emoji = el.dataset.v;
    $$('.emoji-opt', f).forEach((b) => b.classList.toggle('on', b === el));
  },
  'pick-color': (el) => {
    const f = $('#block-form');
    f.dataset.color = el.dataset.v;
    $$('.color-opt', f).forEach((b) => b.classList.toggle('on', b === el));
  },
  'step-min': (el) => {
    const f = $('#block-form');
    const cur = Math.round(Number(f.elements.minutes.value)) || 0;
    const d = Number(el.dataset.d);
    const nextVal = d > 0 ? Math.floor(cur / 5) * 5 + 5 : Math.ceil(cur / 5) * 5 - 5;
    f.elements.minutes.value = clamp(nextVal, MIN_BLOCK, MAX_BLOCK);
    updateBlockForm(f, { autoSlot: true });
  },
  'set-min': (el) => {
    const f = $('#block-form');
    f.elements.minutes.value = el.dataset.v;
    updateBlockForm(f, { autoSlot: true });
  },
  'use-slot': (el) => {
    const f = $('#block-form');
    f.elements.start.value = toTimeInput(Number(el.dataset.v));
    f.dataset.startTouched = '1';
    updateBlockForm(f);
  },

  'start-block': (el) => startBlock(el.dataset.k || todayKey(), el.dataset.id),
  'timer-pause': pauseTimer,
  'timer-resume': resumeTimer,
  'timer-finish': finishTimer,
  'timer-cancel': () => confirmBox({
    title: 'Cancel this timer?',
    body: 'The time won’t be counted and the block goes back to planned.',
    ok: 'Cancel timer',
    danger: true,
    onOk: cancelTimer,
  }),
  'passing-skip': skipPassing,

  buy: (el) => buy(el.dataset.kind, el.dataset.id),
  equip: (el) => {
    if (!state.owned.includes(`theme:${el.dataset.id}`)) return;
    S().skin = el.dataset.id;
    save();
    render();
  },
  'delete-reward': (el) => {
    const r = state.customRewards.find((x) => x.id === el.dataset.id);
    if (!r) return;
    confirmBox({
      title: `Delete “${esc(r.name)}”?`,
      ok: 'Delete',
      danger: true,
      onOk: () => {
        state.customRewards = state.customRewards.filter((x) => x.id !== r.id);
        save();
        render();
      },
    });
  },

  appearance: (el) => {
    S().appearance = el.dataset.v;
    save();
    render();
  },
  'step-setting': (el) => {
    const key = el.dataset.key;
    const cur = Number(S()[key]) || 0;
    const d = Number(el.dataset.d);
    setSetting(key, d > 0 ? Math.floor(cur / d) * d + d : Math.ceil(cur / -d) * -d + d);
    render();
  },
  export: exportData,
  import: () => $('#import-file').click(),
  reset: () => confirmBox({
    title: 'Reset everything?',
    body: 'This deletes all your blocks, coins, rewards and settings on this device. Export a backup first if you might want them back.',
    ok: 'Yes, reset',
    danger: true,
    onOk: () => {
      state = defaultState();
      save();
      ui.viewDate = todayKey();
      render();
      toast('TimeBank has been reset');
    },
  }),
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const fn = ACTIONS[el.dataset.action];
  if (!fn) return;
  fn(el, e);
});

// Settings inputs
document.addEventListener('change', (e) => {
  const el = e.target.closest('[data-setting]');
  if (!el) return;
  setSetting(el.dataset.setting, el.type === 'checkbox' ? el.checked : el.value);
  render();
});
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset?.setting === 'passingMinutes') $('#passing-val').textContent = `${el.value} min`;
});

$('#import-file').addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (file) importData(file);
  e.target.value = '';
});

// Close dialog when tapping the backdrop
modal().addEventListener('click', (e) => {
  if (e.target === modal()) closeModal();
});
modal().addEventListener('close', () => (modal().innerHTML = ''));

// Navigation between the four tabs
function go(tab) {
  const next = TABS.includes(tab) ? tab : 'plan';
  if (next === 'plan' && ui.tab !== 'plan') ui.scrollTimeline = true;
  ui.tab = next;
  closeModal();
  window.scrollTo({ top: 0 });
  render();
}

// Keep multiple open tabs in sync
window.addEventListener('storage', (e) => {
  if (e.key !== STORE_KEY) return;
  state = load();
  render();
});

matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => applyAppearance());
document.addEventListener('pointerdown', () => unlockAudio(), { once: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });

/* ---------------- Boot ---------------- */
function tidyState() {
  // Clean up stale passing time from previous days
  if (state.passing && state.passing.dateKey !== todayKey()) state.passing = null;
  // Fix any block left marked active without a running timer
  for (const [k, day] of Object.entries(state.days)) {
    for (const b of day.blocks) {
      if (b.status === 'active' && !(state.active && state.active.blockId === b.id && state.active.dateKey === k)) b.status = 'planned';
    }
  }
}

(function boot() {
  tidyState();
  saveLocal();
  go('plan');
  setInterval(tick, 500);
  tick();
  if (IN_CLAUDE) {
    connectSync();
  } else {
    navigator.storage?.persist?.().catch(() => {});
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
    }
  }
})();
