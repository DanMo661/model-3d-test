// 太平山顶：凌霄阁 The Peak Tower（“镬”形悬挑）+ 卢吉道观景点（“太平山顶”机位前景）
import * as THREE from 'three';
import { std } from '../../core/mats.js';
import { vec } from '../../core/landmark-api.js';
import { Kit, M, facadeMat, facadeTile, ringCCW, ringArea, ringCenter, ringWalls, ringCap, box, cyl, tubeGeom, loft, collinearRuns, lerp } from './helpers.js';

const rotOf = (eu) => Math.atan2(-eu[1], eu[0]);   // 使局部 x 轴对齐 (x,z) 平面向量 eu 的绕 Y 旋转角

export function peakTower(ctx) {
  const L = ctx.find('peaktower')[0]; if (!L) return 0;
  const g = L.g; const ring = ringCCW(L.r[0]); const c = ringCenter(ring);
  const runs = collinearRuns(ring, 10); const longest = runs.slice().sort((a, b) => b.len - a.len)[0];
  const eu = [(longest.B[0] - longest.A[0]) / longest.len, (longest.B[1] - longest.A[1]) / longest.len];   // 长轴单位向量
  const ev = [-eu[1], eu[0]];   // 短轴
  const LEN = longest.len, WID = Math.abs(ringArea(ring)) / LEN; const rot = rotOf(eu);
  const grp = new THREE.Group(); grp.name = 'peaktower'; const K = new Kit();
  const TOP = 38.7;   // 凌霄阁摩天台 428：海拔 428 m；OSM 地面 389.3 m
  // 1) 实心基座（白色，小方窗），落于坡地
  let base = g - 12; for (const p of ring) base = Math.min(base, ctx.heightAt(p[0], p[1]) - 3);
  const podSpec = { cols: 24, rows: 4, du: 3, dv: 3.2, glass: '#2a3338', mullion: '#f4f3ee', mw: 10, sh: 9, lit: 0.3, litI: 0.8, litWarm: '#ffe0b0', coolRatio: 0.4, roughness: 0.6, metalness: 0.05, seed: 41, vary: 0.03 };
  const podMat = facadeMat(podSpec); const [pu, pv] = facadeTile(podSpec);
  K.add(ringWalls(ring, base, g + 13, { du: pu, dv: pv, v0: g }), podMat);
  K.add(ringCap([ring], g + 13, { up: true }), M.lightGrey);
  // 红色入口段（南面中部，山顶缆车站入口）
  { const s = ring.slice().sort((a, b) => b[1] - a[1])[0]; K.add(box(c[0] + (s[0] - c[0]) * 0.55, s[1] - 1.4, 16, 2.8, g - 2, g + 9), M.redPaint); }
  // 2) 中部核心筒（通透段：两侧大片玻璃幕墙）
  K.add(box(c[0], c[1], LEN * 0.42, WID * 0.62, g + 13, g + 27, rot), M.clearGlass);
  K.add(box(c[0], c[1], LEN * 0.42 + 0.6, WID * 0.62 + 0.6, g + 26.4, g + 27, rot), M.whitePanel);
  // 3) “镬”形悬挑体：沿长轴放样；剖面 = 底面（两端上翘）+ 两侧玻璃带 + 顶部外沿与观景层
  const A = LEN * 0.6, B = WID * 0.69;   // 半长 ≈ 41 m，半宽 ≈ 20 m（向两侧悬挑）
  const NU = 40; const sec = [];
  const yb = (u) => g + 22 + 9 * u * u, yt = (u) => g + TOP + 2.5 * Math.pow(u, 8);
  for (let i = 0; i <= NU; i++) {
    const u = -1 + (2 * i) / NU; const w = B * Math.sqrt(Math.max(0, 1 - u * u)); const cx = c[0] + eu[0] * A * u, cz = c[1] + eu[1] * A * u; const y0 = yb(u), y1 = yt(u);
    const P = (vf, y) => [cx + ev[0] * w * vf, y, cz + ev[1] * w * vf];
    // 剖面点序：-v 侧顶部 → 向下 → 底面 → +v 侧向上 → 顶面（在 (v,y) 平面内逆时针 → 放样法线朝外）
    sec.push([P(-0.93, y1), P(-0.995, y1 - 2.4), P(-1.0, y1 - 7.2), P(-0.97, y0 + 2.2), P(-0.82, y0 + 0.6), P(0, y0), P(0.82, y0 + 0.6), P(0.97, y0 + 2.2), P(1.0, y1 - 7.2), P(0.995, y1 - 2.4), P(0.93, y1), P(0.45, y1), P(0, y1), P(-0.45, y1)]);
  }
  const strip = (j0, j1) => loft(sec.map((p) => p.slice(j0, j1 + 1)), { open: true });
  K.add(strip(2, 8), M.whitePanel);                       // 底面与下侧白色壳体
  K.add([strip(0, 2), strip(8, 10)], M.clearGlass);      // 两侧玻璃带
  K.add(loft(sec.map((p) => [p[10], p[11], p[12], p[13], p[0]]), { open: true }), M.whitePanel);   // 顶面外沿 + 观景层楼板
  // 4) 玻璃带上的白色肋板（两侧各 9 块，向外微倾）
  for (const side of [-1, 1]) for (let k = 0; k < 9; k++) {
    const u = -0.8 + (1.6 * k) / 8; const w = B * Math.sqrt(Math.max(0, 1 - u * u)); const cx = c[0] + eu[0] * A * u, cz = c[1] + eu[1] * A * u; const y1 = yt(u);
    const bg = new THREE.BoxGeometry(0.55, 5.2, 0.8); bg.rotateX(side * 0.2); bg.rotateY(rot); bg.translate(cx + ev[0] * w * side * 0.985, y1 - 4.8, cz + ev[1] * w * side * 0.985); K.add(bg, M.whitePanel);
  }
  // 观景台顶部白色扶手
  const railPts = (side) => { const out = []; for (let i = 1; i < NU; i++) { const u = -1 + (2 * i) / NU; const w = B * Math.sqrt(Math.max(0, 1 - u * u)); out.push([c[0] + eu[0] * A * u + ev[0] * w * side * 0.9, yt(u) + 1.15, c[1] + eu[1] * A * u + ev[1] * w * side * 0.9]); } return out; };
  K.add([tubeGeom(railPts(1), 0.07, 48, 5), tubeGeom(railPts(-1), 0.07, 48, 5)], M.whitePaint);
  // 5) 夜间彩色 LED 灯带：顶部外沿（青色）+ 玻璃带上沿（紫红色）
  const ledA = std({ color: 0x3a3a3a, emissive: 0x58d6ff, emissiveIntensity: 2.4 });
  const ledB = std({ color: 0x3a3a3a, emissive: 0xb060ff, emissiveIntensity: 2.2 });
  const edgePts = (vf, dy) => { const out = []; for (let i = 0; i <= NU; i++) { const u = -1 + (2 * i) / NU; const w = B * Math.sqrt(Math.max(0, 1 - u * u)); out.push([c[0] + eu[0] * A * u + ev[0] * w * vf, yt(u) + dy, c[1] + eu[1] * A * u + ev[1] * w * vf]); } return out; };
  K.add([tubeGeom(edgePts(0.945, 0.08), 0.16, 64, 5), tubeGeom(edgePts(-0.945, 0.08), 0.16, 64, 5)], ledA);
  K.add([tubeGeom(edgePts(0.998, -2.4), 0.13, 64, 5), tubeGeom(edgePts(-0.998, -2.4), 0.13, 64, 5)], ledB);
  // 基座顶部夜景泛光灯带
  K.add(cyl(c[0], c[1], LEN * 0.52, LEN * 0.52, g + 13.2, g + 13.5, 8, { open: true }), std({ color: 0x333333, emissive: 0xffd9a0, emissiveIntensity: 0.8, side: THREE.DoubleSide }));
  K.finish(grp);
  ctx.root.add(grp);
  ctx.register({
    key: 'peaktower', id: L.id, name: '凌霄阁', nameEn: 'The Peak Tower', height: '观景台海拔 428 米', year: '1997', levels: '7',
    desc: '凌霄阁坐落于太平山顶炉峰峡，现址建筑 1997 年由英国建筑师 Terry Farrell 设计重建，共 7 层，外形呈“镬”形：下部为实心基座，中间为 13 米高的通透空间，上部碗形结构向两侧悬挑；顶层为海拔 428 米的观景台“凌霄阁摩天台 428”，并设山顶缆车总站，夜间以彩色 LED 灯带点缀。',
    group: grp, lines: [['建筑师', 'Terry Farrell（泰瑞·法瑞尔）'], ['地址', '山顶道 128 号'], ['观景台', '凌霄阁摩天台 428（Sky Terrace 428）']],
  });
  return 1;
}

/* ---------------- 卢吉道观景点（“太平山顶”机位的前景）：高架观景平台 + 临海侧白色护栏 + 路灯
 * 卢吉道此段在 OSM 中为高架路段（bridge=yes），平台按高架路段处理：石砌桥台 + 桥面 + 白色护栏。
 * 建议机位：站在平台上（见 LUGARD_CAM），视线朝东北（方位约 38°）俯瞰海港。 */
export const LUGARD = { camX: -2084, camZ: 1381, eye: 1.6 };
export function lugardRail(ctx) {
  const grp = new THREE.Group(); grp.name = 'lugard-lookout'; const K = new Kit();
  const camX = LUGARD.camX, camZ = LUGARD.camZ; const d = [0.615, -0.789]; const dir = [0.789, 0.615];   // d = 视线水平方向（东北），dir = 右侧（东南，山侧）
  const at = (a, s) => [camX + d[0] * a + dir[0] * s, camZ + d[1] * a + dir[1] * s];   // 沿视线 a 米、向山侧 s 米
  const rotD = rotOf(d), rotDir = rotOf(dir);
  const A0 = -4, A1 = 9.5, S0 = -6, S1 = 3.5;   // 平台范围：沿视线 A0..A1，横向 S0..S1
  // 桥面高度：高于平台范围内最高地面（山侧角点）
  let hi = -1e9, lo = 1e9;
  for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) { const p = at(A0 + ((A1 - A0) * i) / 6, S0 + ((S1 - S0) * j) / 6); const h = ctx.heightAt(p[0], p[1]); if (h > hi) hi = h; if (h < lo) lo = h; }
  const deckY = hi + 0.25; const c0 = at((A0 + A1) / 2, (S0 + S1) / 2);
  // 桥面 + 石砌桥台（落到坡面）
  K.add(box(c0[0], c0[1], S1 - S0, A1 - A0, deckY - 0.6, deckY, rotDir), M.lightGrey);
  K.add(box(c0[0], c0[1], S1 - S0 - 0.5, A1 - A0 - 0.5, lo - 2, deckY - 0.6, rotDir), M.granite);
  // 山侧挡土墙 + 压顶 + 墙前绿篱
  const w0 = at((A0 + A1) / 2, S1 + 0.25); const WL = A1 - A0 + 0.6;
  K.add(box(w0[0], w0[1], WL, 0.5, deckY - 2, deckY + 4.0, rotD), M.granite);
  K.add(box(w0[0], w0[1], WL + 0.2, 0.8, deckY + 4.0, deckY + 4.25, rotD), M.lightGrey);
  { const h = at((A0 + A1) / 2, S1 - 0.55); K.add(box(h[0], h[1], A1 - A0 - 0.3, 1.0, deckY - 0.3, deckY + 1.05, rotD), std({ color: 0x2f5a2a, roughness: 0.95, metalness: 0 })); }
  // 白色护栏：临海侧（前缘）与左侧（前缘柱 + 两道横杆）
  const white = std({ color: 0xf6f6f2, roughness: 0.5, metalness: 0.1, emissive: 0xfff0d8, emissiveIntensity: 0.35 });
  const rail = (p, q) => { const len = Math.hypot(q[0] - p[0], q[1] - p[1]); const n = Math.max(1, Math.round(len / 1.4)); const ang = Math.atan2(-(q[1] - p[1]) / len, (q[0] - p[0]) / len);
    for (let i = 0; i <= n; i++) { const t = i / n; K.add(box(lerp(p[0], q[0], t), lerp(p[1], q[1], t), 0.05, 0.05, deckY, deckY + 1.1, ang), white); }
    for (const dy of [1.1, 0.55]) K.add(box((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, len, 0.045, deckY + dy - 0.022, deckY + dy, ang), white); };
  rail(at(A1 - 0.25, S0 + 0.25), at(A1 - 0.25, S1 - 0.25));
  rail(at(A0 + 0.25, S0 + 0.25), at(A1 - 0.25, S0 + 0.25));
  // 路灯：深色灯杆 + 暖色灯头（2 盏，位于前缘两角内侧）
  const dark = std({ color: 0x2a2c2e, roughness: 0.6, metalness: 0.3 });
  const glow = std({ color: 0x444444, emissive: 0xffe4b8, emissiveIntensity: 2.6 });
  for (const [a, s] of [[A1 - 1.5, S0 + 1.4], [A1 - 1.5, S1 - 1.9], [A0 + 1.2, S0 + 1.4]]) { const [x, z] = at(a, s); K.add(cyl(x, z, 0.06, 0.09, deckY, deckY + 4.0, 8), dark); K.add(cyl(x, z, 0.24, 0.16, deckY + 4.0, deckY + 4.35, 8), dark); K.add(new THREE.SphereGeometry(0.2, 10, 8).translate(x, deckY + 3.9, z), glow); }
  K.finish(grp);
  ctx.root.add(grp);
  grp.userData.deckY = deckY;
  ctx.register({ key: 'lugard', name: '卢吉道观景点', nameEn: 'Lugard Road Lookout', group: grp, desc: '卢吉道是环绕太平山顶的步行径，此观景点面向维多利亚港，设有白色护栏，可俯瞰港九两岸景色。', lines: [['位置', '太平山卢吉道']], focus: vec(camX, deckY + 1.6, camZ) });
  return 1;
}
