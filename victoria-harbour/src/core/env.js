// 环境与时间：共享 uniform、天空穹顶、太阳/月光、雾、环境贴图、时刻预设（白天 / 黄昏 / 夜景）。
import * as THREE from 'three';

// 所有材质共享的 uniform（对象引用共享，改一处全局生效）
export const U = {
  uTime: { value: 0 }, uNight: { value: 1 }, uDusk: { value: 1 }, uShow: { value: 0 }, uShowT: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0, -0.1, -1) }, uMoonDir: { value: new THREE.Vector3(0.3, 0.5, -0.6).normalize() },
  uLightTex: { value: null }, uLightMeta: { value: new THREE.Vector4(0, 0, 1, 1) },
  uZenith: { value: new THREE.Color(0x0b1020) }, uHorizon: { value: new THREE.Color(0x2a2f40) }, uFog: { value: new THREE.Color(0x1c2030) },
  uGlow: { value: new THREE.Color(0xff9a55) }, uExposure: { value: 1.2 },
};
export const SHARED = ['uTime', 'uNight', 'uDusk', 'uShow', 'uShowT', 'uSunDir', 'uLightTex', 'uLightMeta'];
export const SHARED_GLSL = `uniform float uTime; uniform float uNight; uniform float uDusk; uniform float uShow; uniform float uShowT; uniform vec3 uSunDir; uniform sampler2D uLightTex; uniform vec4 uLightMeta;`;
export function bindShared(uniforms) { for (const k of SHARED) uniforms[k] = U[k]; return uniforms; }

// 时刻预设：太阳方位角(罗盘, 顺时针从北起) / 高度角、颜色、强度
export const PRESETS = {
  day:   { label: '白天', clock: '15:10', sunAz: 232, sunEl: 42, sunI: 2.2, sunCol: 0xfff4e6, night: 0, dusk: 0, exposure: 0.9, fogD: 0.00011, hemiSky: 0x9fb9d8, hemiGround: 0x4a443c, hemiI: 0.8,
           zenith: 0x3b6fb8, horizon: 0xc9d5df, glow: 0x000000, envI: 0.9, bloom: 0.18, bloomThr: 1.1, bloomRadius: 0.2, ring: 0x2c3038 },
  dusk:  { label: '黄昏', clock: '18:05', sunAz: 251, sunEl: -2.5, sunI: 0.0, sunCol: 0xffa56a, night: 0.9, dusk: 1, exposure: 1.1, fogD: 0.00013, hemiSky: 0x3a4a78, hemiGround: 0x1c1814, hemiI: 0.7,
           zenith: 0x0f1a40, horizon: 0x2e3a58, glow: 0xff8a4a, envI: 0.8, bloom: 0.35, bloomThr: 0.9, bloomRadius: 0.25, ring: 0x3a2418 },
  night: { label: '夜景', clock: '20:00', sunAz: 300, sunEl: -35, sunI: 0.0, sunCol: 0x000000, night: 1, dusk: 0, exposure: 1.3, fogD: 0.00012, hemiSky: 0x1a2038, hemiGround: 0x3a2a1c, hemiI: 0.5,
           zenith: 0x070a16, horizon: 0x2a2630, glow: 0xff9a55, envI: 0.6, bloom: 0.5, bloomThr: 0.85, bloomRadius: 0.3, ring: 0x5a3a1c, ringI: 1.6 },
};

const SKY_VERT = `varying vec3 vDir; void main() { vDir = (modelMatrix * vec4(position, 1.0)).xyz - cameraPosition; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SKY_FRAG = `
varying vec3 vDir;
uniform vec3 uZenith; uniform vec3 uHorizon; uniform vec3 uGlow; uniform vec3 uSunDir; uniform vec3 uMoonDir;
uniform float uNight; uniform float uDusk; uniform float uTime;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
void main() {
  vec3 d = normalize(vDir); float h = d.y;
  float t = pow(clamp(1.0 - max(h, 0.0), 0.0, 1.0), 4.0);
  vec2 dh = normalize(d.xz + 1e-5); vec2 sh = normalize(uSunDir.xz + 1e-5);
  float sunSide = max(0.0, dot(dh, sh));
  // 地平线：冷色为主，朝太阳一侧混入暖色（仅暮色）
  vec3 warmH = uGlow * 0.4;
  float wmix = pow(sunSide, 2.6) * uDusk;
  vec3 horizon = mix(uHorizon, warmH, wmix);
  vec3 col = mix(uZenith, horizon, t);
  float band = pow(sunSide, 3.5) * exp(-abs(h - 0.01) * 10.0) * uDusk;
  col += uGlow * band * 0.55;
  col += vec3(0.9, 0.35, 0.45) * pow(sunSide, 7.0) * exp(-abs(h - 0.04) * 5.0) * uDusk * 0.35;
  float sd = max(0.0, dot(d, uSunDir));
  col += vec3(1.0, 0.75, 0.45) * pow(sd, 400.0) * 6.0 * (1.0 - uNight) + vec3(1.0, 0.62, 0.3) * pow(sd, 14.0) * 0.25 * (1.0 - uNight);
  col += vec3(1.0, 0.45, 0.2) * pow(sd, 24.0) * uDusk * 0.35;
  // 云层：投影到高空平面
  vec2 p = d.xz / (max(h, 0.0) + 0.06);
  float n = fbm(p * 0.9 + vec2(uTime * 0.003, uTime * 0.0015));
  float cloud = smoothstep(0.48, 0.78, n) * smoothstep(0.0, 0.18, h);
  vec3 cloudLit = mix(uHorizon * 1.3, vec3(0.95, 0.92, 0.9), (1.0 - uNight) * 0.75);
  cloudLit += vec3(1.0, 0.5, 0.25) * band * 0.9 + vec3(1.0, 0.75, 0.5) * pow(sd, 8.0) * (1.0 - uNight) * 0.6;
  col = mix(col, cloudLit, cloud * 0.8);
  // 城市光污染：夜间地平线暖光（仅贴着地平线的一薄层）
  float gw = pow(clamp(1.0 - abs(h) * 9.0, 0.0, 1.0), 2.5);
  col += uGlow * gw * (uNight * 0.26 + uDusk * 0.06);
  // 月亮
  float md = max(0.0, dot(d, uMoonDir));
  col += vec3(0.9, 0.92, 1.0) * smoothstep(0.9994, 0.9997, md) * 1.4 * uNight + vec3(0.5, 0.55, 0.7) * pow(md, 60.0) * 0.25 * uNight;
  // 星星（被光污染压暗）
  if (h > 0.05 && uNight > 0.5) { vec2 sp = d.xz / (h + 0.3) * 160.0; float s = hash(floor(sp)); float star = smoothstep(0.997, 1.0, s) * (0.6 + 0.4 * sin(uTime * 2.0 + s * 90.0)); col += vec3(0.8, 0.85, 1.0) * star * uNight * (1.0 - uDusk) * (1.0 - smoothstep(0.05, 0.5, h) * 0.3) * 0.45; }
  gl_FragColor = vec4(col, 1.0);
}`;

export function buildEnv(scene, renderer) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(28000, 48, 24), new THREE.ShaderMaterial({ uniforms: bindShared({ uZenith: U.uZenith, uHorizon: U.uHorizon, uGlow: U.uGlow, uMoonDir: U.uMoonDir }), vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false }));
  sky.renderOrder = -10; sky.frustumCulled = false; sky.raycast = () => {}; scene.add(sky);

  const sun = new THREE.DirectionalLight(0xffffff, 0);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.5;
  scene.add(sun); scene.add(sun.target);
  const moon = new THREE.DirectionalLight(0x8aa0d0, 0.0); scene.add(moon); scene.add(moon.target);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 1); scene.add(hemi);
  const ambient = new THREE.AmbientLight(0xffd0a0, 0); scene.add(ambient);

  const pmrem = new THREE.PMREMGenerator(renderer);
  let envTex = null;
  // 环境贴图只含天空穹顶 + 一圈“城市暖光带”（让玻璃幕墙在夜间反射到城市灯光）。fromScene 会把 sky 临时挂到 envScene，之后挂回主场景
  const envScene = new THREE.Scene();
  const cityRing = new THREE.Mesh(new THREE.CylinderGeometry(26000, 26000, 1500, 64, 1, true), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide }));
  cityRing.position.y = 500; cityRing.raycast = () => {}; envScene.add(cityRing);
  const _refreshEnv = () => { envScene.add(sky); const rt = pmrem.fromScene(envScene, 0.0, 1, 40000); scene.add(sky); if (envTex) envTex.dispose(); envTex = rt.texture; scene.environment = envTex; };

  scene.fog = new THREE.FogExp2(0x1c2030, 0.00013);

  const C = (v) => new THREE.Color(v), V = (v) => new THREE.Vector3(v);
  const cur = { name: 'dusk', p: PRESETS.dusk, smooth: { night: 0.9, dusk: 1, sunI: 0, exposure: 1.1, hemiI: 0.7, zenith: C(PRESETS.dusk.zenith), horizon: C(PRESETS.dusk.horizon), glow: C(PRESETS.dusk.glow), hemiSky: C(PRESETS.dusk.hemiSky), hemiGround: C(PRESETS.dusk.hemiGround), sunDir: V() } };
  const dirFromAzEl = (az, el, out) => { const a = THREE.MathUtils.degToRad(az), e = THREE.MathUtils.degToRad(el); return out.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); };
  let sunShadowTarget = new THREE.Vector3(), envDirty = true;
  const tmpA = new THREE.Color(), tmpB = new THREE.Color(), tmpC = new THREE.Color(), tmpV = new THREE.Vector3();

  // 把当前平滑状态写入所有 uniform / 灯光
  function apply(s) {
    const p = cur.p;
    U.uNight.value = s.night; U.uDusk.value = s.dusk;
    U.uZenith.value.copy(s.zenith); U.uHorizon.value.copy(s.horizon); U.uGlow.value.copy(s.glow);
    U.uFog.value.copy(s.horizon).lerp(s.zenith, 0.45); scene.fog.color.copy(U.uFog.value); scene.fog.density = p.fogD;
    U.uSunDir.value.copy(s.sunDir);
    sun.intensity = s.sunI; sun.color.set(p.sunCol); sun.position.copy(s.sunDir).multiplyScalar(2500);
    moon.intensity = s.night * 0.12; moon.position.copy(U.uMoonDir.value).multiplyScalar(2500);
    hemi.color.copy(s.hemiSky); hemi.groundColor.copy(s.hemiGround); hemi.intensity = s.hemiI;
    ambient.color.set(0xffd9b0); ambient.intensity = s.night * 0.22 + s.dusk * 0.06;
    scene.environmentIntensity = p.envI; U.uExposure.value = s.exposure;
    // 阴影相机跟随目标点
    sun.target.position.copy(sunShadowTarget); sun.target.updateMatrixWorld();
  }
  function snap() {
    const p = cur.p, s = cur.smooth;
    Object.assign(s, { night: p.night, dusk: p.dusk, sunI: p.sunI, exposure: p.exposure, hemiI: p.hemiI });
    s.zenith.set(p.zenith); s.horizon.set(p.horizon); s.glow.set(p.glow); s.hemiSky.set(p.hemiSky); s.hemiGround.set(p.hemiGround); dirFromAzEl(p.sunAz, p.sunEl, s.sunDir);
    apply(s); refreshEnvNow();
  }
  function refreshEnvNow() { const p = cur.p; cityRing.material.color.set(p.ring ?? 0x333333).multiplyScalar(p.ringI ?? 1); _refreshEnv(); envDirty = false; }
  function setPreset(name, instant = false) {
    if (!PRESETS[name]) return; cur.name = name; cur.p = PRESETS[name]; envDirty = true;
    if (instant) snap();
  }
  // 平滑过渡：夜间系数 / 暮色系数 / 太阳强度与方向 / 曝光 / 天空与半球光颜色；过渡结束后刷新一次环境贴图
  function update(dt) {
    const p = cur.p, s = cur.smooth; const k = 1 - Math.exp(-dt * 2.2);
    s.night += (p.night - s.night) * k; s.dusk += (p.dusk - s.dusk) * k; s.sunI += (p.sunI - s.sunI) * k; s.exposure += (p.exposure - s.exposure) * k; s.hemiI += (p.hemiI - s.hemiI) * k;
    s.zenith.lerp(tmpA.set(p.zenith), k); s.horizon.lerp(tmpB.set(p.horizon), k); s.glow.lerp(tmpC.set(p.glow), k);
    s.hemiSky.lerp(tmpA.set(p.hemiSky), k); s.hemiGround.lerp(tmpB.set(p.hemiGround), k);
    dirFromAzEl(p.sunAz, p.sunEl, tmpV); s.sunDir.lerp(tmpV, k).normalize();
    apply(s);
    if (envDirty && Math.abs(s.night - p.night) < 0.02 && Math.abs(s.dusk - p.dusk) < 0.02 && Math.abs(s.sunI - p.sunI) < 0.03) refreshEnvNow();
  }
  function setShadowCenter(v, radius = 420) {
    sunShadowTarget.copy(v);
    const c = sun.shadow.camera; c.left = -radius; c.right = radius; c.top = radius; c.bottom = -radius; c.near = 1500; c.far = 3500; c.updateProjectionMatrix();
  }
  setShadowCenter(new THREE.Vector3(0, 0, 0));
  setPreset('dusk', true);
  return { sky, sun, moon, hemi, ambient, setPreset, update, setShadowCenter, refreshEnv: refreshEnvNow, get name() { return cur.name; }, get preset() { return cur.p; } };
}
