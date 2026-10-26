import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Model files live in public/models. Normally they're .glb files, but some
// hosts (like Claude Artifacts) don't serve .glb, so a build can set
// VITE_MODEL_FORMAT=json to use .json copies that hold the same bytes as
// base64 text: { "glb": "<base64>" }.
const FORMAT = import.meta.env.VITE_MODEL_FORMAT === 'json' ? 'json' : 'glb';

export function modelUrl(name) {
  return `${import.meta.env.BASE_URL}models/${name}.${FORMAT}`;
}

export async function loadGLTF(url) {
  const loader = new GLTFLoader();
  if (!url.endsWith('.json')) return loader.loadAsync(url);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load ${url} (${res.status})`);
  const bin = atob((await res.json()).glb);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return loader.parseAsync(bytes.buffer, '');
}
