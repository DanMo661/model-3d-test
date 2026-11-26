// B 级地标：湾仔北 / 铜锣湾 各塔楼（真实轮廓 + 真实高度 + 按实拍配色分格 + 夜间照明）
import * as THREE from 'three';
import { std, sign } from '../../core/mats.js';
import { vec } from '../../core/landmark-api.js';
import { Kit, M, facadeMat, facadeTile, ringCCW, ringBBox, ringCenter, ringScale, ringWalls, ringCap, box, cyl, tubeGeom, sweepRing, shellFromSections, aviLights, collinearRuns, lerp } from './helpers.js';

/* 通用塔楼：o = { height, facade, split:{y, facade}, parapent, penthouse, sub:[{k,y0,y1}], fins:[{x,z,w,d,y1}], mast, crown:{color,intensity,r}, beacon, base, g } */
export function tower(L, o) {
  const g = o.g ?? L.g; const ring = ringCCW(L.r[0]); const c = ringCenter(ring); const H = o.height ?? L.h; const top = g + H; const y0 = o.base ?? L.b;
  const grp = new THREE.Group(); grp.name = o.name || 'tower'; const K = new Kit();
  const mat = facadeMat(o.facade); const [tu, tv] = facadeTile(o.facade);
  // 退台段（sub: [{k, y1}]，按高度排序）：每段从上一段顶到本段顶；最后一段延伸至屋顶
  const subs = (o.sub || []).slice().sort((a, b) => a.y1 - b.y1);
  const topRing = subs.length ? ringScale(ring, subs[subs.length - 1].k, subs[subs.length - 1].c || c) : ring;
  let yb = y0;
  if (!subs.length) {
    if (o.split) { const m2 = facadeMat(o.split.facade); const [u2, v2] = facadeTile(o.split.facade);
      K.add(ringWalls(ring, y0, g + o.split.y, { du: u2, dv: v2, v0: g }), m2); K.add(ringWalls(ring, g + o.split.y, top, { du: tu, dv: tv, v0: g }), mat); }
    else K.add(ringWalls(ring, y0, top, { du: tu, dv: tv, v0: g }), mat);
  } else for (let i = 0; i < subs.length; i++) {
    const s = subs[i]; const r = ringScale(ring, s.k, s.c || c); const yt = i === subs.length - 1 ? top : g + s.y1;
    K.add(ringWalls(r, yb, yt, { du: tu, dv: tv, v0: g }), mat);
    if (i < subs.length - 1) { const nr = ringScale(ring, subs[i + 1].k, subs[i + 1].c || c); K.add(ringCap([r, nr], g + s.y1, { up: true }), M.darkGrey); }
    yb = g + s.y1;
  }
  K.add(ringCap([topRing], top, { up: true }), M.darkGrey);
  if (o.parapet !== false) { const inner = ringScale(topRing, 0.985, c); K.add(ringWalls(topRing, top, top + 1.2, { du: tu, dv: tv, v0: g }), mat); K.add(ringWalls(inner, top, top + 1.2, { flip: true }), M.darkGrey); K.add(ringCap([topRing, inner], top + 1.2, { up: true }), mat); }
  // 屋顶设备层
  const bb = ringBBox(topRing);
  if (o.penthouse !== false) { const w = bb.w * 0.32, d = bb.d * 0.3; K.add(box(c[0] + bb.w * 0.06, c[1] - bb.d * 0.05, w, d, top, top + 3.6), M.lightGrey); K.add(box(c[0] - bb.w * 0.22, c[1] + bb.d * 0.18, w * 0.5, d * 0.5, top, top + 2.4), M.lightGrey); }
  for (const f of o.fins || []) K.add(box(f.x, f.z, f.w, f.d, top + (f.y0 || 0), top + f.y1, f.rot || 0), f.mat || M.whitePanel);
  if (o.mast) K.add(cyl(c[0], c[1], 0.3, 0.6, top, top + o.mast, 8), M.steel);
  if (o.crown) { const neon = std({ color: 0x3a3a3a, emissive: o.crown.color, emissiveIntensity: o.crown.intensity ?? 1.6 }); K.add(tubeGeom(topRing.map(([x, z]) => [x, top + 1.3, z]), o.crown.r ?? 0.28, Math.max(24, topRing.length * 3), 5, true), neon); }
  if (o.beacon) K.add(cyl(c[0], c[1], 0.3, 0.3, top + 3.6, top + 4.3, 8), std({ color: 0x333333, emissive: o.beacon, emissiveIntensity: 3 }));
  K.finish(grp);
  return { grp, top, c, H, K };
}
// 找最朝某方向的外墙边组：want=[x,z]（如东南 [1,1]）→ {mx,mz,dx,dz,nx,nz,len}
export function facingEdge(ring, want) {
  const r = ringCCW(ring); const runs = collinearRuns(r, 12); let best = null, bs = -1e9;
  for (const run of runs) { const dx = (run.B[0] - run.A[0]) / run.len, dz = (run.B[1] - run.A[1]) / run.len; const nx = dz, nz = -dx; const s = (nx * want[0] + nz * want[1]) * Math.min(run.len, 60); if (s > bs) { bs = s; best = { mx: (run.A[0] + run.B[0]) / 2, mz: (run.A[1] + run.B[1]) / 2, dx, dz, nx, nz, len: run.len }; } }
  return best;
}
function reg(ctx, L, r, entry) { if (!L || !r) return 0; ctx.root.add(r.grp); ctx.register({ key: entry.key || r.grp.name, id: L.id, group: r.grp, focus: vec(r.c[0], r.top * 0.6, r.c[1]), ...entry }); return 1; }
const AVI = [];
const tall = (r, dy = 5) => AVI.push([r.c[0], r.top + dy, r.c[1]]);

/* ------------------------------------------------------------------ 湾仔北 */
export function wanchaiTowers(ctx) {
  let n = 0; const F = ctx.find.bind(ctx);
  // 新鸿基中心：1981 年落成，215 m，56 层；银色铝框网格立面 + 深色玻璃
  { const L = F('shkcentre')[0]; const r = L && tower(L, { name: 'shkcentre', height: 215, facade: { cols: 12, rows: 30, du: 2.3, dv: 3.8, glass: '#3a4754', mullion: '#cfd3d5', mw: 2, sh: 2, lit: 0.35, litI: 1.0, litWarm: '#ffe6c0', litCool: '#f2f6ff', coolRatio: 0.6, flood: '#fff1cf', floodI: 0.22, roughness: 0.3, metalness: 0.5, envMapIntensity: 1.3, seed: 51, vary: 0.05 }, crown: { color: 0xfff0c8, intensity: 1.4 }, mast: 10 });
    if (r) tall(r, 10); n += reg(ctx, L, r, { name: '新鸿基中心', nameEn: 'Sun Hung Kai Centre', height: 215, year: '1981', levels: '56（1991 年加建 5 层后）', desc: '位于湾仔港湾道 30 号，1981 年落成，1991 年加建 5 层后楼高 215 米，是新鸿基地产总部，也是湾仔北最早发展的甲级商厦之一；立面为银色铝框网格配深色玻璃。', lines: [['地址', '湾仔港湾道 30 号']] }); }
  // 英皇集团中心：轩尼诗道 288 号，1994 年，28 层；花岗岩色横带立面 + 裙房
  { const L = F('emperor')[0]; if (L) { const ring = ringCCW(L.r[0]); const bb = ringBBox(ring); const tc = [bb.cx, bb.minz + bb.d * 0.42]; const tring = ringScale(ring, 0.74, tc);
    const r = tower({ ...L, r: [tring] }, { name: 'emperor', height: 100, g: L.g, base: L.g + 14, facade: { cols: 12, rows: 24, du: 2.4, dv: 3.5, glass: '#4a423a', mullion: '#8f8578', mw: 1, sh: 1, spandrel: '#b6aa9c', spH: 6, lit: 0.3, litI: 0.9, litWarm: '#ffe2b4', coolRatio: 0.4, roughness: 0.55, metalness: 0.15, seed: 52, vary: 0.04 } });
    const pdSpec = { cols: 14, rows: 3, du: 4, dv: 4.7, glass: '#2e2a26', mullion: '#6a5f54', mw: 3, sh: 2, lit: 0.8, litI: 1.4, litWarm: '#ffdca8', coolRatio: 0.3, roughness: 0.4, metalness: 0.2, seed: 53 }; const pd = facadeMat(pdSpec); const [pu, pv] = facadeTile(pdSpec);
    r.K.add(ringWalls(ring, L.b, L.g + 14, { du: pu, dv: pv, v0: L.g }), pd); r.K.add(ringCap([ring, tring], L.g + 14, { up: true }), M.darkGrey); r.K.finish(r.grp);
    n += reg(ctx, L, r, { name: '英皇集团中心', nameEn: 'Emperor Group Centre', year: '1994', levels: '28', desc: '位于湾仔轩尼诗道 288 号，1994 年落成，楼高 28 层，是英皇集团总部大楼，外墙以花岗岩色横带配深色窗带。', lines: [['地址', '湾仔轩尼诗道 288 号']] }); } }
  // 税务大楼 / 入境事务大楼：告士打道双塔，1990 年，180 m，50 层；深色反光玻璃
  const TWIN = { cols: 14, rows: 28, du: 2.4, dv: 3.6, glass: '#1f262e', mullion: '#6a6f74', mw: 1, sh: 1, spandrel: '#3a3f45', spH: 4, lit: 0.3, litI: 1.0, litWarm: '#ffe6c4', litCool: '#eaf2ff', coolRatio: 0.5, flood: '#cfe0ff', floodI: 0.12, roughness: 0.2, metalness: 0.6, envMapIntensity: 1.3, seed: 54, vary: 0.04 };
  { const L = F('revenue')[0]; const r = L && tower(L, { name: 'revenue', height: 180, facade: TWIN, crown: { color: 0xdfe8ff, intensity: 1.0 } });
    if (r) tall(r); n += reg(ctx, L, r, { name: '税务大楼', nameEn: 'Revenue Tower', height: 180, year: '1990', levels: '50', desc: '位于湾仔告士打道 5 号，1990 年落成，楼高 50 层、约 180 米，与入境事务大楼为同款双塔政府办公大楼，38 楼设空中大堂。', lines: [['地址', '湾仔告士打道 5 号']] }); }
  { const L = F('immigration')[0]; const r = L && tower(L, { name: 'immigration', height: 180, facade: { ...TWIN, seed: 55 }, crown: { color: 0xdfe8ff, intensity: 1.0 } });
    if (r) tall(r); n += reg(ctx, L, r, { name: '入境事务大楼', nameEn: 'Immigration Tower', height: 180, year: '1990', levels: '50', desc: '位于湾仔告士打道 7 号，1990 年落成，楼高 50 层、约 180 米，与税务大楼为同款双塔政府办公大楼，为入境事务处总部所在地。', lines: [['地址', '湾仔告士打道 7 号']] }); }
  // 会展广场办公大楼：1990 年，181 m，51 层；银色横带 + 蓝玻璃
  { const L = F('conventionplaza')[0]; const r = L && tower(L, { name: 'conventionplaza', height: 181, facade: { cols: 6, rows: 24, du: 3, dv: 3.6, glass: '#5f8ea8', mullion: '#e2e6e8', mw: 1, sh: 0, band: { h: 4, color: '#e8ebec' }, lit: 0.35, litI: 0.9, litWarm: '#ffe6c0', litCool: '#e6f1ff', coolRatio: 0.6, flood: '#eaf2ff', floodI: 0.18, roughness: 0.25, metalness: 0.5, envMapIntensity: 1.3, seed: 56, vary: 0.04 }, crown: { color: 0xffffff, intensity: 1.2 }, mast: 8 });
    if (r) tall(r, 8); n += reg(ctx, L, r, { name: '会展广场办公大楼', nameEn: 'Convention Plaza Office Tower', height: 181, year: '1990', levels: '51', desc: '位于湾仔港湾道 1 号，1990 年落成，楼高 51 层、181 米，是会展广场综合项目的写字楼部分，与君悦酒店、万丽海景酒店共同组成会展中心旁的建筑群。', lines: [['地址', '湾仔港湾道 1 号']] }); }
  // 君悦酒店：1989 年开业，129 m，36 层；退台式花岗岩色立面
  { const L = F('grandhyatt')[0]; const r = L && tower(L, { name: 'grandhyatt', height: 129, facade: { cols: 10, rows: 24, du: 2.8, dv: 3.6, glass: '#556070', mullion: '#c9b8a8', mw: 2, sh: 1, spandrel: '#b7a698', spH: 5, lit: 0.45, litI: 1.1, litWarm: '#ffd9a0', coolRatio: 0.15, flood: '#ffe2b8', floodI: 0.15, roughness: 0.5, metalness: 0.2, seed: 57, vary: 0.05 }, sub: [{ k: 1.0, y0: 0, y1: 100 }, { k: 0.8, y0: 100, y1: 114 }, { k: 0.64, y0: 114, y1: 124 }], penthouse: false });
    n += reg(ctx, L, r, { name: '香港君悦酒店', nameEn: 'Grand Hyatt Hong Kong', height: 129, year: '1989', levels: '36', desc: '位于湾仔港湾道 1 号会展广场综合项目内，1989 年 11 月开业，楼高 36 层、129 米，是会展中心旁的五星级酒店，可俯瞰维多利亚港。', lines: [['地址', '湾仔港湾道 1 号']] }); }
  // 万丽海景酒店：1989 年，150 m，42 层；蓝绿玻璃幕墙 + 屋顶鳍片
  { const L = F('renaissance')[0]; const c = L && ringCenter(ringCCW(L.r[0])); const r = L && tower(L, { name: 'renaissance', height: 150, facade: { cols: 8, rows: 28, du: 2.8, dv: 3.6, glass: '#4f8ea0', mullion: '#b9c9cc', mw: 1, sh: 1, lit: 0.4, litI: 1.0, litWarm: '#ffdca8', coolRatio: 0.3, flood: '#dff0ff', floodI: 0.15, roughness: 0.2, metalness: 0.55, envMapIntensity: 1.3, seed: 58, vary: 0.04 }, fins: [{ x: c[0] - 9, z: c[1], w: 1.2, d: 20, y1: 9 }, { x: c[0] + 9, z: c[1], w: 1.2, d: 20, y1: 9 }], crown: { color: 0xeaf6ff, intensity: 1.0 } });
    n += reg(ctx, L, r, { name: '万丽海景酒店', nameEn: 'Renaissance Hong Kong Harbour View Hotel', height: 150, year: '1989', levels: '42', desc: '位于湾仔港湾道 1 号会展广场综合项目内，1989 年落成，楼高 42 层、150 米，为蓝绿色玻璃幕墙的海景酒店。', lines: [['地址', '湾仔港湾道 1 号']] }); }
  // 湾仔政府大楼：1986 年 11 月落成，137 m，30 层；下 14 层法院（混凝土开窗）/ 上 16 层办公室（玻璃幕墙）
  { const L = F('wanchaitower')[0]; const r = L && tower(L, { name: 'wanchaitower', height: 137, facade: { cols: 12, rows: 12, du: 2.6, dv: 3.6, glass: '#3d5570', mullion: '#d8d4ca', mw: 2, sh: 1, lit: 0.35, litI: 0.9, litWarm: '#ffe6c4', coolRatio: 0.5, roughness: 0.35, metalness: 0.4, seed: 59 }, split: { y: 58, facade: { cols: 10, rows: 10, du: 3.2, dv: 4.1, glass: '#33404a', mullion: '#cdc7bc', mw: 6, sh: 5, lit: 0.3, litI: 0.9, litWarm: '#ffe6c4', coolRatio: 0.4, roughness: 0.7, metalness: 0.05, seed: 60 } }, crown: { color: 0xfff0d0, intensity: 0.8 } });
    n += reg(ctx, L, r, { name: '湾仔政府大楼', nameEn: 'Wanchai Tower', height: 137, year: '1986', levels: '30', desc: '位于湾仔港湾道 12 号，1986 年 11 月落成，楼高 30 层；下部为法院（区域法院及各审裁处），上部为采用玻璃幕墙的政府办公室，与税务大楼、入境事务大楼同属港湾道政府建筑群。', lines: [['地址', '湾仔港湾道 12 号']] }); }
  // 海港中心 / 鹰君中心：1983 年双塔，146 m，35 层；深色玻璃
  const HC = { cols: 12, rows: 28, du: 2.4, dv: 3.7, glass: '#242a30', mullion: '#8a8f93', mw: 1, sh: 1, spandrel: '#3b4045', spH: 4, lit: 0.3, litI: 1.0, litWarm: '#ffe6c4', litCool: '#eaf2ff', coolRatio: 0.6, flood: '#dfe8ff', floodI: 0.1, roughness: 0.2, metalness: 0.6, envMapIntensity: 1.3, seed: 61, vary: 0.04 };
  { const L = F('harbourcentre')[0]; const r = L && tower(L, { name: 'harbourcentre', height: 146, facade: HC, crown: { color: 0xdfe8ff, intensity: 0.9 } });
    n += reg(ctx, L, r, { name: '海港中心', nameEn: 'Harbour Centre', height: 146, year: '1983', levels: '35', desc: '位于湾仔港湾道 25 号，1983 年落成，楼高 35 层、146 米，与毗邻的鹰君中心为同款双塔写字楼。', lines: [['地址', '湾仔港湾道 25 号']] }); }
  { const L = F('greateagle')[0]; const r = L && tower(L, { name: 'greateagle', height: 146, facade: { ...HC, seed: 62 }, crown: { color: 0xdfe8ff, intensity: 0.9 } });
    n += reg(ctx, L, r, { name: '鹰君中心', nameEn: 'Great Eagle Centre', height: 146, year: '1983', levels: '35', desc: '位于湾仔港湾道 23 号，1983 年落成，楼高 35 层、146 米，是鹰君集团总部，与毗邻的海港中心为同款双塔写字楼。', lines: [['地址', '湾仔港湾道 23 号']] }); }
  return n;
}

/* ------------------------------------------------------------------ 铜锣湾 */
export function causewayBay(ctx) {
  let n = 0; const F = ctx.find.bind(ctx);
  // 时代广场：10 层基座（34.5 m，弧形玻璃天顶 + 大型户外屏幕）+ 一座（194 m）+ 二座（169 m）；1994 年 4 月开幕
  const items = F('timessq'); const pod = items.find((l) => l.id === 'w26469269'); const t1 = items.find((l) => l.id === 'w199045545'); const t2 = items.find((l) => l.id === 'w199045544');
  if (pod) { try {
    const grp = new THREE.Group(); grp.name = 'timessq'; const K = new Kit(); const g = pod.g; const ring = ringCCW(pod.r[0]); const bb = ringBBox(ring);
    const pSpec = { cols: 12, rows: 10, du: 3, dv: 3.45, glass: '#5c7484', mullion: '#d9d3c5', mw: 2, sh: 2, lit: 0.7, litI: 1.2, litWarm: '#ffe2b0', litCool: '#ffffff', coolRatio: 0.5, flood: '#ffe8c8', floodI: 0.12, roughness: 0.3, metalness: 0.4, seed: 71, vary: 0.04 }; const podMat = facadeMat(pSpec); const [pu, pv] = facadeTile(pSpec);
    K.add(ringWalls(ring, pod.b, g + 34.5, { du: pu, dv: pv, v0: g }), podMat);
    K.add(ringCap([ringScale(ring, 0.93, [bb.cx, bb.cz])], g + 34.5, { up: true }), M.darkGrey);
    // 基座顶弧形玻璃天顶（中庭）
    const sw = sweepRing(ringScale(ring, 0.93, [bb.cx, bb.cz]), [0, 0], [1, 0], [0, 1], 14, 24, 0); const shell = shellFromSections(sw, (x, z, i, j, sec) => g + 34.6 + 6 * Math.sin(Math.PI * (sec.t - sw.t0) / (sw.t1 - sw.t0)), 0.3);
    K.add([shell.top, shell.bottom, shell.rim], M.clearGlass);
    // 面向勿地臣街（东南侧）的两块大型户外屏幕
    const fe = facingEdge(ring, [1, 1]); const rot = Math.atan2(-fe.dz, fe.dx);
    for (const [off, w, h, y0] of [[-16, 18, 11, 6], [8, 16, 13, 8]]) K.add(box(fe.mx + fe.dx * off + fe.nx * 0.6, fe.mz + fe.dz * off + fe.nz * 0.6, w, 0.8, g + y0, g + y0 + h, rot), std({ color: 0x0a0d12, emissive: 0x9fc4ff, emissiveIntensity: 0.9 }));
    K.finish(grp); ctx.root.add(grp); n++;
    ctx.register({ key: 'timessq', id: pod.id, name: '时代广场', nameEn: 'Times Square', height: '194（一座）· 169（二座）', year: '1994', levels: '一座 46 层 · 二座 39 层', group: grp, focus: vec(bb.cx, 100, bb.cz),
      desc: '位于铜锣湾勿地臣街 1 号，前身为铜锣湾电车厂，1994 年 4 月 13 日开幕：10 层购物中心上建两座办公大楼（一座 46 层、194 米；二座 39 层、169 米），外墙设大型户外屏幕，是铜锣湾的地标。', lines: [['发展商', '九龙仓集团'], ['地址', '铜锣湾勿地臣街 1 号']] });
  } catch (e) { console.error('timessq podium failed', e); } }
  const TOWER = { cols: 12, rows: 30, du: 2.5, dv: 3.8, glass: '#3a3f48', mullion: '#b9a98f', mw: 2, sh: 2, spandrel: '#a89880', spH: 5, lit: 0.3, litI: 1.0, litWarm: '#ffe6c4', litCool: '#eef3ff', coolRatio: 0.6, flood: '#fff0d8', floodI: 0.12, roughness: 0.45, metalness: 0.2, seed: 72, vary: 0.04 };
  { const r = t1 && tower(t1, { name: 'timessq-t1', height: 194, base: t1.g + 34.5, facade: TOWER, crown: { color: 0xfff0c8, intensity: 1.2 }, mast: 8 }); if (r) tall(r, 8); n += reg(ctx, t1, r, { name: '时代广场一座', nameEn: 'Times Square Tower One (NatWest Tower)', height: 194, year: '1994', levels: '46', desc: '时代广场第一座（又名国民西敏寺大厦），楼高 46 层、193.9 米，1994 年落成，位于 10 层购物中心基座之上。' }); }
  { const r = t2 && tower(t2, { name: 'timessq-t2', height: 169, base: t2.g + 34.5, facade: { ...TOWER, seed: 73 }, crown: { color: 0xfff0c8, intensity: 1.0 } }); n += reg(ctx, t2, r, { name: '时代广场二座', nameEn: 'Times Square Tower Two (Shell Tower)', height: 169, year: '1994', levels: '39', desc: '时代广场第二座（又名蚬壳大厦），楼高 39 层、168.8 米，1994 年落成，位于 10 层购物中心基座之上。' }); }
  // 希慎广场：2012 年，197 m，38 层；白色铝鳍 + 玻璃（KPF 设计）
  { const L = F('hysan')[0]; const r = L && tower(L, { name: 'hysan', height: 197, facade: { cols: 8, rows: 30, du: 2.6, dv: 3.9, glass: '#6f8f9e', mullion: '#f0f0ee', mw: 5, sh: 0, lit: 0.3, litI: 0.75, litWarm: '#fff0d8', litCool: '#ffffff', coolRatio: 0.7, flood: '#ffffff', floodI: 0.04, roughness: 0.3, metalness: 0.35, envMapIntensity: 1.3, seed: 74, vary: 0.03 }, crown: { color: 0xffffff, intensity: 0.8 }, mast: 6 });
    if (r) tall(r, 6); n += reg(ctx, L, r, { name: '希慎广场', nameEn: 'Hysan Place', height: 197, year: '2012', levels: '38', desc: '位于铜锣湾轩尼诗道 500 号，前身为兴利中心，2012 年 8 月 10 日开业，由 Kohn Pedersen Fox 设计，楼高 38 层、197 米，立面以白色铝鳍与玻璃构成，为铜锣湾最高建筑之一。', lines: [['发展商', '希慎兴业有限公司'], ['地址', '铜锣湾轩尼诗道 500 号']] }); }
  // 世贸中心：告士打道 280 号，1975 年建成，152 m，40 层；深色玻璃
  { const L = F('wtc')[0]; const r = L && tower(L, { name: 'wtc', height: 152, facade: { cols: 12, rows: 30, du: 2.5, dv: 3.6, glass: '#2e2622', mullion: '#6b5f55', mw: 1, sh: 1, spandrel: '#4a3f36', spH: 3, lit: 0.3, litI: 1.0, litWarm: '#ffdca8', litCool: '#f0f4ff', coolRatio: 0.4, flood: '#ffe8d0', floodI: 0.1, roughness: 0.25, metalness: 0.5, envMapIntensity: 1.3, seed: 75, vary: 0.04 }, crown: { color: 0xffe0b0, intensity: 1.0 } });
    n += reg(ctx, L, r, { name: '世贸中心', nameEn: 'World Trade Centre', height: 152, year: '1975', levels: '40', desc: '位于铜锣湾告士打道 280 号，1975 年建成，楼高 40 层、152 米，原由置地公司发展，现为新鸿基地产旗下的商场与写字楼综合建筑。', lines: [['地址', '铜锣湾告士打道 280 号']] }); }
  // 崇光百货（东角中心）：轩尼诗道 555 号，1985 年落成/开业
  { const L = F('sogo')[0]; const r = L && tower(L, { name: 'sogo', height: 68, facade: { cols: 14, rows: 20, du: 2.8, dv: 3.3, glass: '#4a4e58', mullion: '#d6cdbd', mw: 2, sh: 2, spandrel: '#c9bfae', spH: 4, lit: 0.75, litI: 1.4, litWarm: '#ffe6c0', litCool: '#ffffff', coolRatio: 0.5, flood: '#fff2dc', floodI: 0.2, roughness: 0.45, metalness: 0.2, seed: 76, vary: 0.04 } });
    if (r) { const sg = sign('崇光百貨  SOGO', { width: 30, w: 900, h: 180, size: 120, color: '#ff3a2a', emissive: '#ff6a5a', glow: 1.6 }); const bb = ringBBox(ringCCW(L.r[0])); sg.position.set(bb.cx, r.top - 6, bb.maxz + 0.5); r.grp.add(sg); }
    n += reg(ctx, L, r, { name: '崇光百货（东角中心）', nameEn: 'SOGO (East Point Centre)', year: '1985', levels: '约 22 层', desc: '位于铜锣湾轩尼诗道 555 号的东角中心，1985 年落成，崇光百货铜锣湾店于 1985 年 5 月 31 日开业，1993 年扩建为 Jumbo SOGO，现为全港最大百货店之一。', lines: [['地址', '铜锣湾轩尼诗道 555 号']] }); }
  return n;
}
export function towerAviLights(ctx) { if (!AVI.length) return; const p = aviLights(AVI); p.name = 'wc-avi'; ctx.root.add(p); }
