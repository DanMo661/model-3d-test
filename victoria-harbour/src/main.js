// 入口：渲染器、后处理、相机机位、数据加载、世界组装、拾取、HUD、诊断。
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildEnv, U, PRESETS } from './core/env.js';
import { buildWater } from './core/water.js';
import { buildTerrain, buildCoast } from './core/terrain.js';
import { buildBuildings, buildRoads, buildPiers, buildingAtTriangle, buildAviationLights, buildFootbridges } from './core/city.js';
import { loadAll, makeLightmap } from './core/loader.js';
import { makeCtx } from './core/landmark-api.js';
import { buildLandmarks } from './landmarks/index.js';
import { buildTrees } from './core/trees.js';
import { buildShow } from './core/show.js';
import { std, concrete, metal } from './core/mats.js';
import { initHud, toast } from './hud.js';
import { toXZ } from './core/geo.js';

const params = new URLSearchParams(location.search);
if (params.get('hud') === '0') { const st = document.createElement('style'); st.textContent = '#title,#times,#cams,#hint,#corner,#info,#toast{display:none!important}'; document.head.appendChild(st); }
const num = (k, d) => { const v = parseFloat(params.get(k)); return Number.isFinite(v) ? v : d; };
const $ = (id) => document.getElementById(id);

/* ---------- renderer ---------- */
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.info.autoReset = false;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, 1, 0.5, 60000);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08; controls.minDistance = 2; controls.maxDistance = 12000; controls.maxPolarAngle = Math.PI * 0.52; controls.screenSpacePanning = false;

const env = buildEnv(scene, renderer);
const water = buildWater(scene, renderer);

/* ---------- camera presets ---------- */
const ll = (lat, lon) => toXZ(lon, lat);
const pk = ll(22.2767, 114.1453);
const P = {
  tst:     { pos: [740, 6.5, -340], tgt: [227, -5, 1070], fov: 58, label: '尖沙咀海滨' },
  peak:    { pos: [-2080, 460, 1385], tgt: [-300, 40, -900], fov: 60, label: '太平山顶' },
  central: { pos: [-500, 6.5, 130], tgt: [841, -4, -532], fov: 58, label: '中环码头' },
  aerial:  { pos: [2300, 650, 2200], tgt: [-100, 60, -400], fov: 50, auto: true, label: '维港上空' },
  west:    { pos: [...(() => { const a = ll(22.2975, 114.1520); return [a[0], 9, a[1]]; })(), ], tgt: [-330, -30, -1400], fov: 56, label: '西九海滨' },
};
let heightAt = () => 4;
for (const k of Object.keys(P)) if (params.has(k + 'x')) { P[k].pos = [num(k + 'x', 0), num(k + 'y', 0), num(k + 'z', 0)]; P[k].tgt = [num(k + 'tx', 0), num(k + 'ty', 0), num(k + 'tz', 0)]; P[k].fov = num(k + 'fov', 55); }
// 任意机位覆盖：?cx=..&cy=..&cz=..&tx=..&ty=..&tz=..&fov=..  → 机位名 cam=free
if (params.has('cx')) P.free = { pos: [num('cx', 0), num('cy', 20), num('cz', 0)], tgt: [num('tx', 0), num('ty', 20), num('tz', -100)], fov: num('fov', 55), label: '自定义' };
else if (params.get('cam') === 'free') P.free = { pos: [740, 6.5, -340], tgt: [227, -5, 1070], fov: 58, label: '自定义' };
let flight = null, activePreset = null, freeFly = false;
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
function applyPreset(name, instant = false) {
  const p = P[name]; if (!p) return; activePreset = name; controls.autoRotate = !!p.auto;
  const to = { pos: new THREE.Vector3(...p.pos), tgt: new THREE.Vector3(...p.tgt), fov: p.fov };
  if (name === 'peak') { to.pos.y = heightAt(to.pos.x, to.pos.z + 25) + 20; }
  if (instant) { camera.position.copy(to.pos); controls.target.copy(to.tgt); camera.fov = to.fov; camera.updateProjectionMatrix(); controls.update(); return; }
  flight = { t: 0, dur: 2.4, fromPos: camera.position.clone(), fromTgt: controls.target.clone(), fromFov: camera.fov, ...to };
  if (flight.fromPos.distanceTo(to.pos) < 1) flight.dur = 0.01;
}
controls.addEventListener('start', () => { flight = null; activePreset = null; controls.autoRotate = false; });

/* ---------- post ---------- */
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.45, 0.55, 0.9);
composer.addPass(bloom); composer.addPass(new OutputPass());
function onResize() {
  const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), pr = Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(pr); renderer.setSize(w, h); composer.setPixelRatio(pr); composer.setSize(w, h);
  const pw = Math.floor(w * pr), ph = Math.floor(h * pr); composer.renderTarget1.setSize(pw, ph); composer.renderTarget2.setSize(pw, ph);
  for (const pass of composer.passes) pass.setSize(pw, ph);
  camera.aspect = w / h; camera.updateProjectionMatrix(); water.setSize(pw, ph);
}
window.addEventListener('resize', onResize); onResize();

/* ---------- world ---------- */
const world = { ready: false, buildings: null, triCount: 0, meta: [], ctx: null, pickables: [], stats: {} };
const hud = initHud({ P, onPreset: (n) => { applyPreset(n); toast('机位：' + (P[n]?.label || n)); }, onTime: (n) => { env.setPreset(n); toast('时间：' + PRESETS[n].label); }, onShow: (on) => { U.uShow.value = on ? 1 : 0; toast(on ? '幻彩咏香江 开始（每晚 20:00）' : '幻彩咏香江 结束'); }, getFree: () => freeFly, setFree: (v) => { freeFly = v; toast(v ? '自由飞行：WASD 移动 · 鼠标拖拽转向 · Shift 加速 · Esc 退出' : '退出自由飞行'); } });
const camName = () => (params.has('cx') && P.free) ? 'free' : (P[params.get('cam')] ? params.get('cam') : 'tst');
applyPreset(camName(), true);
if (params.get('time') && PRESETS[params.get('time')]) env.setPreset(params.get('time'), true);
if (params.get('show')) setTimeout(() => { U.uShow.value = 1; hud.setShow && hud.setShow(true); }, 800);

async function init() {
  const t0 = performance.now();
  const data = await loadAll((p, d, t) => hud.progress(p, `加载数据 ${d}/${t}`));
  makeLightmap(data.lightmap, data['lightmap-meta']);
  const tm = data['terrain-meta']; const n = tm.nx * tm.ny; const h16 = new Int16Array(data.terrain.buffer, data.terrain.byteOffset, n);
  heightAt = (x, z) => { const c = Math.min(tm.nx - 1.001, Math.max(0, (x - tm.x0) / tm.dx)), r = Math.min(tm.ny - 1.001, Math.max(0, (z - tm.z0) / tm.dz)); const c0 = Math.floor(c), r0 = Math.floor(r), fc = c - c0, fr = r - r0; const i = r0 * tm.nx + c0; return (h16[i] * (1 - fc) * (1 - fr) + h16[i + 1] * fc * (1 - fr) + h16[i + tm.nx] * (1 - fc) * fr + h16[i + tm.nx + 1] * fc * fr) * 0.1; };
  hud.progress(0.85, '构建地形与海岸');
  const terrain = buildTerrain(tm, data.terrain); scene.add(terrain);
  const use = new Uint8Array(data.terrain.buffer, data.terrain.byteOffset + n * 2, n);
  const trees = buildTrees(tm, h16, use); if (trees) { scene.add(trees); world.stats.trees = trees.count; }
  const coast = buildCoast(data.coast); scene.add(coast.top, coast.wall, coast.skirt);
  hud.progress(0.9, '构建城市体量');
  const b = buildBuildings(data.buildings, data['buildings-meta']); scene.add(b.mesh); world.buildings = b.mesh; world.triCount = b.triCount; world.meta = data['buildings-meta'];
  const roads = buildRoads(data.city, heightAt); scene.add(roads);
  const piers = buildPiers(data.city, heightAt, concrete(0x6a6862, { spill: true })); scene.add(piers);
  const avi = buildAviationLights(b.pos, b.idx, world.meta); scene.add(avi);
  let fb = null;
  if (data.footbridges) { fb = buildFootbridges(data.footbridges, heightAt, concrete(0x8d8a84, { spill: true }), metal(0xb0b4b8, { roughness: 0.5 }), concrete(0x7a7873)); scene.add(fb); }
  // 调试：hide=buildings,terrain,roads,piers,coast,water,sky,avi
  { const hide = (params.get('hide') || '').split(',').filter(Boolean);
    if (hide.includes('buildings')) b.mesh.visible = false; if (hide.includes('roads')) roads.visible = false; if (hide.includes('piers')) piers.visible = false; if (hide.includes('avi')) avi.visible = false;
    if (hide.includes('terrain')) terrain.visible = false; if (hide.includes('coast')) { coast.top.visible = coast.wall.visible = coast.skirt.visible = false; }
    if (hide.includes('water')) water.enabled = false; if (hide.includes('sky')) env.sky.visible = false; if (hide.includes('fb') && fb) fb.visible = false; if (hide.includes('trees') && trees) trees.visible = false; }
  hud.progress(0.95, '精细地标');
  const ctx = makeCtx({ scene, data, heightAt }); world.ctx = ctx;
  world.stats.landmarks = await buildLandmarks(ctx);
  { const hl = (params.get('hideLm') || '').split(',').filter(Boolean); for (const e of ctx.reg) if (hl.includes(e.key) || hl.includes(e.id)) e.group.visible = false; }
  const bctx = makeCtx({ scene, data, heightAt, name: 'boats' }); world.bctx = bctx;
  // 船只模块用动态 import + try/catch：模块还在编写中时不会拖垮整个页面
  try { const m = await import('./boats/index.js'); world.boats = m.buildBoats(bctx); }
  catch (e) { console.error('boats module failed:', e?.message || e); world.boats = { update() {} }; }
  world.show = buildShow(ctx.reg); scene.add(world.show.group);
  world.pickables = [b.mesh, ctx.root, bctx.root];
  world.ready = true; world.stats.loadMs = Math.round(performance.now() - t0);
  hud.progress(1, '就绪'); hud.loaded(world);
  applyPreset(camName(), true);
  // 调试：?pick=x,y 在加载后模拟一次点击（验证信息卡）
  if (params.get('pick')) { const [px, py] = params.get('pick').split(',').map(Number); setTimeout(() => pickAt(px, py), 600); }
  if (params.get('time') && PRESETS[params.get('time')]) hud.setTime(params.get('time'));
}
init().catch((e) => { console.error(e); hud.progress(-1, '加载失败：' + e.message); });

/* ---------- picking ---------- */
const raycaster = new THREE.Raycaster(); const mouse = new THREE.Vector2(); let downAt = null;
canvas.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', (e) => { if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return; pickAt(e.clientX, e.clientY); });
function pickAt(cx, cy) {
  if (!world.ready) return;
  mouse.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1); raycaster.setFromCamera(mouse, camera);
  const hits = raycaster.intersectObjects(world.pickables, true);
  for (const h of hits) { let o = h.object; while (o && !o.userData.pick) o = o.parent; const pk = o && o.userData.pick;
    if (h.object === world.buildings) { const i = buildingAtTriangle(world.meta, h.faceIndex); const m = world.meta[i]; hud.info({ name: m.n || '（未命名建筑）', nameEn: m.e || '', lines: [['高度', m.h + ' m'], ['层数', m.l || '-'], ['类型', KIND_CN[m.k] || m.k]] }); return; }
    if (pk) { hud.info(pk); return; }
  }
  hud.info(null);
}
const KIND_CN = { office: '写字楼', commercial: '商业', residential: '住宅', hotel: '酒店', house: '住宅', industrial: '工业', civic: '公共/机构', aux: '附属', yes: '建筑' };

/* ---------- keys ---------- */
const keys = {};
addEventListener('keydown', (e) => { keys[e.key.toLowerCase()] = true; if (e.key === 'Escape') { hud.setFree(false); } });
addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
const fp = { yaw: 0, pitch: 0 }; let dragging = false;
canvas.addEventListener('pointerdown', (e) => { if (freeFly) { dragging = true; fp.lx = e.clientX; fp.ly = e.clientY; } });
canvas.addEventListener('pointermove', (e) => { if (freeFly && dragging) { fp.yaw -= (e.clientX - fp.lx) * 0.0035; fp.pitch = Math.max(-1.5, Math.min(1.5, fp.pitch - (e.clientY - fp.ly) * 0.0035)); fp.lx = e.clientX; fp.ly = e.clientY; } });
canvas.addEventListener('pointerup', () => { dragging = false; });
function updateFree(dt) {
  if (!freeFly) { controls.enabled = true; return; }
  if (controls.enabled) { controls.enabled = false; const d = new THREE.Vector3(); camera.getWorldDirection(d); fp.yaw = Math.atan2(-d.x, -d.z); fp.pitch = Math.asin(d.y); }
  const speed = (keys['shift'] ? 900 : 220) * dt * Math.max(0.3, camera.position.y / 120 + 0.4);
  const fwd = new THREE.Vector3(-Math.sin(fp.yaw) * Math.cos(fp.pitch), Math.sin(fp.pitch), -Math.cos(fp.yaw) * Math.cos(fp.pitch));
  const right = new THREE.Vector3(-fwd.z, 0, fwd.x).normalize();
  const mv = new THREE.Vector3();
  if (keys['w'] || keys['arrowup']) mv.add(fwd); if (keys['s'] || keys['arrowdown']) mv.sub(fwd); if (keys['d'] || keys['arrowright']) mv.add(right); if (keys['a'] || keys['arrowleft']) mv.sub(right);
  if (keys['e']) mv.y += 1; if (keys['q']) mv.y -= 1;
  camera.position.addScaledVector(mv.normalize(), speed * (mv.length() ? 1 : 0)); if (camera.position.y < 1.6) camera.position.y = 1.6;
  camera.lookAt(camera.position.clone().add(fwd));
}

/* ---------- loop ---------- */
const clock = new THREE.Clock(); let frames = 0, fpsT = 0, fps = 0, showT = 0;
const rtDbg = params.get('rtdebug') ? (() => { const s = new THREE.Scene(); const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: water.rt.texture }))); return { scene: s, cam }; })() : null;
const _v = new THREE.Vector3();
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, clock.getDelta()); U.uTime.value += dt;
  if (U.uShow.value > 0) { showT += dt; U.uShowT.value = showT; }
  env.update(dt);
  if (flight) { flight.t += dt; const k = ease(Math.min(1, flight.t / flight.dur)); camera.position.lerpVectors(flight.fromPos, flight.pos, k); controls.target.lerpVectors(flight.fromTgt, flight.tgt, k); camera.fov = flight.fromFov + (flight.fov - flight.fromFov) * k; camera.updateProjectionMatrix(); if (k >= 1) flight = null; }
  updateFree(dt); controls.update();
  if (world.boats) world.boats.update(dt, U.uTime.value);
  if (world.ctx) for (const f of world.ctx.onUpdate) f(dt, U.uTime.value);
  if (world.show) world.show.update(dt, U.uTime.value);
  // 阴影中心跟随目标点；夜景关闭阴影
  const p = env.preset; env.setShadowCenter(controls.target, 500); env.sun.castShadow = p.night < 0.5;
  bloom.strength = p.bloom; bloom.threshold = p.bloomThr; bloom.radius = p.bloomRadius ?? 0.3; renderer.toneMappingExposure = U.uExposure.value;
  if (world.ready) { water.update(camera); }
  renderer.info.reset(); composer.render();
  if (rtDbg) { renderer.setRenderTarget(null); renderer.render(rtDbg.scene, rtDbg.cam); }
  frames++; fpsT += dt; if (fpsT > 0.5) { fps = Math.round(frames / fpsT); frames = 0; fpsT = 0; hud.fps(fps); }
}
loop();

window.__diag = () => { const d = { fps, ready: world.ready, rt: [composer.renderTarget1.width, composer.renderTarget1.height], canvas: [renderer.domElement.width, renderer.domElement.height], calls: renderer.info.render.calls, tris: renderer.info.render.triangles, buildings: world.triCount, landmarks: world.stats.landmarks, cam: camera.position.toArray().map((v) => Math.round(v)), preset: activePreset, time: env.name, night: +U.uNight.value.toFixed(2), loadMs: world.stats.loadMs, gl: renderer.getContext().getError(), show: U.uShow.value, free: freeFly };
  if (params.has('rtdebug')) d.refl = water.debug();
  if (world.ctx) { const bad = []; for (const e of world.ctx.reg) if (e.group && countNaN(e.group)) bad.push(e.key + ':' + (e.id || '')); d.lm = world.ctx.reg.length; if (bad.length) d.lmNaN = bad; } return d; };
// 统计 Group 内含 NaN 顶点的网格数
function countNaN(group) { let n = 0; group.traverse((o) => { const a = o.geometry?.attributes?.position; if (!a) return; for (let i = 0; i < a.array.length; i++) if (!Number.isFinite(a.array[i])) { n++; break; } }); return n; }
