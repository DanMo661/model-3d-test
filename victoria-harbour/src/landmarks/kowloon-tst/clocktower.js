// 尖沙咀钟楼（前九广铁路总站钟楼）：红砖 + 白色花岗岩隅石与横带的方形钟塔，四面钟面，顶部凉廊与穹顶、旗杆。1915 年，44 m。
import * as THREE from 'three';
import { Parts, vc, cap, walls, lathe, cylinder, texMat, canvasOf, toTex, lit, V, ringCentroid, rng, offsetRing } from './lib.js';

const TAU = Math.PI * 2;
// 钟楼立面贴图：一张 = 一个墙面（宽 7.1 m × 高 29.2 m，自地面 1.0 m 至 30.2 m）
function faceCanvas(door) {
  const W = 256, H = 1056, ppm = W / 7.1; // 像素/米（36）
  return canvasOf(W, H, (x) => {
    const y0 = 1.0; const Y = (m) => H - (m - y0) * ppm; // 米 → 画布 y
    const r = rng(7);
    x.fillStyle = '#9c4b35'; x.fillRect(0, 0, W, H);
    for (let yy = 0; yy < H; yy += 2.7) { x.fillStyle = `rgba(40,20,12,${0.16 + r() * 0.1})`; x.fillRect(0, yy, W, 0.7); }
    for (let row = 0; row * 2.7 < H; row++) for (let xx = (row % 2) * 4; xx < W; xx += 8) { x.fillStyle = `rgba(40,20,12,${0.08 + r() * 0.1})`; x.fillRect(xx, row * 2.7, 0.7, 2.7); }
    for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(${130 + r() * 70},${55 + r() * 30},${30 + r() * 20},0.1)`; x.fillRect(r() * W, r() * H, 6 + r() * 20, 3 + r() * 6); }
    const granite = (x0, yTop, w, hM, joint = true) => { const yy = Y(yTop + hM); x.fillStyle = '#d9d3c5'; x.fillRect(x0, yy, w, hM * ppm); if (joint) { x.fillStyle = 'rgba(70,60,50,0.5)'; x.fillRect(x0, yy, w, 1); } for (let i = 0; i < w * hM * 0.3; i++) { x.fillStyle = `rgba(${90 + r() * 90},${85 + r() * 80},${70 + r() * 70},0.2)`; x.fillRect(x0 + r() * w, yy + r() * hM * ppm, 2, 2); } };
    // 隅石：两侧交替长短板
    for (const side of [0, 1]) { let m = y0, k = 0; while (m < 30.2) { const hM = k % 2 === 0 ? 1.6 : 0.8; const wq = (k % 2 === 0 ? 0.95 : 0.62) * ppm; granite(side ? W - wq : 0, m, wq, hM); m += hM; k++; } }
    // 横带
    for (const [a, b] of [[12.8, 13.6], [18.8, 19.6]]) granite(0, a, W, b - a);
    // 窗：花岗岩窗套 + 深色窗
    const c = 3.55;
    const win = (topM, wM, hM, lights = 1) => { granite((c - wM / 2 - 0.32) * ppm, topM - 0.32, (wM + 0.64) * ppm, hM + 0.64, false); x.fillStyle = '#1b1814'; x.fillRect((c - wM / 2) * ppm, Y(topM + hM), wM * ppm, hM * ppm); x.fillStyle = '#6a6d70'; for (let i = 1; i < 4; i++) x.fillRect((c - wM / 2) * ppm, Y(topM + (hM * i) / 4), wM * ppm, 1.3); x.fillRect(c * ppm - 0.6, Y(topM + hM), 1.2, hM * ppm); if (lights === 2) granite((c - 0.14) * ppm, topM, 0.28 * ppm, hM, false); };
    win(14.6, 1.5, 2.6); win(20.6, 1.5, 2.6); win(27.6, 2.0, 1.6, 2);
    if (!door) win(7.0, 1.3, 2.4);
    else { // 拱门 + 三角山花
      const wM = 2.0; granite((c - wM / 2 - 0.35) * ppm, 1.0, (wM + 0.7) * ppm, 5.9, false);
      x.fillStyle = '#7d1f1c'; x.fillRect((c - wM / 2) * ppm, Y(5.6), wM * ppm, 4.6 * ppm); x.fillStyle = '#1b1814'; x.fillRect((c - wM / 2 + 0.22) * ppm, Y(5.3), (wM / 2 - 0.32) * ppm, 3.6 * ppm); x.fillRect((c + 0.1) * ppm, Y(5.3), (wM / 2 - 0.32) * ppm, 3.6 * ppm);
      x.fillStyle = '#d9d3c5'; x.beginPath(); x.moveTo((c - wM / 2 - 0.5) * ppm, Y(5.9)); x.lineTo(c * ppm, Y(7.3)); x.lineTo((c + wM / 2 + 0.5) * ppm, Y(5.9)); x.closePath(); x.fill();
      x.fillStyle = '#9c4b35'; x.beginPath(); x.moveTo((c - wM / 2 - 0.2) * ppm, Y(5.95)); x.lineTo(c * ppm, Y(6.95)); x.lineTo((c + wM / 2 + 0.2) * ppm, Y(5.95)); x.closePath(); x.fill();
    }
    // 钟面外圈花岗岩圆环（钟面本体为几何体）
    x.fillStyle = '#d9d3c5'; x.beginPath(); x.arc(c * ppm, Y(25.4), 2.05 * ppm, 0, TAU); x.fill(); x.fillStyle = '#8a8376'; x.beginPath(); x.arc(c * ppm, Y(25.4), 1.9 * ppm, 0, TAU); x.fill();
  });
}
function clockCanvas() {
  return canvasOf(256, 256, (x) => { const c = 128, R = 120; x.fillStyle = '#f4f1e6'; x.beginPath(); x.arc(c, c, R, 0, TAU); x.fill(); x.strokeStyle = '#1a1a1a'; x.lineWidth = 7; x.beginPath(); x.arc(c, c, R - 4, 0, TAU); x.stroke();
    x.fillStyle = '#1a1a1a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'bold 30px Georgia, "Times New Roman", serif';
    const num = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU - Math.PI / 2; x.fillText(num[i], c + Math.cos(a) * 92, c + Math.sin(a) * 92 + 2); }
    for (let i = 0; i < 60; i++) { const a = (i / 60) * TAU; x.lineWidth = i % 5 ? 2 : 4; x.beginPath(); x.moveTo(c + Math.cos(a) * 104, c + Math.sin(a) * 104); x.lineTo(c + Math.cos(a) * (i % 5 ? 110 : 114), c + Math.sin(a) * (i % 5 ? 110 : 114)); x.stroke(); }
    const hand = (a, len, w) => { x.lineWidth = w; x.beginPath(); x.moveTo(c - Math.cos(a) * 14, c - Math.sin(a) * 14); x.lineTo(c + Math.cos(a) * len, c + Math.sin(a) * len); x.stroke(); };
    hand(((10 + 8 / 60) / 12) * TAU - Math.PI / 2, 58, 9); hand((8 / 60) * TAU - Math.PI / 2, 88, 6); x.beginPath(); x.arc(c, c, 7, 0, TAU); x.fill(); });
}

export function buildClockTower(ctx, list) {
  const L = list[0]; const g = L.g, ring = L.r[0]; const [cx, cz] = ringCentroid(ring);
  // 用最长边确定朝向（正方形的一边）
  let k0 = 0, best = 0; for (let k = 0; k < ring.length; k++) { const a = ring[k], b = ring[(k + 1) % ring.length]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > best) { best = l; k0 = k; } }
  const a = ring[k0], b = ring[(k0 + 1) % ring.length]; const rot = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
  const P = new Parts();
  const graniteM = vc(0xd9d3c5, { flood: 0xffcf94, floodI: 0.75, roughness: 0.8 });
  const brickM = vc(0x9c4b35, { flood: 0xffcf94, floodI: 0.75, roughness: 0.8 });
  const whiteM = vc(0xf1ede3, { flood: 0xffcf94, floodI: 0.75, roughness: 0.8 });
  const darkM = vc(0x232323, { roughness: 0.5, metalness: 0.4 });
  const shaftM = texMat(toTex(faceCanvas(false)), { flood: 0xffc888, floodI: 0.72, gradY: [g, g + 52], roughness: 0.85 });
  const shaftDoorM = texMat(toTex(faceCanvas(true)), { flood: 0xffc888, floodI: 0.72, gradY: [g, g + 52], roughness: 0.85 });
  const clockM = texMat(toTex(clockCanvas()), { winI: 0.5, roughness: 0.5 });
  // 基座（按 OSM 轮廓略放大）
  const plinth = offsetRing(ring.map(([x, z]) => [x - cx, z - cz]), 0.3);
  const gGran = P.g(graniteM), gBrick = P.g(brickM), gWhite = P.g(whiteM);
  cap(gGran, [plinth], 1.0, { uvScale: 0.2 }); walls(gGran, plinth, -0.6, 1.0, {});
  // 塔身（略收分）：四个墙面，每面独立贴图
  const hb = 3.55, ht = 3.34, yb = 1.0, yt = 30.2; const sq = [[hb, hb], [hb, -hb], [-hb, -hb], [-hb, hb]], sqT = sq.map(([x, z]) => [Math.sign(x) * ht, Math.sign(z) * ht]);
  const halfAt = (y) => hb - ((hb - ht) * (y - yb)) / (yt - yb);
  for (let k = 0; k < 4; k++) {
    const p = sq[k], q = sq[(k + 1) % 4], pt = sqT[k], qt = sqT[(k + 1) % 4]; const gx = (p[0] + q[0]) / 2, gz = (p[1] + q[1]) / 2; const nl = Math.hypot(gx, gz); const nx = gx / nl, nz = gz / nl;
    P.g(k % 2 === 0 ? shaftDoorM : shaftM).quad(V(p[0], yb, p[1]), V(q[0], yb, q[1]), V(qt[0], yt, qt[1]), V(pt[0], yt, pt[1]), [[0, 0], [1, 0], [1, 1], [0, 1]], V(nx, 0, nz));
    // 钟面：圆盘（法线朝外的扇形三角）
    const yC = 25.4, R = 1.82, off = halfAt(yC) + 0.04; const c0 = V(nx * off, yC, nz * off); const rx = nz, rz = -nx; const gc = P.g(clockM); const seg = 40;
    for (let i = 0; i < seg; i++) { const t0 = (i / seg) * TAU, t1 = ((i + 1) / seg) * TAU;
      const ptAt = (t) => V(c0[0] + rx * Math.cos(t) * R, yC + Math.sin(t) * R, c0[2] + rz * Math.cos(t) * R);
      gc.tri(c0, ptAt(t0), ptAt(t1), [[0.5, 0.5], [0.5 + 0.5 * Math.cos(t0), 0.5 + 0.5 * Math.sin(t0)], [0.5 + 0.5 * Math.cos(t1), 0.5 + 0.5 * Math.sin(t1)]], V(nx, 0, nz)); }
  }
  // 檐口（塔身顶）、凉廊楼板
  const ringAt = (h) => [[h, h], [h, -h], [-h, -h], [-h, h]];
  cap(gGran, [ringAt(3.95)], 30.2, { want: [0, -1, 0] }); walls(gGran, ringAt(3.95), 30.2, 30.9, {}); cap(gGran, [ringAt(3.95)], 30.9, {}); walls(gGran, ringAt(3.6), 30.9, 31.3, {}); cap(gGran, [ringAt(3.6)], 31.3, {});
  // 凉廊：4 根红砖角柱 + 白色圆柱 + 砖砌矮墙 + 顶板
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) { const cxp = sx * 2.85, czp = sz * 2.85; const r = [[cxp - 0.55, czp - 0.55], [cxp + 0.55, czp - 0.55], [cxp + 0.55, czp + 0.55], [cxp - 0.55, czp + 0.55]]; walls(gBrick, r, 31.3, 37.7, {}); cap(gBrick, [r], 37.7, {}); }
  const oct = []; for (let i = 0; i < 8; i++) { const t = Math.PI / 8 + (i / 8) * TAU; oct.push([Math.cos(t) * 3.2, Math.sin(t) * 3.2]); }
  walls(gBrick, oct, 31.3, 32.3, {}); cap(gBrick, [oct], 32.3, {}); cap(gBrick, [oct], 31.3, { want: [0, -1, 0] });
  // 圆柱：每面 2 根（位于角柱之间）
  for (let i = 0; i < 8; i++) { const x = Math.cos((i / 8) * TAU) * 3.2, z = Math.sin((i / 8) * TAU) * 3.2; P.add(whiteM, cylinder(0.26, 0.22, 5.4, x, 32.3, z, 10)); }
  cap(gGran, [ringAt(3.55)], 37.7, { want: [0, -1, 0] }); walls(gGran, ringAt(3.55), 37.7, 38.3, {}); cap(gGran, [ringAt(3.55)], 38.3, {}); walls(gGran, ringAt(3.8), 38.3, 38.9, {}); cap(gGran, [ringAt(3.8)], 38.9, {});
  // 鼓座（八角红砖）与穹顶
  P.add(brickM, lathe([[2.45, 38.9], [2.45, 40.5], [0.001, 40.5]], 8));
  P.add(whiteM, lathe([[2.75, 40.5], [2.75, 41.0], [2.7, 41.4], [2.55, 42.0], [2.25, 42.7], [1.7, 43.3], [0.9, 43.75], [0.3, 43.95], [0.001, 44.0]], 32));
  P.add(darkM, cylinder(0.07, 0.04, 5.6, 0, 44.0, 0, 6)); P.add(whiteM, new THREE.SphereGeometry(0.3, 12, 8).translate(0, 44.1, 0));
  const grp = P.mesh('clocktower'); grp.position.set(cx, g, cz); grp.rotation.y = rot; ctx.root.add(grp);
  ctx.register({ key: 'clocktower', id: L.id, name: '尖沙咀钟楼', nameEn: 'Tsim Sha Tsui Clock Tower', height: 44, year: '1915', levels: '', desc: '前九广铁路尖沙咀总站唯一保留下来的建筑，红砖与花岗岩砌成的方形钟楼，顶部为凉廊与穹顶，1990 年列为法定古迹。', group: grp, lines: [['建筑', '红砖 + 花岗岩，四面钟面'], ['原属', '九广铁路尖沙咀总站（1978 年拆卸）']], focus: V(cx, g + 22, cz) });
  return 1;
}
