// kowloon-west 模块独立调试页脚本（开发用，不属于成品）：复用核心层的渲染器/环境/数据，只装配 kowloon-west 模块。
// URL 参数与正式页面一致：time=dusk|night|day, cx..fov 机位, cam=tst|peak|central|aerial|west, hide=buildings,terrain,roads,piers,coast,water,sky, lm=0 关闭地标
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildEnv, U, PRESETS } from '../../core/env.js';
import { buildWater } from '../../core/water.js';
import { buildTerrain, buildCoast } from '../../core/terrain.js';
import { buildBuildings, buildRoads, buildPiers } from '../../core/city.js';
import { makeLightmap } from '../../core/loader.js';
import { makeCtx } from '../../core/landmark-api.js';
import { concrete } from '../../core/mats.js';
import { toXZ } from '../../core/geo.js';
import { build } from '../kowloon-west.js';

const params = new URLSearchParams(location.search);
const num = (k, d) => { const v = parseFloat(params.get(k)); return Number.isFinite(v) ? v : d; };
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.info.autoReset = false;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, 1, 0.5, 60000);
const controls = new OrbitControls(camera, canvas); controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.52;
const env = buildEnv(scene, renderer); const water = buildWater(scene, renderer);
const ll = (lat, lon) => toXZ(lon, lat); const pk = ll(22.2767, 114.1453);
const P = {
  tst: { pos: [740, 6.5, -340], tgt: [227, -5, 1070], fov: 58 }, peak: { pos: [pk[0], 460, pk[1]], tgt: [-300, 40, -900], fov: 60 },
  central: { pos: [-500, 6.5, 130], tgt: [841, -4, -532], fov: 58 }, aerial: { pos: [2300, 650, 2200], tgt: [-100, 60, -400], fov: 50 },
  west: { pos: (() => { const a = ll(22.2975, 114.1520); return [a[0], 9, a[1]]; })(), tgt: [-330, -30, -1400], fov: 56 },
};
if (params.has('cx')) P.free = { pos: [num('cx', 0), num('cy', 20), num('cz', 0)], tgt: [num('tx', 0), num('ty', 20), num('tz', -100)], fov: num('fov', 55) };
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.45, 0.55, 0.9); composer.addPass(bloom); composer.addPass(new OutputPass());
function onResize() { const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), pr = Math.min(window.devicePixelRatio || 1, 1.5); renderer.setPixelRatio(pr); renderer.setSize(w, h); composer.setPixelRatio(pr); composer.setSize(w, h); const pw = Math.floor(w * pr), ph = Math.floor(h * pr); composer.renderTarget1.setSize(pw, ph); composer.renderTarget2.setSize(pw, ph); for (const pass of composer.passes) pass.setSize(pw, ph); camera.aspect = w / h; camera.updateProjectionMatrix(); water.setSize(pw, ph); }
window.addEventListener('resize', onResize); onResize();
const world = { ready: false, tris: 0, landmarks: 0, loadMs: 0 };
let heightAt = () => 4;
const camName = () => (params.has('cx') && P.free) ? 'free' : (P[params.get('cam')] ? params.get('cam') : 'tst');
function place() { const p = P[camName()]; camera.position.set(...p.pos); controls.target.set(...p.tgt); camera.fov = p.fov; camera.updateProjectionMatrix(); controls.update(); }
place();
if (params.get('time') && PRESETS[params.get('time')]) env.setPreset(params.get('time'), true);

// 核心层 loadAll 用相对路径 ./data/（要求页面在根目录）；本页在子目录，故自行按绝对路径加载同样的文件
async function loadAll() {
  const files = ['buildings.bin', 'terrain.bin', 'coast.bin', 'lightmap.bin']; const jsons = ['city.json', 'landmarks.json', 'buildings-meta.json', 'terrain-meta.json', 'lightmap-meta.json', 'footbridges.json'];
  const out = {};
  await Promise.all([...files.map(async (f) => { const r = await fetch('/data/' + f); if (!r.ok) throw new Error(f + ' ' + r.status); out[f.replace('.bin', '')] = new Uint8Array(await r.arrayBuffer()); }), ...jsons.map(async (f) => { out[f.replace('.json', '')] = await (await fetch('/data/' + f)).json(); })]);
  return out;
}
async function init() {
  const t0 = performance.now();
  const data = await loadAll();
  makeLightmap(data.lightmap, data['lightmap-meta']);
  const tm = data['terrain-meta']; const n = tm.nx * tm.ny; const h16 = new Int16Array(data.terrain.buffer, data.terrain.byteOffset, n);
  heightAt = (x, z) => { const c = Math.min(tm.nx - 1.001, Math.max(0, (x - tm.x0) / tm.dx)), r = Math.min(tm.ny - 1.001, Math.max(0, (z - tm.z0) / tm.dz)); const c0 = Math.floor(c), r0 = Math.floor(r), fc = c - c0, fr = r - r0; const i = r0 * tm.nx + c0; return (h16[i] * (1 - fc) * (1 - fr) + h16[i + 1] * fc * (1 - fr) + h16[i + tm.nx] * (1 - fc) * fr + h16[i + tm.nx + 1] * fc * fr) * 0.1; };
  const terrain = buildTerrain(tm, data.terrain); scene.add(terrain);
  const coast = buildCoast(data.coast); scene.add(coast.top, coast.wall, coast.skirt);
  const b = buildBuildings(data.buildings, data['buildings-meta']); scene.add(b.mesh); world.tris = b.triCount;
  const roads = buildRoads(data.city, heightAt); scene.add(roads);
  const piers = buildPiers(data.city, heightAt, concrete(0x6a6862, { spill: true })); scene.add(piers);
  const hide = (params.get('hide') || '').split(',').filter(Boolean);
  if (hide.includes('buildings')) b.mesh.visible = false; if (hide.includes('roads')) roads.visible = false; if (hide.includes('piers')) piers.visible = false;
  if (hide.includes('terrain')) terrain.visible = false; if (hide.includes('coast')) coast.top.visible = coast.wall.visible = coast.skirt.visible = false;
  if (hide.includes('water')) water.enabled = false; if (hide.includes('sky')) env.sky.visible = false;
  const ctx = makeCtx({ scene, data, heightAt });
  if (params.get('lm') !== '0') world.landmarks = build(ctx);
  for (const e of ctx.reg) if (e.key === params.get('only') || (params.get('hideLm') || '').split(',').includes(e.key)) e.group.visible = !params.has('only') ? false : true;
  world.kw = ctx.root.userData.kwStats || null; world.ready = true; world.loadMs = Math.round(performance.now() - t0);
  window.__kw = { scene, ctx, THREE, camera };
  place();
}
init().catch((e) => { console.error(e); });

const clock = new THREE.Clock(); let frames = 0, fpsT = 0, fps = 0;
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, clock.getDelta()); U.uTime.value += dt; env.update(dt); controls.update();
  const p = env.preset; env.setShadowCenter(controls.target, 500); env.sun.castShadow = p.night < 0.5;
  bloom.strength = p.bloom; bloom.threshold = p.bloomThr; bloom.radius = p.bloomRadius ?? 0.3; renderer.toneMappingExposure = U.uExposure.value;
  if (world.ready) water.update(camera);
  renderer.info.reset(); composer.render();
  frames++; fpsT += dt; if (fpsT > 0.5) { fps = Math.round(frames / fpsT); frames = 0; fpsT = 0; }
  const info = document.getElementById('info'); if (info) info.textContent = world.ready ? `kowloon-west dev | fps ${fps} | landmarks ${world.landmarks} | lm tris ${world.kw ? world.kw.tris : '-'} / meshes ${world.kw ? world.kw.meshes : '-'} | calls ${renderer.info.render.calls}` : 'loading…';
}
loop();
window.__diag = () => ({ fps, ready: world.ready, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, buildings: world.tris, landmarks: world.landmarks, lmTris: world.kw ? world.kw.tris : null, lmMeshes: world.kw ? world.kw.meshes : null, cam: camera.position.toArray().map((v) => Math.round(v)), time: env.name, night: +U.uNight.value.toFixed(2), loadMs: world.loadMs, gl: renderer.getContext().getError() });
