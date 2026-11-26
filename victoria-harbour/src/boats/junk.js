// 中式帆船：张保仔号（Aqua Luna，2006 年，28 m，红帆红身）与鸭灵号（Dukling，1955 年澳门建造，约 70 ft，米色帆黑身）。
import * as THREE from 'three';
import { std, paint } from '../core/mats.js';
import { hullLoft, stations, band, Parts, box, cyl, torus, plane, strut, slab, M, navLights, makeWake, decal, lightSphere } from './lib.js';

function sailTexture(base, line) {
  const w = 256, h = 512; const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  // 帆布纹理
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${(Math.random() * 0.06).toFixed(3)})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 6); }
  g.fillStyle = line; for (let i = 0; i <= 7; i++) g.fillRect(0, (i / 7) * h - 3, w, 6);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// 帆面：u 从桅杆侧到后缘，v 自下而上；宽随高度收缩，向右舷鼓风
function sailGeom(w, h, billow = 0.7) {
  const g = new THREE.PlaneGeometry(1, 1, 8, 8); const p = g.attributes.position; const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const u = uv.getX(i), v = uv.getY(i); p.setXYZ(i, -u * w * (1 - 0.42 * Math.pow(v, 1.6)), v * h, billow * Math.sin(Math.PI * u) * (0.35 + 0.65 * v)); }
  g.computeVertexNormals(); return g;
}
export function buildJunk(kind) {
  const aqua = kind === 'aqua';
  const L = aqua ? 28 : 21.3, B = aqua ? 7.2 : 6.2, HB = B / 2, DRAFT = 1.35;
  const hullCol = aqua ? 0x3c1c11 : 0x16120f, bottomCol = aqua ? 0xc3542a : 0x6e2b1b, sailCol = aqua ? '#a41f18' : '#cdb98f', sailLine = aqua ? '#3a0e0a' : '#6a5a40';
  const fenderCol = aqua ? 0xb3241c : 0x2a1a12, canopyCol = aqua ? 0xd9c59c : 0xe9e4d6;
  const group = new THREE.Group(); group.name = 'junk-' + kind;
  const yTop = (x) => 1.45 + 2.5 * Math.pow(Math.abs(x) / (L / 2), 2.3);
  const hb = (x) => { const s = Math.min(1, Math.max(0, (Math.abs(x) - 3.5) / (L / 2 - 3.5))); const f = x >= 0 ? Math.pow(1 - Math.pow(s, 2.6), 0.5) : Math.pow(1 - Math.pow(s, 3.2), 0.38); return HB * f; };
  const yKeel = (x) => { const s = Math.min(1, Math.max(0, (Math.abs(x) - 4) / (L / 2 - 4))); return -DRAFT * (1 - Math.pow(s, 2.2)); };
  const PROF = [[0, 0], [0.14, 0.8], [0.48, 0.92], [1, 1]];
  const xs = stations(L, 3.5, 0.9, 9);
  const P = new Parts();
  const hullMat = std({ color: hullCol, roughness: 0.45, metalness: 0.08 }), bottomMat = std({ color: bottomCol, roughness: 0.7 });
  P.add(bottomMat, hullLoft({ L, hb, yKeel, yTop, profile: PROF.slice(0, 3), stations: xs, rake: 2.2, xm: 2, cap: false }));
  P.add(hullMat, hullLoft({ L, hb, yKeel: (x) => yKeel(x) + 0.48 * (yTop(x) - yKeel(x)), yTop, profile: [[0, 0.92], [1, 1]], stations: xs, rake: 2.2, xm: 2, cap: false }));
  // 木质甲板（随舷弧）
  const deck = hullLoft({ L, hb: (x) => hb(x) * 0.98, yKeel: yTop, yTop, profile: [[0, 1]], stations: xs, rake: 2.2, xm: 2, cap: true }); P.add(M.wood, deck);
  // 舷侧红色/棕色防撞靠把
  const fenderMat = std({ color: fenderCol, roughness: 0.8 });
  for (const s of [1, -1]) for (let x = -9; x <= 9.01; x += 1.5) P.add(fenderMat, cyl(0.26, 0.3, 0.9, 8), { p: [x * (L / 28), 0.25, s * (hb(x * (L / 28)) + 0.2)] });
  // 船楼（深色木墙 + 窗带 + 中式弧形瓦顶）
  const dh = { x0: -4.6, x1: 3.6, w: 5.0 }; const dhLen = dh.x1 - dh.x0, dhCx = (dh.x0 + dh.x1) / 2;
  P.add(M.darkWood, box(dhLen, 2.2, dh.w), { p: [dhCx, 1.45 + 1.1, 0] });
  P.add(M.glass, band([dh.x0 + 0.2, dh.x1 - 0.2], () => dh.w / 2 + 0.01, 2.35, 3.0));
  P.add(M.darkWood, box(dhLen + 0.2, 0.12, dh.w + 0.2), { p: [dhCx, 3.0, 0] });
  const roof = new THREE.CylinderGeometry(3.4, 3.4, dhLen + 1.2, 14, 1, true, Math.PI * 0.18, Math.PI * 0.64); P.add(std({ color: 0x2c2c2c, roughness: 0.8 }), roof, { p: [dhCx, 3.25, 0], r: [0, 0, Math.PI / 2], s: [0.42, 1, 1] });
  P.add(M.darkWood, box(dhLen + 1.4, 0.18, 0.3), { p: [dhCx, 4.6, 0] });
  // 后甲板凉棚（帆布）与长凳
  const cp = { x0: aqua ? -13.2 : -10.2, x1: -5.4, w: 5.6 }; const cpLen = cp.x1 - cp.x0, cpCx = (cp.x0 + cp.x1) / 2;
  P.add(std({ color: canopyCol, roughness: 0.95, side: THREE.DoubleSide }), box(cpLen, 0.06, cp.w), { p: [cpCx, 3.35, 0], r: [0, 0, 0.03] });
  for (const x of [cp.x0 + 0.15, cpCx, cp.x1 - 0.15]) for (const s of [1, -1]) P.add(M.darkWood, box(0.14, 1.9, 0.14), { p: [x, 2.4, s * (cp.w / 2 - 0.15)] });
  for (const s of [1, -1]) { P.add(M.wood, box(cpLen - 0.8, 0.08, 0.5), { p: [cpCx, 1.95, s * 1.9] }); P.add(M.wood, box(cpLen - 0.8, 0.5, 0.06), { p: [cpCx, 2.2, s * 2.15] }); }
  // 船首甲板：绞盘/舱盖、船眼
  P.add(M.darkWood, box(1.4, 0.8, 1.6), { p: [aqua ? 7.5 : 5.8, 1.9, 0] });
  const eyeX = aqua ? 11.2 : 8.6; for (const s of [1, -1]) { P.add(M.white, cyl(0.36, 0.36, 0.04, 14), { p: [eyeX, 2.55, s * (hb(eyeX) + 0.02)], r: [Math.PI / 2, 0, 0] }); P.add(M.black, cyl(0.16, 0.16, 0.05, 10), { p: [eyeX, 2.55, s * (hb(eyeX) + 0.035)], r: [Math.PI / 2, 0, 0] }); }
  // 桅杆（略后倾）与帆
  const mastMat = std({ color: 0x2a1a10, roughness: 0.8 });
  const masts = aqua ? [{ x: 8.2, h: 17.5, w: 7.4, sh: 10.5, y0: 5.8 }, { x: -0.8, h: 21.5, w: 12.2, sh: 13.2, y0: 7.6 }, { x: -8.6, h: 16.5, w: 6.4, sh: 9.4, y0: 5.8 }]
                    : [{ x: 6.2, h: 13.5, w: 5.4, sh: 7.6, y0: 4.8 }, { x: -0.6, h: 16.5, w: 8.8, sh: 9.8, y0: 6.0 }, { x: -6.6, h: 12.5, w: 4.6, sh: 6.8, y0: 4.8 }];
  const sailTex = sailTexture(sailCol, sailLine);
  const sailMat = std({ map: sailTex, color: 0xffffff, side: THREE.DoubleSide, roughness: 0.92, emissive: aqua ? 0xff3a24 : 0xffd9a8, emissiveIntensity: aqua ? 0.42 : 0.28 });
  sailMat.emissiveMap = sailTex;
  const mastTops = [];
  for (const m of masts) {
    P.add(mastMat, cyl(0.12, 0.3, m.h, 8), { p: [m.x - 0.08 * m.h * 0.5, m.h / 2 + 1.4, 0], r: [0, 0, 0.08] });
    P.add(sailMat, sailGeom(m.w, m.sh), { p: [m.x - 0.08 * (m.y0 + m.sh / 2) - 0.35, m.y0, 0], r: [0, 0, 0.08] });
    for (let i = 0; i <= 7; i++) { const v = i / 7; const ww = m.w * (1 - 0.42 * Math.pow(v, 1.6)); P.add(mastMat, cyl(0.05, 0.05, 1.0, 5), { p: [m.x - ww - 0.85 - 0.08 * (m.y0 + v * m.sh), m.y0 + v * m.sh, 0], r: [0, 0, Math.PI / 2] }); }
    mastTops.push([m.x - 0.08 * m.h, m.h + 1.4, 0]);
    // 支索
    P.add(M.rope, strut([m.x - 0.08 * m.h, m.h + 1.2, 0], [L / 2 * 0.92, yTop(L / 2 * 0.92) + 0.3, 0], 0.02));
    P.add(M.rope, strut([m.x - 0.08 * m.h, m.h + 1.2, 0], [-L / 2 * 0.9, yTop(-L / 2 * 0.9) + 0.3, 0], 0.02));
    for (const s of [1, -1]) P.add(M.rope, strut([m.x - 0.08 * m.h, m.h * 0.9 + 1.4, 0], [m.x - 1.5, yTop(m.x - 1.5) + 0.2, s * (hb(m.x - 1.5) - 0.3)], 0.018));
  }
  // 张保仔号桅顶黄旗
  if (aqua) { P.add(std({ color: 0xf2cf1f, roughness: 0.9, side: THREE.DoubleSide }), plane(1.5, 1.0), { p: [masts[1].x - 0.08 * masts[1].h + 0.75, masts[1].h + 0.9, 0], r: [0, Math.PI / 2, 0] });
    P.add(decal('張保仔', { w: 512, h: 128, color: '#3b2a00', size: 96, cn: true }), plane(1.3, 0.33), { p: [masts[1].x - 0.08 * masts[1].h + 0.75, masts[1].h + 0.9, 0.01], r: [0, Math.PI / 2, 0] }); }
  // 船名（两舷船首）
  const nameEn = aqua ? 'AQUA LUNA  張保仔' : 'DUKLING  鴨靈號';
  for (const s of [1, -1]) P.add(decal(nameEn, { w: 1024, h: 128, color: '#f3efe4', size: 78, cn: true }), plane(3.4, 0.425), { p: [aqua ? 9.2 : 7.0, 1.75, s * (hb(aqua ? 9.2 : 7.0) + 0.03)], r: [0, s > 0 ? 0 : Math.PI, 0] });
  // 夜间：红灯笼（檐下）与甲板暖光
  const lantern = std({ color: 0xff4a30, emissive: 0xff2a14, emissiveIntensity: 2.6 });
  for (const s of [1, -1]) for (let x = cp.x0 + 0.6; x <= cp.x1 - 0.5; x += 1.3) P.add(lantern, lightSphere(0.17), { p: [x, 3.15, s * (cp.w / 2 - 0.1)] });
  for (const s of [1, -1]) for (let x = dh.x0 + 0.6; x <= dh.x1 - 0.5; x += 1.4) P.add(lantern, lightSphere(0.15), { p: [x, 3.25, s * (dh.w / 2 + 0.2)] });
  P.add(M.warmSoft, box(cpLen - 0.4, 0.03, cp.w - 0.3), { p: [cpCx, 3.3, 0] });
  for (const m of P.build(true)) group.add(m);
  const nav = navLights({ red: [[dh.x1 + 0.3, 3.3, dh.w / 2 + 0.3]], green: [[dh.x1 + 0.3, 3.3, -dh.w / 2 - 0.3]], white: [[mastTops[0][0], mastTops[0][1] + 0.15, 0]], stern: [[-L / 2 * 0.93, yTop(-L / 2 * 0.93) + 1.0, 0]] });
  group.add(nav.group);
  const wake = makeWake(6, 30, L / 2 - 1); group.add(wake.mesh);
  return { group, nav, wake, L, B };
}
