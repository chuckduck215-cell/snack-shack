import { GUNS, GEAR } from './weapons.js';
import { SPECIES } from './animals.js';

export const $ = (s) => document.querySelector(s);

const SCREENS = ['lodge', 'shop', 'trophies', 'help', 'settings', 'pause', 'modal'];

export function showScreen(id) {
  for (const s of SCREENS) $(`#${s}`).classList.toggle('hidden', s !== id);
}

export const money = (n) => `$${Math.round(n).toLocaleString('en-US')}`;

export function toast(text, cls = '') {
  const el = document.createElement('div');
  el.className = `toast ${cls}`;
  el.textContent = text;
  const box = $('#toasts');
  box.appendChild(el);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => el.remove(), 2900);
}

// Popup card with a title, rows of details and buttons.
export function modal({ title, rows = [], big, note, stars, buttons }) {
  const body = $('#modal-body');
  body.innerHTML = '';
  const h = document.createElement('div');
  h.className = 'result-title';
  h.textContent = title;
  body.appendChild(h);
  if (stars) {
    const s = document.createElement('div');
    s.className = 'stars';
    s.textContent = stars;
    body.appendChild(s);
  }
  if (rows.length) {
    const g = document.createElement('div');
    g.className = 'result-grid';
    for (const [k, v] of rows) {
      const a = document.createElement('span');
      a.textContent = k;
      const b = document.createElement('span');
      b.textContent = v;
      g.append(a, b);
    }
    body.appendChild(g);
  }
  if (big) {
    const r = document.createElement('div');
    r.className = 'reward';
    r.textContent = big;
    body.appendChild(r);
  }
  if (note) {
    const n = document.createElement('div');
    n.className = 'equipped';
    n.textContent = note;
    body.appendChild(n);
  }
  for (const b of buttons) {
    const el = document.createElement('button');
    el.className = `btn ${b.primary ? 'primary' : ''}`;
    el.textContent = b.label;
    el.onclick = b.onClick;
    body.appendChild(el);
  }
  showScreen('modal');
}

const pips = (n, max = 4) => '●'.repeat(n) + '○'.repeat(max - n);

export function renderShop(save, tab, actions) {
  $('#shop-money').textContent = money(save.money);
  const list = $('#shop-list');
  list.innerHTML = '';
  const items = tab === 'guns' ? Object.values(GUNS) : Object.values(GEAR);
  for (const it of items) {
    const owned = tab === 'guns' ? save.guns.includes(it.id) : save.gear.includes(it.id);
    const row = document.createElement('div');
    row.className = 'item';
    const info = document.createElement('div');
    info.className = 'info';
    info.innerHTML = `<div class="name"></div><div class="desc"></div>`;
    info.querySelector('.name').textContent = it.name;
    info.querySelector('.desc').textContent = it.desc;
    if (tab === 'guns') {
      const st = document.createElement('div');
      st.className = 'stats';
      st.innerHTML = `<span>Power <span class="pips">${pips(it.power)}</span></span><span>Damage ${it.damage}</span><span>Mag ${it.mag}</span>`;
      info.appendChild(st);
    }
    const btn = document.createElement('button');
    btn.className = 'btn small';
    if (tab === 'guns' && owned) {
      const eq = save.equipped === it.id;
      btn.textContent = eq ? 'Equipped' : 'Equip';
      btn.disabled = eq;
      btn.onclick = () => actions.equip(it.id);
    } else if (owned) {
      btn.textContent = 'Owned';
      btn.disabled = true;
    } else {
      btn.textContent = `Buy ${money(it.price)}`;
      btn.classList.add('primary');
      btn.disabled = save.money < it.price;
      btn.onclick = () => actions.buy(tab, it.id);
    }
    row.append(info, btn);
    list.appendChild(row);
  }
}

const RATING = ['', 'Bronze', 'Silver', 'Gold', 'Diamond'];
export const ratingStars = (r) => '★'.repeat(r) + '☆'.repeat(4 - r);
export const ratingName = (r) => RATING[r];

export function renderTrophies(save) {
  const list = $('#trophy-list');
  list.innerHTML = '';
  const s = save.stats;
  const acc = s.shots ? Math.round((s.hits / s.shots) * 100) : 0;
  const head = document.createElement('div');
  head.className = 'item';
  head.innerHTML = `<div class="info"><div class="name">Career</div>
    <div class="stats"><span>Hunts ${s.hunts}</span><span>Shots ${s.shots}</span><span>Accuracy ${acc}%</span><span>Earned ${money(s.earned)}</span></div></div>`;
  list.appendChild(head);
  for (const sp of Object.values(SPECIES)) {
    const kills = s.kills[sp.id] || 0;
    const best = s.best[sp.id];
    const row = document.createElement('div');
    row.className = 'item';
    row.innerHTML = `<div class="info"><div class="name"></div><div class="desc"></div></div><div class="stars"></div>`;
    row.querySelector('.name').textContent = `${sp.name} × ${kills}`;
    row.querySelector('.desc').textContent = best
      ? `Best: ${best.weight.toFixed(1)} kg ${ratingName(best.rating)} (${best.zone} shot)`
      : 'Not harvested yet';
    row.querySelector('.stars').textContent = best ? ratingStars(best.rating) : '';
    list.appendChild(row);
  }
}

export class Compass {
  constructor(el) {
    this.el = el;
    this.labels = [];
    const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
    for (let a = 0; a < 360; a += 15) {
      const s = document.createElement('span');
      s.textContent = names[a] ?? '|';
      if (names[a]) s.className = 'cardinal';
      el.appendChild(s);
      this.labels.push({ a, s });
    }
    this.target = document.createElement('span');
    this.target.className = 'target';
    this.target.textContent = '◆';
    el.appendChild(this.target);
    this.resize();
  }

  resize() {
    this.width = this.el.clientWidth || 300;
  }

  place(span, angle, heading) {
    const d = ((angle - heading + 540) % 360) - 180;
    if (Math.abs(d) > 65) {
      span.style.display = 'none';
      return;
    }
    span.style.display = '';
    span.style.left = `${this.width / 2 + (d / 65) * (this.width / 2)}px`;
  }

  update(heading, targetBearing) {
    for (const l of this.labels) this.place(l.s, l.a, heading);
    if (targetBearing == null) this.target.style.display = 'none';
    else this.place(this.target, targetBearing, heading);
  }
}

const RADAR_COLORS = { rabbit: '#d8d0c0', deer: '#e0a060', elk: '#f0d070', bear: '#e2574c' };

export function drawRadar(canvas, player, animals, range = 150) {
  const ctx = canvas.getContext('2d');
  const R = canvas.width / 2;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(R, R, R * 0.5, 0, Math.PI * 2);
  ctx.stroke();
  const fx = -Math.sin(player.yaw);
  const fz = -Math.cos(player.yaw);
  const rx = Math.cos(player.yaw);
  const rz = -Math.sin(player.yaw);
  for (const a of animals) {
    if (a.harvested) continue;
    const dx = a.pos.x - player.pos.x;
    const dz = a.pos.z - player.pos.z;
    if (dx * dx + dz * dz > range * range) continue;
    const sx = R + ((dx * rx + dz * rz) / range) * R * 0.95;
    const sy = R - ((dx * fx + dz * fz) / range) * R * 0.95;
    ctx.fillStyle = RADAR_COLORS[a.sp.id];
    ctx.beginPath();
    ctx.arc(sx, sy, a.alive ? 7 : 9, 0, Math.PI * 2);
    ctx.fill();
    if (!a.alive) {
      ctx.strokeStyle = '#000';
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(R, R - 12);
  ctx.lineTo(R - 8, R + 8);
  ctx.lineTo(R + 8, R + 8);
  ctx.fill();
}
