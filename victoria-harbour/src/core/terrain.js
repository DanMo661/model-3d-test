// 地形（山体 + 平地）、精确海岸带、海堤。
import * as THREE from 'three';
import { U, SHARED_GLSL } from './env.js';
import { hash32 } from './geo.js';

const GROUND_VERT = `attribute float aLit; attribute vec3 aCol; varying vec3 vWPos; varying float vLit; varying vec3 vWNrm; varying vec3 vCol;
#include <fog_pars_vertex>
void main() { vLit = aLit; vCol = aCol; vWNrm = normalize(mat3(modelMatrix) * normal); vec4 wp = modelMatrix * vec4(position, 1.0); vWPos = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`;
const GROUND_FRAG = `
varying vec3 vWPos; varying float vLit; varying vec3 vWNrm; varying vec3 vCol;
#include <fog_pars_fragment>
${SHARED_GLSL}
float h21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec3 c0 = vCol;
  // 地表细节噪声（两层；高频层随像素足迹增大而淡出，避免远处闪烁）
  float foot = fwidth(vWPos.x) + fwidth(vWPos.z);
  float hf = 1.0 - smoothstep(0.4, 2.5, foot);
  float nz = vnoise(vWPos.xz * 0.045) * 0.6 + mix(0.5, vnoise(vWPos.xz * 0.6), hf) * 0.4;
  c0 *= 0.74 + 0.5 * nz;
  vec3 n = normalize(vWNrm); if (!gl_FrontFacing) n = -n;
  // 漫反射：太阳 + 半球 + 环境（简化：用 hemisphere 近似）
  float ndl = max(dot(n, uSunDir), 0.0);
  vec3 sunCol = vec3(1.0, 0.92, 0.8) * (1.0 - uNight) * 1.6;
  vec3 skyCol = mix(vec3(0.55, 0.65, 0.8), vec3(0.08, 0.1, 0.18), uNight) * 1.0;
  vec3 groundCol = mix(vec3(0.24, 0.235, 0.22), vec3(0.2, 0.14, 0.08), uNight);
  float hemi = n.y * 0.5 + 0.5;
  vec3 amb = mix(groundCol, skyCol, hemi) * 0.5 + vec3(1.0, 0.72, 0.45) * uNight * 0.06;
  vec3 col = c0 * (amb + sunCol * ndl * (1.0 - uNight * 0.85) + vec3(1.0, 0.55, 0.42) * uDusk * max(dot(n, normalize(vec3(uSunDir.x, 0.25, uSunDir.z))), 0.0) * 0.12);
  float lm = texture2D(uLightTex, (vWPos.xz - uLightMeta.xy) * uLightMeta.zw).r;
  col += vec3(1.0, 0.72, 0.42) * uNight * lm * vLit * 0.1;
  gl_FragColor = vec4(col, 1.0);
#include <fog_fragment>
}`;
const groundUniforms = () => Object.assign({}, THREE.UniformsLib.fog, { uTime: U.uTime, uNight: U.uNight, uDusk: U.uDusk, uSunDir: U.uSunDir, uLightTex: U.uLightTex, uLightMeta: U.uLightMeta });
export function terrainMaterial() { return new THREE.ShaderMaterial({ uniforms: groundUniforms(), vertexShader: GROUND_VERT, fragmentShader: GROUND_FRAG, fog: true }); }

const colUrban = new THREE.Color(0x34332f), colPark = new THREE.Color(0x3a5a24), colWood = new THREE.Color(0x1e3214), colRock = new THREE.Color(0x55524a), colWater = new THREE.Color(0x1e3332), colForestHigh = new THREE.Color(0x263d18);
const tmpC = new THREE.Color();
export function groundColor(code, h, slope, r, out) {
  if (code === 3) out.copy(colWater);
  else if (code === 1) out.copy(colPark);
  else if (code === 2) out.copy(colWood).lerp(colForestHigh, THREE.MathUtils.clamp(h / 500, 0, 1));
  else out.copy(h > 60 ? colForestHigh : colUrban);
  // 香港的山坡大都被树林覆盖，只有很陡的壁面才露出岩石
  if (slope > 1.15 && code !== 0) out.lerp(colRock, THREE.MathUtils.clamp((slope - 1.15) * 1.4, 0, 1));
  const v = 0.86 + 0.28 * r; out.multiplyScalar(v);
  return out;
}

export function buildTerrain(meta, buf) {
  const { nx, ny, x0, z0, dx, dz } = meta;
  const n = nx * ny; const h16 = new Int16Array(buf.buffer, buf.byteOffset, n); const use = new Uint8Array(buf.buffer, buf.byteOffset + n * 2, n);
  const H = (c, r) => h16[r * nx + c] * 0.1;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), lit = new Float32Array(n);
  for (let r = 0; r < ny; r++) for (let c = 0; c < nx; c++) {
    const i = r * nx + c; const h = H(c, r);
    pos[i * 3] = x0 + c * dx; pos[i * 3 + 1] = h; pos[i * 3 + 2] = z0 + r * dz;
    // 坡度
    const hx = H(Math.min(nx - 1, c + 1), r) - H(Math.max(0, c - 1), r), hz = H(c, Math.min(ny - 1, r + 1)) - H(c, Math.max(0, r - 1));
    const slope = Math.hypot(hx / (2 * dx), hz / (2 * dz));
    const rnd = hash32(i * 7 + 3), rnd2 = hash32((i * 31) | 0);
    groundColor(use[i], h, slope, rnd, tmpC); col[i * 3] = tmpC.r; col[i * 3 + 1] = tmpC.g; col[i * 3 + 2] = tmpC.b;
    lit[i] = (use[i] === 0 && h < 60) ? 1 : (use[i] === 1 ? 0.35 : 0.0);
    if (rnd2 > 0.985 && use[i] === 2) { col[i * 3] *= 0.8; col[i * 3 + 1] *= 0.85; }
  }
  const idx = [];
  for (let r = 0; r < ny - 1; r++) for (let c = 0; c < nx - 1; c++) {
    const a = r * nx + c, b = a + 1, d = a + nx, e = d + 1;
    const sea = h16[a] <= -50 && h16[b] <= -50 && h16[d] <= -50 && h16[e] <= -50;
    if (sea) continue;
    // 两三角：按对角线选择使网格更平滑
    if (Math.abs(h16[a] - h16[e]) < Math.abs(h16[b] - h16[d])) idx.push(a, d, b, b, d, e); else idx.push(a, d, e, a, e, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(computeNormals(pos, idx, n), 3));
  g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aLit', new THREE.BufferAttribute(lit, 1));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
  const mesh = new THREE.Mesh(g, terrainMaterial()); mesh.receiveShadow = true; mesh.castShadow = false; mesh.frustumCulled = false; mesh.name = 'terrain';
  return mesh;
}
function computeNormals(pos, idx, n) {
  const nrm = new Float32Array(n * 3);
  for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    nrm[a] += nx; nrm[a + 1] += ny; nrm[a + 2] += nz; nrm[b] += nx; nrm[b + 1] += ny; nrm[b + 2] += nz; nrm[c] += nx; nrm[c + 1] += ny; nrm[c + 2] += nz; }
  for (let i = 0; i < n; i++) { const l = Math.hypot(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]) || 1; nrm[i * 3] /= l; nrm[i * 3 + 1] /= l; nrm[i * 3 + 2] /= l; }
  return nrm;
}

// 海岸带：coast.bin = [top][wall][skirt]，每块 header(8) + pos f32×3 + idx u32
export function buildCoast(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength); let o = 0;
  const read = () => { const nf = dv.getUint32(o, true), ni = dv.getUint32(o + 4, true); o += 8; const pos = new Float32Array(buf.buffer, buf.byteOffset + o, nf); o += nf * 4; const idx = new Uint32Array(buf.buffer, buf.byteOffset + o, ni); o += ni * 4; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals(); return g; };
  const top = read(), wall = read(), skirt = read();
  // 地面块：混凝土/铺装颜色，受路灯光晕
  const n = top.attributes.position.count; const col = new Float32Array(n * 3), lit = new Float32Array(n).fill(1.0);
  for (let i = 0; i < n; i++) { const r = hash32(i * 13 + 1); tmpC.set(0x4a4843).multiplyScalar(0.85 + 0.3 * r); col[i * 3] = tmpC.r; col[i * 3 + 1] = tmpC.g; col[i * 3 + 2] = tmpC.b; }
  top.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); top.setAttribute('aLit', new THREE.BufferAttribute(lit, 1));
  const topMesh = new THREE.Mesh(top, terrainMaterial()); topMesh.receiveShadow = true; topMesh.frustumCulled = false; topMesh.name = 'coastTop';
  const wallMat = new THREE.ShaderMaterial({
    uniforms: groundUniforms(), fog: true, side: THREE.DoubleSide,
    vertexShader: GROUND_VERT, fragmentShader: GROUND_FRAG.replace('vec3 c0 = vCol;', 'vec3 c0 = mix(vec3(0.08, 0.1, 0.06), vec3(0.42, 0.4, 0.36), smoothstep(0.3, 2.2, vWPos.y)); if (vWPos.y < 0.1) c0 = vec3(0.05, 0.06, 0.05); c0 *= 0.9 + 0.2 * fract(sin(dot(floor(vWPos.xz * 0.8), vec2(12.9, 78.2))) * 43758.5);'),
  });
  const wallMesh = new THREE.Mesh(wall, wallMat); wallMesh.frustumCulled = false; wallMesh.name = 'coastWall';
  const skirtMesh = new THREE.Mesh(skirt, wallMat); skirtMesh.frustumCulled = false;
  const litW = new Float32Array(wall.attributes.position.count + skirt.attributes.position.count); wall.setAttribute('aLit', new THREE.BufferAttribute(litW.subarray(0, wall.attributes.position.count), 1)); skirt.setAttribute('aLit', new THREE.BufferAttribute(litW.subarray(wall.attributes.position.count), 1));
  return { top: topMesh, wall: wallMesh, skirt: skirtMesh };
}
