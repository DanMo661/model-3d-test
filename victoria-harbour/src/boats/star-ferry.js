// 天星小轮（双头渡轮，香港黄埔船坞 1958–1965 年建）：约 39.7 m × 9.1 m，吃水约 1.6 m。
// 墨绿船身（下层客舱为开窗形式）、白色上层客舱与顶棚、奶白色黑顶烟囱（黑色五角星）、两舷救生圈、首尾桅杆与驾驶室。
import * as THREE from 'three';
import { std, paint, metal } from '../core/mats.js';
import { hullLoft, stations, band, Parts, box, cyl, torus, plane, strut, loftClosed, slab, M, navLights, makeWake, NL } from './lib.js';

export const SF = { L: 39.7, B: 9.1, DRAFT: 1.6, Y_TOP: 2.75, Y_DECK: 3.3, Y_ROOF: 6.05, XM: 10.5 };
const HB = SF.B / 2, L = SF.L;
// 平面轮廓：平行中体 + 两端圆削（双头）
export const sfPlan = (x) => { const s = Math.max(0, Math.abs(x) - SF.XM) / (L / 2 - SF.XM); return Math.sqrt(Math.max(0, 1 - Math.pow(Math.min(1, s), 2.6))); };
const hb = (x) => HB * sfPlan(x);
const yKeel = (x) => { const s = Math.max(0, Math.abs(x) - 15) / (L / 2 - 15); return -SF.DRAFT * (1 - Math.pow(Math.min(1, s), 2.4)); };
// 型线：龙骨 → 舷顶（tY 为高度比例，tB 为半宽比例）；v 坐标 = tY，用于船体贴图（水线/开窗/船名）
const PROFILE = [[0, 0], [0.18, 0.5], [0.30, 0.88], [0.368, 0.96], [0.701, 0.99], [0.954, 1.0], [1, 1.0]];
const V_WATER = 0.368, V_BAY0 = 0.725, V_BAY1 = 0.93;
const ringMat = paint(0xefe8d6);

// 船体贴图：墨绿 + 水线以下暗红 + 14 个开窗（透明，alphaTest 裁切）+ 两端白色英文船名
function hullTexture(name) {
  const W = 3072, H = 512; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const Y = (v) => (1 - v) * H; const X = (x) => ((x + L / 2) / L) * W;
  g.fillStyle = '#14573d'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#5c1f15'; g.fillRect(0, Y(V_WATER), W, H);                 // 水线以下防污漆
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, Y(V_WATER + 0.012), W, 0.012 * H);   // 水线污带
  g.fillStyle = '#efe9dc'; g.fillRect(0, Y(1.0), W, 0.022 * H);                // 舷顶白线
  // 下层客舱开窗：|x| < 15，14 窗
  const pitch = 30 / 14, bayW = 1.85;
  for (let i = 0; i < 14; i++) { const x0 = -15 + i * pitch + (pitch - bayW) / 2; g.clearRect(X(x0), Y(V_BAY1), X(x0 + bayW) - X(x0), (V_BAY1 - V_BAY0) * H); }
  // 船名（两端的平行中体侧）
  g.fillStyle = '#f4f1ea'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 70px Arial, Helvetica, sans-serif';
  g.fillText(name, X(-12.6), Y(0.54)); g.fillText(name, X(12.6), Y(0.54));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function buildStarFerry(nameEn) {
  const group = new THREE.Group(); group.name = 'star-ferry-' + nameEn;
  const xs = stations(L, 15, 2.1429, 8);
  const hullMat = std({ map: hullTexture(nameEn), roughness: 0.55, metalness: 0.05 }); hullMat.alphaTest = 0.5; hullMat.side = THREE.DoubleSide;
  const P = new Parts();
  // 船体（到舷顶）+ 白色舷边带 + 甲板
  P.add(hullMat, hullLoft({ L, hb, yKeel, yTop: () => SF.Y_TOP, profile: PROFILE, stations: xs, rake: 1.2, xm: SF.XM }));
  P.add(M.white, band(xs, hb, SF.Y_TOP, SF.Y_DECK));
  P.add(M.white, slab([...xs.map((x) => [x, hb(x)]), ...xs.slice().reverse().map((x) => [x, -hb(x)])], SF.Y_DECK));
  // 下层客舱内部（透过开窗可见，夜间暖光）
  const cabinMat = std({ color: 0x3a3632, roughness: 0.95, emissive: 0xffd9a0, emissiveIntensity: 1.3 });   // 下层客舱内部：白天偏暗，夜间暖光
  P.add(cabinMat, box(30.4, 1.9, 2 * (HB - 0.62)), { p: [0, 2.05, 0] });
  for (const s of [1, -1]) { P.add(M.wood, box(29.5, 0.08, 0.45), { p: [0, 1.82, s * (HB - 1.1)] }); P.add(M.wood, box(29.5, 0.5, 0.06), { p: [0, 2.08, s * (HB - 0.9)] }); }
  // 上层客舱：两端封闭客舱（下白带 / 玻璃窗带 / 上白带）+ 中部开放
  const xc = xs.filter((x) => Math.abs(x) >= 9.5); const zw = (x) => Math.max(0.02, hb(x) - 0.06);
  P.add(M.white, band(xc, zw, SF.Y_DECK, 3.95)); P.add(M.glass, band(xc, zw, 3.95, 5.3)); P.add(M.white, band(xc, zw, 5.3, SF.Y_ROOF));
  for (const sx of [1, -1]) for (let x = 9.9; x < 18.6; x += 1.1) { const der = (hb(x + 0.3) - hb(x - 0.3)) / 0.6; for (const s of [1, -1]) P.add(M.white, box(0.12, 1.35, 0.1), { p: [sx * x, 4.625, s * (zw(x) + 0.01)], r: [0, s > 0 ? -Math.atan(der * sx) : Math.atan(der * sx), 0] }); }
  // 中部：栏杆、立柱
  for (const s of [1, -1]) { P.add(M.white, box(19.0, 0.07, 0.07), { p: [0, 4.35, s * (HB - 0.18)] }); P.add(M.white, box(19.0, 0.05, 0.05), { p: [0, 3.85, s * (HB - 0.18)] });
    for (let x = -9.3; x <= 9.31; x += 2.325) P.add(M.white, box(0.06, 1.05, 0.06), { p: [x, 3.825, s * (HB - 0.18)] });
    for (const x of [-9.3, -6.2, -3.1, 3.1, 6.2, 9.3]) P.add(M.white, box(0.2, SF.Y_ROOF - SF.Y_DECK, 0.2), { p: [x, (SF.Y_ROOF + SF.Y_DECK) / 2, s * (HB - 0.42)] }); }
  P.add(M.white, box(0.2, SF.Y_ROOF - SF.Y_DECK, 0.2), { p: [0, (SF.Y_ROOF + SF.Y_DECK) / 2, 0] });
  P.add(M.warm, plane(18.8, 2 * (HB - 0.5)), { p: [0, SF.Y_ROOF - 0.02, 0], r: [Math.PI / 2, 0, 0] });      // 中部顶棚底面（夜间暖白）
  // 长条木凳（双面）
  for (const x of [-6.2, -2.6, 2.6, 6.2]) { P.add(M.wood, box(0.5, 0.08, 7.0), { p: [x, 3.78, 0] }); for (const d of [-0.22, 0.22]) P.add(M.wood, box(0.07, 0.5, 7.0), { p: [x + d, 4.05, 0] }); }
  // 顶棚（带圆角、微拱），略超出舷侧
  const roofSec = (x) => { const w = hb(x) + 0.42, y0 = SF.Y_ROOF; return [[y0, -w + 0.1], [y0 + 0.06, -w - 0.04], [y0 + 0.22, -w - 0.04], [y0 + 0.32, -w + 0.15], [y0 + 0.36, -w * 0.5], [y0 + 0.38, 0], [y0 + 0.36, w * 0.5], [y0 + 0.32, w - 0.15], [y0 + 0.22, w + 0.04], [y0 + 0.06, w + 0.04], [y0, w - 0.1]]; };
  P.add(M.white, loftClosed(xs, roofSec));
  // 两端顶棚上的驾驶室风罩与探照灯
  for (const sx of [1, -1]) { P.add(M.white, box(2.6, 1.0, 2.0), { p: [sx * 16.3, SF.Y_ROOF + 0.38 + 0.5, 0] }); P.add(M.steel, cyl(0.18, 0.22, 0.4, 10), { p: [sx * 16.3, SF.Y_ROOF + 1.38 + 0.2, 0.5] }); P.add(M.steel, box(0.1, 0.3, 0.1), { p: [sx * 16.3, SF.Y_ROOF + 1.38 + 0.05, 0.5] }); }
  // 烟囱（奶白、黑顶、黑色五角星）
  const fy = SF.Y_ROOF + 0.38; P.add(M.cream, cyl(1.3, 1.3, 2.0, 24), { p: [0, fy + 1.0, 0], s: [1, 1, 1.5 / 2.6] });
  P.add(M.black, cyl(1.31, 1.31, 0.36, 24), { p: [0, fy + 1.82, 0], s: [1, 1, 1.5 / 2.6] });
  const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.36 : 0.8; i ? star.lineTo(Math.cos(a) * r, Math.sin(a) * r) : star.moveTo(Math.cos(a) * r, Math.sin(a) * r); } star.closePath();
  for (const s of [1, -1]) P.add(M.black, new THREE.ShapeGeometry(star), { p: [0, fy + 1.0, s * 0.765], r: [0, s > 0 ? 0 : Math.PI, 0] });
  // 首尾桅杆、横桁、支索、桅顶灯
  const mastTop = [];
  for (const sx of [1, -1]) { const mx = sx * 13.6; P.add(M.steel, cyl(0.06, 0.11, 6.6, 8), { p: [mx, fy + 3.3, 0] }); P.add(M.steel, box(0.08, 0.08, 1.9), { p: [mx, fy + 5.0, 0] });
    P.add(M.steel, box(0.5, 0.08, 0.08), { p: [mx, fy + 4.4, 0] });
    for (const [dx, dz] of [[-3.6 * sx, 2.0], [-3.6 * sx, -2.0], [2.6 * sx, 0]]) P.add(M.darkSteel, strut([mx, fy + 5.3, 0], [mx + dx, fy + 0.02, dz], 0.025));
    mastTop.push([mx, fy + 6.75, 0]); }
  // 两舷救生圈（上层甲板栏杆外）、轮胎靠把
  for (const s of [1, -1]) { for (let x = -17.2; x <= 17.25; x += 2.65) P.add(ringMat, torus(0.36, 0.085, 5, 14), { p: [x, 3.86, s * (hb(x) + 0.1)], r: [0, Math.PI / 2, 0] });
    for (const x of [17.0, 18.0]) for (const sx of [1, -1]) P.add(M.tire, torus(0.34, 0.1, 5, 12), { p: [sx * x, 2.3, s * (hb(x) + 0.14)], r: [0, Math.PI / 2, 0] }); }
  // 下层客舱两端登船门（深色）
  for (const sx of [1, -1]) P.add(M.darkSteel, box(0.3, 1.1, 2.2), { p: [sx * 18.6, 2.0, 0] });

  for (const m of P.build(true)) group.add(m);
  // 航行灯：两端左红右绿、艉（尾）白灯、两桅顶白灯
  const nav = navLights({ red: [[18.4, SF.Y_ROOF + 0.45, hb(18.4) + 0.35], [-18.4, SF.Y_ROOF + 0.45, hb(18.4) + 0.35]], green: [[18.4, SF.Y_ROOF + 0.45, -hb(18.4) - 0.35], [-18.4, SF.Y_ROOF + 0.45, -hb(18.4) - 0.35]], white: mastTop, stern: [[19.5, SF.Y_ROOF + 0.3, 0], [-19.5, SF.Y_ROOF + 0.3, 0]] });
  group.add(nav.group);
  // 尾流
  const wake = makeWake(9.5, 48, 17); group.add(wake.mesh);
  // 夜间：烟囱与上层客舱的泛光（由窗带自发光提供），救生圈由顶棚灯照亮——此处给救生圈材质加入轻微暖光
  ringMat.emissive = new THREE.Color(0x000000);
  return { group, nav, wake, L, B: SF.B };
}

// 双头渡轮航行灯逻辑：行进方向端亮边灯+桅灯，另一端亮艉灯
export function starFerryLights(nav, moving, sign) {
  for (let i = 0; i < 2; i++) { const fwd = (i === 0) === (sign > 0); nav.meshes.red[i].material = moving && fwd ? NL_RED() : NL_OFF(); nav.meshes.green[i].material = moving && fwd ? NL_GREEN() : NL_OFF(); nav.meshes.stern[i].material = moving && !fwd ? NL_WHITE() : NL_OFF(); nav.meshes.white[i].material = moving ? NL_WHITE() : NL_OFF(); }
}
const NL_RED = () => NL.red, NL_GREEN = () => NL.green, NL_WHITE = () => NL.white, NL_OFF = () => NL.off;
