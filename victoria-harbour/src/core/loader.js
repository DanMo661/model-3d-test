// 数据加载：二进制 + JSON，带进度。
import * as THREE from 'three';
import { U } from './env.js';

// 内嵌数据（dist 单文件模式：window.__VH_DATA = { 文件名: gzipBase64 }）
async function fromEmbedded(name) {
  const b64 = globalThis.__VH_DATA?.[name]; if (!b64) return null;
  const binStr = atob(b64); const bytes = new Uint8Array(binStr.length); for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
  const ds = new DecompressionStream('gzip'); const stream = new Blob([bytes]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
async function bin(url) {
  const name = url.split('/').pop(); const emb = await fromEmbedded(name); if (emb) return emb;
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  return new Uint8Array(await r.arrayBuffer());
}
async function json(url) {
  const name = url.split('/').pop(); const emb = await fromEmbedded(name); if (emb) return JSON.parse(new TextDecoder().decode(emb));
  const r = await fetch(url); return r.json();
}
export async function loadAll(onProgress) {
  const files = ['buildings.bin', 'terrain.bin', 'coast.bin', 'lightmap.bin'];
  const jsons = ['city.json', 'landmarks.json', 'buildings-meta.json', 'terrain-meta.json', 'lightmap-meta.json'];
  const out = {}; let done = 0; const total = files.length + jsons.length + 1;
  const tick = () => { done++; onProgress && onProgress(done / total, done, total); };
  await Promise.all([
    ...files.map(async (f) => { out[f.replace('.bin', '')] = await bin('./data/' + f); tick(); }),
    ...jsons.map(async (f) => { out[f.replace('.json', '')] = await json('./data/' + f); tick(); }),
    (async () => { try { out.footbridges = await json('./data/footbridges.json'); } catch {} tick(); })(),
  ]);
  return out;
}
export function makeLightmap(buf, meta) {
  const tex = new THREE.DataTexture(buf, meta.w, meta.h, THREE.RedFormat, THREE.UnsignedByteType);
  tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  U.uLightTex.value = tex; U.uLightMeta.value.set(meta.x0, meta.z0, 1 / (meta.x1 - meta.x0), 1 / (meta.z1 - meta.z0));
  return tex;
}
