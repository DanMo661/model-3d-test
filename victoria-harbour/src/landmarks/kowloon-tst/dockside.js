// 维港文化汇 Victoria Dockside：K11 MUSEA（2019，弧形玻璃幕墙 + 白色横向飘板 + 退台绿化屋顶）、K11 ARTUS 寓馆（基座 37 m 之上 14 层）、K11 ATELIER 塔楼（274 m，66 层，内含瑰丽酒店）。
import * as THREE from 'three';
import { Parts, walls, cap, lit, facMat, tileSet, loftX, V, offsetRing, ringBBox, ringCentroid, clipX } from './lib.js';
import { sign, glass, std } from '../../core/mats.js';

export function buildDockside(ctx, list) {
  let n = 0; const g = list[0].g;
  const musea = list.find((l) => l.key === 'k11musea'), artus = list.find((l) => l.key === 'artus'), atelier = list.find((l) => l.key === 'k11atelier');
  // ---------------- K11 MUSEA
  if (musea) {
    const P = new Parts(); const ring = musea.r[0]; const H = musea.h; // 37
    const band = facMat(tileSet('band', { seed: 51, cols: 12, rows: 2, bay: 3, floor: 5.3, band: 0.52, bandC: 236, mullionC: [140, 144, 148], lit: 0.62, coolRatio: 0.25 }), { winI: 1.3, flood: 0xffffff, floodI: 0.28 });
    const gold = facMat(tileSet('glass', { seed: 52, cols: 8, rows: 1, bay: 4, floor: 9, panes: 4, mullionC: [196, 158, 92], lit: 0.9, skyTop: [120, 110, 90], skyBot: [70, 60, 48] }), { winI: 1.8, coolRatio: 0 });
    const slabM = lit(0xf1efe8, { flood: 0xffffff, floodI: 0.35, roughness: 0.6 });
    const greenM = lit(0x5d7a3c, { roughness: 1 });
    // 基座两层（金色格网高层店面）+ 上部逐层退台（向海一侧形成露台）
    const gGold = P.g(gold), gBand = P.g(band), gSlab = P.g(slabM), gGreen = P.g(greenM);
    walls(gGold, ring, g, g + 9, { tileW: 32, tileH: 9, bay: 4, yBase: g }); cap(gSlab, [ring], g + 9, { uvScale: 0.1 });
    const steps = [[0, 9, 19.6], [1.6, 19.6, 30.2], [3.2, 30.2, 35.6], [4.8, 35.6, H]];
    for (const [inset, y0, y1] of steps) { const r = offsetRing(ring, -inset); walls(gBand, r, g + y0, g + y1, { tileW: 36, tileH: 10.6, bay: 3, yBase: g + 9 }); const rc = offsetRing(ring, -inset + 0.9); cap(gSlab, [rc], g + y1, { uvScale: 0.1 }); walls(gSlab, rc, g + y1 - 1.0, g + y1, {}); cap(gSlab, [rc], g + y1 - 1.0, { want: [0, -1, 0] }); cap(gGreen, [offsetRing(ring, -inset - 2.5)], g + y1 + 0.08, { uvScale: 0.05 }); }
    // 向海（南）一侧逐层出挑的白色飘板
    const bb = ringBBox(ring); const nr = ring.length; const posA = ringArea2(ring) > 0;
    for (let k = 0; k < nr; k++) { const a = ring[k], b = ring[(k + 1) % nr]; const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; const nx = posA ? dz / l : -dz / l, nz = posA ? -dx / l : dx / l; if (nz < 0.35 || l < 4) continue;
      for (const lv of [14.3, 19.6, 25, 30.2, 35.6]) { const o = 1.3 + (lv - 9) * 0.08; const A = [a[0] + nx * 0.3, g + lv, a[1] + nz * 0.3], B = [b[0] + nx * 0.3, g + lv, b[1] + nz * 0.3], A2 = [a[0] + nx * o, g + lv, a[1] + nz * o], B2 = [b[0] + nx * o, g + lv, b[1] + nz * o];
        gSlab.quad(A, B, B2, A2, null, V(0, 1, 0)); gSlab.quad([A2[0], g + lv, A2[2]], [B2[0], g + lv, B2[2]], [B2[0], g + lv - 0.7, B2[2]], [A2[0], g + lv - 0.7, A2[2]], null, V(nx, 0, nz)); } }
    const grp = P.mesh('k11musea'); ctx.root.add(grp);
    for (const [x, y, z, ry, w] of [[1110, g + 33, -426.5, 0, 16], [1188, g + 30, -436, 0.5, 12]]) { const sg = sign('K11 MUSEA', { width: w, color: '#ffffff', emissive: '#ffffff', glow: 2.4, w: 1024, h: 256, weight: '600' }); sg.position.set(x, y, z); sg.rotation.y = ry; grp.add(sg); }
    ctx.register({ key: 'k11musea', id: musea.id, name: 'K11 MUSEA', nameEn: 'K11 MUSEA', height: 37, year: '2019', levels: '7', desc: '维港文化汇的文化零售艺术馆，2019 年 8 月开业，面向维港的弧形玻璃幕墙配白色横向飘板与层层退台的绿化屋顶，由 KPF 等设计。', group: grp, lines: [['所属', '维港文化汇 Victoria Dockside'], ['开业', '2019 年 8 月 26 日'], ['设计', 'KPF（总体规划）']], focus: V(1112, g + 18, -488) });
    n++;
  }
  // ---------------- K11 ARTUS（基座 37 m 之上 14 层）
  if (artus) {
    const P = new Parts(); const ring = artus.r[0]; const top = artus.h; const y0 = musea ? musea.h : 37;
    const band = facMat(tileSet('band', { seed: 61, cols: 12, rows: 2, bay: 3.2, floor: 4.2, band: 0.55, bandC: 232, mullionC: [130, 134, 140], lit: 0.5, coolRatio: 0.15 }), { winI: 1.3, flood: 0xfff4e6, floodI: 0.25 });
    const slabM = lit(0xf1efe8, { roughness: 0.6, flood: 0xffffff, floodI: 0.3 });
    const gB = P.g(band), gS = P.g(slabM);
    walls(gB, ring, g + y0, g + top, { tileW: 38.4, tileH: 8.4, bay: 3.2, yBase: g + y0 }); cap(gS, [offsetRing(ring, 0.6)], g + top, { uvScale: 0.1 }); walls(gS, offsetRing(ring, 0.6), g + top - 0.8, g + top, {});
    for (const [x0, z0, x1, z1, h] of [[1100, -470, 1132, -456, 5], [1062, -462, 1082, -452, 3.5]]) { const r = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; walls(gS, r, g + top, g + top + h, {}); cap(gS, [r], g + top + h, {}); }
    const grp = P.mesh('artus'); ctx.root.add(grp);
    ctx.register({ key: 'artus', id: artus.id, name: 'K11 ARTUS 寓馆', nameEn: 'K11 ARTUS', height: top, year: '2019', levels: '14（基座之上）', desc: '维港文化汇的服务式住宅（287 个单位），2019 年第三季推出，位于 K11 MUSEA 基座之上，共 14 层，以横向飘板与玻璃幕墙面向维港。', group: grp, lines: [['单位', '287 个服务式住宅'], ['所属', '维港文化汇 Victoria Dockside']], focus: V(1110, g + 70, -462) });
    n++;
  }
  // ---------------- K11 ATELIER 塔楼（274 m，内含瑰丽酒店）
  if (atelier) {
    const P = new Parts(); const ring = atelier.r[0]; const H = atelier.h; // 274
    const fh = H / atelier.lv; const bb = ringBBox(ring); const xSplit = bb.x0 + bb.w * 0.5;
    const fin = facMat(tileSet('glass', { seed: 71, cols: 10, rows: 6, bay: 1.5, floor: fh, mullionW: 0.1, mullionC: [196, 200, 204], lit: 0.3, coolRatio: 0.6, skyTop: [88, 100, 118], skyBot: [28, 34, 44] }), { winI: 1.1, flood: 0xdfe8ff, floodI: 0.16 });
    const roofM = lit(0x9a9a98, { roughness: 0.9 }); const greenM = lit(0x5d7a3c, { roughness: 1 });
    const gF = P.g(fin), gR = P.g(roofM), gG = P.g(greenM);
    // 西半较低（约 215 m，顶部绿化平台），东半至 274 m
    loftX(gF, gR, ring, g, (x) => (x < xSplit ? 215 : H), 2.0, 'x');
    const er = clipX(ring, xSplit, true);
    const crown = std({ color: 0xf4f6fa, roughness: 0.5, emissive: 0xe8f0ff, emissiveIntensity: 2.2 });
    walls(P.g(crown), offsetRing(er, 0.15), g + H - 2.2, g + H - 0.6, {});
    const [cx, cz] = ringCentroid(er); const mech = [[cx - 9, cz - 7], [cx + 9, cz - 7], [cx + 9, cz + 7], [cx - 9, cz + 7]]; walls(gR, mech, g + H, g + H + 7, {}); cap(gR, [mech], g + H + 7, {}); P.add(gR, new THREE.CylinderGeometry(0.25, 0.3, 12, 6).translate(cx, g + H + 13, cz));
    const grp = P.mesh('k11atelier'); ctx.root.add(grp);
    const sg = sign('K11 ATELIER', { width: 26, color: '#ffffff', emissive: '#ffffff', glow: 2.4, w: 1024, h: 200, weight: '600' }); sg.position.set(cx, g + H - 12, bb.z0 + 0.6); grp.add(sg);
    ctx.register({ key: 'k11atelier', id: atelier.id, name: 'K11 ATELIER（维港文化汇塔楼）', nameEn: 'K11 ATELIER Victoria Dockside', height: 274, year: '2019', levels: '66', desc: '维港文化汇的 274 米主塔楼（建筑高度 274.5 米），KPF 设计，下部为瑰丽酒店（Rosewood Hong Kong，2019 年开业），上部为 K11 ATELIER 写字楼。', group: grp, lines: [['建筑高度', '274.5 m'], ['塔楼内容', '瑰丽酒店 · K11 ATELIER 写字楼'], ['设计', 'Kohn Pedersen Fox']], focus: V(cx, g + 150, cz) });
    n++;
  }
  return n;
}
function ringArea2(r) { let a = 0; for (let i = 0, n = r.length; i < n; i++) { const p = r[i], q = r[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
