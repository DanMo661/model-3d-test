// kowloon-west 模块内部工具：几何构建器、立面贴图与夜间发光材质。仅被 src/landmarks/kowloon-west*.js 使用。
// 坐标：+X 东、+Z 南、+Y 上（米）。环（ring）= [[x,z],...]；约定正面积（shoelace>0）的环，其边 a→b 的外法线为 (dz,0,-dx)。
import * as THREE from 'three';
import { U } from '../../core/env.js';
import { std } from '../../core/mats.js';

export const PI = Math.PI, TAU = PI * 2;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function rng(seed) { let s = (seed * 2654435761) >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------- 环（平面多边形）
export function ringArea(r) { let a = 0; for (let i = 0, n = r.length; i < n; i++) { const p = r[i], q = r[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
export const ccw = (r) => (ringArea(r) < 0 ? r.slice().reverse() : r.slice());
export function centroid(r) { let x = 0, z = 0; for (const p of r) { x += p[0]; z += p[1]; } return [x / r.length, z / r.length]; }
export function bbox(r) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const p of r) { a = Math.min(a, p[0]); c = Math.max(c, p[0]); b = Math.min(b, p[1]); d = Math.max(d, p[1]); } return { minx: a, minz: b, maxx: c, maxz: d, w: c - a, d: d - b, cx: (a + c) / 2, cz: (b + d) / 2 }; }
export const scaleRing = (r, s, c) => r.map((p) => [c[0] + (p[0] - c[0]) * s, c[1] + (p[1] - c[1]) * s]);
export const xformRing = (r, cx, cz, rot = 0) => r.map(([x, z]) => [cx + x * Math.cos(rot) - z * Math.sin(rot), cz + x * Math.sin(rot) + z * Math.cos(rot)]);
// 向内偏移 d（负值向外）；适用于凸或轻微凹的环
export function insetRing(r, d) {
  const n = r.length, out = [];
  for (let i = 0; i < n; i++) {
    const p0 = r[(i + n - 1) % n], p1 = r[i], p2 = r[(i + 1) % n];
    const e0 = [p1[0] - p0[0], p1[1] - p0[1]], e1 = [p2[0] - p1[0], p2[1] - p1[1]];
    const l0 = Math.hypot(e0[0], e0[1]) || 1, l1 = Math.hypot(e1[0], e1[1]) || 1;
    const n0 = [-e0[1] / l0, e0[0] / l0], n1 = [-e1[1] / l1, e1[0] / l1]; // 内法线（正面积环）
    const a = [p0[0] + n0[0] * d, p0[1] + n0[1] * d], c = [p1[0] + n1[0] * d, p1[1] + n1[1] * d], e = [p2[0] + n1[0] * d, p2[1] + n1[1] * d];
    const den = e0[0] * e1[1] - e0[1] * e1[0];
    if (Math.abs(den) < 1e-4 * l0 * l1) { out.push([(p1[0] + (n0[0] + n1[0]) * 0.5 * d), p1[1] + (n0[1] + n1[1]) * 0.5 * d]); continue; }
    const t = ((c[0] - a[0]) * e1[1] - (c[1] - a[1]) * e1[0]) / den; out.push([a[0] + e0[0] * t, a[1] + e0[1] * t]);
  }
  return out;
}
export function pointInRing(x, z, r) { let inside = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside; } return inside; }
// 去掉过近点与近共线点，减少三角面
export function simplify(r, tol = 0.5) {
  let pts = []; for (const p of r) { const l = pts[pts.length - 1]; if (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) >= tol) pts.push(p); }
  if (pts.length > 2 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < tol) pts.pop();
  let changed = true; let guard = 0;
  while (changed && pts.length > 4 && guard++ < 400) { changed = false; let bi = -1, bd = tol; const n = pts.length;
    for (let k = 0; k < n; k++) { const a = pts[(k + n - 1) % n], b = pts[k], c = pts[(k + 1) % n]; const ex = c[0] - a[0], ez = c[1] - a[1]; const l = Math.hypot(ex, ez) || 1; const dev = Math.abs((b[0] - a[0]) * ez - (b[1] - a[1]) * ex) / l; if (dev < bd) { bd = dev; bi = k; } }
    if (bi >= 0) { pts.splice(bi, 1); changed = true; } }
  return pts.length >= 3 ? pts : r.slice();
}
export function rrect(w, d, r, seg = 4) { // 圆角矩形（中心在原点，正面积）
  const hw = Math.max(0.01, w / 2 - r), hd = Math.max(0.01, d / 2 - r), pts = [];
  const corner = (cx, cz, a0) => { for (let i = 0; i <= seg; i++) { const a = a0 + (i / seg) * PI / 2; pts.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]); } };
  corner(hw, hd, 0); corner(-hw, hd, PI / 2); corner(-hw, -hd, PI); corner(hw, -hd, 1.5 * PI);
  return pts;
}
export const circle = (r, n, cx = 0, cz = 0) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return [cx + r * Math.cos(a), cz + r * Math.sin(a)]; });
export const ellipse = (a, b, n, cx = 0, cz = 0, rot = 0) => Array.from({ length: n }, (_, i) => { const t = (i / n) * TAU; const x = a * Math.cos(t), z = b * Math.sin(t); return [cx + x * Math.cos(rot) - z * Math.sin(rot), cz + x * Math.sin(rot) + z * Math.cos(rot)]; });
export const rect = (w, d, cx = 0, cz = 0) => [[cx + w / 2, cz - d / 2], [cx + w / 2, cz + d / 2], [cx - w / 2, cz + d / 2], [cx - w / 2, cz - d / 2]]; // 正面积
export function convexHull(pts) { const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = []; for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); } const up = []; for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); } lo.pop(); up.pop(); const h = lo.concat(up); return ringArea(h) > 0 ? h : h.reverse(); }

// ---------------------------------------------------------------- 几何构建器
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const nrm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export class MB {
  constructor() { this.p = []; this.n = []; this.uv = []; this.i = []; this.c = 0; this.tris = 0; }
  get triCount() { return this.tris; }
  v(x, y, z, nx, ny, nz, u = 0, vv = 0) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.uv.push(u, vv); return this.c++; }
  // 三角形（从正面看逆时针 a-b-c）；法线自动计算
  tri(a, b, c, uvs) {
    const n = nrm(crs(sub(b, a), sub(c, a))); const base = this.c; const U = uvs || [[0, 0], [1, 0], [1, 1]];
    for (let k = 0; k < 3; k++) { const P = [a, b, c][k]; this.v(P[0], P[1], P[2], n[0], n[1], n[2], U[k][0], U[k][1]); }
    this.i.push(base, base + 1, base + 2); this.tris++; }
  // 四边形 a-b-c-d（从正面看逆时针）；uv 缺省：u 沿 a→b，v 沿 a→d（米）
  quad(a, b, c, d, uvs) {
    const n = nrm(crs(sub(b, a), sub(d, a))); const base = this.c; const P = [a, b, c, d];
    let U = uvs; if (!U) { const ab = sub(b, a), ad = sub(d, a); const lb = Math.hypot(ab[0], ab[1], ab[2]) || 1, ld = Math.hypot(ad[0], ad[1], ad[2]) || 1; const ub = [ab[0] / lb, ab[1] / lb, ab[2] / lb], ud = [ad[0] / ld, ad[1] / ld, ad[2] / ld]; const ac = sub(c, a); U = [[0, 0], [lb, 0], [dot(ac, ub), dot(ac, ud)], [0, ld]]; }
    for (let k = 0; k < 4; k++) this.v(P[k][0], P[k][1], P[k][2], n[0], n[1], n[2], U[k][0], U[k][1]);
    this.i.push(base, base + 1, base + 2, base, base + 2, base + 3); this.tris += 2; }
  // 水平多边形盖（ring 正面积）；up=true 法线朝上
  cap(ring, y, up = true, uvScale = 0.1, uvOff = 0) {
    const contour = ring.map(([x, z]) => new THREE.Vector2(x, z)); let tris; try { tris = THREE.ShapeUtils.triangulateShape(contour, []); } catch { return; }
    for (const t of tris) { const a = ring[t[0]], b = ring[t[1]], c = ring[t[2]]; const cr = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(cr) < 1e-6) continue;
      const A = [a[0], y, a[1]], B = [b[0], y, b[1]], C = [c[0], y, c[1]]; const ua = [a[0] * uvScale + uvOff, -a[1] * uvScale], ub = [b[0] * uvScale + uvOff, -b[1] * uvScale], uc = [c[0] * uvScale + uvOff, -c[1] * uvScale];
      if ((cr < 0) === up) this.tri(A, B, C, [ua, ub, uc]); else this.tri(A, C, B, [ua, uc, ub]); } }
  // 沿环的竖直墙面（y0→y1），可顶部缩放 taper；返回周长
  walls(ring, y0, y1, o = {}) {
    const r = ccw(ring); const n = r.length; const c = o.center || centroid(r); const s1 = o.taper ?? 1; const tw = o.tileW || 1, th = o.tileH || 1; const v0 = (y0 - (o.yBase ?? y0)) / th;
    let s = o.uvOff || 0; const skip = o.skip;
    for (let i = 0; i < n; i++) { const a = r[i], b = r[(i + 1) % n]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.02) continue;
      if (!(skip && skip(i, a, b))) { const a1 = [c[0] + (a[0] - c[0]) * s1, y1, c[1] + (a[1] - c[1]) * s1], b1 = [c[0] + (b[0] - c[0]) * s1, y1, c[1] + (b[1] - c[1]) * s1];
        this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], b1, a1, [[s / tw, v0], [(s + L) / tw, v0], [(s + L) / tw, v0 + (y1 - y0) / th], [s / tw, v0 + (y1 - y0) / th]]); }
      s += L; }
    return s; }
  // 盒子（中心 cx,cz；底 y0；可旋转 rot）
  box(cx, cz, y0, y1, w, d, rot = 0, uvScale = 1) { const r = xformRing(rect(w, d), cx, cz, rot); this.walls(r, y0, y1, { tileW: uvScale, tileH: uvScale }); this.cap(r, y1, true); return r; }
  // 放样：sections = [{y, pts:[[x,z],...]}] 或 {pts:[[x,y,z],...]}（各段点数相同、正面积）。crease：转折角小于该值则平滑法线
  // o.skip(k,i)：跳过第 k 段、第 i 条边的四边形；o.caps：'start'|'end'|true 封端；o.flip：法线朝内
  loft(sections, o = {}) {
    const crease = o.crease ?? 0.6; const n = sections[0].pts.length; const ns = sections.length; const tw = o.tileW || 1, th = o.tileH || 1; const yBase = o.yBase ?? (sections[0].y ?? 0); const uvOff = o.uvOff || 0; const flip = !!o.flip;
    const P = (k, i) => { const q = sections[k].pts[((i % n) + n) % n]; return q.length === 3 ? q : [q[0], sections[k].y, q[1]]; };
    const S0 = [0]; for (let i = 1; i <= n; i++) { const a = P(0, i - 1), b = P(0, i); S0.push(S0[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])); }
    const S = sections.map((s, k) => { const a = [0]; for (let i = 1; i <= n; i++) { const p = P(k, i - 1), q = P(k, i); a.push(a[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2])); } return (o.uArc === 'each') ? a : S0; });
    const F = new Array((ns - 1) * n); for (let k = 0; k + 1 < ns; k++) for (let i = 0; i < n; i++) { let fn = nrm(crs(sub(P(k, i + 1), P(k, i)), sub(P(k + 1, i + 1), P(k, i)))); if (flip) fn = [-fn[0], -fn[1], -fn[2]]; F[k * n + i] = fn; }
    const vid = new Map(); const self = this;
    const turn = (k, i) => { const a = P(k, i - 1), b = P(k, i), c = P(k, i + 1); const e0 = sub(b, a), e1 = sub(c, b); const l0 = Math.hypot(e0[0], e0[1], e0[2]) || 1, l1 = Math.hypot(e1[0], e1[1], e1[2]) || 1; return Math.acos(clamp((e0[0] * e1[0] + e0[1] * e1[1] + e0[2] * e1[2]) / (l0 * l1), -1, 1)); };
    const smAt = (k, i) => turn(Math.min(k, ns - 2), i) < crease;
    const getV = (k, i, side) => { const ii = ((i % n) + n) % n; const key = k * n * 3 + ii * 3 + side; if (vid.has(key)) return vid.get(key);
      const f = (kk, e) => (kk >= 0 && kk < ns - 1 ? F[kk * n + (((e % n) + n) % n)] : null); const acc = [0, 0, 0]; const add = (v) => { if (v) { acc[0] += v[0]; acc[1] += v[1]; acc[2] += v[2]; } };
      if (side === 0) { add(f(k - 1, ii - 1)); add(f(k - 1, ii)); add(f(k, ii - 1)); add(f(k, ii)); } else if (side === 1) { add(f(k - 1, ii)); add(f(k, ii)); } else { add(f(k - 1, ii - 1)); add(f(k, ii - 1)); }
      const nn = nrm(acc); const p = P(k, ii); const id = self.v(p[0], p[1], p[2], nn[0], nn[1], nn[2], S[k][ii] / tw + uvOff, o.vOf ? o.vOf(k, ii, p) : (p[1] - yBase) / th); vid.set(key, id); return id; };
    for (let k = 0; k + 1 < ns; k++) for (let i = 0; i < n; i++) {
      if (o.skip && o.skip(k, i)) continue;
      const A = getV(k, i, smAt(k, i) ? 0 : 2), B = getV(k, i + 1, smAt(k, i + 1) ? 0 : 1), C = getV(k + 1, i + 1, smAt(k + 1, i + 1) ? 0 : 1), D = getV(k + 1, i, smAt(k + 1, i) ? 0 : 2);
      if (flip) this.i.push(A, B, C, A, C, D); else this.i.push(A, C, B, A, D, C); this.tris += 2; }
    if (o.caps) { const sg = flip ? -1 : 1; if (o.caps === true || o.caps === 'start') this.cap3d(sections[0].pts.map((q) => (q.length === 3 ? q : [q[0], sections[0].y, q[1]])), sg, o.capUv || 0.1); if (o.caps === true || o.caps === 'end') this.cap3d(sections[ns - 1].pts.map((q) => (q.length === 3 ? q : [q[0], sections[ns - 1].y, q[1]])), -sg, o.capUv || 0.1); }
  }
  // 任意平面多边形封端：sign=+1 朝向顶点绕行的右手法线（Newell 法线），-1 反向；按最佳拟合平面投影后三角化（竖直截面也可用）
  cap3d(pts, sign = 1, uvScale = 0.1) {
    const m = pts.length; let n = [0, 0, 0]; for (let i = 0; i < m; i++) { const a = pts[i], b = pts[(i + 1) % m]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); }
    n = nrm(n); if (!isFinite(n[0]) || (n[0] === 0 && n[1] === 0 && n[2] === 0)) return; if (sign < 0) n = [-n[0], -n[1], -n[2]];
    const c0 = pts[0]; const ref = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; const u = nrm(crs(n, ref)), v = crs(n, u);
    const P2 = pts.map((p) => { const d = sub(p, c0); return new THREE.Vector2(dot(d, u), dot(d, v)); });
    let tris; try { tris = THREE.ShapeUtils.triangulateShape(P2, []); } catch { return; }
    for (const t of tris) { const a = pts[t[0]], b = pts[t[1]], c = pts[t[2]]; const fn = crs(sub(b, a), sub(c, a)); if (Math.hypot(fn[0], fn[1], fn[2]) < 1e-7) continue;
      const ua = [a[0] * uvScale, a[1] * uvScale], ub = [b[0] * uvScale, b[1] * uvScale], uc = [c[0] * uvScale, c[1] * uvScale];
      if (dot(fn, n) >= 0) this.tri(a, b, c, [ua, ub, uc]); else this.tri(a, c, b, [ua, uc, ub]); }
  }
  // 沿 3D 折线扫掠矩形截面（拉索/栏杆/屋檐弧板）：width 沿 side 向，thick 沿 up 向
  ribbon(path, side, up, width, thick, uvScale = 1) {
    const s = nrm(side), u = nrm(up); const ring = (p) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [p[0] + s[0] * a * width / 2 + u[0] * b * thick / 2, p[1] + s[1] * a * width / 2 + u[1] * b * thick / 2, p[2] + s[2] * a * width / 2 + u[2] * b * thick / 2]);
    const secs = path.map(ring); let dist = 0;
    for (let k = 0; k + 1 < secs.length; k++) { const A = secs[k], B = secs[k + 1]; const L = Math.hypot(path[k + 1][0] - path[k][0], path[k + 1][1] - path[k][1], path[k + 1][2] - path[k][2]);
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(A[i], A[j], B[j], B[i], [[0, dist / uvScale], [1, dist / uvScale], [1, (dist + L) / uvScale], [0, (dist + L) / uvScale]]); } dist += L; }
  }
  // 两点之间的棱柱（拉索、杆件）：sides 边
  strut(a, b, r, sides = 4) { const d = nrm(sub(b, a)); const up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; const u = nrm(crs(d, up)), w = nrm(crs(d, u)); const ring = (p) => Array.from({ length: sides }, (_, i) => { const t = (i / sides) * TAU; const c = Math.cos(t) * r, s = Math.sin(t) * r; return [p[0] + u[0] * c + w[0] * s, p[1] + u[1] * c + w[1] * s, p[2] + u[2] * c + w[2] * s]; });
    const A = ring(a), B = ring(b); for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; this.quad(A[i], B[i], B[j], A[j], [[0, 0], [0, 1], [1, 1], [1, 0]]); } }
  tubePath(pts, r, sides = 6, closed = false) { for (let i = 0; i + 1 < pts.length; i++) this.strut(pts[i], pts[i + 1], r, sides); if (closed && pts.length > 2) this.strut(pts[pts.length - 1], pts[0], r, sides); }
  build() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    g.setIndex(this.c > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1));
    g.computeBoundingSphere(); return g; }
  // 加到组：返回 mesh（并累计模块三角面统计）
  mesh(mat, parent, shadow = true, name = '') { const m = new THREE.Mesh(this.build(), mat); m.castShadow = shadow; m.receiveShadow = true; if (name) m.name = name; if (parent) parent.add(m); STATS.tris += this.tris; STATS.meshes++; return m; }
}
export const STATS = { tris: 0, meshes: 0, add(tris, meshes = 1) { this.tris += tris; this.meshes += meshes; } };

// ---------------------------------------------------------------- 贴图
export function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; const ctx = c.getContext('2d'); draw(ctx, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; return t; }
const rgb = (r, g, b) => `rgb(${r | 0},${g | 0},${b | 0})`;
const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/**
 * 立面贴图：cols 跨 × rows 层（每格一跨/一层；第 0 层在贴图底部）。
 * style: { wall, wallTop(层间板带色), bandH(板带高度 0..1), glass, glass2, glassVar, mullion(竖向分隔线宽 0..1), lit(亮灯概率), litColors, bayDiv(每跨细分数), balcony, seed, line(层间暗线), vary }
 * 返回 { map, emissiveMap, cols, rows, px, py }；UV：u = 周长米 / (cols*px 米?) —— 由调用者用 tileW/tileH 控制，一般 tileW=cols*跨宽, tileH=rows*层高
 */
export function facadeTex(cols, rows, style, seed = 1, px = 24, py = 10) {
  const W = cols * px, H = rows * py; const R = rng(seed);
  const wall = hex(style.wall ?? 0xd8d2c6), wallTop = style.wallTop != null ? hex(style.wallTop) : null, glass = hex(style.glass ?? 0x3a4a58), glass2 = hex(style.glass2 ?? 0x8ea4b4);
  const litColors = (style.litColors ?? [0xffd9a0, 0xfff1d6, 0xcfe0ff]).map(hex); const litP = style.lit ?? 0.35; const bandH = style.bandH ?? 0.28; const mull = style.mullion ?? 0; const div = style.bayDiv ?? 1; const dark = hex(style.line ?? 0x000000);
  const N = cols * rows; const shade = new Float32Array(N); const litMask = new Uint8Array(N); const litCol = new Array(N);
  for (let i = 0; i < N; i++) { shade[i] = R(); const r = (i / cols) | 0; const on = R() < litP && !(style.litRows && !style.litRows(r, i % cols)); litMask[i] = on ? 1 : 0; litCol[i] = litColors[(R() * litColors.length) | 0]; }
  const a = document.createElement('canvas'); a.width = W; a.height = H; const ac = a.getContext('2d');
  const e = document.createElement('canvas'); e.width = W; e.height = H; const ec = e.getContext('2d');
  ac.fillStyle = rgb(...wall); ac.fillRect(0, 0, W, H); ec.fillStyle = '#000'; ec.fillRect(0, 0, W, H);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x0 = c * px, y0 = (rows - 1 - r) * py; const k = r * cols + c; const g = mixc(glass, glass2, shade[k] * (style.glassVar ?? 0.6));
    if (wallTop && bandH > 0) { ac.fillStyle = rgb(...wallTop); ac.fillRect(x0, y0 + py * (1 - bandH), px, py * bandH + 0.5); }
    const wy = y0, wh = py * (1 - bandH); const inset = style.balcony ? px * 0.08 : 0;
    for (let s = 0; s < div; s++) { const sx = x0 + (px * s) / div + (mull ? px * mull * 0.5 : 0), sw = px / div - (mull ? px * mull : 0);
      ac.fillStyle = rgb(...g); ac.fillRect(sx + inset, wy, Math.max(1, sw - inset * 2), wh);
      if (style.balcony) { ac.fillStyle = rgb(...mixc(wall, [255, 255, 255], 0.15)); ac.fillRect(sx, wy + wh * 0.55, sw, wh * 0.45); }
      if (mull) { ac.fillStyle = rgb(...mixc(wall, [0, 0, 0], 0.25)); ac.fillRect(sx + sw, wy, px * mull, wh); }
      if (litMask[k] && (div === 1 || R() < 0.85)) { const lc = litCol[k]; const dim = 0.55 + 0.45 * R(); ec.fillStyle = rgb(lc[0] * dim, lc[1] * dim, lc[2] * dim); ec.fillRect(sx + inset + 1, wy + 0.5, Math.max(1, sw - inset * 2 - 2), wh - 1); }
    }
    if (style.line) { ac.fillStyle = rgb(...dark); ac.fillRect(x0, y0, px, 1); }
    if (style.vary) { ac.fillStyle = `rgba(0,0,0,${(0.06 * (1 - shade[k])).toFixed(3)})`; ac.fillRect(x0, y0, px, py); }
  }
  const mk = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };
  return { map: mk(a), emissiveMap: mk(e), cols, rows, px, py };
}

// ---------------------------------------------------------------- 材质
/**
 * 带夜间窗光的 PBR 立面材质：emissiveMap × uNight × night。
 * show=true 时参与幻彩咏香江（随 uShow 渐变）；anim>0 时发光随时间轻微流动（LED 幕墙）。
 */
export function facade(opts) {
  const m = new THREE.MeshStandardMaterial({ color: opts.color ?? 0xffffff, map: opts.map || null, emissiveMap: opts.emissiveMap || null, emissive: new THREE.Color(opts.emissive ?? 0xffffff), roughness: opts.roughness ?? 0.7, metalness: opts.metalness ?? 0.05, envMapIntensity: opts.envMapIntensity ?? 1.0, side: opts.side ?? THREE.FrontSide, transparent: !!opts.transparent, opacity: opts.opacity ?? 1, flatShading: !!opts.flatShading });
  const night = opts.night ?? 1, show = !!opts.show, anim = opts.anim ?? 0, showI = opts.showI ?? 0.6, hasE = !!opts.emissiveMap; const gradY = opts.gradY || null; const wp = show || !!gradY;
  m.onBeforeCompile = (s) => {
    s.uniforms.uNight = U.uNight; s.uniforms.uNightI = { value: night }; s.uniforms.uShowI = { value: showI }; s.uniforms.uTime = U.uTime; s.uniforms.uShow = U.uShow; s.uniforms.uShowT = U.uShowT; s.uniforms.uGradYK = { value: new THREE.Vector2(gradY ? gradY[0] : 0, gradY ? gradY[1] : 1) };
    let head = 'uniform float uNight; uniform float uNightI; uniform float uShowI;\n';
    if (wp) head += 'varying vec3 vWPosKw; varying vec3 vWNrmKw;\n';
    if (gradY) head += 'uniform vec2 uGradYK;\n';
    if (show) head += 'uniform float uShow; uniform float uShowT;\n';
    if (anim > 0) head += 'uniform float uTime;\n';
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + head);
    if (wp) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPosKw; varying vec3 vWNrmKw;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPosKw = (modelMatrix * vec4(transformed, 1.0)).xyz; vWNrmKw = normalize(mat3(modelMatrix) * normal);');
    let add = 'totalEmissiveRadiance *= uNightI * uNight;';
    if (gradY) add += ` totalEmissiveRadiance *= (1.0 - smoothstep(uGradYK.x, uGradYK.y, vWPosKw.y));`;
    if (anim > 0 && hasE) add += '{ totalEmissiveRadiance *= 0.86 + 0.14 * sin(uTime * 1.1 + vEmissiveMapUv.y * 60.0); }';
    if (show) add += `{ float wv = sin(vWPosKw.x * 0.011 - uShowT * 2.2 + vWPosKw.z * 0.006); vec3 sc = 0.5 + 0.5 * cos(6.2831 * (wv + vec3(0.0, 0.33, 0.67)) + uShowT); totalEmissiveRadiance += sc * uShow * uShowI * (0.35 + 0.65 * abs(vWNrmKw.y)); }`;
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + add);
  };
  m.customProgramCacheKey = () => `kwf|${show}|${anim > 0}|${!!gradY}|${hasE}`;   // showI/night/gradY 走 uniform，不进缓存键
  return m;
}

/** 夜间自发光材质（核心层 std 的封装，保持 API 一致） */
export const night = (opts) => std(opts);

/** 文字招牌（透明贴图平面，夜间发光） */
export function textPlane(text, w, h, opts = {}) {
  const c = document.createElement('canvas'); const W = opts.w || 512, H = opts.h || 128; c.width = W; c.height = H; const g = c.getContext('2d');
  g.font = `${opts.weight || 'bold'} ${opts.size || Math.round(H * 0.62)}px ${opts.font || '"Microsoft YaHei","PingFang SC","Noto Sans SC",sans-serif'}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = opts.color || '#ffffff'; g.fillText(text, W / 2, H / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6, metalness: 0, emissive: new THREE.Color(opts.emissive ?? 0xffffff), emissiveMap: t, emissiveIntensity: 0, depthWrite: false, side: opts.side ?? THREE.FrontSide });
  m.onBeforeCompile = (s) => { s.uniforms.uNight = U.uNight; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= uNight * ' + (opts.glow ?? 2.0).toFixed(2) + ' + 0.15;'); };
  m.customProgramCacheKey = () => 'kwtext' + (opts.glow ?? 2.0);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); return mesh;
}

/** 常亮 LED/灯带（白天也亮）：emissive × (0.35 + 0.65 uNight) */
export function led(color, intensity = 2.0) {
  const m = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: new THREE.Color(color), emissiveIntensity: intensity, roughness: 0.5 });
  m.onBeforeCompile = (s) => { s.uniforms.uNight = U.uNight; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 0.35 + 0.65 * uNight;'); };
  m.customProgramCacheKey = () => 'kwled';
  return m;
}

/** 纯色 PBR（不发光；同参数共用实例，便于静态合批） */
const _plainCache = new Map();
export function plain(color, roughness = 0.8, metalness = 0, extra = {}) { const k = 'p|' + color + '|' + roughness + '|' + metalness + '|' + JSON.stringify(extra); if (_plainCache.has(k)) return _plainCache.get(k); const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: 1.0, ...extra }); _plainCache.set(k, m); return m; }
/** 反光玻璃（不发光；同参数共用实例） */
const _glassCache = new Map();
export function glassy(color, roughness = 0.15, metalness = 0.6) { const k = 'g|' + color + '|' + roughness + '|' + metalness; if (_glassCache.has(k)) return _glassCache.get(k); const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: 1.3 }); _glassCache.set(k, m); return m; }
// ---------------------------------------------------------------- 更多材质
let _white = null;
function whiteTex() { if (_white) return _white; const d = new Uint8Array([255, 255, 255, 255]); const t = new THREE.DataTexture(d, 1, 1); t.needsUpdate = true; return (_white = t); }
/** LED 媒体幕墙：白天为深色陶瓷管竖线立面，夜间显示缓慢流动的抽象影像（程序化，仅随 uNight 点亮）。
 *  scale：影像图案倍率（越大越细）；key：同参数共用材质实例的缓存键 */
const _ledScreens = new Map();
export function ledScreen({ base = 0x24483a, glow = 1.0, lines = 90, speed = 0.05, scale = 1.0, key = 'a' } = {}) {
  const ck = [base, glow, lines, speed, scale].join('|'); if (_ledScreens.has(ck)) return _ledScreens.get(ck);
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, map: whiteTex(), roughness: 0.5, metalness: 0.15 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uNight = U.uNight; s.uniforms.uTime = U.uTime; s.uniforms.uGlow = { value: glow }; s.uniforms.uLines = { value: lines }; s.uniforms.uBase = { value: new THREE.Color(base) }; s.uniforms.uSpeed = { value: speed }; s.uniforms.uScale = { value: scale };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight; uniform float uTime; uniform float uGlow; uniform float uLines; uniform vec3 uBase; uniform float uSpeed; uniform float uScale;')
      .replace('#include <color_fragment>', `#include <color_fragment>
{ vec2 kUv = vMapUv; float kLn = 0.5 + 0.5 * sin(kUv.x * uLines * 6.2831); diffuseColor.rgb = mix(uBase * 0.7, uBase * 1.25, kLn); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ vec2 kUv = vMapUv; float kT = uTime * uSpeed; float kLn = 0.5 + 0.5 * sin(kUv.x * uLines * 6.2831);
  vec2 kp = vec2(kUv.x * 3.0 * uScale + kT, kUv.y * 1.6 * uScale - kT * 0.6);
  float kw = sin(kp.x * 6.2831 + sin(kp.y * 3.1 + kT * 2.0) * 1.5); float kv = sin(kp.y * 4.4 - kT * 1.5 + sin(kp.x * 2.3) * 1.2);
  vec3 kc = mix(vec3(0.12, 0.5, 0.42), vec3(0.95, 0.86, 0.62), smoothstep(-0.6, 0.7, kw)); kc = mix(kc, vec3(0.9, 0.32, 0.26), smoothstep(0.5, 0.9, kv) * 0.7);
  kc = mix(kc, vec3(1.0), smoothstep(0.8, 1.0, sin(kUv.y * 9.0 + kT * 3.0) * 0.5 + 0.5) * 0.35);
  totalEmissiveRadiance += kc * uNight * uGlow * (0.55 + 0.45 * kLn); }`);
  };
  m.customProgramCacheKey = () => 'kwledscreen' + ck;
  _ledScreens.set(ck, m); return m;
}

// ---------------------------------------------------------------- 植栽 / 灯杆 / 屋顶弧板
let _treeGeo = null;
function treeGeometry() {
  if (_treeGeo) return _treeGeo; const mb = new MB(); mb.strut([0, 0, 0], [0, 3.4, 0], 0.2, 4);
  const blob = (r, cx, cy, cz, sy) => { const g = new THREE.IcosahedronGeometry(r, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i += 3) mb.tri([p.getX(i) + cx, p.getY(i) * sy + cy, p.getZ(i) + cz], [p.getX(i + 1) + cx, p.getY(i + 1) * sy + cy, p.getZ(i + 1) + cz], [p.getX(i + 2) + cx, p.getY(i + 2) * sy + cy, p.getZ(i + 2) + cz]); };
  blob(2.7, 0, 5.6, 0, 0.85); blob(1.8, 0.9, 7.6, 0.5, 0.9);
  _treeGeo = mb.build(); return _treeGeo;
}
/** 实例化低多边形树：spots = [[x, y, z, scale, hueJitter], ...] */
export function makeTrees(parent, spots, name = 'trees') {
  if (!spots.length) return null; const geo = treeGeometry(); const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, flatShading: true });
  const mesh = new THREE.InstancedMesh(geo, mat, spots.length); mesh.frustumCulled = false; mesh.name = name; mesh.receiveShadow = true; mesh.castShadow = false; mesh.raycast = () => {};
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
  spots.forEach(([x, y, z, sc, r], k) => { p.set(x, y, z); q.setFromAxisAngle(up, r * 6.283); s.set(sc, sc * (0.85 + r * 0.4), sc); m.compose(p, q, s); mesh.setMatrixAt(k, m); col.setHSL(0.24 + r * 0.07, 0.5, 0.2 + r * 0.08); mesh.setColorAt(k, col); });
  mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; parent.add(mesh); STATS.add(48 * spots.length); return mesh;
}
/** 路灯：poleMB（杆）/ headMB（夜间发光灯头）。返回灯头位置 */
export function lampPost(poleMB, headMB, x, y, z, h = 8, r = 0.12) { poleMB.strut([x, y, z], [x, y + h, z], r, 4); headMB.box(x, z, y + h - 0.3, y + h + 0.25, 1.6, 0.6); return [x, y + h, z]; }
/** 屋顶弧形檐板（Sorrento/天玺/君临天下等的 curved crown）：沿 dir 方向横跨屋顶，中部抬升 rise */
export function arcCrown(mb, c, half, dir, yTop, rise, depth, thick = 1.4, lift = 0.8, perpOff = 0, segs = 10) {
  const px = -dir[1], pz = dir[0]; const path = [];
  for (let i = 0; i <= segs; i++) { const s = i / segs, t = s * 2 - 1; const h = Math.sqrt(Math.max(0, 1 - t * t * 0.75)); path.push([c[0] + dir[0] * t * half + px * perpOff, yTop + lift + rise * h, c[1] + dir[1] * t * half + pz * perpOff]); }
  mb.ribbon(path, [px, 0, pz], [0, 1, 0], depth, thick, 4); return path;
}