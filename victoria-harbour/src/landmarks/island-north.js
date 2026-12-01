// 地标模块：港岛 · 中环码头区 / 金钟北侧（负责人：lead）
// 包含：中环 2–8 号码头 + 码头连接大楼、香港大会堂、终审法院（前最高法院/前立法会大楼）、The Henderson、
//       交易广场三塔与基座、富临阁、远东金融中心、海富中心、统一中心、信德中心/招商局大厦、四季酒店。
// 平面位置一律用 OSM 真实轮廓；钟楼/柱廊等细节按参考照片布置。摩天轮有逐帧动画，单独放在 island-wheel.js。
import * as THREE from 'three';
import { std, concrete, metal, extrude, lamp } from '../core/mats.js';
import { ringCentroid, ringBBox } from '../core/landmark-api.js';

const box = (mat, lx, ly, lz, sx, sy, sz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat); m.position.set(lx, ly, lz); m.castShadow = m.receiveShadow = true; return m; };
const cyl = (mat, lx, ly, lz, r, h, seg = 12) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat); m.position.set(lx, ly, lz); m.castShadow = m.receiveShadow = true; return m; };

// 由真实轮廓求“主轴坐标系”：取最长边方向为局部 u 轴（长轴），u≥v
function frameOf(ring) {
  const n = ring.length; let bd = [1, 0], bl = 0;
  for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l > bl) { bl = l; bd = [dx / l, dz / l]; } }
  let d = bd, e = [-bd[1], bd[0]];
  const proj = (p) => [p[0] * d[0] + p[1] * d[1], p[0] * e[0] + p[1] * e[1]];
  let ext = (r) => { let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const p of r) { const [u, v] = proj(p); a0 = Math.min(a0, u); a1 = Math.max(a1, u); b0 = Math.min(b0, v); b1 = Math.max(b1, v); } return [(a0 + a1) / 2, (b0 + b1) / 2, (a1 - a0) / 2, (b1 - b0) / 2]; };
  let [cu, cv, lu, lv] = ext(ring);
  if (lu < lv) { d = [-bd[1], bd[0]]; e = bd; [cu, cv, lu, lv] = ext(ring); }
  return { cx: cu * d[0] + cv * e[0], cz: cu * d[1] + cv * e[1], d, e: e, lu, lv, theta: Math.atan2(-d[1], d[0]) };
}

// 四坡屋面（庑殿）：底面半宽 bu/bv，檐口高 y，脊高 h，脊半长 ru
function hipRoof(mat, bu, bv, y, h, ru) {
  const A = [-bu, y, -bv], B = [bu, y, -bv], C = [bu, y, bv], D = [-bu, y, bv], P = [-ru, y + h, 0], Q = [ru, y + h, 0];
  const tris = [A, B, Q, A, Q, P, D, P, Q, D, Q, C, A, P, D, B, C, Q];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}
let dialTex = null;
function clockDial() {
  if (dialTex) return dialTex; const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#f6f1e4'; x.beginPath(); x.arc(128, 128, 124, 0, Math.PI * 2); x.fill(); x.lineWidth = 8; x.strokeStyle = '#2b2b2b'; x.stroke();
  x.fillStyle = '#2b2b2b'; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; x.save(); x.translate(128 + Math.sin(a) * 104, 128 - Math.cos(a) * 104); x.rotate(a); x.fillRect(-3.5, -14, 7, 22); x.restore(); }
  const hand = (a, len, w) => { x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(128, 128); x.lineTo(128 + Math.sin(a) * len, 128 - Math.cos(a) * len); x.stroke(); };
  x.strokeStyle = '#1d1d1d'; hand((8 + 15 / 60) / 12 * Math.PI * 2, 62, 11); hand(15 / 60 * Math.PI * 2, 92, 7);   // 8:15
  x.fillStyle = '#1d1d1d'; x.beginPath(); x.arc(128, 128, 8, 0, Math.PI * 2); x.fill();
  dialTex = new THREE.CanvasTexture(c); dialTex.colorSpace = THREE.SRGBColorSpace; dialTex.anisotropy = 8; return dialTex;
}

// 中环码头：桩基码头面 + 白墙灰绿檐口的候船厅 + 四坡屋面（7、8 号带钟楼）
function buildPier(ctx, L, { clock, name, nameEn, h, year, desc }) {
  const F = frameOf(L.r[0]); const g = new THREE.Group(); g.position.set(F.cx, 0, F.cz); g.rotation.y = F.theta; ctx.root.add(g);
  const Lu = F.lu, Lv = F.lv, y0 = L.g + 0.3, land = F.d[1] >= 0 ? 1 : -1;   // land：本地 +u 端朝陆地（南）时为 +1
  const deckM = concrete(0xa39f95), pileM = concrete(0x6d6a64);
  const white = std({ color: 0xf3efe4, roughness: 0.88, emissive: 0xffe4c0, emissiveIntensity: 0.34, gradY: [y0 + 10, y0] });
  const teal = std({ color: 0x4c6c63, roughness: 0.7 }), roofM = std({ color: 0x567570, roughness: 0.8, side: THREE.DoubleSide });
  const winM = std({ color: 0x26343c, roughness: 0.2, metalness: 0.5, emissive: 0xffe2b4, emissiveIntensity: 1.3 });
  g.add(box(deckM, 0, y0 - 0.5, 0, 2 * Lu, 1.0, 2 * Lv));
  for (let u = -(Lu - 3); u <= Lu - 3; u += 6) for (const v of [-(Lv - 2.2), Lv - 2.2]) g.add(cyl(pileM, u, (y0 - 7) / 2, v, 0.8, y0 + 5, 10));
  const su = Lu - 11, sv = Lv - 5.5, Hw = clock ? 10 : 8;
  g.add(box(white, 0, y0 + Hw / 2, 0, 2 * su, Hw, 2 * sv));
  for (const s of [-1, 1]) g.add(box(winM, 0, y0 + 4.4, s * (sv + 0.08), 2 * su - 8, 2.8, 0.2));
  for (const s of [-1, 1]) g.add(box(winM, s * (su + 0.08), y0 + 2.2, 0, 0.2, 4.4, 7));
  g.add(box(teal, 0, y0 + Hw + 0.25, 0, 2 * su + 1.0, 0.5, 2 * sv + 1.0));
  g.add(hipRoof(roofM, su + 0.7, sv + 0.7, y0 + Hw + 0.5, 2.8, Math.max(0.5, su - sv * 0.95)));
  if (clock) {
    const tc = land * (Lu - 5.0);
    g.add(box(white, tc, y0 + 9.75, 0, 6, 19.5, 6));
    for (const [y, s, t] of [[4.6, 6.3, 0.35], [13.0, 6.6, 0.5], [19.4, 7.0, 0.6]]) g.add(box(teal, tc, y0 + y, 0, s, t, s));
    const face = new THREE.MeshBasicMaterial({ map: clockDial() });
    for (const [du, dv, ry] of [[3.03, 0, Math.PI / 2], [-3.03, 0, -Math.PI / 2], [0, 3.03, 0], [0, -3.03, Math.PI]]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3.8), face); f.position.set(tc + du, y0 + 16.3, dv); f.rotation.y = ry; g.add(f); }
    const cone = new THREE.Mesh(new THREE.ConeGeometry(4.9, 3.4, 4), teal); cone.rotation.y = Math.PI / 4; cone.position.set(tc, y0 + 21.2, 0); cone.castShadow = true; g.add(cone);
    g.add(cyl(teal, tc, y0 + 23.6, 0, 0.12, 2.4, 6)); const s = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), teal); s.position.set(tc, y0 + 24.9, 0); g.add(s);
  }
  ctx.register({ key: L.key, id: L.id, name, nameEn, height: h, year, levels: '', desc, group: g });
  return 1;
}

// 程序化立面贴图：白天图 + 夜间亮窗图（8×8 个窗格，可平铺）
function facadeTex(wall, glassC, lit, seed = 1, frame = null) {
  let s = seed * 9301 + 49297; const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = 256; return [c, c.getContext('2d')]; };
  const [c, x] = mk(), [e, xe] = mk(); const h2c = (v) => '#' + v.toString(16).padStart(6, '0');
  x.fillStyle = h2c(wall); x.fillRect(0, 0, 256, 256); xe.fillStyle = '#000'; xe.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    const px = i * 32, py = j * 32;
    if (frame) { x.fillStyle = frame; x.fillRect(px + 4, py + 4, 24, 26); }
    const k = 0.82 + rnd() * 0.36; const r = Math.min(255, ((glassC >> 16) & 255) * k), g2 = Math.min(255, ((glassC >> 8) & 255) * k), b = Math.min(255, (glassC & 255) * k);
    x.fillStyle = `rgb(${r | 0},${g2 | 0},${b | 0})`; x.fillRect(px + 6, py + 6, 20, 22);
    if (rnd() < lit) { const warm = rnd() < 0.7, k2 = 0.55 + rnd() * 0.45; xe.fillStyle = warm ? `rgba(255,${(190 * k2 + 30) | 0},${(110 * k2) | 0},1)` : `rgba(${(200 * k2 + 20) | 0},${(220 * k2 + 20) | 0},255,1)`; xe.fillRect(px + 6, py + 6, 20, 22); }
  }
  const t = (cv) => { const tx = new THREE.CanvasTexture(cv); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; return tx; };
  return { map: t(c), emap: t(e) };
}

// 通用“真实轮廓 + 立面贴图”楼体（屋顶为素色）
function simpleTower(ctx, L, o) {
  const { map, emap } = facadeTex(o.wall ?? 0xd8d6d0, o.glassC ?? 0x2b3a46, o.lit ?? 0.4, o.seed ?? 3, o.frame ?? null);
  const cw = o.cellW ?? 3, fh = o.floorH ?? 3.6; map.repeat.set(1 / (cw * 8), 1 / (fh * 8)); emap.repeat.copy(map.repeat);
  const wallMat = std({ map, emissiveMap: emap, nightMap: true, emissiveIntensity: o.nightI ?? 1.1, roughness: o.roughness ?? 0.5, metalness: o.metalness ?? 0.1, envMapIntensity: 0.9 });
  const roofMat = concrete(0x8f8d88);
  const g = new THREE.Group(); ctx.root.add(g);
  g.add(extrude(L.r, L.g - 1, L.g + o.h, [roofMat, wallMat], { shadow: true }));
  const bb = ringBBox(L.r[0]); const cx = bb.cx, cz = bb.cz, w = Math.min(bb.w, bb.d);
  if (o.h > 30 && w > 14) g.add(box(concrete(0xa9a7a1), cx, L.g + o.h + 1.6, cz, w * 0.28, 3.2, w * 0.24));   // 屋顶设备房
  if (o.h > 100) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), lamp(0xff2010, 3)); b.position.set(cx, L.g + o.h + 4.6, cz); g.add(b); }
  ctx.register({ key: L.key, id: L.id, name: o.name, nameEn: o.nameEn, height: o.h, year: o.year || '', levels: o.levels || '', desc: o.desc || '', group: g, lines: o.lines });
  return g;
}

// 终审法院大楼（1912 年落成的前最高法院，后为立法会大楼）：红砖白灰泥的新古典主义建筑，北面柱廊与山花、中央圆顶塔
function buildCFA(ctx, L) {
  const g = simpleTower(ctx, L, { h: 11, name: '终审法院大楼', nameEn: 'Court of Final Appeal Building', year: '1912', levels: '2', seed: 11, wall: 0x9b5b45, glassC: 0x1f262a, lit: 0.12, cellW: 5, floorH: 5.6, frame: '#efe9da', nightI: 0.5,
    desc: '1912 年落成，原为最高法院大楼，后曾作立法局/立法会大楼，2015 年起为终审法院。新古典主义风格，正面有爱奥尼柱廊与山花，中央耸立圆顶塔楼，是全国重点文物保护单位。', lines: [['风格', '新古典主义'], ['建筑师', 'Aston Webb, E. Ingress Bell']] });
  const bb = ringBBox(L.r[0]); const y0 = L.g; const white = std({ color: 0xefe9da, roughness: 0.85, emissive: 0xffe8c8, emissiveIntensity: 0.3, gradY: [y0 + 16, y0] });
  const zn = bb.minz - 1.3;
  for (const dx of [-7.5, -2.5, 2.5, 7.5]) g.add(cyl(white, bb.cx + dx, y0 + 4.6, zn, 0.72, 9.2, 14));
  g.add(box(white, bb.cx, y0 + 9.7, zn, 21, 1.0, 3.4));
  const tri = new THREE.Shape([new THREE.Vector2(-11.5, 0), new THREE.Vector2(11.5, 0), new THREE.Vector2(0, 4.2)]);
  const ped = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 3.4, bevelEnabled: false }), white); ped.rotation.y = Math.PI; ped.position.set(bb.cx, y0 + 10.2, zn + 1.7); ped.castShadow = true; g.add(ped);
  g.add(cyl(white, bb.cx, y0 + 13.5, bb.cz, 4.2, 5, 12));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(4.5, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), std({ color: 0xd9d4c6, roughness: 0.7, metalness: 0.2 })); dome.position.set(bb.cx, y0 + 16, bb.cz); dome.castShadow = true; g.add(dome);
  g.add(cyl(white, bb.cx, y0 + 21.4, bb.cz, 0.5, 2.0, 8));
  return 1;
}

export function build(ctx) {
  let n = 0;
  const one = (key) => ctx.find(key)[0];
  // ---- 中环码头群
  const PIERS = [
    ['cpier7', true, '中环天星码头', 'Central Star Ferry Pier (Pier 7)', 14, '2006', '天星小轮中环—尖沙咀航线的港岛端码头，2006 年随中环填海区落成，沿用二十世纪初的码头风格，设有钟楼。'],
    ['cpier8', true, '中环8号码头', 'Central Pier 8', 14, '2006', '与 7 号码头同款的维多利亚式码头，顶层为公众观景平台，可眺望维多利亚港与九龙半岛。'],
    ['cpier2', false, '中环2号码头', 'Central Pier 2', 14, '2006', '服务新界马湾珀丽湾的渡轮码头。'],
    ['cpier3', false, '中环3号码头', 'Central Pier 3', 10, '2006', '服务大屿山愉景湾的渡轮码头。'],
    ['cpier4', false, '中环4号码头', 'Central Pier 4', 10, '2006', '往来大屿山梅窝与坪洲的渡轮码头。'],
    ['cpier5', false, '中环5号码头', 'Central Pier 5', 10, '2006', '往来长洲的渡轮码头。'],
    ['cpier6', false, '中环6号码头', 'Central Pier 6', 10, '2006', '往来红磡及大屿山梅窝的渡轮码头。'],
  ];
  for (const [k, clock, name, nameEn, h, year, desc] of PIERS) { const L = one(k); if (L) n += buildPier(ctx, L, { clock, name, nameEn, h, year, desc }); }
  { const L = one('cpierhall'); if (L) { // 中环码头连接大楼：白色基座 + 通高玻璃 + 檐口
      const g = new THREE.Group(); ctx.root.add(g); const y0 = L.g; const ring = L.r[0]; const [cx, cz] = ringCentroid(ring);
      const inset = ring.map(([x, z]) => [cx + (x - cx) * 0.93, cz + (z - cz) * 0.86]);
      g.add(extrude([ring], y0 - 1, y0 + 4, std({ color: 0xf1eee6, roughness: 0.85 }), { shadow: true }));
      g.add(extrude([inset], y0 + 4, y0 + 12, std({ color: 0x2a3a44, roughness: 0.15, metalness: 0.6, envMapIntensity: 1.2, emissive: 0xffe2b4, emissiveIntensity: 0.9 }), { shadow: true }));
      g.add(extrude([ring], y0 + 12, y0 + 13.6, std({ color: 0x4c6c63, roughness: 0.7 }), { shadow: true }));
      g.add(extrude([ring], y0 + 13.6, y0 + 14.6, concrete(0x9a978f), { shadow: true }));
      ctx.register({ key: 'cpierhall', id: L.id, name: '中环码头连接大楼', nameEn: 'Central Terminal Building', height: 14, year: '2006', levels: '', desc: '连接中环各渡轮码头与海滨长廊的长形大楼，内设候船设施与商铺，是中环码头区的枢纽。', group: g }); n++; } }
  // ---- 香港大会堂（1962）：高座为办公楼，低座内设音乐厅及剧院
  { const Ls = ctx.find('cityhall'); const hi = Ls.find((e) => e.h > 40), lo = Ls.find((e) => e.h <= 40);
    if (hi) n += !!simpleTower(ctx, { ...hi, key: 'cityhall-h' }, { h: hi.h, name: '香港大会堂高座', nameEn: 'Hong Kong City Hall (High Block)', year: '1962', levels: '12', wall: 0xe9e7e1, glassC: 0x2a343a, lit: 0.35, cellW: 2.6, floorH: 4.4, seed: 5, desc: '香港大会堂 1962 年落成，是香港首座公共文化设施；高座内设展览馆与图书馆。' });
    if (lo) n += !!simpleTower(ctx, { ...lo, key: 'cityhall-l' }, { h: lo.h, name: '香港大会堂低座', nameEn: 'Hong Kong City Hall (Low Block)', year: '1962', levels: '3', wall: 0xf0eee8, glassC: 0x27323a, lit: 0.3, cellW: 4.5, floorH: 7, seed: 6, desc: '低座内设 1,432 座的音乐厅、463 座的剧院及展览厅，是香港表演艺术的重要场地。' }); }
  { const L = one('cfa'); if (L) n += buildCFA(ctx, L); }
  { const L = one('henderson'); if (L) n += !!simpleTower(ctx, L, { h: 190, name: 'The Henderson', nameEn: 'The Henderson', year: '2024', levels: '36', wall: 0xcfe0ea, glassC: 0xa2c0cf, lit: 0.35, cellW: 2.2, floorH: 4.2, metalness: 0.6, roughness: 0.2, seed: 7, nightI: 0.8, desc: '位于中环美利道的甲级商厦，2024 年落成，由扎哈·哈迪德建筑师事务所设计，立面如层层绽放的花瓣。' }); }
  { const L = one('exchpod'); if (L) n += !!simpleTower(ctx, L, { h: 15, name: '交易广场基座', nameEn: 'Exchange Square Podium', year: '1985', levels: '3', wall: 0xd9d4ca, glassC: 0x2f3c46, lit: 0.3, cellW: 3.5, floorH: 7.5, seed: 8, desc: '交易广场三座办公大楼的共同基座，内设香港交易所展览馆与商场。' }); }
  { const EX = [['交易广场第一座', 'One Exchange Square', 188, 52, 21], ['交易广场第二座', 'Two Exchange Square', 188, 52, 22], ['交易广场第三座', 'Three Exchange Square', 144, 32, 23]];
    ctx.find('exch').forEach((L, i) => { const [nm, en, h, lv, sd] = EX[i] || EX[0]; n += !!simpleTower(ctx, L, { h, name: nm, nameEn: en, year: '1985', levels: '' + lv, wall: 0xbfb4a4, glassC: 0x35424c, lit: 0.45, cellW: 2.8, floorH: 3.6, seed: sd, desc: '交易广场是香港交易所的发源地，1985 年落成，由三座花岗岩与玻璃幕墙的办公大楼组成，基座曾设有交易大堂。' }); }); }
  { const L = one('forum'); if (L) n += !!simpleTower(ctx, L, { h: 35, name: '富临阁', nameEn: 'The Forum', year: '1985', levels: '9', wall: 0xd3cec4, glassC: 0x2f3c46, lit: 0.3, cellW: 3.2, floorH: 3.8, seed: 31, desc: '交易广场的附属商业楼，顶层与交易广场基座平台相连，现为餐饮场所。' }); }
  { const Ls = ctx.find('far east'); const t = Ls.find((e) => e.h > 100), p = Ls.find((e) => e.h <= 100);
    if (t) n += !!simpleTower(ctx, { ...t, key: 'far east-t' }, { h: 176, name: '远东金融中心', nameEn: 'Far East Finance Centre', year: '1982', levels: '45', wall: 0xb59a74, glassC: 0x8a7048, lit: 0.45, cellW: 2.4, floorH: 3.7, metalness: 0.5, roughness: 0.3, seed: 41, desc: '金钟海滨的甲级商厦，1982 年落成，古铜色玻璃幕墙，顶层设旋转餐厅。' });
    if (p) n += !!simpleTower(ctx, { ...p, key: 'far east-p' }, { h: 35, name: '远东金融中心基座', nameEn: 'Far East Finance Centre Podium', year: '1982', levels: '9', wall: 0xcfc9bd, glassC: 0x2f3c46, lit: 0.3, cellW: 3.4, floorH: 3.9, seed: 42, desc: '' }); }
  { const AD = [['海富中心一座', 'Admiralty Centre Tower 1', 126, 36, 51], ['海富中心二座', 'Admiralty Centre Tower 2', 104, 29, 52]];
    ctx.find('admiralty').sort((a, b) => b.h - a.h).forEach((L, i) => { const [nm, en, h, lv, sd] = AD[i]; n += !!simpleTower(ctx, L, { h, name: nm, nameEn: en, year: '1980', levels: '' + lv, wall: 0xd5d8da, glassC: 0x3b4a56, lit: 0.4, cellW: 2.6, floorH: 3.5, seed: sd, desc: '海富中心位于金钟海富中心商场之上，1980 年落成，基座为商场及行人天桥网络枢纽。' }); }); }
  { const Ls = ctx.find('united'); const t = Ls.find((e) => e.h > 100), p = Ls.find((e) => e.h <= 100);
    if (t) n += !!simpleTower(ctx, { ...t, key: 'united-t' }, { h: 140, name: '统一中心', nameEn: 'United Centre', year: '1981', levels: '37', wall: 0xe2e2de, glassC: 0x2c3a44, lit: 0.35, cellW: 2.8, floorH: 3.7, seed: 61, desc: '金钟夏悫道的办公楼，1981 年落成，低层为统一商场并连接金钟站的行人天桥。' });
    if (p) n += !!simpleTower(ctx, { ...p, key: 'united-p' }, { h: 35, name: '统一中心基座', nameEn: 'United Centre Podium', year: '1981', levels: '9', wall: 0xd8d5cc, glassC: 0x2f3c46, lit: 0.3, cellW: 3.4, floorH: 3.9, seed: 62, desc: '' }); }
  { const Ls = ctx.find('shuntak'); const t = Ls.find((e) => e.h > 100), p = Ls.find((e) => e.h <= 100);
    if (t) n += !!simpleTower(ctx, { ...t, key: 'shuntak-t' }, { h: 163.9, name: '招商局大厦', nameEn: 'China Merchants Tower', year: '1985', levels: '41', wall: 0xcfd6da, glassC: 0x4a5a66, lit: 0.4, cellW: 2.6, floorH: 3.8, seed: 71, desc: '上环信德中心的办公楼，1985 年落成，与港澳码头相连。' });
    if (p) n += !!simpleTower(ctx, { ...p, key: 'shuntak-p' }, { h: 17.1, name: '信德中心', nameEn: 'Shun Tak Centre', year: '1985', levels: '4', wall: 0xe4e2dc, glassC: 0x2f3c46, lit: 0.3, cellW: 3.6, floorH: 4.3, seed: 72, desc: '信德中心位于上环干诺道中，内设港澳客轮码头（往澳门及珠三角）、商场与多座办公大楼。' }); }
  { const L = one('fourseasons'); if (L) { n += !!simpleTower(ctx, { ...L, key: 'fourseasons-p' }, { h: 18, name: '香港四季酒店基座', nameEn: 'Four Seasons Hotel Podium', year: '2005', levels: '5', wall: 0xdcd8d0, glassC: 0x2f3c46, lit: 0.3, cellW: 3.6, floorH: 3.6, seed: 81, desc: '' });
      const bb = ringBBox(L.r[0]); const cx = bb.cx, cz = bb.cz - 12, hx = 25, hz = 20; const ring = [[cx - hx, cz - hz], [cx + hx, cz - hz], [cx + hx, cz + hz], [cx - hx, cz + hz]];
      n += !!simpleTower(ctx, { ...L, key: 'fourseasons-t', id: L.id + '-t', r: [ring] }, { h: 206, name: '香港四季酒店', nameEn: 'Four Seasons Hotel Hong Kong', year: '2005', levels: '65', wall: 0xd9d7d1, glassC: 0x3a4a56, lit: 0.5, cellW: 2.8, floorH: 3.1, seed: 82, desc: '中环海滨的国际级酒店，2005 年落成，楼高 65 层，设 399 间客房及套房，可俯瞰维多利亚港。' }); } }
  return n;
}
