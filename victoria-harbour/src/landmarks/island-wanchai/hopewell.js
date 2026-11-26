// 合和中心 Hopewell Centre（湾仔皇后大道东 183 号）：圆柱形塔身（竖向肋柱立面）+ 基座 + 顶层旋转餐厅圆盘
import * as THREE from 'three';
import { std, metal, concrete, sign } from '../../core/mats.js';
import { vec } from '../../core/landmark-api.js';
import { Kit, M, facadeMat, facadeTile, ringCCW, ringArea, ringCenter, ringWalls, ringCap, box, cyl, aviLights } from './helpers.js';

export function hopewell(ctx) {
  const items = ctx.find('hopewell'); if (!items.length) return 0;
  const tw = items.find((l) => l.id === 'w88391069') || items.find((l) => l.r[0].length > 20) || items[0];
  const pd = items.find((l) => l !== tw);
  if (!tw) return 0;
  const g = tw.g; const ring = ringCCW(tw.r[0]); const c = ringCenter(ring);
  const R = Math.sqrt(Math.abs(ringArea(tw.r[0])) / Math.PI);
  const H = 216, POD = 46;   // 真实高度 216 m；基座约 12–13 层（OSM building:min_level=13）
  const grp = new THREE.Group(); grp.name = 'hopewell'; const K = new Kit();
  // 塔身：白色竖肋 + 深色带形窗（肋距约 2.35 m）
  const spec = { cols: 16, rows: 24, du: 2.35, dv: 3.3, glass: '#262b31', mullion: '#f0efe9', mw: 5, sh: 0, spandrel: '#9c9a94', spH: 3, lit: 0.42, litI: 0.95, litWarm: '#ffe3b4', litCool: '#f4f8ff', coolRatio: 0.6, roughness: 0.55, metalness: 0.1, envMapIntensity: 0.9, seed: 31, vary: 0.05 };
  const mat = facadeMat(spec); const [tu, tv] = facadeTile(spec);
  const circ = 2 * Math.PI * R;
  const yb = g + POD - 2, yt = g + H - 9.5;
  K.add(cyl(c[0], c[1], R, R, yb, yt, 96, { uv: [circ / tu, (yt - yb) / tv] }), mat);
  // 颈部深色玻璃带 + 旋转餐厅圆盘（外挑）+ 屋顶盖
  K.add(cyl(c[0], c[1], R + 0.25, R + 0.25, yt, g + H - 6, 96), M.darkGlass);
  const drumSpec = { cols: 48, rows: 1, du: 3, dv: 4.6, glass: '#3a2a1c', mullion: '#e9e7e0', mw: 1, sh: 0, lit: 0.95, litI: 1.7, litWarm: '#ffb860', litCool: '#ffd9a0', coolRatio: 0, flood: '#ffb050', floodI: 0.9, roughness: 0.3, metalness: 0.2, seed: 32, vary: 0.03 };
  const drum = facadeMat(drumSpec); const [dU, dV] = facadeTile(drumSpec);
  K.add(cyl(c[0], c[1], R + 3.2, R + 3.2, g + H - 6, g + H - 1.4, 96, { uv: [circ * 1.14 / dU, 4.6 / dV] }), drum);
  K.add(cyl(c[0], c[1], R + 3.6, R + 3.6, g + H - 6.4, g + H - 6, 96), M.whitePanel);
  K.add(cyl(c[0], c[1], R + 3.5, R + 3.5, g + H - 1.4, g + H, 96), M.whitePanel);
  K.add(new THREE.SphereGeometry(R + 3.5, 64, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.07, 1).translate(c[0], g + H, c[1]), M.whitePanel);
  // 屋顶设备与桅杆
  K.add(box(c[0] - 4, c[1] + 3, 9, 6, g + H + 0.5, g + H + 3.6), M.lightGrey);
  K.add(box(c[0] + 6, c[1] - 5, 5, 4, g + H + 0.5, g + H + 2.6), M.lightGrey);
  K.add(cyl(c[0] + 1, c[1] - 1, 0.25, 0.4, g + H + 3, g + H + 14, 8), M.steel);
  // 基座（商业裙房）：沿真实轮廓，落在坡地上
  if (pd) {
    const pr = ringCCW(pd.r[0]); const pg = pd.g;
    let base = 1e9; for (const p of pr) base = Math.min(base, ctx.heightAt(p[0], p[1]) - 3); base = Math.min(base, pg - 6);
    const pSpec = { cols: 12, rows: 8, du: 4, dv: 4.6, glass: '#3a4450', mullion: '#e4e0d6', mw: 7, sh: 6, lit: 0.35, litI: 1.0, litWarm: '#ffe0b0', coolRatio: 0.3, roughness: 0.7, metalness: 0.05, seed: 33, vary: 0.04 };
    const pmat = facadeMat(pSpec); const [pu, pv] = facadeTile(pSpec);
    K.add(ringWalls(pr, base, g + POD - 2, { du: pu, dv: pv, v0: g }), pmat);
    K.add(ringCap([pr], g + POD - 2, { up: true }), M.lightGrey);
    // 面向皇后大道东（南面）的楼名招牌
    const south = pr.slice().sort((a, b) => b[1] - a[1])[0];
    const sg = sign('合和中心  Hopewell Centre', { width: 22, w: 1200, h: 140, size: 84, color: '#ffffff', emissive: '#ffffff', glow: 1.4 });
    sg.position.set(c[0], g + 36, south[1] + 0.5); grp.add(sg);
  }
  K.finish(grp);
  ctx.root.add(grp);
  grp.add(aviLights([[c[0] + 1, g + H + 14.6, c[1] - 1]]));
  ctx.register({
    key: 'hopewell', id: tw.id, name: '合和中心', nameEn: 'Hopewell Centre', height: 216, year: '1980', levels: '63',
    desc: '位于湾仔皇后大道东 183 号，1980 年落成，楼高 63 层、216 米，1980–1989 年为全港最高大厦。塔身呈圆柱形，立面为竖向肋柱；顶层设全港首家旋转餐厅，17 楼设坚尼地道入口及外墙观光升降机。',
    group: grp, lines: [['建筑师', 'WMKY Ltd'], ['发展商', '合和实业（胡应湘）'], ['地址', '湾仔皇后大道东 183 号']], focus: vec(c[0], g + 150, c[1]),
  });
  return 1;
}
