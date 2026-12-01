// 尖沙咀地标模块共用工具：几何累积 / 程序化立面贴图 / 夜间发光材质 / 实例化。
// 只被 src/landmarks/kowloon-tst.js 及 kowloon-tst/*.js 使用，不改动核心层。
import * as THREE from 'three';
import { U } from '../../core/env.js';

export const V = (x, y, z) => [x, y, z];
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// 可重复的伪随机数（保证每次构建贴图一致）
export function rng(seed = 1) { let s = (seed * 2654435761) >>> 0 || 7; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// ---------------------------------------------------------------- 环（轮廓）工具
export const ringArea = (r) => { let a = 0; for (let i = 0, n = r.length; i < n; i++) { const p = r[i], q = r[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
export const ringCentroid = (r) => { let x = 0, z = 0; for (const p of r) { x += p[0]; z += p[1]; } return [x / r.length, z / r.length]; };
export function ringBBox(r) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const p of r) { a = Math.min(a, p[0]); c = Math.max(c, p[0]); b = Math.min(b, p[1]); d = Math.max(d, p[1]); } return { x0: a, z0: b, x1: c, z1: d, w: c - a, d: d - b, cx: (a + c) / 2, cz: (b + d) / 2 }; }
export const perimeter = (r) => { let L = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; L += Math.hypot(q[0] - p[0], q[1] - p[1]); } return L; };
// 多边形按顶点法线向内(d<0)/向外(d>0)偏移（适用于凸多边形或圆角多边形）
export function offsetRing(r, d) {
  const n = r.length, pos = ringArea(r) > 0, out = [];
  for (let i = 0; i < n; i++) { const p0 = r[(i - 1 + n) % n], p1 = r[i], p2 = r[(i + 1) % n];
    const e1 = [p1[0] - p0[0], p1[1] - p0[1]], e2 = [p2[0] - p1[0], p2[1] - p1[1]]; const l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1;
    // 外法线：正面积环取 (dz,-dx)
    const s = pos ? 1 : -1; const n1 = [s * e1[1] / l1, -s * e1[0] / l1], n2 = [s * e2[1] / l2, -s * e2[0] / l2];
    let nx = n1[0] + n2[0], nz = n1[1] + n2[1]; const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
    const cosH = Math.max(0.35, nx * n1[0] + nz * n1[1]);
    out.push([p1[0] + nx * d / cosH, p1[1] + nz * d / cosH]); }
  return out;
}
// 多边形按缩放因子围绕中心缩放（简单可靠的内缩替代）
export function scaleRing(r, f, c) { const [cx, cz] = c || ringCentroid(r); return r.map(([x, z]) => [cx + (x - cx) * f, cz + (z - cz) * f]); }
// 矩形环（逆时针，x,z）
export const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
// 圆/椭圆环
export function ellipse(cx, cz, rx, rz, n = 32, rot = 0) { const o = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const x = Math.cos(a) * rx, z = Math.sin(a) * rz; o.push([cx + x * Math.cos(rot) - z * Math.sin(rot), cz + x * Math.sin(rot) + z * Math.cos(rot)]); } return o; }
export const pointIn = (x, z, r) => { let inside = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside; } return inside; };
// 旋转矩形环：中心、长(沿局部 x)、宽、绕 y 旋转角（与 Object3D.rotation.y 同向）
export const rotRect = (cx, cz, len, wid, rot) => [[len / 2, wid / 2], [-len / 2, wid / 2], [-len / 2, -wid / 2], [len / 2, -wid / 2]].map(([x, z]) => [cx + x * Math.cos(rot) - z * Math.sin(rot), cz - x * Math.sin(rot) + z * Math.cos(rot)]);
// 沿环按弧长等距取样（可内缩）
export function resample(ring, step, inset = 0) {
  const r = inset ? offsetRing(ring, -inset) : ring; const out = []; let acc = step * 0.5;
  for (let k = 0; k < r.length; k++) { const a = r[k], b = r[(k + 1) % r.length]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); let t = acc; while (t < l) { out.push([a[0] + ((b[0] - a[0]) * t) / l, a[1] + ((b[1] - a[1]) * t) / l]); t += step; } acc = t - l; }
  return out;
}
// 圆盘（法线朝外的扇形三角），nx,nz 为朝向；用于钟面
export function disc(g, cx, yC, cz, nx, nz, R, seg = 24) { const rx = nz, rz = -nx; const c0 = V(cx, yC, cz); for (let i = 0; i < seg; i++) { const t0 = (i / seg) * Math.PI * 2, t1 = ((i + 1) / seg) * Math.PI * 2; const pt = (t) => V(cx + rx * Math.cos(t) * R, yC + Math.sin(t) * R, cz + rz * Math.cos(t) * R); g.tri(c0, pt(t0), pt(t1), [[0.5, 0.5], [0.5 + 0.5 * Math.cos(t0), 0.5 + 0.5 * Math.sin(t0)], [0.5 + 0.5 * Math.cos(t1), 0.5 + 0.5 * Math.sin(t1)]], V(nx, 0, nz)); } }
// 用竖直线 x=X 裁剪多边形（Sutherland–Hodgman）：keepGreater=true 保留 x≥X 的部分
export function clipX(ring, X, keepGreater) {
  const out = []; const n = ring.length; const inside = (p) => (keepGreater ? p[0] >= X : p[0] <= X);
  for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; const ia = inside(a), ib = inside(b); if (ia) out.push(a); if (ia !== ib) { const t = (X - a[0]) / (b[0] - a[0]); out.push([X, a[1] + (b[1] - a[1]) * t]); } }
  return out;
}

// ---------------------------------------------------------------- 几何累积器
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function norm(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
export const faceNormal = (a, b, c) => norm(cross(sub(b, a), sub(c, a)));

export class Geo {
  constructor() { this.p = []; this.n = []; this.uv = []; this.col = []; this.i = []; this.c = 0; this.cur = [1, 1, 1]; }
  get tris() { return this.i.length / 3; }
  // 四边形。nrm 省略 → 用面法线；[x,y,z] → 期望法线（自动纠正绕序）；[[x,y,z]×4] → 每顶点法线（用于平滑曲面）
  quad(p0, p1, p2, p3, uvs, nrm) {
    let pts = [p0, p1, p2, p3], uu = uvs || [[0, 0], [1, 0], [1, 1], [0, 1]], nn;
    const f = faceNormal(p0, p1, p2);
    if (nrm && Array.isArray(nrm[0])) {
      nn = nrm; const avg = norm([nrm[0][0] + nrm[1][0] + nrm[2][0] + nrm[3][0], nrm[0][1] + nrm[1][1] + nrm[2][1] + nrm[3][1], nrm[0][2] + nrm[1][2] + nrm[2][2] + nrm[3][2]]);
      if (f[0] * avg[0] + f[1] * avg[1] + f[2] * avg[2] < 0) { pts = [p0, p3, p2, p1]; uu = [uvs[0], uvs[3], uvs[2], uvs[1]]; nn = [nrm[0], nrm[3], nrm[2], nrm[1]]; }
    } else {
      const want = nrm || f; if (f[0] * want[0] + f[1] * want[1] + f[2] * want[2] < 0) { pts = [p0, p3, p2, p1]; uu = [uu[0], uu[3], uu[2], uu[1]]; }
      nn = [want, want, want, want];
    }
    const b = this.c;
    for (let k = 0; k < 4; k++) { const p = pts[k]; this.p.push(p[0], p[1], p[2]); this.n.push(nn[k][0], nn[k][1], nn[k][2]); this.uv.push(uu[k][0], uu[k][1]); this.col.push(this.cur[0], this.cur[1], this.cur[2]); }
    this.i.push(b, b + 1, b + 2, b, b + 2, b + 3); this.c += 4;
  }
  tri(a, b, c, uvs, nrm) {
    let pts = [a, b, c], uu = uvs || [[0, 0], [1, 0], [0, 1]], nn;
    const f = faceNormal(a, b, c);
    if (nrm && Array.isArray(nrm[0])) { nn = nrm; } else { const want = nrm || f; if (f[0] * want[0] + f[1] * want[1] + f[2] * want[2] < 0) { pts = [a, c, b]; uu = [uu[0], uu[2], uu[1]]; } nn = [want, want, want]; }
    const b0 = this.c; for (let k = 0; k < 3; k++) { const p = pts[k]; this.p.push(p[0], p[1], p[2]); this.n.push(nn[k][0], nn[k][1], nn[k][2]); this.uv.push(uu[k][0], uu[k][1]); this.col.push(this.cur[0], this.cur[1], this.cur[2]); }
    this.i.push(b0, b0 + 1, b0 + 2); this.c += 3;
  }
  // 平移
  translate(dx, dy, dz) { for (let k = 0; k < this.p.length; k += 3) { this.p[k] += dx; this.p[k + 1] += dy; this.p[k + 2] += dz; } return this; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.col), 3));
    g.setIndex(this.c > 65000 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1));
    return g;
  }
}

// ---------------------------------------------------------------- 墙面 / 屋顶 / 棱柱
// 环每条边的外法线（与环的绕向无关）
export function edgeOut(ring, k) { const n = ring.length, a = ring[k], b = ring[(k + 1) % n]; const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; const s = ringArea(ring) > 0 ? 1 : -1; return { a, b, dx, dz, l, n: [s * dz / l, -s * dx / l] }; }

// 沿环生成竖直墙面。o: { yBase, tileW, tileH, bay, minBay, u0 }。返回生成的边信息列表（供上层决定短边用素面材质）
export function walls(g, ring, y0, y1, o = {}) {
  const out = []; const n = ring.length; const pos = ringArea(ring) > 0;
  for (let k = 0; k < n; k++) {
    // 使 a→b 对外部观察者为从左到右（贴图文字不镜像），法线朝外
    let a = ring[k], b = ring[(k + 1) % n]; if (pos) [a, b] = [b, a];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; const nn = pos ? [-dz / l, dx / l] : [dz / l, -dx / l];
    if (l < 0.02) continue;
    if (o.minBay && l < o.minBay) { out.push({ k, a, b, dx, dz, l, n: nn, skipped: true }); continue; }
    let u1 = 1, u0 = o.u0 || 0;
    if (o.tileW) { const bays = Math.max(1, Math.round(l / (o.bay || 3))); u1 = u0 + (bays * (o.bay || 3)) / o.tileW; }
    const v0 = o.tileH ? (y0 - (o.yBase ?? y0)) / o.tileH : 0, v1 = o.tileH ? (y1 - (o.yBase ?? y0)) / o.tileH : 1;
    g.quad(V(a[0], y0, a[1]), V(b[0], y0, b[1]), V(b[0], y1, b[1]), V(a[0], y1, a[1]), [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], V(nn[0], 0, nn[1]));
    out.push({ k, a, b, dx, dz, l, n: nn, skipped: false });
  }
  return out;
}
// 平面顶盖/底盖：rings[0] 外环，其余为洞。want: 期望法线（默认朝上）
export function cap(g, rings, y, o = {}) {
  const contour = rings[0].map(([x, z]) => new THREE.Vector2(x, z)); const holes = rings.slice(1).map((r) => r.map(([x, z]) => new THREE.Vector2(x, z)));
  let tris; try { tris = THREE.ShapeUtils.triangulateShape(contour, holes); } catch { return 0; }
  const all = [...rings[0], ...rings.slice(1).flat()]; const want = o.want || [0, 1, 0]; const s = o.uvScale || 0.1; const b = rings[0].length ? ringCentroid(rings[0]) : [0, 0];
  for (const t of tris) { const P = t.map((i) => all[i]); g.tri(V(P[0][0], y, P[0][1]), V(P[1][0], y, P[1][1]), V(P[2][0], y, P[2][1]), P.map((p) => [(p[0] - b[0]) * s, (p[1] - b[1]) * s]), V(want[0], want[1], want[2])); }
  return tris.length;
}
// 棱柱：墙面 + 顶盖
export function prism(g, ring, y0, y1, o = {}) { walls(g, ring, y0, y1, o); if (o.cap !== false) cap(g, [ring], y1, o); }
// 轴对齐盒子（可带贴图 uv）
export function box(g, x0, y0, z0, x1, y1, z1, o = {}) {
  const r = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; prism(g, r, y0, y1, o);
}
// 任意两点之间的方杆（斜柱、桁架杆、栏杆立柱等）。w: 截面宽
export function strut(g, a, b, w = 0.4) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(...d) || 1; const u = d.map((v) => v / l);
  let s = cross([0, 1, 0], u); if (Math.hypot(...s) < 1e-3) s = [1, 0, 0]; const sl = Math.hypot(...s); s = s.map((v) => v / sl); const t = cross(u, s);
  const h = w / 2; const c = (p, i, k) => [p[0] + s[0] * i * h + t[0] * k * h, p[1] + s[1] * i * h + t[1] * k * h, p[2] + s[2] * i * h + t[2] * k * h];
  const A = [c(a, 1, 1), c(a, -1, 1), c(a, -1, -1), c(a, 1, -1)], B = [c(b, 1, 1), c(b, -1, 1), c(b, -1, -1), c(b, 1, -1)];
  for (let k = 0; k < 4; k++) { const k2 = (k + 1) % 4; const nrm = [s[0] * ((k === 0 || k === 3) ? 1 : -1) + t[0] * ((k === 0 || k === 1) ? 1 : -1), s[1] * ((k === 0 || k === 3) ? 1 : -1) + t[1] * ((k === 0 || k === 1) ? 1 : -1), s[2] * ((k === 0 || k === 3) ? 1 : -1) + t[2] * ((k === 0 || k === 1) ? 1 : -1)];
    g.quad(A[k], A[k2], B[k2], B[k], [[0, 0], [1, 0], [1, l], [0, l]], nrm); }
  g.quad(B[0], B[1], B[2], B[3], null, u); g.quad(A[3], A[2], A[1], A[0], null, u.map((v) => -v));
}
// 带斜率的矩形平面（a 低、b 高的斜面等），p0..p3 逆时针
export function slab(g, p0, p1, p2, p3, uvs, nrm) { g.quad(p0, p1, p2, p3, uvs, nrm); }

// 高度场实体：顶面高度 = g0 + h(u)，只随轴向坐标 u（x 或 z）变化；墙面竖直；沿轴切条以保证曲线平滑。
export function loftX(gWall, gRoof, ring, g0, hFn, step = 1.5, axis = 'x') {
  const swap = axis !== 'x'; const R = swap ? ring.map(([x, z]) => [z, x]) : ring;
  const P3 = (u, v, y) => (swap ? [v, y, u] : [u, y, v]); // (u,v) → 世界坐标
  const bb = ringBBox(R); const xs = new Set();
  for (let x = bb.x0; x < bb.x1; x += step) xs.add(+x.toFixed(3)); xs.add(+bb.x0.toFixed(3)); xs.add(+bb.x1.toFixed(3)); for (const p of R) xs.add(+p[0].toFixed(3));
  const X = [...xs].sort((a, b) => a - b); const n = R.length; const pos = ringArea(R) > 0;
  // 竖直线与多边形的交点 → v 区间
  const spans = (x) => { const zs = []; for (let k = 0; k < n; k++) { const a = R[k], b = R[(k + 1) % n]; if ((a[0] <= x && b[0] > x) || (b[0] <= x && a[0] > x)) zs.push(a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])); } zs.sort((p, q) => p - q); const o = []; for (let i = 0; i + 1 < zs.length; i += 2) o.push([zs[i], zs[i + 1]]); return o; };
  const up = swap ? [0, 1, 0] : [0, 1, 0]; const y = (x) => g0 + hFn(x); const s = 0.1;
  for (let i = 0; i + 1 < X.length; i++) {
    const xa = X[i], xb = X[i + 1]; if (xb - xa < 1e-4) continue; const sa = spans(xa + 1e-4), sb = spans(xb - 1e-4); const m = Math.max(sa.length, sb.length);
    for (let j = 0; j < m; j++) { const A = sa[j] || sa[sa.length - 1] || sb[j], B = sb[j] || sb[sb.length - 1] || A; if (!A || !B) continue;
      if (Math.abs(A[1] - A[0]) < 1e-3 && Math.abs(B[1] - B[0]) < 1e-3) continue;
      const q = [P3(xa, A[0], y(xa)), P3(xa, A[1], y(xa)), P3(xb, B[1], y(xb)), P3(xb, B[0], y(xb))];
      const uv = [[xa * s, A[0] * s], [xa * s, A[1] * s], [xb * s, B[1] * s], [xb * s, B[0] * s]];
      gRoof.quad(q[0], q[1], q[2], q[3], uv, up); }
  }
  // 墙面：每条环边按切条 u 细分
  for (let k = 0; k < n; k++) {
    const a = R[k], b = R[(k + 1) % n]; const dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; const sgn = pos ? 1 : -1; let nu = sgn * dz / l, nv = -sgn * dx / l;
    const nn = swap ? [nv, 0, nu] : [nu, 0, nv];
    const ts = [0, 1]; if (Math.abs(dx) > 1e-6) { const lo = Math.min(a[0], b[0]), hi = Math.max(a[0], b[0]); for (const x of X) if (x > lo && x < hi) ts.push((x - a[0]) / dx); ts.sort((p, q) => p - q); }
    let acc = 0;
    for (let i = 0; i + 1 < ts.length; i++) { const t0 = ts[i], t1 = ts[i + 1]; if (t1 - t0 < 1e-6) continue; const u0 = acc; acc += (t1 - t0) * l; const u1 = acc; const p0 = P3(a[0] + dx * t0, a[1] + dz * t0, g0), p1 = P3(a[0] + dx * t1, a[1] + dz * t1, g0);
      const p2 = P3(a[0] + dx * t1, a[1] + dz * t1, y(a[0] + dx * t1)), p3 = P3(a[0] + dx * t0, a[1] + dz * t0, y(a[0] + dx * t0));
      gWall.quad(p0, p1, p2, p3, [[u0 * s, 0], [u1 * s, 0], [u1 * s, hFn(a[0] + dx * t1) * s], [u0 * s, hFn(a[0] + dx * t0) * s]], nn); }
  }
  return X.length - 1;
}

// ---------------------------------------------------------------- 旋转体 / 基本体
// profile: [[r, y], ...] 从下到上；返回带平滑法线的 BufferGeometry（放在 cx, cz）
export function lathe(profile, segs = 32, cx = 0, cz = 0, thetaStart = 0, thetaLen = Math.PI * 2) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y));
  const g = new THREE.LatheGeometry(pts, segs, thetaStart, thetaLen); g.translate(cx, 0, cz); return g;
}
export function sphereDome(rx, ry, rz, cx, y0, cz, thetaLen = Math.PI / 2, w = 48, h = 24) {
  const g = new THREE.SphereGeometry(1, w, h, 0, Math.PI * 2, 0, thetaLen); g.scale(rx, ry, rz); g.translate(cx, y0, cz); return g;
}
export function cylinder(r0, r1, h, cx, y0, cz, segs = 16, open = false) { const g = new THREE.CylinderGeometry(r1, r0, h, segs, 1, open); g.translate(cx, y0 + h / 2, cz); return g; }

// ---------------------------------------------------------------- 程序化贴图
function canvasTex(c, srgb = true) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; return t; }
function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
const rgb = (r, g, b) => `rgb(${r | 0},${g | 0},${b | 0})`;

/**
 * 立面贴图组：白天颜色 map / 夜间亮灯 emissive / (G=粗糙度,B=金属度) rm。一块贴图 = cols 开间 × rows 层。
 * style: stone | glass | band | hotel | gold | winwall | plain
 */
export function tileSet(style, o = {}) {
  const cols = o.cols ?? 8, rows = o.rows ?? 8, px = o.px ?? 128, W = cols * px, H = rows * px;
  const rnd = rng(o.seed ?? 11);
  const litRatio = o.lit ?? 0.45, [cd, xd] = mk(W, H), [ce, xe] = mk(W, H), [cr, xr] = mk(W, H);
  xd.fillStyle = rgb(o.wall ?? 214, (o.wall ?? 214) - 4, (o.wall ?? 214) - 12); xd.fillRect(0, 0, W, H);
  xe.fillStyle = '#000'; xe.fillRect(0, 0, W, H);
  xr.fillStyle = rgb(0, o.rough ?? 230, o.metal ?? 0); xr.fillRect(0, 0, W, H);
  const skyTop = o.skyTop || [150, 172, 196], skyBot = o.skyBot || [62, 78, 98];
  const warm = [255, 214, 160], cool = [214, 230, 255], win = o.win || [30, 40, 52];
  // 夜间亮灯按"整层"成簇（玻璃幕墙/横带立面）：某些层整体亮、某些层整体暗，更像真实办公楼
  const rowRnd = rng((o.seed ?? 11) * 7 + 3); const rowOn = []; for (let r = 0; r < rows; r++) rowOn.push(rowRnd() < (o.floorLit ?? 0.72));
  const clustered = style === 'glass' || style === 'gold' || style === 'band';
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x0 = c * px, y0 = r * px; const rv = rnd(), lit = (clustered ? rowOn[r] && rv < Math.min(0.92, litRatio / 0.72) : rv < litRatio), bri = clustered ? 0.6 + rnd() * 0.4 : 0.5 + rnd() * 0.5, cool = rnd() < (o.coolRatio ?? 0.4), tint = 0.86 + rnd() * 0.28, half = rnd() < (clustered ? 0.06 : 0.18);
    const em = (x, y, w, h) => { if (!lit) return; const k = cool ? cool : warm; xe.fillStyle = rgb(k[0] * bri, k[1] * bri, k[2] * bri); if (half) xe.fillRect(x, y, w * (rv < 0.5 ? 0.5 : 1), h); else xe.fillRect(x, y, w, h); };
    const gcol = (yy, h) => { const t = clamp((yy - y0) / px, 0, 1); const k = lerp(skyTop[2] / skyBot[2], 1, t); return rgb(lerp(skyTop[0], skyBot[0], t) * tint, lerp(skyTop[1], skyBot[1], t) * tint, lerp(skyTop[2], skyBot[2], t) * tint); };
    if (style === 'stone' || style === 'hotel' || style === 'winwall') {
      // 石材/涂料墙面 + 带框窗
      const wallC = o.wall ?? 214; const noise = (rnd() - 0.5) * 10; xd.fillStyle = rgb(wallC + noise, wallC - 4 + noise, wallC - 12 + noise); xd.fillRect(x0, y0, px, px);
      if (o.joints) { xd.fillStyle = rgb(wallC - 22, wallC - 26, wallC - 34); xd.fillRect(x0, y0 + px - 2, px, 2); if (o.joints > 1) xd.fillRect(x0 + px - 1, y0, 1, px); }
      const ww = px * (o.winW ?? 0.5), wh = px * (o.winH ?? 0.58), wx = x0 + (px - ww) / 2, wy = y0 + px * (o.winTop ?? 0.22);
      if (o.frame !== false) { xd.fillStyle = rgb(o.frameC ?? 236, (o.frameC ?? 236) - 2, (o.frameC ?? 236) - 8); xd.fillRect(wx - 5, wy - 5, ww + 10, wh + 10); }
      const grd = xd.createLinearGradient(0, wy, 0, wy + wh); grd.addColorStop(0, rgb(win[0] + 70, win[1] + 80, win[2] + 95)); grd.addColorStop(1, rgb(win[0], win[1], win[2])); xd.fillStyle = grd; xd.fillRect(wx, wy, ww, wh);
      if (o.mullion) { xd.fillStyle = rgb(o.frameC ?? 236, (o.frameC ?? 236) - 2, (o.frameC ?? 236) - 8); xd.fillRect(wx + ww / 2 - 1.5, wy, 3, wh); }
      if (o.sill) { xd.fillStyle = rgb(wallC + 14, wallC + 10, wallC); xd.fillRect(wx - 8, wy + wh + 5, ww + 16, 4); }
      em(wx, wy, ww, wh); xr.fillStyle = rgb(0, 40, 110); xr.fillRect(wx, wy, ww, wh);
      if (style === 'hotel' && o.balcony) { xd.fillStyle = rgb(wallC - 30, wallC - 34, wallC - 40); xd.fillRect(x0 + px * 0.12, wy + wh + 10, px * 0.76, 3); xd.fillStyle = rgb(wallC + 10, wallC + 8, wallC); xd.fillRect(x0 + px * 0.12, wy + wh + 10, px * 0.76, px * 0.1); xr.fillStyle = rgb(0, 200, 20); xr.fillRect(x0 + px * 0.12, wy + wh + 10, px * 0.76, px * 0.1); }
    } else if (style === 'glass' || style === 'gold') {
      const m = Math.max(2, px * (o.mullionW ?? 0.05)); const panes = o.panes ?? 1; const pw = (px - m) / panes;
      for (let q = 0; q < panes; q++) { const px0 = x0 + q * pw; const top = y0 + (o.spandrel ?? 0) * px, hh = px - m - (o.spandrel ?? 0) * px;
        if (style === 'gold') { const t = clamp((r * px + (q * pw) / px) / H, 0, 1); const a = lerp(232, 168, t), b = lerp(196, 128, t), cc = lerp(110, 56, t); xd.fillStyle = rgb(a * tint, b * tint, cc * tint); } else xd.fillStyle = gcol(top, hh);
        xd.fillRect(px0, top, pw, hh); xr.fillStyle = rgb(0, o.paneRough ?? 34, o.paneMetal ?? 150); xr.fillRect(px0, top, pw, hh); em(px0, top, pw, hh); }
      if (o.spandrel) { xd.fillStyle = rgb(o.spandrelC ?? 196, (o.spandrelC ?? 196) - 2, (o.spandrelC ?? 196) - 8); xd.fillRect(x0, y0, px, o.spandrel * px); }
      xd.fillStyle = o.mullionC ? rgb(...o.mullionC) : rgb(206, 208, 210); xd.fillRect(x0 + px - m, y0, m, px); xd.fillRect(x0, y0 + px - m, px, m); for (let q = 1; q < panes; q++) xd.fillRect(x0 + q * pw - m / 2, y0, m, px);
      xr.fillStyle = rgb(0, 120, 30); xr.fillRect(x0 + px - m, y0, m, px); xr.fillRect(x0, y0 + px - m, px, m);
    } else if (style === 'band') {
      const bh = px * (o.band ?? 0.5); xd.fillStyle = rgb(o.bandC ?? 232, (o.bandC ?? 232), (o.bandC ?? 232) - 4); xd.fillRect(x0, y0 + px - bh, px, bh);
      const top = y0, hh = px - bh, m = 3; xd.fillStyle = gcol(top, hh); xd.fillRect(x0, top, px, hh); xd.fillStyle = rgb(o.mullionC ? o.mullionC[0] : 150, o.mullionC ? o.mullionC[1] : 152, o.mullionC ? o.mullionC[2] : 154); xd.fillRect(x0 + px / 2 - m / 2, top, m, hh); xd.fillRect(x0, top + hh - 2, px, 2);
      em(x0, top, px, hh); xr.fillStyle = rgb(0, 34, 140); xr.fillRect(x0, top, px, hh); xr.fillStyle = rgb(0, 220, 0); xr.fillRect(x0, y0 + px - bh, px, bh);
    } else if (style === 'plain') {
      const noise = (rnd() - 0.5) * 14; xd.fillStyle = rgb(214 + noise, 210 + noise, 200 + noise); xd.fillRect(x0, y0, px, px);
    }
  }
  // 玻璃/金色/横带：整面填充窗色后再画分隔
  return { map: canvasTex(cd), emi: canvasTex(ce), rm: canvasTex(cr, false), tileW: cols * (o.bay ?? 3), tileH: rows * (o.floor ?? 3.6), bay: o.bay ?? 3, floor: o.floor ?? 3.6, style };
}

// ---------------------------------------------------------------- 夜间发光材质
/**
 * 给 MeshStandardMaterial 注入夜间控制：winI = 亮灯贴图(emissiveMap)夜间强度；flood/floodI = 用白天颜色贴图调制的泛光；gradY=[y0,y1] 自下而上衰减。
 * 全部乘以全局 uNight，白天为 0。
 */
export function nightMat(m, o = {}) {
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey;
  // 量化参数，减少着色器程序数量（draw call 切换程序开销）
  const q = (v, s) => Math.round(v / s) * s;
  const winI = o.winI ? q(o.winI, 0.3) : 0, floodI = o.floodI ? Math.max(0.25, q(o.floodI, 0.25)) : 0, grad = o.gradY ? [q(o.gradY[0], 20), q(o.gradY[1], 20)] : null;
  m.onBeforeCompile = (shader, renderer) => { if (prev && prev !== m.onBeforeCompile) prev.call(m, shader, renderer);
    shader.uniforms.uNight = U.uNight; shader.uniforms.uFlood = { value: new THREE.Color(o.flood ?? 0xffe0b0) };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLitPos;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n{ vec4 lp = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nlp = instanceMatrix * lp;\n#endif\nvLitPos = (modelMatrix * lp).xyz; }');
    // 数值参数全部走 uniform（源码只按开关组合不同），着色器程序数量大幅减少
    shader.uniforms.uWinI = { value: winI }; shader.uniforms.uFloodI = { value: floodI }; shader.uniforms.uGradT = { value: new THREE.Vector2(grad ? grad[0] : 0, grad ? grad[1] : 1) };
    let code = '';
    if (m.emissiveMap) code += `totalEmissiveRadiance *= uNight * uWinI;\n`;
    if (floodI > 0) code += `totalEmissiveRadiance += diffuseColor.rgb * uFlood * uFloodI * uNight${grad ? ' * (1.0 - smoothstep(uGradT.x, uGradT.y, vLitPos.y))' : ''};\n`;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLitPos; uniform vec3 uFlood; uniform float uNight; uniform float uWinI; uniform float uFloodI; uniform vec2 uGradT;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + code); };
  const isProto = prev === THREE.Material.prototype.onBeforeCompile;
  m.customProgramCacheKey = () => (isProto ? '' : prevKey.call(m) + '|') + `tst|${m.emissiveMap ? 1 : 0}|${floodI > 0 ? 1 : 0}|${grad ? 1 : 0}`;
  return m;
}

/** 立面材质：由 tileSet 贴图 + 参数构成。tex.uvScale 可改 */
export function facMat(tex, o = {}) {
  const m = new THREE.MeshStandardMaterial({ color: o.color ?? 0xffffff, map: tex.map, emissiveMap: o.winI ? tex.emi : null, emissive: new THREE.Color(o.winI ? 0xffffff : 0x000000), roughnessMap: tex.rm, metalnessMap: tex.rm, roughness: o.rough ?? 1, metalness: o.metal ?? 1, side: o.side ?? THREE.FrontSide, envMapIntensity: o.envMapIntensity ?? 1.0 });
  return nightMat(m, o);
}
// 共享贴图组缓存（同一名字只生成一次，节省显存与着色器）
const SET_CACHE = new Map();
export function getSet(name, style, o) { if (!SET_CACHE.has(name)) SET_CACHE.set(name, tileSet(style, o)); return SET_CACHE.get(name); }

/**
 * 标准塔楼/楼块：按真实轮廓生成带窗格的墙面 + 平屋顶（+ 短边素面 + 机房 + 冠灯）。
 * o: { g, y0, h, set, mat: facMat 参数, capMat, plainMat, minBay, roofBox:[cx,cz,w,d,h], crown:{y0,y1,mat}, noCap }
 */
export function towerBlock(P, ring, o) {
  const g = o.g, y0 = g + (o.y0 || 0), top = y0 + o.h; const set = o.set; const mat = facMat(set, o.mat || {}); const gw = P.g(mat);
  const info = walls(gw, ring, y0, top, { tileW: set.tileW, tileH: set.tileH, bay: set.bay, yBase: y0, minBay: o.minBay ?? 2 });
  if (o.plainMat) { const gp = P.g(o.plainMat); for (const e of info) if (e.skipped) gp.quad(V(e.a[0], y0, e.a[1]), V(e.b[0], y0, e.b[1]), V(e.b[0], top, e.b[1]), V(e.a[0], top, e.a[1]), null, V(e.n[0], 0, e.n[1])); }
  if (!o.noCap) cap(P.g(o.capMat), [ring], top, { uvScale: 0.1 });
  if (o.roofBox) { const [cx, cz, w, d, h] = o.roofBox; const r = [[cx - w / 2, cz - d / 2], [cx + w / 2, cz - d / 2], [cx + w / 2, cz + d / 2], [cx - w / 2, cz + d / 2]]; walls(P.g(o.capMat), r, top, top + h, {}); cap(P.g(o.capMat), [r], top + h, {}); }
  if (o.crown) { const c = o.crown; walls(P.g(c.mat), offsetRing(ring, 0.12), top + c.y0, top + c.y1, {}); }
  return mat;
}
/** 纯色材质 + 夜间泛光（按颜色调制） */
export function lit(color, o = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: o.roughness ?? 0.85, metalness: o.metalness ?? 0, side: o.side ?? THREE.FrontSide, envMapIntensity: o.envMapIntensity ?? 1.0 });
  return nightMat(m, { ...o, winI: 0 });
}
/** 带自定义贴图（如钟面、招牌、砖墙）的材质 */
export function texMat(map, o = {}) {
  const m = new THREE.MeshStandardMaterial({ color: o.color ?? 0xffffff, map, roughness: o.roughness ?? 0.85, metalness: o.metalness ?? 0, side: o.side ?? THREE.FrontSide, emissiveMap: o.emissiveMap || map, emissive: new THREE.Color(o.emissiveMap || o.winI ? 0xffffff : 0x000000), envMapIntensity: o.envMapIntensity ?? 1.0 });
  return nightMat(m, { ...o, winI: o.winI ?? 0 });
}
export function canvasOf(w, h, draw) { const [c, x] = mk(w, h); draw(x, w, h); return c; }
export const toTex = (c, srgb = true) => canvasTex(c, srgb);

// ---------------------------------------------------------------- 装配：按材质合并
/** 顶点色"标记材质"：同一夜间参数、同一表面属性的纯色构件合并为一个网格（减少 draw call）。只能配合 Parts.g / Parts.add 使用；需要真实材质（如 InstancedMesh）时用 lit() */
export function vc(color, o = {}) { return { __vc: true, color: new THREE.Color(color), o }; }
const qs = (v, s) => Math.round(v / s) * s;
const vcKey = (o) => `vc|${qs(o.roughness ?? 0.85, 0.1)}|${qs(o.metalness ?? 0, 0.1)}|${o.side ?? 0}|${o.flood ?? 0}|${o.floodI ? Math.max(0.25, qs(o.floodI, 0.25)) : 0}|${o.gradY ? o.gradY.map((v) => qs(v, 20)).join(',') : ''}`;
function vcMat(o) { const m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: o.roughness ?? 0.85, metalness: o.metalness ?? 0, side: o.side ?? THREE.FrontSide, envMapIntensity: o.envMapIntensity ?? 1.0 }); return nightMat(m, { ...o, winI: 0 }); }
export class Parts {
  constructor() { this.geos = new Map(); this.raw = new Map(); this.vcOpts = new Map(); this.tris = 0; }
  keyOf(mat) { return mat && mat.__vc ? vcKey(mat.o) : mat; }
  g(mat) { const key = this.keyOf(mat); let g = this.geos.get(key); if (!g) { g = new Geo(); this.geos.set(key, g); if (mat.__vc) this.vcOpts.set(key, mat.o); }
    if (!mat.__vc) return g;
    // 顶点色：返回轻量包装，每次写入前设置当前颜色（避免同一 Geo 被不同颜色交替使用时串色）
    const c = mat.color, col = [c.r, c.g, c.b]; return { quad: (...a) => { g.cur = col; g.quad(...a); }, tri: (...a) => { g.cur = col; g.tri(...a); }, get c() { return g.c; }, get tris() { return g.tris; } }; }
  add(mat, geo, matrix) {
    if (matrix) geo.applyMatrix4(matrix); if (geo.index) geo = geo.toNonIndexed(); if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    const key = this.keyOf(mat);
    if (mat.__vc) { const n = geo.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = mat.color.r; c[i * 3 + 1] = mat.color.g; c[i * 3 + 2] = mat.color.b; } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); if (!this.vcOpts.has(key)) this.vcOpts.set(key, mat.o); }
    if (!this.raw.has(key)) this.raw.set(key, []); this.raw.get(key).push(geo); this.tris += geo.attributes.position.count / 3; return geo; }
  mesh(name) {
    const grp = new THREE.Group(); grp.name = name; let tris = this.tris;
    for (const [mat, g] of this.geos) { if (typeof mat === 'string' || !g.c) continue; const m = new THREE.Mesh(g.build(), mat); m.castShadow = true; m.receiveShadow = true; grp.add(m); tris += g.tris; }
    for (const [mat, list] of this.raw) { if (typeof mat === 'string') continue; const g = mergeBuf(list, false); const existing = this.geos.get(mat); const merged = existing && existing.c ? mergeBuf([g, existing.build()], false) : g; if (existing) existing.c = 0;
      const m = new THREE.Mesh(merged, mat); m.castShadow = true; m.receiveShadow = true; grp.add(m); }
    for (const [key, g] of this.geos) { if (typeof key !== 'string') continue; const list = this.raw.get(key) || []; if (!g.c && !list.length) continue; const parts = [...list]; if (g.c) parts.push(g.build());
      const merged = parts.length === 1 ? parts[0] : mergeBuf(parts, true); const m = new THREE.Mesh(merged, vcMat(this.vcOpts.get(key))); m.castShadow = true; m.receiveShadow = true; m.name = 'vc'; grp.add(m); tris += (merged.index ? merged.index.count : merged.attributes.position.count) / 3; }
    grp.userData.tris = Math.round(tris); return grp; }
}
function mergeBuf(list, withColor) { const pos = [], nrm = [], uv = [], col = []; for (const x of list) { const y = x.index ? x.toNonIndexed() : x; const n = y.attributes.position.count; pos.push(...y.attributes.position.array); nrm.push(...y.attributes.normal.array); uv.push(...y.attributes.uv.array); if (withColor) { if (y.attributes.color) col.push(...y.attributes.color.array); else for (let i = 0; i < n; i++) col.push(1, 1, 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nrm), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); if (withColor) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3)); return g; }

// 实例化网格
export function instanced(geo, mat, mats4, name = '') { const im = new THREE.InstancedMesh(geo, mat, mats4.length); mats4.forEach((m, i) => im.setMatrixAt(i, m)); im.instanceMatrix.needsUpdate = true; im.castShadow = true; im.receiveShadow = true; im.name = name; return im; }
export const mat4 = (x, y, z, ry = 0, s = 1, sy = null) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, sy ?? s, s));

// 阴影设置
export function shadow(o) { o.traverse((c) => { if (c.isMesh || c.isInstancedMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; }
