// Entry point: renderer, camera, lights, scene assembly, post-processing, loop.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { PlanarReflection } from './wet.js';
import { Rain, Ripples } from './rain.js';
import { buildStore } from './store.js';
import { buildStreet } from './street.js';
import { buildBuildings } from './buildings.js';
import { buildProps } from './props.js';
import { createHUD } from './hud.js';
import { toast } from './interact.js';

const params = new URLSearchParams(location.search);
const num = (k, d) => { const v = parseFloat(params.get(k)); return Number.isFinite(v) ? v : d; };

/* ---------- renderer ---------- */
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
renderer.setPixelRatio(DPR);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = num('exp', 1.0);
RectAreaLightUniformsLib.init();

/* ---------- scene ---------- */
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0c22);
scene.fog = new THREE.Fog(0x12153e, 45, 140);

const skyShader = {
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color(0x05061a) }, mid: { value: new THREE.Color(0x171c4c) }, bot: { value: new THREE.Color(0x2a2f6a) } },
  vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform vec3 top, mid, bot; varying vec3 vP;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    void main(){
      vec3 d = normalize(vP); float t = smoothstep(-0.05, 0.55, d.y);
      vec3 c = mix(bot, mid, smoothstep(0.0, 0.25, d.y)); c = mix(c, top, smoothstep(0.2, 0.7, d.y));
      float cl = n(d.xz / max(0.08, d.y + 0.15) * 2.0) * 0.5 + n(d.xz / max(0.08, d.y + 0.15) * 5.0) * 0.25;
      c += vec3(0.05, 0.06, 0.12) * cl * smoothstep(0.0, 0.4, d.y);
      gl_FragColor = vec4(c, 1.0);
    }`,
};
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 16, 8), new THREE.ShaderMaterial(skyShader)));
scene.environment = pmrem.fromScene(envScene, 0.02).texture;
scene.environmentIntensity = 0.6;
scene.add(new THREE.Mesh(new THREE.SphereGeometry(450, 32, 16), new THREE.ShaderMaterial(skyShader)));

scene.add(new THREE.HemisphereLight(0x5a64b8, 0x1a1838, 0.8));
const moon = new THREE.DirectionalLight(0x8a9aff, 0.55); moon.position.set(-30, 40, 20); scene.add(moon);

/* ---------- camera ---------- */
const REF_ASPECT = 2.02, REF_FOV = num('fov', 30);
const HFOV_HALF = Math.atan(Math.tan(THREE.MathUtils.degToRad(REF_FOV / 2)) * REF_ASPECT);
const camera = new THREE.PerspectiveCamera(REF_FOV, innerWidth / innerHeight, 0.1, 700);
const REF_POS = new THREE.Vector3(num('cx', -10.2), num('cy', 9.3), num('cz', 18.4));
const REF_TGT = new THREE.Vector3(num('tx', -2.1), num('ty', 3.0), num('tz', 3.6));
function fovForAspect(aspect) {
  let fov = 2 * Math.atan(Math.tan(HFOV_HALF) / aspect), scale = 1;
  const maxFov = THREE.MathUtils.degToRad(56);
  if (fov > maxFov) { scale = Math.tan(fov / 2) / Math.tan(maxFov / 2); fov = maxFov; }
  return { fov: THREE.MathUtils.radToDeg(fov), scale };
}
function refPose() {
  const { fov, scale } = fovForAspect(camera.aspect);
  return { pos: REF_TGT.clone().addScaledVector(REF_POS.clone().sub(REF_TGT), scale), tgt: REF_TGT.clone(), fov };
}
camera.position.copy(REF_POS);
const controls = new OrbitControls(camera, canvas);
controls.target.copy(REF_TGT);
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI * 0.49; controls.minDistance = 1.2; controls.maxDistance = 80;
let activePreset = 'ref';
controls.addEventListener('start', () => { activePreset = null; flight = null; });

/* ---------- build ---------- */
const reflection = new PlanarReflection(renderer, { width: 1024, height: 512 });
const ctx = { reflection, renderer };
const store = buildStore(ctx); scene.add(store.group);
const street = buildStreet(ctx); scene.add(street.group);
const buildings = buildBuildings(ctx); scene.add(buildings.group);
const props = buildProps({ ...ctx, store }); scene.add(props.group);

const rainState = { on: params.get('rain') !== '0', amount: num('rainAmount', 0.8), level: 0 };
const rain = new Rain(num('rainCount', 9000)); scene.add(rain.mesh);
const ripples = new Ripples(); scene.add(ripples.mesh);
reflection.hidden.push(rain.mesh, ripples.mesh);
// one shared rain level feeds every rain-driven effect: streak opacity, splash rings, puddle-impact ripples in the wet shader
const RING_REF = 0.8;   // rings / puddle ripples were tuned at the default amount: keep that look, fade only below it
function setRainLevel(v) { const k = Math.min(1, v / RING_REF); rainState.level = v; rain.setIntensity(v); ripples.setIntensity(k); reflection.uniforms.uRain.value = k; }
setRainLevel(rainState.on ? rainState.amount : 0);

/* ---------- post ---------- */
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), num('bloom', 0.32), 0.45, num('bloomThr', 1.1));
composer.addPass(bloom);
composer.addPass(new OutputPass());

/* ---------- actions ---------- */
const state = { lamp: true, pink: true };
const actions = {
  perform(id, ent) {
    switch (id) {
      case 'door': return store.toggleDoor() ? '自动门：打开' : '自动门：关闭';
      case 'lights': store.setLights(!store.lights.on); return store.lights.on ? '店内灯光：开' : '店内灯光：关';
      case 'signal': return street.signals.toggle() ? '信号灯：绿灯（進め）' : '信号灯：红灯（止まれ）';
      case 'lamp': state.lamp = !state.lamp; street.lamp.visible = state.lamp; street.lampMat.emissiveIntensity = state.lamp ? 2.2 : 0; street.lampMat.color.set(state.lamp ? 0xffffff : 0x333840); return state.lamp ? '路灯：开' : '路灯：关';
      case 'pink': state.pink = !state.pink; buildings.pinkLight.visible = state.pink; buildings.pinkLampMat.emissiveIntensity = state.pink ? 2.5 : 0; return state.pink ? '壁灯：开' : '壁灯：关';
      case 'ac': props.trigger('ac'); return props.fansOn ? '空调风扇：转' : '空调风扇：停';
      case 'bike': props.trigger('bike'); return '叮铃铃～ 自行车铃';
      case 'aframe': props.trigger('aframe'); return '广告牌转了一圈';
      case 'roofSign': props.trigger('roofSign'); return '屋顶招牌闪烁';
      case 'vending': props.trigger('vending'); return '哐当——一罐饮料掉了出来';
      case 'atm': props.trigger('atm'); return 'ATM 屏幕闪烁';
      case 'bush': { const grp = ent.object; props.animate(1.2, k => { grp.rotation.z = Math.sin(k * 18) * 0.06 * (1 - k); }); return '沙沙……'; }
      default: return ent ? ent.hint : null;
    }
  },
  state: () => ({ lights: store.lights.on, door: store.doors.open, signal: street.signals.green, lamp: state.lamp, pink: state.pink, fans: props.fansOn }),
};

/* ---------- camera flights ---------- */
const PRESETS = {
  ref: () => refPose(),
  street: () => ({ pos: new THREE.Vector3(7.5, 1.7, 11.5), tgt: new THREE.Vector3(-1.5, 2.4, 3.0), fov: 42 }),
  top: () => ({ pos: new THREE.Vector3(-3, 28, 14), tgt: new THREE.Vector3(-1, 0, 4), fov: 40 }),
  inside: () => ({ pos: new THREE.Vector3(-1.6, 1.55, -1.2), tgt: new THREE.Vector3(1.8, 1.3, 3.8), fov: 50 }),
};
const PRESET_NAMES = { ref: '原图视角', street: '街道视角', top: '俯视', inside: '店内' };
let flight = null;
function flyTo(name) {
  const p = PRESETS[name]();
  flight = { t: 0, dur: 1.5, fromPos: camera.position.clone(), fromTgt: controls.target.clone(), fromFov: camera.fov, toPos: p.pos, toTgt: p.tgt, toFov: p.fov ?? fovForAspect(camera.aspect).fov };
  activePreset = name;
  toast('视角：' + PRESET_NAMES[name]);
}

/* ---------- HUD ---------- */
const hud = createHUD({
  renderer, camera, scene, actions, flyTo,
  entries: [...store.interactives, ...street.interactives, ...buildings.interactives, ...props.interactives],
  rain: { get on() { return rainState.on; }, set on(v) { rainState.on = v; }, get amount() { return rainState.amount; }, set amount(v) { rainState.amount = v; } },
  setBloom: () => { bloom.enabled = !bloom.enabled; return bloom.enabled; },
});

/* ---------- resize ---------- */
function onResize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h); composer.setSize(w, h);
  camera.aspect = w / h;
  const { fov, scale } = fovForAspect(camera.aspect);
  if (activePreset === 'ref' && !flight) camera.position.copy(REF_TGT).addScaledVector(REF_POS.clone().sub(REF_TGT), scale);
  camera.fov = activePreset && activePreset !== 'ref' && !flight ? camera.fov : fov;
  if (activePreset === 'ref') camera.fov = fov;
  camera.updateProjectionMatrix();
  reflection.setSize(Math.min(1280, Math.round(w * DPR / 2)), Math.min(720, Math.round(h * DPR / 2)));
}
window.addEventListener('resize', onResize);
onResize();
if (activePreset === 'ref') { const p = refPose(); camera.position.copy(p.pos); camera.fov = p.fov; camera.updateProjectionMatrix(); }
if (params.get('hud') === '0') { document.body.classList.add('hide-hud'); const ld = document.getElementById('loading'); if (ld) ld.style.display = 'none'; }

/* ---------- loop ---------- */
const clock = new THREE.Clock();
let ready = false;

/* ---------- self-test (?test=1): exercise every interaction and report ---------- */
if (params.get('test') === '1') {
  const report = [];
  const step = (name, fn) => { try { const r = fn(); report.push(name + ':' + (r === undefined ? 'ok' : r)); } catch (e) { report.push(name + ':ERR ' + (e && e.message)); console.error('[TEST]', name, e); } };
  const finish = () => { console.log('[TEST-REPORT] ' + report.join(' | ')); window.__testReport = report; };
  const rainSnap = () => JSON.stringify({ on: rainState.on, level: +rainState.level.toFixed(3), streaks: rain.mesh.visible, rings: ripples.mesh.visible, uOpacity: +rain.material.uniforms.uOpacity.value.toFixed(3), uRain: reflection.uniforms.uRain.value, gpu: renderer.info.memory.geometries + 'g/' + renderer.info.memory.textures + 't/' + renderer.info.programs.length + 'p' });
  // run fn after `frames` render frames (robust on slow machines)
  const after = (frames, fn) => { let n = 0; const tick = () => (++n >= frames) ? fn() : requestAnimationFrame(tick); requestAnimationFrame(tick); };
  // run fn once the eased rain level has sat exactly on its target for 3 frames
  const settled = fn => { let calm = 0; const tick = () => { calm = rainState.level === (rainState.on ? rainState.amount : 0) ? calm + 1 : 0; calm >= 3 ? fn() : requestAnimationFrame(tick); }; requestAnimationFrame(tick); };
  setTimeout(() => {
    step('door', () => actions.perform('door')); step('door2', () => actions.perform('door'));
    step('lights', () => actions.perform('lights')); step('lights2', () => actions.perform('lights'));
    step('signal', () => actions.perform('signal')); step('lamp', () => actions.perform('lamp')); step('lamp2', () => actions.perform('lamp'));
    step('pink', () => actions.perform('pink')); step('ac', () => actions.perform('ac')); step('bike', () => actions.perform('bike'));
    step('aframe', () => actions.perform('aframe')); step('roofSign', () => actions.perform('roofSign')); step('vending', () => actions.perform('vending')); step('atm', () => actions.perform('atm'));
    step('bush', () => actions.perform('bush', props.interactives.find(i => i.id === 'bush')));
    step('state', () => JSON.stringify(actions.state()));
    step('bloom', () => { bloom.enabled = !bloom.enabled; return bloom.enabled; });
    step('flyTo', () => flyTo('street'));
    document.getElementById('btn-rain').click(); document.getElementById('btn-door').click(); document.getElementById('cam-ref').click();
    step('hud', () => document.getElementById('toast').textContent);
    // rain: let the eased level settle in each direction, then snapshot what the render loop actually applies
    const btnRain = document.getElementById('btn-rain');
    if (rainState.on) btnRain.click();
    settled(() => {
      step('rainOff', rainSnap); btnRain.click();
      settled(() => {
        step('rainOn', rainSnap); btnRain.click();
        after(3, () => { btnRain.click(); settled(() => { step('rainResume', rainSnap); finish(); }); }); // toggled back on mid-fade
      });
    });
  }, 2500);
}
const ease = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
renderer.setAnimationLoop(() => {
  const dt = Math.min(0.05, clock.getDelta()), t = clock.elapsedTime;
  if (flight) {
    flight.t += dt; const k = ease(Math.min(1, flight.t / flight.dur));
    camera.position.lerpVectors(flight.fromPos, flight.toPos, k);
    controls.target.lerpVectors(flight.fromTgt, flight.toTgt, k);
    camera.fov = flight.fromFov + (flight.toFov - flight.fromFov) * k; camera.updateProjectionMatrix();
    camera.lookAt(controls.target);
    if (flight.t >= flight.dur) { flight = null; controls.update(); }
  } else controls.update();
  store.update(dt); props.update(dt, t);
  rain.update(t, controls.target); ripples.update(t);
  // ease the shared rain level toward its target (0 when off) so streaks, splash rings and puddle ripples fade in/out together; it snaps exactly at the end
  const rainTarget = rainState.on ? rainState.amount : 0;
  if (Math.abs(rainTarget - rainState.level) > 0.002) setRainLevel(rainState.level + (rainTarget - rainState.level) * Math.min(1, dt * 5)); else if (rainState.level !== rainTarget) setRainLevel(rainTarget);
  reflection.uniforms.uTime.value = t;
  renderer.shadowMap.needsUpdate = true;
  reflection.update(camera, scene);
  composer.render(dt);
  hud.tick();
  if (!ready) { ready = true; document.getElementById('loading').classList.add('done'); }
});
