// 香港艺术馆：灰色石材横带 + 面向海一侧的"视幻"方格铝板幕墙与玻璃新翼（2019 年翻新，建筑署）。
import * as THREE from 'three';
import { Parts, vc, walls, cap, lit, texMat, facMat, tileSet, canvasOf, toTex, offsetRing, V, ringArea, ringBBox } from './lib.js';
import { glass, std, sign } from '../../core/mats.js';

// 视幻方格幕墙：24 m × 24 m 一块（12×12 格，每格 2 m），明暗差较小
function opArtCanvas() {
  return canvasOf(512, 512, (x) => {
    const N = 12, s = 512 / N; const shades = [240, 232, 224, 214, 206, 228];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const k = shades[(i * 5 + j * 3 + ((i * j) % 5)) % shades.length]; x.fillStyle = `rgb(${k},${k - 3},${k - 10})`; x.fillRect(i * s, j * s, s, s); x.fillStyle = 'rgba(0,0,0,0.16)'; x.fillRect(i * s, j * s + s - 1, s, 1); x.fillRect(i * s + s - 1, j * s, 1, s); }
  });
}
// 灰色石材横带
function bandCanvas() {
  return canvasOf(256, 256, (x) => { x.fillStyle = '#9a9690'; x.fillRect(0, 0, 256, 256); for (let j = 0; j < 256; j += 32) { x.fillStyle = 'rgba(0,0,0,0.28)'; x.fillRect(0, j, 256, 2); x.fillStyle = 'rgba(255,255,255,0.12)'; x.fillRect(0, j + 2, 256, 1); } for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(${120 + Math.random() * 60},${118 + Math.random() * 60},${112 + Math.random() * 60},0.15)`; x.fillRect(Math.random() * 256, Math.random() * 256, 4, 2); } });
}

export function buildArtMuseum(ctx, list) {
  const L = list[0]; const g = L.g; const H = L.h; // 18 m
  // 整体轮廓 = 最大面积的环
  const ring = L.r.map((r) => ({ r, a: Math.abs(ringArea(r)) })).sort((p, q) => q.a - p.a)[0].r;
  const P = new Parts();
  const opTex = toTex(opArtCanvas()); opTex.repeat.set(1, 1); const bandT = toTex(bandCanvas());
  const opM = texMat(opTex, { flood: 0xe8f0ff, floodI: 0.5, gradY: [g, g + 22], roughness: 0.7 });
  const bandM = texMat(bandT, { flood: 0xe8f0ff, floodI: 0.5, roughness: 0.8 });
  const glassWing = facMat(tileSet('glass', { seed: 5, cols: 6, rows: 5, bay: 2.5, floor: 3.6, mullionC: [70, 74, 78], lit: 0.55, skyTop: [120, 136, 150], skyBot: [40, 50, 62] }), { winI: 1.3, color: 0xdfe6ee });
  const roofM = vc(0x8a8782, {});
  const gOp = P.g(opM), gBand = P.g(bandM), gGlass = P.g(glassWing), gRoof = P.g(roofM);
  // 立面：临海的南面与东端用方格幕墙；x ≥ 857 的尖端为玻璃新翼；其余为石材横带
  const bb = ringBBox(ring); const n = ring.length;
  const edges = walls(gBand, ring, g, g + H, { tileW: 8, tileH: 8, bay: 4, minBay: 3 });
  // walls() 已按横带材质生成；再用方格/玻璃覆盖南面：按边分类重绘（覆盖面外移 2 cm）
  const pos = ringArea(ring) > 0;
  for (let k = 0; k < n; k++) {
    const a = ring[k], b = ring[(k + 1) % n]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 3) continue;
    const dx = b[0] - a[0], dz = b[1] - a[1]; const nn = pos ? [dz / l, -dx / l] : [-dz / l, dx / l]; // 外法线
    const isWing = a[0] > 855 && b[0] > 855; const facingSea = nn[1] > 0.15;
    if (!facingSea && !isWing) continue;
    const geo = isWing ? gGlass : gOp; const o = 0.03; const A = [a[0] + nn[0] * o, g, a[1] + nn[1] * o], B = [b[0] + nn[0] * o, g, b[1] + nn[1] * o]; const tH = isWing ? 18 : 24, tW = isWing ? 15 : 24;
    geo.quad(A, B, [B[0], g + H, B[2]], [A[0], g + H, A[2]], [[0, 0], [l / tW, 0], [l / tW, H / tH], [0, H / tH]], V(nn[0], 0, nn[1])); }
  cap(gRoof, [ring], g + H, { uvScale: 0.1 });
  // 临海一层玻璃入口（深色玻璃盒子）与屋顶玻璃盒子
  const ent = [[806, -366.5], [838, -369], [839, -357.5], [807, -355]]; walls(gGlass, ent, g, g + 6, { tileW: 15, tileH: 18, bay: 2.5, yBase: g }); cap(gRoof, [ent], g + 6, {});
  const roofBox = [[767, -402], [791, -403.5], [792, -386], [768, -384.5]]; walls(gGlass, roofBox, g + H, g + H + 4.2, { tileW: 15, tileH: 18, bay: 2.5, yBase: g }); cap(gRoof, [roofBox], g + H + 4.2, {});
  // 临海立面上的大框窗（外凸玻璃盒）
  const fw = [[818, -368.4], [834, -369.5], [834, -362], [818, -361]]; walls(gGlass, fw, g + 7, g + 14, { tileW: 15, tileH: 18, bay: 2.5, yBase: g }); cap(gRoof, [fw], g + 14, {}); cap(gRoof, [fw], g + 7, { want: [0, -1, 0] });
  const grp = P.mesh('artmuseum'); ctx.root.add(grp);
  const sg = sign('香港藝術館  HONG KONG MUSEUM OF ART', { width: 24, color: '#ffffff', emissive: '#ffffff', glow: 1.6, w: 2048, h: 128 }); sg.position.set(822, g + 6.2, -354.9); grp.add(sg);
  const [cx, cz] = [(bb.x0 + bb.x1) / 2, (bb.z0 + bb.z1) / 2];
  ctx.register({ key: 'artmuseum', id: L.id, name: '香港艺术馆', nameEn: 'Hong Kong Museum of Art', height: H, year: '1991（2019 年翻新）', levels: '5', desc: '1962 年创立、1991 年迁入现址的艺术博物馆，2019 年 11 月由建筑署完成翻新及扩建，新增面向维港的玻璃翼与视幻方格幕墙。', group: grp, lines: [['重开', '2019 年 11 月 30 日'], ['翻新设计', '建筑署']], focus: V(cx, g + 10, cz) });
  return 1;
}
