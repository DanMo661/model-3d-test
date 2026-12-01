// 汇丰总行大厦（HSBC Main Building）：底部架空的钢结构悬挂楼层，屋顶两排共八根桅杆式钢柱与横向桁架，阶梯状剖面。
import { std } from '../../core/mats.js';
import { curtainTex, curtainMat, loft, capGeometry, mesh, mergeGeos, boxGeo, cylGeo, beacon, makeBeam, simplifyRing, perimeter } from './util.js';

export function buildHSBC(ctx) {
  const [L] = ctx.find('hsbc'); if (!L) return 0;
  const T = ctx.THREE; const g = new T.Group(); g.name = 'hsbc'; ctx.root.add(g);
  const ring = simplifyRing(L.r[0], 3); const g0 = L.g, H = 178.8;
  // 长轴（北立面方向）与进深方向
  let best = null;
  for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!best || l > best.l) best = { a, b, l }; }
  const u = [(best.b[0] - best.a[0]) / best.l, (best.b[1] - best.a[1]) / best.l];            // 沿长边（东→西向为 -u）
  // 进深方向：指向环内部
  const mid = [(best.a[0] + best.b[0]) / 2, (best.a[1] + best.b[1]) / 2];
  let cx = 0, cz = 0; for (const p of ring) { cx += p[0]; cz += p[1]; } cx /= ring.length; cz /= ring.length;
  let v = [-u[1], u[0]]; if (v[0] * (cx - mid[0]) + v[1] * (cz - mid[1]) < 0) v = [-v[0], -v[1]];
  // 另一边长（进深）
  let D = 1e9; for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (Math.abs(l - best.l) > 2) D = Math.min(D, l); }
  const Lw = best.l, P = (s, t, y) => [mid[0] + u[0] * s + v[0] * t, y, mid[1] + u[1] * s + v[1] * t];
  const C = [mid[0] + v[0] * D / 2, mid[1] + v[1] * D / 2];

  // ---- 材质
  const tex = curtainTex({ w: 24, h: 24, ppm: 4, cell: [1.6, 3.6], glass: [118, 136, 140], glassVar: 10, frame: [196, 202, 206], frameW: 2.4, spandrel: { f: 0.3, color: [176, 184, 190] }, lit: 0.38, litWarm: 0.6, litRows: 0.25, seed: 71, tile: true, glassRough: 0.1, glassMetal: 0.8, frameRough: 0.45, frameMetal: 0.3 });
  const matGlass = curtainMat(tex, { envMapIntensity: 1.3, tileM: [24, 24] });
  const matSteel = std({ color: 0xaab2b8, roughness: 0.45, metalness: 0.7, emissive: 0x8fa4b8, emissiveIntensity: 0.55 });
  const matDark = std({ color: 0x5c6268, roughness: 0.8, metalness: 0.2 });
  const matEquip = std({ color: 0xc9ced3, roughness: 0.7, metalness: 0.2 });

  // ---- 楼体：沿长轴 5 段阶梯（两端低、中间高），底部 12 m 架空
  const base = g0 + 12;
  const fr = [0, 0.12, 0.37, 0.63, 0.88, 1], hts = [124, 140, 152, 140, 124];
  const body = [];
  for (let k = 0; k < 5; k++) {
    const s0 = (fr[k] - 0.5) * Lw, s1 = (fr[k + 1] - 0.5) * Lw;
    const rect = [[P(s0, 0)[0], P(s0, 0)[2]], [P(s1, 0)[0], P(s1, 0)[2]], [P(s1, D)[0], P(s1, D)[2]], [P(s0, D)[0], P(s0, D)[2]]];
    body.push(loft(rect, [{ y: base }, { y: g0 + hts[k] }]));
    body.push(capGeometry(rect, g0 + hts[k]));
  }
  // 架空层底板（朝下）与楼底
  const foot = [[P(-Lw / 2, 0)[0], P(-Lw / 2, 0)[2]], [P(Lw / 2, 0)[0], P(Lw / 2, 0)[2]], [P(Lw / 2, D)[0], P(Lw / 2, D)[2]], [P(-Lw / 2, D)[0], P(-Lw / 2, D)[2]]];
  g.add(mesh(mergeGeos(body), matGlass));
  g.add(mesh(capGeometry(foot, base, 1, null, true), matDark));
  g.add(mesh(mergeGeos([boxGeo(C[0], base - 0.6, C[1], Lw * 0.96, 1.2, D * 0.96, Math.atan2(-u[1], u[0]))]), matDark));

  // ---- 八根桅杆式钢柱（两排×四根）+ 顶部横向桁架 + 斜撑
  const masts = [], beams = [];
  const yTopMast = g0 + H, yTruss = g0 + 160;
  for (const f of [0.12, 0.37, 0.63, 0.88]) {
    const s = (f - 0.5) * Lw;
    const pn = P(s, 2.2, 0), ps = P(s, D - 2.2, 0);
    masts.push(cylGeo(pn[0], pn[2], g0 - 1, yTopMast, 1.5, 0.6, 10), cylGeo(ps[0], ps[2], g0 - 1, yTopMast, 1.5, 0.6, 10));
    // 横向桁架：南北向贯通并向两侧悬挑 7 m
    const a = P(s, -7, yTruss), b = P(s, D + 7, yTruss);
    beams.push(geoOf(makeBeam(new T.Vector3(...a), new T.Vector3(...b), 2.4, 3.0, matSteel)));
    // 桅杆顶到桁架悬挑端的斜撑
    for (const e of [a, b]) { const m = e === a ? pn : ps; beams.push(geoOf(makeBeam(new T.Vector3(m[0], yTopMast - 1, m[2]), new T.Vector3(e[0], yTruss + 1.5, e[2]), 0.7, 0.7, matSteel))); }
    // 悬挑端吊杆（落地到架空层顶）
    for (const e of [a, b]) beams.push(boxGeo(e[0], (base + yTruss) / 2, e[2], 0.9, yTruss - base, 0.9, Math.atan2(-u[1], u[0])));
    // 柱脚（广场上的柱墩）
    for (const m of [pn, ps]) beams.push(boxGeo(m[0], g0 + 1.2, m[2], 4.5, 2.4, 4.5, Math.atan2(-u[1], u[0])));
  }
  // 屋顶设备与两台“炮台”式吊车
  beams.push(boxGeo(C[0], g0 + 152 + 3.5, C[1], 22, 7, 18, Math.atan2(-u[1], u[0])));
  const cranes = [];
  for (const s of [-9, 9]) { const p = P(s, D * 0.5, 0); cranes.push(cylGeo(p[0], p[2], g0 + 152 + 7, g0 + 152 + 10, 1.6, 1.6, 8)); const q = P(s + 5, D * 0.5, 0); cranes.push(geoOf(makeBeam(new T.Vector3(p[0], g0 + 152 + 9.5, p[2]), new T.Vector3(q[0], g0 + 152 + 13, q[2]), 1.2, 1.2, matDark))); }
  g.add(mesh(mergeGeos(masts), matSteel));
  g.add(mesh(mergeGeos(beams), matSteel));
  g.add(mesh(mergeGeos(cranes), matEquip));
  for (const f of [0.12, 0.88]) { const p = P((f - 0.5) * Lw, 2.2, 0), q = P((f - 0.5) * Lw, D - 2.2, 0); g.add(beacon(p[0], yTopMast + 0.8, p[2], 0.9), beacon(q[0], yTopMast + 0.8, q[2], 0.9)); }

  ctx.register({ key: 'hsbc', id: L.id, name: '汇丰总行大厦', nameEn: 'HSBC Main Building', height: 178.8, year: '1985', levels: '43',
    desc: '香港上海汇丰银行有限公司总部，位于中环皇后大道中1号，由诺曼·福斯特设计、奥雅纳结构设计，1985 年落成。建筑以八根外露的钢柱吊挂楼层、底部架空成公共广场，屋顶两排共八根桅杆式钢柱与横向桁架是其最具辨识度的特征。',
    group: g, lines: [['建筑师', 'Norman Foster（诺曼·福斯特）'], ['结构工程师', 'Ove Arup & Partners（奥雅纳）'], ['地址', '中环皇后大道中 1 号']] });
  return 1;
}
const geoOf = (m) => { m.updateMatrix(); return m.geometry.clone().applyMatrix4(m.matrix); };
