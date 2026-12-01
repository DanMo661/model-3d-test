// 尖沙咀区内楼群：星光行、朗廷酒店、新港中心、中港城、重庆大厦、名铸、iSQUARE、The ONE。全部按 OSM 轮廓 + 真实高度/层数生成。
import * as THREE from 'three';
import { Parts, vc, walls, cap, lit, facMat, getSet, towerBlock, offsetRing, cylinder, V, ringBBox, ringCentroid, scaleRing } from './lib.js';
import { sign, std } from '../../core/mats.js';
import { sharedSet } from './harbourcity.js';

const S = {
  bandWhite: () => sharedSet('bandWhite'),
  glassLight: () => sharedSet('glassLight'),
  stoneBrown: () => getSet('stoneBrown', 'stone', { seed: 101, cols: 8, rows: 8, bay: 2.8, floor: 3.3, wall: 205, winW: 0.5, winH: 0.6, winTop: 0.2, frameC: 196, lit: 0.6, coolRatio: 0.15, joints: 1 }),
  glassGrey: () => getSet('glassGrey', 'glass', { seed: 102, cols: 8, rows: 8, bay: 2.2, floor: 4.08, mullionW: 0.07, mullionC: [204, 206, 210], lit: 0.38, skyTop: [124, 132, 142], skyBot: [42, 46, 54] }),
  gold: () => getSet('gold', 'gold', { seed: 103, cols: 8, rows: 8, bay: 2.4, floor: 3.3, mullionW: 0.07, mullionC: [92, 74, 40], lit: 0.45, coolRatio: 0.25 }),
  bandCream: () => getSet('bandCreamWide', 'band', { seed: 104, cols: 10, rows: 6, bay: 3, floor: 4.1, band: 0.45, bandC: 230, mullionC: [170, 165, 155], lit: 0.55, coolRatio: 0.1 }),
};

export function buildTowers(ctx, list) {
  let n = 0; const g = list[0].g;
  const roofM = vc(0xa9a7a0, { roughness: 0.85 }); const trimM = vc(0xe8e6e0, { roughness: 0.7, flood: 0xffffff, floodI: 0.25 }); const darkM = vc(0x3a3a3c, { roughness: 0.5, metalness: 0.4 });
  const crownM = std({ color: 0xffffff, roughness: 0.5, emissive: 0xf2f6ff, emissiveIntensity: 2.0 });
  const all = () => ctx.data.landmarks;
  const one = (P, L, info) => { const grp = P.mesh(L.key); ctx.root.add(grp); ctx.register({ key: L.key, id: L.id, group: grp, ...info }); return grp; };
  const get = (key) => all().filter((l) => l.key === key);
  // ---- 星光行 Star House（1962 动工，1967 落成，1968 年改现名；约 19 层）
  { const L = get('starhouse')[0]; if (L) { const P = new Parts(); const set = S.bandWhite(); const H = L.h; // 55
    const r = L.r[0]; walls(P.g(facMat(set, { winI: 1.2, flood: 0xffffff, floodI: 0.25 })), r, g, g + H - 9, { tileW: set.tileW, tileH: set.tileH, bay: set.bay, yBase: g });
    const top = offsetRing(r, 1.6); // 顶部两层悬挑
    walls(P.g(facMat(set, { winI: 1.2, flood: 0xffffff, floodI: 0.25 })), top, g + H - 9, g + H, { tileW: set.tileW, tileH: set.tileH, bay: set.bay, yBase: g }); cap(P.g(roofM), [top], g + H, { uvScale: 0.1 }); cap(P.g(trimM), [top], g + H - 9, { want: [0, -1, 0] }); walls(P.g(trimM), offsetRing(r, 1.6), g + H - 0.8, g + H, {});
    const bb = ringBBox(r); const cx = bb.x0 + bb.w * 0.5, cz = bb.z0 + bb.d * 0.45; const mech = [[cx - 10, cz - 6], [cx + 10, cz - 6], [cx + 10, cz + 6], [cx - 10, cz + 6]]; walls(P.g(trimM), mech, g + H, g + H + 3.5, {}); cap(P.g(roofM), [mech], g + H + 3.5, {});
    const grp = one(P, L, { name: '星光行', nameEn: 'Star House', height: 55, year: '1967', levels: '18', desc: '位于梳士巴利道与广东道交界、面向维港的商业大厦，1962 年动工、1967 年落成，原名九龙商业大厦，1968 年改名星光行；曾于 1975–1983 年用作香港博物馆临时馆址。', lines: [['前身', '九龙商业大厦'], ['发展商', '霍英东等四方财团']] });
    const sg = sign('星光行  STAR HOUSE', { width: 26, color: '#ffffff', emissive: '#ffffff', glow: 1.8, w: 2048, h: 200 }); sg.position.set(520, g + 48.5, -494.2); sg.rotation.y = -2.914; grp.add(sg); n++; } }
  // ---- 香港朗廷酒店（1989 年开业，17 层，55 m）：棕红色花岗岩外墙
  { const L = get('langham')[0]; if (L) { const P = new Parts(); const set = S.stoneBrown();
    towerBlock(P, L.r[0], { g, h: L.h, set, mat: { winI: 1.4, flood: 0xffe0c0, floodI: 0.5, color: 0xc09484 }, capMat: roofM, plainMat: vc(0xa87c6c, { flood: 0xffe0c0, floodI: 0.5 }), minBay: 5, roofBox: [596, -720, 22, 16, 4] });
    one(P, L, { name: '香港朗廷酒店', nameEn: 'The Langham Hong Kong', height: 55, year: '1989', levels: '17', desc: '位于北京道 8 号的五星级酒店，1989 年开业（原名 Forum Hotel），以棕红色花岗岩外墙与欧式大堂著称，楼高 17 层。', lines: [['地址', '北京道 8 号']] }); n++; } }
  // ---- 新港中心 Silvercord（两座塔楼 + 基座，1983 年）
  { const Ls = get('silvercord'); if (Ls.length) { const P = new Parts(); const pod = Ls.find((l) => l.id === 'w184760716'); const tw = Ls.filter((l) => l !== pod); const gl = S.glassLight();
    if (pod) towerBlock(P, pod.r[0], { g, h: pod.h, set: S.bandWhite(), mat: { winI: 1.2, flood: 0xffffff, floodI: 0.25 }, capMat: roofM, plainMat: trimM, minBay: 3 });
    for (const L of tw) towerBlock(P, L.r[0], { g, y0: pod ? pod.h : 13, h: L.h - (pod ? pod.h : 13), set: gl, mat: { winI: 1.2, flood: 0xe8f0ff, floodI: 0.25, color: 0xe4f0ea }, capMat: roofM, plainMat: trimM, minBay: 4, roofBox: [ringCentroid(L.r[0])[0], ringCentroid(L.r[0])[1], 16, 14, 4] });
    const grp = one(P, tw[0] || pod, { name: '新港中心', nameEn: 'Silvercord', height: 55, year: '1983', levels: '13', desc: '广东道 30 号的商住项目（1983 年落成），由两座约 55 m 高的塔楼及新港中心商场基座组成，位于中港城与海港城之间。', lines: [['地址', '广东道 30 号']] }); n++; } }
  // ---- 中港城 China Hong Kong City（1988 年；金色玻璃幕墙：5 座写字楼 + 商场 + 皇家太平洋酒店 + 中国客运码头）
  { const Ls = get('chinatk'); if (Ls.length) { const P = new Parts(); const pod = Ls.find((l) => l.id === 'w232889713'); const tw = Ls.filter((l) => l !== pod); const gold = S.gold();
    if (pod) { walls(P.g(facMat(gold, { winI: 1.2, flood: 0xffe2a0, floodI: 0.25 })), pod.r[0], g, g + pod.h, { tileW: gold.tileW, tileH: gold.tileH, bay: gold.bay, yBase: g, minBay: 3 }); cap(P.g(roofM), [pod.r[0]], g + pod.h, { uvScale: 0.1 }); }
    for (const L of tw) towerBlock(P, L.r[0], { g, y0: 15, h: L.h - 15, set: gold, mat: { winI: 1.3, flood: 0xffe2a0, floodI: 0.5 }, capMat: roofM, plainM: undefined, plainMat: vc(0xc9a24a, { flood: 0xffe2a0, floodI: 0.5 }), minBay: 3, roofBox: [ringCentroid(L.r[0])[0], ringCentroid(L.r[0])[1], 18, 12, 3] });
    one(P, pod || tw[0], { name: '中港城', nameEn: 'China Hong Kong City', height: 55, year: '1988', levels: '17–20', desc: '广东道 33 号的综合建筑群（1988 年落成，新世界发展/信和集团管理），包括五座写字楼、商场、皇家太平洋酒店与中国客运码头，以金色玻璃幕墙著称。', lines: [['组成', '5 座写字楼 · 商场 · 皇家太平洋酒店 · 中国客运码头']] }); n++; } }
  // ---- 重庆大厦（1961 年，17 层，约 55 m）
  { const L = get('chungking')[0]; if (L) { const P = new Parts(); const set = S.bandWhite();
    towerBlock(P, L.r[0], { g, h: 55, set, mat: { winI: 1.2, flood: 0xfff0e0, floodI: 0.25, color: 0xf4efe4 }, capMat: roofM, plainMat: trimM, minBay: 4, roofBox: [912, -708, 30, 22, 4] });
    one(P, L, { name: '重庆大厦', nameEn: 'Chungking Mansions', height: 55, year: '1961', levels: '17', desc: '弥敦道 36–44 号的 17 层商住大厦，1961 年 11 月 11 日落成，高约 55 m；内有过百旅馆、兑换店与南亚裔商铺，被称为"全球化"的缩影。', lines: [['地址', '弥敦道 36–44 号']] }); n++; } }
  // ---- 名铸 The Masterpiece（2007 年建成，64 层，261 m）：深灰玻璃弧形塔楼，底部为 K11 商场及凯悦酒店
  { const L = get('masterpiece')[0]; if (L) { const P = new Parts(); const set = S.glassGrey(); const roofH = 241.7;
    towerBlock(P, L.r[0], { g, y0: 0, h: roofH, set, mat: { winI: 1.2, flood: 0xe0e8ff, floodI: 0.25 }, capMat: roofM, plainM: undefined, plainMat: trimM, minBay: 3, crown: { y0: -3, y1: -0.5, mat: crownM } });
    const [cx, cz] = ringCentroid(L.r[0]); P.add(darkM, new THREE.CylinderGeometry(0.6, 1.2, L.h - roofH, 8).translate(cx, g + roofH + (L.h - roofH) / 2, cz));
    one(P, L, { name: '名铸', nameEn: 'The Masterpiece', height: 261, year: '2007', levels: '64', desc: '楼高 64 层、261 m 的综合大楼（2007 年建成），下部为六层 K11 商场及凯悦酒店（2009 年开业），27 楼以上为住宅。', lines: [['塔尖高度', '261 m（屋顶 241.7 m）']] }); n++; } }
  // ---- iSQUARE 国际广场（2009 年 12 月 17 日启用，约 30 层，130 m）：严迅奇"迭起盒子"
  { const L = get('isquare')[0]; if (L) { const P = new Parts(); const set = S.glassLight(); const r = L.r[0]; const c = ringCentroid(r); const H = L.h; // 130
    const box = (ring2, y0, y1, m) => walls(P.g(m), ring2, g + y0, g + y1, { tileW: set.tileW, tileH: set.tileH, bay: set.bay, yBase: g + y0, minBay: 4 });
    const m1 = facMat(set, { winI: 1.5, flood: 0xe8f0ff, floodI: 0.25 }), m2 = facMat(set, { winI: 1.5, flood: 0xe8f0ff, floodI: 0.25, color: 0xdce8f4 }), m3 = facMat(set, { winI: 1.5, flood: 0xe8f0ff, floodI: 0.25, color: 0xffffff });
    box(r, 0, H * 0.36, m1); cap(P.g(roofM), [r], g + H * 0.36, { uvScale: 0.1 });
    const r2 = scaleRing(r, 0.86, c).map(([x, z]) => [x + 2.5, z - 2]); box(r2, H * 0.36, H * 0.74, m2); cap(P.g(roofM), [r2], g + H * 0.74, { uvScale: 0.1 });
    const r3 = scaleRing(r, 0.6, c).map(([x, z]) => [x - 2, z + 3]); box(r3, H * 0.74, H, m3); cap(P.g(roofM), [r3], g + H, { uvScale: 0.1 }); walls(P.g(crownM), offsetRing(r3, 0.15), g + H - 1.6, g + H - 0.4, {});
    const grp = one(P, L, { name: 'iSQUARE 国际广场', nameEn: 'iSQUARE', height: 130, year: '2009', levels: '30', desc: '弥敦道 63 号的综合商场（2009 年 12 月 17 日启用），前身为香港凯悦酒店，由严迅奇设计，以"迭起盒子"概念分为基座商场、戏院大楼与高座。', lines: [['前身', '香港凯悦酒店（1969–2006）'], ['设计', '严迅奇（Rocco Design）']] });
    const sg = sign('iSQUARE', { width: 14, color: '#ffffff', emissive: '#ffffff', glow: 2.4, w: 1024, h: 256, weight: '600' }); sg.position.set(812, g + H - 7, -730.5); grp.add(sg); n++; } }
  // ---- The ONE（2010 年开业，29 层）
  { const L = get('theone')[0]; if (L) { const P = new Parts(); const set = S.bandCream();
    towerBlock(P, L.r[0], { g, h: L.h, set, mat: { winI: 1.4, flood: 0xfff0e0, floodI: 0.25 }, capMat: roofM, plainMat: trimM, minBay: 4, roofBox: [896, -1092, 30, 14, 3] });
    const grp = one(P, L, { name: 'The ONE', nameEn: 'The ONE', height: 101.5, year: '2010', levels: '29', desc: '弥敦道 100 号的纯商场高楼（2010 年开业，华人置业发展），楼高 29 层，前身为同庆商业中心。', lines: [] });
    const sg = sign('The ONE', { width: 20, color: '#ffffff', emissive: '#ffffff', glow: 2.4, w: 1024, h: 256, weight: '600' }); sg.position.set(900, g + L.h - 6, -1064.6); grp.add(sg); n++; } }
  return n;
}
