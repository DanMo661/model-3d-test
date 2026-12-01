// 一般城市体量：OSM 轮廓拉伸的楼群（程序化窗格着色）、道路带、码头平台、高楼航空障碍灯。
import * as THREE from 'three';
import { U, SHARED_GLSL } from './env.js';
import { hash32 } from './geo.js';

const B_VERT = `attribute vec2 aUv; attribute vec4 aInfo; attribute vec4 aColor;
varying vec2 vUv; varying vec4 vInfo; varying vec4 vColor; varying vec3 vWPos; varying vec3 vWNrm;
void main() { vUv = aUv; vInfo = aInfo; vColor = aColor; vWNrm = normalize(mat3(modelMatrix) * normal); vec4 wp = modelMatrix * vec4(position, 1.0); vWPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`;
const B_FRAG = `
varying vec2 vUv; varying vec4 vInfo; varying vec4 vColor; varying vec3 vWPos; varying vec3 vWNrm;
#include <common>
${SHARED_GLSL}
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main() {
  float type = vInfo.x * 255.0; float seed = vInfo.y; float litR = vInfo.z; float isRoof = vInfo.w;
  vec3 base = vColor.rgb; float param = vColor.w;
  vec3 n = normalize(vWNrm); if (!gl_FrontFacing) n = -n;
  vec3 col = base; float isWin = 0.0; vec2 cell = vec2(0.0); float ground = 0.0; float glassy = 0.0; float farB = 0.0; float isWinS = 0.0;
  if (isRoof > 0.5) { col = base * (0.9 + 0.2 * hash12(floor(vWPos.xz * 0.4))); }
  else {
    float du = 1.5, dv = 3.9, wu = 0.94, wv = 0.9;
    if (type > 1.5 && type <= 2.5) { du = 3.0; dv = 3.05; wu = 0.55; wv = 0.5; }
    else if (type > 2.5 && type <= 3.5) { du = 2.5; dv = 3.1; wu = 0.4; wv = 0.5; }
    else if (type > 3.5 && type <= 4.5) { du = 3.5; dv = 4.0; wu = 0.6; wv = 0.6; }
    else if (type > 4.5 && type <= 5.5) { du = 3.2; dv = 3.8; wu = 0.42; wv = 0.6; }
    else if (type > 5.5 && type <= 6.5) { du = 1.8; dv = 3.6; wu = 0.9; wv = 0.75; }
    else if (type > 6.5 && type <= 7.5) { du = 3.5; dv = 3.2; wu = 0.4; wv = 0.5; }
    else if (type > 7.5 && type <= 8.5) { du = 3.0; dv = 4.0; wu = 0.6; wv = 0.6; }
    else if (type > 8.5 && type <= 9.5) { du = 2.5; dv = 3.5; wu = 0.3; wv = 0.4; }
    else if (type > 9.5) { du = 100.0; dv = 100.0; wu = 0.0; wv = 0.0; }
    glassy = (type < 1.5 || (type > 5.5 && type < 6.5)) ? 1.0 : 0.0;
    // 玻璃幕墙的三种分格：竖向明框 / 水平带形窗 / 大网格
    float fvar = fract(seed * 7.31);
    if (glassy > 0.5) { if (fvar < 0.33) { du = 1.5; dv = 3.9; wu = 0.94; wv = 0.9; } else if (fvar < 0.62) { du = 2.2; dv = 3.9; wu = 1.0; wv = 0.62; } else { du = 3.0; dv = 3.9; wu = 0.9; wv = 0.88; } }
    vec2 g = vUv / vec2(du, dv); cell = floor(g); vec2 f = fract(g);
    ground = (vUv.y < dv) ? 1.0 : 0.0;
    vec2 w = (ground > 0.5 && (type < 3.5 || type > 7.5)) ? vec2(wu, 0.86) : vec2(wu, wv);
    if (glassy > 0.5 && fvar >= 0.33 && fvar < 0.62) w = vec2(wu, wv);
    isWin = step(abs(f.x - 0.5), w.x * 0.5) * step(abs(f.y - 0.5), w.y * 0.5);
    // 像素足迹大于窗格时（远景），窗格与亮窗向平均值过渡：远景楼群呈均匀的光雾，而不是闪烁噪点
    vec2 footP = fwidth(vUv) / vec2(du, dv);
    farB = smoothstep(0.4, 2.2, max(footP.x, footP.y));
    isWinS = mix(isWin, w.x * w.y, farB);
    float mull = glassy > 0.5 ? (step(0.955, f.x) * 0.5 + step(0.965, f.y) * 0.5) * (fvar < 0.33 ? 1.0 : 0.4) * (1.0 - farB) : 0.0;
    vec3 glassCol = mix(vec3(0.05, 0.07, 0.09), vec3(0.18, 0.24, 0.3), param);
    if (glassy > 0.5) glassCol = mix(base * 0.55, vec3(0.16, 0.2, 0.26), 0.35 + 0.4 * seed);
    col = mix(base, glassCol, isWinS) * (1.0 - mull * 0.18);
    // 住宅横带（阳台板）
    if (type > 1.5 && type <= 2.5) col *= 1.0 - 0.12 * step(0.92, f.y) * (1.0 - isWin);
  }
  // 街面招牌 / 广告牌（商业类建筑，部分墙面，低层）
  float bbMask = 0.0; vec3 bbCol = vec3(0.0);
  float wallIdx = param * 255.0;
  bool commercial = (type > 0.5 && type <= 1.5) || (type > 2.5 && type <= 3.5) || (type > 7.5 && type <= 8.5);
  if (isRoof < 0.5 && commercial && wallIdx < 254.5) {
    float bs = hash12(vec2(seed * 91.0, wallIdx + 0.37));
    if (bs > 0.9) {
      float y0 = 9.0 + bs * 26.0;
      float inY = step(y0, vUv.y) * step(vUv.y, y0 + 4.5 + bs * 4.0);
      float fx = fract(vUv.x / 16.0);
      float inX = step(0.12, fx) * step(fx, 0.88);
      bbMask = inY * inX;
      float seg = floor(vUv.x / 16.0);
      vec2 g2 = vec2(vUv.x / 0.9, (vUv.y - y0) / 0.9);
      float glyph = step(0.42, hash12(floor(g2) + bs * 77.0));
      float ci = floor(hash12(vec2(seg + 3.0, seed)) * 6.0);
      vec3 bcol = ci < 0.5 ? vec3(1.0, 0.15, 0.1) : ci < 1.5 ? vec3(1.0, 0.75, 0.1) : ci < 2.5 ? vec3(0.1, 0.8, 1.0) : ci < 3.5 ? vec3(1.0, 0.2, 0.8) : ci < 4.5 ? vec3(0.3, 1.0, 0.4) : vec3(1.0, 1.0, 1.0);
      bbCol = mix(bcol * 0.3, vec3(1.0), glyph);
      col = mix(col, bbCol * 0.35, bbMask);
    }
  }
  // 光照（简化 PBR：太阳 + 半球 + 环境）
  float ndl = max(dot(n, uSunDir), 0.0);
  float skyW = n.y * 0.5 + 0.5;
  vec3 sunCol = vec3(1.0, 0.9, 0.78) * (1.0 - uNight) * 2.6;
  vec3 skyCol = mix(vec3(0.55, 0.66, 0.82), vec3(0.07, 0.09, 0.16), uNight);
  vec3 gndCol = mix(vec3(0.24, 0.235, 0.22), vec3(0.22, 0.15, 0.09), uNight);
  vec3 irr = mix(gndCol, skyCol, skyW) * (0.6 - 0.18 * uNight) + vec3(1.0, 0.72, 0.45) * uNight * 0.04;
  irr += vec3(1.0, 0.5, 0.42) * uDusk * max(dot(n, normalize(vec3(uSunDir.x, 0.22, uSunDir.z))), 0.0) * 0.12;
  float diff = 0.42 + 0.58 * ndl;
  vec3 outc = col * (irr + sunCol * ndl) * diff;
  // 玻璃反射天空（用法线朝向近似天空色）
  float fres = pow(1.0 - max(dot(n, normalize(cameraPosition - vWPos)), 0.0), 4.0);
  vec3 refl = mix(vec3(0.55, 0.66, 0.85), vec3(0.06, 0.08, 0.14), uNight) * (1.0 - uDusk * 0.3);
  refl += vec3(1.0, 0.5, 0.4) * uDusk * 0.2 * max(dot(n, normalize(vec3(uSunDir.x, 0.15, uSunDir.z))), 0.0);
  outc += refl * (glassy * (0.1 + 0.25 * fres) + isWinS * (0.08 + 0.3 * fres));
  // 夜间发光
  vec3 emis = vec3(0.0);
  emis += bbCol * bbMask * (0.3 + 2.2 * uNight);
  if (isRoof < 0.5 && isWinS > 0.001) {
    float r = hash12(cell + seed * 173.0);
    float lit = step(1.0 - litR * 0.9, r);
    float floorOn = step(0.18, hash12(vec2(cell.y, seed * 37.0)));
    float bld = step(0.12, hash12(vec2(seed, 0.5)));
    vec3 warm = vec3(1.0, 0.74, 0.5), cool = vec3(0.85, 0.92, 1.0);
    float coolBias = glassy > 0.5 ? 0.3 : 0.65;
    vec3 wc = mix(warm, cool, step(coolBias, hash12(cell * 1.31 + seed)));
    wc = mix(wc, vec3(0.8, 1.0, 0.9), step(0.93, hash12(cell * 2.17 + seed)));
    float flick = 0.9 + 0.1 * sin(uTime * 3.0 + r * 50.0);
    // 远景：用该楼亮窗比例的平均值代替逐窗随机（略加亮：远处的城市应是一片灯海）
    vec3 litAvg = mix(warm, cool, 1.0 - coolBias) * (litR * 0.9 * 0.82 * 0.88) * 2.3;
    vec3 litC = mix(wc * (lit * floorOn * bld), litAvg, farB);
    emis += litC * isWinS * uNight * (glassy > 0.5 ? 0.6 : 0.9) * flick * (ground > 0.5 ? 1.5 : 1.0);
  }
  if (isRoof < 0.5 && glassy > 0.5) { float fl = step(0.6, hash12(vec2(cell.y, seed * 7.0))); emis += vec3(0.85, 0.9, 1.0) * fl * 0.1 * uNight * (1.0 - isWinS * 0.5); }
  float lm = texture2D(uLightTex, (vWPos.xz - uLightMeta.xy) * uLightMeta.zw).r;
  emis += vec3(1.0, 0.72, 0.42) * uNight * lm * exp(-max(0.0, vWPos.y - 4.0) / 22.0) * 0.18 * (isRoof > 0.5 ? 0.3 : (0.5 + 0.5 * abs(n.y)));
  if (uShow > 0.001 && isRoof < 0.5 && glassy > 0.5) { float wv = sin(vWPos.x * 0.011 - uShowT * 2.2 + vWPos.z * 0.006); vec3 sc = 0.5 + 0.5 * cos(6.2831 * (wv + vec3(0.0, 0.33, 0.67)) + uShowT); emis += sc * uShow * 0.16 * (0.3 + 0.7 * abs(n.y)); }
  gl_FragColor = vec4(outc + emis, 1.0);
}`;

export function buildBuildings(buf, meta) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const n = dv.getUint32(0, true), ni = dv.getUint32(4, true), nb = dv.getUint32(8, true), ver = dv.getUint32(12, true);
  const base = buf.byteOffset; let o = 16; const a4 = (v) => (v % 4 ? v + 4 - (v % 4) : v);   // 每段 4 字节对齐（与 process-osm 的 pad4 对应）
  if (ver === 2) {
    const origins = new Int32Array(buf.buffer, base + o, nb * 3); o = a4(o + nb * 12);
    const p16 = new Int16Array(buf.buffer, base + o, n * 3); o = a4(o + n * 6);
    const nrm = new Int8Array(buf.buffer, base + o, n * 3); o = a4(o + n * 3);
    const u16 = new Uint16Array(buf.buffer, base + o, n * 2); o = a4(o + n * 4);
    const info = new Uint8Array(buf.buffer, base + o, n * 4); o = a4(o + n * 4);
    const col = new Uint8Array(buf.buffer, base + o, n * 4); o = a4(o + n * 4);
    const idx = new Uint32Array(buf.buffer, base + o, ni);
    const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    for (let b = 0; b < nb; b++) { const v0 = meta[b].v, v1 = b + 1 < nb ? meta[b + 1].v : n; const ox = origins[b * 3] / 100, oy = origins[b * 3 + 1] / 100, oz = origins[b * 3 + 2] / 100;
      for (let k = v0; k < v1; k++) { pos[k * 3] = ox + p16[k * 3] / 100; pos[k * 3 + 1] = oy + p16[k * 3 + 1] / 50; pos[k * 3 + 2] = oz + p16[k * 3 + 2] / 100; uv[k * 2] = u16[k * 2] / 50; uv[k * 2 + 1] = u16[k * 2 + 1] / 50; } }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3, true));
    g.setAttribute('aUv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('aInfo', new THREE.BufferAttribute(info, 4, true));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 4, true));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    return finishBuildings(g, ni, pos, idx);
  }
  throw new Error('unsupported buildings.bin version ' + ver);
}
function finishBuildings(g, ni, pos, idx) {
  const mat = new THREE.ShaderMaterial({ uniforms: Object.assign({}, THREE.UniformsLib.fog, { uTime: U.uTime, uNight: U.uNight, uDusk: U.uDusk, uSunDir: U.uSunDir, uLightTex: U.uLightTex, uLightMeta: U.uLightMeta, uShow: U.uShow, uShowT: U.uShowT }), vertexShader: B_VERT, fragmentShader: '#include <fog_pars_fragment>\n' + B_FRAG.replace('gl_FragColor = vec4(outc + emis, 1.0);', 'gl_FragColor = vec4(outc + emis, 1.0);\n#include <fog_fragment>'), fog: true });
  // 雾需要 fogDepth varying：在顶点着色器补充
  mat.vertexShader = B_VERT.replace('void main()', '#include <fog_pars_vertex>\nvoid main()').replace('gl_Position = projectionMatrix * viewMatrix * wp; }', 'gl_Position = projectionMatrix * viewMatrix * wp;\n#include <fog_vertex>\n}');
  mat.vertexShader = mat.vertexShader.replace('vec4 wp = modelMatrix', 'vec4 mvPosition = vec4(0.0); vec4 wp = modelMatrix');
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.name = 'buildings';
  return { mesh, triCount: ni / 3, pos, idx };
}

// 根据三角形号查建筑索引（meta[i].s 为起始三角号，单调递增）
export function buildingAtTriangle(meta, tri) { let lo = 0, hi = meta.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (meta[mid].s <= tri) lo = mid; else hi = mid - 1; } return lo; }

// 高楼顶航空障碍灯
export function buildAviationLights(pos, idx, meta, minH = 110) {
  const n = pos.length / 3, ni = idx.length;
  const pts = [];
  for (let i = 0; i < meta.length; i++) { if (meta[i].h < minH) continue; const s = meta[i].s, e = i + 1 < meta.length ? meta[i + 1].s : ni / 3; let best = -1, by = -1e9, bx = 0, bz = 0;
    for (let t = s; t < e; t++) { const v = idx[t * 3] * 3; const y = pos[v + 1]; if (y > by) { by = y; bx = pos[v]; bz = pos[v + 2]; best = v; } }
    if (best >= 0) pts.push(bx, by + 1.5, bz); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3));
  const m = new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uNight: U.uNight }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uTime; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(260.0 / -mv.z, 2.0, 10.0); }`,
    fragmentShader: `uniform float uTime; uniform float uNight; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; float blink = smoothstep(0.3, 0.6, sin(uTime * 2.2) * 0.5 + 0.5); float a = smoothstep(0.5, 0.1, d); gl_FragColor = vec4(vec3(1.0, 0.08, 0.04) * (0.3 + 3.5 * blink) * (0.3 + 0.7 * uNight), a); }` });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.raycast = () => {}; p.name = 'aviation'; return p;
}

// ---------------------------------------------------------------- 道路
const ROAD_WIDTH = [26, 20, 16, 13, 11, 8, 7, 5.5, 6, 5, 9, 9, 8, 7.5, 7];
const R_VERT = `attribute vec2 aR; attribute float aV; varying vec2 vR; varying float vV; varying vec3 vWPos;
#include <fog_pars_vertex>
void main() { vR = aR; vV = aV; vec4 wp = modelMatrix * vec4(position, 1.0); vWPos = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`;
const R_FRAG = `varying vec2 vR; varying float vV; varying vec3 vWPos;
#include <common>
${SHARED_GLSL}
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main() {
  float u = abs(vR.x); float cls = vR.y;
  float ped = step(7.5, cls) * step(cls, 8.5);
  vec3 asphalt = vec3(0.12, 0.12, 0.125) * (0.9 + 0.2 * hash12(vec2(floor(vV / 6.0), floor(vR.x * 2.0))));
  vec3 pave = vec3(0.5, 0.47, 0.42);
  float sidewalk = ped > 0.5 ? 0.0 : step(0.84, u);
  vec3 col = mix(mix(asphalt, pave, ped), vec3(0.27, 0.265, 0.25), sidewalk);
  float dash = step(0.5, fract(vV / 9.0));
  float center = (u < 0.035) ? dash : 0.0;
  if (cls < 2.5) { center = u < 0.03 ? 1.0 : 0.0; float lane = (abs(abs(u) - 0.34) < 0.018 || abs(abs(u) - 0.68) < 0.018) ? dash : 0.0; center = max(center, lane); }
  col = mix(col, vec3(0.85, 0.85, 0.8), center * (1.0 - sidewalk) * (1.0 - ped));
  if (ped > 0.5) col *= 0.92 + 0.16 * hash12(floor(vWPos.xz * 0.5));
  float ndl = max(uSunDir.y, 0.0);
  vec3 irr = mix(mix(vec3(0.24, 0.235, 0.22), vec3(0.22, 0.15, 0.09), uNight), mix(vec3(0.55, 0.66, 0.82), vec3(0.07, 0.09, 0.16), uNight), 0.6) * 0.5 + vec3(1.0, 0.9, 0.78) * ndl * (1.0 - uNight) * 1.7;
  irr += vec3(1.0, 0.55, 0.3) * uDusk * 0.3;
  vec3 outc = col * irr;
  float litI = cls < 2.5 ? 1.0 : cls < 6.5 ? 0.8 : cls < 7.5 ? 0.55 : ped > 0.5 ? 0.5 : 0.35;
  float lm = texture2D(uLightTex, (vWPos.xz - uLightMeta.xy) * uLightMeta.zw).r;
  outc += vec3(1.0, 0.74, 0.45) * uNight * (litI * 0.26 + lm * 0.1);
  gl_FragColor = vec4(outc, 1.0);
#include <fog_fragment>
}`;
export function buildRoads(city, heightAt) {
  const pos = [], r = [], v = [], idx = []; let vc = 0;
  const tmpA = new THREE.Vector2(), tmpB = new THREE.Vector2();
  const add = (pts, cls, elev, deckH) => {
    const w = ROAD_WIDTH[cls] ?? 6; const hw = w / 2;
    const n = pts.length; if (n < 2) return;
    const offs = [];
    for (let i = 0; i < n; i++) {
      const p = pts[i]; const p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(n - 1, i + 1)];
      let dx = p1[0] - p0[0], dz = p1[1] - p0[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      let nx = -dz, nz = dx; // 左法线
      if (i > 0 && i < n - 1) { const ax = pts[i][0] - p0[0], az = pts[i][1] - p0[1], bx = p1[0] - pts[i][0], bz = p1[1] - pts[i][1]; const al = Math.hypot(ax, az) || 1, bl = Math.hypot(bx, bz) || 1; const n1x = -(az / al), n1z = ax / al, n2x = -(bz / bl), n2z = bx / bl; let mx = n1x + n2x, mz = n1z + n2z; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml; const cosH = Math.max(0.3, mx * n2x + mz * n2z); nx = mx / cosH; nz = mz / cosH; }
      offs.push([nx * hw, nz * hw]);
    }
    let dist = 0;
    for (let i = 0; i < n; i++) {
      const p = pts[i]; const o = offs[i]; if (i > 0) dist += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
      const g = heightAt(p[0], p[1]); const y = deckH ?? (elev ? Math.max(g + 7.5, 13) : g + 0.3);   // 跨海高架桥面至少高出水面 13 m
      pos.push(p[0] - o[0], y, p[1] - o[1], p[0] + o[0], y, p[1] + o[1]); r.push(-1, cls, 1, cls); v.push(dist, dist);
      if (i > 0) { const a = vc + (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    vc += n * 2;
  };
  for (const rd of city.roads) add(rd.p, rd.c, rd.b, /Stonecutters|昂船洲/i.test(rd.n + rd.e) ? 53 : null);   // 昂船洲大桥桥面高约 53 m
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('aR', new THREE.BufferAttribute(new Float32Array(r), 2)); g.setAttribute('aV', new THREE.BufferAttribute(new Float32Array(v), 1));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1)); g.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({ uniforms: Object.assign({}, THREE.UniformsLib.fog, { uTime: U.uTime, uNight: U.uNight, uDusk: U.uDusk, uSunDir: U.uSunDir, uLightTex: U.uLightTex, uLightMeta: U.uLightMeta }), vertexShader: R_VERT, fragmentShader: '#include <fog_pars_fragment>\n' + R_FRAG, fog: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.name = 'roads'; mesh.raycast = () => {};
  return mesh;
}

// ---------------------------------------------------------------- 行人天桥（高架步道 + 栏杆 + 桥墩）
export function buildFootbridges(list, heightAt, matDeck, matRail, matPier) {
  const group = new THREE.Group(); group.name = 'footbridges';
  const deckP = [], deckI = [], railP = [], railI = [], pierP = [], pierI = [];
  const pushQuad = (P, I, a, b, c, d) => { const base = P.length / 3; P.push(...a, ...b, ...c, ...a, ...c, ...d); I.push(base, base + 1, base + 2, base + 3, base + 4, base + 5); };
  const addBox = (P, I, cx, cy, cz, w, h, d) => { const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2, z0 = cz - d / 2, z1 = cz + d / 2; const base = P.length / 3;
    P.push(x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1, z0, x1, y0, z1, x0, y0, z1, x0, y1, z1, x1, y1, z1, x0, y1, z0, x1, y1, z0, x1, y1, z1, x0, y1, z1, x0, y0, z1, x1, y0, z1, x1, y0, z0, x0, y0, z0);
    I.push(base, base + 1, base + 2, base, base + 2, base + 3, base + 4, base + 5, base + 6, base + 4, base + 6, base + 7, base + 8, base + 9, base + 10, base + 8, base + 10, base + 11, base + 12, base + 13, base + 14, base + 12, base + 14, base + 15); };
  for (const w of list) {
    const pts = w.p; if (pts.length < 2) continue;
    const lift = 6.5 + 4 * Math.max(0, (w.layer || 1) - 1);
    let dist = 0;
    const ys = pts.map(([x, z]) => heightAt(x, z) + lift);
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1]; const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 0.3) continue;
      const nx = -dz / l, nz = dx / l; const hw = 2.2;
      const ax0 = a[0] - nx * hw, az0 = a[1] - nz * hw, ax1 = a[0] + nx * hw, az1 = a[1] + nz * hw, bx0 = b[0] - nx * hw, bz0 = b[1] - nz * hw, bx1 = b[0] + nx * hw, bz1 = b[1] + nz * hw;
      const ya = ys[i], yb = ys[i + 1];
      // 桥面板（厚 0.8）
      pushQuad(deckP, deckI, [ax0, ya, az0], [bx0, yb, bz0], [bx1, yb, bz1], [ax1, ya, az1]);
      pushQuad(deckP, deckI, [ax0, ya - 0.8, az0], [bx0, yb - 0.8, bz0], [bx0, yb, bz0], [ax0, ya, az0]);
      pushQuad(deckP, deckI, [ax1, ya - 0.8, az1], [bx1, yb - 0.8, bz1], [bx1, yb, bz1], [ax1, ya, az1]);
      pushQuad(deckP, deckI, [ax0, ya - 0.8, az0], [bx0, yb - 0.8, bz0], [bx1, yb - 0.8, bz1], [ax1, ya - 0.8, az1]);
      // 栏杆（两侧，高 1.2）
      for (const s of [-1, 1]) { const o = s * (hw - 0.1); const p0 = [a[0] + nx * o, a[1] + nz * o], p1 = [b[0] + nx * o, b[1] + nz * o];
        pushQuad(railP, railI, [p0[0], ya + 1.2, p0[1]], [p1[0], yb + 1.2, p1[1]], [p1[0], yb + 1.0, p1[1]], [p0[0], ya + 1.0, p0[1]]);
        pushQuad(railP, railI, [p0[0], ya + 0.5, p0[1]], [p1[0], yb + 0.5, p1[1]], [p1[0], yb + 0.4, p1[1]], [p0[0], ya + 0.4, p0[1]]); }
      // 桥墩
      const n = Math.max(1, Math.round(l / 26));
      for (let k = 0; k <= n; k++) { if (k === 0 && i > 0) continue; const t = k / n; const x = a[0] + dx * t, z = a[1] + dz * t, y = ya + (yb - ya) * t; const g = heightAt(x, z); addBox(pierP, pierI, x, (g + y - 0.8) / 2, z, 1.0, Math.max(1, y - 0.8 - g), 1.0); }
    }
  }
  const mk = (P, I, mat, n) => { if (!I.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; m.raycast = () => {}; return m; };
  const d = mk(deckP, deckI, matDeck), r = mk(railP, railI, matRail), p = mk(pierP, pierI, matPier);
  if (d) group.add(d); if (r) group.add(r); if (p) group.add(p);
  return group;
}

// ---------------------------------------------------------------- 码头平台
export function buildPiers(city, heightAt, mat) {
  const group = new THREE.Group(); group.name = 'piers';
  for (const p of city.piers) {
    let ring;
    if (p.a) ring = p.r; else { const hw = (p.w || 12) / 2; const pts = p.r; const L = [], R = []; for (let i = 0; i < pts.length; i++) { const p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(pts.length - 1, i + 1)]; let dx = p1[0] - p0[0], dz = p1[1] - p0[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; L.push([pts[i][0] - -dz * hw, pts[i][1] - dx * hw]); R.push([pts[i][0] + -dz * hw, pts[i][1] + dx * hw]); } ring = L.concat(R.reverse()); }
    const top = heightAt(ring[0][0], ring[0][1]) + 0.3;
    const shape = new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, z)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: 7, bevelEnabled: false }); g.rotateX(Math.PI / 2); g.translate(0, top, 0);
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; group.add(m);
  }
  return group;
}
