// 其它机动船：新渡轮（新光/新超，三层普通渡轮）、天星维港游世星、水上的士、水警巡逻艇、拖船、趸船。
import * as THREE from 'three';
import { std, paint } from '../core/mats.js';
import { hullLoft, stations, band, Parts, box, cyl, torus, plane, strut, loftClosed, slab, M, navLights, makeWake, decal, lightSphere } from './lib.js';

const houseMat = M.white;
// 矩形剖面上层建筑（沿 x 放样，宽随 wFn）
function deckhouse(xs, wFn, y0, y1) { return loftClosed(xs, (x) => { const w = Math.max(0.05, wFn(x)); return [[y0, -w], [y1, -w], [y1, w], [y0, w]]; }); }
// 窗带：深色玻璃 + 周期性窗柱
function windows(P, xs, wFn, y0, y1, frameMat, glassMat, pitch = 1.6) {
  P.add(glassMat, band(xs, (x) => Math.max(0.03, wFn(x) - 0.02), y0, y1));
  P.add(frameMat, band(xs, (x) => Math.max(0.04, wFn(x)), y0 - 0.12, y0)); P.add(frameMat, band(xs, (x) => Math.max(0.04, wFn(x)), y1, y1 + 0.12));
  for (let x = xs[0] + pitch; x < xs[xs.length - 1]; x += pitch) for (const s of [1, -1]) P.add(frameMat, box(0.12, y1 - y0, 0.08), { p: [x, (y0 + y1) / 2, s * Math.max(0.04, wFn(x))] });
}
// 单头单体船体：尖艉方艉
function singleHull({ L, B, DRAFT, xm, sternF = 0.62, bowPow = 2.4, yTop = () => 1.7, yKeelRise = 10, rake = 2.2, split = null }) {
  const HB = B / 2;
  const hb = (x) => { const s = Math.min(1, Math.max(0, (Math.abs(x) - xm) / (L / 2 - xm))); return HB * (x >= 0 ? Math.pow(Math.max(0, 1 - Math.pow(s, bowPow)), 0.5) : sternF + (1 - sternF) * Math.pow(Math.max(0, 1 - s * s), 0.6)); };
  const yKeel = (x) => { const s = Math.min(1, Math.max(0, (x - yKeelRise) / (L / 2 - yKeelRise))); return -DRAFT * (1 - s * s); };
  const PROF = split ? [[0, 0], [0.1, 0.6], [0.3, 0.88], [split, 0.965], [1, 1]] : [[0, 0], [0.1, 0.6], [0.3, 0.88], [1, 1]];
  const xs = stations(L, xm, 1.4, 9);
  return { xs, hb, yKeel, yTop, lofts: split ? [hullLoft({ L, hb, yKeel, yTop, profile: PROF.slice(0, 4), stations: xs, rake, xm, cap: false, transom: true }), hullLoft({ L, hb, yKeel: (x) => yKeel(x) + split * (yTop(x) - yKeel(x)), yTop, profile: [PROF[3], PROF[4]], stations: xs, rake, xm, cap: false, transom: true })] : [hullLoft({ L, hb, yKeel, yTop, profile: PROF, stations: xs, rake, xm, transom: true })] };
}

/* ---------------------------------------------------------------- 新渡轮 三层普通渡轮（新光/新超） */
export function buildSunFerry(nameCn) {
  const L = 40, B = 10; const group = new THREE.Group(); group.name = 'sunferry-' + nameCn; const P = new Parts();
  const H = singleHull({ L, B, DRAFT: 2.0, xm: 12, sternF: 0.62, bowPow: 2.4, yTop: (x) => 1.7 + (x > 8 ? 0.9 * Math.pow((x - 8) / 12, 2) : 0), split: 0.54 });
  const { xs, hb, yTop } = H; const blue = std({ color: 0x1e4e9a, roughness: 0.55 }), navy = std({ color: 0x0e2a5a, roughness: 0.6 });
  P.add(navy, H.lofts[0]); P.add(M.white, H.lofts[1]);
  P.add(blue, band(xs, (x) => hb(x) + 0.01, 1.2, 1.62));                       // 舷侧蓝带
  P.add(M.white, slab([...xs.map((x) => [x, hb(x)]), ...xs.slice().reverse().map((x) => [x, -hb(x)])], 1.72));
  const d1 = xs.filter((x) => x >= -17.2 && x <= 16.6), d2 = xs.filter((x) => x >= -16.2 && x <= 15.6), d3 = xs.filter((x) => x >= -12.6 && x <= 12.2);
  const w1 = (x) => hb(x) - 0.4, w2 = (x) => hb(x) - 0.95, w3 = (x) => hb(x) - 1.7;
  P.add(houseMat, deckhouse(d1, w1, 1.72, 4.3)); windows(P, d1, w1, 2.55, 3.5, blue, M.glass, 1.6);
  P.add(M.white, slab([...d1.map((x) => [x, w1(x) + 0.3]), ...d1.slice().reverse().map((x) => [x, -w1(x) - 0.3])], 4.3));
  P.add(houseMat, deckhouse(d2, w2, 4.3, 6.9)); windows(P, d2, w2, 5.15, 6.1, blue, M.glass, 1.6);
  P.add(M.white, slab([...d2.map((x) => [x, w2(x) + 0.3]), ...d2.slice().reverse().map((x) => [x, -w2(x) - 0.3])], 6.9));
  P.add(houseMat, deckhouse(d3, w3, 6.9, 9.4)); windows(P, d3, w3, 7.65, 8.6, blue, M.glassCool, 1.5);
  P.add(M.white, slab([...d3.map((x) => [x, w3(x) + 0.25]), ...d3.slice().reverse().map((x) => [x, -w3(x) - 0.25])], 9.4));
  // 驾驶室（顶部前部）+ 窗
  P.add(houseMat, box(6.5, 2.4, 8.0), { p: [10.2, 10.6, 0] }); P.add(M.glassCool, box(6.6, 1.0, 7.6), { p: [10.2, 11.0, 0] }); P.add(M.white, box(6.9, 0.2, 8.4), { p: [10.2, 11.9, 0] });
  // 烟囱（蓝底白带）与排气
  P.add(blue, box(2.2, 3.0, 1.6), { p: [-7.5, 10.9, 0] }); P.add(M.white, box(2.24, 0.5, 1.64), { p: [-7.5, 12.1, 0] }); P.add(M.black, box(2.1, 0.2, 1.5), { p: [-7.5, 12.45, 0] });
  // 桅杆、雷达
  P.add(M.steel, cyl(0.08, 0.14, 4.2, 8), { p: [10.2, 13.8 + 0.6, 0] }); P.add(M.steel, box(0.2, 0.15, 3.2), { p: [10.2, 14.6, 0] }); P.add(M.darkSteel, box(0.4, 0.3, 0.4), { p: [10.2, 15.3, 0] });
  // 艏旗杆、艉部开敞甲板长凳、轮胎
  P.add(M.steel, cyl(0.05, 0.09, 4.0, 8), { p: [17.6, 2.6 + 2.0, 0] });
  for (const y of [1.8, 4.4]) for (const s of [1, -1]) { P.add(M.wood, box(2.0, 0.08, 0.5), { p: [-18.4, y + 0.45, s * 1.6] }); P.add(M.wood, box(0.08, 0.5, 0.5), { p: [-19.3, y + 0.7, s * 1.6] }); }
  for (const s of [1, -1]) for (let x = -15; x <= 15.1; x += 3.0) P.add(M.tire, torus(0.36, 0.11, 5, 12), { p: [x, 1.0, s * (hb(x) + 0.12)], r: [0, Math.PI / 2, 0] });
  // 船名与公司名
  for (const s of [1, -1]) { P.add(decal('新渡輪', { w: 512, h: 160, color: '#ffffff', size: 120, cn: true }), plane(3.2, 1.0), { p: [9.5, 2.6, s * (w1(9.5) + 0.06)], r: [0, s > 0 ? 0 : Math.PI, 0] }); P.add(decal('SUN FERRY', { w: 512, h: 96, color: '#1e4e9a', size: 60 }), plane(3.2, 0.6), { p: [12.6, 0.95, s * (hb(12.6) + 0.03)], r: [0, s > 0 ? 0 : Math.PI, 0] }); }
  for (const m of P.build(true)) group.add(m);
  const nav = navLights({ red: [[10.5, 10.2, 4.2]], green: [[10.5, 10.2, -4.2]], white: [[10.2, 16.1, 0]], stern: [[-19.95, 2.8, 0]] }); group.add(nav.group);
  const wake = makeWake(11, 60, L / 2 - 2); group.add(wake.mesh);
  return { group, nav, wake, L, B };
}

/* ---------------------------------------------------------------- 天星维港游 世星 World Star（1989 年，46 m × 9.3 m） */
export function buildWorldStar() {
  const L = 46, B = 9.3; const group = new THREE.Group(); group.name = 'world-star'; const P = new Parts();
  const H = singleHull({ L, B, DRAFT: 2.0, xm: 14, sternF: 0.7, bowPow: 1.9, yTop: () => 2.2, split: 0.52 });
  const { xs, hb } = H; const green = paint(0x14573d);
  P.add(std({ color: 0x0c1f33, roughness: 0.6 }), H.lofts[0]); P.add(M.white, H.lofts[1]);
  P.add(green, band(xs, (x) => hb(x) + 0.01, 1.62, 2.12));
  P.add(M.white, slab([...xs.map((x) => [x, hb(x)]), ...xs.slice().reverse().map((x) => [x, -hb(x)])], 2.22));
  const d1 = xs.filter((x) => x >= -20 && x <= 19.5), d2 = xs.filter((x) => x >= -18.6 && x <= 17.8);
  const w1 = (x) => hb(x) - 0.45, w2 = (x) => hb(x) - 1.0;
  P.add(houseMat, deckhouse(d1, w1, 2.22, 5.0)); windows(P, d1, w1, 3.25, 4.6, M.white, M.glass, 1.5);
  P.add(M.white, slab([...d1.map((x) => [x, w1(x) + 0.35]), ...d1.slice().reverse().map((x) => [x, -w1(x) - 0.35])], 5.0));
  P.add(houseMat, deckhouse(d2, w2, 5.0, 7.8)); windows(P, d2, w2, 5.95, 7.3, M.white, M.glass, 1.5);
  P.add(M.white, slab([...d2.map((x) => [x, w2(x) + 0.4]), ...d2.slice().reverse().map((x) => [x, -w2(x) - 0.4])], 7.8));
  // 阳光甲板栏杆
  for (const s of [1, -1]) { P.add(M.white, box(36, 0.05, 0.05), { p: [-0.4, 8.85, s * 3.95] }); for (let x = -18; x <= 17.5; x += 2.3) P.add(M.white, box(0.05, 1.05, 0.05), { p: [x, 8.33, s * 3.95] }); }
  // 驾驶室（顶部前部，四周玻璃）
  P.add(houseMat, box(7.0, 2.4, 8.4), { p: [13.0, 9.0, 0] }); P.add(M.glassCool, box(7.1, 1.0, 8.0), { p: [13.0, 9.4, 0] }); P.add(M.white, box(7.5, 0.2, 8.8), { p: [13.0, 10.3, 0] });
  // 装饰性烟囱（奶白、黑顶，星）
  P.add(M.cream, cyl(1.4, 1.4, 2.6, 20), { p: [-9, 7.8 + 1.3, 0], s: [1, 1, 0.68] }); P.add(M.black, cyl(1.41, 1.41, 0.4, 20), { p: [-9, 10.2, 0], s: [1, 1, 0.68] });
  P.add(M.steel, cyl(0.07, 0.12, 3.4, 8), { p: [13, 10.4 + 1.7, 0] }); P.add(M.steel, box(0.18, 0.14, 2.6), { p: [13, 12.4, 0] });
  // 艉部开敞甲板座椅与遮阳棚
  P.add(M.white, box(3.0, 0.08, 7.4), { p: [-21.3, 2.26, 0] }); for (const s of [1, -1]) { P.add(M.wood, box(2.2, 0.08, 0.5), { p: [-21.4, 2.7, s * 1.8] }); }
  for (const m of P.build(true)) group.add(m);
  for (const s of [1, -1]) { const d = decal('WORLD STAR 世星', { w: 1024, h: 128, color: '#14573d', size: 76, cn: true }); const m = new THREE.Mesh(plane(4.2, 0.525), d); m.position.set(11.5, 1.35, s * (hb(11.5) + 0.03)); if (s < 0) m.rotation.y = Math.PI; group.add(m); }
  const nav = navLights({ red: [[13, 8.8, 4.3]], green: [[13, 8.8, -4.3]], white: [[13, 12.8, 0]], stern: [[-22.95, 3.1, 0]] }); group.add(nav.group);
  const wake = makeWake(10, 60, L / 2 - 2); group.add(wake.mesh);
  return { group, nav, wake, L, B };
}
