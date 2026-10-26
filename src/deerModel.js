import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Loads the detailed deer model (public/models/deer.glb) and gets it ready to animate.
// "Realistic Whitetailed deer / free commercial use" by avatarka, CC-BY-4.0:
// https://sketchfab.com/3d-models/realistic-whitetailed-deer-free-commercial-use-d8192bb6909042a0b8ba08774358a8f1
//
// The model is a single solid mesh with no skeleton, so we can't play
// animations on it directly. Instead, when it loads we tag each vertex:
// which leg it belongs to, whether it's part of the neck/head (to bend down
// for grazing and turn to look around), and whether it's part of the antlers
// (flattened away on female deer). The vertex shader then moves the legs,
// neck and head using those tags.
//
// All numbers below are in the model's own units: deer.glb was prepared to be
// 1.0 tall (hoof to antler tip), facing -Z, standing in a neutral pose.

export const MODEL_SCALE = 1.55; // metres per model unit (buck ~1 m at the shoulder)
const HIP_Y = 0.42; // legs swing from here
const NECK_Y0 = 0.55; // neck starts to bend for grazing above this...
const NECK_Y1 = 0.66;
const NECK_Z0 = -0.25; // ...in front of the shoulders
const NECK_Z1 = -0.32;
const HEAD_Z = -0.36; // the head turns around a vertical axis here

// Antlers: pieces of mesh above the skull top that reach higher than the ears.
const ANTLER_CUT = 0.81;
const ANTLER_MIN_TOP = 0.85;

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

// Find the four lower legs. Look at a thin band just above the hooves and
// split it into separate legs wherever there's a gap, first front-to-back,
// then side-to-side for legs standing next to each other.
function findFeet(pos) {
  const pts = [];
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    if (v.y > 0.04 && v.y < 0.16) pts.push(v.clone());
  }
  const splitBy = (list, axis) => {
    list.sort((a, b) => a[axis] - b[axis]);
    const out = [[list[0]]];
    for (let i = 1; i < list.length; i++) {
      if (list[i][axis] - list[i - 1][axis] > 0.03) out.push([]);
      out[out.length - 1].push(list[i]);
    }
    return out;
  };
  let groups = splitBy(pts, 'z');
  // a group holding two legs side by side is wide in x: split it
  groups = groups.flatMap((g) => {
    const xs = g.map((p) => p.x);
    return Math.max(...xs) - Math.min(...xs) > 0.1 ? splitBy(g, 'x') : [g];
  });
  if (groups.length !== 4) return null;
  return groups.map((g) => g.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(g.length));
}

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

  const headBox = bbox(pos, (v) => v.y > 0.64 && v.y < ANTLER_CUT && v.z < HEAD_Z);
  const neckBox = bbox(pos, (v) => v.y > NECK_Y0 - 0.05 && v.y < 0.7 && v.z < NECK_Z0 && v.z > HEAD_Z - 0.04);
  const neckPiv = new THREE.Vector3(cx, NECK_Y0, (neckBox.min.z + neckBox.max.z) / 2 + 0.04);
  const headAxis = new THREE.Vector2(cx, HEAD_Z);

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
    // grazing: the neck in front of the shoulders bends, the head with it.
    // The weight ramps up gradually along the neck so it curves smoothly.
    aNeckW[i] = smooth(NECK_Y0 - 0.06, NECK_Y1 + 0.04, v.y) * smooth(NECK_Z0 + 0.04, NECK_Z1 - 0.04, v.z);
    // turning to look around: the head fully, the upper neck partly
    aHeadW[i] = smooth(0.6, 0.7, v.y) * smooth(NECK_Z0 - 0.02, HEAD_Z + 0.02, v.z);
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
