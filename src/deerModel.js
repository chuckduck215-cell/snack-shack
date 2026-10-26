import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Loads the detailed deer model (public/models/deer.glb) and gets it ready to animate.
//
// The model is a single solid mesh with no skeleton, so we can't play
// animations on it directly. Instead, when it loads we:
//   1. turn the head to face forward (the original pose looks back over its shoulder),
//   2. tag each vertex: which leg it belongs to, whether it's part of the
//      neck/head (to bend down for grazing and turn to look around), and
//      whether it's part of the antlers (flattened away on female deer).
// The vertex shader then moves the legs, neck and head using those tags.
//
// All numbers below are in the model's own units: it is 1.0 tall
// (hoof to antler tip) and faces -Z.

export const MODEL_SCALE = 1.6; // metres per model unit (buck ~1 m at the shoulder)
const HIP_Y = 0.47;
const NECK_Y0 = 0.55;
const NECK_Y1 = 0.68;
const NECK_Z0 = -0.05;
const NECK_Z1 = -0.12;

// Measured on deer.glb: the head is turned ~131° to the side and back.
const SKULL = { x: -0.031, z: -0.222 };
const SNOUT = { x: -0.18, z: -0.092 };
const NECK_AXIS = { x: -0.01, z: -0.22 };

// Antlers: pieces of mesh above the skull top that reach higher than the ears.
const ANTLER_CUT = 0.82;
const ANTLER_MIN_TOP = 0.86;

const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

export function loadDeerModel(url) {
  return new Promise((resolve, reject) => {
    new GLTFLoader().load(
      url,
      (gltf) => {
        let src = null;
        gltf.scene.updateMatrixWorld(true);
        gltf.scene.traverse((o) => {
          if (o.isMesh && !src) src = o;
        });
        if (!src) reject(new Error('deer.glb has no mesh'));
        else resolve(prepare(src));
      },
      undefined,
      reject
    );
  });
}

function bbox(pos, test) {
  const b = new THREE.Box3();
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    if (test(v)) b.expandByPoint(v);
  }
  return b;
}

// Split the hooves/lower legs into separate legs by looking for gaps along Z.
function findFeet(pos) {
  const pts = [];
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    if (v.y > 0.04 && v.y < 0.16) pts.push(v.clone());
  }
  pts.sort((a, b) => a.z - b.z);
  const groups = [[pts[0]]];
  for (let i = 1; i < pts.length; i++) {
    if (pts[i].z - pts[i - 1].z > 0.03) groups.push([]);
    groups[groups.length - 1].push(pts[i]);
  }
  if (groups.length !== 4) return null;
  return groups.map((g) => g.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(g.length));
}

// Turn the head (and twist the neck gradually) so the deer looks straight
// ahead, and slide it onto the body's centre line.
function straightenHead(geo, cx) {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  let dx = SNOUT.x - SKULL.x;
  let dz = SNOUT.z - SKULL.z;
  const len = Math.hypot(dx, dz);
  dx /= len;
  dz /= len;
  // rotate the snout's direction onto -Z, the short way round
  const raw = Math.PI - Math.atan2(dx, dz);
  const turn = Math.atan2(Math.sin(raw), Math.cos(raw));
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // The head, jaw and throat (everything from the jaw down to 0.66) turn
    // together as one piece, so there's no crease between jaw and throat. The
    // twist is spread over the neck below that, and only the neck column
    // twists there, not the broad chest around it.
    const fromAxis = Math.hypot(x - NECK_AXIS.x, z - NECK_AXIS.z);
    const column = Math.max(smooth(0.17, 0.11, fromAxis), smooth(0.6, 0.66, y));
    const w = smooth(0.5, 0.66, y) * column * smooth(0, -0.08, z);
    if (w <= 0) continue;
    const c = Math.cos(turn * w);
    const s = Math.sin(turn * w);
    const rx = x - NECK_AXIS.x;
    const rz = z - NECK_AXIS.z;
    pos.setXYZ(i, NECK_AXIS.x + rx * c + rz * s + (cx - NECK_AXIS.x) * w, y, NECK_AXIS.z - rx * s + rz * c);
    if (nor) {
      const nx = nor.getX(i);
      const nz = nor.getZ(i);
      nor.setXYZ(i, nx * c + nz * s, nor.getY(i), -nx * s + nz * c);
    }
  }
  pos.needsUpdate = true;
}

// The original pose also leaves the neck in a sideways S-curve. Measure the
// middle of the neck in thin horizontal slices and slide each slice back onto
// the body's centre line, so the neck rises straight up out of the chest.
function centerNeck(geo, cx) {
  const pos = geo.attributes.position;
  const Y0 = 0.4;
  const STEP = 0.02;
  const SLICES = 24;
  const mids = [];
  for (let k = 0; k < SLICES; k++) {
    let mn = Infinity;
    let mx = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y < Y0 + k * STEP || y >= Y0 + (k + 1) * STEP || pos.getZ(i) > -0.1) continue;
      mn = Math.min(mn, pos.getX(i));
      mx = Math.max(mx, pos.getX(i));
    }
    mids.push(mn <= mx ? (mn + mx) / 2 : null);
  }
  // fill gaps, then smooth so the correction has no kinks
  for (let k = 0; k < SLICES; k++) if (mids[k] == null) mids[k] = mids[k - 1] ?? cx;
  const shift = mids.map((_, k) => {
    const a = mids[Math.max(0, k - 1)];
    const b = mids[Math.min(SLICES - 1, k + 1)];
    return cx - (a + 2 * mids[k] + b) / 4;
  });
  const shiftAt = (y) => {
    const f = Math.min(SLICES - 1, Math.max(0, (y - Y0) / STEP - 0.5));
    const k = Math.floor(f);
    const t = f - k;
    return shift[k] + (shift[Math.min(SLICES - 1, k + 1)] - shift[k]) * t;
  };
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const w = smooth(Y0, Y0 + 0.08, y) * Math.max(smooth(-0.02, -0.1, z), smooth(0.7, 0.76, y));
    if (w > 0) pos.setX(i, pos.getX(i) + shiftAt(y) * w);
  }
  pos.needsUpdate = true;
}

// Weight for the front of the neck/throat area that symmetrize + smooth work on.
function neckWeight(y, z) {
  return smooth(0.47, 0.53, y) * smooth(0.8, 0.74, y) * smooth(-0.06, -0.12, z);
}

// Group vertices that share a position (texture seams split them), so we can
// move them together and find each point's neighbours across the seams.
function weldMap(geo) {
  const pos = geo.attributes.position;
  const id = new Int32Array(pos.count);
  const first = [];
  const seen = new Map();
  for (let i = 0; i < pos.count; i++) {
    const k = `${Math.round(pos.getX(i) * 1e5)},${Math.round(pos.getY(i) * 1e5)},${Math.round(pos.getZ(i) * 1e5)}`;
    if (!seen.has(k)) {
      seen.set(k, first.length);
      first.push(i);
    }
    id[i] = seen.get(k);
  }
  return { id, first };
}

// The neck was sculpted turning to one side, so one side bulges out and the
// other dips in. A deer's neck is symmetrical: in small boxes (by height and
// front-to-back position) measure how far each side sticks out, and scale
// both sides to the average.
function symmetrizeNeck(geo, cx) {
  const pos = geo.attributes.position;
  const Y0 = 0.46;
  const Z0 = -0.48;
  const B = 0.02;
  const NY = 18;
  const NZ = 22;
  const left = new Float32Array(NY * NZ);
  const right = new Float32Array(NY * NZ);
  const bin = (y, z) => {
    const j = Math.floor((y - Y0) / B);
    const k = Math.floor((z - Z0) / B);
    return j < 0 || j >= NY || k < 0 || k >= NZ ? -1 : j * NZ + k;
  };
  for (let i = 0; i < pos.count; i++) {
    const b = bin(pos.getY(i), pos.getZ(i));
    if (b < 0) continue;
    const dx = pos.getX(i) - cx;
    if (dx < 0) left[b] = Math.max(left[b], -dx);
    else right[b] = Math.max(right[b], dx);
  }
  // scale factor per box, blurred with its neighbours so there are no steps
  const raw = new Float32Array(NY * NZ * 2).fill(1);
  for (let b = 0; b < NY * NZ; b++) {
    if (left[b] > 0.01 && right[b] > 0.01) {
      const avg = (left[b] + right[b]) / 2;
      raw[b * 2] = avg / left[b];
      raw[b * 2 + 1] = avg / right[b];
    }
  }
  const scale = new Float32Array(NY * NZ * 2);
  for (let j = 0; j < NY; j++) {
    for (let k = 0; k < NZ; k++) {
      for (let s = 0; s < 2; s++) {
        let sum = 0;
        let n = 0;
        for (let dj = -1; dj <= 1; dj++) {
          for (let dk = -1; dk <= 1; dk++) {
            const jj = j + dj;
            const kk = k + dk;
            if (jj < 0 || jj >= NY || kk < 0 || kk >= NZ) continue;
            sum += raw[(jj * NZ + kk) * 2 + s];
            n++;
          }
        }
        scale[(j * NZ + k) * 2 + s] = sum / n;
      }
    }
  }
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const w = neckWeight(y, z);
    const b = bin(y, z);
    if (w <= 0 || b < 0) continue;
    const dx = pos.getX(i) - cx;
    const f = scale[b * 2 + (dx < 0 ? 0 : 1)];
    pos.setX(i, cx + dx * (1 + (f - 1) * w));
  }
  pos.needsUpdate = true;
}

// Rebuild the throat/upper-neck outline: in each horizontal slice, measure the
// radius all the way round (like spokes on a wheel), mirror the left and right
// sides, blur out dents and points, and move the surface onto that smooth,
// symmetrical outline.
function roundThroat(geo, cx) {
  const pos = geo.attributes.position;
  const Y0 = 0.58;
  const STEP = 0.02;
  const NS = 9; // slices 0.58 .. 0.76 (the ears start just above)
  const NA = 36; // 10° spokes
  const inRegion = (y, z) => y >= Y0 && y < Y0 + NS * STEP && z < -0.08;
  // slice centres (front-to-back middle of the neck)
  const zmin = new Float32Array(NS).fill(Infinity);
  const zmax = new Float32Array(NS).fill(-Infinity);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (!inRegion(y, z)) continue;
    const s = Math.floor((y - Y0) / STEP);
    zmin[s] = Math.min(zmin[s], z);
    zmax[s] = Math.max(zmax[s], z);
  }
  const zc = Array.from(zmin, (v, s) => (v + zmax[s]) / 2);
  const angleOf = (x, z, s) => Math.atan2(x - cx, z - zc[s]);
  const spoke = (a) => ((Math.round((a / (Math.PI * 2)) * NA) % NA) + NA) % NA;

  // average radius per spoke
  const sum = new Float32Array(NS * NA);
  const cnt = new Float32Array(NS * NA);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (!inRegion(y, z)) continue;
    const s = Math.floor((y - Y0) / STEP);
    const x = pos.getX(i);
    const b = s * NA + spoke(angleOf(x, z, s));
    sum[b] += Math.hypot(x - cx, z - zc[s]);
    cnt[b]++;
  }
  const r = new Float32Array(NS * NA);
  for (let s = 0; s < NS; s++) {
    for (let a = 0; a < NA; a++) {
      // mirror: spoke a and spoke (NA - a) are left/right twins
      const b1 = s * NA + a;
      const b2 = s * NA + ((NA - a) % NA);
      const n = cnt[b1] + cnt[b2];
      r[b1] = n ? (sum[b1] + sum[b2]) / n : 0;
    }
    // fill spokes with no vertices from their neighbours
    for (let pass = 0; pass < NA; pass++) {
      for (let a = 0; a < NA; a++) {
        if (r[s * NA + a] > 0) continue;
        const p = r[s * NA + ((a + NA - 1) % NA)];
        const q = r[s * NA + ((a + 1) % NA)];
        if (p > 0 || q > 0) r[s * NA + a] = p > 0 && q > 0 ? (p + q) / 2 : p || q;
      }
    }
  }
  // blur around each slice and between neighbouring slices
  const target = new Float32Array(NS * NA);
  for (let s = 0; s < NS; s++) {
    for (let a = 0; a < NA; a++) {
      let t = 0;
      let wsum = 0;
      for (let ds = -1; ds <= 1; ds++) {
        const ss = Math.min(NS - 1, Math.max(0, s + ds));
        for (let da = -2; da <= 2; da++) {
          const v = r[ss * NA + ((a + da + NA) % NA)];
          if (!v) continue;
          const w = (ds === 0 ? 2 : 1) * (3 - Math.abs(da));
          t += v * w;
          wsum += w;
        }
      }
      target[s * NA + a] = wsum ? t / wsum : 0;
    }
  }
  const radiusAt = (s, ang) => {
    const f = (((ang / (Math.PI * 2)) * NA) % NA + NA) % NA;
    const a0 = Math.floor(f);
    const t = f - a0;
    return target[s * NA + a0] * (1 - t) + target[s * NA + ((a0 + 1) % NA)] * t;
  };
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (!inRegion(y, z)) continue;
    const w = smooth(Y0, Y0 + 0.05, y) * smooth(Y0 + NS * STEP, Y0 + NS * STEP - 0.04, y) * smooth(-0.08, -0.14, z);
    if (w <= 0) continue;
    const f = Math.min(NS - 1, Math.max(0, (y - Y0) / STEP - 0.5));
    const s0 = Math.floor(f);
    const s1 = Math.min(NS - 1, s0 + 1);
    const t = f - s0;
    const x = pos.getX(i);
    const centre = zc[s0] * (1 - t) + zc[s1] * t;
    const ang = Math.atan2(x - cx, z - centre);
    const rr = Math.hypot(x - cx, z - centre);
    const want = radiusAt(s0, ang) * (1 - t) + radiusAt(s1, ang) * t;
    if (!want || !rr) continue;
    const k = 1 + (want / rr - 1) * w;
    pos.setX(i, cx + (x - cx) * k);
    pos.setZ(i, centre + (z - centre) * k);
  }
  pos.needsUpdate = true;
}

// Gently relax the throat area to iron out the little spikes and notches left
// where the jaw meets the neck. Uses Taubin smoothing (alternating shrink and
// grow steps), which smooths bumps without shrinking the shape.
function smoothNeck(geo, iterations = 12) {
  const pos = geo.attributes.position;
  const { id, first } = weldMap(geo);
  const m = first.length;
  const P = new Float32Array(m * 3);
  first.forEach((i, u) => P.set([pos.getX(i), pos.getY(i), pos.getZ(i)], u * 3));
  const nbrs = Array.from({ length: m }, () => new Set());
  const idx = geo.index.array;
  for (let t = 0; t < idx.length; t += 3) {
    const a = id[idx[t]];
    const b = id[idx[t + 1]];
    const c = id[idx[t + 2]];
    nbrs[a].add(b).add(c);
    nbrs[b].add(a).add(c);
    nbrs[c].add(a).add(b);
  }
  const w = new Float32Array(m);
  for (let u = 0; u < m; u++) w[u] = neckWeight(P[u * 3 + 1], P[u * 3 + 2]);
  const next = new Float32Array(m * 3);
  for (let it = 0; it < iterations * 2; it++) {
    const lambda = it % 2 === 0 ? 0.5 : -0.53;
    next.set(P);
    for (let u = 0; u < m; u++) {
      if (w[u] <= 0 || nbrs[u].size === 0) continue;
      let sx = 0;
      let sy = 0;
      let sz = 0;
      for (const v of nbrs[u]) {
        sx += P[v * 3];
        sy += P[v * 3 + 1];
        sz += P[v * 3 + 2];
      }
      const n = nbrs[u].size;
      const k = lambda * w[u];
      next[u * 3] += (sx / n - P[u * 3]) * k;
      next[u * 3 + 1] += (sy / n - P[u * 3 + 1]) * k;
      next[u * 3 + 2] += (sz / n - P[u * 3 + 2]) * k;
    }
    P.set(next);
  }
  for (let i = 0; i < pos.count; i++) pos.setXYZ(i, P[id[i] * 3], P[id[i] * 3 + 1], P[id[i] * 3 + 2]);
  pos.needsUpdate = true;

  // fresh lighting normals for the reshaped area, shared across seams
  const acc = new Float32Array(m * 3);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let t = 0; t < idx.length; t += 3) {
    const [ua, ub, uc] = [id[idx[t]], id[idx[t + 1]], id[idx[t + 2]]];
    if (w[ua] <= 0 && w[ub] <= 0 && w[uc] <= 0) continue;
    a.fromArray(P, ua * 3);
    b.fromArray(P, ub * 3);
    c.fromArray(P, uc * 3);
    const fn = c.sub(b).cross(a.sub(b)); // area-weighted face normal
    for (const u of [ua, ub, uc]) {
      acc[u * 3] += fn.x;
      acc[u * 3 + 1] += fn.y;
      acc[u * 3 + 2] += fn.z;
    }
  }
  const nor = geo.attributes.normal;
  const nv = new THREE.Vector3();
  const ov = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const u = id[i];
    if (w[u] <= 0) continue;
    nv.fromArray(acc, u * 3).normalize();
    ov.fromBufferAttribute(nor, i).lerp(nv, Math.min(1, w[u] * 1.5)).normalize();
    nor.setXYZ(i, ov.x, ov.y, ov.z);
  }
  nor.needsUpdate = true;
}

// Find each antler as a connected piece of mesh above the skull. For does,
// every antler vertex gets squashed onto its own base so it disappears cleanly.
function findAntlers(geo) {
  const pos = geo.attributes.position;
  const n = pos.count;
  const parent = new Int32Array(n).map((_, i) => i);
  const find = (a) => {
    while (parent[a] !== a) a = parent[a] = parent[parent[a]];
    return a;
  };
  const union = (a, b) => {
    parent[find(a)] = find(b);
  };
  const above = (i) => pos.getY(i) > ANTLER_CUT;
  // vertices split along texture seams share a position: join them
  const seen = new Map();
  for (let i = 0; i < n; i++) {
    if (!above(i)) continue;
    const k = `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`;
    if (seen.has(k)) union(i, seen.get(k));
    else seen.set(k, i);
  }
  const idx = geo.index.array;
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]];
    if (above(a) && above(b)) union(a, b);
    if (above(b) && above(c)) union(b, c);
    if (above(a) && above(c)) union(a, c);
  }
  const comps = new Map();
  for (let i = 0; i < n; i++) {
    if (!above(i)) continue;
    const r = find(i);
    if (!comps.has(r)) comps.set(r, []);
    comps.get(r).push(i);
  }
  const aAntler = new Float32Array(n);
  const aDoePos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) aDoePos.set([pos.getX(i), pos.getY(i), pos.getZ(i)], i * 3);
  for (const list of comps.values()) {
    let top = 0;
    for (const i of list) top = Math.max(top, pos.getY(i));
    if (top < ANTLER_MIN_TOP) continue;
    const base = new THREE.Vector3();
    let nb = 0;
    for (const i of list) {
      if (pos.getY(i) < ANTLER_CUT + 0.012) {
        base.x += pos.getX(i);
        base.y += pos.getY(i);
        base.z += pos.getZ(i);
        nb++;
      }
    }
    base.divideScalar(Math.max(1, nb));
    base.y -= 0.004; // tuck just under the skin
    for (const i of list) {
      aAntler[i] = 1;
      aDoePos.set([base.x, base.y, base.z], i * 3);
    }
  }
  return { aAntler, aDoePos };
}

function prepare(src) {
  const geo = src.geometry.clone();
  geo.applyMatrix4(src.matrixWorld);
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const pos = geo.attributes.position;

  const body = bbox(pos, (v) => v.y > 0.42 && v.y < 0.58);
  const cx = (body.min.x + body.max.x) / 2;
  const cz = (body.min.z + body.max.z) / 2;

  straightenHead(geo, cx);
  centerNeck(geo, cx);
  symmetrizeNeck(geo, cx);
  roundThroat(geo, cx);
  smoothNeck(geo);

  let feet = findFeet(pos);
  if (!feet) {
    // fallback: put the legs at the corners of the body
    const fx = (body.max.x - body.min.x) * 0.3;
    const fz = (body.max.z - body.min.z) * 0.38;
    feet = [
      new THREE.Vector3(cx - fx, 0, cz - fz), new THREE.Vector3(cx + fx, 0, cz - fz),
      new THREE.Vector3(cx - fx, 0, cz + fz), new THREE.Vector3(cx + fx, 0, cz + fz),
    ];
  }
  // Order to match the game's legs: [front-left, front-right, back-left, back-right].
  // The model faces -Z, so front = smaller z; game-left (-x) = larger model x.
  feet.sort((a, b) => a.z - b.z);
  const front = feet.slice(0, 2).sort((a, b) => b.x - a.x);
  const back = feet.slice(2).sort((a, b) => b.x - a.x);
  const legPiv = [...front, ...back].map((f) => new THREE.Vector3(f.x, HIP_Y, f.z));

  const headBox = bbox(pos, (v) => v.y > 0.69 && v.y < ANTLER_CUT && v.z < -0.13);
  const neckBox = bbox(pos, (v) => v.y > NECK_Y0 && v.y < 0.72 && v.z < NECK_Z0 && v.z > NECK_AXIS.z - 0.1);
  const neckPiv = new THREE.Vector3(cx, NECK_Y0 + 0.01, (neckBox.min.z + neckBox.max.z) / 2 + 0.03);
  const headAxis = new THREE.Vector2(cx, NECK_AXIS.z);

  const n = pos.count;
  const aLeg = new Float32Array(n);
  const aLegW = new Float32Array(n);
  const aNeckW = new Float32Array(n);
  const aHeadW = new Float32Array(n);
  const v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(pos, i);
    aLeg[i] = -1;
    if (v.y < HIP_Y) {
      let best = 0;
      let bd = Infinity;
      legPiv.forEach((p, k) => {
        const d = Math.hypot(v.x - p.x, v.z - p.z);
        if (d < bd) {
          bd = d;
          best = k;
        }
      });
      const w = smooth(HIP_Y, HIP_Y - 0.14, v.y) * smooth(0.16, 0.1, bd);
      if (w > 0) {
        aLeg[i] = best;
        aLegW[i] = w;
      }
    }
    // everything above the shoulders (head, ears, antlers) bends fully;
    // lower down, only the front of the neck bends
    aNeckW[i] = smooth(NECK_Y0, NECK_Y1, v.y) * Math.max(smooth(NECK_Z0, NECK_Z1, v.z), smooth(0.64, 0.72, v.y));
    // turning to look around: the head fully, the upper neck partly
    const forward = Math.max(0, NECK_AXIS.z - v.z);
    aHeadW[i] = smooth(0.6, 0.72, v.y + 0.45 * forward) * smooth(0, -0.08, v.z);
  }
  const { aAntler, aDoePos } = findAntlers(geo);
  geo.setAttribute('aLeg', new THREE.BufferAttribute(aLeg, 1));
  geo.setAttribute('aLegW', new THREE.BufferAttribute(aLegW, 1));
  geo.setAttribute('aNeckW', new THREE.BufferAttribute(aNeckW, 1));
  geo.setAttribute('aHeadW', new THREE.BufferAttribute(aHeadW, 1));
  geo.setAttribute('aAntler', new THREE.BufferAttribute(aAntler, 1));
  geo.setAttribute('aDoePos', new THREE.BufferAttribute(aDoePos, 3));
  geo.computeBoundingSphere();

  const map = src.material.map || null;
  if (map) map.colorSpace = THREE.SRGBColorSpace;

  return {
    geometry: geo,
    map,
    scale: MODEL_SCALE,
    center: new THREE.Vector3(cx, 0, cz),
    legPiv,
    neckPiv,
    headAxis,
    headBox,
    neckBox,
    // shared by every deer's shader
    shared: {
      uLegPiv: { value: legPiv },
      uNeckPiv: { value: neckPiv },
      uHeadAxis: { value: headAxis },
    },
  };
}

const SHADER_PARS = `
attribute float aLeg;
attribute float aLegW;
attribute float aNeckW;
attribute float aHeadW;
attribute float aAntler;
attribute vec3 aDoePos;
uniform vec4 uLegs;
uniform float uNeck;
uniform float uHeadYaw;
uniform float uDoe;
uniform vec3 uLegPiv[4];
uniform vec3 uNeckPiv;
uniform vec2 uHeadAxis;
vec3 rotX(vec3 p, float a) {
  float c = cos(a), s = sin(a);
  return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c);
}
vec3 rotY(vec3 p, float a) {
  float c = cos(a), s = sin(a);
  return vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);
}
float legAngle() {
  int li = int(aLeg + 0.5);
  float a = li == 0 ? uLegs.x : li == 1 ? uLegs.y : li == 2 ? uLegs.z : uLegs.w;
  // the model faces -Z, so a forward swing in the game is negative here
  return -a * aLegW;
}
`;

function inject(shader, uniforms) {
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${SHADER_PARS}`)
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      if (uDoe > 0.5) transformed = mix(transformed, aDoePos, aAntler);
      vec3 headAxis = vec3(uHeadAxis.x, 0.0, uHeadAxis.y);
      transformed = headAxis + rotY(transformed - headAxis, uHeadYaw * aHeadW);
      if (aLeg > -0.5) {
        vec3 piv = uLegPiv[int(aLeg + 0.5)];
        transformed = piv + rotX(transformed - piv, legAngle());
      }
      transformed = uNeckPiv + rotX(transformed - uNeckPiv, -uNeck * aNeckW);`
    );
  if (shader.vertexShader.includes('#include <beginnormal_vertex>')) {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <beginnormal_vertex>',
      `#include <beginnormal_vertex>
      objectNormal = rotY(objectNormal, uHeadYaw * aHeadW);
      if (aLeg > -0.5) objectNormal = rotX(objectNormal, legAngle());
      objectNormal = rotX(objectNormal, -uNeck * aNeckW);`
    );
  }
}

// One material per deer, so each can have its own pose. They all share the
// same compiled shader program.
export function makeDeerMaterials(model) {
  const uniforms = {
    ...model.shared,
    uLegs: { value: new THREE.Vector4() },
    uNeck: { value: 0 },
    uHeadYaw: { value: 0 },
    uDoe: { value: 0 },
  };
  const color = new THREE.MeshLambertMaterial({ map: model.map });
  color.onBeforeCompile = (s) => inject(s, uniforms);
  color.customProgramCacheKey = () => 'deer-model';
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (s) => inject(s, uniforms);
  depth.customProgramCacheKey = () => 'deer-model-depth';
  return { color, depth, uniforms };
}
