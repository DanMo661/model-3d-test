// 半岛酒店：1928 年落成的 7 层殖民地古典风格主楼（H 形平面、米白外墙、北面柱廊车道）+ 1994 年加建的新翼塔楼（严迅奇设计，约 30 层，屋顶设直升机坪）。
import * as THREE from 'three';
import { Parts, vc, walls, cap, lit, facMat, getSet, towerBlock, offsetRing, cylinder, V, ringBBox, ringCentroid } from './lib.js';
import { sign } from '../../core/mats.js';

export function buildPeninsula(ctx, list) {
  const main = list.find((l) => l.id === 'w120833435') || list[0]; const tower = list.find((l) => l.id === 'w152073879');
  const g = main.g; const P = new Parts();
  const stone = getSet('stoneCream', 'stone', { seed: 81, cols: 8, rows: 6, bay: 3.2, floor: 4.3, wall: 238, winW: 0.42, winH: 0.6, winTop: 0.2, frameC: 248, lit: 0.55, coolRatio: 0.12, joints: 1 });
  const bandT = getSet('bandCream', 'band', { seed: 82, cols: 10, rows: 6, bay: 3, floor: 4.1, band: 0.45, bandC: 230, mullionC: [170, 165, 155], lit: 0.55, coolRatio: 0.1 });
  const creamM = vc(0xe9e2d2, { flood: 0xfff0d8, floodI: 0.5, roughness: 0.8 });
  const roofM = vc(0xb9b2a4, { roughness: 0.8 });
  const greenM = vc(0x1f4d33, { roughness: 0.8 });
  const darkM = vc(0x2d2d2d, { roughness: 0.8 }); const whiteM = vc(0xf4f4f0, { roughness: 0.8 });
  const stoneM = facMat(stone, { winI: 1.5, flood: 0xffe8c8, floodI: 0.5 });
  // ---- 主楼：7 层（约 30 m）+ 檐口线脚与退台顶层到约 36 m
  const ring = main.r[0]; const H1 = 30, H2 = 36;
  walls(P.g(stoneM), ring, g, g + H1, { tileW: stone.tileW, tileH: stone.tileH, bay: stone.bay, yBase: g });
  const gC = P.g(creamM); const ring1 = offsetRing(ring, 0.6); walls(gC, ring, g + H1 - 0.8, g + H1, {}); walls(gC, ring1, g + H1 - 1.6, g + H1 - 0.8, {}); cap(gC, [ring1], g + H1, {});
  const ring2 = offsetRing(ring, -1.8); walls(P.g(stoneM), ring2, g + H1, g + H2 - 0.6, { tileW: stone.tileW, tileH: stone.tileH, bay: stone.bay, yBase: g }); walls(gC, offsetRing(ring2, 0.4), g + H2 - 0.6, g + H2, {}); cap(P.g(roofM), [offsetRing(ring2, 0.4)], g + H2, { uvScale: 0.1 });
  for (const [cx, cz, w, d, h] of [[788, -590, 14, 10, 3], [826, -596, 10, 8, 2.5]]) { const r = [[cx - w / 2, cz - d / 2], [cx + w / 2, cz - d / 2], [cx + w / 2, cz + d / 2], [cx - w / 2, cz + d / 2]]; walls(gC, r, g + H2, g + H2 + h, {}); cap(P.g(roofM), [r], g + H2 + h, {}); }
  // 北面（梳士巴利道）两层高柱廊车道门廊；中央凹入处为入口雨篷
  for (const x of [766, 774.5, 831.5, 840, 845]) P.add(creamM, cylinder(0.55, 0.5, 9.0, x, g, -535.5, 12)); for (const x of [784, 794.5, 805, 815.5, 826]) P.add(creamM, cylinder(0.55, 0.5, 7.2, x, g, -563.5, 12));
  const canopy = [[762.5, -541], [846, -541], [846, -534], [762.5, -534]]; cap(gC, [canopy], g + 9.6, {}); walls(gC, canopy, g + 9.0, g + 9.6, {}); cap(gC, [canopy], g + 9.0, { want: [0, -1, 0] });
  const porch = [[780, -568.5], [828, -570], [828, -562.5], [780, -561]]; cap(gC, [porch], g + 7.8, {}); walls(gC, porch, g + 7.2, g + 7.8, {}); cap(gC, [porch], g + 7.2, { want: [0, -1, 0] });
  // 二层绿色遮阳篷（北立面）
  const gG = P.g(greenM); for (let x = 767; x < 843; x += 3.2) { if (x > 778 && x < 830) continue; const r = [[x - 1.2, -539.6], [x + 1.2, -539.6], [x + 1.2, -537.2], [x - 1.2, -537.2]]; walls(gG, r, g + 9.3, g + 10.6, {}); cap(gG, [r], g + 10.6, {}); }
  // ---- 新翼塔楼（1994）：约 28–30 层，水平线条，屋顶直升机坪
  if (tower) {
    const tr = tower.r[0]; const th = tower.h; // 115
    towerBlock(P, tr, { g, y0: 0, h: th, set: bandT, mat: { winI: 1.4, flood: 0xffeccc, floodI: 0.5 }, capMat: roofM, plainMat: creamM, minBay: 2.5 });
    const [cx, cz] = ringCentroid(tr); const padR = 9, yT = g + th; P.add(darkM, new THREE.CylinderGeometry(padR, padR, 0.5, 32).translate(cx, yT + 0.25, cz));
    P.add(whiteM, new THREE.TorusGeometry(padR - 1.2, 0.25, 6, 40).rotateX(Math.PI / 2).translate(cx, yT + 0.55, cz));
    const gH = P.g(whiteM); const yH = yT + 0.56; const q = (x0, z0, x1, z1) => gH.quad([x0, yH, z0], [x1, yH, z0], [x1, yH, z1], [x0, yH, z1], null, [0, 1, 0]);
    const w = 0.9, hx0 = cx - 2.4, hx1 = cx + 2.4, hz0 = cz - 3.4, hz1 = cz + 3.4; q(hx0, hz0, hx0 + w, hz1); q(hx1 - w, hz0, hx1, hz1); q(hx0, cz - w / 2, hx1, cz + w / 2);
  }
  const grp = P.mesh('peninsula'); ctx.root.add(grp);
  const sg = sign('THE PENINSULA', { width: 18, color: '#ffffff', emissive: '#ffffff', glow: 1.8, w: 1024, h: 128, serif: true }); sg.position.set(804, g + 7.5, -561.9); grp.add(sg);
  ctx.register({ key: 'peninsula', id: main.id, name: '半岛酒店', nameEn: 'The Peninsula Hong Kong', height: 115, year: '1928（新翼 1994）', levels: '主楼 7 层 · 新翼约 30 层', desc: '1928 年 12 月 11 日开业的"远东贵妇"，殖民地古典风格，主楼高 7 层，为一级历史建筑；1994 年在后方加建约 30 层新翼（严迅奇设计），屋顶设直升机坪。', group: grp, lines: [['开业', '1928 年 12 月 11 日'], ['新翼', '1994 年，严迅奇（Rocco Yim）设计'], ['评级', '一级历史建筑']], focus: V(800, g + 30, -575) });
  return 1;
}
