import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32, fbm, smoothstep } from './noise.js';
import { HALF, WORLD_SIZE, WATER_LEVEL } from './terrain.js';

// Everything that sits on the terrain: sky, sun, water, trees, rocks, bushes, grass.

export const SUN_DIR = new THREE.Vector3(-0.55, 0.5, -0.65).normalize();
const SKY_TOP = 0x5b8fd8;
const HORIZON = 0xd8d6c4;
const CELL = 8;
const cellKey = (cx, cz) => (cx + 512) * 4096 + (cz + 512);

// Give a geometry a solid vertex colour so many parts can be merged into one mesh.
export function colored(geo, hex, x = 0, y = 0, z = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  g.translate(x, y, z);
  const c = new THREE.Color(hex);
  const arr = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < arr.length; i += 3) {
    arr[i] = c.r;
    arr[i + 1] = c.g;
    arr[i + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

export class World {
  constructor(scene, terrain, quality) {
    this.scene = scene;
    this.terrain = terrain;
    this.quality = quality;
    this.rand = mulberry32(4242);
    this.grid = new Map();
    this.uniforms = { uTime: { value: 0 } };

    scene.background = new THREE.Color(HORIZON);
    scene.fog = new THREE.Fog(HORIZON, 70, 430);
    scene.add(terrain.mesh);

    this.buildSky();
    this.buildLights();
    this.buildWater();
    this.buildTrees();
    this.buildRocks();
    this.buildBushes();
    this.buildGrass();
  }

  buildSky() {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        top: { value: new THREE.Color(SKY_TOP) },
        horizon: { value: new THREE.Color(HORIZON) },
        sunDir: { value: SUN_DIR },
      },
      vertexShader: `varying vec3 vDir;
        void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          vec3 col = mix(horizon, top, pow(clamp(d.y, 0.0, 1.0), 0.5));
          float s = max(dot(d, sunDir), 0.0);
          col += vec3(1.0, 0.85, 0.6) * (pow(s, 800.0) * 3.0 + pow(s, 10.0) * 0.25);
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(800, 24, 12), mat);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -1;
    this.scene.add(this.sky);
  }

  buildLights() {
    this.scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x55663a, 1.15));
    this.sun = new THREE.DirectionalLight(0xffe2b0, 2.3);
    this.sun.position.copy(SUN_DIR).multiplyScalar(100);
    if (this.quality.shadows) {
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(1024, 1024);
      const cam = this.sun.shadow.camera;
      cam.left = cam.bottom = -45;
      cam.right = cam.top = 45;
      cam.near = 1;
      cam.far = 260;
      this.sun.shadow.bias = -0.0006;
      this.sun.shadow.normalBias = 0.04;
    }
    this.scene.add(this.sun, this.sun.target);
  }

  buildWater() {
    const geo = new THREE.PlaneGeometry(WORLD_SIZE * 1.6, WORLD_SIZE * 1.6);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshPhongMaterial({
      color: 0x3a6c78,
      specular: 0xaaccdd,
      shininess: 120,
      transparent: true,
      opacity: 0.84,
    });
    // tiny ripples: wobble the surface normal with moving sine waves
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.uniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nuniform float uTime;')
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          normal = normalize(normal + vec3(
            sin(vWPos.x * 0.9 + uTime * 1.3) * 0.04 + sin(vWPos.z * 2.1 - uTime * 2.0) * 0.02,
            0.0,
            cos(vWPos.z * 0.8 + uTime * 1.1) * 0.04 + cos(vWPos.x * 1.7 + uTime * 1.7) * 0.02));`
        );
    };
    this.water = new THREE.Mesh(geo, mat);
    this.water.position.y = WATER_LEVEL;
    this.scene.add(this.water);
  }

  addCollider(x, z, r, top) {
    // register in every cell the circle (plus the player's radius) touches
    const pad = r + 0.5;
    for (let i = Math.floor((x - pad) / CELL); i <= Math.floor((x + pad) / CELL); i++) {
      for (let j = Math.floor((z - pad) / CELL); j <= Math.floor((z + pad) / CELL); j++) {
        const key = cellKey(i, j);
        if (!this.grid.has(key)) this.grid.set(key, []);
        this.grid.get(key).push({ x, z, r, top });
      }
    }
  }

  scatter(count, tries, accept) {
    const list = [];
    const rand = this.rand;
    for (let k = 0; k < tries && list.length < count; k++) {
      const x = (rand() * 2 - 1) * (HALF - 10);
      const z = (rand() * 2 - 1) * (HALF - 10);
      const y = this.terrain.getHeight(x, z);
      const item = accept(x, z, y, this.terrain.getSlope(x, z));
      if (item) list.push(Object.assign({ x, z, y, r: rand() * Math.PI * 2 }, item));
    }
    return list;
  }

  instances(geo, mat, list, castShadow) {
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
    mesh.count = list.length;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    const c = new THREE.Color();
    const up = new THREE.Vector3(0, 1, 0);
    list.forEach((t, i) => {
      q.setFromAxisAngle(up, t.r);
      p.set(t.x, t.y - 0.25, t.z);
      s.set(t.s, t.s * (t.sy || 1), t.s);
      m.compose(p, q, s);
      mesh.setMatrixAt(i, m);
      const v = 0.82 + this.rand() * 0.36;
      c.setRGB(v, v * (0.94 + this.rand() * 0.12), v * 0.92);
      mesh.setColorAt(i, c);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = castShadow && this.quality.shadows;
    mesh.computeBoundingSphere();
    this.scene.add(mesh);
    return mesh;
  }

  forestDensity(x, z) {
    return smoothstep(-0.12, 0.22, fbm(this.terrain.noise, x * 0.008 + 50, z * 0.008 + 50, 3));
  }

  buildTrees() {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const pineGeo = mergeGeometries([
      colored(new THREE.CylinderGeometry(0.16, 0.28, 3.2, 6), 0x5a3d26, 0, 1.6, 0),
      colored(new THREE.ConeGeometry(2.4, 4.4, 7), 0x2c5628, 0, 4.6, 0),
      colored(new THREE.ConeGeometry(1.85, 3.6, 7), 0x33612e, 0, 6.6, 0),
      colored(new THREE.ConeGeometry(1.2, 2.8, 7), 0x3a6c33, 0, 8.6, 0),
    ]);
    const broadGeo = mergeGeometries([
      colored(new THREE.CylinderGeometry(0.2, 0.34, 4.2, 6), 0x5b4330, 0, 2.1, 0),
      colored(new THREE.IcosahedronGeometry(2.6, 0), 0x557d2e, 0, 5.4, 0),
      colored(new THREE.IcosahedronGeometry(1.9, 0), 0x618a33, 1.2, 4.6, 0.6),
      colored(new THREE.IcosahedronGeometry(1.7, 0), 0x4c7229, -1.0, 5.9, -0.5),
    ]);

    const rand = this.rand;
    const all = this.scatter(2800, 60000, (x, z, y, slope) => {
      if (y < 1.3 || slope > 0.33 || Math.hypot(x, z) < 16) return null;
      if (rand() > this.forestDensity(x, z) * 0.9 + 0.025) return null;
      return { s: 0.7 + rand() * 0.75, pine: rand() < (y > 22 ? 0.9 : 0.6) };
    });
    const pines = all.filter((t) => t.pine);
    const broads = all.filter((t) => !t.pine);
    for (const t of pines) this.addCollider(t.x, t.z, 0.3 * t.s, t.y + 3.2 * t.s);
    for (const t of broads) this.addCollider(t.x, t.z, 0.34 * t.s, t.y + 4.2 * t.s);
    this.treeCount = all.length;
    this.instances(pineGeo, mat, pines, true);
    this.instances(broadGeo, mat, broads, true);
  }

  buildRocks() {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const geo = colored(new THREE.DodecahedronGeometry(1, 0), 0x86827a);
    const rand = this.rand;
    const rocks = this.scatter(380, 5000, (x, z, y) => {
      if (y < -1 || Math.hypot(x, z) < 12) return null;
      return { s: 0.4 + Math.pow(rand(), 2) * 1.8, sy: 0.55 + rand() * 0.3 };
    });
    for (const r of rocks) if (r.s > 0.8) this.addCollider(r.x, r.z, r.s * 0.85, r.y + r.s * r.sy * 0.75);
    this.instances(geo, mat, rocks, true);
  }

  buildBushes() {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const geo = mergeGeometries([
      colored(new THREE.IcosahedronGeometry(1, 0), 0x3d6427),
      colored(new THREE.IcosahedronGeometry(0.7, 0), 0x4a7230, 0.7, -0.1, 0.2),
    ]);
    const rand = this.rand;
    const bushes = this.scatter(this.quality.bushes, 30000, (x, z, y, slope) => {
      if (y < 0.8 || slope > 0.35 || Math.hypot(x, z) < 10) return null;
      if (rand() > this.forestDensity(x, z) * 0.7 + 0.12) return null;
      return { s: 0.45 + rand() * 0.6, sy: 0.75 };
    });
    this.instances(geo, mat, bushes, false);
  }

  buildGrass() {
    // one grass tuft = 5 thin triangles, darker at the root, lighter at the tip
    const rand = this.rand;
    const pos = [];
    const col = [];
    const base = new THREE.Color(0x355a1f);
    const tip = new THREE.Color(0xa7bd5e);
    for (let b = 0; b < 5; b++) {
      const a = (b / 5) * Math.PI * 2 + rand();
      const off = rand() * 0.15;
      const cx = Math.cos(a) * off;
      const cz = Math.sin(a) * off;
      const w = 0.045;
      const h = 0.3 + rand() * 0.25;
      const px = -Math.sin(a) * w;
      const pz = Math.cos(a) * w;
      pos.push(cx - px, 0, cz - pz, cx + px, 0, cz + pz, cx + Math.cos(a) * 0.18, h, cz + Math.sin(a) * 0.18);
      col.push(base.r, base.g, base.b, base.r, base.g, base.b, tip.r, tip.g, tip.b);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));

    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.uniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float sway = sin(uTime * 1.8 + instanceMatrix[3].x * 0.25 + instanceMatrix[3].z * 0.18);
          transformed.x += sway * 0.12 * transformed.y;
          transformed.z += sway * 0.06 * transformed.y;`
        );
    };

    const count = this.quality.grass;
    this.grassR = this.quality.grassR;
    this.grass = new THREE.InstancedMesh(geo, mat, count);
    this.grass.frustumCulled = false;
    this.grassData = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      this.grassData[i * 4] = rand() * this.grassR;
      this.grassData[i * 4 + 1] = rand() * this.grassR;
      this.grassData[i * 4 + 2] = 0.6 + rand() * 0.6;
      this.grassData[i * 4 + 3] = rand() * Math.PI * 2;
    }
    this.grassCenter = new THREE.Vector2(1e9, 1e9);
    this.scene.add(this.grass);
  }

  // Grass only exists in a square around the player; each tuft "wraps around"
  // to stay near you as you walk, so we never need millions of tufts.
  updateGrass(px, pz) {
    if (Math.hypot(px - this.grassCenter.x, pz - this.grassCenter.y) < 3) return;
    this.grassCenter.set(px, pz);
    const R = this.grassR;
    const d = this.grassData;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < this.grass.count; i++) {
      const ox = d[i * 4];
      const oz = d[i * 4 + 1];
      const x = ox + R * Math.round((px - ox) / R);
      const z = oz + R * Math.round((pz - oz) / R);
      const y = this.terrain.getHeight(x, z);
      const ok = y > 0.7 && this.terrain.getSlope(x, z) < 0.3;
      const sc = ok ? d[i * 4 + 2] : 0;
      q.setFromAxisAngle(up, d[i * 4 + 3]);
      p.set(x, y - 0.03, z);
      s.set(sc, sc, sc);
      m.compose(p, q, s);
      this.grass.setMatrixAt(i, m);
    }
    this.grass.instanceMatrix.needsUpdate = true;
  }

  // Push a circle (the player) out of tree trunks and big rocks.
  collide(pos, radius) {
    const cx = Math.floor(pos.x / CELL);
    const cz = Math.floor(pos.z / CELL);
    const list = this.grid.get(cellKey(cx, cz));
    if (!list) return;
    for (const t of list) {
      const dx = pos.x - t.x;
      const dz = pos.z - t.z;
      const min = t.r + radius;
      const d2 = dx * dx + dz * dz;
      if (d2 < min * min && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        pos.x = t.x + (dx / d) * min;
        pos.z = t.z + (dz / d) * min;
      }
    }
  }

  // Walk along a bullet's path and return how far it gets before hitting
  // the ground, a trunk or a rock.
  traceShot(origin, dir, maxDist) {
    const step = 0.4;
    for (let t = step; t < maxDist; t += step) {
      const x = origin.x + dir.x * t;
      const y = origin.y + dir.y * t;
      const z = origin.z + dir.z * t;
      if (y < this.terrain.getHeight(x, z)) return t;
      const list = this.grid.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL)));
      if (list) {
        for (const c of list) {
          const dx = x - c.x;
          const dz = z - c.z;
          if (dx * dx + dz * dz < c.r * c.r && y < c.top) return t;
        }
      }
    }
    return maxDist;
  }

  update(dt, camPos, time) {
    this.uniforms.uTime.value = time;
    this.sky.position.copy(camPos);
    this.updateGrass(camPos.x, camPos.z);
    if (this.quality.shadows) {
      this.sun.position.copy(camPos).addScaledVector(SUN_DIR, 120);
      this.sun.target.position.copy(camPos);
    }
  }
}
