// 港岛 · 湾仔/铜锣湾/太平山顶 地标模块 —— 通用几何与材质辅助（仅供 island-wanchai 模块使用，不修改核心层）。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U } from '../../core/env.js';

export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
// 确定性伪随机（贴图可复现）
export function rng(seed) { let s = (seed >>> 0) || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ------------------------------------------------------------------ 轮廓工具 */
// 有向面积（x,z 鞋带公式）。正面积环：边 a→b 的外法线 = (dz, 0, -dx)
export const ringArea = (r) => { let a = 0; for (let i = 0, n = r.length; i < n; i++) { const p = r[i], q = r[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
export const ringCCW = (r) => (ringArea(r) < 0 ? r.slice().reverse() : r.slice());
export function ringBBox(r) { let minx = 1e9, minz = 1e9, maxx = -1e9, maxz = -1e9; for (const p of r) { if (p[0] < minx) minx = p[0]; if (p[0] > maxx) maxx = p[0]; if (p[1] < minz) minz = p[1]; if (p[1] > maxz) maxz = p[1]; } return { minx, minz, maxx, maxz, w: maxx - minx, d: maxz - minz, cx: (minx + maxx) / 2, cz: (minz + maxz) / 2 }; }
// 面积质心
export function ringCenter(r) { let x = 0, z = 0, a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; const f = p[0] * q[1] - q[0] * p[1]; a += f; x += (p[0] + q[0]) * f; z += (p[1] + q[1]) * f; } if (Math.abs(a) < 1e-9) return [(Math.min(...r.map((p) => p[0])) + Math.max(...r.map((p) => p[0]))) / 2, (Math.min(...r.map((p) => p[1])) + Math.max(...r.map((p) => p[1]))) / 2]; return [x / (3 * a), z / (3 * a)]; }
export function pointInRing(x, z, r) { let inside = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside; } return inside; }
export const ringScale = (r, k, c) => r.map(([x, z]) => [c[0] + (x - c[0]) * k, c[1] + (z - c[1]) * k]);

/* ------------------------------------------------------------------ BufferGeometry 构造 */
export function geo(pos, nor, uv, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (idx) g.setIndex(idx);
  return g;
}
// 面四边形（两个三角）。flip 反转绕序
function quad(pos, nor, uv, idx, a, b, c, d, na, nb, nc, nd, ua, ub, uc, ud, flip) {
  const base = pos.length / 3;
  pos.push(...a, ...b, ...c, ...d);
  nor.push(...na, ...nb, ...nc, ...nd);
  uv.push(...ua, ...ub, ...uc, ...ud);
  if (flip) idx.push(base, base + 1, base + 2, base, base + 2, base + 3); else idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
}
// 沿轮廓生成竖直墙面（外法线朝外）。y1 可为常数或 (i)=>y（按轮廓顶点）。uv 单位 = 米/du、米/dv
export function ringWalls(ring, y0, y1, o = {}) {
  const r = ringCCW(ring); const n = r.length; const pos = [], nor = [], uv = [], idx = [];
  const du = o.du ?? 1, dv = o.dv ?? 1, u0 = o.u0 ?? 0, v0 = o.v0 ?? 0; const flip = !!o.flip;
  const topAt = typeof y1 === 'function' ? y1 : () => y1; const botAt = typeof y0 === 'function' ? y0 : () => y0;
  let u = u0;
  for (let i = 0; i < n; i++) {
    const a = r[i], b = r[(i + 1) % n]; const dx = b[0] - a[0], dz = b[1] - a[1]; const len = Math.hypot(dx, dz); if (len < 1e-4) continue;
    const nx = flip ? -dz / len : dz / len, nz = flip ? dx / len : -dx / len;
    const ta = topAt(i), tb = topAt((i + 1) % n), ba = botAt(i), bb = botAt((i + 1) % n);
    const ua = u / du, ub = (u + len) / du;
    quad(pos, nor, uv, idx, [a[0], ba, a[1]], [b[0], bb, b[1]], [b[0], tb, b[1]], [a[0], ta, a[1]], [nx, 0, nz], [nx, 0, nz], [nx, 0, nz], [nx, 0, nz],
      [ua, (ba - v0) / dv], [ub, (bb - v0) / dv], [ub, (tb - v0) / dv], [ua, (ta - v0) / dv], flip);
    u += len;
  }
  return geo(pos, nor, uv, idx);
}
// 水平盖板（三角化）。rings = [外环, ...洞]；y 可为数组（随顶点）或常数
export function ringCap(rings, y, o = {}) {
  const up = o.up !== false; const all = rings.flat(); const ys = Array.isArray(y) ? y : all.map(() => y);
  const contour = rings[0].map(([x, z]) => new THREE.Vector2(x, z)); const holes = rings.slice(1).map((h) => h.map(([x, z]) => new THREE.Vector2(x, z)));
  const tris = THREE.ShapeUtils.triangulateShape(contour, holes);
  const pos = [], nor = [], uv = [], idx = []; const s = 1 / (o.du ?? 1);
  for (const t of tris) { const a = all[t[0]], b = all[t[1]], c = all[t[2]]; const ya = ys[t[0]], yb = ys[t[1]], yc = ys[t[2]]; const cr = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(cr) < 1e-7) continue;
    // 三角 (a,b,c) 的几何法线 = (b-a)×(c-a)：cr>0 时朝 -y，故朝上需用 (a,c,b)
    const base = pos.length / 3; const ord = (cr > 0) !== up ? [a, b, c] : [a, c, b]; const yord = (cr > 0) !== up ? [ya, yb, yc] : [ya, yc, yb];
    ord.forEach((p, k) => { pos.push(p[0], yord[k], p[1]); nor.push(0, up ? 1 : -1, 0); uv.push(p[0] * s, p[1] * s); }); idx.push(base, base + 1, base + 2); }
  return geo(pos, nor, uv, idx);
}
// 多个闭环之间的放样（每环顶点数相同）。loops: [[[x,y,z],...],...]，法线按面计算后平滑
export function loft(loops, o = {}) {
  const m = loops[0].length; const pos = [], uv = [], idx = [];
  for (let i = 0; i < loops.length; i++) for (let j = 0; j < m; j++) pos.push(...loops[i][j]);
  for (let i = 0; i < loops.length - 1; i++) for (let j = 0; j < (o.open ? m - 1 : m); j++) { const j1 = (j + 1) % m; const a = i * m + j, b = i * m + j1, c = (i + 1) * m + j1, d = (i + 1) * m + j; if (o.flip) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c); }
  // uv：u 沿环（按首环累计长度），v 沿高度（米/du、米/dv；缺省 0..1）
  let P = 0; const per = [0]; for (let j = 0; j < (o.open ? m - 1 : m); j++) { const a = loops[0][j], b = loops[0][(j + 1) % m]; P += Math.hypot(b[0] - a[0], b[2] - a[2]); per.push(P); }
  const du = o.du ?? P, dv = o.dv ?? (loops[loops.length - 1][0][1] - loops[0][0][1] || 1), v0 = o.v0 ?? loops[0][0][1];
  for (let i = 0; i < loops.length; i++) for (let j = 0; j < m; j++) uv.push(per[j] / du, (loops[i][j][1] - v0) / dv);
  const g = geo(pos, new Array(pos.length).fill(0), uv, idx); return smoothNormals(g);
}
// 共线边段：把轮廓拆成方向接近的连续边组，返回 [{A,B,len,i0,n}]（按环序）
export function collinearRuns(ring, tolDeg = 18) {
  const n = ring.length; const runs = []; const ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
  const dirs = ring.map((a, i) => ang(a, ring[(i + 1) % n])); let start = 0;
  const diff = (i) => { let d = Math.abs(dirs[(i + 1) % n] - dirs[i]) % (2 * Math.PI); if (d > Math.PI) d = 2 * Math.PI - d; return d; };
  // 从方向变化处开始
  for (let i = 0; i < n; i++) if (diff(i) > (tolDeg * Math.PI) / 180) { start = (i + 1) % n; break; }
  let cur = { i0: start, n: 1 };
  for (let k = 1; k <= n; k++) { const i = (start + k - 1) % n; if (k === n) { runs.push(cur); break; } if (diff(i) <= (tolDeg * Math.PI) / 180) cur.n++; else { runs.push(cur); cur = { i0: (i + 1) % n, n: 1 }; } }
  for (const r of runs) { r.A = ring[r.i0]; r.B = ring[(r.i0 + r.n) % n]; r.len = 0; for (let k = 0; k < r.n; k++) { const a = ring[(r.i0 + k) % n], b = ring[(r.i0 + k + 1) % n]; r.len += Math.hypot(b[0] - a[0], b[1] - a[1]); } }
  return runs;
}
// 盒子（仅几何）：中心 (cx,cz)，宽 w（沿局部 x）深 d（沿局部 z），y0..y1，绕 y 旋转 rot
export function box(cx, cz, w, d, y0, y1, rot = 0, uvScale = 1) {
  const g = new THREE.BoxGeometry(w, y1 - y0, d); if (uvScale !== 1) scaleUV(g, uvScale, uvScale);
  if (rot) g.rotateY(rot); g.translate(cx, (y0 + y1) / 2, cz); return g;
}
export function cyl(cx, cz, rt, rb, y0, y1, segs = 32, o = {}) {
  const g = new THREE.CylinderGeometry(rt, rb, y1 - y0, segs, o.hSegs ?? 1, !!o.open);
  if (o.uv) scaleUV(g, o.uv[0], o.uv[1]); if (o.rot) g.rotateY(o.rot); g.translate(cx, (y0 + y1) / 2, cz); return g;
}
export function scaleUV(g, su, sv) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return g; }
// 沿点列的管
export function tubeGeom(pts, r, segs = 24, radial = 6, closed = false) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), closed, 'centripetal');
  return new THREE.TubeGeometry(curve, segs, r, radial, closed);
}
// 按位置累积面法线 → 平滑法线（焊接接缝）。仅用于需要平滑的曲面
export function smoothNormals(g, eps = 0.02) {
  const p = g.attributes.position; const idx = g.index; const n = new Float32Array(p.count * 3);
  const tri = (ia, ib, ic) => { const ax = p.getX(ia), ay = p.getY(ia), az = p.getZ(ia); const e1x = p.getX(ib) - ax, e1y = p.getY(ib) - ay, e1z = p.getZ(ib) - az; const e2x = p.getX(ic) - ax, e2y = p.getY(ic) - ay, e2z = p.getZ(ic) - az; const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x; for (const k of [ia, ib, ic]) { n[k * 3] += nx; n[k * 3 + 1] += ny; n[k * 3 + 2] += nz; } };
  const count = idx ? idx.count : p.count; for (let i = 0; i + 2 < count; i += 3) tri(idx ? idx.getX(i) : i, idx ? idx.getX(i + 1) : i + 1, idx ? idx.getX(i + 2) : i + 2);
  const sums = new Map(); const key = (i) => Math.round(p.getX(i) / eps) + '|' + Math.round(p.getY(i) / eps) + '|' + Math.round(p.getZ(i) / eps);
  for (let i = 0; i < p.count; i++) { const k = key(i); let s = sums.get(k); if (!s) { s = [0, 0, 0]; sums.set(k, s); } s[0] += n[i * 3]; s[1] += n[i * 3 + 1]; s[2] += n[i * 3 + 2]; }
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const s = sums.get(key(i)); const l = Math.hypot(s[0], s[1], s[2]) || 1; out[i * 3] = s[0] / l; out[i * 3 + 1] = s[1] / l; out[i * 3 + 2] = s[2] / l; }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3)); return g;
}
/* ------------------------------------------------------------------ 截面扫描（把轮廓按某方向切成平行截面）
 * ring 轮廓；o 基点；e1/e2 单位正交向量；nT 段数；nS 每截面细分数；pad 截面两端外扩（米）；tOf(i,n) 自定义分布
 * 返回 sections[i] = { t, sL, sR, pts:[[x,z,s],...] }，i=0..nT, j=0..nS */
export function sweepRing(ring, o, e1, e2, nT, nS, pad = 0, tOf = null) {
  const ts = ring.map(([x, z]) => (x - o[0]) * e2[0] + (z - o[1]) * e2[1]);
  const ss = ring.map(([x, z]) => (x - o[0]) * e1[0] + (z - o[1]) * e1[1]);
  const t0 = Math.min(...ts) + 1e-3, t1 = Math.max(...ts) - 1e-3; const sections = [];
  for (let i = 0; i <= nT; i++) {
    let t = tOf ? t0 + (t1 - t0) * tOf(i / nT) : t0 + (t1 - t0) * (i / nT); let cross = [];
    const crossAt = (tt) => { const out = []; for (let k = 0; k < ring.length; k++) { const k1 = (k + 1) % ring.length; if ((ts[k] > tt) !== (ts[k1] > tt)) out.push(ss[k] + ((ss[k1] - ss[k]) * (tt - ts[k])) / (ts[k1] - ts[k])); } return out; };
    cross = crossAt(t); for (const nudge of [0.02, 0.1, 0.5, 2]) { if (cross.length >= 2) break; t = i === 0 ? t0 + nudge : t1 - nudge; cross = crossAt(t); }
    if (cross.length < 2) { sections.push(null); continue; }
    const sLr = Math.min(...cross), sRr = Math.max(...cross); const sL = sLr - pad, sR = sRr + pad; const pts = [];
    for (let j = 0; j <= nS; j++) { const s = sL + ((sR - sL) * j) / nS; pts.push([o[0] + s * e1[0] + t * e2[0], o[1] + s * e1[1] + t * e2[1], s]); }
    sections.push({ t, sL: sLr, sR: sRr, pts });
  }
  return { sections, t0, t1 };
}
// 由截面生成带厚度的壳体曲面：yFn(x, z, i, j, sec) → 顶面高度；thick 厚度；返回 { top, bottom, rim }（rim 朝外）
export function shellFromSections(sweep, yFn, thick) {
  const { sections, t0, t1 } = sweep; const nT = sections.length - 1; const nS = sections[0].pts.length - 1;
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= nT; i++) for (let j = 0; j <= nS; j++) { const p = sections[i].pts[j]; pos.push(p[0], yFn(p[0], p[1], i, j, sections[i]), p[1]); uv.push(j / nS, i / nT); }
  for (let i = 0; i < nT; i++) for (let j = 0; j < nS; j++) { const a = i * (nS + 1) + j, b = a + 1, d = a + nS + 1, c = d + 1; idx.push(a, c, b, a, d, c); }
  const top = geo(pos, new Array(pos.length).fill(0), uv, idx); smoothNormals(top);
  const bot = top.clone(); bot.translate(0, -thick, 0); { const arr = bot.index.array; for (let k = 0; k < arr.length; k += 3) { const tmp = arr[k + 1]; arr[k + 1] = arr[k + 2]; arr[k + 2] = tmp; } } const nn = bot.attributes.normal; for (let k = 0; k < nn.count; k++) nn.setXYZ(k, -nn.getX(k), -nn.getY(k), -nn.getZ(k));
  // 边缘：沿边界一圈（顶点取自网格，保证与上下表面完全贴合）
  const loop = []; for (let i = 0; i <= nT; i++) loop.push([i, 0]); for (let j = 1; j <= nS; j++) loop.push([nT, j]); for (let i = nT - 1; i >= 0; i--) loop.push([i, nS]); for (let j = nS - 1; j >= 1; j--) loop.push([0, j]);
  let cx = 0, cz = 0; for (const [i, j] of loop) { cx += sections[i].pts[j][0]; cz += sections[i].pts[j][1]; } cx /= loop.length; cz /= loop.length;
  const rpos = [], rnor = [], ruv = [], ridx = []; const hAt = (ij) => pos[(ij[0] * (nS + 1) + ij[1]) * 3 + 1];
  for (let k = 0; k < loop.length; k++) {
    const ka = loop[k], kb = loop[(k + 1) % loop.length]; const a = sections[ka[0]].pts[ka[1]], b = sections[kb[0]].pts[kb[1]]; const ya = hAt(ka), yb = hAt(kb);
    // 外法线：远离中心（壳体关于中心星形）
    const mx = (a[0] + b[0]) / 2 - cx, mz = (a[1] + b[1]) / 2 - cz; const ex = b[0] - a[0], ez = b[1] - a[1]; let nx = ez, nz = -ex; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; if (nx * mx + nz * mz < 0) { nx = -nx; nz = -nz; }
    const base = rpos.length / 3; rpos.push(a[0], ya, a[1], b[0], yb, b[1], b[0], yb - thick, b[1], a[0], ya - thick, a[1]);
    for (let q = 0; q < 4; q++) rnor.push(nx, 0, nz); ruv.push(0, 0, 1, 0, 1, 1, 0, 1);
    // 三角 (a, b, b底) 的几何法线方向 = (ez, 0, -ex)；与外法线同向则用正序
    if (ez * nx - ex * nz > 0) ridx.push(base, base + 1, base + 2, base, base + 2, base + 3); else ridx.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
  const rim = geo(rpos, rnor, ruv, ridx);
  return { top, bottom: bot, rim, loop };
}

/* ------------------------------------------------------------------ 合并工具：同材质网格合并，减少 draw call */
export class Kit {
  constructor() { this.buckets = new Map(); this.extra = []; this.tris = 0; }
  add(g, mat) {
    if (!g) return this; if (Array.isArray(g)) { for (const x of g) this.add(x, mat); return this; }
    const src = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(src.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') src.deleteAttribute(k);
    if (!src.attributes.normal) src.computeVertexNormals(); if (!src.attributes.uv) src.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(src.attributes.position.count * 2), 2));
    src.clearGroups(); if (!this.buckets.has(mat)) this.buckets.set(mat, []); this.buckets.get(mat).push(src); this.tris += src.attributes.position.count / 3; return this;
  }
  mesh(m) { this.extra.push(m); this.tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; return this; }
  finish(parent, o = {}) {
    for (const [mat, list] of this.buckets) { const g = list.length === 1 ? list[0] : mergeGeometries(list, false); const m = new THREE.Mesh(g, mat); m.castShadow = o.shadow !== false; m.receiveShadow = true; m.frustumCulled = true; parent.add(m); }
    for (const m of this.extra) { m.castShadow = o.shadow !== false; m.receiveShadow = true; parent.add(m); }
    return parent;
  }
}

/* ------------------------------------------------------------------ 立面材质：白天 = 格网贴图；夜间 = 随机亮窗 + 可选泛光（随全局 uNight 自动开关） */
const FACADE_CACHE = new Map(); let FACADE_ID = 0;
const CELL = 16;
function makeTex(canvas, srgb = true) { const t = new THREE.CanvasTexture(canvas); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }
function shade(hex, k) { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); }
/**
 * spec: { cols, rows, du, dv, glass, mullion, spandrel, mw, sh, spH, band:{h,color}, lit, litWarm, litCool, coolRatio, litI, flood, floodI, gradY, roughness, metalness, envMapIntensity, seed }
 * uv 单位：一个贴图块 = cols*du 米 × rows*dv 米
 */
export function facadeMat(spec) {
  const s = Object.assign({ cols: 12, rows: 24, du: 2.4, dv: 3.8, glass: '#8fb0cc', mullion: '#3a4048', spandrel: null, mw: 2, sh: 1, spH: 5, band: null, lit: 0.35, litWarm: '#ffd9a6', litCool: '#dcebff', coolRatio: 0.5, litI: 1.0, flood: null, floodI: 0, gradY: null, roughness: 0.3, metalness: 0.5, envMapIntensity: 1.2, seed: 7, vary: 0.08, glassMap: null }, spec);
  const key = JSON.stringify(s); if (FACADE_CACHE.has(key)) return FACADE_CACHE.get(key);
  const W = s.cols * CELL, H = s.rows * CELL; const r = rng(s.seed * 7919 + 13);
  const rowLit = []; for (let j = 0; j < s.rows; j++) rowLit.push(r());
  const colLit = []; for (let i = 0; i < s.cols; i++) colLit.push(r());
  const c1 = document.createElement('canvas'); c1.width = W; c1.height = H; const g1 = c1.getContext('2d');
  const c2 = document.createElement('canvas'); c2.width = W; c2.height = H; const g2 = c2.getContext('2d');
  g2.fillStyle = '#000'; g2.fillRect(0, 0, W, H); g1.fillStyle = s.mullion; g1.fillRect(0, 0, W, H);
  const cellLit = (i, j) => { const v = r(); const p = s.lit * (0.25 + 0.75 * rowLit[j]) * (0.5 + 0.5 * colLit[i]); return v < p; };
  const cellData = [];
  for (let j = 0; j < s.rows; j++) for (let i = 0; i < s.cols; i++) cellData.push(cellLit(i, j));
  for (let j = 0; j < s.rows; j++) for (let i = 0; i < s.cols; i++) {
    const x = i * CELL, y = j * CELL; const k = 1 + (r() - 0.5) * 2 * s.vary;
    g1.fillStyle = shade(s.glass, k); g1.fillRect(x, y, CELL, CELL);
    if (s.spandrel) { g1.fillStyle = s.spandrel; g1.fillRect(x, y + CELL - s.spH, CELL, s.spH); }
    g1.fillStyle = s.mullion; g1.fillRect(x, y, CELL, s.sh); g1.fillRect(x, y, s.mw, CELL);
    if (s.band) { g1.fillStyle = s.band.color; g1.fillRect(x, y, CELL, s.band.h); }
    const lit = cellData[j * s.cols + i];
    if (lit) { const cool = r() < s.coolRatio; const inten = 0.45 + 0.55 * r(); const col = new THREE.Color(cool ? s.litCool : s.litWarm).multiplyScalar(inten); g2.fillStyle = '#' + col.getHexString(); const bx = x + s.mw, by = y + Math.max(s.sh, s.band ? s.band.h : 0), bw = CELL - s.mw, bh = CELL - s.spH - Math.max(s.sh, s.band ? s.band.h : 0); if (bw > 0 && bh > 0) g2.fillRect(bx, by, bw, bh); }
  }
  const map = makeTex(c1, true), emap = makeTex(c2, true);
  const mat = new THREE.MeshStandardMaterial({ map, emissiveMap: emap, emissive: new THREE.Color(0xffffff), emissiveIntensity: 1, roughness: s.roughness, metalness: s.metalness, envMapIntensity: s.envMapIntensity });
  const fid = ++FACADE_ID; const grad = s.gradY ? ` * (1.0 - smoothstep(${s.gradY[0].toFixed(2)}, ${s.gradY[1].toFixed(2)}, vWPos.y))` : '';
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = U.uNight; sh.uniforms.uFlood = { value: new THREE.Color(s.flood ?? 0x000000) }; sh.uniforms.uFloodI = { value: s.floodI }; sh.uniforms.uLitI = { value: s.litI };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight; uniform vec3 uFlood; uniform float uFloodI; uniform float uLitI; varying vec3 vWPos;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance *= uNight * uLitI;\n#ifdef USE_MAP\n totalEmissiveRadiance += uFlood * uFloodI * uNight${grad} * (0.3 + 1.2 * dot(diffuseColor.rgb, vec3(0.333)));\n#else\n totalEmissiveRadiance += uFlood * uFloodI * uNight${grad};\n#endif`);
  };
  // 缓存键只包含真正写进着色器源码的差异（gradY）；亮灯强度走 uniform。之前键里带每个材质独有的 fid，导致每个材质都重新编译一份着色器程序。
  mat.customProgramCacheKey = () => 'wc-facade-' + (s.gradY ? 'g' + s.gradY.join(',') : 'n');
  FACADE_CACHE.set(key, mat); return mat;
}
export function facadeTile(s) { return [s.cols * s.du, s.rows * s.dv]; }

/* ------------------------------------------------------------------ 其它小工具 */
// 航空障碍灯（红色闪烁），points: [[x,y,z],...]
export function aviLights(points) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  const m = new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uNight: U.uNight }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uTime; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(360.0 / -mv.z, 3.0, 14.0); }`,
    fragmentShader: `uniform float uTime; uniform float uNight; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; float blink = smoothstep(0.25, 0.6, sin(uTime * 2.6) * 0.5 + 0.5); float a = smoothstep(0.5, 0.05, d); gl_FragColor = vec4(vec3(1.0, 0.1, 0.05) * (0.3 + 4.0 * blink) * (0.35 + 0.65 * uNight), a); }` });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.raycast = () => {}; p.renderOrder = 5; return p;
}
// 常用材质
export const M = {
  whitePanel: null, silver: null, darkGlass: null, granite: null, lightGrey: null, redGranite: null,
};
// 金属屋面板缝贴图（4×4 块铝板/贴图）
function seamTex() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'); const r = rng(5);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = shade('#d2d6d8', 0.95 + r() * 0.1); c.fillRect(i * 32, j * 32, 32, 32); }
  c.fillStyle = '#9aa0a4'; for (let i = 0; i <= 4; i++) { c.fillRect(i * 32 - 1, 0, 2, 128); c.fillRect(0, i * 32 - 1, 128, 2); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(7, 16); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function initMats(std, metal, glass, concrete) {
  M.whitePanel = std({ color: 0xf4f3ef, roughness: 0.55, metalness: 0.05 });
  M.silver = metal(0xcfd3d6, { roughness: 0.38, metalness: 0.5 });
  // 会展弧形金属屋面：夜间泛光（并参与幻彩咏香江）
  M.roofSilver = std({ color: 0xffffff, map: seamTex(), roughness: 0.42, metalness: 0.45, emissive: 0xd6e4f0, emissiveIntensity: 0.17, show: true, showI: 0.5 });
  M.darkGlass = glass({ color: 0x2a3a48, roughness: 0.1, metalness: 0.5 });
  M.granite = concrete(0x7d7872, { roughness: 0.7 });
  M.lightGrey = concrete(0xb9b7b2, { roughness: 0.85 });
  M.darkGrey = concrete(0x55565a, { roughness: 0.85 });
  M.redGranite = concrete(0x8a2f26, { roughness: 0.45 });
  M.clearGlass = glass({ color: 0x9fc4c8, roughness: 0.08, metalness: 0.4 });
  M.steel = metal(0xb8bcc0, { roughness: 0.35, metalness: 0.6 });
  M.whitePaint = std({ color: 0xf2f1ec, roughness: 0.5, metalness: 0.05 });
  M.redPaint = std({ color: 0xd0342a, roughness: 0.5, metalness: 0.05 });
  M.nightWarm = std({ color: 0x444444, emissive: 0xffe2b0, emissiveIntensity: 2.4 });
}
export { U };
