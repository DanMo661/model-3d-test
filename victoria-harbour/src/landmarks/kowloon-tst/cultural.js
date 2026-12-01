// 香港文化中心：向后倾斜的弧形屋面（"展翅 / 风帆"），米灰偏粉的花岗岩饰面，底部为通透的玻璃门厅与斜柱。1989 年。
import * as THREE from 'three';
import { Parts, vc, loftX, cap, walls, lit, texMat, canvasOf, toTex, offsetRing, strut, V, clamp, ringArea } from './lib.js';
import { std } from '../../core/mats.js';

// 竖向肋纹花岗岩饰面（10 m × 10 m 一块）
function ribCanvas() {
  return canvasOf(512, 512, (x) => {
    x.fillStyle = '#dccabd'; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 512; i += 25.6) { x.fillStyle = 'rgba(80,60,50,0.28)'; x.fillRect(i, 0, 2, 512); x.fillStyle = 'rgba(255,245,235,0.35)'; x.fillRect(i + 2, 0, 1.5, 512); }
    for (let j = 0; j < 512; j += 51.2) { x.fillStyle = 'rgba(90,70,60,0.12)'; x.fillRect(0, j, 512, 1); }
    for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(${150 + Math.random() * 90},${130 + Math.random() * 70},${120 + Math.random() * 60},0.08)`; x.fillRect(Math.random() * 512, Math.random() * 512, 3, 3); }
  });
}
// 多边形的外法线函数（与绕向无关）
const outward = (poly) => { const pos = ringArea(poly) > 0; return (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return pos ? [dz / l, -dx / l] : [-dz / l, dx / l]; }; };

export function buildCultural(ctx, list) {
  const L = list[0]; const g = L.g; const r = L.r[0]; const n = r.length;
  // 顶点识别：P3 = 临海尖角（z 最大，+z 为南/海），P4 = 其西侧邻点（x 较小）
  let i3 = 0; for (let i = 0; i < n; i++) if (r[i][1] > r[i3][1]) i3 = i;
  const nb = [(i3 + 1) % n, (i3 - 1 + n) % n]; const i4 = r[nb[0]][0] < r[nb[1]][0] ? nb[0] : nb[1];
  const d = (i4 - i3 + n) % n === 1 ? 1 : -1; const P3 = r[i3], P4 = r[i4];
  // 西翼（音乐厅）：从 P4 沿 d 走到 x 最小的顶点（P12）
  const minx = Math.min(...r.map((p) => p[0])); const west = []; let i = i4;
  for (let k = 0; k < n; k++) { west.push(r[i]); if (Math.abs(r[i][0] - minx) < 0.05) break; i = (i + d) % n; }
  const i12 = i, i0 = (i12 + d) % n; const P12 = r[i12], P0 = r[i0];
  const S = [P4[0], P12[1] + ((P0[1] - P12[1]) * (P4[0] - P12[0])) / (P0[0] - P12[0])];
  const east = [S]; for (let k = i0, c = 0; c < n; c++) { east.push(r[k]); if (k === i3) break; k = (k + d) % n; } east.push(P4);
  const westPoly = [...west, S];
  // 高度（相对于地面）：西端约 30 m → 中间低谷约 15 m（沿 x）；东翼向海一侧升到约 48 m（沿 z 的斜平面）
  const H_W = 30, H_V = 15, H_E = 48;
  const fW = (x) => (x <= P4[0] - 47 ? H_W : x >= P4[0] ? H_V : H_V + (H_W - H_V) * Math.pow((P4[0] - x) / 47, 1.8));
  const fE = (z) => clamp(H_V + (H_E - H_V) * ((z - P4[1]) / (P3[1] - P4[1])), H_V, H_E);
  const P = new Parts();
  const rib = toTex(ribCanvas());
  const massM = texMat(rib, { flood: 0xd8e6ff, floodI: 0.62, gradY: [g + 6, g + 56], roughness: 0.8 });
  const soffitM = vc(0xcfc0b4, { flood: 0xffe0c0, floodI: 0.5, roughness: 0.85 });
  const glassBase = std({ color: 0x2b3742, roughness: 0.2, metalness: 0.6, emissive: 0xffe4bc, emissiveIntensity: 1.3 });
  const strutM = vc(0xe6d8cc, { flood: 0xffe0c0, floodI: 0.5, roughness: 0.85 });
  const gMass = P.g(massM), gSof = P.g(soffitM);
  const y0 = g + 6; // 上部体量从 6 m 起，底部为退进的玻璃门厅
  loftX(gMass, gMass, westPoly, y0, (x) => fW(x) - 6, 1.5, 'x');
  loftX(gMass, gMass, east, y0, (z) => fE(z) - 6, 1.5, 'z');
  cap(gSof, [r], y0, { want: [0, -1, 0] });
  // 底层玻璃 + 内退
  const inner = offsetRing(r, -2.4); const gGlass = P.g(glassBase); walls(gGlass, inner, g, y0, {}); cap(gGlass, [inner], y0, { want: [0, -1, 0] });
  // 斜柱：沿西南弧墙、东翼南立面（P2→P3）与东立面（P1→P2），每约 9 m
  const outW = outward(westPoly), outE = outward(east); const gStr = P.g(strutM);
  const addStruts = (a, b, out, spacing = 9) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const [nx, nz] = out(a, b); for (let t = 4.5; t < l - 2; t += spacing) { const px = a[0] + ((b[0] - a[0]) * t) / l, pz = a[1] + ((b[1] - a[1]) * t) / l; strut(gStr, [px + nx * 2.1, g, pz + nz * 2.1], [px - nx * 0.4, y0 + 0.1, pz - nz * 0.4], 0.5); } };
  for (let k = 0; k + 1 < westPoly.length - 1; k++) addStruts(westPoly[k], westPoly[k + 1], outW);
  addStruts(east[3], east[4], outE); addStruts(east[2], east[3], outE);
  const grp = P.mesh('cultural'); ctx.root.add(grp);
  ctx.register({ key: 'cultural', id: L.id, name: '香港文化中心', nameEn: 'Hong Kong Cultural Centre', height: 0, year: '1989', levels: '', desc: '前九广铁路尖沙咀总站旧址上建成的演艺场馆，由建筑署设计，弧形斜顶从海上看如张开的翅膀与风帆；内设 1,971 座音乐厅、1,734 座大剧院及 496 座剧场。', group: grp, lines: [['启用', '1989 年 11 月 8 日'], ['设计', '香港政府建筑署（李铭根）'], ['场地', '音乐厅 1,971 座 · 大剧院 1,734 座 · 剧场 496 座']], focus: V(640, g + 22, -412) });
  return 1;
}
