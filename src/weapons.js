import * as THREE from 'three';

// power: 1 = small game, 2 = deer, 3 = elk, 4 = bear.
// Shooting an animal with a gun below its power does much less damage, and
// shooting a rabbit with a cannon ruins the meat.
export const GUNS = {
  rimfire: {
    id: 'rimfire', name: '.22 Rimfire', desc: 'Quiet little rifle. Perfect for rabbits.',
    price: 0, power: 1, damage: 40, mag: 8, reload: 1.8, fireDelay: 0.35, sway: 0.006, loud: 0.55,
    color: 0x7a5230, barrel: 0.55, tint: 0xffe2c4, length: 0.9, // light wood, shorter
  },
  r243: {
    id: 'r243', name: '.243 Rifle', desc: 'Flat-shooting deer rifle.',
    price: 900, power: 2, damage: 115, mag: 4, reload: 2.4, fireDelay: 1.0, sway: 0.007, loud: 0.85,
    color: 0x5c3b22, barrel: 0.65, tint: 0xffffff, length: 1,
  },
  r3006: {
    id: 'r3006', name: '.30-06 Bolt Action', desc: 'Hard-hitting all-rounder. Drops elk.',
    price: 2200, power: 3, damage: 175, mag: 4, reload: 2.6, fireDelay: 1.1, sway: 0.008, loud: 1,
    color: 0x3b2a1c, barrel: 0.72, tint: 0x9a8270, length: 1.04, // dark walnut
  },
  m338: {
    id: 'm338', name: '.338 Magnum', desc: 'Huge stopping power for bears.',
    price: 4800, power: 4, damage: 270, mag: 3, reload: 3.0, fireDelay: 1.3, sway: 0.009, loud: 1.25,
    color: 0x2a2a2a, barrel: 0.8, tint: 0x4a4a4e, length: 1.1, // black synthetic, long barrel
  },
};

export const GEAR = {
  scope4: { id: 'scope4', name: '4x Scope', desc: 'Zoom in 4x when aiming. Fits every rifle.', price: 350 },
  scope8: { id: 'scope8', name: '8x Scope', desc: 'Long-range 8x zoom. Replaces the 4x.', price: 1400 },
  boots: { id: 'boots', name: 'Quiet Boots', desc: 'Your footsteps are 40% quieter.', price: 450 },
  camo: { id: 'camo', name: 'Ghillie Camo', desc: 'Animals have to be 40% closer to spot you.', price: 700 },
  sticks: { id: 'sticks', name: 'Shooting Sticks', desc: 'Halves scope wobble when aiming.', price: 600 },
  tracker: { id: 'tracker', name: 'Animal Tracker', desc: 'Mini-map shows animals within 150 m.', price: 1000 },
};

export class WeaponState {
  constructor(gun) {
    this.gun = gun;
    this.ammo = gun.mag;
    this.cooldown = 0;
    this.reloading = 0;
  }

  update(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.reloading > 0) {
      this.reloading -= dt;
      if (this.reloading <= 0) {
        this.reloading = 0;
        this.ammo = this.gun.mag;
      }
    }
  }

  canFire() {
    return this.ammo > 0 && this.cooldown <= 0 && this.reloading <= 0;
  }

  fire() {
    this.ammo--;
    this.cooldown = this.gun.fireDelay;
  }

  startReload() {
    if (this.reloading > 0 || this.ammo === this.gun.mag) return false;
    this.reloading = this.gun.reload;
    return true;
  }
}

// The rifle you see in your hands.
export function buildViewmodel(gun, scope) {
  const g = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({ color: gun.color, flatShading: true });
  const metal = new THREE.MeshLambertMaterial({ color: 0x1f1f22, flatShading: true });
  const add = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  add(new THREE.BoxGeometry(0.05, 0.08, 0.42), wood, 0, -0.02, 0.05); // stock + fore-end
  add(new THREE.BoxGeometry(0.045, 0.11, 0.16), wood, 0, -0.05, 0.28); // butt
  add(new THREE.BoxGeometry(0.04, 0.05, 0.2), metal, 0, 0.03, -0.05); // receiver
  const barrel = add(new THREE.CylinderGeometry(0.011, 0.014, gun.barrel, 8), metal, 0, 0.035, -0.15 - gun.barrel / 2);
  barrel.rotation.x = Math.PI / 2;
  add(new THREE.BoxGeometry(0.01, 0.025, 0.04), metal, 0.022, 0.03, 0.0); // bolt handle
  if (scope) {
    const s = add(new THREE.CylinderGeometry(0.02, 0.02, 0.24, 10), metal, 0, 0.085, -0.06);
    s.rotation.x = Math.PI / 2;
    const f = add(new THREE.CylinderGeometry(0.027, 0.02, 0.05, 10), metal, 0, 0.085, -0.2);
    f.rotation.x = Math.PI / 2;
    add(new THREE.BoxGeometry(0.012, 0.03, 0.012), metal, 0, 0.06, -0.06);
  } else {
    add(new THREE.BoxGeometry(0.008, 0.018, 0.008), metal, 0, 0.06, -0.12 - gun.barrel); // front sight
  }
  // muzzle flash, hidden until you shoot
  const flash = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 6, 4),
    new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9, fog: false })
  );
  flash.position.set(0, 0.035, -0.17 - gun.barrel);
  flash.scale.set(1, 1, 2.5);
  flash.visible = false;
  g.add(flash);
  g.userData.flash = flash;
  g.traverse((o) => {
    o.castShadow = false;
    o.renderOrder = 10;
  });
  return g;
}
