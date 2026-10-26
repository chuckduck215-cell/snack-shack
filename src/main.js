import * as THREE from 'three';
import './style.css';
import { Terrain } from './terrain.js';
import { World } from './world.js';
import { AnimalManager, ZONES } from './animals.js';
import { Player } from './player.js';
import { Input } from './controls.js';
import { GUNS, GEAR, WeaponState, buildViewmodel } from './weapons.js';
import { loadSave, writeSave, clearSave } from './save.js';
import { Sfx } from './audio.js';
import { loadDeerModel } from './deerModel.js';
import { modelUrl } from './modelLoader.js';
import { loadRifleModel, buildRifleViewmodel } from './rifleModel.js';
import {
  $, showScreen, toast, modal, money, renderShop, renderTrophies, Compass, drawRadar, ratingStars, ratingName,
} from './ui.js';

// ---------------------------------------------------------------------------
// Settings & renderer
// ---------------------------------------------------------------------------
const save = loadSave();
const isTouch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
document.body.classList.toggle('touch', isTouch);
if (!save.settings.quality) save.settings.quality = isTouch ? 'low' : 'high';
const high = save.settings.quality === 'high';
const quality = {
  shadows: high,
  grass: high ? 12000 : 5500,
  grassR: high ? 110 : 80,
  bushes: high ? 1800 : 1100,
  pixelRatio: Math.min(window.devicePixelRatio || 1, high ? 2 : 1.25),
};

const renderer = new THREE.WebGLRenderer({ antialias: high, powerPreference: 'high-performance' });
renderer.setPixelRatio(quality.pixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = quality.shadows;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.domElement.id = 'game';
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.05, 1000);
camera.rotation.order = 'YXZ';
scene.add(camera);
let baseFov = 62;

const muzzleLight = new THREE.PointLight(0xffc070, 0, 10);
muzzleLight.position.set(0.2, -0.1, -1);
camera.add(muzzleLight);

const sfx = new Sfx();
sfx.setEnabled(save.settings.sound);
const input = new Input($('#touch-layer'));
const compass = new Compass($('#compass-strip'));

let terrain, world, animals, player;

const game = {
  state: 'loading',
  aiming: false,
  aimBlend: 0,
  zoom: 1,
  recoil: 0,
  kick: 0,
  flashT: 0,
  time: 0,
  weapon: null,
  viewmodel: null,
  shopTab: 'guns',
};

const ctx = {
  get player() {
    return player;
  },
  get active() {
    return game.state === 'hunting';
  },
  onMaul: (bear) => onMaul(bear),
};

const tmpV = new THREE.Vector3();
const tmpDir = new THREE.Vector3();

function gearSet() {
  const g = save.gear;
  return {
    boots: g.includes('boots'),
    camo: g.includes('camo'),
    sticks: g.includes('sticks'),
    tracker: g.includes('tracker'),
    scope: g.includes('scope8') ? 8 : g.includes('scope4') ? 4 : 0,
  };
}

// ---------------------------------------------------------------------------
// Startup (deferred one frame so the loading screen can paint)
// ---------------------------------------------------------------------------
setTimeout(async () => {
  const rifleModel = loadRifleModel(modelUrl('rifle'), renderer).catch((e) => {
    console.warn('Rifle model failed to load, using simple rifle', e);
    return null;
  });
  const deerModel = loadDeerModel(modelUrl('deer')).catch((e) => {
    console.warn('Deer model failed to load, using simple deer', e);
    return null;
  });
  terrain = new Terrain(1337);
  world = new World(scene, terrain, quality);
  animals = new AnimalManager(scene, terrain);
  player = new Player(terrain, world);
  player.spawn(0, 0, 0);
  animals.spawnAll(player.pos);
  animals.onDeathCb = onAnimalDeath;
  const model = await deerModel;
  if (model) animals.useModel('deer', model);
  game.rifle = await rifleModel;
  equipGun(save.equipped);
  resize();
  $('#loading').classList.add('hidden');
  goLodge();
  renderer.setAnimationLoop(loop);
}, 30);

// ---------------------------------------------------------------------------
// Game flow
// ---------------------------------------------------------------------------
function goLodge() {
  game.state = 'lodge';
  game.aiming = false;
  input.setEnabled(false);
  sfx.setAmbience(false);
  $('#hud').classList.add('hidden');
  $('#lodge-money').textContent = money(save.money);
  const gear = save.gear.map((id) => GEAR[id].name);
  $('#lodge-equipped').textContent = `Rifle: ${GUNS[save.equipped].name}${gear.length ? ` · ${gear.join(', ')}` : ''}`;
  writeSave(save);
  showScreen('lodge');
}

function startHunt() {
  save.stats.hunts++;
  writeSave(save);
  player.spawn(0, 0, Math.random() * Math.PI * 2);
  animals.spawnAll(player.pos);
  equipGun(save.equipped);
  game.aiming = false;
  game.zoom = 1;
  showScreen(null);
  $('#hud').classList.remove('hidden');
  $('#toasts').innerHTML = '';
  game.state = 'hunting';
  input.setEnabled(true);
  sfx.setAmbience(true);
  toast('Animals roam the whole valley. Explore quietly!');
  setTimeout(() => game.state === 'hunting' && toast('Crouch to sneak up. Aim for heart & lungs.'), 3200);
  compass.resize();
}

function pause() {
  if (game.state !== 'hunting') return;
  game.state = 'paused';
  input.setEnabled(false);
  showScreen('pause');
}

function resume() {
  showScreen(null);
  game.state = 'hunting';
  input.setEnabled(true);
}

function equipGun(id) {
  const gun = GUNS[id] || GUNS.rimfire;
  game.weapon = new WeaponState(gun);
  if (game.viewmodel) camera.remove(game.viewmodel);
  const scope = gearSet().scope > 0;
  game.viewmodel = game.rifle ? buildRifleViewmodel(game.rifle, gun, scope) : buildViewmodel(gun, scope);
  camera.add(game.viewmodel);
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------
input.onAction = (action, down) => {
  if (game.state !== 'hunting') return;
  if (action === 'aimHold') game.aiming = down;
  if (!down) return;
  switch (action) {
    case 'shoot': shoot(); break;
    case 'aim': game.aiming = !game.aiming; break;
    case 'crouch':
      player.crouch = !player.crouch;
      toast(player.crouch ? 'Crouching: quieter & harder to see' : 'Standing');
      break;
    case 'reload': reload(); break;
    case 'harvest': harvest(); break;
    case 'pause': pause(); break;
  }
};

document.addEventListener('pointerlockchange', () => {
  if (!isTouch && game.state === 'hunting' && !document.pointerLockElement) pause();
});
document.addEventListener('visibilitychange', () => document.hidden && pause());
document.addEventListener('pointerdown', () => sfx.unlock(), { capture: true });
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && game.state === 'paused' && !isTouch) resume();
});

function reload() {
  if (game.weapon.startReload()) {
    sfx.reload(game.weapon.gun.reload);
    toast('Reloading…');
  }
}

function shoot() {
  const w = game.weapon;
  if (w.reloading > 0 || w.cooldown > 0) return;
  if (w.ammo <= 0) {
    sfx.click(400);
    reload();
    return;
  }
  w.fire();
  save.stats.shots++;
  sfx.shot(w.gun.loud);
  game.flashT = 0.06;
  game.recoil += 0.03 + w.gun.power * 0.012;
  game.kick = 1;

  camera.updateMatrixWorld();
  const origin = camera.getWorldPosition(tmpV);
  const dir = camera.getWorldDirection(tmpDir);
  const spread = game.aiming && game.aimBlend > 0.8 ? 0.0012 : 0.035;
  dir.x += (Math.random() - 0.5) * 2 * spread;
  dir.y += (Math.random() - 0.5) * 2 * spread;
  dir.z += (Math.random() - 0.5) * 2 * spread;
  dir.normalize();

  const maxD = 450;
  const blocked = world.traceShot(origin, dir, maxD);
  const hit = animals.raycast(origin, dir, maxD);
  animals.onGunshot(player.pos, w.gun.loud);

  if (hit && hit.distance < blocked) {
    const a = hit.animal;
    const zone = ZONES[hit.zone];
    let dmg = w.gun.damage * zone.mult;
    const gap = a.sp.power - w.gun.power;
    if (gap >= 2) dmg *= 0.25;
    else if (gap === 1) dmg *= 0.5;
    a.lastGun = w.gun;
    a.shotDistance = hit.distance;
    save.stats.hits++;
    sfx.hit();
    const hm = $('#hitmarker');
    hm.classList.add('show');
    setTimeout(() => hm.classList.remove('show'), 120);
    animals.addBlood(hit.point.x, hit.point.z);
    const killed = a.takeHit(hit.zone, dmg, ctx);
    if (!killed) {
      toast(`Hit ${zone.label} (${Math.round(hit.distance)} m). It's wounded, follow the blood!`, 'warn');
      if (gap >= 1) setTimeout(() => toast(`Your ${w.gun.name} is too weak for a ${a.sp.name}`, 'bad'), 900);
      if (a.state === 'charge') setTimeout(() => toast('The bear is charging!', 'bad'), 400);
    }
  } else if (blocked < maxD) {
    puff(origin.clone().addScaledVector(dir, blocked));
  }
}

// little dust cloud where a bullet hits the ground or a tree
const puffs = [];
function puff(p) {
  let m = puffs.find((x) => !x.visible);
  if (!m) {
    if (puffs.length > 6) m = puffs[0];
    else {
      m = new THREE.Mesh(
        new THREE.SphereGeometry(0.25, 6, 4),
        new THREE.MeshBasicMaterial({ color: 0xb8a888, transparent: true, opacity: 0.8 })
      );
      scene.add(m);
      puffs.push(m);
    }
  }
  m.position.copy(p);
  m.userData.t = 0;
  m.visible = true;
}

function onAnimalDeath(a) {
  if (game.state !== 'hunting' && game.state !== 'paused') return;
  const how = a.killZone ? `${ZONES[a.killZone].label} shot` : 'It bled out';
  toast(`${a.sp.name} down! ${how}. Go harvest it.`, 'good');
}

function nearestDowned() {
  let best = null;
  let bd = Infinity;
  for (const a of animals.downed()) {
    const d = a.pos.distanceTo(player.pos);
    if (d < bd) {
      bd = d;
      best = a;
    }
  }
  return best ? { animal: best, dist: bd } : null;
}

function harvest() {
  const n = nearestDowned();
  if (!n || n.dist > 3.5) return;
  const a = n.animal;
  const sp = a.sp;
  const zoneKey = a.bestZone();
  const zone = ZONES[zoneKey];
  const shots = a.hits.length;
  let q = zone.quality * Math.max(0.4, 1 - 0.12 * Math.max(0, shots - 1));
  let note = '';
  if (a.lastGun && a.lastGun.power - sp.power >= 2) {
    q *= 0.6;
    note = 'Way too much gun: some of the meat was ruined.';
  } else if (!a.killZone) {
    note = 'It bled out. A cleaner shot pays more.';
  } else if (q >= 0.95) {
    note = 'Perfect, ethical shot!';
  }
  const weight = sp.weight * a.scale ** 3 * (a.isBuck ? 1.15 : 1);
  const reward = Math.round(sp.price * a.scale * a.scale * (a.isBuck ? 1.35 : 1) * q);
  const rating = a.scale > 1.13 ? 4 : a.scale > 1.04 ? 3 : a.scale > 0.94 ? 2 : 1;

  save.money += reward;
  save.stats.earned += reward;
  save.stats.kills[sp.id] = (save.stats.kills[sp.id] || 0) + 1;
  const best = save.stats.best[sp.id];
  if (!best || weight > best.weight) save.stats.best[sp.id] = { weight, rating, zone: zone.label };
  writeSave(save);
  sfx.cash();

  a.harvested = true;
  a.root.visible = false;
  animals.respawn(a, player.pos);

  game.state = 'modal';
  input.setEnabled(false);
  const label = sp.buckChance ? `${a.isBuck ? 'Male' : 'Female'} ${sp.name}` : sp.name;
  modal({
    title: label,
    stars: `${ratingStars(rating)}  ${ratingName(rating)}`,
    rows: [
      ['Weight', `${weight.toFixed(1)} kg`],
      ['Best hit', zone.label],
      ['Shots', String(shots)],
      ['Distance', a.shotDistance ? `${Math.round(a.shotDistance)} m` : '-'],
    ],
    big: `+${money(reward)}`,
    note,
    buttons: [{ label: 'Keep hunting', primary: true, onClick: resume }],
  });
}

function onMaul() {
  if (game.state !== 'hunting') return;
  const bill = Math.min(save.money, Math.round(150 + save.money * 0.15));
  save.money -= bill;
  writeSave(save);
  game.state = 'modal';
  input.setEnabled(false);
  modal({
    title: 'Mauled by a bear!',
    rows: [['Medical bill', `-${money(bill)}`]],
    note: 'Bears charge when wounded or surprised. Keep your distance and use a big gun.',
    buttons: [{ label: 'Back to the lodge', primary: true, onClick: goLodge }],
  });
}

// ---------------------------------------------------------------------------
// Menus
// ---------------------------------------------------------------------------
$('#btn-start').onclick = startHunt;
$('#btn-shop').onclick = () => {
  renderShop(save, game.shopTab, shopActions);
  showScreen('shop');
};
$('#btn-trophies').onclick = () => {
  renderTrophies(save);
  showScreen('trophies');
};
$('#btn-help').onclick = () => showScreen('help');
$('#btn-settings').onclick = () => {
  $('#set-quality').value = save.settings.quality;
  $('#set-sens').value = save.settings.sens;
  $('#set-sound').checked = save.settings.sound;
  showScreen('settings');
};
$('#btn-resume').onclick = resume;
$('#btn-quit').onclick = goLodge;
document.querySelectorAll('[data-close]').forEach((b) => (b.onclick = goLodge));
document.querySelectorAll('.tab').forEach((t) => {
  t.onclick = () => {
    game.shopTab = t.dataset.tab;
    document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === t));
    renderShop(save, game.shopTab, shopActions);
  };
});

const shopActions = {
  buy(tab, id) {
    const item = tab === 'guns' ? GUNS[id] : GEAR[id];
    if (save.money < item.price) return;
    save.money -= item.price;
    if (tab === 'guns') {
      save.guns.push(id);
      save.equipped = id;
    } else {
      save.gear.push(id);
    }
    writeSave(save);
    sfx.cash();
    equipGun(save.equipped);
    renderShop(save, game.shopTab, shopActions);
  },
  equip(id) {
    save.equipped = id;
    writeSave(save);
    equipGun(id);
    renderShop(save, game.shopTab, shopActions);
  },
};

$('#set-quality').onchange = (e) => {
  save.settings.quality = e.target.value;
  writeSave(save);
  location.reload();
};
$('#set-sens').oninput = (e) => {
  save.settings.sens = parseFloat(e.target.value);
  writeSave(save);
};
$('#set-sound').onchange = (e) => {
  save.settings.sound = e.target.checked;
  sfx.setEnabled(save.settings.sound);
  writeSave(save);
};
$('#btn-fullscreen').onclick = async () => {
  try {
    await document.documentElement.requestFullscreen();
    await screen.orientation?.lock?.('landscape');
  } catch {
    toast('Full screen is not supported here. On iPhone use Share > Add to Home Screen.');
  }
};
// Two taps to reset, so progress can't be wiped by accident.
let resetArmed = null;
$('#btn-reset').onclick = (e) => {
  const btn = e.currentTarget;
  if (!resetArmed) {
    btn.textContent = 'Tap again to erase everything';
    resetArmed = setTimeout(() => {
      resetArmed = null;
      btn.textContent = 'Reset progress';
    }, 4000);
    return;
  }
  clearTimeout(resetArmed);
  clearSave();
  location.reload();
};

// ---------------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------------
const timer = new THREE.Timer();

function loop() {
  timer.update();
  const dt = Math.min(timer.getDelta(), 0.05);
  game.time += dt;
  if (game.state === 'hunting') updateHunt(dt);
  else if (game.state === 'lodge') updateLodge(dt);
  if (game.state !== 'paused' && game.state !== 'modal') animals.update(dt, ctx);
  updateEffects(dt);
  sfx.update(dt);
  world.update(dt, camera.position, game.time);
  renderer.render(scene, camera);
}

function updateLodge() {
  // slow panoramic view behind the menu
  const t = game.time * 0.04;
  camera.position.set(0, terrain.getHeight(0, 0) + 7, 0);
  camera.rotation.set(-0.06, t, 0);
  if (camera.fov !== baseFov) {
    camera.fov = baseFov;
    camera.updateProjectionMatrix();
  }
  if (game.viewmodel) game.viewmodel.visible = false;
}

function updateHunt(dt) {
  const gear = gearSet();
  const w = game.weapon;

  // look
  const look = input.consumeLook();
  const k = 0.0045 * save.settings.sens * (game.aiming ? 1 / Math.max(1, game.zoom * 0.8) : 1);
  player.yaw -= look.x * k;
  player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch - look.y * k));

  player.update(dt, input.getMove(), game.aiming, gear);
  w.update(dt);
  if (w.ammo === 0 && w.reloading === 0 && w.cooldown === 0) reload();

  // zoom
  const targetZoom = game.aiming ? gear.scope || 1.5 : 1;
  game.zoom += (targetZoom - game.zoom) * Math.min(1, dt * 10);
  const fov = baseFov / game.zoom;
  if (Math.abs(camera.fov - fov) > 0.01) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  game.aimBlend += ((game.aiming ? 1 : 0) - game.aimBlend) * Math.min(1, dt * 12);
  const scoped = game.aiming && gear.scope > 0 && game.zoom > 2.5;

  // aim wobble: less when crouched or using shooting sticks
  const t = game.time;
  let sway = w.gun.sway * game.aimBlend;
  if (player.crouch) sway *= 0.45;
  if (gear.sticks) sway *= 0.5;
  if (player.moving) sway *= 2.5;
  const swayY = (Math.sin(t * 0.9) * 0.6 + Math.sin(t * 2.1 + 1) * 0.4) * sway;
  const swayP = (Math.sin(t * 1.3 + 2) * 0.6 + Math.sin(t * 2.7) * 0.4) * sway;
  game.recoil *= Math.exp(-dt * 6);

  camera.position.set(player.pos.x, player.pos.y + player.eye + player.bob, player.pos.z);
  camera.rotation.set(player.pitch + game.recoil + swayP, player.yaw + swayY, 0);

  // rifle in hands: at the hip, or raised to the eye when aiming
  const vm = game.viewmodel;
  game.kick *= Math.exp(-dt * 10);
  const b = game.aimBlend;
  const bob = player.moving ? Math.sin(player.bobPhase) * 0.012 * (1 - b) : 0;
  // the detailed rifle is bulkier, so hold it a little lower when aiming down the barrel
  const aimRaise = game.rifle ? 0.075 : 0.105;
  vm.position.set(0.2 * (1 - b) + bob, -0.2 + aimRaise * b + Math.abs(bob) * 0.5, -0.45 + 0.13 * b + game.kick * 0.06);
  vm.rotation.set(game.kick * 0.15, 0.04 * (1 - b), 0);
  vm.visible = !scoped;

  updateHud(gear, scoped);
}

function updateEffects(dt) {
  if (game.flashT > 0) {
    game.flashT -= dt;
    const on = game.flashT > 0;
    if (game.viewmodel) game.viewmodel.userData.flash.visible = on;
    muzzleLight.intensity = on ? 4 : 0;
  }
  for (const p of puffs) {
    if (!p.visible) continue;
    p.userData.t += dt;
    const k = p.userData.t / 0.6;
    p.scale.setScalar(1 + k * 3);
    p.material.opacity = 0.8 * (1 - k);
    if (k >= 1) p.visible = false;
  }
}

// ---------------------------------------------------------------------------
// HUD
// ---------------------------------------------------------------------------
const hud = {
  money: $('#hud-money'), gun: $('#hud-gun'), ammo: $('#hud-ammo'),
  noise: $('#noise-bar'), vis: $('#vis-bar'), crosshair: $('#crosshair'), scope: $('#scope'),
  marker: $('#target-marker'), markerText: $('#target-marker span'), harvest: $('#btn-harvest'),
  aim: $('#btn-aim'), crouch: $('#btn-crouch'), radar: $('#radar'), rotate: $('#rotate-hint'),
};
let radarT = 0;

function updateHud(gear, scoped) {
  const w = game.weapon;
  hud.money.textContent = money(save.money);
  hud.gun.textContent = w.gun.name;
  hud.ammo.textContent = w.reloading > 0 ? 'Reloading…' : `Ammo ${w.ammo} / ${w.gun.mag}`;

  hud.noise.style.width = `${Math.round(player.noise * 100)}%`;
  hud.noise.style.background = player.noise > 0.6 ? 'var(--bad)' : player.noise > 0.3 ? 'var(--accent)' : 'var(--good)';
  hud.vis.style.width = `${Math.round(player.visibility * 100)}%`;
  hud.vis.style.background = player.visibility > 0.6 ? 'var(--bad)' : player.visibility > 0.35 ? 'var(--accent)' : 'var(--good)';

  hud.crosshair.classList.toggle('aiming', game.aiming);
  hud.crosshair.style.display = scoped ? 'none' : '';
  hud.scope.classList.toggle('hidden', !scoped);
  hud.aim.classList.toggle('active', game.aiming);
  hud.crouch.classList.toggle('active', player.crouch);
  hud.rotate.classList.toggle('hidden', !(isTouch && window.innerHeight > window.innerWidth));

  // compass + marker for the nearest downed animal
  const heading = ((-player.yaw * 180) / Math.PI) % 360;
  const n = nearestDowned();
  let bearing = null;
  if (n) {
    const a = n.animal;
    bearing = (Math.atan2(a.pos.x - player.pos.x, -(a.pos.z - player.pos.z)) * 180) / Math.PI;
    tmpV.copy(a.pos);
    tmpV.y += 1.2 * a.scale;
    tmpV.project(camera);
    if (tmpV.z < 1 && Math.abs(tmpV.x) < 1.1 && Math.abs(tmpV.y) < 1.1) {
      hud.marker.classList.remove('hidden');
      hud.marker.style.left = `${((tmpV.x + 1) / 2) * window.innerWidth}px`;
      hud.marker.style.top = `${((1 - tmpV.y) / 2) * window.innerHeight}px`;
      hud.markerText.textContent = `${Math.round(n.dist)} m`;
    } else {
      hud.marker.classList.add('hidden');
    }
    hud.harvest.classList.toggle('hidden', n.dist > 3.5);
    hud.harvest.textContent = isTouch ? 'HARVEST' : 'HARVEST (E)';
  } else {
    hud.marker.classList.add('hidden');
    hud.harvest.classList.add('hidden');
  }
  compass.update((heading + 360) % 360, bearing);

  hud.radar.classList.toggle('hidden', !gear.tracker);
  radarT -= 1;
  if (gear.tracker && radarT <= 0) {
    radarT = 3;
    drawRadar(hud.radar, player, animals.animals);
  }
}

// ---------------------------------------------------------------------------
function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  baseFov = camera.aspect >= 1 ? 62 : 88;
  camera.fov = baseFov / game.zoom;
  camera.updateProjectionMatrix();
  compass.resize();
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));

// Handle for automated tests / debugging in the browser console.
window.__game = { game, save, get player() { return player; }, get animals() { return animals; }, get world() { return world; }, startHunt, THREE, camera };
