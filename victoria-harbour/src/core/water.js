// 维港水面：基于 three.js Reflector 的平面反射 + 程序化涟漪法线 + 菲涅尔 + 太阳高光 + 雾。
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { U, bindShared } from './env.js';

const VERT = `
uniform mat4 textureMatrix;
varying vec4 vUv; varying vec3 vWPos;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() { vUv = textureMatrix * vec4(position, 1.0); vWPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
#include <logdepthbuf_vertex>
}`;
const FRAG = `
uniform vec3 color; uniform sampler2D tDiffuse;
varying vec4 vUv; varying vec3 vWPos;
uniform vec3 uFog; uniform float uFogD; uniform vec3 uHorizon;
uniform float uTime; uniform float uNight; uniform float uDusk; uniform vec3 uSunDir; uniform float uDebug;
#include <logdepthbuf_pars_fragment>
float hash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float noise(vec2 p) { p = mod(p, 2048.0); vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
vec3 waveNormal(vec2 p, float t, float dist) {
  float a = 1.0 / (1.0 + dist * 0.012);
  vec2 g = vec2(0.0);
  vec2 q = p * 0.18 + vec2(t * 0.09, t * 0.06); float e = 0.35;
  float n0 = noise(q), nx = noise(q + vec2(e, 0.0)), nz = noise(q + vec2(0.0, e));
  g += vec2(nx - n0, nz - n0) / e * 0.03;
  vec2 q2 = p * 0.45 - vec2(t * 0.14, t * 0.1); float m0 = noise(q2), mx = noise(q2 + vec2(e, 0.0)), mz = noise(q2 + vec2(0.0, e));
  g += vec2(mx - m0, mz - m0) / e * 0.009;
  vec2 q3 = p * 1.1 + vec2(t * 0.2, -t * 0.16); float k0 = noise(q3), kx = noise(q3 + vec2(e, 0.0)), kz = noise(q3 + vec2(0.0, e));
  g += vec2(kx - k0, kz - k0) / e * 0.003 * (1.0 / (1.0 + dist * 0.03));
  return normalize(vec3(-g.x * a, 1.0, -g.y * a));
}
void main() {
#include <logdepthbuf_fragment>
  vec3 cam = cameraPosition; float dist = length(cam.xz - vWPos.xz);
  vec3 n = waveNormal(vWPos.xz, uTime, dist);
  vec3 v = normalize(cam - vWPos);
  float distAtten = 1.0 / (1.0 + dist * 0.012);
  vec4 uv = vUv; uv.xy += n.xz * 0.13 * distAtten * uv.w;
  vec3 refl = texture2DProj(tDiffuse, uv).rgb;
  float F = 0.02 + 0.98 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  vec3 base = mix(vec3(0.012, 0.03, 0.03), vec3(0.045, 0.075, 0.07), 1.0 - uNight) * (0.5 + 0.5 * (1.0 - uDusk));
  vec3 col = mix(base, refl, clamp(F * 1.3, 0.0, 1.0));
  col += uHorizon * 0.08 * (1.0 - uNight) * max(0.0, n.y);
  vec3 h = normalize(uSunDir + v); float spec = pow(max(dot(n, h), 0.0), 500.0) * smoothstep(-0.02, 0.03, uSunDir.y);
  col += vec3(1.0, 0.75, 0.5) * spec * 5.0;
  float fogF = 1.0 - exp(-dist * dist * uFogD * uFogD); col = mix(col, uFog, fogF);
  if (uDebug > 0.5) col = refl;
  gl_FragColor = vec4(col, 1.0);
}`;

export function buildWater(scene, renderer) {
  const dbg = +(new URLSearchParams(location.search).get('wdebug') || 0);
  const shader = { name: 'HarbourWater', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } }, vertexShader: VERT, fragmentShader: FRAG };
  const water = new Reflector(new THREE.PlaneGeometry(1, 1), { clipBias: 0.0, textureWidth: 1024, textureHeight: 512, color: 0x000000, shader, multisample: 0 });
  Object.assign(water.material.uniforms, bindShared({ uFog: U.uFog, uHorizon: U.uHorizon, uFogD: { value: 0.00013 }, uDebug: { value: dbg } }));
  water.rotation.x = -Math.PI / 2; water.scale.set(60000, 60000, 1); water.position.y = 0; water.frustumCulled = false; water.raycast = () => {}; water.renderOrder = -1; water.name = 'water';
  scene.add(water);
  let enabled = true, scale = 0.6, skipN = 0;
  // 反射贴隔帧更新的两种情形（画面上察觉不到，但省一半绘制）：
  //   ① 相机远离水面（山顶/空中机位）：水面占比小且涟漪细微；② 相机静止：纹理矩阵不变，只是动态物体的倒影以半帧率更新。
  const obr = water.onBeforeRender.bind(water);
  const lastP = new THREE.Vector3(1e9, 0, 0), lastQ = new THREE.Quaternion(), qTmp = new THREE.Quaternion();
  water.onBeforeRender = (renderer, scene, camera, geometry, material, group) => {
    const far = camera.position.y > 120;
    camera.getWorldQuaternion(qTmp);
    const still = lastP.distanceToSquared(camera.position) < 0.0025 && Math.abs(lastQ.dot(qTmp)) > 0.999995;
    if ((far || still) && (++skipN & 1)) return;
    lastP.copy(camera.position); lastQ.copy(qTmp);
    obr(renderer, scene, camera, geometry, material, group);
  };
  let lastCamY = 0;
  function setSize(w, h) { water.getRenderTarget().setSize(Math.max(64, Math.round(w * scale)), Math.max(64, Math.round(h * scale))); }
  return { mesh: water, update(camera) { water.material.uniforms.uFogD.value = scene.fog.density; lastCamY = camera.position.y; water.visible = enabled; }, rt: water.getRenderTarget(), setSize, debug: () => ({ ok: true }), set enabled(v) { enabled = v; }, get enabled() { return enabled; }, set scale(v) { scale = v; } };
}
