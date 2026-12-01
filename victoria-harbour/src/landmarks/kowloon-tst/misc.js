// 九龙清真寺（1984）、尖沙咀中心（1980）与帝国中心（1981）、尖沙咀东海滨平台花园。
import * as THREE from 'three';
import { Parts, vc, walls, cap, lit, facMat, getSet, towerBlock, offsetRing, lathe, cylinder, resample, V, ringBBox, ringCentroid, canvasOf, toTex, texMat } from './lib.js';
import { sign, std } from '../../core/mats.js';

// 清真寺外墙贴图：白色大理石 + 尖拱格窗（8 m × 7.5 m 一块）
function mosqueWall() {
  return canvasOf(512, 480, (x) => {
    x.fillStyle = '#efede6'; x.fillRect(0, 0, 512, 480);
    for (let i = 0; i < 1600; i++) { x.fillStyle = `rgba(${170 + Math.random() * 60},${168 + Math.random() * 60},${160 + Math.random() * 60},0.12)`; x.fillRect(Math.random() * 512, Math.random() * 480, 6, 2); }
    for (let j = 0; j < 480; j += 60) { x.fillStyle = 'rgba(90,80,70,0.18)'; x.fillRect(0, j, 512, 1.5); }
    // 尖拱格窗：每块 2 个
    for (let k = 0; k < 2; k++) { const cx = 128 + k * 256, top = 150, bot = 420, w = 84; x.fillStyle = '#c9c4b6'; x.beginPath(); x.moveTo(cx - w - 10, bot); x.lineTo(cx - w - 10, top + 40); x.quadraticCurveTo(cx - w, top - 20, cx, top - 48); x.quadraticCurveTo(cx + w, top - 20, cx + w + 10, top + 40); x.lineTo(cx + w + 10, bot); x.closePath(); x.fill();
      x.fillStyle = '#4a4238'; x.beginPath(); x.moveTo(cx - w, bot); x.lineTo(cx - w, top + 40); x.quadraticCurveTo(cx - w + 8, top - 8, cx, top - 34); x.quadraticCurveTo(cx + w - 8, top - 8, cx + w, top + 40); x.lineTo(cx + w, bot); x.closePath(); x.fill();
      x.strokeStyle = '#e6e2d6'; x.lineWidth = 3; for (let d = -150; d < 200; d += 18) { x.beginPath(); x.moveTo(cx - w, top + 40 + d); x.lineTo(cx + w, top + 40 + d + 2 * w); x.stroke(); x.beginPath(); x.moveTo(cx + w, top + 40 + d); x.lineTo(cx - w, top + 40 + d + 2 * w); x.stroke(); } }
  });
}

export function buildMosque(ctx, list) {
  const L = list[0]; const g = L.g; const r = L.r[0]; const P = new Parts();
  const white = vc(0xeeece5, { flood: 0xfff4e2, floodI: 0.75, roughness: 0.55 }); const domeM = vc(0xe4e2da, { flood: 0xfff4e2, floodI: 0.75, roughness: 0.5 }); const greenM = vc(0x2e6b4f, { roughness: 0.7 }); const goldM = vc(0xc9a24a, { roughness: 0.4, metalness: 0.6 });
  const wallTex = toTex(mosqueWall()); const wallM = texMat(wallTex, { flood: 0xfff4e2, floodI: 0.7, roughness: 0.6 });
  const bb = ringBBox(r); const [cx, cz] = [bb.x0 + bb.w / 2, bb.z0 + bb.d / 2];
  // 主体两层（约 7.5 m）+ 带雉堞的檐口
  walls(P.g(wallM), r, g, g + 7.5, { tileW: 8, tileH: 7.5, bay: 4 }); const top = offsetRing(r, 0.5); cap(P.g(white), [top], g + 7.5, {}); walls(P.g(white), top, g + 7.5, g + 9.3, {}); cap(P.g(white), [top], g + 9.3, {});
  const gW = P.g(white); const merlon = (x, z, dir) => { const w = 0.7, h = 1.0, d = 0.6; const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2; P.g(white).quad([x0, g + 9.3, z0], [x1, g + 9.3, z0], [x1, g + 10.3, z0], [x0, g + 10.3, z0], null, [0, 0, -1]); P.g(white).quad([x0, g + 9.3, z1], [x1, g + 9.3, z1], [x1, g + 10.3, z1], [x0, g + 10.3, z1], null, [0, 0, 1]); P.g(white).quad([x0, g + 9.3, z0], [x0, g + 9.3, z1], [x0, g + 10.3, z1], [x0, g + 10.3, z0], null, [-1, 0, 0]); P.g(white).quad([x1, g + 9.3, z0], [x1, g + 9.3, z1], [x1, g + 10.3, z1], [x1, g + 10.3, z0], null, [1, 0, 0]); P.g(white).quad([x0, g + 10.3, z0], [x1, g + 10.3, z0], [x1, g + 10.3, z1], [x0, g + 10.3, z1], null, [0, 1, 0]); };
  for (const [x, z] of resample(top, 1.5, 0.3)) merlon(x, z);
  // 中央洋葱形穹顶（鼓座 + 穹顶 + 新月尖饰）
  P.add(white, lathe([[8.6, 9.3], [8.6, 10.8], [0.001, 10.8]], 24));
  P.add(domeM, lathe([[9.2, 10.8], [9.6, 11.6], [9.6, 13.0], [9.1, 14.6], [8.0, 16.2], [6.3, 17.8], [4.3, 19.2], [2.4, 20.3], [1.1, 21.1], [0.5, 21.9], [0.001, 22.4]], 32));
  P.add(goldM, cylinder(0.12, 0.08, 1.8, cx, g + 22.4, cz, 8)); P.add(goldM, new THREE.TorusGeometry(0.6, 0.09, 6, 20, Math.PI * 1.3).rotateY(Math.PI / 2).translate(cx, g + 24.6, cz));
  // 四角宣礼塔：方形塔身 → 露台 → 八角小亭 → 小穹顶 → 尖饰（约 29 m）
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const mx = cx + sx * (bb.w / 2 - 0.9), mz = cz + sz * (bb.d / 2 - 0.9);
    walls(P.g(wallM), [[mx - 0.9, mz - 0.9], [mx + 0.9, mz - 0.9], [mx + 0.9, mz + 0.9], [mx - 0.9, mz + 0.9]], g, g + 21, { tileW: 8, tileH: 7.5, bay: 1.8 });
    const bal = [[mx - 1.5, mz - 1.5], [mx + 1.5, mz - 1.5], [mx + 1.5, mz + 1.5], [mx - 1.5, mz + 1.5]]; walls(P.g(white), bal, g + 16.2, g + 16.8, {}); cap(P.g(white), [bal], g + 16.8, {});
    cap(P.g(white), [[[mx - 0.9, mz - 0.9], [mx + 0.9, mz - 0.9], [mx + 0.9, mz + 0.9], [mx - 0.9, mz + 0.9]]], g + 21, {});
    P.add(white, lathe([[1.5, 21], [1.5, 23.2], [0.001, 23.2]], 8).translate(mx - 0, 0, mz - 0)); P.add(domeM, lathe([[1.6, 23.2], [1.5, 24.0], [1.2, 24.8], [0.7, 25.6], [0.3, 26.2], [0.001, 26.6]], 12).translate(mx, 0, mz)); P.add(goldM, cylinder(0.08, 0.05, 1.6, mx, g + 26.6, mz, 6)); }
  // 西侧（弥敦道）尖拱入口门廊
  const px = bb.x0, pz = cz; const porch = [[px - 1.6, pz - 4.5], [px + 0.2, pz - 4.5], [px + 0.2, pz + 4.5], [px - 1.6, pz + 4.5]]; walls(P.g(wallM), porch, g, g + 10, { tileW: 8, tileH: 7.5, bay: 3 }); cap(P.g(white), [porch], g + 10, {}); P.add(domeM, lathe([[3.2, 10], [3.0, 10.8], [2.4, 11.6], [1.4, 12.4], [0.5, 13], [0.001, 13.4]], 16).translate(px - 0.7, 0, pz));
  const grp = P.mesh('klnmosque'); ctx.root.add(grp);
  ctx.register({ key: 'klnmosque', id: L.id, name: '九龙清真寺暨伊斯兰中心', nameEn: 'Kowloon Mosque and Islamic Centre', height: 0, year: '1984', levels: '4', desc: '香港最大的清真寺，原寺 1896 年落成，因地铁工程于 1980 年拆卸重建，1984 年落成；楼高 4 层，内外以白色大理石建造，四角设宣礼塔，可容纳约 3,500 人礼拜。', group: grp, lines: [['原寺', '1896 年落成'], ['重建', '1980 年拆卸，1984 年落成'], ['可容纳', '约 3,500 人']], focus: V(cx, g + 12, cz) });
  return 1;
}

export function buildTstCentre(ctx, list) {
  const g = list[0].g; const P = new Parts();
  const dark = getSet('glassDark', 'glass', { seed: 111, cols: 10, rows: 6, bay: 1.6, floor: 3.4, mullionW: 0.05, mullionC: [128, 132, 138], lit: 0.5, coolRatio: 0.5, skyTop: [72, 82, 96], skyBot: [22, 27, 34] });
  const roofM = vc(0x9c9c9a, { roughness: 0.85 }); const trimM = vc(0xd8dadc, { roughness: 0.6, metalness: 0.2 }); const podiumM = vc(0xcfc6b8, { roughness: 0.8, flood: 0xffe6c0, floodI: 0.25 });
  const base = list.find((l) => l.id === 'w236062127'); const tower = list.find((l) => l.id === 'w185137474');
  if (base) towerBlock(P, base.r[0], { g, h: base.h, set: dark, mat: { winI: 1.4, flood: 0xdfe8ff, floodI: 0.25 }, capMat: podiumM, plainMat: trimM, minBay: 4 });
  if (tower) towerBlock(P, tower.r[0], { g, y0: base ? base.h : 0, h: tower.h - (base ? base.h : 0), set: dark, mat: { winI: 1.4, flood: 0xdfe8ff, floodI: 0.25 }, capMat: roofM, plainMat: trimM, minBay: 4 });
  const grp = P.mesh('tstcentre'); ctx.root.add(grp);
  ctx.register({ key: 'tstcentre', id: tower ? tower.id : base.id, name: '尖沙咀中心', nameEn: 'Tsim Sha Tsui Centre', height: 47.7, year: '1980', levels: '14', desc: '么地道 66 号的写字楼与商场（1980 年落成），由信和集团发展，是尖沙咀东最早落成的建筑之一，建筑师为王欧阳（香港）。', group: grp, lines: [['发展商', '信和集团'], ['建筑师', '王欧阳（香港）']], focus: V(1282, g + 24, -745) });
  return 1;
}
export function buildEmpireCentre(ctx, list) {
  const L = list[0]; const g = L.g; const P = new Parts();
  const dark = getSet('glassDark', 'glass', { seed: 111, cols: 10, rows: 6, bay: 1.6, floor: 3.4, mullionW: 0.05, mullionC: [128, 132, 138], lit: 0.5, coolRatio: 0.5, skyTop: [72, 82, 96], skyBot: [22, 27, 34] });
  const roofM = vc(0x9c9c9a, { roughness: 0.85 }); const trimM = vc(0xd8dadc, { roughness: 0.6, metalness: 0.2 });
  towerBlock(P, L.r[0], { g, h: L.h, set: dark, mat: { winI: 1.4, flood: 0xdfe8ff, floodI: 0.25 }, capMat: roofM, plainMat: trimM, minBay: 4, roofBox: [1340, -785, 24, 16, 4] });
  // 连接尖沙咀中心的有盖行人天桥（约 18 m 高）
  const br = [[1300, -744], [1312, -744], [1312, -772], [1300, -772]]; walls(P.g(facMat(dark, { winI: 1.2 })), br, g + 18, g + 22, { tileW: dark.tileW, tileH: dark.tileH, bay: dark.bay, yBase: g + 18 }); cap(P.g(roofM), [br], g + 22, {}); cap(P.g(roofM), [br], g + 18, { want: [0, -1, 0] });
  const grp = P.mesh('empirecentre'); ctx.root.add(grp);
  ctx.register({ key: 'empirecentre', id: L.id, name: '帝国中心', nameEn: 'Empire Centre', height: 56.8, year: '1981', levels: '16', desc: '么地道 68 号的写字楼与商场（1981 年落成），与相邻的尖沙咀中心以有盖行人天桥连接，同属信和集团。', group: grp, lines: [['发展商', '信和集团']], focus: V(1340, g + 28, -780) });
  return 1;
}
export function buildPodiumGarden(ctx, list) {
  const L = list[0]; const g = L.g; const r = L.r[0]; const P = new Parts();
  const deckY = g + 8; const white = vc(0xf0eee8, { flood: 0xfff2e0, floodI: 0.5, roughness: 0.85 }); const conc = vc(0x9c988e, { flood: 0xfff2e0, floodI: 0.5, roughness: 0.85 }); const pave = vc(0xd6d2c8, { flood: 0xfff2e0, floodI: 0.5, roughness: 0.85 }); const green = vc(0x4f7a3a, { flood: 0xfff2e0, floodI: 0.5, roughness: 0.85 }); const lampM = std({ color: 0xffffff, roughness: 0.4, emissive: 0xfff0d8, emissiveIntensity: 2.4 });
  const inner = offsetRing(r, -1.0);
  walls(P.g(conc), r, deckY - 1.0, deckY, {}); cap(P.g(pave), [r], deckY, { uvScale: 0.1 }); cap(P.g(conc), [r], deckY - 1.0, { want: [0, -1, 0] });
  // 女儿墙 + 花槽
  walls(P.g(white), r, deckY, deckY + 1.1, {}); cap(P.g(white), [r], deckY + 1.1, {}); walls(P.g(green), offsetRing(r, -1.6), deckY, deckY + 0.9, {}); cap(P.g(green), [offsetRing(r, -1.6)], deckY + 0.9, { uvScale: 0.2 });
  // 底层柱网
  for (const [x, z] of resample(offsetRing(r, -2.5), 7, 0)) P.add(conc, new THREE.BoxGeometry(0.9, deckY - 1.0 - g, 0.9).translate(x, g + (deckY - 1.0 - g) / 2, z));
  // 高灯柱（白色方形）
  for (const [x, z] of resample(offsetRing(r, -3.2), 14, 0)) P.add(lampM, new THREE.BoxGeometry(0.4, 7, 0.4).translate(x, deckY + 3.5, z));
  const grp = P.mesh('podiumgarden'); ctx.root.add(grp);
  const [cx, cz] = ringCentroid(r);
  ctx.register({ key: 'podiumgarden', id: L.id, name: '尖沙咀东海滨平台花园', nameEn: 'Tsim Sha Tsui East Waterfront Podium Garden', height: 0, year: '', levels: '', desc: '尖沙咀东梳士巴利道旁的架空平台花园（康乐及文化事务署管理），连接海滨长廊与尖东站一带，设有阶梯式看台与草坪，是欣赏维港的热门位置。', group: grp, lines: [], focus: V(cx, deckY + 3, cz) });
  return 1;
}
