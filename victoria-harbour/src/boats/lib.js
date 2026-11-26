// 船只公共工具：船体放样、几何拼装、材质缓存、航行灯、尾流、随波起伏。依赖 three 与核心材质工具。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { std, paint, metal, U } from '../core/mats.js';

/* ---------------------------------------------------------------- 船体放样
 * stations: 沿船长排列的 x 坐标（-L/2 → +L/2，+x 为船首方向）
 * hb(x) 半宽、yKeel(x) 龙骨高、yTop(x) 舷顶高；profile: [[tY, tB], …] 从龙骨(0)到舷顶(1) 的型线点（tB 为半宽比例）
 * 返回带 position/uv/index 的 BufferGeometry（左右两舷 + 甲板盖 + 可选艉封板），法线自动计算。
 */
export function hullLoft({ L, hb, yKeel, yTop, profile, stations, rake = 0, xm = 0, cap = true, transom = false, uFn = null }) {
  const pos = [], uvs = [], idx = []; const P = profile.length;
  const rakeAt = (x) => { const s = Math.max(0, Math.abs(x) - xm) / Math.max(1e-6, L / 2 - xm); return rake * s * s; };
  const push = (x, y, z, u, v) => { pos.push(x, y, z); uvs.push(u, v); return pos.length / 3 - 1; };
  // 两舷：先左舷(+z) 后右舷(-z)
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (const x of stations) { const w = hb(x), yk = yKeel(x), yt = yTop(x), rk = rakeAt(x); const u = uFn ? uFn(x, side) : (side > 0 ? (x + L / 2) / L : 1 - (x + L / 2) / L);
      for (const [tY, tB] of profile) push(x + rk * tY, yk + tY * (yt - yk), side * tB * w, u, tY); }
    for (let i = 0; i < stations.length - 1; i++) for (let j = 0; j < P - 1; j++) {
      const a = base + i * P + j, b = base + (i + 1) * P + j, c = base + (i + 1) * P + j + 1, d = base + i * P + j + 1;
      if (side > 0) idx.push(a, b, d, b, c, d); else idx.push(a, d, b, b, d, c);
    }
  }
  // 甲板盖
  if (cap) {
    const base = pos.length / 3; const rows = stations.length;
    for (const x of stations) { const w = hb(x), yt = yTop(x), rk = rakeAt(x); push(x + rk, yt, w, (x + L / 2) / L, 1); push(x + rk, yt, -w, (x + L / 2) / L, 0); }
    for (let i = 0; i < rows - 1; i++) { const a = base + i * 2, b = base + (i + 1) * 2, c = base + (i + 1) * 2 + 1, d = base + i * 2 + 1; idx.push(a, b, d, b, c, d); }
  }
  // 艉封板
  if (transom) {
    const base = pos.length / 3; const x = stations[0]; const w = hb(x), yk = yKeel(x), yt = yTop(x), rk = rakeAt(x);
    for (const [tY, tB] of profile) push(x + rk * tY, yk + tY * (yt - yk), tB * w, tB, tY);
    for (const [tY, tB] of profile) push(x + rk * tY, yk + tY * (yt - yk), -tB * w, -tB, tY);
    for (let j = 0; j < P - 1; j++) { const a = base + j, b = base + j + 1, c = base + P + j + 1, d = base + P + j; idx.push(a, b, d, b, c, d); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}

// 沿 x 分布的站位：中体等距 + 两端加密
export function stations(L, midHalf, midStep, endCount = 7) {
  const xs = []; const n = Math.max(1, Math.round(midHalf / midStep)); for (let i = -n; i <= n; i++) xs.push((i / n) * midHalf);
  for (let k = 1; k <= endCount; k++) { const t = 1 - Math.pow(1 - k / endCount, 1.6); const dx = midHalf + (L / 2 - midHalf) * t * 0.999; xs.push(dx, -dx); }
  return [...new Set(xs.map((v) => +v.toFixed(4)))].sort((a, b) => a - b);
}

// 竖向带状放样：沿 x 的半宽 zFn(x)，从 y0 到 y1（两舷）；可附带窗带等
export function band(xs, zFn, y0, y1, { side = 0, uFn = null, L = 1 } = {}) {
  const pos = [], uvs = [], idx = [];
  for (const s of (side === 0 ? [1, -1] : [side])) { const base = pos.length / 3;
    for (const x of xs) { const z = s * zFn(x); const u = uFn ? uFn(x, s) : (x + L / 2) / L; pos.push(x, y0, z, x, y1, z); uvs.push(u, 0, u, 1); }
    for (let i = 0; i < xs.length - 1; i++) { const a = base + i * 2, b = base + (i + 1) * 2, c = base + (i + 1) * 2 + 1, d = base + i * 2 + 1; if (s > 0) idx.push(a, b, d, b, c, d); else idx.push(a, d, b, b, d, c); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/* ---------------------------------------------------------------- 几何拼装 */
export class Parts {
  constructor() { this.map = new Map(); }
  add(mat, geom, { p = [0, 0, 0], r = [0, 0, 0], s = null } = {}) {
    const g = geom.clone(); if (s) g.scale(s[0], s[1], s[2]); if (r[0]) g.rotateX(r[0]); if (r[1]) g.rotateY(r[1]); if (r[2]) g.rotateZ(r[2]); g.translate(p[0], p[1], p[2]);
    if (!this.map.has(mat)) this.map.set(mat, []); this.map.get(mat).push(g); return this;
  }
  addMesh(m) { if (!this.map.has(m.material)) this.map.set(m.material, []); m.updateMatrix(); const g = m.geometry.clone().applyMatrix4(m.matrix); this.map.get(m.material).push(g); return this; }
  // 合并同材质几何 → Mesh 列表
  build(shadow = true) {
    const out = [];
    for (const [mat, list] of this.map) {
      let g; try { g = list.length === 1 ? list[0] : mergeGeometries(list, false); } catch (e) { console.warn('merge failed', e); g = list[0]; }
      if (!g) continue; const m = new THREE.Mesh(g, mat); m.castShadow = shadow; m.receiveShadow = shadow; out.push(m);
    }
    return out;
  }
}
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (rt, rb, h, seg = 10, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
export const torus = (r, t, rs = 6, ts = 14) => new THREE.TorusGeometry(r, t, rs, ts);
export const plane = (w, h) => new THREE.PlaneGeometry(w, h);
// 两点间的细杆（桅杆支索、拖缆等）
export function strut(a, b, r, seg = 5) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b); const d = new THREE.Vector3().subVectors(B, A); const len = d.length();
  const g = new THREE.CylinderGeometry(r, r, len, seg); g.translate(0, len / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()); g.applyQuaternion(q); g.translate(A.x, A.y, A.z); return g;
}
// 闭合剖面放样（屋顶、船体等）：section(x) → [[y,z],…] 闭合环（逆时针），沿 xs 放样并封端
export function loftClosed(xs, section, { capStart = true, capEnd = true } = {}) {
  const pos = [], uvs = [], idx = []; const n = section(xs[0]).length;
  for (const x of xs) { const sec = section(x); for (let j = 0; j < n; j++) { pos.push(x, sec[j][0], sec[j][1]); uvs.push((x - xs[0]) / (xs[xs.length - 1] - xs[0]), j / n); } }
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n, c = (i + 1) * n + (j + 1) % n, d = (i + 1) * n + j; idx.push(a, b, d, b, c, d); }
  const capAt = (i, flip) => { const base = pos.length / 3; const x = xs[i]; const sec = section(x); for (const [y, z] of sec) { pos.push(x, y, z); uvs.push(0.5, 0.5); } let cy = 0, cz = 0; for (const [y, z] of sec) { cy += y / n; cz += z / n; } pos.push(x, cy, cz); uvs.push(0.5, 0.5); for (let j = 0; j < n; j++) { if (flip) idx.push(base + j, base + (j + 1) % n, base + n); else idx.push(base + j, base + n, base + (j + 1) % n); } };
  if (capStart) capAt(0, true); if (capEnd) capAt(xs.length - 1, false);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// 平面多边形板（甲板等）：outline [[x,z],…]，y 高度
export function slab(outline, y, up = true) {
  const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, up ? -z : z))); const g = new THREE.ShapeGeometry(shape);
  g.rotateX(up ? -Math.PI / 2 : Math.PI / 2); g.translate(0, y, 0); return g;
}

// 材质缓存（所有船只共享）
export const M = {
  white: paint(0xf2efe6), cream: paint(0xf3e7c9), black: std({ color: 0x141414, roughness: 0.85 }),
  steel: metal(0xb9bdc0, { roughness: 0.45 }), darkSteel: std({ color: 0x3a3d40, roughness: 0.6, metalness: 0.5 }),
  wood: std({ color: 0x5b3b22, roughness: 0.85 }), darkWood: std({ color: 0x3a2214, roughness: 0.8 }),
  tire: std({ color: 0x121212, roughness: 0.95 }), rope: std({ color: 0x8a7a5a, roughness: 0.95 }),
  red: paint(0xb4261e), blue: paint(0x1f4e9b), lightBlue: paint(0x2b9fd6), orange: paint(0xe07a1f),
  glass: std({ color: 0x1a262c, roughness: 0.15, metalness: 0.7, emissive: 0xffd9a6, emissiveIntensity: 1.3 }),
  glassCool: std({ color: 0x1a262c, roughness: 0.15, metalness: 0.7, emissive: 0xcfe4ff, emissiveIntensity: 1.1 }),
  warm: std({ color: 0xf0e9d8, emissive: 0xffe2b5, emissiveIntensity: 1.5 }),
  warmSoft: std({ color: 0xe8e0cc, emissive: 0xffd9a0, emissiveIntensity: 0.9 }),
};
export function glassy(color, emis, inten) { return std({ color, roughness: 0.15, metalness: 0.65, emissive: emis, emissiveIntensity: inten }); }

// 文字贴图条（透明背景），贴合到给定的 x 范围与舷侧
export function decal(text, { w = 1024, h = 128, color = '#ffffff', size = 84, font = 'bold', cn = false } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${font} ${size}px ${cn ? '"Microsoft YaHei","PingFang SC","Noto Sans SC",sans-serif' : 'Arial, Helvetica, sans-serif'}`;
  g.fillText(text, w / 2, h / 2 + 4);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6, metalness: 0, depthWrite: false, emissive: new THREE.Color(0xffffff), emissiveMap: tex, emissiveIntensity: 0 });
}

/* ---------------------------------------------------------------- 航行灯（共享材质，每帧按昼夜调整亮度） */
export const NL = {
  red: new THREE.MeshBasicMaterial({ color: 0xff2a2a, toneMapped: true }), green: new THREE.MeshBasicMaterial({ color: 0x2aff5a, toneMapped: true }),
  white: new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: true }), off: new THREE.MeshBasicMaterial({ color: 0x1a1a1a, toneMapped: true }),
  blue: new THREE.MeshBasicMaterial({ color: 0x2a5aff, toneMapped: true }), yellow: new THREE.MeshBasicMaterial({ color: 0xffb020, toneMapped: true }),
};
const _c = new THREE.Color();
export function updateNavLights(night) { const k = 0.25 + 3.2 * night; NL.red.color.setHex(0xff2a2a).multiplyScalar(k); NL.green.color.setHex(0x2aff5a).multiplyScalar(k); NL.white.color.setHex(0xffffff).multiplyScalar(k); NL.yellow.color.setHex(0xffb020).multiplyScalar(k); NL.off.color.setHex(0x151515); }
export const lightSphere = (r = 0.16) => new THREE.SphereGeometry(r, 8, 6);
// 创建航行灯组：positions: { red:[..], green:[..], white:[..], stern:[..] } 每项为 [x,y,z]；返回 set(dir) 以切换首尾
export function navLights(defs) {
  const g = new THREE.Group(); const meshes = { red: [], green: [], white: [], stern: [], blue: [] };
  for (const key of Object.keys(defs)) for (const p of defs[key]) { const m = new THREE.Mesh(lightSphere(key === 'blue' ? 0.2 : 0.15), NL.off); m.position.set(...p); g.add(m); meshes[key].push(m); }
  return { group: g, meshes };
}
// 按行进方向设置灯：moving=是否在航行；dirSign=+1 表示船首(+x)朝行进方向；doubleEnded 时两端都有边灯
export function applyNav(nav, { moving, sign = 1, doubleEnded = false, end = 0 }) {
  for (const m of nav.meshes.red) m.material = moving ? NL.red : NL.off;
  for (const m of nav.meshes.green) m.material = moving ? NL.green : NL.off;
  for (const m of nav.meshes.white) m.material = moving ? NL.white : (end ? NL.off : NL.white);
  for (const m of nav.meshes.stern) m.material = moving ? NL.white : NL.off;
}

/* ---------------------------------------------------------------- 尾流 */
let wakeTex = null;
function getWakeTex() {
  if (wakeTex) return wakeTex;
  const w = 256, h = 512; const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.clearRect(0, 0, w, h);
  // 中心湍流带
  const grad = g.createLinearGradient(0, 0, 0, h); grad.addColorStop(0, 'rgba(255,255,255,0.95)'); grad.addColorStop(0.5, 'rgba(255,255,255,0.45)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.beginPath(); g.moveTo(w * 0.36, 0); g.quadraticCurveTo(w * 0.5, h * 0.5, w * 0.5, h); g.lineTo(w * 0.5, h); g.quadraticCurveTo(w * 0.5, h * 0.5, w * 0.64, 0); g.closePath(); g.fill();
  // 凯尔文臂
  g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 10; g.lineCap = 'round';
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(w / 2 + s * 6, 0); g.quadraticCurveTo(w / 2 + s * w * 0.22, h * 0.35, w / 2 + s * w * 0.47, h * 0.92); g.stroke(); }
  // 气泡噪点
  for (let i = 0; i < 220; i++) { const x = w / 2 + (Math.random() - 0.5) * w * 0.9 * Math.random(); const y = Math.random() * h; const r = 1 + Math.random() * 3; g.fillStyle = `rgba(255,255,255,${(0.5 * (1 - y / h)).toFixed(2)})`; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); }
  wakeTex = new THREE.CanvasTexture(c); wakeTex.colorSpace = THREE.SRGBColorSpace; return wakeTex;
}
// 尾流：贴水面的平面，自船尾向后延伸 len；返回 { mesh, mat }，由调用方每帧设置 opacity
export function makeWake(width, len, x0 = 18) {
  const mat = new THREE.MeshBasicMaterial({ map: getWakeTex(), transparent: true, opacity: 0, depthWrite: false, color: 0xdfe6e8, side: THREE.DoubleSide });
  const g = new THREE.PlaneGeometry(width, len, 1, 1); g.rotateX(-Math.PI / 2); g.rotateY(-Math.PI / 2);
  const mesh = new THREE.Mesh(g, mat);
  mesh.position.set(-len / 2 - x0, 0.06, 0); mesh.renderOrder = 2; mesh.raycast = () => {};
  return { mesh, mat };
}

/* ---------------------------------------------------------------- 随波起伏与横摇纵摇 */
export function waveY(t, x, z) { return 0.08 * Math.sin(t * 0.9 + x * 0.045 + z * 0.03) + 0.05 * Math.sin(t * 1.37 + z * 0.06 - x * 0.02) + 0.03 * Math.sin(t * 2.1 + x * 0.11); }
const _e = new THREE.Euler();
export function applyMotion(group, t, x, z, headingRad, speed, phase = 0, sizeK = 1) {
  const k = Math.min(1, speed / 3) * 0.8 + 0.2; const s = 1 / sizeK;
  const roll = (0.9 + 1.6 * k) * 0.0174 * Math.sin(t * 0.78 + phase + z * 0.01) * s + 0.5 * 0.0174 * Math.sin(t * 1.9 + phase) * s;
  const pitch = 0.6 * 0.0174 * Math.sin(t * 0.62 + phase * 1.3 + x * 0.013) * s;
  group.position.set(x, waveY(t, x, z), z);
  _e.set(roll, headingRad, pitch, 'YXZ'); group.quaternion.setFromEuler(_e);
}
export const headingToYaw = (bearingDeg) => Math.PI / 2 - (bearingDeg * Math.PI) / 180;
