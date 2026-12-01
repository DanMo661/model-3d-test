// 海运大厦（1966 年，海港城邮轮码头）：面向维港的长条形横向线条立面、圆弧形东端、屋顶 2017 年 Foster + Partners 阶梯式加建。
import * as THREE from 'three';
import { Parts, vc, walls, cap, lit, facMat, tileSet, cylinder, strut, V, offsetRing, ringBBox, resample } from './lib.js';
import { sign, glass } from '../../core/mats.js';

export function buildOceanTerminal(ctx, list) {
  const L = list[0]; const g = L.g; const ring = L.r[0]; const H = L.h; // 24 m
  const P = new Parts();
  const fac = facMat(tileSet('band', { seed: 31, cols: 16, rows: 4, bay: 3, floor: 6, band: 0.64, bandC: 238, mullionC: [150, 152, 154], lit: 0.45 }), { winI: 1.0, flood: 0xe8f0ff, floodI: 0.25 });
  const slabM = vc(0xf0eee8, { flood: 0xf4f6ff, floodI: 0.25, roughness: 0.85 });
  const concM = vc(0x8a8780, { flood: 0xf4f6ff, floodI: 0.25, roughness: 0.85 });
  const pileM = vc(0x3e3228, { flood: 0xf4f6ff, floodI: 0.25, roughness: 0.85 });
  const steelM = vc(0xe9e9e6, { roughness: 0.4, metalness: 0.5, flood: 0xffffff, floodI: 0.35 });
  const extGlass = facMat(tileSet('glass', { seed: 41, cols: 6, rows: 1, bay: 3, floor: 4.5, mullionC: [120, 124, 128], lit: 0.6, skyTop: [150, 165, 180], skyBot: [50, 62, 76] }), { winI: 1.4 });
  const roofM = vc(0xb9b6ae, { flood: 0xf4f6ff, floodI: 0.25, roughness: 0.85 });
  const bb = ringBBox(ring);
  // 基座（码头结构，从海床到地面）与木桩
  const gC = P.g(concM); walls(gC, ring, -5, g, {}); cap(gC, [ring], g, { want: [0, -1, 0] });
  for (const [x, z] of resample(ring, 7, 1.5)) P.add(pileM, cylinder(0.4, 0.38, 9, x, -6, z, 6, true));
  // 主体：横向线条立面
  const gF = P.g(fac); walls(gF, ring, g, g + H, { tileW: 48, tileH: 24, bay: 3, yBase: g }); cap(P.g(roofM), [ring], g + H, { uvScale: 0.05 });
  // 屋顶设备
  const gS = P.g(slabM);
  for (const [x, z, w, d, h] of [[200, -575, 30, 18, 4], [260, -585, 24, 16, 3.5], [330, -572, 28, 20, 4.5], [170, -598, 18, 12, 3]]) { const r = [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]]; walls(gS, r, g + H, g + H + h, {}); cap(gS, [r], g + H + h, {}); }
  // 屋顶旧有钢网架雨棚（白色空间桁架，覆盖西侧卸货区）
  const gSt = P.g(steelM); const cx0 = 150, cx1 = 392, cz0 = -600, cz1 = -548, yb = g + H + 1.2, yt = g + H + 5.2;
  for (let x = cx0; x <= cx1 + 0.1; x += 12) { strut(gSt, [x, yt, cz0], [x, yt, cz1], 0.28); strut(gSt, [x, yb, cz0 + 6], [x, yb, cz1 - 6], 0.22); }
  for (let z = cz0; z <= cz1 + 0.1; z += 13) { strut(gSt, [cx0, yt, z], [cx1, yt, z], 0.28); }
  for (let x = cx0; x <= cx1 + 0.1; x += 12) for (let z = cz0 + 6; z <= cz1 - 5; z += 13) { strut(gSt, [x, yb, z], [x, yt, z], 0.2); strut(gSt, [x, yb, z], [x + 12, yt, z], 0.16); strut(gSt, [x, yb, z], [x, yt, z + 13], 0.16); }
  // 东端圆弧处的 2017 年加建：三级阶梯式露台（白色出挑楼板 + 玻璃）
  const ex = 432, ez = -572; // 东端圆弧圆心附近
  const terr = [[46, 22, 0], [38, 20, 4.6], [28, 18, 9.2]];
  for (const [w, d, dy] of terr) { const r = [[ex - w / 2, ez - d / 2], [ex + w / 2 - 6, ez - d / 2], [ex + w / 2, ez - d / 2 + 6], [ex + w / 2, ez + d / 2 - 6], [ex + w / 2 - 6, ez + d / 2], [ex - w / 2, ez + d / 2]];
    walls(P.g(extGlass), offsetRing(r, -0.6), g + H + dy, g + H + dy + 4.0, { tileW: 18, tileH: 4.5, bay: 3, yBase: g + H }); cap(gS, [r], g + H + dy + 4.0, {}); cap(gS, [r], g + H + dy + 0.9, { want: [0, -1, 0] }); walls(gS, r, g + H + dy + 0.9, g + H + dy + 1.3, {}); }
  const grp = P.mesh('oceterm'); ctx.root.add(grp);
  const sg = sign('海運大廈  OCEAN TERMINAL', { width: 34, color: '#ffffff', emissive: '#ffffff', glow: 1.8, w: 2048, h: 160 }); sg.position.set(300, g + H + 7.5, -500.5); grp.add(sg);
  ctx.register({ key: 'oceterm', id: L.id, name: '海运大厦', nameEn: 'Ocean Terminal', height: 24, year: '1966', levels: '4', desc: '海港城最早落成的一部分（1966 年），长条形的邮轮码头与商场，面向维港的立面以横向线条为主；2017 年由 Foster + Partners 在东端加建阶梯式露台。', group: grp, lines: [['所属', '海港城 Harbour City'], ['加建', '2017 年 Ocean Terminal Extension（Foster + Partners）']], focus: V(270, g + 14, -566) });
  return 1;
}
