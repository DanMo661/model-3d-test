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
import { snapshotRel, markDynamic, batchStatic } from './core/batch.js';
import { LM_TIMES } from './landmarks/index.js';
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
const camera = new THREE.PerspectiveCamera(55, 1, 0.5, 60000); camera.layers.enable(1);   // 1 层 = 不参与水面反射的细节
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08; controls.minDistance = 2; controls.maxDistance = 12000; controls.maxPolarAngle = Math.PI * 0.52; controls.screenSpacePanning = false;

const env = buildEnv(scene, renderer);
const water = buildWater(scene, renderer);

/* ---------- camera presets ---------- */
const ll = (lat, lon) => toXZ(lon, lat);
const pk = ll(22.2767, 114.1453);
const P = {
  tst:     { pos: [740, 6.5, -340], tgt: [227, -5, 1070], fov: 58, label: '尖沙咀海滨' },
  peak:    { pos: [-2079.3, 406, 1375], tgt: [-579, -123, -1223], fov: 60, label: '太平山顶' },   // 卢吉道观景平台护栏后 1.6 m，桥面眼高 406，朝北偏东俯瞰
  central: { pos: [-500, 6.5, 130], tgt: [841, -4, -532], fov: 58, label: '中环码头' },
  aerial:  { pos: [2300, 650, 2200], tgt: [-100, 60, -400], fov: 50, auto: true, label: '维港上空' },
  west:    { pos: [...(() => { const a = ll(22.2975, 114.1520); return [a[0], 9, a[1]]; })(), ], tgt: [-330, -30, -1400], fov: 56, label: '西九海滨' },
  ferry:   { follow: 'ferry', fov: 60, label: '天星小轮' },
};
// 机位跟随：'ferry' = 站在一艘天星小轮的上层甲板上看两岸
const followState = { entry: null, last: new THREE.Vector3(), head: new THREE.Vector3(0, 0, -1), has: false };
function pickFollowBoat() {
  const reg = world.bctx?.reg || [];
  return reg.find((e) => e.group && /Star Ferry/i.test((e.nameEn || '') + ' ' + (e.name || ''))) || reg.find((e) => e.group && /\bStar\b/.test(e.nameEn || '') && !/World|Aqua/i.test(e.nameEn || '')) || reg.find((e) => e.group && /天星/.test(e.name || '')) || null;
}
function followBoat(dt) {
  if (!followState.entry) { followState.entry = pickFollowBoat(); if (!followState.entry) return false; followState.has = false; }
  const g = followState.entry.group; g.updateMatrixWorld(true);
  const p = g.getWorldPosition(new THREE.Vector3());
  if (!followState.has) { followState.last.copy(p); followState.has = true; }
  const v = p.clone().sub(followState.last); followState.last.copy(p);
  const sp = v.length() / Math.max(dt, 1e-3);
  if (sp > 0.6) { v.y = 0; if (v.lengthSq() > 1e-6) followState.head.lerp(v.normalize(), 0.08).normalize(); }
  camera.position.set(p.x, 8.2, p.z);
  controls.target.copy(camera.position).addScaledVector(followState.head, 300); controls.target.y = camera.position.y + 28;
  return true;
}
let heightAt = () => 4;
for (const k of Object.keys(P)) if (params.has(k + 'x')) { P[k].pos = [num(k + 'x', 0), num(k + 'y', 0), num(k + 'z', 0)]; P[k].tgt = [num(k + 'tx', 0), num(k + 'ty', 0), num(k + 'tz', 0)]; P[k].fov = num(k + 'fov', 55); }
// 任意机位覆盖：?cx=..&cy=..&cz=..&tx=..&ty=..&tz=..&fov=..  → 机位名 cam=free
if (params.has('cx')) P.free = { pos: [num('cx', 0), num('cy', 20), num('cz', 0)], tgt: [num('tx', 0), num('ty', 20), num('tz', -100)], fov: num('fov', 55), label: '自定义' };
else if (params.get('cam') === 'free') P.free = { pos: [740, 6.5, -340], tgt: [227, -5, 1070], fov: 58, label: '自定义' };
let flight = null, activePreset = null, freeFly = false;
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
function applyPreset(name, instant = false) {
  const p = P[name]; if (!p) return; activePreset = name; controls.autoRotate = !!p.auto;
  if (p.follow) { followState.entry = null; if (!followBoat(1 / 60)) { toast('船只尚未加载，无法登上小轮'); activePreset = null; return; } camera.fov = p.fov; camera.updateProjectionMatrix(); controls.update(); return; }
  const to = { pos: new THREE.Vector3(...p.pos), tgt: new THREE.Vector3(...p.tgt), fov: p.fov };
  if (instant) { camera.position.copy(to.pos); controls.target.copy(to.tgt); camera.fov = to.fov; camera.updateProjectionMatrix(); controls.update(); return; }
  flight = { t: 0, dur: 2.4, fromPos: camera.position.clone(), fromTgt: controls.target.clone(), fromFov: camera.fov, ...to };
  if (flight.fromPos.distanceTo(to.pos) < 1) flight.dur = 0.01;
}
controls.addEventListener('start', () => { flight = null; activePreset = null; controls.autoRotate = false; });
// “飞到这里”：相机放在港心一侧、略低于楼顶的位置，并避开其它建筑（码头、邻楼、山体），否则会飞进楼里看到一片黑
const _rc = new THREE.Raycaster(); const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3();
function insideGenericBuilding(x, y, z) {   // 点是否落在某栋通用建筑的包围盒内（y 低于楼顶）
  const bb = world.bb; if (!bb) return false;
  for (let i = 0, n = bb.top.length; i < n; i++) { if (x < bb.x0[i] || x > bb.x1[i] || z < bb.z0[i] || z > bb.z1[i] || y > bb.top[i]) continue;
    // 包围盒命中后再按 footprint 精确判断（简单：取该楼任一顶点的 x 范围内即可，保守视为遮挡）
    return true; }
  return false;
}
function landmarkObstruction(from, to, excludeGroup) {   // 其它地标网格挡在 from→to 之间时返回距离，否则返回 -1
  const dir = _v2.copy(to).sub(from); const len = dir.length(); dir.normalize(); _rc.set(from, dir); _rc.far = len; _rc.near = 1.5;
  for (const root of [world.ctx.root, world.bctx.root]) { if (!root) continue;
    for (const h of _rc.intersectObject(root, true)) { let p = h.object, inT = false; for (; p; p = p.parent) if (p === excludeGroup) { inT = true; break; } if (!inT && h.object.layers.mask !== 2) return h.distance; } }
  return -1;
}
function flyToEntry(entry) {
  const f = entry.focus; if (!f || !Number.isFinite(f.x + f.y + f.z)) return; const r = entry.radius || 60;
  const elevated = f.y > 60;   // 山坡上的地标：相机抬到目标顶部以上、离得近一些，避免被坡上的楼和树挡住
  const desired = elevated ? Math.max(60, r * 3.2) : Math.max(70, r * 2.6 + f.y * 0.9);
  const baseAz = Math.atan2(f.x, -f.z) || 0.6;   // 从港心指向地标的方位
  const start = f.clone(); start.y = Math.max(f.y * 0.55, (entry.pick?.group ? new THREE.Box3().setFromObject(entry.pick.group).min.y : 0) + 6);
  let best = null;
  for (const off of [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1, Math.PI]) {
    const az = baseAz + off; const dir = new THREE.Vector3(Math.sin(az), 0, -Math.cos(az));
    const pos = f.clone().addScaledVector(dir, -desired); pos.y = elevated ? f.y + 8 : Math.max(6, f.y * 0.55 + 8); if (pos.y < 8 && Math.abs(pos.z) < 420) pos.y = 8;
    pos.y = Math.max(pos.y, heightAt(pos.x, pos.z) + (elevated ? 25 : 18));   // 山坡上的地标：相机不能埋进山体
    // 沿线采样通用建筑
    let d = pos.distanceTo(start), hit = -1; const steps = Math.ceil(d / 4);
    for (let k = 3; k <= steps; k++) { const t = (k * 4) / d; if (t >= 1) break; const sx = start.x + (pos.x - start.x) * t, sy = start.y + (pos.y - start.y) * t, sz = start.z + (pos.z - start.z) * t; if (insideGenericBuilding(sx, sy, sz)) { hit = k * 4; break; } }
    if (hit < 0) hit = landmarkObstruction(start, pos, entry.pick?.group);
    const score = (hit < 0 ? d : hit) / desired;
    if (!best || score > best.score) best = { pos, dir, score, clear: hit < 0 ? d : hit };
    if (score >= 0.98) break;
  }
  let pos = best.pos;
  if (best.score < 0.98) { pos = f.clone().addScaledVector(best.dir, -Math.max(12, best.clear - 5)); pos.y = Math.max(Math.max(6, f.y * 0.55 + 8), heightAt(pos.x, pos.z) + 6); }
  const tgt = f.clone(); tgt.y = Math.max(f.y * 0.6, 10);
  world._fly = { pos: pos.toArray(), tgt: tgt.toArray(), score: best.score, clear: best.clear, desired, f: f.toArray(), r };
  flight = { t: 0, dur: 2.4, fromPos: camera.position.clone(), fromTgt: controls.target.clone(), fromFov: camera.fov, pos, tgt, fov: 50 };
  activePreset = null; controls.autoRotate = false; if (freeFly) { freeFly = false; controls.enabled = true; hud.setFree(false); }
  toast('飞往：' + entry.name);
}

/* ---------- post ---------- */
// 着色器预编译。正式渲染走 EffectComposer（画到渲染目标：无色调映射、线性输出），而 renderer.compile() 在未绑定渲染目标时
// 按“画到屏幕”取参数，编出来的程序与正式渲染不匹配（等于白编，首帧仍要同步重编）。所以编译期间先绑定一个空的渲染目标。
const _preRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
async function precompile() { const cur = renderer.getRenderTarget(); renderer.setRenderTarget(_preRT); try { await renderer.compileAsync(scene, camera); } finally { renderer.setRenderTarget(cur); } }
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
const hud = initHud({ P, onPreset: (n) => { applyPreset(n); toast('机位：' + (P[n]?.label || n)); }, onTime: (n) => { env.setPreset(n); toast('时间：' + PRESETS[n].label); }, onShow: (on) => { U.uShow.value = on ? 1 : 0; toast(on ? '幻彩咏香江 开始（每晚 20:00）' : '幻彩咏香江 结束'); }, getFree: () => freeFly, setFree: (v) => { freeFly = v; toast(v ? '自由飞行：WASD 移动 · 鼠标拖拽转向 · Shift 加速 · Esc 退出' : '退出自由飞行'); }, onFly: flyToEntry });
const camName = () => (params.has('cx') && P.free) ? 'free' : (P[params.get('cam')] ? params.get('cam') : 'tst');
applyPreset(camName(), true);
if (params.get('time') && PRESETS[params.get('time')]) env.setPreset(params.get('time'), true);
if (params.get('show')) setTimeout(() => { U.uShow.value = 1; hud.setShow && hud.setShow(true); }, 800);

async function init() {
  const t0 = performance.now();
  const data = await loadAll((p, d, t) => hud.progress(p, `加载数据 ${d}/${t}`));
  const T = world.stats.t = {}; let last = performance.now(); const mark = (k) => { T[k] = Math.round(performance.now() - last); last = performance.now(); }; mark('data');
  makeLightmap(data.lightmap, data['lightmap-meta']);
  const tm = data['terrain-meta']; const n = tm.nx * tm.ny; const h16 = new Int16Array(data.terrain.buffer, data.terrain.byteOffset, n);
  heightAt = (x, z) => { const c = Math.min(tm.nx - 1.001, Math.max(0, (x - tm.x0) / tm.dx)), r = Math.min(tm.ny - 1.001, Math.max(0, (z - tm.z0) / tm.dz)); const c0 = Math.floor(c), r0 = Math.floor(r), fc = c - c0, fr = r - r0; const i = r0 * tm.nx + c0; return (h16[i] * (1 - fc) * (1 - fr) + h16[i + 1] * fc * (1 - fr) + h16[i + tm.nx] * (1 - fc) * fr + h16[i + tm.nx + 1] * fc * fr) * 0.1; };
  hud.progress(0.85, '构建地形与海岸');
  const terrain = buildTerrain(tm, data.terrain); scene.add(terrain);
  const use = new Uint8Array(data.terrain.buffer, data.terrain.byteOffset + n * 2, n);
  const trees = buildTrees(tm, h16, use); if (trees) { scene.add(trees); world.stats.trees = trees.count; }
  const coast = buildCoast(data.coast); scene.add(coast.top, coast.wall, coast.skirt); mark('terrain');
  hud.progress(0.9, '构建城市体量');
  const b = buildBuildings(data.buildings, data['buildings-meta']); scene.add(b.mesh); world.buildings = b.mesh; world.triCount = b.triCount; world.meta = data['buildings-meta'];
  // 每栋通用建筑的包围盒（供“飞到这里”做遮挡检测，避免对百万级三角面做射线检测）
  { const meta = world.meta, nb = meta.length, P = b.pos; const x0 = new Float32Array(nb).fill(1e9), x1 = new Float32Array(nb).fill(-1e9), z0 = new Float32Array(nb).fill(1e9), z1 = new Float32Array(nb).fill(-1e9), top = new Float32Array(nb).fill(-1e9);
    for (let i = 0; i < nb; i++) { const v0 = meta[i].v, v1 = i + 1 < nb ? meta[i + 1].v : P.length / 3; for (let k = v0; k < v1; k++) { const x = P[k * 3], y = P[k * 3 + 1], z = P[k * 3 + 2]; if (x < x0[i]) x0[i] = x; if (x > x1[i]) x1[i] = x; if (z < z0[i]) z0[i] = z; if (z > z1[i]) z1[i] = z; if (y > top[i]) top[i] = y; } }
    world.bb = { x0, x1, z0, z1, top }; } mark('buildings');
  const roads = buildRoads(data.city, heightAt); scene.add(roads);
  const piers = buildPiers(data.city, heightAt, concrete(0x6a6862, { spill: true })); scene.add(piers);
  const avi = buildAviationLights(b.pos, b.idx, world.meta); scene.add(avi);
  let fb = null;
  if (data.footbridges) { fb = buildFootbridges(data.footbridges, heightAt, concrete(0x8d8a84, { spill: true }), metal(0xb0b4b8, { roughness: 0.5 }), concrete(0x7a7873)); scene.add(fb); } mark('roads');
  // 调试：hide=buildings,terrain,roads,piers,coast,water,sky,avi
  { const hide = (params.get('hide') || '').split(',').filter(Boolean);
    if (hide.includes('buildings')) b.mesh.visible = false; if (hide.includes('roads')) roads.visible = false; if (hide.includes('piers')) piers.visible = false; if (hide.includes('avi')) avi.visible = false;
    if (hide.includes('terrain')) terrain.visible = false; if (hide.includes('coast')) { coast.top.visible = coast.wall.visible = coast.skirt.visible = false; }
    if (hide.includes('water')) water.enabled = false; if (hide.includes('sky')) env.sky.visible = false; if (hide.includes('fb') && fb) fb.visible = false; if (hide.includes('trees') && trees) trees.visible = false; }
  hud.progress(0.95, '精细地标');
  const ctx = makeCtx({ scene, data, heightAt }); world.ctx = ctx;
  world.stats.landmarks = await buildLandmarks(ctx); mark('landmarks');
  { const hl = (params.get('hideLm') || '').split(',').filter(Boolean); const hm = (params.get('hideMod') || '').split(',').filter(Boolean); for (const e of ctx.reg) if (hl.includes(e.key) || hl.includes(e.id) || hm.includes(e.module || '')) e.group.visible = false; }
  const bctx = makeCtx({ scene, data, heightAt, name: 'boats' }); world.bctx = bctx;
  // 船只模块用动态 import + try/catch：模块还在编写中时不会拖垮整个页面
  try { const m = await import('./boats/index.js'); world.boats = m.buildBoats(bctx); bctx.markAnimated(0); }
  catch (e) { console.error('boats module failed:', e?.message || e); world.boats = { update() {} }; } mark('boats');
  world.show = buildShow(ctx.reg); scene.add(world.show.group);
  world.stats.landmarks = ctx.reg.length; world.stats.boats = bctx.reg.length;   // 界面上显示的是实际登记、可点击的数量 mark('show');
  world.pickables = [b.mesh, ctx.root, bctx.root];
  // 静态合批：加载后 4 秒执行（先用这 4 秒检测哪些网格在动，动的不合并）
  applyPreset(camName(), true);
  world.stats.loadMs = Math.round(performance.now() - t0);
  world.stats.badMats = sanitizeMaterials(scene); world.stats.psc = renderer.extensions.has('KHR_parallel_shader_compile');
  syncRenderState();
  // 首帧之前异步并行编译全部着色器（否则第一帧会同步编译上百个程序，卡住数秒）；加载层保持显示。
  // 注意：着色器程序取决于灯光/阴影等场景参数，编译前必须与正式渲染时的状态一致（见 syncRenderState），否则首帧仍会全部重编。
  try { hud.progress(0.99, '编译着色器…'); await precompile(); } catch (e) { console.warn('compileAsync', e); }
  world.stats.progsCompiled = renderer.info.programs.length;
  world.stats.compileMs = Math.round(performance.now() - t0) - world.stats.loadMs;
  // 预热一帧：把所有几何体/贴图上传到 GPU（这一帧含首次上传很慢），避免加载层消失后画面定住
  world.ready = true; try { const tw = performance.now(); syncRenderState(); water.update(camera); renderer.info.reset(); composer.render(); world.stats.warmMs = Math.round(performance.now() - tw); } catch (e) { console.warn('warm-up frame', e); }
  world.stats.loadMs = Math.round(performance.now() - t0);
  hud.progress(1, '就绪'); hud.loaded(world);
  // 静态合批：加载后 4 秒执行（先用这 4 秒检测哪些网格在动，动的不合并）；合批产生的新材质再异步编译一次
  if (params.get('batch') !== '0') {
    const snap = snapshotRel(ctx.root); snapshotRel(bctx.root, snap);
    setTimeout(() => { try { const dyn = markDynamic(snap, ctx.root); const r1 = batchStatic(ctx.root), r2 = batchStatic(bctx.root); const c1 = reflectionCull(ctx.root), c2 = reflectionCull(bctx.root); world.stats.batch = { dyn, lm: r1, boats: r2, reflSkip: c1 + c2 }; precompile().catch(() => {}); } catch (e) { console.error('合批失败', e); } }, 4000);
  }
  // 调试：?pick=x,y 在加载后模拟一次点击（验证信息卡）
  if (params.get('pick')) { const [px, py] = params.get('pick').split(',').map(Number); setTimeout(() => pickAt(px, py), 600); }
  if (params.get('flyto')) { const e = ctx.reg.find((r) => r.key === params.get('flyto')); if (e) setTimeout(() => flyToEntry(e.pick), 1500); }   // 调试：验证“飞到这里”
  if (params.get('time') && PRESETS[params.get('time')]) hud.setTime(params.get('time'));
}
init().catch((e) => { console.error(e); hud.progress(-1, '加载失败：' + e.message); });

/* ---------- picking ---------- */
const raycaster = new THREE.Raycaster(); raycaster.layers.enable(1); const mouse = new THREE.Vector2(); let downAt = null;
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
  if (!world.ready) return;   // 加载期间不渲染重场景（加载层是不透明的），省出 CPU/GPU 给构建
  if (U.uShow.value > 0) { showT += dt; U.uShowT.value = showT; }
  env.update(dt);
  if (flight) { flight.t += dt; const k = ease(Math.min(1, flight.t / flight.dur)); camera.position.lerpVectors(flight.fromPos, flight.pos, k); controls.target.lerpVectors(flight.fromTgt, flight.tgt, k); camera.fov = flight.fromFov + (flight.fov - flight.fromFov) * k; camera.updateProjectionMatrix(); if (k >= 1) flight = null; }
  updateFree(dt); controls.update();
  if (activePreset === 'ferry' && !freeFly) followBoat(dt);
  if (world.boats) world.boats.update(dt, U.uTime.value);
  if (world.ctx) for (const f of world.ctx.onUpdate) f(dt, U.uTime.value);
  if (world.show) world.show.update(dt, U.uTime.value);
  // 阴影：太阳始终保持 castShadow —— 开关它会改变着色器的灯光参数，导致昼夜切换时全部程序重新编译（卡顿数秒）。
  // 夜景改为把阴影相机移到远处，阴影通道不再绘制任何物体。
  syncRenderState();
  if (world.ready) { water.update(camera); }
  renderer.info.reset(); composer.render();
  if (rtDbg) { renderer.setRenderTarget(null); renderer.render(rtDbg.scene, rtDbg.cam); }
  frames++; fpsT += dt; if (fpsT > 0.5) { fps = Math.round(frames / fpsT); frames = 0; fpsT = 0; hud.fps(fps); }
}
loop();
const FAR_AWAY = new THREE.Vector3(5e6, 5e6, 5e6);
function syncRenderState() {
  const p = env.preset;
  env.sun.castShadow = true;
  if (U.uNight.value > 0.5) env.setShadowCenter(FAR_AWAY, 10); else env.setShadowCenter(controls.target, 500);
  bloom.strength = p.bloom; bloom.threshold = p.bloomThr; bloom.radius = p.bloomRadius ?? 0.3; renderer.toneMappingExposure = U.uExposure.value;
}
// 修正场景中的无效材质（undefined / 普通对象 / customProgramCacheKey 被覆盖成非函数），否则会中断着色器预编译
function sanitizeMaterials(scene) {
  let n = 0; const owner = (o) => { let p = o; while (p && !p.userData.pick) p = p.parent; return p ? (p.userData.pick.key + ':' + (p.userData.pick.name || '')) : (o.name || o.type); };
  const fix = (m, o) => {
    if (!m || typeof m !== 'object' || !m.isMaterial) { console.error('无效材质，已替换为占位材质:', owner(o), o.type, 'name=' + o.name, 'parent=' + (o.parent && o.parent.name), 'mat=' + String(m), 'verts=' + (o.geometry?.attributes?.position?.count ?? '?')); n++; return new THREE.MeshBasicMaterial({ color: 0x7a7a7a, side: THREE.DoubleSide }); }
    if (typeof m.customProgramCacheKey !== 'function') { console.error('customProgramCacheKey 不是函数，已恢复:', owner(o)); n++; delete m.customProgramCacheKey; }
    return m;
  };
  scene.traverse((o) => {
    if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return;
    if (Array.isArray(o.material)) { for (let i = 0; i < o.material.length; i++) o.material[i] = fix(o.material[i], o); }
    else o.material = fix(o.material, o);
  });
  return n;
}

window.__diag = () => { const d = { fps, ready: world.ready, progsCompiled: world.stats.progsCompiled, t: world.stats.t, compileMs: world.stats.compileMs, warmMs: world.stats.warmMs, psc: world.stats.psc, badMats: world.stats.badMats, rt: [composer.renderTarget1.width, composer.renderTarget1.height], canvas: [renderer.domElement.width, renderer.domElement.height], calls: renderer.info.render.calls, tris: renderer.info.render.triangles, buildings: world.triCount, landmarks: world.stats.landmarks, cam: camera.position.toArray().map((v) => Math.round(v)), preset: activePreset, time: env.name, night: +U.uNight.value.toFixed(2), loadMs: world.stats.loadMs, gl: renderer.getContext().getError(), show: U.uShow.value, free: freeFly };
  if (params.has('rtdebug')) d.refl = water.debug();
  if (world.ctx) { const bad = []; for (const e of world.ctx.reg) if (e.group && countNaN(e.group)) bad.push(e.key + ':' + (e.id || '')); d.lm = world.ctx.reg.length; if (bad.length) d.lmNaN = bad; d.progs = renderer.info.programs ? renderer.info.programs.length : 0; if (params.has('progkeys') && renderer.info.programs) { const byC = new Map(); for (const p of renderer.info.programs) { const k = p.cacheKey || ''; const m = k.match(/(std\|.*|tst\|.*|kwf\|.*|wc-facade-.*|nightmap.*|kwtext.*|kwled.*|sign.*|wc-flag-.*|in-night.*)$/); const c = m ? m[1] : ''; if (!byC.has(c)) byC.set(c, new Set()); byC.get(c).add(k); }
    const dup = []; for (const [c, s] of byC) if (s.size > 1 && dup.length < 5) dup.push({ c, n: s.size, keys: [...s].map((k) => k.slice(-150)) });
    d.progDup = dup; d.progCount = renderer.info.programs.length; } if (params.has('lmlist')) d.lmList = world.ctx.reg.map((e) => e.key + ':' + (e.id || '')).join(' '); d.lmT = LM_TIMES; d.batch = world.stats.batch || null;
    if (params.has('matstat')) d.matstat = matStats(world.ctx);
    if (params.has('nklist')) { const s = new Set(); world.ctx.root.traverse((o) => { if (o.isMesh && o.material?.userData?.nk && !o.userData?.batched) s.add(o.material.userData.nk); }); d.nklist = [...s]; } if (world._fly) d.fly = world._fly; } return d; };
// 材质/网格统计（评估合批空间）：按材质类别统计可见网格数
function matStats(ctx) {
  const st = {}; let meshes = 0, inst = 0;
  const bucket = (m, o) => { if (!m || Array.isArray(m)) return; const tex = !!(m.map || m.emissiveMap || m.normalMap || m.alphaMap || m.roughnessMap || m.metalnessMap); const k = String(m.type).replace('Mesh', '').replace('Material', '') + (tex ? '+tex' : '') + (o.isInstancedMesh ? '(inst)' : '') + (m.transparent ? '(transp)' : '') + (o.layers.mask === 2 ? '[noRefl]' : ''); st[k] = (st[k] || 0) + 1; };
  ctx.root.traverseVisible((o) => { if (o.isInstancedMesh) { inst++; bucket(o.material, o); } else if (o.isMesh && !Array.isArray(o.material)) { meshes++; bucket(o.material, o); } });
  return { meshes, inst, st };
}
// 统计 Group 内含 NaN 顶点的网格数
function countNaN(group) { let n = 0; group.traverse((o) => { const a = o.geometry?.attributes?.position; if (!a) return; for (let i = 0; i < a.array.length; i++) if (!Number.isFinite(a.array[i])) { n++; break; } }); return n; }
// 水面反射里省略小尺寸网格（半径 < 9 m 的栏杆/灯柱/窗带等）：反射相机只看 0 层，这些对象只放在 1 层
function reflectionCull(root) {
  root.updateMatrixWorld(true); let n = 0;
  root.traverse((o) => {
    if (!(o.isMesh || o.isInstancedMesh) || o.name === 'batch') return;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const e = o.matrixWorld.elements; const s = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]));
    if (o.geometry.boundingSphere.radius * s < 9) { o.layers.set(1); n++; }
  });
  return n;
}
