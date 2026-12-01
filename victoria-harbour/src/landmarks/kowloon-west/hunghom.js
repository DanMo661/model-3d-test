// 红磡 / 黄埔：香港体育馆（红馆）、黄埔号船形商场、黄埔花园各座、红磡码头、都会海逸酒店、九龙海逸君绰酒店。
import * as THREE from 'three';
import { MB, STATS, ccw, centroid, bbox, simplify, scaleRing, rect, rrect, xformRing, facade, facadeTex, plain, glassy, night, canvasTex, arcCrown, textPlane, PI, lerp } from './lib.js';
import { vec } from '../../core/landmark-api.js';

const grp = (ctx, name) => { const g = new THREE.Group(); g.name = name; ctx.root.add(g); return g; };
const perim = (r) => r.reduce((s, p, i) => s + Math.hypot(p[0] - r[(i + r.length - 1) % r.length][0], p[1] - r[(i + r.length - 1) % r.length][1]), 0);
const WARM = [0xffd9a0, 0xffe9c8, 0xd6ecff];

// ================================================================ 香港体育馆（红馆）r19130615
export function buildColiseum(ctx) {
  const L = ctx.find('coliseum')[0]; if (!L) return 0; const g = grp(ctx, 'coliseum');
  const ring = ccw(L.r[0]); const y0 = L.g;
  // 局部坐标：取最长边方向为「南北」轴，得到旋转角（基座为约 104 m 见方、旋转约 6°）
  let bi = 0, bl = 0; for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > bl) { bl = l; bi = i; } }
  const e0 = ring[bi], e1 = ring[(bi + 1) % ring.length]; const south = [(e1[0] - e0[0]) / bl, (e1[1] - e0[1]) / bl]; const rot = Math.atan2(south[0], south[1]); // 局部 +z 轴 → south
  const bb = bbox(ring); const c = [bb.cx, bb.cz]; const T = (u, w) => xformRing([[u, w]], c[0], c[1], rot)[0];
  const P0 = y0 + 4; // 广场/基座面
  // 基座（OSM 轮廓）
  const pod = new MB(); pod.walls(ring, y0 - 2, P0, { tileW: 10, tileH: 10 }); pod.cap(ring, P0, true); pod.mesh(plain(0xc9c5bb, 0.9, 0.02), g, true, 'coliseum-podium');
  // 门厅玻璃体（倒金字塔下方）
  const lob = new MB(); const lr = Array.from({ length: 4 }, (_, k) => { const a = k * PI / 2; return T(37 * Math.cos(a), 37 * Math.sin(a)); });
  lob.loft([{ y: P0, pts: lr }, { y: y0 + 14, pts: lr }], { crease: 0.4, tileW: 8, tileH: 10 });
  lob.mesh(facade({ color: 0x1f2a33, emissive: 0xffe2b8, roughness: 0.3, metalness: 0.4, night: 0.9, envMapIntensity: 1.2 }), g, true, 'coliseum-lobby');
  // 倒金字塔：底面半对角 31 m（y0+14），顶面半对角 50 m（y0+34），白色竖向肋条面层
  const A = 50, B = 31, yb = y0 + 14, yt = y0 + 34;
  const dia = (r) => Array.from({ length: 4 }, (_, k) => { const a = k * PI / 2; return T(r * Math.cos(a), r * Math.sin(a)); });
  const ribs = canvasTex(64, 64, (a, W, H) => { a.fillStyle = '#e9e5da'; a.fillRect(0, 0, W, H); for (let x = 0; x < W; x += 8) { a.fillStyle = '#d3cfc2'; a.fillRect(x, 0, 2, H); } });
  const body = new MB(); body.loft([{ y: yb, pts: dia(B) }, { y: yt, pts: dia(A) }], { crease: 0.3, tileW: 4, tileH: 20, caps: 'end' });
  body.mesh(facade({ map: ribs, emissive: 0xffe4c0, roughness: 0.8, metalness: 0.02, night: 0.55, gradY: [yb, yt] }), g, true, 'coliseum-pyramid');
  // 屋顶（深灰）与顶边 LED 灯带
  const top = dia(A); const led = new MB(); for (let k = 0; k < 4; k++) { const a = top[k], b = top[(k + 1) % 4]; led.strut([a[0], yt + 0.6, a[1]], [b[0], yt + 0.6, b[1]], 0.35, 4); } led.mesh(night({ color: 0x333333, emissive: 0xffffff, emissiveIntensity: 2.2 }), g, false, 'coliseum-led');
  // 南侧入口白色网架雨棚 + 旗杆
  const can = new MB(); const cc = T(0, 62); const cr0 = xformRing(rect(44, 20), cc[0], cc[1], rot); can.walls(cr0, y0 + 11, y0 + 12.4, { tileW: 8, tileH: 2 }); can.cap(cr0, y0 + 12.4, true);
  for (let k = -2; k <= 2; k++) { const p = T(k * 9, 62 + 7), q = T(k * 9, 62 - 7); can.strut([p[0], P0, p[1]], [p[0], y0 + 11, p[1]], 0.35, 6); can.strut([q[0], P0, q[1]], [q[0], y0 + 11, q[1]], 0.35, 6); }
  can.mesh(plain(0xf1f1ee, 0.6, 0.1), g, true, 'coliseum-canopy');
  const flags = new MB(); for (let k = 0; k < 9; k++) { const p = T(-64 + k * 16, 86); flags.strut([p[0], P0, p[1]], [p[0], P0 + 20, p[1]], 0.16, 5); } flags.mesh(plain(0xd8d8d4, 0.4, 0.7), g, true, 'coliseum-flags');
  ctx.register({ key: 'coliseum', id: L.id, name: '香港体育馆（红馆）', nameEn: 'Hong Kong Coliseum', height: 34, year: '1983', levels: '8', desc: '位于红磡站旁的多用途室内场馆，1983 年 4 月启用，由工务司署建筑师设计。上宽下窄的倒金字塔外形是其标志，四面斜墙承托方形屋顶，场内 12,500 个座位无柱遮挡，表演区 42 米乘 42 米。', group: g, lines: [['座位', '12,500'], ['启用', '1983 年 4 月 27 日']], focus: vec(c[0], 22, c[1]) });
  return 1;
}

// ================================================================ 黄埔号 The Whampoa（w151397985）：船形商场
export function buildWhampoa(ctx) {
  const L = ctx.byId('w151397985') || ctx.find('whampoa')[0]; if (!L) return 0; const g = grp(ctx, 'whampoa');
  const ring = ccw(L.r[0]); const c = centroid(ring); const y0 = L.g; const per = perim(ring);
  // 船轴：由船尾（西南）指向船头（东北）
  let bow = ring[0], stern = ring[0]; for (const p of ring) { if (p[1] - p[0] * 0.5 < bow[1] - bow[0] * 0.5) bow = p; if (p[1] - p[0] * 0.5 > stern[1] - stern[0] * 0.5) stern = p; }
  const dir = [(bow[0] - stern[0]), (bow[1] - stern[1])]; const dl = Math.hypot(dir[0], dir[1]); dir[0] /= dl; dir[1] /= dl; const rot = Math.atan2(-dir[0], dir[1]);
  // 船体：外飘舷侧，白色，带蓝/黄饰带与圆窗
  const hullTex = canvasTex(64, 128, (a, W, H) => { a.fillStyle = '#f3f3ef'; a.fillRect(0, 0, W, H); a.fillStyle = '#1f4f9a'; a.fillRect(0, H * 0.30, W, H * 0.07); a.fillStyle = '#e2b230'; a.fillRect(0, H * 0.38, W, H * 0.03); a.fillStyle = '#26323c'; a.beginPath(); a.arc(W / 2, H * 0.62, W * 0.13, 0, PI * 2); a.fill(); });
  const hull = new MB(); const secs = [[y0 - 3, 0.74], [y0 + 1, 0.84], [y0 + 6, 0.95], [y0 + 10, 1.0]].map(([y, s]) => ({ y, pts: scaleRing(ring, s, c) }));
  hull.loft(secs, { crease: 0.5, tileW: 6, tileH: 13, caps: 'end' }); hull.mesh(facade({ map: hullTex, roughness: 0.6, metalness: 0.05, night: 0 }), g, true, 'whampoa-hull');
  // 甲板舱楼（船尾段，5 层）+ 顶部弧形玻璃天棚
  const dh = new MB(); const hc = [c[0] - dir[0] * 8, c[1] - dir[1] * 8]; const hr = xformRing(rrect(24, 46, 5, 3), hc[0], hc[1], rot);
  const pt = facadeTex(22, 5, { wall: 0xf1f1ee, wallTop: 0xe4e4e0, bandH: 0.25, glass: 0x2a3a48, glass2: 0x7f96a4, mullion: 0.05, lit: 0.75, litColors: WARM, seed: 17 }, 17, 24, 12);
  dh.walls(hr, y0 + 10, y0 + 21, { tileW: 22 * 3.3, tileH: 11 }); dh.mesh(facade({ map: pt.map, emissiveMap: pt.emissiveMap, roughness: 0.6, metalness: 0.05, night: 1.1 }), g, true, 'whampoa-deckhouse');
  const dr = new MB(); dr.cap(hr, y0 + 21, true); dr.mesh(plain(0xe9e9e5, 0.8), g, false, 'whampoa-deck');
  const dome = new MB(); const dc = [hc[0] + dir[0] * 4, hc[1] + dir[1] * 4]; const ds = [];
  for (let k = 0; k <= 6; k++) { const t = k / 6; const sc = Math.cos(t * PI / 2) * 0.98 + 0.02; ds.push({ y: y0 + 21 + 6.5 * Math.sin(t * PI / 2), pts: xformRing(rrect(20 * sc, 30 * sc, 7 * sc + 0.1, 3), dc[0], dc[1], rot) }); }
  dome.loft(ds, { crease: 1.2, tileW: 4, tileH: 4, caps: 'end' }); dome.mesh(facade({ color: 0xbcd6e2, emissive: 0xcfe8ff, roughness: 0.15, metalness: 0.7, night: 0.6, envMapIntensity: 1.4 }), g, true, 'whampoa-dome');
  // 船头旗杆与「烟囱」柱
  const mast = new MB(); const mp = [bow[0] - dir[0] * 4, bow[1] - dir[1] * 4]; mast.strut([mp[0], y0 + 10, mp[1]], [mp[0], y0 + 24, mp[1]], 0.2, 5); mast.mesh(plain(0xddddda, 0.4, 0.6), g, true, 'whampoa-mast');
  ctx.register({ key: 'whampoa', id: L.id, name: '黄埔号', nameEn: 'The Whampoa', height: 21, year: '1991', levels: '5', desc: '黄埔天地内一座 110 米长的船形商场，建于原黄埔船坞一号船坞的旧址上，是黄埔花园的标志。白色船身、蓝色饰带与圆窗仿照远洋客轮，顶部为弧形玻璃天棚。', group: g, lines: [['所在地', '黄埔天地（黄埔花园第 6 期）'], ['原址', '黄埔船坞']], focus: vec(c[0], 12, c[1]) });
  return 1;
}

// ================================================================ 黄埔花园各座（64 座 17 层住宅）
export function buildWhampoaGarden(ctx) {
  const Ls = ctx.find('whampoagdn').filter((l) => l.lv === 17); if (!Ls.length) return 0; const g = grp(ctx, 'whampoagarden');
  const tex = facadeTex(12, 17, { wall: 0xf0ece2, wallTop: 0xdcd6c8, bandH: 0.3, glass: 0x3b4a55, glass2: 0x8ea4b0, mullion: 0.08, balcony: true, lit: 0.34, litColors: WARM, seed: 88 }, 88, 24, 10);
  const w = new MB(), r = new MB(); let cx = 0, cz = 0;
  for (const L of Ls) { const ring = simplify(ccw(L.r[0]), 0.5); const h = L.h || 47; w.walls(ring, L.g - 2, L.g + h, { tileW: 12 * 3.3, tileH: 17 * 2.76 }); r.cap(ring, L.g + h, true); const cc2 = centroid(ring); cx += cc2[0]; cz += cc2[1]; }
  w.mesh(facade({ map: tex.map, emissiveMap: tex.emissiveMap, roughness: 0.7, metalness: 0.03, night: 1.0 }), g, true, 'whampoagdn-walls'); r.mesh(plain(0xa9a7a2, 0.9), g, false, 'whampoagdn-roofs');
  ctx.register({ key: 'whampoagdn', id: Ls[0].id, name: '黄埔花园', nameEn: 'Whampoa Garden', height: 47, year: '1991', levels: '17', desc: '建于原黄埔船坞旧址的大型私人屋苑，由和记黄埔（长江实业）发展，1991 年全部完成，共 88 座住宅大楼（多为 17 层），并以园林城市概念规划，内有多座商场组成的黄埔天地。', group: g, lines: [['发展商', '和记黄埔地产'], ['原址', '黄埔船坞']], focus: vec(cx / Ls.length, 24, cz / Ls.length) });
  return 1;
}

// ================================================================ 红磡（北）/（南）码头 r14944629 / r14944631
export function buildHHPiers(ctx) {
  const Ls = ctx.find('hhpier'); if (!Ls.length) return 0; const g = grp(ctx, 'hhpier'); const w = new MB(), r = new MB(), led = new MB(); const c = [0, 0];
  const gl = facadeTex(8, 1, { wall: 0xf2f2ee, wallTop: 0xe6e6e2, bandH: 0.2, glass: 0x1f2a33, glass2: 0x6d8794, mullion: 0.03, lit: 0.9, litColors: WARM, seed: 61 }, 61, 24, 12);
  for (const L of Ls) { const ring = simplify(ccw(L.r[0]), 0.6); const per = perim(ring); const top = L.g + 7; w.walls(ring, L.g - 2, top, { tileW: 8 * 5, tileH: 9, uvOff: Math.random() * 0 }); const ov = scaleRing(ring, 1.06, centroid(ring)); r.walls(ov, top, top + 1.2, { tileW: 6, tileH: 2 }); r.cap(ov, top + 1.2, true); const cc2 = centroid(ring); c[0] += cc2[0] / Ls.length; c[1] += cc2[1] / Ls.length;
    for (let i = 0; i < ov.length; i++) { const a = ov[i], b = ov[(i + 1) % ov.length]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 18) led.strut([a[0], top + 0.5, a[1]], [b[0], top + 0.5, b[1]], 0.25, 4); } }
  w.mesh(facade({ map: gl.map, emissiveMap: gl.emissiveMap, roughness: 0.5, metalness: 0.1, night: 1.2 }), g, true, 'hhpier-walls'); r.mesh(plain(0xf4f4f1, 0.7), g, true, 'hhpier-roof'); led.mesh(night({ color: 0x333333, emissive: 0xdff0ff, emissiveIntensity: 1.4 }), g, false, 'hhpier-led');
  const nm = { r14944629: ['红磡（北）码头', 'Hung Hom (North) Pier'], r14944631: ['红磡（南）码头', 'Hung Hom (South) Pier'] };
  for (const L of Ls) ctx.register({ key: 'hhpier', id: L.id, name: (nm[L.id] || ['红磡码头', 'Hung Hom Pier'])[0], nameEn: (nm[L.id] || ['', 'Hung Hom Pier'])[1], height: 8, levels: '2', desc: '红磡海滨的两座渡轮码头，位于红磡海逸酒店群与黄埔花园之间的海旁，设有通往中环等地的渡轮服务，是红磡海滨长廊的起点。', group: g, lines: [], focus: vec(c[0], 5, c[1]) });
  return Ls.length;
}

// ================================================================ 都会海逸酒店（w184765714）/ 九龙海逸君绰酒店（w151396617）
export function buildHotels(ctx) {
  let n = 0;
  { const L = ctx.byId('w184765714') || ctx.find('hpmetropolis')[0]; if (L) { const g = grp(ctx, 'hpmetropolis'); const ring = simplify(ccw(L.r[0]), 0.8); const c = centroid(ring); const per = perim(ring); const y0 = L.g; const POD = 28, H = 78;
    const pod = new MB(); const pt = facadeTex(Math.round(per / 6), 4, { wall: 0xd9d3c8, wallTop: 0xc7c1b6, bandH: 0.18, glass: 0x1f2b33, glass2: 0x6d8794, mullion: 0.04, lit: 0.75, litColors: WARM, seed: 51 }, 51, 24, 12);
    pod.walls(ring, y0 - 2, y0 + POD, { tileW: per, tileH: POD }); pod.mesh(facade({ map: pt.map, emissiveMap: pt.emissiveMap, roughness: 0.5, metalness: 0.25, night: 1.1 }), g, true, 'hpm-podium'); const pr = new MB(); pr.cap(ring, y0 + POD, true); pr.mesh(plain(0xb5b3ae, 0.9), g, false, 'hpm-podroof');
    const tw = new MB(); const tt = facadeTex(Math.round(per / 3.6), 15, { wall: 0x6a5451, wallTop: 0xece8e2, bandH: 0.38, glass: 0x1b262e, glass2: 0x46586a, glassVar: 0.4, mullion: 0.03, lit: 0.55, litColors: WARM, line: 0x8a7672, vary: true }, 52, 24, 10);
    tw.walls(ring, y0 + POD - 0.5, y0 + H, { taper: 0.97, tileW: per, tileH: H - POD }); const tr = scaleRing(ring, 0.97, c); tw.cap(tr, y0 + H, true);
    tw.mesh(facade({ map: tt.map, emissiveMap: tt.emissiveMap, roughness: 0.5, metalness: 0.25, night: 1.0 }), g, true, 'hpm-tower');
    ctx.register({ key: 'hpmetropolis', id: L.id, name: '都会海逸酒店', nameEn: 'Harbour Plaza Metropolis', height: 78, year: '2002', levels: '22', desc: '位于红磡湾都会道的五星級酒店，2002 年 6 月开业，连接置富都会商场，邻近港铁红磡站与香港体育馆。楼高 22 层（酒店部分 15 层），高层客房可眺望维港。', group: g, lines: [['客房', '820 余间'], ['开业', '2002 年 6 月']], focus: vec(c[0], 40, c[1]) }); n++; } }
  { const L = ctx.find('hgkowloon')[0]; if (L) { const g = grp(ctx, 'hgkowloon'); const ring = simplify(ccw(L.r[0]), 0.8); const c = centroid(ring); const per = perim(ring); const y0 = L.g; const H = L.h;
    const w = new MB(); const t = facadeTex(Math.round(per / 3.4), 20, { wall: 0xdfe8ea, wallTop: 0xf3f7f8, bandH: 0.3, glass: 0x2f7f9a, glass2: 0x74bccf, glassVar: 0.5, mullion: 0.03, lit: 0.55, litColors: [0xffe6c2, 0xfff3e2, 0xd6ecff], line: 0xc9d6da, vary: true }, 53, 24, 10);
    w.loft([{ y: y0 - 2, pts: ring }, { y: y0 + H - 8, pts: ring }, { y: y0 + H, pts: scaleRing(ring, 0.9, c) }], { crease: 0.5, tileW: per, tileH: H, caps: 'end' });
    w.mesh(facade({ map: t.map, emissiveMap: t.emissiveMap, roughness: 0.3, metalness: 0.45, envMapIntensity: 1.25, night: 1.0 }), g, true, 'hgk-tower');
    const cr = new MB(); arcCrown(cr, c, Math.max(...ring.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1]))) * 0.9, [1, 0], y0 + H, 5, 8, 1.2, 0.4, 0, 10); cr.mesh(plain(0xe6e6e3, 0.6, 0.1), g, true, 'hgk-crown');
    ctx.register({ key: 'hgkowloon', id: L.id, name: '九龙海逸君绰酒店', nameEn: 'Harbour Grand Kowloon', height: Math.round(H), year: '1995', levels: '20', desc: '位于红磡德丰街的海旁酒店，1995 年开业（原名海逸酒店，2010 年升格为海逸君绰品牌），楼高 20 层，蓝色玻璃弧形幕墙面向红磡海旁，共 914 间客房及套房。', group: g, lines: [['客房', '914 间'], ['前身', '海逸酒店（Harbour Plaza Hong Kong）']], focus: vec(c[0], 32, c[1]) }); n++; } }
  return n;
}
