import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// Loads the detailed hunting rifle (public/models/rifle.glb) used as the gun
// in your hands. "Hunting Rifle" by Charlie Tinley, CC-BY-4.0:
// https://sketchfab.com/3d-models/hunting-rifle-5df7cc598b134b1cb19d41669df05c4b
//
// The model is 2 units long, lies along Z with the muzzle at -Z, and has a
// scope on top. The scope is made of separate pieces that all sit above the
// receiver, so we can build a second version of the mesh without it for
// players who haven't bought a scope yet.

const SCOPE_MIN_Y = 0.098; // every scope piece is entirely above this height
const GRIP_Z = 0.35; // roughly where your hand holds it
const BORE_Y = 0.072; // height of the barrel

export const RIFLE_SCALE = 0.55; // model units -> metres (about 1.1 m long)

export function loadRifleModel(url, renderer) {
  return new Promise((resolve, reject) => {
    new GLTFLoader().load(
      url,
      (gltf) => {
        let src = null;
        gltf.scene.updateMatrixWorld(true);
        gltf.scene.traverse((o) => {
          if (o.isMesh && !src) src = o;
        });
        if (!src) reject(new Error('rifle.glb has no mesh'));
        else resolve(prepare(src, renderer));
      },
      undefined,
      reject
    );
  });
}

function prepare(src, renderer) {
  const full = src.geometry.clone();
  full.applyMatrix4(src.matrixWorld);
  // move it so the grip is at the origin and the barrel at the old gun's height
  full.translate(0, -BORE_Y, -GRIP_Z);
  full.scale(RIFLE_SCALE, RIFLE_SCALE, RIFLE_SCALE);
  full.translate(0, 0.035, 0);

  // Group triangles into connected pieces (joining vertices that share a
  // position), then drop the pieces that sit entirely above the receiver.
  const pos = full.attributes.position;
  const index = full.index.array;
  const n = pos.count;
  const parent = Int32Array.from({ length: n }, (_, i) => i);
  const find = (a) => {
    while (parent[a] !== a) a = parent[a] = parent[parent[a]];
    return a;
  };
  const seen = new Map();
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(pos.getX(i) * 1e5)},${Math.round(pos.getY(i) * 1e5)},${Math.round(pos.getZ(i) * 1e5)}`;
    if (seen.has(k)) parent[find(i)] = find(seen.get(k));
    else seen.set(k, i);
  }
  for (let t = 0; t < index.length; t += 3) {
    parent[find(index[t])] = find(index[t + 1]);
    parent[find(index[t + 1])] = find(index[t + 2]);
  }
  const lowest = new Map();
  const minY = (SCOPE_MIN_Y - BORE_Y) * RIFLE_SCALE + 0.035;
  for (let i = 0; i < n; i++) {
    const r = find(i);
    lowest.set(r, Math.min(lowest.get(r) ?? Infinity, pos.getY(i)));
  }
  const kept = [];
  for (let t = 0; t < index.length; t += 3) {
    if (lowest.get(find(index[t])) > minY) continue;
    kept.push(index[t], index[t + 1], index[t + 2]);
  }
  const noScope = full.clone();
  noScope.setIndex(kept);

  full.computeBoundingSphere();
  noScope.computeBoundingSphere();
  const box = new THREE.Box3().setFromBufferAttribute(pos);

  // a soft studio reflection so the steel looks like steel
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  const material = src.material.clone();
  material.envMap = envMap;
  material.envMapIntensity = 0.7;

  return { full, noScope, material, muzzleZ: box.min.z, length: box.max.z - box.min.z };
}

// Build the gun you see in your hands from the loaded model. Each gun gets
// its own tint and length so they don't all look identical.
export function buildRifleViewmodel(rifle, gun, scope) {
  const g = new THREE.Group();
  const mat = rifle.material.clone();
  mat.color.setHex(gun.tint ?? 0xffffff);
  const mesh = new THREE.Mesh(scope ? rifle.full : rifle.noScope, mat);
  const len = gun.length ?? 1;
  mesh.scale.set(1, 1, len);
  g.add(mesh);

  const flash = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 6, 4),
    new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9, fog: false })
  );
  flash.position.set(0, 0.035, rifle.muzzleZ * len - 0.03);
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
