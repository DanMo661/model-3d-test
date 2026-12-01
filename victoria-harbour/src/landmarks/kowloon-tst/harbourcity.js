// 海港城写字楼/酒店部分：海洋中心（1977）、马哥孛罗香港酒店（1970）、港威大厦 The Gateway（第1、2座 1994；第5、6座 1999；第3座英国保诚保险大厦；香港港威酒店；港威商场基座）。
import * as THREE from 'three';
import { Parts, vc, walls, cap, lit, facMat, getSet, towerBlock, offsetRing, V, ringBBox, ringCentroid } from './lib.js';
import { sign } from '../../core/mats.js';

const SETS = {
  bandWhite: () => getSet('bandWhite', 'band', { seed: 91, cols: 12, rows: 8, bay: 3, floor: 3.6, band: 0.56, bandC: 238, mullionC: [150, 152, 154], lit: 0.45 }),
  hotel: () => getSet('hotelBeige', 'hotel', { seed: 92, cols: 8, rows: 8, bay: 3.2, floor: 3.4, wall: 226, winW: 0.5, winH: 0.55, winTop: 0.18, balcony: 1, frameC: 244, lit: 0.6, coolRatio: 0.15, joints: 1 }),
  glassLight: () => getSet('glassLight', 'glass', { seed: 93, cols: 8, rows: 8, bay: 2.4, floor: 3.6, mullionW: 0.06, mullionC: [214, 218, 222], lit: 0.42, skyTop: [156, 176, 198], skyBot: [62, 78, 96] }),
  podium: () => getSet('stonePodium', 'stone', { seed: 94, cols: 8, rows: 3, bay: 3.6, floor: 4, wall: 214, winW: 0.6, winH: 0.5, winTop: 0.25, frameC: 200, lit: 0.6, coolRatio: 0.2, joints: 1 }),
};
export const sharedSet = (k) => SETS[k]();

export function buildHarbourCity(ctx, list) {
  let n = 0; const g = list[0].g;
  // 本函数同时处理 ocecentre / marcopolo / gateway 三个 key
  list = [...ctx.find('ocecentre'), ...ctx.find('marcopolo'), ...ctx.find('gateway')];
  const roofM = vc(0xa9a7a0, { roughness: 0.85 }); const trimM = vc(0xe8e6e0, { flood: 0xffffff, floodI: 0.25, roughness: 0.7 });
  const byId = (id) => list.find((l) => l.id === id);
  const finish = (P, name, L, info) => { const grp = P.mesh(name); ctx.root.add(grp); ctx.register({ key: L.key, id: L.id, group: grp, ...info }); return grp; };
  // ---- 海洋中心（1977，18 层，55 m）：白色横向线条，面向海运大厦的南立面顶部有"海洋中心"字样
  { const L = byId('w1443753403'); if (L) { const P = new Parts(); const set = SETS.bandWhite(); const fl = L.h / L.lv;
    towerBlock(P, L.r[0], { g, h: L.h, set, mat: { winI: 1.2, flood: 0xf4f6ff, floodI: 0.25 }, capMat: roofM, plainMat: trimM, minBay: 3, roofBox: [500, -680, 30, 20, 4] });
    const grp = finish(P, 'ocecentre', L, { name: '海洋中心', nameEn: 'Ocean Centre', height: 55, year: '1977', levels: '18', desc: '海港城的写字楼之一（广东道 5 号，1977 年落成），白色横向线条的 18 层大楼，底层为商场，面向维港与海运大厦。', lines: [['所属', '海港城 Harbour City'], ['地址', '广东道 5 号']] });
    const sg = sign('海洋中心  OCEAN CENTRE', { width: 30, color: '#ffffff', emissive: '#ffffff', glow: 1.8, w: 2048, h: 160 }); sg.position.set(496.5, g + 51.5, -619.6); sg.rotation.y = 0.2; grp.add(sg); n++; } }
  // ---- 马哥孛罗香港酒店（1970，18 层，55 m）
  { const L = byId('w1443753382'); if (L) { const P = new Parts(); const set = SETS.hotel();
    towerBlock(P, L.r[0], { g, h: L.h, set, mat: { winI: 1.4, flood: 0xffeccc, floodI: 0.25 }, capMat: roofM, plainMat: trimM, minBay: 3, roofBox: [500, -585, 26, 18, 4] });
    finish(P, 'marcopolo', L, { name: '马哥孛罗香港酒店', nameEn: 'Marco Polo Hongkong Hotel', height: 55, year: '1970', levels: '18', desc: '海港城内的五星级酒店（广东道 3 号，1970 年落成），18 层，位于海洋中心与天星码头之间，面向维港。', lines: [['所属', '海港城 Harbour City / 马哥孛罗酒店集团'], ['地址', '广东道 3 号']] }); n++; } }
  // ---- 港威大厦 The Gateway
  { const arcade = byId('r19760571'); const towers = list.filter((l) => l.key === 'gateway' && l !== arcade); if (arcade || towers.length) {
    const P = new Parts();
    if (arcade) { const set = SETS.podium(); walls(P.g(facMat(set, { winI: 1.3, flood: 0xffe8d0, floodI: 0.25 })), arcade.r[0], g, g + arcade.h, { tileW: set.tileW, tileH: set.tileH, bay: set.bay, yBase: g, minBay: 2 }); cap(P.g(roofM), arcade.r, g + arcade.h, { uvScale: 0.1 }); walls(P.g(trimM), offsetRing(arcade.r[0], 0.4), g + arcade.h - 0.8, g + arcade.h, {}); }
    const gl = SETS.glassLight(), ho = SETS.hotel();
    for (const L of towers) { const isHotel = L.id === 'w152073859'; const set = isHotel ? ho : gl; const lv = L.lv || (isHotel ? 16 : 35); const top = L.h; const y0 = 12;
      towerBlock(P, L.r[0], { g, y0, h: top - y0, set, mat: isHotel ? { winI: 1.5, flood: 0xffeccc, floodI: 0.25 } : { winI: 1.2, flood: 0xe8f0ff, floodI: 0.25 }, capMat: roofM, plainMat: trimM, minBay: isHotel ? 3 : 4 }); }
    const grp = P.mesh('gateway'); ctx.root.add(grp);
    const prud = towers.find((l) => l.id === 'w152073851'); let prudGrp = null;
    if (prud) { const sg = sign('英國保誠', { width: 22, color: '#ffffff', emissive: '#ffffff', glow: 1.8, w: 1024, h: 200 }); sg.position.set(401, g + 118, -925.6); sg.rotation.y = Math.PI; grp.add(sg); }
    ctx.register({ key: 'gateway', id: 'w152073862', name: '港威大厦', nameEn: 'The Gateway, Hong Kong', height: 129, year: '1994 / 1999', levels: '35–36', desc: '海港城的写字楼部分，共五座大楼：第 1、2 座（广东道 25 号，1994 年）、第 3 座英国保诚保险大厦、第 5、6 座（1999 年），高约 129 m；基座为港威商场，另有香港港威酒店。', group: grp, lines: [['所属', '海港城 Harbour City'], ['组成', '第 1、2、3、5、6 座 + 港威酒店']], focus: V(415, g + 70, -900) });
    n++; } }
  return n;
}
