// 湾仔码头 Wan Chai Ferry Pier（2014 年 8 月启用的两层码头建筑；天星小轮经营湾仔 ↔ 尖沙咀航线）
import * as THREE from 'three';
import { std } from '../../core/mats.js';
import { vec } from '../../core/landmark-api.js';
import { Kit, M, facadeMat, facadeTile, ringCCW, ringBBox, ringCenter, ringScale, ringWalls, ringCap, box, cyl, tubeGeom, sweepRing, shellFromSections, collinearRuns, lerp } from './helpers.js';

export function wanchaiPier(ctx) {
  const L = ctx.find('wanchaipier')[0]; if (!L) return 0;
  const ring = ringCCW(L.r[0]); const bb = ringBBox(ring); const c = ringCenter(ring);
  const grp = new THREE.Group(); grp.name = 'wanchaipier'; const K = new Kit();
  const DECK = 5.0, ROOF = 12.4;   // 码头面约 5 m；两层通高
  // 码头平台
  K.add(ringWalls(ring, 3.4, DECK), M.granite); K.add(ringCap([ring], DECK, { up: true }), M.lightGrey);
  // 两条长边：柱列 + “石墙树”式交叉斜撑
  const runs = collinearRuns(ring, 15).sort((a, b) => b.len - a.len).slice(0, 2);
  const conc = std({ color: 0xe9e6df, roughness: 0.6, metalness: 0.05 });
  for (const run of runs) {
    const dx = (run.B[0] - run.A[0]) / run.len, dz = (run.B[1] - run.A[1]) / run.len; const nx = dz, nz = -dx;   // 外法线
    const n = Math.max(2, Math.round(run.len / 6)); const cols = [];
    for (let i = 0; i <= n; i++) { const t = i / n; const x = lerp(run.A[0], run.B[0], t) - nx * 1.4, z = lerp(run.A[1], run.B[1], t) - nz * 1.4; cols.push([x, z]); K.add(cyl(x, z, 0.42, 0.5, DECK - 0.2, ROOF, 12), conc); }
    for (let i = 0; i < n; i++) { for (const s of [1, -1]) { const a = [cols[i][0], DECK + 0.3, cols[i][1]], b = [cols[i + 1][0], ROOF - 0.5, cols[i + 1][1]]; const p0 = s > 0 ? a : [a[0], ROOF - 0.5, a[2]], p1 = s > 0 ? b : [b[0], DECK + 0.3, b[2]]; K.add(tubeGeom([p0, p1], 0.14, 1, 6), conc); } }
    // 柱顶纵向连梁
    K.add(tubeGeom([[cols[0][0], ROOF - 0.3, cols[0][1]], [cols[n][0], ROOF - 0.3, cols[n][1]]], 0.3, 1, 6), conc);
  }
  // 上层玻璃候船室（内缩）
  const gr = ringScale(ring, 0.88, c);
  const gSpec = { cols: 20, rows: 1, du: 2.2, dv: 6.5, glass: '#8fb6bd', mullion: '#eef0ee', mw: 1, sh: 0, lit: 0.9, litI: 0.9, litWarm: '#ffe6bc', litCool: '#ffffff', coolRatio: 0.6, roughness: 0.1, metalness: 0.4, seed: 81, vary: 0.03 }; const gmat = facadeMat(gSpec); const [gu, gv] = facadeTile(gSpec);
  K.add(ringWalls(gr, DECK + 2.2, ROOF - 0.4, { du: gu, dv: gv, v0: DECK }), gmat);
  // 微拱屋顶（横向），悬挑 1.5 m
  const sw = sweepRing(ring, [0, 0], [1, 0], [0, 1], 20, 10, 1.5);
  const rf = (x) => ROOF + 2.2 * Math.sin(Math.PI * Math.min(1, Math.max(0, (x - bb.minx + 1.5) / (bb.w + 3))));
  const shell = shellFromSections(sw, (x, z) => rf(x), 0.45);
  K.add([shell.top, shell.bottom, shell.rim], M.whitePanel);
  // 天台观景平台：玻璃栏板立柱 + 扶手
  const rail = ring.map(([x, z]) => [x, rf(x) + 1.1, z]); K.add(tubeGeom(rail, 0.06, 64, 5, true), M.steel);
  for (let i = 0; i < ring.length; i += 1) { const p = ring[i], q = ring[(i + 1) % ring.length]; const len = Math.hypot(q[0] - p[0], q[1] - p[1]); const n = Math.max(1, Math.round(len / 3)); for (let k = 0; k < n; k++) { const t = k / n; const x = lerp(p[0], q[0], t), z = lerp(p[1], q[1], t); K.add(cyl(x, z, 0.04, 0.04, rf(x), rf(x) + 1.1, 5), M.steel); } }
  // 夜间：檐下暖色灯带
  const glow = std({ color: 0x444444, emissive: 0xffe4b8, emissiveIntensity: 2.2 });
  for (let i = 0; i < ring.length; i += 2) { const p = ring[i]; K.add(new THREE.SphereGeometry(0.3, 8, 6).translate(lerp(p[0], c[0], 0.3), ROOF - 0.6, lerp(p[1], c[1], 0.3)), glow); }
  K.finish(grp);
  ctx.root.add(grp);
  ctx.register({
    key: 'wanchaipier', id: L.id, name: '湾仔码头', nameEn: 'Wan Chai Ferry Pier', year: '2014', levels: '2',
    desc: '湾仔码头位于会展中心旁，2014 年 8 月启用的两层码头建筑，柱间斜撑采用抽象的“石墙树”图案，开放式结构引入自然光，天台为公众观景平台；天星小轮在此经营往返尖沙咀的渡海航线。',
    group: grp, lines: [['航线', '湾仔 ↔ 尖沙咀（天星小轮）'], ['营运', '天星小轮有限公司']], focus: vec(c[0], 8, c[1]),
  });
  return 1;
}
