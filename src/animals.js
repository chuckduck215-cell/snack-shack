import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { colored } from './world.js';
import { WATER_LEVEL, PLAY_LIMIT } from './terrain.js';
import { mulberry32 } from './noise.js';
import { makeDeerMaterials } from './deerModel.js';

// ---------------------------------------------------------------------------
// Species stats.
//  power   = the gun power you need for a clean kill (see weapons.js)
//  hearing = how far (m) they hear you walking normally
//  sight   = how far (m) they spot you standing up
// ---------------------------------------------------------------------------
export const SPECIES = {
  rabbit: {
    id: 'rabbit', name: 'Cottontail Rabbit', price: 45, weight: 1.4, hp: 20, power: 1,
    walk: 0.9, run: 8.5, hearing: 26, sight: 24, nervous: 1.7, herd: [1, 1], count: 16, hop: true, buckChance: 0,
    dims: { legL: 0.1, legW: 0.05, bodyL: 0.36, bodyH: 0.22, bodyW: 0.2, neckL: 0.06, neckW: 0.1, neckTilt: 0.5,
      headL: 0.15, headH: 0.13, headW: 0.12, tail: 0.07, earH: 0.14 },
    colors: { body: 0x8b7867, belly: 0xc3b29c, leg: 0x7a6858, neck: 0x8b7867, head: 0x8b7867, nose: 0x3a2e26, tail: 0xf2efe8 },
  },
  deer: {
    id: 'deer', name: 'Whitetail Deer', price: 260, weight: 68, hp: 150, power: 2,
    walk: 1.3, run: 12, hearing: 70, sight: 75, nervous: 1.25, herd: [2, 4], count: 16, buckChance: 0.45,
    dims: { legL: 0.53, legW: 0.09, bodyL: 1.2, bodyH: 0.46, bodyW: 0.4, neckL: 0.55, neckW: 0.18, neckTilt: 0.6,
      headL: 0.38, headH: 0.2, headW: 0.18, tail: 0.14, earH: 0.14, antler: 'deer' },
    colors: { body: 0x8a5a33, belly: 0xd2b28a, leg: 0x6e4a2c, neck: 0x845632, head: 0x7c5230, nose: 0x241a14, tail: 0xf4f0e6 },
  },
  elk: {
    id: 'elk', name: 'Roosevelt Elk', price: 620, weight: 320, hp: 240, power: 3,
    walk: 1.5, run: 11, hearing: 78, sight: 85, nervous: 1.05, herd: [2, 4], count: 9, buckChance: 0.5,
    dims: { legL: 0.95, legW: 0.13, bodyL: 1.75, bodyH: 0.75, bodyW: 0.6, neckL: 0.72, neckW: 0.32, neckTilt: 0.65,
      headL: 0.56, headH: 0.28, headW: 0.25, tail: 0.12, earH: 0.18, antler: 'elk' },
    colors: { body: 0xb08756, belly: 0x8a6a45, leg: 0x3f2c1e, neck: 0x4d3424, head: 0x5c4130, nose: 0x1e1612, tail: 0xd9c49c },
  },
  bear: {
    id: 'bear', name: 'Black Bear', price: 1100, weight: 170, hp: 380, power: 4,
    walk: 1.2, run: 10, hearing: 55, sight: 45, nervous: 0.8, herd: [1, 1], count: 4, buckChance: 0, aggressive: true,
    dims: { legL: 0.55, legW: 0.22, bodyL: 1.55, bodyH: 0.85, bodyW: 0.78, neckL: 0.32, neckW: 0.48, neckTilt: 1.15,
      headL: 0.44, headH: 0.36, headW: 0.4, tail: 0.08, earH: 0.1, hump: true },
    colors: { body: 0x2e2119, belly: 0x261b14, leg: 0x211812, neck: 0x2e2119, head: 0x33251c, nose: 0x8a6a4f, tail: 0x2e2119 },
  },
};

// Hit zones: how much extra damage each spot does, how fast the animal bleeds
// afterwards, and how much the meat/trophy is worth when that's the killing shot.
export const ZONES = {
  head: { label: 'Head', mult: 4, bleed: 0.1, quality: 0.85, priority: 6 },
  heart: { label: 'Heart', mult: 3.5, bleed: 0.22, quality: 1.0, priority: 5 },
  lungs: { label: 'Lungs', mult: 2.5, bleed: 0.09, quality: 1.0, priority: 4 },
  neck: { label: 'Neck', mult: 2, bleed: 0.06, quality: 0.9, priority: 3 },
  body: { label: 'Body', mult: 1, bleed: 0.02, quality: 0.65, priority: 2 },
  leg: { label: 'Leg', mult: 0.5, bleed: 0.008, quality: 0.45, priority: 1 },
};

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function box(w, h, d, color, x, y, z) {
  return colored(new THREE.BoxGeometry(w, h, d), color, x, y, z);
}

function stick(a, b, r, color) {
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(r * 0.6, r, len, 4);
  g.translate(0, len / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  g.applyQuaternion(q);
  g.translate(a.x, a.y, a.z);
  return colored(g, color);
}

function antlers(kind, hh) {
  const parts = [];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const col = 0xd9cba8;
  for (const s of [-1, 1]) {
    if (kind === 'deer') {
      const a = V(s * 0.05, hh / 2, 0.06);
      const b = V(s * 0.16, hh / 2 + 0.18, -0.02);
      const c = V(s * 0.2, hh / 2 + 0.3, 0.12);
      const d = V(s * 0.13, hh / 2 + 0.34, 0.26);
      parts.push(stick(a, b, 0.02, col), stick(b, c, 0.018, col), stick(c, d, 0.014, col));
      parts.push(stick(b, V(s * 0.17, hh / 2 + 0.36, -0.02), 0.012, col));
      parts.push(stick(c, V(s * 0.2, hh / 2 + 0.46, 0.1), 0.011, col));
    } else {
      const a = V(s * 0.08, hh / 2, 0.08);
      const b = V(s * 0.3, hh / 2 + 0.42, -0.18);
      const c = V(s * 0.45, hh / 2 + 0.85, -0.42);
      const d = V(s * 0.4, hh / 2 + 1.15, -0.6);
      parts.push(stick(a, b, 0.04, col), stick(b, c, 0.034, col), stick(c, d, 0.026, col));
      parts.push(stick(a.clone().lerp(b, 0.3), V(s * 0.2, hh / 2 + 0.25, 0.25), 0.02, col));
      parts.push(stick(b, V(s * 0.36, hh / 2 + 0.62, 0.12), 0.02, col));
      parts.push(stick(b.clone().lerp(c, 0.6), V(s * 0.45, hh / 2 + 0.95, -0.1), 0.02, col));
      parts.push(stick(c, V(s * 0.52, hh / 2 + 1.15, -0.3), 0.018, col));
    }
  }
  return parts;
}

// Build the shared geometry for one species. All animals of a species share
// these, so 40+ animals stay cheap to draw.
function buildSpeciesGeometry(sp) {
  const d = sp.dims;
  const c = sp.colors;
  const ty = d.legL + d.bodyH / 2; // torso centre height = body group origin

  const torsoParts = [
    box(d.bodyW, d.bodyH, d.bodyL, c.body, 0, 0, 0),
    box(d.bodyW * 0.92, d.bodyH * 0.3, d.bodyL * 0.8, c.belly, 0, -d.bodyH * 0.38, 0),
    box(d.tail * 0.8, d.tail, d.tail, c.tail, 0, d.bodyH * 0.2, -d.bodyL / 2 - d.tail * 0.4),
  ];
  if (d.hump) torsoParts.push(box(d.bodyW * 0.85, d.bodyH * 0.3, d.bodyL * 0.35, c.body, 0, d.bodyH * 0.55, d.bodyL * 0.22));
  const torso = mergeGeometries(torsoParts);

  const neck = box(d.neckW, d.neckL + d.neckW * 0.5, d.neckW * 1.1, c.neck, 0, d.neckL / 2, 0);

  const headParts = [
    box(d.headW, d.headH, d.headL, c.head, 0, 0, d.headL / 2 - d.neckW * 0.2),
    box(d.headW * 0.6, d.headH * 0.55, d.headL * 0.2, c.nose, 0, -d.headH * 0.15, d.headL - d.neckW * 0.2),
  ];
  for (const s of [-1, 1]) {
    const ew = sp.id === 'bear' ? d.earH * 0.9 : d.earH * 0.45;
    headParts.push(box(ew, d.earH, ew * 0.5, c.head, s * d.headW * 0.38, d.headH / 2 + d.earH / 2 - 0.01, 0));
  }
  const head = mergeGeometries(headParts);
  const headBuck = d.antler ? mergeGeometries([...headParts.map((g) => g.clone()), ...antlers(d.antler, d.headH)]) : head;

  const legLen = d.legL + 0.04;
  const leg = mergeGeometries([
    box(d.legW, legLen, d.legW, c.leg, 0, -legLen / 2, 0),
    box(d.legW * 1.1, 0.06, d.legW * 1.2, 0x1c1410, 0, -legLen + 0.03, d.legW * 0.1),
  ]);

  const lx = d.bodyW / 2 - d.legW / 2;
  const lzF = d.bodyL / 2 - d.legW;
  const lzB = -d.bodyL / 2 + d.legW;
  const pivotY = -d.bodyH / 2 + 0.04;
  return {
    ty,
    torso,
    neck,
    head,
    headBuck,
    leg,
    neckPos: new THREE.Vector3(0, d.bodyH * 0.22, d.bodyL / 2 - d.neckW * 0.45),
    legPos: [
      new THREE.Vector3(-lx, pivotY, lzF),
      new THREE.Vector3(lx, pivotY, lzF),
      new THREE.Vector3(-lx, pivotY, lzB),
      new THREE.Vector3(lx, pivotY, lzB),
    ],
    hit: {
      body: new THREE.BoxGeometry(d.bodyW * 1.05, d.bodyH * 1.05, d.bodyL * 1.05),
      lungs: new THREE.BoxGeometry(d.bodyW * 0.75, d.bodyH * 0.55, d.bodyL * 0.3),
      heart: new THREE.BoxGeometry(d.bodyW * 0.45, d.bodyH * 0.3, d.bodyL * 0.16),
      neck: new THREE.BoxGeometry(d.neckW * 1.15, d.neckL + d.neckW * 0.5, d.neckW * 1.25),
      head: new THREE.BoxGeometry(d.headW * 1.1, d.headH * 1.15, d.headL * 1.05),
      leg: new THREE.BoxGeometry(d.legW * 1.5, legLen, d.legW * 1.5),
    },
  };
}

const hitMaterial = new THREE.MeshBasicMaterial({ visible: false });

class Animal {
  constructor(manager, sp, geos, material) {
    this.manager = manager;
    this.sp = sp;
    this.geos = geos;
    const d = sp.dims;

    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.body.position.y = geos.ty;
    this.root.add(this.body);

    const torso = new THREE.Mesh(geos.torso, material);
    torso.castShadow = true;
    this.body.add(torso);
    this.boxParts = [torso];

    this.neck = new THREE.Group();
    this.neck.position.copy(geos.neckPos);
    this.neck.rotation.x = d.neckTilt;
    const neckMesh = new THREE.Mesh(geos.neck, material);
    this.neck.add(neckMesh);
    this.boxParts.push(neckMesh);
    this.body.add(this.neck);

    this.head = new THREE.Group();
    this.head.position.y = d.neckL;
    this.neck.add(this.head);
    this.headDoe = new THREE.Mesh(geos.head, material);
    this.headBuck = new THREE.Mesh(geos.headBuck, material);
    this.head.add(this.headDoe, this.headBuck);
    this.boxParts.push(this.headDoe, this.headBuck);
    this.legHits = [];

    this.legs = geos.legPos.map((p) => {
      const pivot = new THREE.Group();
      pivot.position.copy(p);
      const legMesh = new THREE.Mesh(geos.leg, material);
      pivot.add(legMesh);
      this.boxParts.push(legMesh);
      const hb = new THREE.Mesh(geos.hit.leg, hitMaterial);
      hb.position.y = -(d.legL + 0.04) / 2;
      hb.userData.zone = 'leg';
      pivot.add(hb);
      this.legHits.push(hb);
      this.body.add(pivot);
      return pivot;
    });

    // Invisible boxes the bullet is tested against.
    const addHit = (zone, parent, x, y, z) => {
      const m = new THREE.Mesh(geos.hit[zone], hitMaterial);
      m.position.set(x, y, z);
      m.userData.zone = zone;
      parent.add(m);
      return m;
    };
    addHit('body', this.body, 0, 0, 0);
    addHit('lungs', this.body, 0, d.bodyH * 0.05, d.bodyL * 0.22);
    addHit('heart', this.body, 0, -d.bodyH * 0.2, d.bodyL * 0.26);
    this.neckHit = addHit('neck', this.neck, 0, d.neckL / 2, 0);
    this.headHit = addHit('head', this.head, 0, 0, d.headL / 2 - d.neckW * 0.2);
    this.hitboxes = [];
    this.root.traverse((o) => o.userData.zone && this.hitboxes.push(o));

    this.boundRadius = Math.max(d.bodyL, d.legL + d.bodyH + d.neckL) * 0.9 + 0.3;
  }

  // Swap the blocky body for the detailed model, and move the hit zones
  // (legs, neck, head) so they line up with it.
  attachModel(model) {
    const S = model.scale;
    const ty = this.geos.ty;
    const c = model.center;
    const toBody = (p) => new THREE.Vector3(-(p.x - c.x) * S, p.y * S - ty, -(p.z - c.z) * S);
    for (const o of this.boxParts) o.visible = false;

    const mats = makeDeerMaterials(model);
    this.modelUniforms = mats.uniforms;
    const mesh = new THREE.Mesh(model.geometry, mats.color);
    mesh.customDepthMaterial = mats.depth;
    mesh.castShadow = true;
    mesh.rotation.y = Math.PI;
    mesh.scale.setScalar(S);
    mesh.position.set(c.x * S, -ty, c.z * S);
    this.body.add(mesh);
    this.modelMesh = mesh;

    model.legPiv.forEach((p, i) => {
      const pivot = this.legs[i];
      pivot.position.copy(toBody(p));
      const len = p.y * S;
      this.legHits[i].scale.y = len / this.legHits[i].geometry.parameters.height;
      this.legHits[i].position.y = -len / 2;
    });

    // Neck + head hit zones ride on joints that match the shader: a "bend"
    // joint for grazing, and inside it a "look" joint for turning the head.
    this.bend = new THREE.Group();
    this.bend.position.copy(toBody(model.neckPiv));
    this.body.add(this.bend);
    this.look = new THREE.Group();
    this.look.position
      .copy(toBody(new THREE.Vector3(model.headAxis.x, model.neckPiv.y, model.headAxis.y)))
      .sub(this.bend.position);
    this.bend.add(this.look);
    const place = (hit, box, parent, parentPos) => {
      const size = box.getSize(new THREE.Vector3()).multiplyScalar(S * 1.05);
      hit.geometry = new THREE.BoxGeometry(size.x, size.y, size.z);
      hit.position.copy(toBody(box.getCenter(new THREE.Vector3()))).sub(parentPos);
      parent.add(hit);
    };
    place(this.neckHit, model.neckBox, this.bend, this.bend.position);
    place(this.headHit, model.headBox, this.look, this.bend.position.clone().add(this.look.position));
  }

  // Copy the leg / neck pose into the model's shader.
  syncModel() {
    const u = this.modelUniforms;
    const L = this.legs;
    u.uLegs.value.set(L[0].rotation.x, L[1].rotation.x, L[2].rotation.x, L[3].rotation.x);
    const bend = Math.max(-0.25, Math.min(1.25, this.neck.rotation.x - (this.sp.dims.neckTilt + 0.2)));
    u.uNeck.value = bend;
    this.bend.rotation.x = bend;
    u.uHeadYaw.value = this.headYaw;
    this.look.rotation.y = this.headYaw;
  }

  // Where the head should point, relative to the body: straight ahead when
  // moving, the odd glance around when standing, at you when alert.
  updateHeadYaw(dt, dx, dz) {
    let target = 0;
    if (this.state === 'alert') {
      target = Math.max(-0.8, Math.min(0.8, wrapAngle(Math.atan2(dx, dz) - this.heading)));
    } else if (this.state === 'idle') {
      this.glanceT -= dt;
      if (this.glanceT <= 0) {
        const rand = this.manager.rand;
        this.glanceT = 1.5 + rand() * 3.5;
        this.glance = rand() < 0.45 ? 0 : (rand() - 0.5) * 1.3;
      }
      target = this.glance;
    }
    this.headYaw += (target - this.headYaw) * Math.min(1, dt * 3);
  }

  reset(x, z, herd) {
    const rand = this.manager.rand;
    const sp = this.sp;
    this.herd = herd;
    this.scale = 0.82 + rand() * 0.38;
    this.isBuck = rand() < sp.buckChance;
    this.headBuck.visible = this.isBuck;
    this.headDoe.visible = !this.isBuck;
    if (this.modelUniforms) {
      this.modelUniforms.uDoe.value = this.isBuck ? 0 : 1;
      this.headBuck.visible = this.headDoe.visible = false;
    }
    this.root.scale.setScalar(this.scale);
    this.root.position.set(x, this.manager.terrain.getHeight(x, z), z);
    this.heading = rand() * Math.PI * 2;
    this.desired = this.heading;
    this.speed = 0;
    this.targetSpeed = 0;
    this.state = 'idle';
    this.timer = rand() * 4;
    this.awareness = 0;
    this.hp = sp.hp;
    this.bleed = 0;
    this.hits = [];
    this.phase = rand() * 10;
    this.jitterT = 0;
    this.bloodT = 0;
    this.deathT = 0;
    this.headYaw = 0;
    this.glance = 0;
    this.glanceT = 0;
    this.threat = new THREE.Vector3();
    this.body.rotation.set(0, 0, 0);
    this.body.position.y = this.geos.ty;
    this.root.visible = true;
    this.harvested = false;
  }

  get alive() {
    return this.state !== 'dead';
  }

  get pos() {
    return this.root.position;
  }

  validSpot(x, z) {
    if (Math.abs(x) > PLAY_LIMIT || Math.abs(z) > PLAY_LIMIT) return false;
    const t = this.manager.terrain;
    return t.getHeight(x, z) > WATER_LEVEL + 0.2 && t.getSlope(x, z) < 0.5;
  }

  // Find the closest direction to `base` that doesn't lead into water or cliffs.
  findHeading(base) {
    const p = this.pos;
    const look = Math.max(4, this.speed * 0.8);
    for (const off of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7, 2.3, -2.3, Math.PI]) {
      const h = base + off;
      if (this.validSpot(p.x + Math.sin(h) * look, p.z + Math.cos(h) * look)) return h;
    }
    return base + Math.PI;
  }

  flee(from, propagate = true) {
    if (!this.alive) return;
    this.threat.copy(from);
    this.state = 'flee';
    this.timer = 9 + this.manager.rand() * 8;
    this.awareness = Math.max(this.awareness, 1.2);
    if (propagate && this.herd) {
      for (const o of this.herd.members) if (o !== this && o.alive && o.state !== 'flee') o.flee(from, false);
    }
  }

  charge() {
    this.state = 'charge';
    this.timer = 20;
  }

  takeHit(zone, damage, ctx) {
    const z = ZONES[zone];
    this.hits.push(zone);
    this.hp -= damage;
    if (this.hp <= 0) {
      this.die(zone);
      return true;
    }
    this.bleed += z.bleed;
    this.manager.addBlood(this.pos.x, this.pos.z);
    const d = this.pos.distanceTo(ctx.player.pos);
    if (this.sp.aggressive && d < 55) this.charge();
    else this.flee(ctx.player.pos);
    return false;
  }

  die(zone) {
    this.state = 'dead';
    this.killZone = zone;
    this.speed = 0;
    this.bleed = 0;
    this.deathT = 0;
    this.deathSide = this.manager.rand() < 0.5 ? -1 : 1;
    this.manager.onDeath(this);
  }

  // The best (most valuable) zone this animal was ever hit in.
  bestZone() {
    let best = this.killZone || 'body';
    for (const z of this.hits) if (ZONES[z].priority > ZONES[best].priority) best = z;
    return best;
  }

  update(dt, ctx) {
    const sp = this.sp;
    const p = this.pos;
    const dims = sp.dims;

    if (this.state === 'dead') {
      if (this.deathT < 1) {
        this.deathT = Math.min(1, this.deathT + dt * 1.6);
        const t = this.deathT * this.deathT;
        this.body.rotation.z = (t * Math.PI) / 2 * this.deathSide;
        this.body.position.y = this.geos.ty + (dims.bodyW / 2 + 0.02 - this.geos.ty) * t;
        this.neck.rotation.x = dims.neckTilt + 0.6 * t;
        if (this.modelUniforms) this.syncModel();
      }
      return;
    }

    const player = ctx.player;
    const dx = player.pos.x - p.x;
    const dz = player.pos.z - p.z;
    const d = Math.hypot(dx, dz);
    this.distToPlayer = d;
    this.root.visible = d < 340;

    // Bleeding: wounded animals slowly lose health and leave a blood trail.
    if (this.bleed > 0) {
      this.hp -= this.bleed * sp.hp * dt;
      this.bloodT -= dt;
      if (this.bloodT <= 0 && this.speed > 0.2) {
        this.bloodT = 0.35 + 2.0 / (this.speed + 0.5);
        this.manager.addBlood(p.x + (Math.random() - 0.5) * 0.4, p.z + (Math.random() - 0.5) * 0.4);
      }
      if (this.hp <= 0) {
        this.die(null);
        return;
      }
    }

    // Senses: hearing your footsteps and seeing you move.
    if (ctx.active) {
      const hearR = sp.hearing * player.noise;
      const seeR = sp.sight * player.visibility;
      let stim = 0;
      if (d < hearR) stim += (1 - d / hearR) * 2.2;
      if (d < seeR) stim += (1 - d / seeR) * (player.moving ? 1.6 : 0.3);
      if (d < 5) stim += 2;
      if (stim > 0) this.awareness = Math.min(2, this.awareness + stim * sp.nervous * dt);
      else this.awareness = Math.max(0, this.awareness - dt * 0.08);
    } else {
      this.awareness = Math.max(0, this.awareness - dt * 0.3);
    }

    const calm = this.state === 'idle' || this.state === 'graze' || this.state === 'walk';
    if (calm && this.awareness > 0.4) {
      this.state = 'alert';
      this.timer = 8;
    }
    if ((calm || this.state === 'alert') && this.awareness > (sp.hop ? 0.7 : 1)) {
      if (sp.aggressive && d < 14) this.charge();
      else this.flee(player.pos);
    }

    const rand = this.manager.rand;
    this.timer -= dt;
    let neckTarget = dims.neckTilt + 0.2;
    let headDroop = 0.25;

    switch (this.state) {
      case 'idle':
        this.targetSpeed = 0;
        if (this.timer <= 0) {
          if (rand() < 0.5) {
            this.state = 'graze';
            this.timer = 4 + rand() * 8;
          } else {
            this.state = 'walk';
            this.timer = 5 + rand() * 10;
            const c = this.herd ? this.herd.center : p;
            const tx = c.x + (rand() - 0.5) * 30;
            const tz = c.z + (rand() - 0.5) * 30;
            this.desired = Math.atan2(tx - p.x, tz - p.z);
          }
        }
        break;
      case 'graze':
        this.targetSpeed = 0;
        neckTarget = dims.neckTilt + 1.7;
        headDroop = 1.0;
        if (this.timer <= 0) {
          this.state = 'idle';
          this.timer = 1 + rand() * 3;
        }
        break;
      case 'walk':
        this.targetSpeed = sp.walk;
        if (this.timer <= 0) {
          this.state = 'idle';
          this.timer = 2 + rand() * 4;
        }
        break;
      case 'alert':
        this.targetSpeed = 0;
        neckTarget = dims.neckTilt - 0.3;
        this.desired = Math.atan2(dx, dz);
        if (this.awareness < 0.2 || this.timer <= 0) {
          this.state = 'idle';
          this.timer = 2;
        }
        break;
      case 'flee': {
        this.targetSpeed = sp.run * (this.bleed > 0 ? 0.8 : 1);
        neckTarget = dims.neckTilt + 0.45;
        this.jitterT -= dt;
        if (this.jitterT <= 0) {
          this.jitterT = 1.2 + rand();
          this.desired = Math.atan2(p.x - this.threat.x, p.z - this.threat.z) + (rand() - 0.5) * 1.0;
        }
        if (this.timer <= 0) {
          if (p.distanceTo(this.threat) > 110 || this.timer < -15) {
            this.state = 'walk';
            this.timer = 4;
            this.awareness = 0.3;
            if (this.herd) this.herd.center.copy(p);
          }
        }
        break;
      }
      case 'charge':
        this.targetSpeed = sp.run;
        neckTarget = dims.neckTilt + 0.3;
        this.desired = Math.atan2(dx, dz);
        if (ctx.active && d < 2.2) ctx.onMaul(this);
        if (d > 90 || this.timer <= 0 || !ctx.active) this.flee(player.pos, false);
        break;
    }

    // Steering: avoid water/cliffs/map edge, then turn smoothly.
    if (this.targetSpeed > 0) this.desired = this.findHeading(this.desired);
    const turnRate = this.targetSpeed > sp.walk * 1.5 ? 3.5 : 1.8;
    const diff = wrapAngle(this.desired - this.heading);
    this.heading += Math.sign(diff) * Math.min(Math.abs(diff), turnRate * dt);
    this.speed += Math.sign(this.targetSpeed - this.speed) * Math.min(Math.abs(this.targetSpeed - this.speed), 8 * dt);

    if (this.speed > 0.01) {
      const nx = p.x + Math.sin(this.heading) * this.speed * dt;
      const nz = p.z + Math.cos(this.heading) * this.speed * dt;
      if (this.validSpot(nx, nz)) {
        p.x = nx;
        p.z = nz;
      } else {
        this.speed *= 0.5;
        this.heading += Math.PI * 0.5 * dt * 4;
      }
    }
    const terrain = this.manager.terrain;
    p.y = terrain.getHeight(p.x, p.z);
    this.root.rotation.y = this.heading;

    if (!this.root.visible) return;

    // Tilt to match the slope.
    const half = dims.bodyL * 0.5 * this.scale;
    const hf = terrain.getHeight(p.x + Math.sin(this.heading) * half, p.z + Math.cos(this.heading) * half);
    const hb = terrain.getHeight(p.x - Math.sin(this.heading) * half, p.z - Math.cos(this.heading) * half);
    this.body.rotation.x = -Math.atan2(hf - hb, half * 2) * 0.8;

    // Leg / hop animation.
    this.phase += (this.speed * dt * Math.PI * 2) / (dims.legL * 2.6 + 0.1);
    const ph = this.phase;
    const moving = Math.min(1, this.speed / sp.walk);
    if (sp.hop) {
      const hop = Math.abs(Math.sin(ph * 0.5));
      this.body.position.y = this.geos.ty + hop * 0.14 * moving;
      this.legs[0].rotation.x = this.legs[1].rotation.x = -hop * 0.8 * moving;
      this.legs[2].rotation.x = this.legs[3].rotation.x = hop * 0.9 * moving;
    } else {
      const amp = Math.min(0.7, 0.2 + this.speed * 0.05) * moving;
      const gallop = this.speed > sp.walk * 2;
      if (gallop) {
        this.legs[0].rotation.x = Math.sin(ph) * amp;
        this.legs[1].rotation.x = Math.sin(ph + 0.4) * amp;
        this.legs[2].rotation.x = Math.sin(ph + Math.PI) * amp;
        this.legs[3].rotation.x = Math.sin(ph + Math.PI + 0.4) * amp;
        this.body.position.y = this.geos.ty + Math.abs(Math.sin(ph)) * 0.06 * dims.legL;
      } else {
        this.legs[0].rotation.x = this.legs[3].rotation.x = Math.sin(ph) * amp;
        this.legs[1].rotation.x = this.legs[2].rotation.x = Math.sin(ph + Math.PI) * amp;
        this.body.position.y = this.geos.ty;
      }
    }
    const k = Math.min(1, dt * 4);
    this.neck.rotation.x += (neckTarget - this.neck.rotation.x) * k;
    this.head.rotation.x += (-this.neck.rotation.x + headDroop - this.head.rotation.x) * k;
    if (this.modelUniforms) {
      this.updateHeadYaw(dt, dx, dz);
      this.syncModel();
    }
  }
}

export class AnimalManager {
  constructor(scene, terrain) {
    this.scene = scene;
    this.terrain = terrain;
    this.rand = mulberry32(777);
    this.animals = [];
    this.herds = [];
    this.material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    this.onDeathCb = null;
    this.raycaster = new THREE.Raycaster();
    this.tmpSphere = new THREE.Sphere();

    for (const sp of Object.values(SPECIES)) {
      const geos = buildSpeciesGeometry(sp);
      for (let i = 0; i < sp.count; i++) {
        const a = new Animal(this, sp, geos, this.material);
        this.animals.push(a);
        scene.add(a.root);
      }
    }

    // Blood drops: a pool of little red discs that gets reused.
    const bloodGeo = new THREE.CircleGeometry(0.12, 6);
    bloodGeo.rotateX(-Math.PI / 2);
    const bloodMat = new THREE.MeshBasicMaterial({ color: 0x8a0d0d, polygonOffset: true, polygonOffsetFactor: -2 });
    this.blood = new THREE.InstancedMesh(bloodGeo, bloodMat, 400);
    this.blood.count = 0;
    this.blood.frustumCulled = false;
    this.bloodIdx = 0;
    scene.add(this.blood);
  }

  // Use a detailed model for every animal of one species.
  useModel(speciesId, model) {
    for (const a of this.animals) {
      if (a.sp.id !== speciesId) continue;
      a.attachModel(model);
      a.reset(a.pos.x, a.pos.z, a.herd);
    }
  }

  randomSpot(avoid, minDist) {
    for (let i = 0; i < 400; i++) {
      const x = (this.rand() * 2 - 1) * (PLAY_LIMIT - 20);
      const z = (this.rand() * 2 - 1) * (PLAY_LIMIT - 20);
      if (avoid && Math.hypot(x - avoid.x, z - avoid.z) < minDist) continue;
      if (this.terrain.getHeight(x, z) < 1 || this.terrain.getSlope(x, z) > 0.35) continue;
      return { x, z };
    }
    return { x: 100, z: 100 };
  }

  placeHerd(members, avoid, minDist) {
    const c = this.randomSpot(avoid, minDist);
    const herd = members.length > 1 ? { center: new THREE.Vector3(c.x, 0, c.z), members } : null;
    if (herd) this.herds.push(herd);
    for (const a of members) {
      let x = c.x;
      let z = c.z;
      for (let i = 0; i < 20; i++) {
        x = c.x + (this.rand() - 0.5) * 16;
        z = c.z + (this.rand() - 0.5) * 16;
        if (a.validSpot(x, z)) break;
      }
      a.reset(x, z, herd);
    }
  }

  // Scatter every animal across the map, away from the player.
  spawnAll(avoid) {
    this.herds = [];
    this.blood.count = 0;
    this.bloodIdx = 0;
    const bySpecies = {};
    for (const a of this.animals) (bySpecies[a.sp.id] ||= []).push(a);
    for (const list of Object.values(bySpecies)) {
      const [lo, hi] = list[0].sp.herd;
      let i = 0;
      while (i < list.length) {
        const size = lo + Math.floor(this.rand() * (hi - lo + 1));
        this.placeHerd(list.slice(i, i + size), avoid, 90);
        i += size;
      }
    }
  }

  respawn(animal, avoid) {
    if (animal.herd) animal.herd.members = animal.herd.members.filter((m) => m !== animal);
    this.placeHerd([animal], avoid, 220);
  }

  addBlood(x, z) {
    const m = new THREE.Matrix4().makeTranslation(x, this.terrain.getHeight(x, z) + 0.04, z);
    this.blood.setMatrixAt(this.bloodIdx, m);
    this.bloodIdx = (this.bloodIdx + 1) % 400;
    this.blood.count = Math.min(400, this.blood.count + 1);
    this.blood.instanceMatrix.needsUpdate = true;
  }

  onDeath(animal) {
    if (this.onDeathCb) this.onDeathCb(animal);
  }

  onGunshot(pos, loudness) {
    for (const a of this.animals) {
      if (!a.alive || a.state === 'charge') continue;
      const d = a.pos.distanceTo(pos);
      if (d < 320 * loudness) a.flee(pos, false);
      else if (d < 450 * loudness) a.awareness = Math.max(a.awareness, 0.6);
    }
  }

  // Fire a bullet. Returns the nearest living animal hit and the best zone
  // the bullet passes through (a shot through the chest hits the lungs).
  raycast(origin, dir, maxDist) {
    const rc = this.raycaster;
    rc.set(origin, dir);
    rc.far = maxDist;
    let best = null;
    for (const a of this.animals) {
      if (!a.alive || !a.root.visible) continue;
      this.tmpSphere.center.copy(a.pos);
      this.tmpSphere.center.y += a.geos.ty * a.scale;
      this.tmpSphere.radius = a.boundRadius * a.scale;
      if (!rc.ray.intersectsSphere(this.tmpSphere)) continue;
      a.root.updateMatrixWorld(true);
      const hits = rc.intersectObjects(a.hitboxes, false);
      if (!hits.length) continue;
      if (best && hits[0].distance >= best.distance) continue;
      let zone = hits[0].object.userData.zone;
      for (const h of hits) {
        const z = h.object.userData.zone;
        if (ZONES[z].priority > ZONES[zone].priority) zone = z;
      }
      best = { animal: a, zone, distance: hits[0].distance, point: hits[0].point };
    }
    return best;
  }

  update(dt, ctx) {
    for (const a of this.animals) if (!a.harvested) a.update(dt, ctx);
  }

  downed() {
    return this.animals.filter((a) => !a.alive && !a.harvested);
  }
}
