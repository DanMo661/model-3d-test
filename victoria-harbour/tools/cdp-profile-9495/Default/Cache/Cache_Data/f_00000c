// 港岛 · 湾仔 / 铜锣湾 / 太平山顶 地标模块。导出 build(ctx)，返回登记的地标数量。
// 坐标：+X=东，+Z=南，+Y=上，单位米。平面轮廓来自 OSM（data/landmarks.json），高度用真实值。
import * as THREE from 'three';
import { std, glass, metal, concrete, sign } from '../core/mats.js';
import { vec } from '../core/landmark-api.js';
import {
  Kit, M, initMats, facadeMat, facadeTile, ringCCW, ringBBox, ringCenter, ringScale, ringWalls, ringCap, loft, box, cyl, tubeGeom,
  sweepRing, shellFromSections, aviLights, smooth, lerp, clamp01, collinearRuns,
} from './island-wanchai/helpers.js';
import { hopewell } from './island-wanchai/hopewell.js';
import { peakTower, lugardRail } from './island-wanchai/peak.js';
import { wanchaiTowers, causewayBay, towerAviLights } from './island-wanchai/towers.js';
import { wanchaiPier } from './island-wanchai/pier.js';

// 取得材质的 shader 引用（用于逐帧修改 uniform，如霓虹变色）
const shaderOf = (mat) => { const prev = mat.onBeforeCompile; mat.onBeforeCompile = (sh) => { prev(sh); mat.userData.sh = sh; }; return mat; };

/* ================================================================== 中环广场 Central Plaza */
function cornerClusters(ring, maxLen = 8) {
  // 把短边（切角）按连续性分组，返回各组中点 [[x,z],...]
  const n = ring.length; const short = ring.map((a, i) => { const b = ring[(i + 1) % n]; return Math.hypot(b[0] - a[0], b[1] - a[1]) < maxLen; });
  if (short.every(Boolean) || short.every((v) => !v)) return [];
  let start = short.findIndex((v, i) => v && !short[(i - 1 + n) % n]); if (start < 0) return [];
  const groups = []; let cur = null;
  for (let k = 0; k < n; k++) { const i = (start + k) % n; if (short[i]) { (cur ||= []).push(i); } else if (cur) { groups.push(cur); cur = null; } }
  if (cur) groups.push(cur);
  return groups.map((g) => { let x = 0, z = 0, c = 0; for (const i of g) { for (const p of [ring[i], ring[(i + 1) % n]]) { x += p[0]; z += p[1]; c++; } } return [x / c, z / c]; });
}

function centralPlaza(ctx, L) {
  const g = L.g; const ring = ringCCW(L.r[0]); const c = ringCenter(ring);
  const grp = new THREE.Group(); grp.name = 'centralplaza'; const K = new Kit();
  const HS = 276, HR = 309, HM = 374;   // 塔身顶 / 屋顶 / 桅杆顶（相对地面，真实值）
  // 塔身：金色反光玻璃幕墙，竖向分格；夜间金色泛光（下亮上暗）+ 亮窗
  const shaftSpec = { cols: 10, rows: 26, du: 2.4, dv: 3.85, glass: '#e6bb58', mullion: '#7a5f26', mw: 2, sh: 1, lit: 0.3, litI: 0.45, litWarm: '#ffe0b0', litCool: '#fff3d6', coolRatio: 0.4, flood: '#ffb238', floodI: 0.62, gradY: [g + 30, g + 430], roughness: 0.14, metalness: 0.6, envMapIntensity: 1.5, seed: 11, vary: 0.06 };
  const shaft = facadeMat(shaftSpec); const [tu, tv] = facadeTile(shaftSpec);
  K.add(ringWalls(ring, L.b, g + HS, { du: tu, dv: tv, v0: g }), shaft);
  // 基座（花岗岩 + 大堂玻璃，3 层）
  const baseSpec = { cols: 10, rows: 3, du: 2.4, dv: 4.6, glass: '#2a2522', mullion: '#57493a', mw: 2, sh: 1, lit: 0.85, litI: 1.3, litWarm: '#ffdca6', litCool: '#ffffff', coolRatio: 0.3, roughness: 0.25, metalness: 0.5, seed: 12, vary: 0.05 };
  const base = facadeMat(baseSpec); const [bu, bv] = facadeTile(baseSpec);
  K.add(ringWalls(ringScale(ring, 1.006, c), L.b, g + 13.8, { du: bu, dv: bv, v0: g }), base);
  K.add(ringCap([ringScale(ring, 1.006, c)], g + 13.8, { up: true }), M.darkGrey);
  // 三处切角（角柱位置）
  const clusters = cornerClusters(ring, 8); const nc = clusters.slice().sort((a, b) => a[1] - b[1])[0] || [c[0], c[1] - 25];
  // 入口雨棚（北角，朝港湾道）
  K.add(box(nc[0], nc[1] - 3.5, 18, 10, g + 8.5, g + 9.6), M.silver);
  for (const dx of [-7, 7]) K.add(cyl(nc[0] + dx, nc[1] - 7, 0.5, 0.5, g, g + 8.5, 12), M.silver);
  // 塔冠：短颈带 + 金字塔（切角三角 → 小三角）+ 顶盖
  const crownSpec = { cols: 8, rows: 6, du: 2.4, dv: 5.5, glass: '#232830', mullion: '#e4e2dc', mw: 2, sh: 2, lit: 0.6, litI: 1.1, litWarm: '#ffe6b8', litCool: '#ffffff', coolRatio: 0.5, flood: '#ffc23a', floodI: 0.55, roughness: 0.2, metalness: 0.6, envMapIntensity: 1.2, seed: 13, vary: 0.05 };
  const crown = facadeMat(crownSpec); const [cu, cv] = facadeTile(crownSpec);
  const r0 = ringScale(ring, 0.997, c), r1 = ringScale(ring, 0.975, c), r2 = ringScale(ring, 0.13, c);
  const lp = (r, y) => r.map(([x, z]) => [x, y, z]);
  K.add(loft([lp(r0, g + HS), lp(r1, g + HS + 6.5), lp(r2, g + HR - 3.5), lp(r2, g + HR)], { du: cu, dv: cv, v0: g + HS }), crown);
  K.add(ringCap([r2], g + HR, { up: true }), M.whitePanel);
  // 角柱 + 斜向霓虹脊线（角柱顶 → 金字塔顶角）
  const neonGold = shaderOf(std({ color: 0x4a4236, emissive: 0xffc23a, emissiveIntensity: 2.6 }));
  const neonWhite = std({ color: 0x555555, emissive: 0xffffff, emissiveIntensity: 2.2 });
  for (const [px, pz] of clusters) {
    K.add(box(px, pz, 2.4, 2.4, g + HS, g + HS + 17), M.silver);
    const tx = c[0] + (px - c[0]) * 0.13, tz = c[1] + (pz - c[1]) * 0.13;
    K.add(tubeGeom([[px, g + HS + 17, pz], [tx, g + HR - 3.5, tz]], 0.42, 2, 6), neonGold);
  }
  // 塔身顶与颈带顶的水平霓虹
  K.add(tubeGeom(lp(r0, g + HS + 0.35), 0.42, 64, 6, true), neonGold);
  K.add(tubeGeom(lp(r1, g + HS + 6.5), 0.42, 64, 6, true), neonWhite);
  // 桅杆：塔顶 → 374 m（底部粗、带灯室、顶部收尖）
  const mast = metal(0xd8dcdf, { roughness: 0.3, metalness: 0.7 });
  K.add(cyl(c[0], c[1], 0.9, 1.35, g + HR - 2, g + HR + 44, 12), mast);
  K.add(cyl(c[0], c[1], 1.55, 1.55, g + HR + 44, g + HR + 49, 12), mast);
  K.add(cyl(c[0], c[1], 0.22, 0.75, g + HR + 49, g + HM, 10), mast);
  K.add(cyl(c[0], c[1], 1.7, 1.7, g + HR + 44, g + HR + 49, 12, { open: true }), neonWhite);
  K.finish(grp);
  ctx.root.add(grp);
  grp.add(aviLights([[c[0], g + HM + 0.6, c[1]], ...clusters.map(([px, pz]) => [px, g + HS + 17.6, pz])]));
  // 塔冠霓虹夜间缓慢变色（“明珠之光”灯光：每 10 秒切换一种主色）
  const palette = [0xffc23a, 0xff5a3c, 0x58d6ff, 0xa0ff6a, 0xffffff];
  ctx.onUpdate?.push((dt, t) => { const sh = neonGold.userData.sh; if (!sh) return; const k = Math.floor(t / 10) % palette.length; const k2 = (k + 1) % palette.length; const f = smooth(0.85, 1, (t % 10) / 10); const a = new THREE.Color(palette[k]), b = new THREE.Color(palette[k2]); sh.uniforms.uEmis.value.copy(a).lerp(b, f); });
  ctx.register({
    key: 'centralplaza', id: L.id, name: '中环广场', nameEn: 'Central Plaza', height: '309（主楼顶）· 374（桅杆顶）', year: '1992', levels: '78',
    desc: '1992 年落成，楼高 78 层，主楼顶 309 米、桅杆顶 374 米，1992–1996 年间为亚洲最高大厦。平面为切角三角形，外墙铺金色反光玻璃，顶部金字塔形塔冠与桅杆夜间以金色泛光及霓虹灯装饰。',
    group: grp, lines: [['建筑师', '刘荣广吴享洪建筑师事务所（Dennis Lau & Ng Chun Man）'], ['地址', '湾仔港湾道 18 号']], focus: vec(c[0], g + 160, c[1]),
  });
  return 1;
}

/* ================================================================== 香港会议展览中心 HKCEC */
const HKCEC_WALL = { cols: 4, rows: 4, du: 3.0, dv: 1.6, glass: '#6b9ca6', mullion: '#c6d1d3', mw: 1, sh: 0, band: { h: 6, color: '#eef0ec' }, lit: 0.75, litI: 0.55, litWarm: '#ffe2b0', litCool: '#eaf5ff', coolRatio: 0.4, flood: '#f4f8ff', floodI: 0.22, roughness: 0.15, metalness: 0.5, envMapIntensity: 1.3, seed: 21, vary: 0.05 };
let hkcecWallMat = null;
function hkcecWall() { if (!hkcecWallMat) hkcecWallMat = facadeMat(HKCEC_WALL); return hkcecWallMat; }

// 新翼上层悬挑轮廓（OSM layer=1 的薄片）并入屋面外缘：返回 [新环, 外缘点列]
function unionSliver(ring, S) {
  const tip = S.reduce((b, p) => (p[1] < b[1] ? p : b), S[0]); const ti = S.indexOf(tip); const q0 = S[0], q1 = S[S.length - 1];
  const near = (p) => ring.reduce((bi, r, i) => (Math.hypot(r[0] - p[0], r[1] - p[1]) < Math.hypot(ring[bi][0] - p[0], ring[bi][1] - p[1]) ? i : bi), 0);
  const iT = near(tip), iQ1 = near(q1); if (iT === iQ1) return [ring, []];
  const outer = S.slice(0, ti + 1).reverse();   // tip → … → q0
  const res = ring.slice(0, iT + 1).concat(outer.slice(1), ring.slice(iQ1));
  return [res, outer.slice(1)];
}

function hkcecNewWing(ctx, L, sliver) {
  const g = L.g; const ring = ringCCW(L.r[0]); const bb = ringBBox(ring);
  const grp = new THREE.Group(); grp.name = 'hkcec-newwing'; const K = new Kit();
  const HMAX = 20;   // 屋面最高约 21 m（OSM h=21）
  // 屋面高度场：北低南高、西低东高的弧形“翅膀”，边缘向下卷曲
  const base = (x, z) => { const tn = clamp01((z - bb.minz) / bb.d), sn = clamp01((x - bb.minx) / bb.w); const A = 0.5 + 0.5 * smooth(0, 0.52, tn); const B = 0.55 + 0.45 * Math.pow(sn, 1.15); const Md = 1 + 0.06 * Math.sin(sn * Math.PI * 2.3 + 0.4) * smooth(0.1, 0.5, tn); return HMAX * A * B * Md; };
  const curl = (d) => { const f = Math.min(1.5, Math.max(0, 1 - d / 6)); return f * f; };
  const z0 = Math.min(...ring.map((p) => p[1])), z1 = Math.max(...ring.map((p) => p[1]));
  const yFn = (x, z, i, j, sec) => { let d; if (sec) { const s = sec.pts[j][2]; d = Math.min(s - sec.sL, sec.sR - s, z - z0, z1 - z); } else d = 0; return g + base(x, z) - curl(d); };
  let roofRing = ring, outer = null; if (sliver) [roofRing, outer] = unionSliver(ring, ringCCW(sliver.r[0]));
  const sw = sweepRing(roofRing, [0, 0], [1, 0], [0, 1], 64, 28, outer ? 1.0 : 3.0);
  const shell = shellFromSections(sw, yFn, 0.9);
  K.add([shell.top, shell.bottom, shell.rim], M.roofSilver);
  const wm = hkcecWall(); const [tu, tv] = facadeTile(HKCEC_WALL);
  K.add(ringWalls(ring, L.b, (i) => g + base(ring[i][0], ring[i][1]) - 2.9, { du: tu, dv: tv, v0: g }), wm);
  // 东侧悬挑下的细柱列
  if (outer) for (let k = 1; k < outer.length - 1; k += 1) { const a = outer[Math.max(0, k - 1)], b = outer[Math.min(outer.length - 1, k + 1)]; const dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; const nx = dz / l, nz = -dx / l; const px = outer[k][0] - nx * 6.5, pz = outer[k][1] - nz * 6.5; if (!pointInside(px, pz, ring)) K.add(cyl(px, pz, 0.45, 0.45, g, g + base(px, pz) - 2.6, 10), M.silver); }
  K.finish(grp);
  return grp;
}
function pointInside(x, z, r) { let inside = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside; } return inside; }

function hkcecOldWing(ctx, L) {
  const g = L.g; const ring = ringCCW(L.r[0]);
  const grp = new THREE.Group(); grp.name = 'hkcec-oldwing'; const K = new Kit();
  // 局部坐标：e1 沿北边（最长共线边组，西→东），e2 垂直向南
  const runs = collinearRuns(ring, 18); const north = runs.slice().sort((a, b) => b.len - a.len)[0];
  const A = north.A, B = north.B; const ni = runs.indexOf(north);
  const l = Math.hypot(B[0] - A[0], B[1] - A[1]); const e1 = [(B[0] - A[0]) / l, (B[1] - A[1]) / l]; const e2 = [-e1[1], e1[0]];
  const SP = 31.5, RISE = 9;   // 拱形网架屋面：起拱 31.5 m，拱顶 40.5 m（真实高度）
  const sw = sweepRing(ring, A, e1, e2, 18, 30, 0.8);
  const yFn = (x, z, i, j, sec) => g + SP + RISE * Math.sin(Math.PI * ((sec ? sec.t : sw.t0) - sw.t0) / (sw.t1 - sw.t0));
  const shell = shellFromSections(sw, yFn, 1.0);
  K.add([shell.top, shell.bottom, shell.rim], M.roofSilver);
  const tn = (p) => ((p[0] - A[0]) * e2[0] + (p[1] - A[1]) * e2[1] - sw.t0) / (sw.t1 - sw.t0);
  const wm = hkcecWall(); const [tu, tv] = facadeTile(HKCEC_WALL);
  K.add(ringWalls(ring, L.b, (i) => g + SP + RISE * Math.sin(Math.PI * Math.min(1, Math.max(0, tn(ring[i])))), { du: tu, dv: tv, v0: g }), wm);
  // 两端拱形网架（白色钢管桁架：外弧 + 内弧 + 竖杆 + 斜腹杆）
  const truss = std({ color: 0xf4f4f2, roughness: 0.4, metalness: 0.1 });
  const archOn = (p0, p1) => { const n = 22; const o = [], inn = []; for (let k = 0; k <= n; k++) { const u = k / n; const x = lerp(p0[0], p1[0], u), z = lerp(p0[1], p1[1], u); const y = g + SP + RISE * Math.sin(Math.PI * Math.min(1, Math.max(0, tn([x, z])))) + 0.35; o.push([x, y, z]); inn.push([x, y - 2.2, z]); }
    K.add(tubeGeom(o, 0.5, 36, 6), truss); K.add(tubeGeom(inn, 0.32, 36, 6), truss);
    for (let k = 0; k <= n; k += 2) K.add(cyl(o[k][0], o[k][2], 0.16, 0.16, inn[k][1], o[k][1], 6), truss);
    for (let k = 0; k < n; k++) { const a = inn[k], b = o[k + 1]; const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; const len = Math.hypot(dx, dy, dz); if (len < 1e-3) continue; const cg = new THREE.CylinderGeometry(0.11, 0.11, len, 5); cg.translate(0, len / 2, 0); cg.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize())); cg.translate(a[0], a[1], a[2]); K.add(cg, truss); } };
  const east = runs[(ni + 1) % runs.length], west = runs[(ni - 1 + runs.length) % runs.length];
  archOn(north.B, east.B); archOn(north.A, west.A);
  // 入口：北侧（海旁）大圆柱 + 雨棚 + 馆名
  const zN = (x) => A[1] + ((x - A[0]) * (B[1] - A[1])) / (B[0] - A[0]);
  const ex = 930; const colZ = zN(ex) - 7.5;
  for (const dx of [-15, -5, 5, 15]) K.add(cyl(ex + dx, colZ, 1.4, 1.4, g, g + 10.5, 20), M.lightGrey);
  K.add(box(ex, zN(ex) - 6.5, 40, 15, g + 10.5, g + 12), M.lightGrey);
  K.add(box(ex, zN(ex) - 6.5, 40.4, 15.4, g + 10.45, g + 10.5), std({ color: 0x9a9690, emissive: 0xffd9a0, emissiveIntensity: 0.9 }));
  K.finish(grp);
  const sg = sign('香港會議展覽中心   Hong Kong Convention and Exhibition Centre', { width: 34, w: 1600, h: 110, size: 64, color: '#f6f6f4', emissive: '#ffffff', glow: 0.9 });
  sg.position.set(ex, g + 8.2, zN(ex) - 0.35); sg.rotation.y = Math.PI; grp.add(sg);
  return grp;
}

function hkcecAtrium(ctx, L) {
  const g = L.g; const ring = ringCCW(L.r[0]);
  const grp = new THREE.Group(); grp.name = 'hkcec-atrium'; const K = new Kit();
  const wm = hkcecWall(); const [tu, tv] = facadeTile(HKCEC_WALL);
  K.add(ringWalls(ring, L.b, g + 27.9, { du: tu, dv: tv, v0: g }), wm);
  K.add(ringCap([ring], g + 27.9, { up: true }), M.lightGrey);
  K.finish(grp);
  return grp;
}

/* ---------------- 金紫荆广场（博览海滨花园东端）：金紫荆雕塑 + 旗杆 + 回归纪念碑 */
function star(c, cx, cy, r, rot = -Math.PI / 2) { c.beginPath(); for (let k = 0; k < 5; k++) { const a = rot + (k * 2 * Math.PI) / 5, b = a + Math.PI / 5; c.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); c.lineTo(cx + 0.4 * r * Math.cos(b), cy + 0.4 * r * Math.sin(b)); } c.closePath(); c.fill(); }
function flagTexture(kind) {
  const cv = document.createElement('canvas'); cv.width = 300; cv.height = 200; const c = cv.getContext('2d');
  c.fillStyle = '#de2910'; c.fillRect(0, 0, 300, 200);
  if (kind === 'cn') { c.fillStyle = '#ffde00'; const big = [50, 50]; star(c, big[0], big[1], 30); for (const [x, y] of [[100, 20], [120, 40], [120, 70], [100, 90]]) star(c, x, y, 10, Math.atan2(big[1] - y, big[0] - x)); }
  else { c.fillStyle = '#ffffff'; for (let k = 0; k < 5; k++) { c.save(); c.translate(150, 100); c.rotate((k * 2 * Math.PI) / 5); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(14, -26, 58, -54, 72, -30); c.bezierCurveTo(84, -10, 48, 10, 16, 12); c.closePath(); c.fill(); c.restore(); } }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function flagMat(kind, U) {   // 夜间降旗（18:00 后不显示）
  const m = new THREE.MeshStandardMaterial({ map: flagTexture(kind), side: THREE.DoubleSide, roughness: 0.8, metalness: 0 });
  m.onBeforeCompile = (sh) => { sh.uniforms.uNight = U.uNight; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('void main() {', 'void main() {\n\tif (uNight > 0.5) discard;'); };
  m.customProgramCacheKey = () => 'wc-flag-' + kind; return m;
}
function goldenBauhinia(ctx) {
  const { U } = ctx; const g = 4;
  const grp = new THREE.Group(); grp.name = 'golden-bauhinia'; const K = new Kit();
  const SX = 1008, SZ = 636;   // 金紫荆雕塑位置（约 22°17′03″N 114°10′26″E，博览海滨花园东端）
  K.add(cyl(SX, SZ, 16, 16, g, g + 0.18, 48), M.lightGrey);
  // 红色花岗岩基座（两层）
  K.add(cyl(SX, SZ, 2.6, 3.0, g + 0.18, g + 1.3, 24), M.redGranite);
  K.add(cyl(SX, SZ, 1.5, 1.9, g + 1.3, g + 4.6, 24), M.redGranite);
  // 镀金紫荆花：5 片花瓣 + 花心（夜间泛光）
  const gold = metal(0xf2c14e, { roughness: 0.2, metalness: 0.9, envMapIntensity: 1.8, side: THREE.DoubleSide, emissive: 0xffc060, emissiveIntensity: 0.55 });
  const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.bezierCurveTo(1.5, 0.6, 1.45, 3.3, 0, 4.4); shape.bezierCurveTo(-1.45, 3.3, -1.5, 0.6, 0, 0);
  for (let k = 0; k < 5; k++) { const pg = new THREE.ShapeGeometry(shape, 14); pg.rotateX(-Math.PI / 2); pg.rotateX(0.98); pg.rotateY((k * 2 * Math.PI) / 5 + 0.3); pg.translate(SX, g + 4.6, SZ); K.add(pg, gold); }
  K.add(new THREE.SphereGeometry(0.55, 16, 12).translate(SX, g + 5.0, SZ), gold);
  // 旗杆（国旗、区旗）与回归纪念碑
  const poleMat = metal(0xe6e8ea, { roughness: 0.3, metalness: 0.8 });
  for (const [fx, fz, kind] of [[1000, 614, 'cn'], [1016, 614, 'hk']]) { K.add(cyl(fx, fz, 0.18, 0.36, g, g + 32, 10), poleMat); K.add(new THREE.SphereGeometry(0.4, 10, 8).translate(fx, g + 32.3, fz), poleMat);
    const fm = new THREE.Mesh(new THREE.PlaneGeometry(6, 4, 12, 1), flagMat(kind, U)); fm.position.set(fx + 3.1, g + 29.8, fz); grp.add(fm); }
  K.add(box(1030, 626, 3.2, 3.2, g + 0.9, g + 16, 0.2), M.whitePanel); K.add(box(1030, 626, 5.5, 5.5, g, g + 0.9, 0.2), M.redGranite); K.add(new THREE.TorusGeometry(1.9, 0.28, 10, 32).translate(1030, g + 17.9, 626), M.whitePanel);
  // 广场灯柱
  for (const [lx, lz] of [[996, 650], [1022, 648], [994, 626], [1024, 640]]) { K.add(cyl(lx, lz, 0.12, 0.16, g, g + 6, 8), M.darkGrey); K.add(new THREE.SphereGeometry(0.38, 10, 8).translate(lx, g + 6.2, lz), M.nightWarm); }
  K.finish(grp);
  ctx.root.add(grp);
  ctx.register({
    key: 'goldenbauhinia', name: '金紫荆广场', nameEn: 'Golden Bauhinia Square', year: '1997',
    desc: '位于会展中心新翼东北面的博览海滨花园，1997 年中央政府赠送香港的“永远盛开的紫荆花”镀金雕塑（高 6 米）矗立广场中央、面朝海港；国旗与区旗旗杆竖立一旁，每天上午 8 时举行升旗仪式，广场一角为高 20 米的香港回归纪念碑。',
    group: grp, lines: [['雕塑', '永远盛开的紫荆花（镀金，高 6 米）'], ['纪念碑', '香港回归纪念碑（高 20 米）'], ['升旗仪式', '每日上午 8 时']], focus: vec(SX, g + 5, SZ),
  });
  return 1;
}

function hkcec(ctx) {
  const items = ctx.find('hkcec'); if (!items.length) return 0;
  const byId = Object.fromEntries(items.map((l) => [l.id, l]));
  const grp = new THREE.Group(); grp.name = 'hkcec';
  if (byId.w26490011) grp.add(hkcecNewWing(ctx, byId.w26490011, byId.w184761789));
  if (byId.w26490161) grp.add(hkcecOldWing(ctx, byId.w26490161));
  if (byId.w79444510) grp.add(hkcecAtrium(ctx, byId.w79444510));
  if (!grp.children.length) return 0;
  ctx.root.add(grp);
  ctx.register({
    key: 'hkcec', id: 'w26490011', name: '香港会议展览中心', nameEn: 'Hong Kong Convention and Exhibition Centre (HKCEC)', height: '40.5（旧翼拱顶）· 21（新翼屋面）', year: '1988（旧翼）· 1997（新翼）', levels: '旧翼 10 层 · 新翼 5 层',
    desc: '位于湾仔北填海区的香港会议展览中心，旧翼 1988 年落成、新翼 1997 年落成；新翼弧形金属屋面形如展翅，幕墙配横向白色线条，旧翼为拱形网架玻璃屋面。1997 年香港主权移交仪式在新翼举行。',
    group: grp, lines: [['地址', '湾仔博览道 1 号']], focus: vec(930, 20, 730),
  });
  let n = 1;
  if (byId.w26490011) { try { n += goldenBauhinia(ctx); } catch (e) { console.error('golden bauhinia failed', e); } }
  return n;
}

/* ================================================================== 总入口 */
export function build(ctx) {
  initMats(std, metal, glass, concrete);
  let n = 0;
  const run = (name, fn) => { try { n += fn() || 0; } catch (e) { console.error('landmark failed: ' + name, e); } };
  run('centralplaza', () => { const cp = ctx.find('centralplaza')[0]; if (!cp) return 0; return centralPlaza(ctx, cp); });
  run('hkcec', () => hkcec(ctx));
  run('hopewell', () => hopewell(ctx));
  run('peaktower', () => peakTower(ctx));
  run('lugard', () => lugardRail(ctx));
  run('wanchai-towers', () => wanchaiTowers(ctx));
  run('causeway-bay', () => causewayBay(ctx));
  run('wanchai-pier', () => wanchaiPier(ctx));
  run('avi', () => { towerAviLights(ctx); return 0; });
  return n;
}
export default { build };
