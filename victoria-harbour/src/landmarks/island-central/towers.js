// 中环/金钟塔楼：怡和大厦（舷窗圆窗）、中环中心（夜间彩色灯带）、长江集团中心（深色镜面玻璃）、力宝中心（横向条带 + 缺口）。
import { std } from '../../core/mats.js';
import { curtainTex, curtainMat, loft, capGeometry, mesh, mergeGeos, boxGeo, beacon, ringCenter, perimeter, simplifyRing, faceQuad, faceNormal, rng, css } from './util.js';

const rotOf = (dx, dz) => Math.atan2(-dz, dx);      // 使 box 局部 x 轴沿 (dx,dz)
const litMats = {};                                 // 颜色 → 夜间发光材质（同色共用，减少材质数）
const glowMat = (hex, k = 2.2) => { const id = hex + '|' + k; return litMats[id] || (litMats[id] = std({ color: 0x74787e, roughness: 0.5, metalness: 0.2, emissive: hex, emissiveIntensity: k })); };
const roofMat = () => std({ color: 0x8e949a, roughness: 0.85, metalness: 0.1 });
const equipMat = () => std({ color: 0xc9ced3, roughness: 0.7, metalness: 0.2 });

/** 每面独立贴图的塔身：对环的每条长边建一张带 UV 归一化的竖直面 */
function perFaceShell(ring, O, y0, y1, makeMat, minLen = 6) {
  const out = [], rest = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length]; const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < minLen) { rest.push(faceQuad(a, b, O, y0, y1)); continue; }
    out.push({ geo: faceQuad(a, b, O, y0, y1, { uScale: len, vScale: y1 - y0, v0: y0 }), mat: makeMat(len, y1 - y0, i) });
  }
  return { faces: out, rest };
}

// ---------------------------------------------------------------- 怡和大厦
/** 舷窗圆窗贴图：面板底 + 每层一排圆形窗（白色圆环框 + 反射玻璃），夜间部分圆窗亮灯 */
function portholeTex(w, h, o) {
  const ppm = o.ppm ?? 4.5, W = Math.round(w * ppm), Hh = Math.round(h * ppm);
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = Hh; return [c, c.getContext('2d')]; };
  const [c, x] = mk(), [e, xe] = mk(), [mc, xm] = mk();
  const R = rng(o.seed ?? 5);
  const panel = o.panel ?? [214, 218, 222], seam = o.seam ?? [182, 187, 192], ringCol = o.ring ?? [240, 242, 244];
  const mrPanel = `rgb(0,${Math.round((o.frameRough ?? 0.55) * 255)},${Math.round((o.frameMetal ?? 0.1) * 255)})`;
  const mrGlass = `rgb(0,${Math.round((o.glassRough ?? 0.1) * 255)},${Math.round((o.glassMetal ?? 0.8) * 255)})`;
  x.fillStyle = css(panel); x.fillRect(0, 0, W, Hh); xm.fillStyle = mrPanel; xm.fillRect(0, 0, W, Hh); xe.fillStyle = '#000'; xe.fillRect(0, 0, W, Hh);
  const cw = o.cw ?? 3.42, ch = o.ch ?? 3.37, rad = (o.rad ?? 1.0) * ppm;
  const nx = Math.floor(w / cw), x0 = (w - nx * cw) / 2, ny = Math.floor(h / ch);
  // 面板分缝
  x.fillStyle = css(seam);
  for (let j = 0; j <= ny; j++) x.fillRect(0, Hh - j * ch * ppm - 0.5, W, 1.5);
  for (let i = 0; i <= nx; i++) x.fillRect((x0 + i * cw) * ppm - 0.5, 0, 1.5, Hh);
  const lit = o.lit ?? 0.3, litWarm = o.litWarm ?? 0.6;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const cx = (x0 + (i + 0.5) * cw) * ppm, cy = Hh - (j + 0.5) * ch * ppm;
    x.fillStyle = css(ringCol); x.beginPath(); x.arc(cx, cy, rad + 2.5, 0, Math.PI * 2); x.fill();
    const gr = x.createRadialGradient(cx - rad * 0.35, cy - rad * 0.35, rad * 0.15, cx, cy, rad);
    gr.addColorStop(0, css([150, 178, 200])); gr.addColorStop(0.5, css(o.glass ?? [66, 92, 114])); gr.addColorStop(1, css([40, 56, 72]));
    x.fillStyle = gr; x.beginPath(); x.arc(cx, cy, rad, 0, Math.PI * 2); x.fill();
    xm.fillStyle = mrGlass; xm.beginPath(); xm.arc(cx, cy, rad, 0, Math.PI * 2); xm.fill();
    // 竖向细分梃
    x.fillStyle = css(ringCol, 0.8); x.fillRect(cx - 0.7, cy - rad, 1.4, rad * 2);
    if (R() < lit) { const warm = R() < litWarm, b = 0.5 + 0.5 * R(); const col = warm ? [255, 214, 150] : [210, 228, 255]; xe.fillStyle = css([col[0] * b, col[1] * b, col[2] * b]); xe.beginPath(); xe.arc(cx, cy, rad * 0.92, 0, Math.PI * 2); xe.fill(); }
  }
  return { canvases: { c, e, mc }, ppm, w, h };
}

export function buildJardine(ctx) {
  const [L] = ctx.find('jardine'); if (!L) return 0;
  const T = ctx.THREE; const g = new T.Group(); g.name = 'jardine'; ctx.root.add(g);
  const ring = simplifyRing(L.r[0], 1.2); const O = ringCenter(ring); const g0 = L.g;
  const H = 178.5, FH = H / 53;
  const texOf = (w, h, seed) => { const pt = portholeTex(w, h, { seed, cw: 3.42, ch: FH, rad: 1.02, lit: 0.28, litWarm: 0.65, ppm: 4.5 });
    const mk = (cv, srgb) => { const t = new T.CanvasTexture(cv); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; };
    return { map: mk(pt.canvases.c, true), emap: mk(pt.canvases.e, true), mr: mk(pt.canvases.mc, false), tile: false }; };
  const { faces, rest } = perFaceShell(ring, O, g0 - 2, g0 + H, (w, h, i) => curtainMat(texOf(w, h, 41 + i), { envMapIntensity: 1.25 }));
  for (const f of faces) g.add(mesh(f.geo, f.mat));
  g.add(mesh(mergeGeos(rest), std({ color: 0xd5d9dd, roughness: 0.6, metalness: 0.1 })));
  g.add(mesh(capGeometry(ring, g0 + H), roofMat()));
  // 屋顶设备间/机房
  g.add(mesh(mergeGeos([boxGeo(O[0], g0 + H + 4.5, O[1], 24, 9, 14, rotOf(ring[2][0] - ring[1][0], ring[2][1] - ring[1][1])), boxGeo(O[0] + 10, g0 + H + 2, O[1] - 8, 8, 4, 6)]), equipMat()));
  g.add(beacon(O[0] - 11, g0 + H + 9.6, O[1] + 6, 0.8), beacon(O[0] + 11, g0 + H + 9.6, O[1] - 6, 0.8));
  ctx.register({ key: 'jardine', id: L.id, name: '怡和大厦', nameEn: 'Jardine House', height: 178.5, year: '1972', levels: '53',
    desc: '位于中环康乐广场1号、俯瞰维港的办公楼，1972 年落成时是亚洲最高的建筑。立面以上千个圆形“舷窗”窗配白色铝质窗框闻名，是香港现代主义写字楼的代表。',
    group: g, lines: [['建筑师', 'Palmer & Turner（巴马丹拿）'], ['地址', '中环康乐广场 1 号']] });
  return 1;
}

// ---------------------------------------------------------------- 中环中心
export function buildCenter(ctx) {
  const [L] = ctx.find('center'); if (!L) return 0;
  const g = new ctx.THREE.Group(); g.name = 'center'; ctx.root.add(g);
  const ring = simplifyRing(L.r[0], 1.0); const O = ringCenter(ring); const g0 = L.g;
  const H = 346, topS = 0.93, yBody = g0 + H - 6, per = perimeter(ring);
  const tex = curtainTex({ w: per, h: H, ppm: 3, cell: [2.0, 4.3], glass: [128, 140, 150], glassVar: 12, frame: [214, 216, 220], frameW: 2, lit: 0.3, litWarm: 0.35, litRows: 0.3, seed: 31, glassRough: 0.1, glassMetal: 0.75 });
  g.add(mesh(loft(ring, [{ y: g0 - 2, s: 1.0 }, { y: g0 + 25, s: 1.0 }, { y: yBody, s: topS }], { uScale: per, vScale: H, v0: g0 }), curtainMat(tex, { envMapIntensity: 1.2 })));
  g.add(mesh(capGeometry(ring, yBody, topS, O), roofMat()));
  g.add(mesh(capGeometry(ring, g0 - 2, 1.0, O, true), roofMat()));
  // 顶部收束的小八角体 + 发光环
  g.add(mesh(loft(ring, [{ y: yBody, s: topS * 0.55 }, { y: g0 + H - 1, s: topS * 0.42 }], { uScale: per, vScale: H, v0: g0 }), curtainMat(tex, { envMapIntensity: 1.2 })));
  g.add(mesh(mergeGeos(ring.map((p, i) => { const q = ring[(i + 1) % ring.length]; const ax = O[0] + (p[0] - O[0]) * topS * 0.56, az = O[1] + (p[1] - O[1]) * topS * 0.56, bx = O[0] + (q[0] - O[0]) * topS * 0.56, bz = O[1] + (q[1] - O[1]) * topS * 0.56; return boxGeo((ax + bx) / 2, yBody + 0.6, (az + bz) / 2, Math.hypot(bx - ax, bz - az) + 0.5, 1.2, 1.2, rotOf(bx - ax, bz - az)); })), glowMat(0xe8f4ff, 2.4)));
  // 夜景：八个竖向转角灯柱（分段变色）+ 每两层一圈水平彩色灯带
  const pal = [0xff3cac, 0x35d6ff, 0x5a7bff, 0xffd84a, 0x4dffa0, 0xff5a5a];
  const strips = pal.map(() => []);
  const scaleAt = (y) => 1.0 - (1 - topS) * Math.min(1, Math.max(0, (y - g0 - 25) / (yBody - g0 - 25)));
  const nb = 14, segH = (H - 46) / nb;
  for (let i = 0; i < ring.length; i += 2) {
    const p = ring[i]; const dx = p[0] - O[0], dz = p[1] - O[1]; const l = Math.hypot(dx, dz);
    for (let b = 0; b < nb; b++) { const y0 = g0 + 24 + b * segH; const sc = scaleAt(y0 + segH / 2); strips[(b * 3 + i) % pal.length].push(boxGeo(O[0] + dx * sc + dx / l * 0.45, y0 + segH / 2, O[1] + dz * sc + dz / l * 0.45, 0.6, segH - 0.8, 0.6)); }
  }
  const FH = (H - 6) / 73;
  for (let f = 6; f < 72; f += 2) {
    const y = g0 + f * FH; const sc = scaleAt(y);
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length]; const ax = O[0] + (a[0] - O[0]) * sc, az = O[1] + (a[1] - O[1]) * sc, bx = O[0] + (b[0] - O[0]) * sc, bz = O[1] + (b[1] - O[1]) * sc;
      const [nx, nz] = faceNormal(a, b, O); const len = Math.hypot(bx - ax, bz - az);
      strips[((f >> 1) + i) % pal.length].push(boxGeo((ax + bx) / 2 + nx * 0.3, y, (az + bz) / 2 + nz * 0.3, len + 0.4, 0.35, 0.35, rotOf(bx - ax, bz - az)));
    }
  }
  for (let c = 0; c < pal.length; c++) { const m = mesh(mergeGeos(strips[c]), glowMat(pal[c], 2.0), { shadow: false }); g.add(m); }
  g.add(beacon(O[0], g0 + H + 0.6, O[1], 1.0));
  ctx.register({ key: 'center', id: L.id, name: '中环中心', nameEn: 'The Center', height: 346, year: '1998', levels: '73',
    desc: '位于中环皇后大道中99号的摩天大楼，1998 年落成，以八边形平面和不锈钢与玻璃幕墙著称。夜间楼体布满可变色的霓虹灯带，色彩沿楼层与转角流转，是中环夜景中最夺目的地标之一。',
    group: g, lines: [['地址', '中环皇后大道中 99 号'], ['夜景', '楼体彩色霓虹灯带']] });
  return 1;
}

// ---------------------------------------------------------------- 长江集团中心
export function buildCKC(ctx) {
  const [L] = ctx.find('ckc'); if (!L) return 0;
  const g = new ctx.THREE.Group(); g.name = 'ckc'; ctx.root.add(g);
  const ring = simplifyRing(L.r[0], 1.0); const O = ringCenter(ring); const g0 = L.g;
  const H = 283, per = perimeter(ring);
  const tex = curtainTex({ w: per, h: H, ppm: 3, cell: [2.0, 4.5], glass: [74, 80, 88], glassVar: 8, frame: [126, 130, 134], frameW: 1.4, lit: 0.3, litWarm: 0.75, litRows: 0.5, seed: 51, glassRough: 0.06, glassMetal: 0.9, frameRough: 0.4, frameMetal: 0.3 });
  g.add(mesh(loft(ring, [{ y: g0 - 2, s: 1.0 }, { y: g0 + H }], { uScale: per, vScale: H, v0: g0 }), curtainMat(tex, { envMapIntensity: 1.4 })));
  g.add(mesh(capGeometry(ring, g0 + H), roofMat()));
  // 顶部退台机房
  g.add(mesh(loft(ring, [{ y: g0 + H, s: 0.62 }, { y: g0 + H + 7, s: 0.62 }], { uScale: per, vScale: H, v0: g0 }), curtainMat(tex, { envMapIntensity: 1.4 })));
  g.add(mesh(capGeometry(ring, g0 + H + 7, 0.62, O), roofMat()));
  g.add(mesh(boxGeo(O[0], g0 + H + 9, O[1], 12, 4, 8), equipMat()));
  g.add(beacon(O[0], g0 + H + 11.4, O[1], 1.0));
  ctx.register({ key: 'ckc', id: L.id, name: '长江集团中心', nameEn: 'Cheung Kong Center', height: 283, year: '1999', levels: '62',
    desc: '位于中环皇后大道中2号的摩天大楼，1999 年落成。方正简洁的立方体造型配深色镜面玻璃幕墙，夜间逐层亮起的横向灯带勾勒出楼体轮廓，与相邻的中银大厦、汇丰总行大厦形成经典的中环天际线组合。',
    group: g, lines: [['地址', '中环皇后大道中 2 号']] });
  return 1;
}

// ---------------------------------------------------------------- 力宝中心
export function buildLippo(ctx) {
  const all = ctx.find('lippo'); if (!all.length) return 0;
  const T = ctx.THREE; const g = new T.Group(); g.name = 'lippo'; ctx.root.add(g);
  let n = 0;
  const podium = all.find((l) => l.id === 'w47174644');
  if (podium) {
    const ring = simplifyRing(podium.r[0], 1.0); const O = ringCenter(ring); const g0 = podium.g, H = 35, per = perimeter(ring);
    const tex = curtainTex({ w: per, h: H, ppm: 3, cell: [2.0, 4.0], glass: [72, 80, 88], glassVar: 8, frame: [196, 192, 186], frameW: 2.4, lit: 0.25, litWarm: 0.7, seed: 61 });
    g.add(mesh(loft(ring, [{ y: g0 - 2, s: 1.0 }, { y: g0 + H }], { uScale: per, vScale: H, v0: g0 }), curtainMat(tex, { envMapIntensity: 1.2 })));
    g.add(mesh(capGeometry(ring, g0 + H), roofMat()));
    g.add(mesh(mergeGeos([boxGeo(O[0] - 10, g0 + H + 3, O[1] + 20, 20, 6, 12), boxGeo(O[0] + 25, g0 + H + 2, O[1] - 10, 14, 4, 10)]), equipMat()));
    const pg = new T.Group(); pg.name = 'lippo-podium'; pg.add(...g.children.splice(0)); g.add(pg);
    ctx.register({ key: 'lippo', id: podium.id, name: '力宝中心（基座）', nameEn: 'Lippo Centre (Podium)', height: 35, levels: '9', group: pg }); n++;
  }
  const towers = [
    { id: 'w107336260', name: '力宝中心第一座', nameEn: 'Lippo Centre Tower 1', H: 172, lv: '45', notchV: 1, n0: 0.62, n1: 0.86, seed: 62 },
    { id: 'w107336263', name: '力宝中心第二座', nameEn: 'Lippo Centre Tower 2', H: 186, lv: '48', notchV: 5, n0: 0.55, n1: 0.78, seed: 63 },
  ];
  for (const t of towers) {
    const L = all.find((l) => l.id === t.id); if (!L) continue;
    const ring = simplifyRing(L.r[0], 1.0); const O = ringCenter(ring); const g0 = L.g; const per = perimeter(ring); const H = t.H;
    const FH = H / parseFloat(t.lv);
    const tex = curtainTex({ w: per, h: H, ppm: 3, cell: [2.0, FH], glass: [56, 68, 80], glassVar: 8, frame: [228, 231, 234], frameW: 2, spandrel: { f: 0.42, color: [226, 229, 232] }, lit: 0.32, litWarm: 0.45, litRows: 0.18, seed: t.seed, glassRough: 0.08, glassMetal: 0.85 });
    const mat = curtainMat(tex, { envMapIntensity: 1.35 });
    const tg = new T.Group(); tg.name = 'lippo-' + t.id;
    // 立面缺口：把某个转角顶点在该高度区间向内推 9 m
    const v = ring[t.notchV]; const dx = v[0] - O[0], dz = v[1] - O[1]; const l = Math.hypot(dx, dz);
    const off = ring.map(() => [0, 0]); off[t.notchV] = [-dx / l * 9, -dz / l * 9];
    const ya = g0 + H * t.n0, yb = g0 + H * t.n1;
    tg.add(mesh(loft(ring, [{ y: g0 - 2, s: 1.0 }, { y: ya, s: 1.0 }, { y: ya + 1.2, s: 1.0, off }, { y: yb - 1.2, s: 1.0, off }, { y: yb, s: 1.0 }, { y: g0 + H, s: 1.0 }], { uScale: per, vScale: H, v0: g0 }), mat));
    tg.add(mesh(capGeometry(ring, g0 + H), roofMat()));
    tg.add(mesh(mergeGeos([boxGeo(O[0], g0 + H + 3.5, O[1], 14, 7, 10, 0.5), boxGeo(O[0] - 9, g0 + H + 2, O[1] + 7, 7, 4, 6)]), equipMat()));
    tg.add(beacon(O[0] + 9, g0 + H + 1, O[1] - 9, 0.8), beacon(O[0] - 9, g0 + H + 1, O[1] + 9, 0.8));
    g.add(tg);
    ctx.register({ key: 'lippo', id: t.id, name: t.name, nameEn: t.nameEn, height: H, year: '1988', levels: t.lv,
      desc: '力宝中心位于金钟道89号，1988 年落成，由保罗·鲁道夫设计，两座塔楼以横向条带和造型独特的缺口被昵称为“树熊”。',
      group: tg, lines: [['建筑师', 'Paul Rudolph（保罗·鲁道夫）'], ['地址', '金钟道 89 号']] }); n++;
  }
  if (!g.children.length) return 0;
  return n;
}
