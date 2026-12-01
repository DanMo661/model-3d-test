// 港岛 · 中环码头区 / 金钟北侧 地标模块（island-north）自用工具：几何累积 / 按材质合并 / 墙面屋顶 / 程序化立面贴图 / 夜间材质。
// 只被 src/landmarks/island-north.js 及 island-north/*.js 使用，不改动核心层。
import * as THREE from 'three';
import { U } from '../../core/env.js';

export const V = (x, y, z) => [x, y, z];
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// 可重复的伪随机数（保证每次构建贴图一致）
export function rng(seed = 1) { let s = (seed * 2654435761) >>> 0 || 7; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

/* ------------------------------------------------------------------ 环（轮廓）工具 */
// 有向面积（x,z 鞋带公式）。正面积环：边 a→b 的外法线 = (dz, 0, -dx)
export const ringArea = (r) => { let a = 0; for (let i = 0, n = r.length; i < n; i++) { const p = r[i], q = r[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
export const ringCCW = (r) => (ringArea(r) < 0 ? r.slice().reverse() : r.slice());
export function ringBBox(r) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const p of r) { a = Math.min(a, p[0]); c = Math.max(c, p[0]); b = Math.min(b, p[1]); d = Math.max(d, p[1]); } return { x0: a, z0: b, x1: c, z1: d, w: c - a, d: d - b, cx: (a + c) / 2, cz: (b + d) / 2 }; }
export const ringCentroid = (r) => { let x = 0, z = 0; for (const p of r) { x += p[0]; z += p[1]; } return [x / r.length, z / r.length]; };
export const perimeter = (r) => { let L = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; L += Math.hypot(q[0] - p[0], q[1] - p[1]); } return L; };
export const pointIn = (x, z, r) => { let inside = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside; } return inside; };
// 多边形按顶点法线向外(d>0)/向内(d<0)偏移（适用于凸多边形或圆角多边形）
export function offsetRing(r, d) {
  const n = r.length, pos = ringArea(r) > 0, out = [];
  for (let i = 0; i < n; i++) {
    const p0 = r[(i - 1 + n) % n], p1 = r[i], p2 = r[(i + 1) % n];
    const e1 = [p1[0] - p0[0], p1[1] - p0[1]], e2 = [p2[0] - p1[0], p2[1] - p1[1]]; const l1 = Math.hypot(e1[0], e1[1]) || 1, l2 = Math.hypot(e2[0], e2[1]) || 1;
    const s = pos ? 1 : -1; const n1 = [s * e1[1] / l1, -s * e1[0] / l1], n2 = [s * e2[1] / l2, -s * e2[0] / l2];
    let nx = n1[0] + n2[0], nz = n1[1] + n2[1]; const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
    const cosH = Math.max(0.35, nx * n1[0] + nz * n1[1]);
    out.push([p1[0] + (nx * d) / cosH, p1[1] + (nz * d) / cosH]);
  }
  return out;
}
// 用直线 a→b 裁剪多边形（Sutherland–Hodgman），keepLeft=true 保留直线左侧（视线沿 a→b，左侧 = (dz, -dx) 方向）
export function clipHalf(ring, a, b, keepLeft = true) {
  const dx = b[0] - a[0], dz = b[1] - a[1]; const side = (p) => (dx * (p[1] - a[1]) - dz * (p[0] - a[0])) * (keepLeft ? 1 : -1);
  const out = []; const n = ring.length;
  for (let i = 0; i < n; i++) { const p = ring[i], q = ring[(i + 1) % n]; const sp = side(p) >= 0, sq = side(q) >= 0; if (sp) out.push(p); if (sp !== sq) { const t = side(p) / (side(p) - side(q)); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }
  return out;
}
// 拟合轮廓的主轴：取最长边方向为局部 X 轴（若指向 +z 则翻转，使其朝北/海侧）。返回 { o:[x,z] 中心, a:[ax,az] 单位向量, len, wid, m: Matrix4 }
export function fitFrame(ring) {
  const r = ringCCW(ring); let best = 0, bx = 1, bz = 0;
  for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > best) { best = l; bx = q[0] - p[0]; bz = q[1] - p[1]; } }
  const bl = Math.hypot(bx, bz) || 1; let a = [bx / bl, bz / bl]; if (a[1] > 0 || (a[1] === 0 && a[0] < 0)) a = [-a[0], -a[1]];
  const s = [-a[1], a[0]]; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const p of r) { const X = p[0] * a[0] + p[1] * a[1], Z = p[0] * s[0] + p[1] * s[1]; x0 = Math.min(x0, X); x1 = Math.max(x1, X); z0 = Math.min(z0, Z); z1 = Math.max(z1, Z); }
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; const o = [cx * a[0] + cz * s[0], cx * a[1] + cz * s[1]];
  return makeFrame(o, a, x1 - x0, z1 - z0);
}
// 局部坐标系：X 轴 = a（水平单位向量），Y 向上，Z = (-az, ax)。m 把局部坐标 (X,Y,Z) 变换到世界。
export function makeFrame(o, a, len = 0, wid = 0) {
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(a[0], 0, a[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-a[1], 0, a[0])); m.setPosition(o[0], 0, o[1]);
  return { o, a, s: [-a[1], a[0]], len, wid, m, rotY: Math.atan2(-a[1], a[0]), apply: (g) => g.applyMatrix4(m), p: (X, Y, Z) => [o[0] + X * a[0] + Z * -a[1], Y, o[1] + X * a[1] + Z * a[0]] };
}

/* ------------------------------------------------------------------ 几何累积器 */
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function norm(a) { const l = Math.hypot(a[0], a[1], a[2]); return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0]; }
export const faceNormal = (a, b, c) => norm(cross(sub(b, a), sub(c, a)));

export class Geo {
  constructor() { this.p = []; this.n = []; this.uv = []; this.i = []; this.c = 0; }
  get tris() { return this.i.length / 3; }
  // 四边形。nrm 省略 → 用面法线；[x,y,z] → 期望法线（自动纠正绕序）；[[x,y,z]×4] → 每顶点法线（用于平滑曲面）
  quad(p0, p1, p2, p3, uvs, nrm) {
    let pts = [p0, p1, p2, p3], uu = uvs || [[0, 0], [1, 0], [1, 1], [0, 1]], nn;
    const f = faceNormal(p0, p1, p2);
    if (nrm && Array.isArray(nrm[0])) {
      const avg = norm([nrm[0][0] + nrm[1][0] + nrm[2][0] + nrm[3][0], nrm[0][1] + nrm[1][1] + nrm[2][1] + nrm[3][1], nrm[0][2] + nrm[1][2] + nrm[2][2] + nrm[3][2]]);
      if (f[0] * avg[0] + f[1] * avg[1] + f[2] * avg[2] < 0) { pts = [p0, p3, p2, p1]; uu = [uvs[0], uvs[3], uvs[2], uvs[1]]; nn = [nrm[0], nrm[3], nrm[2], nrm[1]]; } else nn = nrm;
    } else {
      const want = nrm || f; if (f[0] * want[0] + f[1] * want[1] + f[2] * want[2] < 0) { pts = [p0, p3, p2, p1]; uu = [uu[0], uu[3], uu[2], uu[1]]; }
      nn = [want, want, want, want];
    }
    const b = this.c;
    for (let k = 0; k < 4; k++) { const p = pts[k]; this.p.push(p[0], p[1], p[2]); this.n.push(nn[k][0], nn[k][1], nn[k][2]); this.uv.push(uu[k][0], uu[k][1]); }
    this.i.push(b, b + 1, b + 2, b, b + 2, b + 3); this.c += 4;
  }
  tri(a, b, c, uvs, nrm) {
    let pts = [a, b, c], uu = uvs || [[0, 0], [1, 0], [0, 1]], nn;
    const f = faceNormal(a, b, c);
    if (nrm && Array.isArray(nrm[0])) { nn = nrm; } else { const want = nrm || f; if (f[0] * want[0] + f[1] * want[1] + f[2] * want[2] < 0) { pts = [a, c, b]; uu = [uu[0], uu[2], uu[1]]; } nn = [want, want, want]; }
    const b0 = this.c; for (let k = 0; k < 3; k++) { const p = pts[k]; this.p.push(p[0], p[1], p[2]); this.n.push(nn[k][0], nn[k][1], nn[k][2]); this.uv.push(uu[k][0], uu[k][1]); }
    this.i.push(b0, b0 + 1, b0 + 2); this.c += 3;
  }
  // 凸多边形（扇形三角化）。nrm 期望法线
  poly(pts, uvScale = 0.1, nrm) { const P = nrm || faceNormal(pts[0], pts[1], pts[2]); const uv = (p) => [(p[0] + p[2] * 0.37) * uvScale, (p[1] + p[2] * 0.61) * uvScale]; for (let k = 1; k + 1 < pts.length; k++) this.tri(pts[0], pts[k], pts[k + 1], [uv(pts[0]), uv(pts[k]), uv(pts[k + 1])], P); }
  translate(dx, dy, dz) { for (let k = 0; k < this.p.length; k += 3) { this.p[k] += dx; this.p[k + 1] += dy; this.p[k + 2] += dz; } return this; }
  applyMatrix4(m) {
    const nm = new THREE.Matrix3().getNormalMatrix(m); const v = new THREE.Vector3();
    for (let k = 0; k < this.p.length; k += 3) { v.set(this.p[k], this.p[k + 1], this.p[k + 2]).applyMatrix4(m); this.p[k] = v.x; this.p[k + 1] = v.y; this.p[k + 2] = v.z; v.set(this.n[k], this.n[k + 1], this.n[k + 2]).applyMatrix3(nm).normalize(); this.n[k] = v.x; this.n[k + 1] = v.y; this.n[k + 2] = v.z; }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    g.setIndex(this.c > 65000 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1));
    return g;
  }
}
// 把多个几何合并为单个非索引几何（只保留 position / normal / uv）
export function concatGeos(list) {
  const pos = [], nrm = [], uv = [];
  for (const src of list) {
    const x = src.index ? src.toNonIndexed() : src; const P = x.attributes.position; if (!P || !P.count) continue;
    if (!x.attributes.normal) x.computeVertexNormals(); const N = x.attributes.normal, T = x.attributes.uv;
    for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nrm.push(N.getX(i), N.getY(i), N.getZ(i)); if (T) uv.push(T.getX(i), T.getY(i)); else uv.push(0, 0); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nrm), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
  return g;
}

/* ------------------------------------------------------------------ 装配：按材质合并 */
export class Kit {
  constructor() { this.geos = new Map(); this.raw = new Map(); }
  g(mat) { let g = this.geos.get(mat); if (!g) { g = new Geo(); this.geos.set(mat, g); } return g; }
  add(mat, geo) { if (!geo) return geo; if (!this.raw.has(mat)) this.raw.set(mat, []); this.raw.get(mat).push(geo); return geo; }
  // 合并为若干 Mesh（每种材质一个）并放入 Group
  mesh(name, o = {}) {
    const grp = new THREE.Group(); grp.name = name; let tris = 0;
    const mats = new Set([...this.geos.keys(), ...this.raw.keys()]);
    for (const mat of mats) {
      const list = []; const g = this.geos.get(mat); if (g && g.c) list.push(g.build());
      for (const x of this.raw.get(mat) || []) list.push(x);
      if (!list.length) continue;
      const merged = concatGeos(list); const m = new THREE.Mesh(merged, mat); m.castShadow = o.shadow !== false; m.receiveShadow = true; grp.add(m); tris += merged.attributes.position.count / 3;
    }
    grp.userData.tris = Math.round(tris); return grp;
  }
}
export function shadow(o) { o.traverse((c) => { if (c.isMesh || c.isInstancedMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; }

/* ------------------------------------------------------------------ 墙面 / 顶盖 / 棱柱 */
// 沿环生成竖直墙面（法线朝外；对外部观察者而言贴图不镜像：u 沿边以米计，v = (y - v0)）。o: { v0, u0, cont, skip(k, edge)→bool }
export function walls(g, ring, y0, y1, o = {}) {
  const r = ringCCW(ring); const out = []; let u = o.u0 ?? 0; const v0 = o.v0 ?? 0;
  const topAt = typeof y1 === 'function' ? y1 : () => y1; const botAt = typeof y0 === 'function' ? y0 : () => y0;
  for (let k = 0; k < r.length; k++) {
    const a = r[k], b = r[(k + 1) % r.length]; const dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz); if (l < 0.02) continue;
    const nx = dz / l, nz = -dx / l; const k1 = (k + 1) % r.length; const ya = botAt(k), yb = botAt(k1), ta = topAt(k), tb = topAt(k1);
    const e = { a, b, l, n: [nx, nz], u }; out.push(e); if (o.skip && o.skip(k, e)) { if (o.cont) u += l; continue; }
    // 外部观察者：b 在左、a 在右 → u 从 b 到 a 递增
    g.quad([b[0], yb, b[1]], [a[0], ya, a[1]], [a[0], ta, a[1]], [b[0], tb, b[1]], [[u, (yb - v0)], [u + l, (ya - v0)], [u + l, (ta - v0)], [u, (tb - v0)]], [nx, 0, nz]);
    if (o.cont) u += l;
  }
  return out;
}
// 平面顶盖/底盖：rings[0] 外环，其余为洞。want: 期望法线（默认朝上）
export function cap(g, rings, y, o = {}) {
  const contour = rings[0].map(([x, z]) => new THREE.Vector2(x, z)); const holes = rings.slice(1).map((r) => r.map(([x, z]) => new THREE.Vector2(x, z)));
  let tris; try { tris = THREE.ShapeUtils.triangulateShape(contour, holes); } catch { return 0; }
  const all = [...rings[0], ...rings.slice(1).flat()]; const want = o.want || [0, 1, 0]; const s = o.uvScale ?? 0.1; const b = o.uvCenter || [0, 0];
  for (const t of tris) { const P = t.map((i) => all[i]); g.tri([P[0][0], y, P[0][1]], [P[1][0], y, P[1][1]], [P[2][0], y, P[2][1]], P.map((p) => [(p[0] - b[0]) * s, (p[1] - b[1]) * s]), want); }
  return tris.length;
}
// 棱柱：墙面 + 顶盖
export function prism(g, ring, y0, y1, o = {}) { const e = walls(g, ring, y0, y1, o); if (o.cap !== false) cap(g, [ring], y1, o); return e; }
// 轴对齐盒子（世界坐标）：墙面 uv 以 (x0,z0) 为起点
export function box(g, x0, y0, z0, x1, y1, z1, o = {}) { const r = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; const e = walls(g, r, y0, y1, { v0: y0, ...o }); if (o.cap !== false) cap(g, [r], y1, o); if (o.bottom) cap(g, [r], y0, { want: [0, -1, 0] }); return e; }
// 任意两点之间的方杆（斜柱、桁架杆）。w: 截面宽（写入 Geo）
export function strut(g, a, b, w = 0.4, h = w) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(d[0], d[1], d[2]) || 1; const u = [d[0] / l, d[1] / l, d[2] / l];
  let s = cross([0, 1, 0], u); if (Math.hypot(s[0], s[1], s[2]) < 1e-3) s = [1, 0, 0]; const sl = Math.hypot(s[0], s[1], s[2]); s = [s[0] / sl, s[1] / sl, s[2] / sl]; const t = cross(u, s);
  const hw = w / 2, hh = h / 2; const c = (p, i, k) => [p[0] + s[0] * i * hw + t[0] * k * hh, p[1] + s[1] * i * hw + t[1] * k * hh, p[2] + s[2] * i * hw + t[2] * k * hh];
  const A = [c(a, 1, 1), c(a, -1, 1), c(a, -1, -1), c(a, 1, -1)], B = [c(b, 1, 1), c(b, -1, 1), c(b, -1, -1), c(b, 1, -1)];
  for (let k = 0; k < 4; k++) { const k2 = (k + 1) % 4; const sg = (k) => (k === 0 || k === 3 ? 1 : -1), st = (k) => (k === 0 || k === 1 ? 1 : -1); const nrm = [s[0] * sg(k) + t[0] * st(k), s[1] * sg(k) + t[1] * st(k), s[2] * sg(k) + t[2] * st(k)];
    g.quad(A[k], A[k2], B[k2], B[k], [[0, 0], [1, 0], [1, l], [0, l]], nrm); }
  if (w.caps !== false) { g.quad(B[0], B[1], B[2], B[3], null, u); g.quad(A[3], A[2], A[1], A[0], null, u.map((v) => -v)); }
  return g;
}
// 半歇山（jerkinhead）屋顶。局部坐标：X 沿长轴，Z 沿宽轴；屋檐矩形 [x0,x1]×[z0,z1]，檐高 ye，脊高 yr（脊线平行 X）。
// hxFrac：端部歇山水平进深 / 半宽；clipFrac：山墙上部被歇山截掉的比例（0 = 纯歇山，1 = 纯悬山）
export function jerkinRoof(gRoof, gGable, x0, x1, z0, z1, ye, yr, hxFrac = 0.4, clipFrac = 0.45, uvS = 0.25) {
  const zm = (z0 + z1) / 2, hw = (z1 - z0) / 2, rise = yr - ye; const hx = hw * hxFrac; const yh = ye + rise * (1 - clipFrac);
  const zt0 = z0 + hw * (1 - clipFrac), zt1 = z1 - hw * (1 - clipFrac);
  const uv = (p) => [p[0] * uvS, (p[2] + p[1] * 0.6) * uvS];
  const uvXZ = (p) => [p[0] * uvS, p[2] * uvS];
  // 两片主坡（平面六边形，凸）
  const north = [[x0, ye, z0], [x1, ye, z0], [x1, yh, zt0], [x1 - hx, yr, zm], [x0 + hx, yr, zm], [x0, yh, zt0]];
  const south = [[x0, ye, z1], [x0, yh, zt1], [x0 + hx, yr, zm], [x1 - hx, yr, zm], [x1, yh, zt1], [x1, ye, z1]];
  const nN = norm([0, hw, -rise]), nS = norm([0, hw, rise]);
  for (let k = 1; k + 1 < north.length; k++) { gRoof.tri(north[0], north[k], north[k + 1], [uv(north[0]), uv(north[k]), uv(north[k + 1])], nN); gRoof.tri(south[0], south[k], south[k + 1], [uv(south[0]), uv(south[k]), uv(south[k + 1])], nS); }
  // 两端歇山面（三角形）
  const n0 = norm([-(yr - yh), hx, 0]), n1 = norm([yr - yh, hx, 0]);
  const hA = [[x0, yh, zt0], [x0, yh, zt1], [x0 + hx, yr, zm]], hB = [[x1, yh, zt1], [x1, yh, zt0], [x1 - hx, yr, zm]];
  gRoof.tri(hA[0], hA[1], hA[2], hA.map(uvXZ), n0); gRoof.tri(hB[0], hB[1], hB[2], hB.map(uvXZ), n1);
  // 山墙（梯形，竖直）
  if (gGable && clipFrac > 0.001) {
    const gA = [[x0, ye, z0], [x0, ye, z1], [x0, yh, zt1], [x0, yh, zt0]], gB = [[x1, ye, z1], [x1, ye, z0], [x1, yh, zt0], [x1, yh, zt1]];
    gGable.quad(gA[0], gA[1], gA[2], gA[3], gA.map((p) => [p[2], p[1]]), [-1, 0, 0]); gGable.quad(gB[0], gB[1], gB[2], gB[3], gB.map((p) => [-p[2], p[1]]), [1, 0, 0]);
  }
  // 屋檐底面（朝下，略内缩以免与墙顶齐平闪烁）
  return { hx, yh, zm, rise };
}

/* ------------------------------------------------------------------ 旋转体 / 基本体（返回 BufferGeometry） */
// 圆杆（可变径）：a→b。segs 径向段数；caps 是否封端
export function barGeo(a, b, r0, r1 = r0, segs = 8, caps = true) {
  const A = new THREE.Vector3(a[0], a[1], a[2]), B = new THREE.Vector3(b[0], b[1], b[2]); const len = A.distanceTo(B); if (len < 1e-6) return null;
  const g = new THREE.CylinderGeometry(r1, r0, len, segs, 1, !caps); g.translate(0, len / 2, 0);
  if (Math.abs(B.x - A.x) + Math.abs(B.z - A.z) > 1e-9 || B.y < A.y) g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
  g.translate(A.x, A.y, A.z); return g;
}
export function boxGeo(cx, cy, cz, sx, sy, sz, rotY = 0) { const g = new THREE.BoxGeometry(sx, sy, sz); if (rotY) g.rotateY(rotY); g.translate(cx, cy, cz); return g; }
export function cylGeo(cx, cz, rt, rb, y0, y1, segs = 16, open = false) { const g = new THREE.CylinderGeometry(rt, rb, y1 - y0, segs, 1, open); g.translate(cx, (y0 + y1) / 2, cz); return g; }
// profile: [[r, y], ...] 从下到上（旋转体，放在 cx, cz）
export function latheGeo(profile, segs = 24, cx = 0, cz = 0) { const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y)); return new THREE.LatheGeometry(pts, segs).translate(cx, 0, cz); }
export function sphereGeo(rx, ry, rz, cx, cy, cz, w = 12, h = 8) { return new THREE.SphereGeometry(1, w, h).scale(rx, ry, rz).translate(cx, cy, cz); }
// 拱形面板（XY 平面，原点在底边中点，+Z 为正面）：宽 w，矩形高 hRect，顶部半圆
export function archGeo(w, hRect, segs = 10) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, hRect); s.absarc(0, hRect, w / 2, 0, Math.PI, false); s.lineTo(-w / 2, 0);
  return new THREE.ShapeGeometry(s, segs);
}
export function planeXYGeo(w, h, cx = 0, cy = 0) { return new THREE.PlaneGeometry(w, h).translate(cx, cy, 0); }
// 把 XY 平面几何（+Z 为正面）贴到法线为 n=[nx,nz] 的竖直墙面上，原点 origin=[x,y,z]
export function placeXY(geo, origin, n) {
  const l = Math.hypot(n[0], n[1]) || 1; const ax = n[0] / l, az = n[1] / l;
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(az, 0, -ax), new THREE.Vector3(0, 1, 0), new THREE.Vector3(ax, 0, az)); m.setPosition(origin[0], origin[1], origin[2]);
  return geo.applyMatrix4(m);
}

/* ------------------------------------------------------------------ 程序化贴图 */
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const rgb = (r, g, b) => `rgb(${r | 0},${g | 0},${b | 0})`;
const rgbs = (c, k = 1) => `rgb(${c[0] * k | 0},${c[1] * k | 0},${c[2] * k | 0})`;
function canvasTex(c, srgb = true) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }
export const canvasOf = (w, h, draw) => { const [c, x] = mk(w, h); draw(x, w, h); return c; };
export const toTex = (c, srgb = true) => canvasTex(c, srgb);

/**
 * 立面贴图组：一块贴图 = cols 开间 × rows 层。白天 map / 夜间亮灯 emap / (G=粗糙度,B=金属度) rm。
 * style: glass(幕墙) | punched(实墙带窗) | band(横向带窗) | arch(拱窗) | plain
 */
export function facadeTex(o = {}) {
  const cols = o.cols ?? 6, rows = o.rows ?? 6, px = o.px ?? 64, W = cols * px, H = rows * px; const bay = o.bay ?? 3, floor = o.floor ?? 3.6;
  const rnd = rng(o.seed ?? 11);
  const [cd, xd] = mk(W, H), [ce, xe] = mk(W, H), [cr, xr] = mk(W, H);
  const wallC = o.wall ?? [236, 234, 226], frameC = o.frame ?? [222, 226, 228];
  const gTop = o.glassTop ?? [118, 148, 176], gBot = o.glassBot ?? [46, 60, 80], gC = o.glass ?? null;
  const lit = o.lit ?? 0.35, warm = o.litWarm ?? [255, 214, 160], cool = o.litCool ?? [214, 232, 255], coolRatio = o.coolRatio ?? 0.5, vary = o.vary ?? 0.08;
  const rW = o.rough ?? 230, mW = o.metal ?? 0, rG = o.glassRough ?? 28, mG = o.glassMetal ?? 150, rF = o.frameRough ?? 140, mF = o.frameMetal ?? 60;
  const style = o.style ?? 'glass', sp = o.spandrel ?? 0, spC = o.spandrelC ?? [150, 152, 150], mw = o.mullion ?? 2, panes = o.panes ?? 1;
  xd.fillStyle = rgbs(wallC); xd.fillRect(0, 0, W, H); xe.fillStyle = '#000'; xe.fillRect(0, 0, W, H); xr.fillStyle = rgb(0, rW, mW); xr.fillRect(0, 0, W, H);
  const rowBias = Array.from({ length: rows }, () => rnd());
  const grad = (x, y0, y1, k) => { const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, rgbs(gTop, k)); g.addColorStop(1, rgbs(gBot, k)); return g; };
  const glassAt = (x, X, Y, wpx, hpx, k) => { x.fillStyle = gC ? rgbs(gC, k) : grad(x, Y, Y + hpx, k); x.fillRect(X, Y, wpx, hpx); };
  const rmAt = (X, Y, wpx, hpx, r, m) => { xr.fillStyle = rgb(0, r, m); xr.fillRect(X, Y, wpx, hpx); };
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x0 = i * px, y0 = j * px; const k = 1 + (rnd() - 0.5) * 2 * vary;
    const isLit = rnd() < lit * (0.35 + 0.65 * rowBias[j]); const bri = 0.5 + rnd() * 0.5; const lc = rnd() < coolRatio ? cool : warm;
    const litRect = (X, Y, wpx, hpx, f = 0.86) => { if (!isLit) return; xe.fillStyle = rgbs(lc, bri); xe.fillRect(X + wpx * (1 - f) / 2, Y + hpx * (1 - f) / 2, wpx * f, hpx * f); };
    const noise = (rnd() - 0.5) * 10;
    if (style === 'plain') { xd.fillStyle = rgbs(wallC, 1 + noise / 255); xd.fillRect(x0, y0, px, px); continue; }
    if (style === 'glass') {
      const spH = sp * px; const pw = (px - mw) / panes;
      for (let q = 0; q < panes; q++) { const X = x0 + q * pw, Y = y0; glassAt(xd, X, Y, pw - mw * 0.2, px - spH - mw, k); rmAt(X, Y, pw - mw * 0.2, px - spH - mw, rG, mG); litRect(X, Y, pw - mw * 0.2, px - spH - mw); }
      if (sp > 0) { xd.fillStyle = rgbs(spC, k); xd.fillRect(x0, y0 + px - spH, px, spH); rmAt(x0, y0 + px - spH, px, spH, rF, mF); }
      xd.fillStyle = rgbs(frameC); for (let q = 1; q < panes; q++) xd.fillRect(x0 + q * pw - mw / 2, y0, mw, px); xd.fillRect(x0 + px - mw, y0, mw, px); xd.fillRect(x0, y0 + px - spH - mw, px, mw);
      xr.fillStyle = rgb(0, rF, mF); for (let q = 1; q < panes; q++) xr.fillRect(x0 + q * pw - mw / 2, y0, mw, px); xr.fillRect(x0 + px - mw, y0, mw, px); xr.fillRect(x0, y0 + px - spH - mw, px, mw);
    } else if (style === 'punched' || style === 'band') {
      xd.fillStyle = rgbs(wallC, 1 + noise / 255); xd.fillRect(x0, y0, px, px);
      if (o.joints) { xd.fillStyle = rgbs(wallC, 0.9); xd.fillRect(x0, y0 + px - 2, px, 2); }
      const fw = o.frameW ?? 3;
      let X, Y, wpx, hpx;
      if (style === 'band') { wpx = px - (o.bandGap ?? 2); hpx = px * (o.band ?? 0.5); X = x0 + (o.bandGap ?? 2) / 2; Y = y0 + px * (o.bandTop ?? 0.12); }
      else { wpx = px * (o.winW ?? 0.5); hpx = px * (o.winH ?? 0.5); X = x0 + (px - wpx) / 2; Y = y0 + px * (o.winTop ?? 0.22); }
      if (o.frame !== false) { xd.fillStyle = rgbs(frameC); xd.fillRect(X - fw, Y - fw, wpx + 2 * fw, hpx + 2 * fw); }
      glassAt(xd, X, Y, wpx, hpx, k); rmAt(X, Y, wpx, hpx, rG, mG); litRect(X, Y, wpx, hpx, 0.9);
      if (o.mullion) { xd.fillStyle = rgbs(frameC); xd.fillRect(X + wpx / 2 - 1, Y, 2, hpx); }
      if (o.sill) { xd.fillStyle = rgbs(wallC, 1.08); xd.fillRect(X - 6, Y + hpx + fw, wpx + 12, 3); }
    } else if (style === 'arch') {
      xd.fillStyle = rgbs(wallC, 1 + noise / 255); xd.fillRect(x0, y0, px, px);
      const wpx = px * (o.winW ?? 0.5), hpx = px * (o.winH ?? 0.42), X = x0 + (px - wpx) / 2, Y = y0 + px * (o.winTop ?? 0.3); const fw = o.frameW ?? 3;
      const path = (x, inset) => { x.beginPath(); x.moveTo(X - inset, Y + hpx + wpx / 2 + inset); x.lineTo(X - inset, Y + wpx / 2); x.arc(x0 + px / 2, Y + wpx / 2, wpx / 2 + inset, Math.PI, 0, false); x.lineTo(X + wpx + inset, Y + hpx + wpx / 2 + inset); x.closePath(); };
      xd.fillStyle = rgbs(frameC); path(xd, fw); xd.fill(); const gg = xd.createLinearGradient(0, Y, 0, Y + hpx + wpx / 2); gg.addColorStop(0, rgbs(gTop, k)); gg.addColorStop(1, rgbs(gBot, k)); xd.fillStyle = gg; path(xd, 0); xd.fill();
      xr.fillStyle = rgb(0, rG, mG); path(xr, 0); xr.fill(); if (isLit) { xe.fillStyle = rgbs(lc, bri); path(xe, -wpx * 0.07); xe.fill(); }
    }
  }
  const tex = { map: canvasTex(cd), emap: canvasTex(ce), rm: canvasTex(cr, false), tileW: cols * bay, tileH: rows * floor, bay, floor };
  return tex;
}

/** 夜间控制：winI = 亮灯贴图(emissiveMap)夜间强度；flood/floodI = 夜间泛光（加到自发光）；gradY=[y0,y1] 泛光自下而上衰减。全部乘以全局 uNight。 */
export function nightMat(m, o = {}) {
  const winI = o.winI ?? 0, floodI = o.floodI ?? 0, grad = o.gradY || null; const gcode = grad ? ` * (1.0 - smoothstep(${grad[0].toFixed(2)}, ${grad[1].toFixed(2)}, vLitPos.y))` : '';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = U.uNight; sh.uniforms.uFlood = { value: new THREE.Color(o.flood ?? 0xffe0b0) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLitPos;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvLitPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    let code = '';
    if (m.emissiveMap) code += `totalEmissiveRadiance *= uNight * ${winI.toFixed(3)};\n`;
    if (floodI > 0) code += `#ifdef USE_MAP\ntotalEmissiveRadiance += diffuseColor.rgb * uFlood * ${floodI.toFixed(3)} * uNight${gcode};\n#else\ntotalEmissiveRadiance += uFlood * ${floodI.toFixed(3)} * uNight${gcode};\n#endif\n`;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLitPos; uniform float uNight; uniform vec3 uFlood;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + code);
  };
  m.customProgramCacheKey = () => `in-night|${m.emissiveMap ? 1 : 0}|${winI}|${floodI}|${grad ? grad.join(',') : ''}`;
  return m;
}
/** 立面材质：由 facadeTex 贴图 + 参数构成；墙面 UV 以米为单位（u 沿墙，v 自建筑基座 v0 起算）。o: { winI, flood, floodI, gradY, rough, metal, tint, v0 } */
export function facadeMat(tex, o = {}) {
  const m = new THREE.MeshStandardMaterial({ color: o.tint ?? 0xffffff, map: tex.map, emissiveMap: o.winI ? tex.emap : null, emissive: new THREE.Color(o.winI ? 0xffffff : 0x000000), roughnessMap: tex.rm, metalnessMap: tex.rm, roughness: o.rough ?? 1, metalness: o.metal ?? 1, side: o.side ?? THREE.FrontSide, envMapIntensity: o.envMapIntensity ?? 1.15 });
  const v0 = o.v0 ?? 0; for (const t of [tex.map, tex.emap, tex.rm]) { t.repeat.set(1 / tex.tileW, 1 / tex.tileH); t.offset.set(0, ((v0 / tex.tileH) % 1 + 1) % 1); }
  return nightMat(m, o);
}
/** 纯色材质 + 夜间泛光（按颜色调制）。 */
export function lit(color, o = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: o.roughness ?? 0.85, metalness: o.metalness ?? 0, side: o.side ?? THREE.FrontSide, envMapIntensity: o.envMapIntensity ?? 1.0 });
  return nightMat(m, { ...o, winI: 0 });
}
/** 贴图材质（自定义 map，如木桩、屋面板缝、招牌），夜间可选泛光或按贴图发光（winI） */
export function texMat(map, o = {}) {
  const m = new THREE.MeshStandardMaterial({ color: o.color ?? 0xffffff, map, roughness: o.roughness ?? 0.85, metalness: o.metalness ?? 0, side: o.side ?? THREE.FrontSide, emissiveMap: o.winI ? map : null, emissive: new THREE.Color(o.winI ? 0xffffff : 0x000000), envMapIntensity: o.envMapIntensity ?? 1.0, transparent: !!o.transparent, depthWrite: o.depthWrite ?? true });
  return nightMat(m, o);
}
// 金属屋面板缝贴图（4×4 块板 / 贴图，缝沿线平行于贴图 v 方向）
export function seamTex(base, seam, n = 8, seed = 5) {
  const c = canvasOf(128, 128, (x) => { const r = rng(seed); for (let i = 0; i < n; i++) { const k = 0.94 + r() * 0.12; x.fillStyle = rgbs(base, k); x.fillRect((i * 128) / n, 0, 128 / n, 128); } x.fillStyle = rgbs(seam); for (let i = 0; i <= n; i++) x.fillRect((i * 128) / n - 1, 0, 2, 128); });
  return canvasTex(c);
}
// 文字贴图（透明底或纯色底）。lines: [{ text, size, color, y(0..1), font, weight, spacing }]
export function textCanvas(w, h, lines, bg = null) {
  return canvasOf(w, h, (x) => { if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); } x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const l of lines) { x.font = `${l.weight ?? 'bold'} ${l.size ?? Math.round(h * 0.5)}px ${l.font ?? '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif'}`; x.fillStyle = l.color ?? '#ffffff'; if ('letterSpacing' in x) x.letterSpacing = `${l.spacing ?? 0}px`; x.fillText(l.text, w / 2, h * (l.y ?? 0.5)); if ('letterSpacing' in x) x.letterSpacing = '0px'; } });
}
/** 招牌：PlaneGeometry（XY 平面，+Z 为正面，原点在中心）。白天显示贴图颜色，夜间按贴图发光（winI）。o: { w, h, px:[W,H], transparent } */
export function signMesh(lines, o = {}) {
  const [W, H] = o.px ?? [512, 128]; const c = textCanvas(W, H, lines, o.transparent ? null : o.bg ?? '#ffffff'); const tex = canvasTex(c); tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  const m = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: new THREE.Color(0xffffff), roughness: o.rough ?? 0.6, metalness: 0, transparent: !!o.transparent, depthWrite: !o.transparent, side: o.side ?? THREE.FrontSide });
  nightMat(m, { winI: o.winI ?? 1.1 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(o.w ?? 8, o.h ?? 2), m); mesh.castShadow = false; mesh.receiveShadow = false; return mesh;
}
/** 喷涂文字（如墙上红色字样）：透明底，不发光 */
export function paintDecal(lines, o = {}) {
  const [W, H] = o.px ?? [1024, 256]; const c = textCanvas(W, H, lines, null); const tex = canvasTex(c); tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.8, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(o.w ?? 10, o.h ?? 2.5), m); mesh.castShadow = false; mesh.receiveShadow = false; mesh.renderOrder = 2; return mesh;
}
// 钟面贴图：白底、黑色刻度与罗马数字、指针（固定时刻）
export function clockCanvas(hour = 10, minute = 8) {
  return canvasOf(256, 256, (x) => {
    x.fillStyle = '#f4f1e4'; x.beginPath(); x.arc(128, 128, 126, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#2a2a28'; x.lineWidth = 8; x.beginPath(); x.arc(128, 128, 118, 0, Math.PI * 2); x.stroke();
    x.fillStyle = '#2a2a28'; for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; const r0 = i % 5 === 0 ? 96 : 106; x.save(); x.translate(128 + Math.sin(a) * (r0 + 108) / 2, 128 - Math.cos(a) * (r0 + 108) / 2); x.fillRect(-(i % 5 === 0 ? 3.5 : 1.5), -(108 - r0) / 2, i % 5 === 0 ? 7 : 3, 108 - r0); x.restore(); }
    const romans = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']; x.font = 'bold 22px Georgia, "Times New Roman", serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; x.fillText(romans[i], 128 + Math.sin(a) * 80, 127 - Math.cos(a) * 80); }
    const hand = (a, len, wd) => { x.save(); x.translate(128, 128); x.rotate(a); x.fillStyle = '#1c1c1a'; x.beginPath(); x.moveTo(-wd, 12); x.lineTo(-wd, -len + wd); x.lineTo(0, -len - 4); x.lineTo(wd, -len + wd); x.lineTo(wd, 12); x.closePath(); x.fill(); x.restore(); };
    hand(((hour % 12) + minute / 60) * (Math.PI / 6), 56, 5); hand((minute / 60) * Math.PI * 2, 84, 3.5); x.beginPath(); x.arc(128, 128, 6, 0, Math.PI * 2); x.fill();
  });
}

/* ------------------------------------------------------------------ 材质缓存（本模块共享，减少 draw call 所用的 program 变体） */
const CACHE = new Map();
export function cached(key, make) { if (!CACHE.has(key)) CACHE.set(key, make()); return CACHE.get(key); }
