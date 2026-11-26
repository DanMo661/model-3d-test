// 启德：启德邮轮码头（w209720470）、启德体育园（主场馆 r13900176 / 体艺馆 w1339751141 / 青年运动场 w1037933568）。
import * as THREE from 'three';
import { MB, STATS, ccw, centroid, bbox, simplify, scaleRing, rect, rrect, xformRing, facade, facadeTex, plain, glassy, night, canvasTex, textPlane, PI, TAU, lerp, smoothstep } from './lib.js';
import { vec } from '../../core/landmark-api.js';

const grp = (ctx, name) => { const g = new THREE.Group(); g.name = name; ctx.root.add(g); return g; };
const perim = (r) => r.reduce((s, p, i) => s + Math.hypot(p[0] - r[(i + r.length - 1) % r.length][0], p[1] - r[(i + r.length - 1) % r.length][1]), 0);

// ================================================================ 启德邮轮码头（三层曲面长条建筑 + 屋顶公园 + 末端环形雕塑 + 观景塔）
export function buildCruise(ctx) {
  const L = ctx.find('kaitakcruise')[0]; if (!L) return 0; const g = grp(ctx, 'kaitakcruise');
  const ring = ccw(L.r[0]); const bb = bbox(ring); const c = [bb.cx, bb.cz]; const y0 = L.g; const R = (p) => [p[0] + c[0], p[1] + c[1]];
  // 两端边（按轮廓中相距最远的两对角点确定）
  const rel = ring.map((p) => [p[0] - c[0], p[1] - c[1]]);
  const far = (pred) => rel.reduce((b, p) => (pred(p) ? p : b), rel[0]);
  const a = R(far((p) => p[0] < -140 && p[1] < -145 && p[1] > -150)), b = R(far((p) => p[0] < -115 && p[0] > -120)), cc = R(far((p) => p[0] > 315)), d = R(far((p) => p[0] > 268 && p[0] < 275));
  const NS = 26; const secs = [];
  const prof = (A, B) => { // A/B：该站两侧底点；拱形屋面：两侧墙高 16，中央拱高 29
    const pts = [[A[0], y0 - 3, A[1]], [A[0], y0 + 16, A[1]]];
    for (const s of [0.2, 0.36, 0.5, 0.64, 0.8]) pts.push([lerp(A[0], B[0], s), y0 + 16 + 13 * Math.sin(PI * s), lerp(A[1], B[1], s)]);
    pts.push([B[0], y0 + 16, B[1]], [B[0], y0 - 3, B[1]]); return pts; };
  for (let k = 0; k <= NS; k++) { const t = k / NS; secs.push({ pts: prof([lerp(a[0], cc[0], t), lerp(a[1], cc[1], t)], [lerp(b[0], d[0], t), lerp(b[1], d[1], t)]) }); }
  const len = Math.hypot(cc[0] - a[0], cc[1] - a[1]); const profLen = 90;
  const roofTex = canvasTex(512, 256, (dr, W, H) => { dr.fillStyle = '#d3d6d9'; dr.fillRect(0, 0, W, H); dr.fillStyle = '#9ea5aa'; for (let x = 0; x < W; x += 16) dr.fillRect(x, 0, 1, H); for (let y = 0; y < H; y += 32) dr.fillRect(0, y, W, 1);
    // 脊线两侧的三角天窗
    for (let y = 0; y < H; y += 32) for (const cx of [W * 0.47, W * 0.53]) { dr.fillStyle = '#1f2a33'; dr.beginPath(); dr.moveTo(cx - 14, y + 4); dr.lineTo(cx + 14, y + 4); dr.lineTo(cx, y + 28); dr.closePath(); dr.fill(); }
    // 侧墙玻璃带（贴图两端 u<0.2 / u>0.8）
    dr.fillStyle = '#22303a'; dr.fillRect(0, 0, W * 0.17, H); dr.fillRect(W * 0.83, 0, W * 0.17, H); dr.fillStyle = '#5a7383'; for (let y = 0; y < H; y += 16) { dr.fillRect(0, y + 2, W * 0.17, 6); dr.fillRect(W * 0.83, y + 2, W * 0.17, 6); } });
  const body = new MB(); body.loft(secs, { crease: 0.35, tileW: profLen, th: 1, vOf: (k) => (k / NS) * (len / 32), uArc: 'each', caps: true });
  body.mesh(new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.35, metalness: 0.55, envMapIntensity: 1.2 }), g, true, 'ktct-body');
  // WELCOME! LED 招牌（临海一侧中段）
  const mid = [lerp(lerp(a[0], cc[0], 0.5), lerp(b[0], d[0], 0.5), 0), lerp(lerp(a[1], cc[1], 0.5), lerp(b[1], d[1], 0.5), 0)];
  const ax = [(cc[0] - a[0]) / len, (cc[1] - a[1]) / len]; const lat = [-ax[1], ax[0]]; const sideSign = ((a[0] - b[0]) * lat[0] + (a[1] - b[1]) * lat[1]) > 0 ? 1 : -1;
  const sgn = textPlane('WELCOME! WELCOME!', 44, 4.5, { w: 1024, h: 120, size: 86, color: '#f4f8ff', glow: 1.8 }); sgn.position.set(mid[0] - lat[0] * sideSign * 0.6, y0 + 10, mid[1] - lat[1] * sideSign * 0.6); sgn.rotation.y = Math.atan2(-lat[0] * sideSign, -lat[1] * sideSign); g.add(sgn); STATS.add(2, 1);
  // 末端环形雕塑：屋面在东南端卷起成环
  const loop = new MB(); const Lc = [lerp(mid[0], cc[0], 0.86), lerp(mid[1], cc[1], 0.86)]; const path = [];
  for (let k = 0; k <= 20; k++) { const th = PI - (k / 20) * PI; path.push([Lc[0] - ax[0] * Math.cos(th) * 92, y0 + 28 + 36 * Math.sin(th) + 2, Lc[1] - ax[1] * Math.cos(th) * 92]); }
  loop.ribbon(path, [lat[0], 0, lat[1]], [0, 1, 0], 24, 2.4, 6); loop.mesh(plain(0xe3e5e7, 0.4, 0.5), g, true, 'ktct-loop');
  // 屋顶公园观景塔（蘑菇形）
  const tw = new MB(); const tp = [Lc[0] + lat[0] * 34, Lc[1] + lat[1] * 34]; tw.strut([tp[0], y0 + 24, tp[1]], [tp[0], y0 + 52, tp[1]], 3.2, 10); tw.mesh(plain(0xe6e8ea, 0.5, 0.3), g, true, 'ktct-tower');
  const cap = new THREE.Mesh(new THREE.SphereGeometry(12, 16, 8), plain(0xeceef0, 0.45, 0.3)); cap.scale.set(1, 0.42, 1); cap.position.set(tp[0], y0 + 56, tp[1]); cap.castShadow = true; g.add(cap); STATS.add(16 * 8 * 2, 1);
  ctx.register({ key: 'kaitakcruise', id: L.id, name: '启德邮轮码头', nameEn: 'Kai Tak Cruise Terminal', height: 30, year: '2013', levels: '3', desc: '位于前启德机场跑道最南端，2013 年启用，由 Foster + Partners 设计、王董集团执行。长条形三层建筑沿停泊位伸展，银色曲面屋顶开有一列三角天窗，顶部是向公众开放的屋顶公园，末端屋面卷起成环。', group: g, lines: [['设计', 'Foster + Partners'], ['泊位', '2 个（可停 22 万吨级邮轮）']], focus: vec(mid[0], 16, mid[1]) });
  return 1;
}

// ================================================================ 启德体育园
const pearlTex = () => canvasTex(256, 256, (dr, W, H) => { dr.fillStyle = '#b7b0d6'; dr.fillRect(0, 0, W, H); dr.strokeStyle = '#6f6a93'; dr.lineWidth = 1.2; const s = 32; for (let y = -s; y < H + s; y += s * 0.5) for (let x = -s; x < W + s; x += s) { const o = ((y / (s * 0.5)) % 2) * s * 0.5; dr.beginPath(); dr.moveTo(x + o, y); dr.lineTo(x + o + s * 0.5, y + s * 0.87); dr.lineTo(x + o - s * 0.5, y + s * 0.87); dr.closePath(); dr.stroke(); }
  for (let i = 0; i < 70; i++) { dr.fillStyle = `rgba(255,255,255,${0.05 + (i % 4) * 0.03})`; dr.beginPath(); dr.arc((i * 61) % W, (i * 97) % H, 6 + (i % 3) * 4, 0, TAU); dr.fill(); } });

export function buildSportsPark(ctx) {
  const st = ctx.find('kaitaksports').find((l) => l.id === 'r13900176'); const ar = ctx.find('kaitaksports').find((l) => l.id === 'w1339751141'); const yg = ctx.find('kaitaksports').find((l) => l.id === 'w1037933568');
  if (!st && !ar && !yg) return 0; const g = grp(ctx, 'kaitaksports'); let n = 0;
  const pearl = new THREE.MeshStandardMaterial({ map: pearlTex(), roughness: 0.32, metalness: 0.45, envMapIntensity: 1.25, emissive: new THREE.Color(0x8f88c8), emissiveIntensity: 1 });
  pearl.onBeforeCompile = (s) => { s.uniforms.uNight = (await0(U)); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= uNight * 0.35;'); }; pearl.customProgramCacheKey = () => 'kwpearl';
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x24424a, roughness: 0.15, metalness: 0.7, envMapIntensity: 1.4, emissive: new THREE.Color(0xbfe0d8) });
  glassMat.onBeforeCompile = (s) => { s.uniforms.uNight = (await0(U)); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= uNight * 0.5;'); }; glassMat.customProgramCacheKey = () => 'kwspglass';
  if (st) {
    const ring = simplify(ccw(st.r[0]), 1.5); const bb = bbox(ring); const c = [bb.cx, bb.cz]; const y0 = st.g; const Rx = bb.w / 2, Rz = bb.d / 2; const BASE = 14, TOP = st.h; const thS = PI * 0.75; // 主立面朝西南（海）
    const shell = new MB(); const NT = 72, NP = 12; const P = (th, ph) => [c[0] + Rx * Math.cos(ph) * Math.cos(th), y0 + BASE + TOP * Math.pow(Math.sin(ph), 0.95), c[1] + Rz * Math.cos(ph) * Math.sin(th)];
    const phiC = (th) => { let dd = Math.atan2(Math.sin(th - thS), Math.cos(th - thS)); dd = Math.abs(dd); return dd > 1.22 ? 0 : 0.66 * Math.cos((dd / 1.22) * PI / 2); };
    for (let i = 0; i < NT; i++) for (let j = 0; j < NP; j++) { const t0 = (i / NT) * TAU, t1 = ((i + 1) / NT) * TAU, p0 = (j / NP) * PI / 2, p1 = ((j + 1) / NP) * PI / 2; const tm = (t0 + t1) / 2, pm = (p0 + p1) / 2; if (pm < phiC(tm)) continue;
      const A = P(t0, p0), B = P(t1, p0), C = P(t1, p1), D = P(t0, p1); if (j === NP - 1) shell.tri(A, B, C); else shell.quad(A, B, C, D, [[i / NT * 12, j], [(i + 1) / NT * 12, j + 1], [(i + 1) / NT * 12, j + 1.0001], [i / NT * 12, j + 0.0001]], false); }
    shell.mesh(pearl, g, true, 'kts-shell');
    // 主立面玻璃幕墙（向内退 12 m 的弧面，高至壳体开口边缘）
    const gl = new MB(); const NG = 36; for (let i = 0; i < NG; i++) { const t0 = thS - 1.2 + (i / NG) * 2.4, t1 = thS - 1.2 + ((i + 1) / NG) * 2.4; const hA = y0 + BASE + TOP * Math.pow(Math.sin(phiC(t0)), 0.95) - 1.5, hB = y0 + BASE + TOP * Math.pow(Math.sin(phiC(t1)), 0.95) - 1.5;
      const A = [c[0] + (Rx - 13) * Math.cos(t0), y0 + 0.5, c[1] + (Rz - 13) * Math.sin(t0)], B = [c[0] + (Rx - 13) * Math.cos(t1), y0 + 0.5, c[1] + (Rz - 13) * Math.sin(t1)];
      gl.quad(A, B, [B[0], hB, B[2]], [A[0], hA, A[2]]); }
    gl.mesh(glassMat, g, true, 'kts-glass');
    // 基座环墙与屋顶内衬
    const base = new MB(); base.walls(ring, y0 - 2, y0 + BASE, { tileW: 12, tileH: 12 }); base.cap(ring, y0 + BASE, true); base.mesh(plain(0xb9bcc0, 0.7, 0.1), g, true, 'kts-base');
    // 主广场前的旗杆
    const fl = new MB(); for (let k = -2; k <= 2; k++) { const th = thS + k * 0.08; const p = [c[0] + (Rx + 22) * Math.cos(th), c[1] + (Rz + 22) * Math.sin(th)]; fl.strut([p[0], y0, p[1]], [p[0], y0 + 22, p[1]], 0.18, 5); } fl.mesh(plain(0xdcdcda, 0.4, 0.7), g, true, 'kts-flags');
    ctx.register({ key: 'kaitaksports', id: st.id, name: '启德主场馆', nameEn: 'Kai Tak Stadium', height: TOP, year: '2025', levels: '', desc: '启德体育园的核心场馆，2025 年 3 月启用，由 Populous 与关善明建筑师事务所设计。5 万座位的开合式主场馆以「东方之珠」为意象，珍珠色三角面板弧形屋顶与面向海旁的巨型玻璃幕墙是其标志。', group: g, lines: [['座位', '50,000'], ['设计', 'Populous + 关善明建筑师事务所'], ['启用', '2025 年 3 月 1 日']], focus: vec(c[0], 30, c[1]) }); n++;
  }
  if (ar) { const ring = simplify(ccw(ar.r[0]), 1.2); const c = centroid(ring); const y0 = ar.g; const H = 30; const mb = new MB();
    mb.loft([{ y: y0 - 2, pts: ring }, { y: y0 + H - 7, pts: ring }, { y: y0 + H, pts: scaleRing(ring, 0.86, c) }], { crease: 0.9, tileW: 14, tileH: 14, caps: 'end' }); mb.mesh(pearl, g, true, 'kta-shell');
    ctx.register({ key: 'kaitaksports', id: ar.id, name: '启德体艺馆', nameEn: 'Kai Tak Arena', height: H, year: '2025', levels: '4', desc: '启德体育园内的室内体育馆，2025 年启用，可容纳约 10,000 名观众，设有可变换的表演场地与观众设施。', group: g, lines: [['座位', '约 10,000']], focus: vec(c[0], 15, c[1]) }); n++; }
  if (yg) { const ring = simplify(ccw(yg.r[0]), 1.2); const c = centroid(ring); const y0 = yg.g; const H = Math.min(yg.h, 18); const mb = new MB();
    mb.loft([{ y: y0 - 2, pts: ring }, { y: y0 + H - 4, pts: ring }, { y: y0 + H, pts: scaleRing(ring, 0.72, c) }], { crease: 0.6, tileW: 10, tileH: 10, caps: 'end' }); mb.mesh(plain(0xc4c7ca, 0.75, 0.05), g, true, 'kty-stand');
    ctx.register({ key: 'kaitaksports', id: yg.id, name: '启德青年运动场', nameEn: 'Kai Tak Youth Sports Ground', height: H, year: '2025', levels: '', desc: '启德体育园内的公众运动场，2025 年启用，设约 5,000 个座位的看台，供学校及社区体育活动使用。', group: g, lines: [['座位', '约 5,000']], focus: vec(c[0], 10, c[1]) }); n++; }
  return n;
}
import { U } from '../../core/env.js';
const await0 = (u) => u.uNight;
