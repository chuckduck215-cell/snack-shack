import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Loads the detailed deer model (public/models/deer.glb) and gets it ready to animate.
//
// The model is a single solid mesh with no skeleton, so we can't play
// animations on it directly. Instead we look at where each vertex is and tag it:
//   - which leg it belongs to (and how much it should follow the hip),
//   - whether it's part of the neck/head (so it can bend down to graze),
//   - whether it's part of the antlers (hidden on female deer).
// The vertex shader then swings legs and bends the neck using those tags.
//
// All numbers below are in the model's own units: it is 1.0 tall
// (hoof to antler tip) and faces -Z.

export const MODEL_SCALE = 1.6; // metres per model unit (buck ~1 m at the shoulder)
const HIP_Y = 0.47;
const ANTLER_Y = 0.835;
const NECK_Y0 = 0.55;
const NECK_Y1 = 0.68;
const NECK_Z0 = -0.05;
const NECK_Z1 = -0.12;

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

function prepare(src) {
  const geo = src.geometry.clone();
  geo.applyMatrix4(src.matrixWorld);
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

  const headBox = bbox(pos, (v) => v.y > 0.7 && v.y < ANTLER_Y && v.z < NECK_Z1 + 0.05);
  const neckBox = bbox(pos, (v) => v.y > NECK_Y0 && v.y < 0.7 && v.z < NECK_Z0);
  const headC = headBox.getCenter(new THREE.Vector3());
  const neckPiv = new THREE.Vector3(cx, NECK_Y0 + 0.01, (neckBox.min.z + neckBox.max.z) / 2 + 0.03);

  const n = pos.count;
  const aLeg = new Float32Array(n);
  const aLegW = new Float32Array(n);
  const aNeckW = new Float32Array(n);
  const aAntler = new Float32Array(n);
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
    aAntler[i] = v.y > ANTLER_Y ? 1 : 0;
  }
  geo.setAttribute('aLeg', new THREE.BufferAttribute(aLeg, 1));
  geo.setAttribute('aLegW', new THREE.BufferAttribute(aLegW, 1));
  geo.setAttribute('aNeckW', new THREE.BufferAttribute(aNeckW, 1));
  geo.setAttribute('aAntler', new THREE.BufferAttribute(aAntler, 1));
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
    headC,
    headBox,
    neckBox,
    // shared by every deer's shader
    shared: {
      uLegPiv: { value: legPiv },
      uNeckPiv: { value: neckPiv },
      uHeadC: { value: headC },
    },
  };
}

const SHADER_PARS = `
attribute float aLeg;
attribute float aLegW;
attribute float aNeckW;
attribute float aAntler;
uniform vec4 uLegs;
uniform float uNeck;
uniform float uDoe;
uniform vec3 uLegPiv[4];
uniform vec3 uNeckPiv;
uniform vec3 uHeadC;
vec3 rotX(vec3 p, float a) {
  float c = cos(a), s = sin(a);
  return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c);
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
      if (uDoe > 0.5 && aAntler > 0.5) transformed = uHeadC;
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
      if (aLeg > -0.5) objectNormal = rotX(objectNormal, legAngle());
      objectNormal = rotX(objectNormal, -uNeck * aNeckW);`
    );
  }
}

// One material per deer, so each can have its own leg/neck pose. They all
// share the same compiled shader program.
export function makeDeerMaterials(model) {
  const uniforms = {
    ...model.shared,
    uLegs: { value: new THREE.Vector4() },
    uNeck: { value: 0 },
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
