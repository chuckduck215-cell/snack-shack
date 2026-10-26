import * as THREE from 'three';
import { createNoise2D, fbm, mulberry32, smoothstep, lerp } from './noise.js';

// The map is a 1 km x 1 km square. Mountains rise near the edges so it feels
// like a valley rather than a world that just stops.
export const WORLD_SIZE = 1000;
export const HALF = WORLD_SIZE / 2;
export const WATER_LEVEL = 0;
export const PLAY_LIMIT = HALF - 45;

const SEG = 250; // grid squares per side -> one height sample every 4 m
const STEP = WORLD_SIZE / SEG;
const N = SEG + 1;

export class Terrain {
  constructor(seed = 1337) {
    this.noise = createNoise2D(seed);
    const rand = mulberry32(seed + 1);

    // Lakes: round dips carved into the ground, kept away from the start point.
    this.lakes = [];
    for (let tries = 0; tries < 500 && this.lakes.length < 5; tries++) {
      const r = 25 + rand() * 40;
      const x = (rand() * 2 - 1) * (HALF - 130);
      const z = (rand() * 2 - 1) * (HALF - 130);
      if (Math.hypot(x, z) < r * 1.8 + 40) continue;
      if (this.lakes.some((l) => Math.hypot(l.x - x, l.z - z) < (l.r + r) * 1.8)) continue;
      this.lakes.push({ x, z, r });
    }

    this.heights = new Float32Array(N * N);
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        this.heights[j * N + i] = this.rawHeight(-HALF + i * STEP, -HALF + j * STEP);
      }
    }
    this.slopes = new Float32Array(N * N);
    this.mesh = this.buildMesh();
  }

  rawHeight(x, z) {
    const n = this.noise;
    let h = fbm(n, x * 0.0045, z * 0.0045, 5) * 22;
    const m = fbm(n, x * 0.0016 + 31.7, z * 0.0016 - 12.3, 3);
    h += Math.pow(Math.max(0, m), 1.6) * 70;
    h += 5;

    const edge = Math.max(Math.abs(x), Math.abs(z)) / HALF;
    if (edge > 0.82) h += Math.pow((edge - 0.82) / 0.18, 2) * 80;

    for (const l of this.lakes) {
      const d = Math.hypot(x - l.x, z - l.z);
      const t = smoothstep(l.r * 1.8, l.r * 0.5, d);
      h = lerp(h, -5, t);
    }

    // keep the starting area dry
    const ds = Math.hypot(x, z);
    h = Math.max(h, 3 * smoothstep(45, 12, ds));
    return h;
  }

  buildMesh() {
    const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, SEG, SEG);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let k = 0; k < pos.count; k++) pos.setY(k, this.heights[k]);
    geo.computeVertexNormals();

    const nrm = geo.attributes.normal;
    const colors = new Float32Array(pos.count * 3);
    const grassA = new THREE.Color(0x4a7a2a);
    const grassB = new THREE.Color(0x6a8f32);
    const dry = new THREE.Color(0x9a9450);
    const sand = new THREE.Color(0xbfae7e);
    const mud = new THREE.Color(0x4f4733);
    const rock = new THREE.Color(0x77736b);
    const c = new THREE.Color();
    const n = this.noise;

    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k);
      const z = pos.getZ(k);
      const h = pos.getY(k);
      const slope = 1 - nrm.getY(k);
      this.slopes[k] = slope;

      if (h < WATER_LEVEL - 0.4) {
        c.copy(mud);
      } else if (h < 1.4) {
        c.copy(sand).lerp(grassA, smoothstep(0.4, 1.4, h));
      } else {
        c.copy(grassA).lerp(grassB, (n(x * 0.05, z * 0.05) + 1) / 2);
        c.lerp(dry, smoothstep(0.15, 0.6, n(x * 0.012 + 70, z * 0.012 - 30)) * 0.8);
      }
      c.lerp(rock, smoothstep(0.22, 0.42, slope));
      if (h > 50) c.lerp(rock, smoothstep(50, 75, h));
      const jitter = 0.92 + ((k * 2654435761) % 1000) / 1000 * 0.16;
      colors[k * 3] = c.r * jitter;
      colors[k * 3 + 1] = c.g * jitter;
      colors[k * 3 + 2] = c.b * jitter;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    return mesh;
  }

  // Exact ground height under any point (matches the triangles of the mesh).
  getHeight(x, z) {
    const gx = Math.min(SEG - 1e-4, Math.max(0, (x + HALF) / STEP));
    const gz = Math.min(SEG - 1e-4, Math.max(0, (z + HALF) / STEP));
    const i = Math.floor(gx);
    const j = Math.floor(gz);
    const fx = gx - i;
    const fz = gz - j;
    const h = this.heights;
    const h00 = h[j * N + i];
    const h10 = h[j * N + i + 1];
    const h01 = h[(j + 1) * N + i];
    const h11 = h[(j + 1) * N + i + 1];
    if (fx + fz <= 1) return h00 + (h10 - h00) * fx + (h01 - h00) * fz;
    return h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fz);
  }

  // 0 = flat, ~0.3 = steep hill, 0.5+ = cliff
  getSlope(x, z) {
    const i = Math.round(Math.min(SEG, Math.max(0, (x + HALF) / STEP)));
    const j = Math.round(Math.min(SEG, Math.max(0, (z + HALF) / STEP)));
    return this.slopes[j * N + i];
  }
}
