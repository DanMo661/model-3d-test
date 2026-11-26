// kowloon-tst 独立测试页：只加载地形 / 海岸 / 道路 / 码头 / 地标数据 + 尖沙咀地标模块（不依赖通用楼群），用于快速验收。
// URL 参数与主页面一致：time, cx..fov, cam, hide；另有 only=key1,key2 只显示指定地标；water=1 显示简易水面。
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildEnv, U, PRESETS } from '../../src/core/env.js';
import { buildTerrain, buildCoast } from '../../src/core/terrain.js';
import { buildRoads, buildPiers, buildBuildings } from '../../src/core/city.js';
import { makeLightmap } from '../../src/core/loader.js';
import { makeCtx } from '../../src/core/landmark-api.js';
import { build } from '../../src/landmarks/kowloon-tst.js';
import { concrete } from '../../src/core/mats.js';

const params = new URLSearchParams(location.search);
const num = (k, d) => { const v = parseFloat(params.get(k)); return Number.isFinite(v) ? v : d; };
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, 1, 0.5, 60000);
const controls = new OrbitControls(camera, canvas); controls.enableDamping = true; controls.dampingFactor = 0.08;
const env = buildEnv(scene, renderer);
const onResize = () => { const w = innerWidth, h = innerHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); };
addEventListener('resize', onResize); onResize();
// 相机
const P = { tst: { pos: [740, 6.5, -340], tgt: [227, -5, 1070], fov: 58 }, central: { pos: [-500, 6.5, 130], tgt: [841, -4, -532], fov: 58 }, aerial: { pos: [2300, 650, 2200], tgt: [-100, 60, -400], fov: 50 }, peak: { pos: [0, 400, 2100], tgt: [-300, 0, -900], fov: 60 }, west: { pos: [-600, 9, -900], tgt: [-330, -30, -1400], fov: 56 } };
if (params.has('cx')) P.free = { pos: [num('cx', 0), num('cy', 20), num('cz', 0)], tgt: [num('tx', 0), num('ty', 20), num('tz', -100)], fov: num('fov', 55) };
const preset = P[params.get('cam')] ? params.get('cam') : (P.free ? 'free' : 'tst');
camera.position.set(...P[preset].pos); controls.target.set(...P[preset].tgt); camera.fov = P[preset].fov; camera.updateProjectionMatrix(); controls.update();
const time = params.get('time') && PRESETS[params.get('time')] ? params.get('time') : 'dusk'; env.setPreset(time, true);
if (params.get('exposure')) U.uExposure.value = num('exposure', 1);
// 简易水面
if (params.get('water') !== '0') { const wm = new THREE.MeshStandardMaterial({ color: 0x0c1a24, roughness: 0.12, metalness: 0.6 }); const w = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000), wm); w.rotation.x = -Math.PI / 2; w.position.y = -0.6; w.receiveShadow = true; scene.add(w); }

const bin = async (f) => new Uint8Array(await (await fetch('../../data/' + f)).arrayBuffer());
const json = async (f) => (await fetch('../../data/' + f)).json();
const hide = (params.get('hide') || '').split(',').filter(Boolean);
let heightAt = () => 4; const diag = { tris: 0, trisByGroup: {} };
(async () => {
  const t0 = performance.now();
  const [terrain, tm, coast, lm, lmm, city, landmarks] = await Promise.all([bin('terrain.bin'), json('terrain-meta.json'), bin('coast.bin'), bin('lightmap.bin'), json('lightmap-meta.json'), json('city.json'), json('landmarks.json')]);
  makeLightmap(lm, lmm);
  const h16 = new Int16Array(terrain.buffer, 0, tm.nx * tm.ny);
  heightAt = (x, z) => { const c = Math.min(tm.nx - 1.001, Math.max(0, (x - tm.x0) / tm.dx)), r = Math.min(tm.ny - 1.001, Math.max(0, (z - tm.z0) / tm.dz)); const c0 = Math.floor(c), r0 = Math.floor(r), fc = c - c0, fr = r - r0; const i = r0 * tm.nx + c0; return (h16[i] * (1 - fc) * (1 - fr) + h16[i + 1] * fc * (1 - fr) + h16[i + tm.nx] * (1 - fc) * fr + h16[i + tm.nx + 1] * fc * fr) * 0.1; };
  if (!hide.includes('terrain')) { const t = buildTerrain(tm, terrain); scene.add(t); }
  if (!hide.includes('coast')) { const c = buildCoast(coast); scene.add(c.top, c.wall, c.skirt); }
  if (!hide.includes('roads')) { const r = buildRoads(city, heightAt); scene.add(r); }
  if (!hide.includes('piers')) { const p = buildPiers(city, heightAt, concrete(0x6a6862, {})); scene.add(p); }
  let buildings = null;
  if (params.get('buildings') === '1') { try { const b = buildBuildings(await bin('buildings.bin'), await json('buildings-meta.json')); scene.add(b.mesh); buildings = b; diag.buildingTris = b.triCount; } catch (e) { console.warn('buildings skipped', e.message); } }
  const ctx = makeCtx({ scene, data: { landmarks }, heightAt });
  const t1 = performance.now();
  const n = build(ctx);
  diag.buildMs = Math.round(performance.now() - t1); diag.landmarks = n;
  // 统计三角面
  ctx.root.traverse((o) => { if (o.isMesh) { const t = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); diag.tris += t; let p = o; while (p.parent && p.parent !== ctx.root) p = p.parent; diag.trisByGroup[p.name || '?'] = (diag.trisByGroup[p.name || '?'] || 0) + Math.round(t); } });
  diag.tris = Math.round(diag.tris);
  const only = (params.get('only') || '').split(',').filter(Boolean);
  if (only.length) for (const c of ctx.root.children) c.visible = only.includes(c.name);
  diag.loadMs = Math.round(performance.now() - t0); diag.ready = true;
})().catch((e) => { console.error(e); diag.error = String(e); });

const clock = new THREE.Clock();
function loop() { requestAnimationFrame(loop); const dt = Math.min(0.1, clock.getDelta()); U.uTime.value += dt; env.update(dt); controls.update(); env.setShadowCenter(controls.target, 500); env.sun.castShadow = env.preset.night < 0.5; renderer.toneMappingExposure = U.uExposure.value; renderer.render(scene, camera); }
loop();
window.__diag = () => ({ ready: !!diag.ready, error: diag.error, landmarks: diag.landmarks, tris: diag.tris, buildingTris: diag.buildingTris, buildMs: diag.buildMs, loadMs: diag.loadMs, calls: renderer.info.render.calls, time: env.name, night: +U.uNight.value.toFixed(2), gl: renderer.getContext().getError(), byGroup: params.get('bygroup') ? diag.trisByGroup : undefined });
