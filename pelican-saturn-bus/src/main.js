// Entry point: renderer, lights, driving model, camera presets, HUD wiring, loop.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildSaturn } from './saturn.js';
import { buildBus, DESTINATIONS } from './bus.js';
import { buildPelican } from './pelican.js';
import { buildTraffic } from './traffic.js';
import { SATURN_POS, BUS_R_KM, KM, LANE_MIN, LANE_MAX, EDGE_KM, GAP_Z0, GAP_Z1, textTexture } from './profile.js';
import { Interactions, toast } from './interact.js';

const params = new URLSearchParams(location.search);
const num = (k, d) => { const v = parseFloat(params.get(k)); return Number.isFinite(v) ? v : d; };
const $ = id => document.getElementById(id);
const setOn = (id, on) => { const b = $(id); if (!b) return; b.classList.toggle('on', !!on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); };
const CJK = '"Yu Gothic", "Meiryo", "Microsoft YaHei", "Noto Sans SC", sans-serif';
const fmt = (n) => Math.round(n).toLocaleString('en-US');

/* ---------- renderer ---------- */
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
renderer.setPixelRatio(DPR); renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = num('exp', 1.0);

/* ---------- scene + environment (black sky, Saturn, rings, sun spot → glass & chrome reflections) ---------- */
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
envScene.add(new THREE.Mesh(new THREE.SphereGeometry(60, 16, 8), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide })));
const envSat = new THREE.Mesh(new THREE.SphereGeometry(14, 24, 16), new THREE.MeshBasicMaterial({ color: 0xd9c7a0 })); envSat.position.set(0, 0, 36); envScene.add(envSat);
const envRing = new THREE.Mesh(new THREE.RingGeometry(17.5, 33, 48), new THREE.MeshBasicMaterial({ color: 0xe6dccb, side: THREE.DoubleSide })); envRing.rotation.x = -Math.PI / 2; envRing.position.set(0, 0, 36); envScene.add(envRing);
const envSun = new THREE.Mesh(new THREE.SphereGeometry(1.2, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(30, 28, 24) })); envScene.add(envSun);
let envTex = null, envDirty = true, envLast = 0;
function refreshEnv() { const t = pmrem.fromScene(envScene, 0.02).texture; if (envTex) envTex.dispose(); envTex = t; scene.environment = t; envDirty = false; envLast = performance.now(); }
scene.environmentIntensity = 0.7;

/* ---------- lights ---------- */
const SUN_I = 2.7;
const sun = new THREE.DirectionalLight(0xfff4e4, SUN_I);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 400 });
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
scene.add(sun); scene.add(sun.target);
const shine = new THREE.PointLight(0xe3cca6, 5.2e7, 0, 2); shine.position.copy(SATURN_POS); scene.add(shine);   // Saturn-shine
scene.add(new THREE.HemisphereLight(0x05060c, 0xcbbfae, 0.35));                                                  // space above / ring below
scene.add(new THREE.AmbientLight(0x1c2230, 0.6));

/* ---------- world ---------- */
const saturn = buildSaturn(); scene.add(saturn.group);
const bus = buildBus(); scene.add(bus.group);
const pelican = buildPelican(); pelican.group.position.set(4.2, 1.42, -0.55); bus.body.add(pelican.group);
const traffic = buildTraffic(scene);

const sunState = { az: num('saz', 265), el: num('sel', 20) };
const _dir = new THREE.Vector3();
function sunDir(out = _dir) { const a = THREE.MathUtils.degToRad(sunState.az), e = THREE.MathUtils.degToRad(sunState.el); return out.set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); }
function applySun() { const d = sunDir(); saturn.setSun(d); sun.position.copy(sun.target.position).addScaledVector(d, 220); envSun.position.copy(d).multiplyScalar(50); envDirty = true; }
applySun(); refreshEnv();

/* ---------- driving state (declared here: camera presets and the shadow frustum are placed relative to the bus) ---------- */
const drive = { kmh: num('kmh', 80), target: 80, z: 4, steer: 0, dist: 0, accel: 0, braking: false, auto: true, bump: 0, bumpT: 3, yaw: 0, t: 0, wasGap: false, gapHint: false };

/* ---------- camera ---------- */
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.25, 250000);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08; controls.minDistance = 2.5; controls.maxDistance = 90000;
controls.maxPolarAngle = Math.PI * 0.98; controls.autoRotateSpeed = 0.5;
const DRIVER_POS = new THREE.Vector3(4.25, 2.56, 0.05), DRIVER_DIR = new THREE.Vector3(9.75, -0.66, 2.35).normalize();
const PRESETS = {
  hero: { pos: new THREE.Vector3(-9.5, 5.4, -21), tgt: new THREE.Vector3(1, 1.2, 3.5), fov: 55 },
  driver: { pos: DRIVER_POS.clone(), tgt: DRIVER_POS.clone().addScaledVector(DRIVER_DIR, 0.1), fov: 78, fp: true },
  close: { pos: new THREE.Vector3(-2.5, 2.7, -8.5), tgt: new THREE.Vector3(4.3, 2.0, -0.3), fov: 34 },
  orbit: { pos: new THREE.Vector3(-12, 6, -26), tgt: new THREE.Vector3(0, 1.5, 3), fov: 55, auto: true },
  system: { pos: new THREE.Vector3(-9000, 10500, -22000), tgt: SATURN_POS.clone(), fov: 45 },
};
const PRESET_NAMES = { hero: '追尾视角', driver: '驾驶位', close: '鹈鹕特写', orbit: '环游', system: '土星系全景' };
let flight = null, activePreset = 'hero', camZ = drive.z;   // camZ: the bus z the current camera frame is glued to
const ease = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
function setControlMode(p) { controls.minDistance = p.fp ? 0.01 : 2.5; controls.maxDistance = p.fp ? 0.2 : 90000; controls.enableZoom = !p.fp; controls.autoRotate = !!p.auto; fpMode = !!p.fp; }
let fpMode = false;
const _fpPos = new THREE.Vector3(), _fpDir = new THREE.Vector3(), _fpTgt = new THREE.Vector3(), _fpDelta = new THREE.Vector3();
function followBus() {   // first-person camera rides with the bus (which changes lanes)
  bus.group.updateMatrixWorld();
  _fpTgt.copy(bus.group.localToWorld(_fpPos.copy(DRIVER_POS))).addScaledVector(_fpDir.copy(DRIVER_DIR).applyQuaternion(bus.group.quaternion), 0.1);
  _fpDelta.subVectors(_fpTgt, controls.target); controls.target.copy(_fpTgt); camera.position.add(_fpDelta);
}
function applyPreset(name, instant = false) {
  const p = PRESETS[name]; activePreset = name; controls.autoRotate = false;
  const dz = name === 'system' ? 0 : drive.z - 4, toPos = p.pos.clone(), toTgt = p.tgt.clone();   // poses are framed for the bus at z ≈ 4: keep them relative to the bus wherever it is in the band
  toPos.z += dz; toTgt.z += dz; camZ = drive.z;
  if (instant) { flight = null; camera.position.copy(toPos); controls.target.copy(toTgt); camera.fov = p.fov; camera.updateProjectionMatrix(); setControlMode(p); controls.update(); return; }   // an instant preset supersedes a running flight
  flight = { t: 0, dur: controls.target.distanceTo(SATURN_POS) < 1000 || name === 'system' ? 2.6 : 1.5, fromPos: camera.position.clone(), fromTgt: controls.target.clone(), fromFov: camera.fov, toPos, toTgt, toFov: p.fov, p };
}
function flyTo(name) { applyPreset(name); toast('视角：' + PRESET_NAMES[name]); }
controls.addEventListener('start', () => { flight = null; activePreset = null; controls.autoRotate = false; });

/* debug URL params: hide=bus,pelican,rocks,furniture,tracks,dust,shards,glass,ring,planet   cx,cy,cz,tx,ty,tz,fov = override the hero pose */
{
  const hide = (params.get('hide') || '').split(',').filter(Boolean);
  if (hide.includes('bus')) bus.group.visible = false;
  if (hide.includes('pelican')) pelican.group.visible = false;
  if (hide.includes('traffic')) traffic.group.visible = false;
  for (const k of Object.keys(traffic.sub)) if (hide.includes(k)) traffic.sub[k].visible = false;
  if (hide.includes('glass')) scene.traverse(o => { if (o.material && o.material.isMeshPhysicalMaterial && o.material.transmission > 0) o.visible = false; });
  if (hide.includes('ring')) saturn.ring.visible = false;
  if (hide.includes('walls')) saturn.walls.visible = false;
  if (hide.includes('planet')) saturn.planet.visible = false;
  if (params.has('cx')) { PRESETS.hero.pos.set(num('cx', -9.5), num('cy', 5.4), num('cz', -21)); PRESETS.hero.tgt.set(num('tx', 1), num('ty', 1.2), num('tz', 3.5)); PRESETS.hero.fov = num('fov', 55); }
}
applyPreset(PRESETS[params.get('cam')] ? params.get('cam') : 'hero', true);

// marker so the bus can be found from far away
const marker = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTexture(512, 256, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = '#5ee6d8'; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(256, 70, 46, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(256, 126); ctx.lineTo(256, 176); ctx.stroke();
  ctx.fillStyle = '#5ee6d8'; ctx.font = `bold 64px ${CJK}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('巴士在这', 256, 216);
}), transparent: true, depthTest: false }));
marker.scale.set(2600, 1300, 1); marker.position.set(0, 900, 0); marker.renderOrder = 40; marker.visible = false; marker.raycast = () => {}; scene.add(marker);

/* ---------- post ---------- */
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), num('bloom', 0.45), 0.5, num('bloomThr', 1.0));
composer.addPass(bloom); composer.addPass(new OutputPass());

/* ---------- driving model ---------- */
const keys = {};
function setAuto(on) { drive.auto = on; if (on) drive.target = 80; setOn('btn-auto', on); }
function updateDrive(dt) {
  drive.t += dt;
  const manual = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0);
  if (manual !== 0 && drive.auto) setAuto(false);
  // auto-drive roams the whole band (z −4..148) with smooth lane changes; it crosses the Keeler gap on the way
  if (drive.auto) { const zt = 72 - 68 * Math.cos(drive.t * 0.035) + 6 * Math.sin(drive.t * 0.13) + 2 * Math.sin(drive.t * 0.41); drive.steer += (THREE.MathUtils.clamp((zt - drive.z) * 0.06, -0.4, 0.4) - drive.steer) * Math.min(1, dt * 2); }
  else drive.steer += (manual * 0.9 - drive.steer) * Math.min(1, dt * 5);
  if (!drive.auto) {
    if (keys['w'] || keys['arrowup']) drive.target = Math.min(120, drive.target + 45 * dt);
    if (keys['s'] || keys['arrowdown']) drive.target = Math.max(0, drive.target - 60 * dt);
  }
  const prev = drive.kmh;
  drive.kmh += THREE.MathUtils.clamp(drive.target - drive.kmh, -70 * dt, 35 * dt);
  drive.accel = dt > 0 ? (drive.kmh - prev) / dt / 3.6 : 0;
  drive.braking = drive.kmh - prev < -0.005;
  const v = drive.kmh / 3.6;
  const nz = drive.z + drive.steer * 6.5 * Math.min(1, v / 8) * dt;
  if (nz < LANE_MIN || nz > LANE_MAX) { drive.bump = Math.max(drive.bump, 0.5); }      // rumble strip at the lane limits
  drive.z = THREE.MathUtils.clamp(nz, LANE_MIN, LANE_MAX);
  const inGap = drive.z > GAP_Z0 && drive.z < GAP_Z1;   // the Keeler gap is crossable: a hop dropping in and climbing out, a light rumble while inside
  if (inGap !== drive.wasGap) { drive.bump = Math.max(drive.bump, inGap ? 1.2 : 0.8); if (inGap && !drive.gapHint) { drive.gapHint = true; toast('穿过基勒环缝 · 颠一下就到宽阔的 A 环主带了，整片冰原都能开', 3600); } }
  if (inGap) drive.bump = Math.max(drive.bump, 0.3);
  drive.wasGap = inGap;
  drive.yaw = -drive.steer * 0.1;
  drive.dist += v * dt;
  drive.bumpT -= dt * (0.3 + v / 8);
  if (drive.bumpT <= 0) { drive.bump = 1; drive.bumpT = 3 + Math.random() * 6; }
  drive.bump *= Math.exp(-dt * 7);
}

/* ---------- sound (opt-in) ---------- */
let audio = null;
function toggleSound() {
  if (!audio) {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator(); osc.type = 'sawtooth'; const osc2 = ctx.createOscillator(); osc2.type = 'sine';
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 240;
    const gain = ctx.createGain(); gain.gain.value = 0;
    osc.connect(lp); osc2.connect(lp); lp.connect(gain); gain.connect(ctx.destination); osc.start(); osc2.start();
    audio = { ctx, osc, osc2, gain, on: true };
  } else { audio.on = !audio.on; if (audio.on) audio.ctx.resume(); }
  return audio.on;
}
function hornSound() {
  if (!audio || !audio.on) return;
  const { ctx } = audio, t0 = ctx.currentTime;
  [370, 466].forEach(f => { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = f; const g = ctx.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.05, t0 + 0.04); g.gain.setValueAtTime(0.05, t0 + 0.55); g.gain.linearRampToValueAtTime(0, t0 + 0.7); o.connect(g); g.connect(ctx.destination); o.start(t0); o.stop(t0 + 0.72); });
}

/* ---------- actions ---------- */
function honk() { pelican.honk(); hornSound(); return '叭叭——！'; }
const actions = {
  perform(id, ent, hit) {
    switch (id) {
      case 'pelican': pelican.wave(); return '鹈鹕司机向你挥了挥翅膀';
      case 'horn': return honk();
      case 'destination': return '方向幕：' + bus.setDestination(bus.destination + 1);
      case 'door': return bus.toggleDoor() ? '车门：打开' : '车门：关闭';
      case 'headlights': return bus.setHeadlights(!bus.lights.head) ? '车头灯：开' : '车头灯：关';
      case 'wheel': setAuto(false); drive.target = Math.min(120, drive.target + 20); return `踩了一脚油门，目标 ${Math.round(drive.target)} km/h`;
      case 'saturn': return '土星：赤道半径 60,268 km · 自转 10.7 小时 · 环系跨度约 27 万 km';
      case 'sun': bloom.enabled = !bloom.enabled; setOn('btn-bloom', bloom.enabled); return bloom.enabled ? '眩光：开' : '眩光：关';
      case 'ring': { const p = hit.point; if (p.length() < 80 && Math.abs(p.z - drive.z) < 60) { traffic.puff(p); return '冰晶溅了起来'; } return '土星环：厚度只有几十米，几乎全部是水冰'; }
      case 'rock': return traffic.shatter(hit.instanceId, drive.kmh / 3.6) ? '冰砾碎成了一片冰晶' : null;
      case 'marker': return '环沿警示桩 · 再往外 ' + Math.max(0, Math.round(drive.z - (BUS_R_KM - EDGE_KM) * KM)) + ' 米就是虚空';
      case 'stop': return '巴士站「环沿站」· 绕土星一圈约 14 小时';
      default: return ent ? ent.hint : null;
    }
  },
};

/* ---------- HUD ---------- */
const inter = new Interactions({ renderer, camera, scene, entries: [...bus.interactives, ...pelican.interactives, ...traffic.interactives,
  { object: saturn.planet, id: 'saturn', label: '土星', hint: '点击 查看数据' }, { object: saturn.ring, id: 'ring', label: '土星环（A环）', hint: '点击 冰面溅起冰晶' },
  { object: saturn.fRing, id: 'fring', label: 'F环', hint: 'F 环宽度不足 200 km，距 A 环外沿 3,400 km' },
  { object: saturn.sunSprite, id: 'sun', label: '太阳', hint: '点击 开/关 眩光' }],
  onAction: (id, ent, hit) => id === 'fring' ? ent.hint : actions.perform(id, ent, hit) });
$('btn-auto').onclick = () => { setAuto(!drive.auto); toast(drive.auto ? '自动驾驶：开' : '自动驾驶：关（A/D 变道，W/S 加减速）'); };
$('btn-horn').onclick = () => toast(honk());
$('speed').addEventListener('input', e => { setAuto(false); drive.target = parseFloat(e.target.value); $('speed-val').textContent = Math.round(drive.target); });
$('sun-az').addEventListener('input', e => { sunState.az = parseFloat(e.target.value); applySun(); $('az-val').textContent = Math.round(sunState.az) + '°'; });
$('sun-el').addEventListener('input', e => { sunState.el = parseFloat(e.target.value); applySun(); $('el-val').textContent = Math.round(sunState.el) + '°'; });
$('btn-shadow').onclick = () => { sunState.az = 90; sunState.el = 3; $('sun-az').value = 90; $('sun-el').value = 3; $('az-val').textContent = '90°'; $('el-val').textContent = '3°'; applySun(); toast('驶入土星的阴影……只剩车头灯和土星的反照'); };
for (const v of Object.keys(PRESETS)) { const b = $('cam-' + v); if (b) b.onclick = () => flyTo(v); }
$('btn-lights').onclick = () => { actions.perform('headlights'); setOn('btn-lights', bus.lights.head); };
$('btn-door').onclick = () => { actions.perform('door'); setOn('btn-door', bus.door.open); };
$('btn-dest').onclick = () => toast(actions.perform('destination'));
$('btn-bloom').onclick = () => { bloom.enabled = !bloom.enabled; setOn('btn-bloom', bloom.enabled); };
$('btn-sound').onclick = () => setOn('btn-sound', toggleSound());
$('hud').addEventListener('click', e => { const b = e.target.closest('button'); if (b) b.blur(); });   // keep Space for the horn, not for re-firing buttons
window.addEventListener('keydown', e => {
  const tag = e.target && e.target.tagName;
  if (tag === 'INPUT') return;
  const k = e.key.toLowerCase(); keys[k] = true;
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
  if (e.repeat) return;
  if (k === ' ') { toast(honk()); return; }
  if (k === 'l') $('btn-lights').click();
  if (k === 'o') $('btn-door').click();
  if (k === 'p') $('btn-auto').click();
  if (k === 'h') document.body.classList.toggle('hide-hud');
  const map = { '1': 'hero', '2': 'driver', '3': 'close', '4': 'orbit', '5': 'system' }; if (map[k]) flyTo(map[k]);
});
window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
window.addEventListener('blur', () => { for (const k of Object.keys(keys)) keys[k] = false; });
['btn-auto', 'btn-lights', 'btn-bloom'].forEach(id => setOn(id, true));
if (params.get('hud') === '0') { document.body.classList.add('hide-hud'); const ld = $('loading'); if (ld) ld.style.display = 'none'; }

/* ---------- resize ---------- */
function onResize() {
  const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), pr = Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(pr); renderer.setSize(w, h);
  composer.setPixelRatio(pr); composer.setSize(w, h);
  const pw = Math.floor(w * pr), ph = Math.floor(h * pr);     // render targets must have integer sizes (composer doesn't floor)
  composer.renderTarget1.setSize(pw, ph); composer.renderTarget2.setSize(pw, ph);
  for (const pass of composer.passes) pass.setSize(pw, ph);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
window.addEventListener('resize', onResize);
onResize();   // the composer starts with a 2×2 placeholder target: size it NOW (a resize event may never fire)

/* ---------- loop ---------- */
const clock = new THREE.Clock();
let ready = false, frames = 0, lastFps = performance.now(), lastInfo = 0;
const tmpV = new THREE.Vector3();
renderer.setAnimationLoop(() => {
  const dt = Math.min(0.05, clock.getDelta()), t = clock.elapsedTime;
  const dz = drive.z - camZ; camZ = drive.z;   // the camera frame rides along with the bus across the wide band
  const follow = activePreset !== 'system';
  if (flight) {
    flight.t += dt; const k = ease(Math.min(1, flight.t / flight.dur));
    if (follow) { flight.fromPos.z += dz; flight.toPos.z += dz; flight.fromTgt.z += dz; flight.toTgt.z += dz; }
    camera.position.lerpVectors(flight.fromPos, flight.toPos, k);
    controls.target.lerpVectors(flight.fromTgt, flight.toTgt, k);
    camera.fov = flight.fromFov + (flight.toFov - flight.fromFov) * k; camera.updateProjectionMatrix();
    camera.lookAt(controls.target);
    if (flight.t >= flight.dur) { setControlMode(flight.p); flight = null; controls.update(); }
  } else { if (fpMode) followBus(); else if (follow) { camera.position.z += dz; controls.target.z += dz; } controls.update(); }
  updateDrive(dt);
  const v = drive.kmh / 3.6;
  bus.update(dt, { ...drive, speed: v });
  pelican.update(dt, { t, speed: v, steer: drive.steer, bump: drive.bump });
  // hit(s): the bus ran over a small rock (only possible when steered into one at the last moment) → jolt + a little speed loss
  traffic.update(dt, { speed: v, z: drive.z, dist: drive.dist, yaw: drive.yaw, hit: (s) => { const loss = 3 + 3 * s; drive.bump = Math.max(drive.bump, 0.5 + 0.3 * s); drive.kmh = Math.max(0, drive.kmh - loss); drive.target = Math.max(0, drive.target - loss); } });
  saturn.U.uScroll.value = -drive.dist;
  sun.target.position.z = drive.z; sun.position.copy(sun.target.position).addScaledVector(sunDir(), 220);   // the ±42 shadow frustum rides with the bus
  sun.intensity = SUN_I * saturn.sunlightAt(tmpV.set(0, 1.5, drive.z));
  if (envDirty && performance.now() - envLast > 150) refreshEnv();
  const far = camera.position.length() > 2500;
  marker.visible = far; if (far) marker.material.opacity = Math.min(1, (camera.position.length() - 2500) / 2500);
  if (audio) {
    const now = audio.ctx.currentTime, f = 28 + drive.kmh * 0.55;
    if (audio.on) { audio.osc.frequency.setTargetAtTime(f, now, 0.1); audio.osc2.frequency.setTargetAtTime(f * 2.01, now, 0.1); audio.gain.gain.setTargetAtTime(drive.kmh > 1 ? 0.03 + drive.kmh * 0.0004 : 0, now, 0.2); }
    else audio.gain.gain.setTargetAtTime(0, now, 0.1);
  }
  composer.render(dt);
  frames++; const now = performance.now();
  if (now - lastFps > 1000) { const f = $('fps'); if (f) f.textContent = Math.round(frames * 1000 / (now - lastFps)) + ' fps'; frames = 0; lastFps = now; }
  if (now - lastInfo > 250) { lastInfo = now; const i = $('info'); if (i) i.textContent = `${drive.z > GAP_Z1 ? 'A环主带' : drive.z > GAP_Z0 ? '基勒环缝' : 'A环外沿'} · r = ${fmt(BUS_R_KM - drive.z / KM)} km · ${Math.round(drive.kmh)} km/h · 太阳 方位 ${Math.round(sunState.az)}° 高度 ${Math.round(sunState.el)}°`; }
  if (!ready) { ready = true; $('loading').classList.add('done'); }
});
window.addEventListener('error', (e) => console.error('[runtime]', e.message));
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); console.error('[webgl] context lost'); });
/* diagnostics (window.__diag()): renderer / canvas / render-target state — see README → URL 参数 */
window.__diag = () => {
  const gl = renderer.getContext(); let glErr = 0;
  try { glErr = gl.getError(); } catch (e) { glErr = 'ERR ' + e.message; }
  const fb = composer.renderTarget1; let fbStatus = 'n/a';
  try { renderer.setRenderTarget(fb); fbStatus = gl.checkFramebufferStatus(gl.FRAMEBUFFER); renderer.setRenderTarget(null); } catch (e) { fbStatus = 'ERR ' + e.message; }
  let objects = 0; const geos = new Set(), mats = new Set(); scene.traverse(o => { objects++; if (o.geometry) geos.add(o.geometry.uuid); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => mats.add(m.uuid)); });
  return {
    frame: renderer.info.render.frame, glErr, lost: gl.isContextLost(),
    canvas: [canvas.width, canvas.height], css: [innerWidth, innerHeight], dpr: window.devicePixelRatio, rt: [fb.width, fb.height, 'samples=' + fb.samples], fbStatus: fbStatus === 0x8CD5 ? 'COMPLETE' : '0x' + Number(fbStatus).toString(16),
    scene: { objects, geometries: geos.size, materials: mats.size }, gpuMem: renderer.info.memory, programs: renderer.info.programs?.length,
  };
};

/* ---------- self-test (?test=1) ---------- */
if (params.get('test') === '1') {
  const report = [];
  const step = (name, fn) => { try { const r = fn(); report.push(name + ':' + (r === undefined ? 'ok' : r)); } catch (e) { report.push(name + ':ERR ' + (e && e.message)); console.error('[TEST]', name, e); } };
  window.__rockData = traffic.rockData; window.__drive = drive;   // handles for headless checks (rock jumps, lane / gap crossing)
  setTimeout(() => {
    for (const id of ['pelican', 'horn', 'destination', 'door', 'headlights', 'saturn', 'sun', 'marker', 'stop', 'wheel', 'fring']) step(id, () => actions.perform(id, { hint: 'x' }, { point: new THREE.Vector3(2, 0, 0), instanceId: 0 }));
    step('ring', () => actions.perform('ring', {}, { point: new THREE.Vector3(6, 0, 2) })); step('rock', () => actions.perform('rock', {}, { instanceId: 3 }));
    step('shatterBig', () => traffic.shatter(traffic.firstBig, 20));
    setAuto(false); keys['d'] = true; step('steerRight', () => 'ok');   // ~2.8 s to the right: from z = 4 across the Keeler gap
    setTimeout(() => { keys['d'] = false; keys['s'] = true; }, 2800);
    setTimeout(() => { keys['s'] = false; setAuto(true); step('lane', () => `z=${drive.z.toFixed(1)} kmh=${drive.kmh.toFixed(0)} gapHint=${drive.gapHint}`); }, 4000);
    $('btn-horn').click(); $('btn-door').click(); $('btn-dest').click(); $('cam-driver').click();
    setTimeout(() => { applyPreset('driver', true); }, 3000);   // instant (frame-based flights don't advance under headless virtual time)
    setTimeout(() => { step('driverFp', () => `minD=${controls.minDistance} zoom=${controls.enableZoom} tgt=${controls.target.distanceTo(camera.position).toFixed(2)}`); applyPreset('hero', true); }, 4500);
    setTimeout(() => { step('backToHero', () => `minD=${controls.minDistance} zoom=${controls.enableZoom} tgt=${controls.target.distanceTo(SATURN_POS) < 1000 ? 'saturn' : 'bus'}`); }, 6000);
    setTimeout(() => {
      step('hud', () => $('toast').textContent); step('env', () => { sunState.az = 90; sunState.el = 3; applySun(); return 'sun moved'; });
      step('sunlightInShadow', () => saturn.sunlightAt(new THREE.Vector3(0, 1, 0)).toFixed(3));
      step('sunlightLit', () => { sunState.az = 265; sunState.el = 20; applySun(); return saturn.sunlightAt(new THREE.Vector3(0, 1, 0)).toFixed(3); });
      let bad = 0; scene.traverse(o => { if (o.isMesh && o.geometry && o.material && !o.material.isShaderMaterial && !o.material.isPointsMaterial && o.geometry.attributes.position) { if (!o.geometry.attributes.normal) bad++; } });
      step('missingNormals', () => bad);
      step('japaneseLeft', () => { const txt = document.body.innerText + DESTINATIONS.join(''); return /[\u3040-\u30ff]/.test(txt) ? 'FOUND kana in UI' : 'none'; });
      try { const gl = renderer.getContext(); const dbg = gl.getExtension('WEBGL_debug_renderer_info'); report.push('gpuRenderer:' + (dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) + ' | dpr:' + window.devicePixelRatio + ' | webgl2:' + renderer.capabilities.isWebGL2 + ' | floatRT:' + renderer.extensions.has('EXT_color_buffer_float') + ' | halfFloatLinear:' + renderer.extensions.has('OES_texture_float_linear')); } catch (e) { report.push('gpu:ERR ' + e.message); }
      console.log('[TEST-REPORT] ' + report.join(' | ')); window.__testReport = report;
    }, 12000);
  }, 2500);
}
