// 尖沙咀天星码头（1957 年，维多利亚式白墙绿饰边、屋顶小钟楼）与九龙公众码头（带顶棚的海滨码头）。
import * as THREE from 'three';
import { Parts, vc, walls, cap, lit, facMat, tileSet, cylinder, V, offsetRing, rotRect, resample, disc } from './lib.js';
import { sign } from '../../core/mats.js';

function pierMats() {
  return {
    white: vc(0xf3f1ea, { flood: 0xfff0d8, floodI: 0.5, roughness: 0.85 }),
    green: vc(0x1d5b3c, { flood: 0xfff0d8, floodI: 0.5, roughness: 0.85 }),
    win: facMat(tileSet('stone', { seed: 21, cols: 8, rows: 2, bay: 2.4, floor: 4.0, wall: 236, winW: 0.56, winH: 0.62, winTop: 0.2, frameC: 250, lit: 0.6, coolRatio: 0.1 }), { winI: 1.4 }),
    rail: vc(0xe8e6e0, { roughness: 0.5, metalness: 0.2 }),
    concrete: vc(0x8d8a82, { flood: 0xfff0d8, floodI: 0.5, roughness: 0.85 }),
    pile: vc(0x4b3b2c, { flood: 0xfff0d8, floodI: 0.5, roughness: 0.85 }),
    dark: vc(0x1b1b1b, { flood: 0xfff0d8, floodI: 0.5, roughness: 0.85 }),
  };
}
// 码头候船室：下部绿色墙裙 + 白墙，上层带窗，屋顶女儿墙
function pierHouse(P, M, ring, y0) {
  const gGreen = P.g(M.green), gWhite = P.g(M.white), gWin = P.g(M.win);
  walls(gGreen, ring, y0, y0 + 1.1, {}); cap(gGreen, [ring], y0 + 1.1, {});
  walls(gWhite, ring, y0 + 1.1, y0 + 4.0, {}); cap(gWhite, [ring], y0 + 4.0, {});
  walls(gWin, ring, y0 + 4.0, y0 + 7.9, { tileW: 19.2, tileH: 8, bay: 2.4, yBase: y0 + 4 });
  walls(gWhite, offsetRing(ring, 0.1), y0 + 7.9, y0 + 9.1, {}); cap(gWhite, [offsetRing(ring, 0.1)], y0 + 9.1, {}); cap(gWhite, [offsetRing(ring, 0.1)], y0 + 7.9, { want: [0, -1, 0] });
}

export function buildPiers(ctx, list) {
  let n = 0;
  for (const L of list) {
    const g = L.g; const ring = L.r[0]; const P = new Parts(); const M = pierMats();
    if (L.id === 'r14941145') {
      // ---- 天星码头：三臂码头（西臂、北臂、东臂）+ 根部小钟楼
      const gC = P.g(M.concrete);
      cap(gC, [ring], g, { uvScale: 0.1 }); walls(gC, ring, g - 1.4, g, {}); cap(gC, [ring], g - 1.4, { want: [0, -1, 0] });
      for (const [x, z] of resample(ring, 3.6, 1.0)) P.add(M.pile, cylinder(0.32, 0.3, 8.4, x, -6, z, 6, true));
      for (const [x, z] of resample(ring, 11, 6.5)) P.add(M.pile, cylinder(0.32, 0.3, 8.4, x, -6, z, 6, true));
      // 三座候船室（东臂 / 北臂 / 西臂），位置按 OSM 轮廓的臂中线
      const houses = [rotRect(482.2, -415.3, 24, 8, -0.853), rotRect(472, -348.6, 28, 11, 0.908), rotRect(431.3, -421, 22, 12, 0.92)];
      for (const r of houses) pierHouse(P, M, r, g);
      // 根部钟楼：白色方塔 + 钟面 + 八角小穹顶尖顶
      const tx = 456, tz = -446; const gW = P.g(M.white); const base = [[tx - 2.6, tz - 2.6], [tx + 2.6, tz - 2.6], [tx + 2.6, tz + 2.6], [tx - 2.6, tz + 2.6]];
      walls(gW, base, g, g + 10.5, {}); cap(gW, [base], g + 10.5, {}); walls(gW, offsetRing(base, 0.35), g + 10.5, g + 11.2, {}); cap(gW, [offsetRing(base, 0.35)], g + 11.2, {});
      P.add(M.white, new THREE.CylinderGeometry(2.2, 2.2, 2.4, 8).translate(tx, g + 12.4, tz)); P.add(M.white, new THREE.ConeGeometry(2.3, 3.2, 8).translate(tx, g + 15.2, tz)); P.add(M.rail, cylinder(0.08, 0.05, 2.6, tx, g + 16.6, tz, 6));
      const gF = P.g(M.dark); for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; disc(gF, tx + Math.sin(a) * 2.62, g + 8.6, tz + Math.cos(a) * 2.62, Math.sin(a), Math.cos(a), 1.3); }
      const grp = P.mesh('tstpier'); ctx.root.add(grp);
      const sg = sign('天星碼頭  STAR FERRY PIER', { width: 12, color: '#ffffff', emissive: '#ffffff', glow: 1.5, w: 2048, h: 160 }); sg.position.set(485.4, g + 6.3, -418.1); sg.rotation.y = 2.289; grp.add(sg);
      ctx.register({ key: 'tstpier', id: L.id, name: '尖沙咀天星码头', nameEn: 'Tsim Sha Tsui Star Ferry Pier', height: 9, year: '1957', levels: '2', desc: '天星小轮来往中环与湾仔的九龙端码头，1957 年落成的双码头式候船大楼，白墙绿饰边，屋顶设有小钟楼，被古物咨询办事处评为二级历史建筑。', group: grp, lines: [['航线', '中环 · 湾仔'], ['建筑', '白墙 + 绿色饰边，屋顶小钟楼']], focus: V(470, g + 6, -400) });
    } else {
      // ---- 九龙公众码头：沿岸带顶棚的码头（立柱 + 平顶 + 木桩）
      const gC = P.g(M.concrete), gW = P.g(M.white);
      cap(gC, [ring], g + 0.15, { uvScale: 0.1 }); walls(gC, ring, g - 2.5, g + 0.15, {}); cap(gC, [ring], g - 2.5, { want: [0, -1, 0] });
      const roofY = g + L.h; const inner = offsetRing(ring, -1.2); walls(gW, inner, roofY - 0.9, roofY, {}); cap(gW, [inner], roofY, {}); cap(gW, [inner], roofY - 0.9, { want: [0, -1, 0] });
      for (const [x, z] of resample(ring, 6.5, 2.2)) P.add(M.white, new THREE.BoxGeometry(0.7, L.h - 0.9, 0.7).translate(x, g + (L.h - 0.9) / 2, z));
      for (const [x, z] of resample(ring, 5, 1.2)) P.add(M.pile, cylinder(0.3, 0.28, 7, x, -6, z, 6, true));
      const grp = P.mesh('klnpier'); ctx.root.add(grp);
      ctx.register({ key: 'klnpier', id: L.id, name: '九龙公众码头', nameEn: 'Kowloon Public Pier', height: 4, year: '', levels: '1', desc: '尖沙咀天星码头东侧、香港文化中心前的公众码头，带平顶棚的开敞式码头，供观光渡轮及游艇停靠。', group: grp, lines: [], focus: V(627, g + 4, -345) });
    }
    n++;
  }
  return n;
}
