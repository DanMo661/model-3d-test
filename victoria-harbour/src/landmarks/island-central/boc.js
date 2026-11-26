// 中银大厦（Bank of China Tower）：正方形平面沿两条对角线分成四束三角柱体，北 17 层 / 西 30 层 / 东 52 层 / 南 72 层，
// 顶部玻璃尖顶 315 m，双桅杆至 367.4 m。立面为银白铝板与反光玻璃相间，结构 X 形斜撑外露，夜间以白光勾勒。
import * as THREE from 'three';
import { std } from '../../core/mats.js';
import { vec } from '../../core/landmark-api.js';
import { curtainTex, curtainMat, faceQuad, facePoly, tri, facadeBeam, mergeGeos, mesh, boxGeo, cylGeo, beacon, ringCenter, makeBeam } from './util.js';

const geoOf = (m) => { m.updateMatrix(); return m.geometry.clone().applyMatrix4(m.matrix); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildBOC(ctx) {
  const [L] = ctx.find('boc'); if (!L) return 0;
  const g = new THREE.Group(); g.name = 'boc'; ctx.root.add(g);
  const ring = L.r[0]; const O = ringCenter(ring); const g0 = L.g;
  let NE, SE, SW, NW;
  for (const p of ring) { const dx = p[0] - O[0], dz = p[1] - O[1]; if (dx >= 0 && dz < 0) NE = p; else if (dx < 0 && dz >= 0) SW = p; else if (dx >= 0) SE = p; else NW = p; }
  const Y = (h) => g0 + h;
  const FH = 4.15;                                                 // 层高（m）
  const baseH = 22;                                                // 基座（铝板 + 深色格窗）
  const hN = 17 * FH, hW = 30 * FH, hE = 52 * FH, hS = 72 * FH;    // 70.6 / 124.5 / 215.8 / 298.8
  const rise = 7 * FH;                                             // 截住的三角柱体覆以 7 层高的玻璃斜坡顶（向中心升起）
  const yTip = 315, mastTop = 367.4, mast2Top = 349;               // 玻璃尖顶 315 m；桅杆顶 367.4 m（副桅杆高度为估计值）
  const edges4 = [[NE, SE], [SE, SW], [SW, NW], [NW, NE]];

  // ---- 材质
  const texGlass = curtainTex({ w: 4, h: 4, ppm: 24, cell: [1.35, 1.35], glass: [112, 146, 176], glassVar: 16, frame: [222, 228, 234], frameW: 2.4, tile: true, lit: 0.05, litWarm: 0.6, seed: 11, glassRough: 0.08, glassMetal: 0.85, frameRough: 0.45, frameMetal: 0.15 });
  const matGlass = curtainMat(texGlass, { envMapIntensity: 1.5, tileM: [4, 4], litK: 0.9 });
  const texRoof = curtainTex({ w: 4, h: 4, ppm: 24, cell: [1.35, 1.35], glass: [150, 176, 198], glassVar: 14, frame: [228, 233, 238], frameW: 2.4, tile: true, seed: 12, glassRough: 0.12, glassMetal: 0.8 });
  const matRoof = curtainMat(texRoof, { envMapIntensity: 1.5, tileM: [4, 4] });
  const matWhite = std({ color: 0xeef1f4, roughness: 0.42, metalness: 0.28, emissive: 0xbfe8ff, emissiveIntensity: 2.6 });   // 铝板桁架：夜间亮白
  const matCol = std({ color: 0xe9edf1, roughness: 0.45, metalness: 0.25, emissive: 0x9fd4f0, emissiveIntensity: 1.2 });    // 角柱
  const matMast = std({ color: 0xf4f6f8, roughness: 0.4, metalness: 0.5, emissive: 0xd8ecff, emissiveIntensity: 1.6 });
  const faceW = Math.hypot(SE[0] - SW[0], SE[1] - SW[1]);
  const texBase = curtainTex({ w: faceW, h: baseH, ppm: 5, cell: [4.3, 7.6], glass: [30, 36, 44], glassVar: 8, frame: [206, 211, 218], frameW: 14, subGrid: [5, 4], subColor: [190, 196, 204], lit: 0.2, litWarm: 0.7, seed: 3,
    rows: [{ y0: 0, y1: 6.4, color: [26, 30, 36] }] });
  const matBase = curtainMat(texBase, { envMapIntensity: 0.8 });

  const white = [], col = [], faces = [], roofs = [];
  const addW = (m) => white.push(geoOf(m)), addC = (m) => col.push(geoOf(m));

  // ---- 基座 + 檐口
  for (const [a, b] of edges4) faces.push(faceQuad(a, b, O, g0 - 3, Y(baseH), { uScale: faceW, vScale: baseH, v0: g0 }));
  const baseGeo = mergeGeos(faces.splice(0));
  for (const [a, b] of edges4) addC(facadeBeam(a, Y(baseH - 0.6), b, Y(baseH - 0.6), O, 1.4, 1.4, matCol, 0.35));

  // ---- 四束三角柱体的立面：横带（belt）+ 层间 X 形斜撑
  const buildFace = (a, b, belts, xw = 1.5, bh = 2.0) => {
    faces.push(faceQuad(a, b, O, Y(baseH), Y(belts[belts.length - 1])));
    for (const h of belts) addW(facadeBeam(a, Y(h), b, Y(h), O, bh, 1.3, matWhite, 0.55));
    for (let i = 0; i + 1 < belts.length; i++) { addW(facadeBeam(a, Y(belts[i]), b, Y(belts[i + 1]), O, xw, 1.0, matWhite, 0.55)); addW(facadeBeam(a, Y(belts[i + 1]), b, Y(belts[i]), O, xw, 1.0, matWhite, 0.55)); }
  };
  buildFace(SW, SE, [baseH, 68, 114, 160, 206, 252, hS]);   // 南立面（最高）
  buildFace(SW, NW, [baseH, 68, hW]);                        // 西立面
  buildFace(NE, SE, [baseH, 68, 114, 160, hE]);              // 东立面
  buildFace(NW, NE, [baseH, hN], 1.3, 1.6);                  // 北立面（最矮）

  // ---- 斜坡玻璃顶（自外立面檐口向中心 O 升高 7 层）+ 两侧白色封边
  const roof = (a, b, h) => { roofs.push(tri([a[0], Y(h), a[1]], [b[0], Y(h), b[1]], [O[0], Y(h + rise), O[1]], [O[0], Y(h - 5), O[1]])); for (const p of [a, b]) addW(makeBeam(V(p[0], Y(h), p[1]), V(O[0], Y(h + rise), O[1]), 1.2, 1.2, matWhite)); };
  roof(NW, NE, hN); roof(SW, NW, hW); roof(NE, SE, hE);

  // ---- 暴露的对角面：南柱体在邻柱斜顶以上（SW–O、SE–O），东/西柱体在北斜顶以上（NE–O、NW–O）
  const diag = (cOut, cIn, hLow, hHigh) => [[cOut[0], cOut[1], Y(hLow)], [cIn[0], cIn[1], Y(hLow + rise)], [cIn[0], cIn[1], Y(hHigh + (hHigh < hS ? rise : 0))], [cOut[0], cOut[1], Y(hHigh)]];
  const insideOf = (a, b, sign) => { const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; const nx = -(b[1] - a[1]), nz = (b[0] - a[0]); const l = Math.hypot(nx, nz); return [mx + sign * nx / l * 6, mz + sign * nz / l * 6]; };
  const dSW = diag(SW, O, hW, hS), dSE = diag(SE, O, hE, hS), dNE = diag(NE, O, hN, hE), dNW = diag(NW, O, hN, hW);
  const insSW = insideOf(SW, O, 1), insSE = insideOf(SE, O, -1), insNE = insideOf(NE, O, -1), insNW = insideOf(NW, O, 1);   // 参考点取所属柱体内部
  for (const [d, ins] of [[dSW, insSW], [dSE, insSE], [dNE, insNE], [dNW, insNW]]) faces.push(facePoly(d, ins));
  // 对角面上的横带与 X 斜撑：c0 底外角, c1 底内角, c2 顶内角, c3 顶外角
  const braceDiag = (d, ins, belts) => {
    const [c0, c1, c2, c3] = d;
    for (const h of belts) addW(facadeBeam([c3[0], c3[1]], Y(h), [c2[0], c2[1]], Y(h), ins, 2.0, 1.3, matWhite, 0.55));
    let prev = [c0, c1];
    for (const h of belts) { addW(facadeBeam([prev[0][0], prev[0][1]], prev[0][2], [c2[0], c2[1]], Y(h), ins, 1.5, 1.0, matWhite, 0.55)); addW(facadeBeam([prev[1][0], prev[1][1]], prev[1][2], [c3[0], c3[1]], Y(h), ins, 1.5, 1.0, matWhite, 0.55)); prev = [[c3[0], c3[1], Y(h)], [c2[0], c2[1], Y(h)]]; }
    addW(makeBeam(V(c0[0], c0[2], c0[1]), V(c1[0], c1[2], c1[1]), 1.2, 1.2, matWhite, V(ins[0] - (c0[0] + c1[0]) / 2, 0, ins[1] - (c0[1] + c1[1]) / 2)));
  };
  braceDiag(dSW, insSW, [160, 206, 252, hS]); braceDiag(dSE, insSE, [252, hS]);
  for (const [d, ins] of [[dNE, insNE], [dNW, insNW]]) { const [c0, c1, c2, c3] = d; addW(facadeBeam([c0[0], c0[1]], c0[2], [c2[0], c2[1]], c2[2], ins, 1.5, 1.0, matWhite, 0.55)); addW(facadeBeam([c1[0], c1[1]], c1[2], [c3[0], c3[1]], c3[2], ins, 1.5, 1.0, matWhite, 0.55)); }

  // ---- 玻璃尖顶：顶点位于南立面中点向内约 5 m 处的正上方（315 m）
  const midS = [(SW[0] + SE[0]) / 2, (SW[1] + SE[1]) / 2]; const toO = [O[0] - midS[0], O[1] - midS[1]]; const lO = Math.hypot(toO[0], toO[1]); const uO = [toO[0] / lO, toO[1] / lO];
  const Q = [midS[0] + uO[0] * 5, midS[1] + uO[1] * 5]; const A = [Q[0], Y(yTip), Q[1]];
  const capIn = [O[0], Y(hS - 10), O[1]];
  faces.push(tri([SW[0], Y(hS), SW[1]], [SE[0], Y(hS), SE[1]], A, capIn), tri([SE[0], Y(hS), SE[1]], [O[0], Y(hS), O[1]], A, capIn), tri([O[0], Y(hS), O[1]], [SW[0], Y(hS), SW[1]], A, capIn));
  for (const p of [SW, SE, O]) addW(makeBeam(V(p[0], Y(hS), p[1]), V(...A), 1.1, 1.1, matWhite));

  // ---- 角柱与中心柱
  for (const [p, h] of [[SW, hS], [SE, hS], [NW, hW], [NE, hE]]) col.push(boxGeo(p[0], (Y(baseH) + Y(h)) / 2, p[1], 2.2, h - baseH, 2.2));
  col.push(boxGeo(O[0], (Y(hN + rise) + Y(hS)) / 2, O[1], 2.4, hS - hN - rise, 2.4));

  g.add(mesh(baseGeo, matBase));
  g.add(mesh(mergeGeos(faces), matGlass));
  g.add(mesh(mergeGeos(roofs), matRoof));
  g.add(mesh(mergeGeos(white), matWhite));
  g.add(mesh(mergeGeos(col), matCol));

  // ---- 桅杆支架（白色钢管框架）与双桅杆：框架位于尖顶南侧面之上，靠近顶点
  const dirS = [(SE[0] - SW[0]) / faceW, (SE[1] - SW[1]) / faceW];
  const Qf = [midS[0] + uO[0] * 3.2, midS[1] + uO[1] * 3.2];
  const fp = (t, s, y) => V(Qf[0] + dirS[0] * t + uO[0] * s, Y(y), Qf[1] + dirS[1] * t + uO[1] * s);
  const fr = [];
  for (const t of [-4, 4]) for (const s of [-2, 2]) fr.push(cylGeo(Qf[0] + dirS[0] * t + uO[0] * s, Qf[1] + dirS[1] * t + uO[1] * s, Y(yTip - 9), Y(yTip + 8), 0.45, 0.35, 6));
  for (const s of [-2, 2]) { fr.push(geoOf(makeBeam(fp(-4, s, yTip + 8), fp(4, s, yTip + 8), 0.6, 0.6, matWhite))); fr.push(geoOf(makeBeam(fp(-4, s, yTip + 8), fp(4, s, yTip - 1), 0.5, 0.5, matWhite))); fr.push(geoOf(makeBeam(fp(4, s, yTip + 8), fp(-4, s, yTip - 1), 0.5, 0.5, matWhite))); }
  for (const t of [-4, 4]) fr.push(geoOf(makeBeam(fp(t, -2, yTip + 8), fp(t, 2, yTip + 8), 0.6, 0.6, matWhite)));
  g.add(mesh(mergeGeos(fr), matWhite));
  const masts = [cylGeo(Qf[0], Qf[1], Y(yTip - 4), Y(mastTop), 1.0, 0.25, 8), cylGeo(Qf[0] + dirS[0] * 7, Qf[1] + dirS[1] * 7, Y(yTip - 4), Y(mast2Top), 0.8, 0.2, 8)];
  g.add(mesh(mergeGeos(masts), matMast));
  g.add(beacon(Qf[0], Y(mastTop) + 0.6, Qf[1], 1.0), beacon(Qf[0] + dirS[0] * 7, Y(mast2Top) + 0.5, Qf[1] + dirS[1] * 7, 0.8));

  ctx.register({ key: 'boc', id: L.id, name: '中银大厦', nameEn: 'Bank of China Tower', height: 315, year: '1989', levels: '72',
    desc: '香港中环花园道1号的银行总部大楼，由贝聿铭设计。正方形平面沿对角线分成四束高低不同的三角柱体，层层收分、如竹节节上升；外露的结构斜撑在立面上形成醒目的 X 形图案，夜间以白色灯带勾勒。',
    group: g, lines: [['设计师', '贝聿铭（I. M. Pei）'], ['桅杆顶高', '367.4 m'], ['地址', '中环花园道 1 号']], focus: vec(O[0], 170, O[1]) });
  return 1;
}
