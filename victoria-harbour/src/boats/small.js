// 小型船只：水上的士（哗啦哗啦）、水警巡逻艇、拖船、趸船。
import * as THREE from 'three';
import { std, paint } from '../core/mats.js';
import { hullLoft, stations, band, Parts, box, cyl, torus, plane, strut, slab, M, navLights, makeWake, decal, lightSphere, NL } from './lib.js';

/* ---------------------------------------------------------------- 水上的士（哗啦哗啦，约 11 m） */
export function buildWaterTaxi() {
  const L = 11, B = 3.3; const group = new THREE.Group(); group.name = 'water-taxi'; const P = new Parts();
  const HB = B / 2; const hb = (x) => { const s = Math.min(1, Math.max(0, (Math.abs(x) - 3) / (L / 2 - 3))); return HB * (x >= 0 ? Math.pow(1 - s * s, 0.55) : 0.75 + 0.25 * Math.pow(1 - s * s, 0.5)); };
  const yKeel = (x) => { const s = Math.min(1, Math.max(0, (x - 2) / (L / 2 - 2))); return -0.75 * (1 - s * s); };
  const xs = stations(L, 3, 0.6, 7); const PROF = [[0, 0], [0.18, 0.72], [0.5, 0.9], [1, 1]];
  const blue = paint(0x1f4f9c);
  P.add(std({ color: 0x6b1f16, roughness: 0.7 }), hullLoft({ L, hb, yKeel, yTop: () => 0.85, profile: PROF.slice(0, 3), stations: xs, rake: 0.6, xm: 2, cap: false }));
  P.add(blue, hullLoft({ L, hb, yKeel: (x) => yKeel(x) + 0.5 * (0.85 - yKeel(x)), yTop: () => 0.85, profile: [[0, 0.9], [1, 1]], stations: xs, rake: 0.6, xm: 2, cap: false, transom: true }));
  P.add(M.wood, slab([...xs.map((x) => [x, hb(x) * 0.97]), ...xs.slice().reverse().map((x) => [x, -hb(x) * 0.97])], 0.85));
  // 驾驶室（白色、深窗、蓝顶）
  P.add(M.white, box(3.6, 1.8, 2.6), { p: [2.0, 1.75, 0] }); P.add(M.glass, box(3.7, 0.7, 2.3), { p: [2.0, 2.1, 0] }); P.add(blue, box(4.0, 0.12, 2.9), { p: [2.0, 2.7, 0] });
  // 后舱客座凉棚与长凳
  P.add(M.white, box(4.2, 0.06, 2.9), { p: [-2.2, 2.45, 0] }); for (const [x, s] of [[-4.1, 1], [-4.1, -1], [-0.4, 1], [-0.4, -1]]) P.add(M.steel, cyl(0.03, 0.03, 1.6, 6), { p: [x, 1.65, s * 1.35] });
  for (const s of [1, -1]) { P.add(M.wood, box(3.2, 0.08, 0.45), { p: [-2.2, 1.3, s * 0.95] }); P.add(M.wood, box(3.2, 0.4, 0.06), { p: [-2.2, 1.5, s * 1.15] }); }
  P.add(M.darkSteel, cyl(0.08, 0.08, 1.0, 8), { p: [0.0, 3.3, 0.6] });  // 排气管
  for (const s of [1, -1]) for (const x of [-3.5, -1.5, 1.0, 3.5]) P.add(M.tire, torus(0.2, 0.06, 5, 10), { p: [x, 0.55, s * (hb(x) + 0.08)], r: [0, Math.PI / 2, 0] });
  P.add(M.warmSoft, box(3.4, 0.03, 2.4), { p: [2.0, 2.62, 0] }); P.add(M.warmSoft, box(3.8, 0.03, 2.6), { p: [-2.2, 2.4, 0] });
  for (const m of P.build(true)) group.add(m);
  const nav = navLights({ red: [[3.8, 2.8, 1.4]], green: [[3.8, 2.8, -1.4]], white: [[0.0, 3.9, 0.6]], stern: [[-5.45, 1.2, 0]] }); group.add(nav.group);
  const wake = makeWake(3.5, 20, L / 2 - 0.5); group.add(wake.mesh); return { group, nav, wake, L, B };
}

/* ---------------------------------------------------------------- 水警巡逻艇（约 22 m，白色船身蓝色条、蓝色警灯） */
export function buildPolice() {
  const L = 22, B = 5.6; const group = new THREE.Group(); group.name = 'police-launch'; const P = new Parts();
  const HB = B / 2; const hb = (x) => { const s = Math.min(1, Math.max(0, (Math.abs(x) - 6) / (L / 2 - 6))); return HB * (x >= 0 ? Math.pow(1 - s * s, 0.5) : 0.8 + 0.2 * Math.pow(1 - s * s, 0.5)); };
  const yKeel = (x) => { const s = Math.min(1, Math.max(0, (x - 5) / (L / 2 - 5))); return -1.2 * (1 - s * s); };
  const xs = stations(L, 6, 1.0, 8); const PROF = [[0, 0], [0.15, 0.65], [0.5, 0.9], [1, 1]]; const yTop = (x) => 1.5 + (x > 6 ? 0.5 * Math.pow((x - 6) / 5, 2) : 0);
  const blue = paint(0x1a4fa0);
  P.add(std({ color: 0x8a2420, roughness: 0.7 }), hullLoft({ L, hb, yKeel, yTop, profile: PROF.slice(0, 3), stations: xs, rake: 1.2, xm: 4, cap: false }));
  P.add(M.white, hullLoft({ L, hb, yKeel: (x) => yKeel(x) + 0.5 * (yTop(x) - yKeel(x)), yTop, profile: [[0, 0.9], [1, 1]], stations: xs, rake: 1.2, xm: 4, cap: false, transom: true }));
  P.add(blue, band(xs, (x) => hb(x) + 0.01, 1.0, 1.4));
  P.add(M.white, slab([...xs.map((x) => [x, hb(x) * 0.98]), ...xs.slice().reverse().map((x) => [x, -hb(x) * 0.98])], yTop(0) + 0.02));
  // 上层建筑（白色）与深色窗带、蓝顶
  P.add(M.white, box(11.5, 2.4, 4.2), { p: [1.0, 2.7 + 0.3, 0] }); P.add(M.glassCool, box(11.6, 0.9, 3.9), { p: [1.0, 3.4, 0] }); P.add(blue, box(11.9, 0.14, 4.5), { p: [1.0, 4.4, 0] });
  P.add(M.steel, cyl(0.06, 0.1, 2.6, 8), { p: [-1.5, 4.5 + 1.3, 0] }); P.add(M.steel, box(0.16, 0.12, 2.2), { p: [-1.5, 5.6, 0] });
  for (const s of [1, -1]) { P.add(M.white, box(10, 0.05, 0.05), { p: [-1, 2.6, s * 2.5] }); for (let x = -5.5; x <= 4.5; x += 2.0) P.add(M.white, box(0.05, 1.0, 0.05), { p: [x, 2.1, s * 2.5] }); }
  P.add(M.wood, box(2.0, 0.08, 0.5), { p: [-8.3, 1.95, 0] });
  for (const s of [1, -1]) { P.add(decal('POLICE', { w: 512, h: 128, color: '#1a4fa0', size: 92 }), plane(3.2, 0.8), { p: [7.5, 0.75, s * (hb(7.5) + 0.03)], r: [0, s > 0 ? 0 : Math.PI, 0] });
    for (const x of [-6, -3, 0, 3, 6]) P.add(M.tire, torus(0.24, 0.07, 5, 10), { p: [x, 1.0, s * (hb(x) + 0.08)], r: [0, Math.PI / 2, 0] }); }
  for (const m of P.build(true)) group.add(m);
  // 蓝色警灯（闪烁）：独立网格，每帧切换材质
  const beacons = []; for (const x of [-0.5, 2.5]) { const b = new THREE.Mesh(lightSphere(0.2), NL.off); b.position.set(x, 4.6, 0); group.add(b); beacons.push(b); }
  const nav = navLights({ red: [[6.8, 3.9, 2.1]], green: [[6.8, 3.9, -2.1]], white: [[-1.5, 6.3, 0]], stern: [[-10.95, 2.2, 0]] }); group.add(nav.group);
  const wake = makeWake(5.5, 36, L / 2 - 0.5); group.add(wake.mesh); return { group, nav, wake, beacons, L, B };
}

/* ---------------------------------------------------------------- 拖船（约 22 m，浅蓝船身、奶白船楼、红顶、蓝色高烟囱） */
export function buildTug() {
  const L = 22, B = 7.6; const group = new THREE.Group(); group.name = 'tug'; const P = new Parts();
  const HB = B / 2; const hb = (x) => { const s = Math.min(1, Math.max(0, (Math.abs(x) - 5) / (L / 2 - 5))); return HB * (x >= 0 ? Math.pow(1 - s * s, 0.45) : 0.82 + 0.18 * Math.pow(1 - s * s, 0.5)); };
  const yKeel = (x) => { const s = Math.min(1, Math.max(0, (x - 4) / (L / 2 - 4))); return -1.8 * (1 - s * s); };
  const xs = stations(L, 5, 0.9, 8); const PROF = [[0, 0], [0.2, 0.7], [0.55, 0.92], [1, 1]]; const yTop = () => 1.7;
  const lb = M.lightBlue;
  P.add(std({ color: 0x5a2418, roughness: 0.7 }), hullLoft({ L, hb, yKeel, yTop, profile: PROF.slice(0, 3), stations: xs, rake: 0.8, xm: 3, cap: false }));
  P.add(lb, hullLoft({ L, hb, yKeel: (x) => yKeel(x) + 0.55 * (yTop(x) - yKeel(x)), yTop, profile: [[0, 0.92], [1, 1]], stations: xs, rake: 0.8, xm: 3, cap: false, transom: true }));
  P.add(M.steel, slab([...xs.map((x) => [x, hb(x) * 0.98]), ...xs.slice().reverse().map((x) => [x, -hb(x) * 0.98])], 1.72));
  const cream = paint(0xf1e3bf), red = paint(0xc62a1e);
  // 船楼（奶白）、红顶、蓝窗
  P.add(cream, box(9.0, 2.6, 5.6), { p: [1.5, 1.72 + 1.3, 0] }); P.add(M.glass, box(9.1, 0.8, 5.2), { p: [1.5, 3.4, 0] }); P.add(red, box(9.6, 0.18, 6.1), { p: [1.5, 4.5, 0] });
  P.add(cream, box(4.0, 2.0, 4.4), { p: [4.5, 4.6 + 1.0, 0] }); P.add(M.glass, box(4.1, 0.7, 4.0), { p: [4.5, 5.9, 0] }); P.add(red, box(4.5, 0.16, 4.9), { p: [4.5, 6.9, 0] });
  // 高耸的蓝色烟囱/桅
  P.add(lb, cyl(0.55, 0.75, 6.5, 12), { p: [-2.2, 6.6 + 1.6, 0] }); P.add(M.black, cyl(0.5, 0.56, 0.5, 12), { p: [-2.2, 10.9, 0] }); P.add(M.steel, box(0.12, 0.1, 2.4), { p: [-2.2, 10.0, 0] });
  // 艉部拖缆绞盘、缆桩、轮胎
  P.add(M.darkSteel, cyl(0.8, 0.8, 1.4, 14), { p: [-7.0, 2.5, 0], r: [0, 0, Math.PI / 2] }); P.add(M.orange, box(1.0, 0.6, 0.8), { p: [-5.5, 2.0, 1.8] }); P.add(M.orange, box(0.6, 0.5, 0.6), { p: [-4.6, 1.95, -1.9] });
  for (const s of [1, -1]) for (let x = -8; x <= 8.1; x += 1.6) P.add(M.tire, torus(0.42, 0.13, 5, 12), { p: [x, 1.25, s * (hb(x) + 0.14)], r: [0, Math.PI / 2, 0] });
  P.add(M.warmSoft, box(8.4, 0.03, 5.0), { p: [1.5, 4.4, 0] });
  for (const m of P.build(true)) group.add(m);
  const nav = navLights({ red: [[6.6, 7.0, 2.2]], green: [[6.6, 7.0, -2.2]], white: [[-2.2, 11.4, 0]], stern: [[-10.95, 2.4, 0]] }); group.add(nav.group);
  const wake = makeWake(7.5, 40, L / 2 - 0.5); group.add(wake.mesh);
  // 拖缆（动态：指向趸船；挂在场景根上，按世界坐标更新）
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 5), M.rope); rope.visible = false; rope.raycast = () => {};
  return { group, nav, wake, rope, L, B };
}

/* ---------------------------------------------------------------- 趸船/驳船（约 30 m × 10 m，锈色钢质、蓝色舷缘、轮胎） */
export function buildBarge() {
  const L = 30, B = 10; const group = new THREE.Group(); group.name = 'barge'; const P = new Parts();
  const rust = std({ color: 0x6e4a2a, roughness: 0.9 }), rust2 = std({ color: 0x8a5a32, roughness: 0.9 });
  const hull = new THREE.Shape([[ -L / 2, -B / 2], [L / 2 - 3, -B / 2], [L / 2, -B / 2 + 1.8], [L / 2, B / 2 - 1.8], [L / 2 - 3, B / 2], [-L / 2, B / 2]].map(([x, z]) => new THREE.Vector2(x, z)));
  const g = new THREE.ExtrudeGeometry(hull, { depth: 2.4, bevelEnabled: false }); g.rotateX(Math.PI / 2); g.translate(0, 1.4, 0); P.add(rust, g);
  const rim = new THREE.Shape(hull.getPoints().map((p) => new THREE.Vector2(p.x * 1.0, p.y * 1.0))); const hole = new THREE.Path(hull.getPoints().map((p) => new THREE.Vector2(p.x * 0.93, p.y * 0.82)));
  const rg = new THREE.ExtrudeGeometry(rim, { depth: 0.5, bevelEnabled: false }); rg.rotateX(Math.PI / 2); rg.translate(0, 1.9, 0); P.add(M.lightBlue, rg);
  P.add(M.darkSteel, box(24, 0.1, 7.6), { p: [-1, 1.46, 0] });
  P.add(rust2, box(6.0, 2.6, 2.4), { p: [-8, 1.5 + 1.3, -2.2] }); P.add(std({ color: 0x3c5a6a, roughness: 0.8 }), box(6.0, 2.6, 2.4), { p: [-8, 1.5 + 1.3, 0.6] }); P.add(std({ color: 0x6b6b6b, roughness: 0.85 }), box(4.0, 2.2, 2.2), { p: [2, 1.5 + 1.1, 1.8] });
  for (const s of [1, -1]) for (let x = -13; x <= 12.1; x += 2.2) P.add(M.tire, torus(0.5, 0.15, 5, 12), { p: [x, 1.2, s * (B / 2 + 0.16)], r: [0, Math.PI / 2, 0] });
  for (const m of P.build(true)) group.add(m);
  const nav = navLights({ white: [[13.5, 2.6, 4.2], [13.5, 2.6, -4.2], [-14.5, 2.6, 4.2], [-14.5, 2.6, -4.2]] }); group.add(nav.group);
  return { group, nav, L, B };
}
