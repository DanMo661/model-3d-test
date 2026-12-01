// 西九文化区：M+、香港故宫文化博物馆、戏曲中心、香港西九龙站、自由空间、海滨长廊草坪（植栽与路灯）。
import * as THREE from 'three';
import { MB, STATS, ccw, centroid, bbox, simplify, insetRing, scaleRing, rect, xformRing, facade, facadeTex, plain, glassy, night, ledScreen, makeTrees, lampPost, rng, smoothstep, lerp, PI, pointInRing, canvasTex } from './lib.js';
import { vec } from '../../core/landmark-api.js';

const grp = (ctx, name) => { const g = new THREE.Group(); g.name = name; ctx.root.add(g); return g; };

// ================================================================ M+（w549702815）
export function buildMplus(ctx) {
  const L = ctx.byId('w549702815') || ctx.find('mplus')[0]; if (!L) return 0; const g = grp(ctx, 'mplus');
  const ring = simplify(ccw(L.r[0]), 0.8); const bb = bbox(ring); const cx = bb.cx, cz = bb.cz; const y0 = L.g;
  const POD = 28.2, BARH = 65.8, TOP = y0 + POD + BARH; const per = ring.reduce((s, p, i) => s + Math.hypot(p[0] - ring[(i + ring.length - 1) % ring.length][0], p[1] - ring[(i + ring.length - 1) % ring.length][1]), 0);
  // 基座：清水混凝土 + 通高玻璃，顶部一条深色竖向铝鳍带
  const rows = 6, fh = POD / rows, cols = Math.round(per / 4.5);
  const pt = facadeTex(cols, rows, { wall: 0xbdb8ae, wallTop: 0xa9a49a, bandH: 0.2, glass: 0x26333c, glass2: 0x7f96a4, mullion: 0.05, lit: 0.5, litRows: (r) => r <= 1 || r === 3, litColors: [0xffe6bf, 0xfff5e2, 0xd6e8ff], seed: 11 }, 11, 24, 12);
  { // 顶部两行改为深色竖鳍
    const c = pt.map.image, e = pt.emissiveMap.image; const a = c.getContext('2d'); const W = c.width, H = c.height, py = H / rows;
    for (let r = 4; r < rows; r++) { const y = (rows - 1 - r) * py; a.fillStyle = '#1c1e20'; a.fillRect(0, y, W, py); a.fillStyle = '#5a5f63'; for (let x = 0; x < W; x += 4) a.fillRect(x, y, 1.5, py); }
    pt.map.needsUpdate = true; pt.emissiveMap.needsUpdate = true; void e;
  }
  const matPod = facade({ map: pt.map, emissiveMap: pt.emissiveMap, roughness: 0.75, metalness: 0.05, night: 1.0 });
  const mb = new MB(); mb.walls(ring, y0 - 2, y0 + POD, { tileW: per, tileH: POD }); mb.mesh(matPod, g, true, 'mplus-podium');
  const roof = new MB(); roof.cap(ring, y0 + POD, true); roof.mesh(plain(0x5a7a3a, 0.95, 0, { polygonOffset: true, polygonOffsetFactor: -1 }), g, false, 'mplus-roof');

  // 悬挑横向塔楼：长 110 m × 深 30 m × 高 65.8 m，西端底面向上收成楔形
  const rot = -0.066, bx = cx - 2, bz = cz + 54, LEN = 110, DEP = 30; const cos = Math.cos(rot), sin = Math.sin(rot);
  const T = (u, w) => [bx + u * cos - w * sin, bz + u * sin + w * cos];
  const bot = (u) => { const t = (u + LEN / 2) / LEN; return y0 + POD + 26 * (1 - smoothstep(0, 0.5, t)); };
  const yb = y0 + POD;
  const sb = new MB(), lb = new MB(); const N = 22;
  for (let i = 0; i < N; i++) { const u0 = -LEN / 2 + (LEN * i) / N, u1 = -LEN / 2 + (LEN * (i + 1)) / N, b0 = bot(u0), b1 = bot(u1);
    const A = T(u0, DEP / 2), B = T(u1, DEP / 2), Cn = T(u1, -DEP / 2), Dn = T(u0, -DEP / 2);
    const uv0 = (u0 + LEN / 2) / LEN, uv1 = (u1 + LEN / 2) / LEN;
    sb.quad([A[0], b0, A[1]], [B[0], b1, B[1]], [B[0], TOP, B[1]], [A[0], TOP, A[1]], [[uv0, (b0 - yb) / BARH], [uv1, (b1 - yb) / BARH], [uv1, 1], [uv0, 1]]);           // 南：LED 幕墙
    lb.quad([Cn[0], b1, Cn[1]], [Dn[0], b0, Dn[1]], [Dn[0], TOP, Dn[1]], [Cn[0], TOP, Cn[1]], [[uv1, (b1 - yb) / BARH], [uv0, (b0 - yb) / BARH], [uv0, 1], [uv1, 1]]);  // 北：铜色百叶
    lb.quad([Dn[0], b0, Dn[1]], [Cn[0], b1, Cn[1]], [B[0], b1, B[1]], [A[0], b0, A[1]]);                                                                                     // 底面
  }
  { const E0 = T(LEN / 2, DEP / 2), E1 = T(LEN / 2, -DEP / 2), W0 = T(-LEN / 2, -DEP / 2), W1 = T(-LEN / 2, DEP / 2);
    lb.quad([E0[0], yb, E0[1]], [E1[0], yb, E1[1]], [E1[0], TOP, E1[1]], [E0[0], TOP, E0[1]], [[0, 0], [DEP / LEN, 0], [DEP / LEN, 1], [0, 1]]);            // 东端
    lb.quad([W0[0], bot(-LEN / 2), W0[1]], [W1[0], bot(-LEN / 2), W1[1]], [W1[0], TOP, W1[1]], [W0[0], TOP, W0[1]], [[0, 0], [DEP / LEN, 0], [DEP / LEN, 1], [0, 1]]); // 西端（楔形端面）
    const rr = xformRing(rect(LEN, DEP), bx, bz, rot); lb.cap(rr, TOP, true, 0.1); }
  const lt = facadeTex(28, 16, { wall: 0x8a6e48, wallTop: 0x5c4a30, bandH: 0.45, glass: 0x2c2622, glass2: 0x3e342c, glassVar: 0.3, mullion: 0.1, lit: 0.1, litColors: [0xffe2b5], line: 0x2a221c, seed: 5 }, 5, 24, 12);
  lb.mesh(facade({ map: lt.map, emissiveMap: lt.emissiveMap, roughness: 0.55, metalness: 0.45, envMapIntensity: 1.1, night: 1.0 }), g, true, 'mplus-bar');
  sb.mesh(ledScreen({ base: 0x24483a, glow: 0.55, lines: 150, speed: 0.04, scale: 2.4, key: 'mplus' }), g, true, 'mplus-led');

  ctx.register({ key: 'mplus', id: L.id, name: 'M+ 博物馆', nameEn: 'M+', height: 94, year: '2021', levels: '18', desc: '西九文化区的视觉文化博物馆，2021 年 11 月开幕，由 Herzog & de Meuron 率领 TFP Farrells 与奥雅纳设计。横向基座与修长的悬挑塔楼组成倒转的「T」字，面向维港的幕墙装有 LED 屏幕，夜间播放流动影像。', group: g, lines: [['设计', 'Herzog & de Meuron + TFP Farrells'], ['幕墙 LED', '约 5,664 支灯管']], focus: vec(cx, 50, cz) });
  return 1;
}

// ================================================================ 香港故宫文化博物馆（w640750810）
export function buildPalaceMuseum(ctx) {
  const L = ctx.byId('w640750810') || ctx.find('palacemuseum')[0]; if (!L) return 0; const g = grp(ctx, 'palacemuseum');
  const ring = simplify(ccw(L.r[0]), 0.7); const bb = bbox(ring); const y0 = L.g; const H = 45, PL = 11;
  const per = ring.reduce((s, p, i) => s + Math.hypot(p[0] - ring[(i + ring.length - 1) % ring.length][0], p[1] - ring[(i + ring.length - 1) % ring.length][1]), 0);
  // 下部玻璃基座（整个轮廓）
  const gl = facadeTex(Math.round(per / 5), 2, { wall: 0x9a948a, wallTop: 0x847e74, bandH: 0.1, glass: 0x1f2a33, glass2: 0x4b6070, mullion: 0.04, lit: 0.85, litColors: [0xffe3b8, 0xfff2dc, 0xd6ecff], seed: 21 }, 21, 24, 12);
  const pb = new MB(); pb.walls(ring, y0 - 2, y0 + PL, { tileW: per, tileH: PL }); pb.mesh(facade({ map: gl.map, emissiveMap: gl.emissiveMap, roughness: 0.4, metalness: 0.3, night: 1.1 }), g, true, 'hkpm-glass');
  // 上部「鼎」形体量：底部内收 6 m，顶部外挑 3 m（倒梯形）
  const main = (() => { const mz = bb.minz + 40; const r = ring.filter((p) => p[1] > mz); return simplify(r, 0.9); })();
  const c = centroid(main); const pm = main.reduce((s, p, i) => s + Math.hypot(p[0] - main[(i + main.length - 1) % main.length][0], p[1] - main[(i + main.length - 1) % main.length][1]), 0);
  const cols = Math.round(pm / 1.2), rows = 12; // 竖向肋 1.2 m 一格
  const tex = canvasTex(cols * 6, rows * 12, (a, W, Hh) => { a.fillStyle = '#d2bf96'; a.fillRect(0, 0, W, Hh); for (let x = 0; x < W; x += 6) { a.fillStyle = '#a8956c'; a.fillRect(x, 0, 1.5, Hh); a.fillStyle = '#e2d3b0'; a.fillRect(x + 3, 0, 1, Hh); }
    for (let y = 0; y < Hh; y += 12) { a.fillStyle = 'rgba(120,100,70,0.35)'; a.fillRect(0, y, W, 1); } });
  const etex = canvasTex(cols * 6, rows * 12, (a, W, Hh) => { a.fillStyle = '#000'; a.fillRect(0, 0, W, Hh); }, true);
  const slots = []; // 南面两处通高玻璃门洞（按弧长定位）
  const wallMat = facade({ map: tex, color: 0xf0d59a, emissive: 0x9a8560, roughness: 0.55, metalness: 0.25, envMapIntensity: 1.0, night: 0.32 });   // 外墙为淡金色调的铝板
  const mb = new MB();
  const sec = [{ y: y0 + PL, pts: insetRing(main, 9) }, { y: y0 + H, pts: insetRing(main, -5) }];
  mb.loft(sec, { crease: 0.35, tileW: pm, tileH: H - PL, yBase: y0 + PL, caps: 'end' }); mb.mesh(wallMat, g, true, 'hkpm-upper');
  // 门洞：在南面（法线朝南的边）放两块深色玻璃
  const sb = new MB(); let acc = 0; const c0 = sec[0].pts, c1 = sec[1].pts; const insetAt = (y) => 9 + (y - (y0 + PL)) / (H - PL) * (-14);
  for (let i = 0; i < main.length; i++) { const a = main[i], b = main[(i + 1) % main.length]; const dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz); const nx = dz / l, nz = -dx / l; if (nz < 0.75) { acc += l; continue; }
    for (const f of [0.3, 0.72]) { const s0 = acc + l * f, s1 = s0 + 16; if (s1 > acc + l) continue; const p0 = [a[0] + dx * ((s0 - acc) / l), a[1] + dz * ((s0 - acc) / l)], p1 = [a[0] + dx * ((s1 - acc) / l), a[1] + dz * ((s1 - acc) / l)];
      const yA = y0 + PL + 1, yB = y0 + H - 6; const o0 = insetAt(yA) - 0.35, o1 = insetAt(yB) - 0.35; const q0 = [p0[0] - nx * o0, p0[1] - nz * o0], q1 = [p1[0] - nx * o0, p1[1] - nz * o0], r0 = [p0[0] - nx * o1, p0[1] - nz * o1], r1 = [p1[0] - nx * o1, p1[1] - nz * o1];
      sb.quad([q1[0], yA, q1[1]], [q0[0], yA, q0[1]], [r0[0], yB, r0[1]], [r1[0], yB, r1[1]]); slots.push(1); }
    acc += l; }
  sb.mesh(facade({ color: 0x1c242c, emissive: 0xffd9a8, roughness: 0.3, metalness: 0.4, night: 0.9 }), g, false, 'hkpm-slots'); void c0; void c1;
  // 中庭顶部天窗
  const sky = new MB(); const rr = xformRing(rect(34, 22), c[0] - 30, c[1] + 4, -0.2); sky.walls(rr, y0 + H, y0 + H + 3.2, { tileW: 8, tileH: 4 }); sky.cap(rr, y0 + H + 3.2, true);
  sky.mesh(facade({ color: 0x2a3238, emissive: 0xffe4bc, roughness: 0.3, metalness: 0.4, night: 0.8 }), g, false, 'hkpm-skylight');
  ctx.register({ key: 'palacemuseum', id: L.id, name: '香港故宫文化博物馆', nameEn: 'Hong Kong Palace Museum', height: 45, year: '2022', levels: '7', desc: '位于西九文化区西端海旁，2022 年 7 月开放，由严迅奇建筑师事务所设计。博物馆楼高七层，以上宽下窄的「鼎」形体量与金色竖肋面板呼应中国传统建筑美学，内设九个展厅。', group: g, lines: [['设计', '严迅奇建筑师事务所（Rocco Design Architects）'], ['展厅', '9 个']], focus: vec(c[0], 25, c[1]) });
  return 1;
}

// ================================================================ 戏曲中心（w545997140）
export function buildXiqu(ctx) {
  const L = ctx.find('xiqu')[0]; if (!L) return 0; const g = grp(ctx, 'xiqu');
  const ring = simplify(ccw(L.r[0]), 0.9); const c = centroid(ring); const y0 = L.g; const H = 40;
  // 东面（广东道侧）那条边：找 x 最大处的长边
  let ei = 0, best = -1e9; for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if ((a[0] + b[0]) / 2 > best && l > 25) { best = (a[0] + b[0]) / 2; ei = i; } }
  const per = ring.reduce((s, p, i) => s + Math.hypot(p[0] - ring[(i + ring.length - 1) % ring.length][0], p[1] - ring[(i + ring.length - 1) % ring.length][1]), 0);
  const secs = [[0, 0.8], [0.22, 0.93], [0.55, 1.0], [0.82, 0.96], [1, 0.84]].map(([t, s]) => ({ y: y0 + t * H, pts: scaleRing(ring, s, c) }));
  const pt = canvasTex(512, 256, (a, W, Hh) => { a.fillStyle = '#c9cdd2'; a.fillRect(0, 0, W, Hh); for (let y = 0; y < Hh; y += 16) for (let x = 0; x < W; x += 16) { const o = ((y / 16) % 2) * 8; a.fillStyle = '#8f959c'; a.fillRect(x + o, y, 16, 2); a.fillRect(x + o, y, 2, 16); a.fillStyle = '#e9ecef'; a.fillRect(x + o + 4, y + 4, 7, 5); a.fillStyle = 'rgba(60,66,72,0.5)'; a.fillRect(x + o + 4, y + 12, 8, 3); } });
  const mat = facade({ map: pt, roughness: 0.55, metalness: 0.3, envMapIntensity: 0.8, color: 0xffffff, emissive: 0xffd0b4, night: 0.42 });   // 夜间“灯笼”泛光
  const mb = new MB(); mb.loft(secs, { crease: 0.9, tileW: 7, tileH: 7, skip: (k, i) => i === ei, caps: 'end' }); mb.mesh(mat, g, true, 'xiqu-body');
  // 月门：东墙面（随放样轮廓倾斜的平面带圆洞）
  const P = (k, i) => { const q = secs[k].pts[((i % ring.length) + ring.length) % ring.length]; return [q[0], secs[k].y, q[1]]; };
  const outline = []; for (let k = 0; k < secs.length; k++) outline.push(P(k, ei)); for (let k = secs.length - 1; k >= 0; k--) outline.push(P(k, ei + 1));
  const L2 = (k) => Math.hypot(P(k, ei + 1)[0] - P(k, ei)[0], P(k, ei + 1)[2] - P(k, ei)[2]);
  const shape = new THREE.Shape(outline.map((p, i) => { const k = Math.min(i, outline.length - 1 - i); const d = i < secs.length ? 0 : L2(k); return new THREE.Vector2(d, p[1]); }));
  const wL = L2(2); const gate = new THREE.Path(); gate.absarc(wL * 0.5, y0 + 14.5, 13.2, 0, PI * 2, false); shape.holes.push(gate);
  const sg = new THREE.ShapeGeometry(shape, 28); const pos = sg.attributes.position; const uv = sg.attributes.uv;
  const mapPt = (s, y) => { let k = 0; while (k < secs.length - 2 && y > secs[k + 1].y) k++; const t = (y - secs[k].y) / (secs[k + 1].y - secs[k].y || 1); const A = [lerp(P(k, ei)[0], P(k + 1, ei)[0], t), y, lerp(P(k, ei)[2], P(k + 1, ei)[2], t)], B = [lerp(P(k, ei + 1)[0], P(k + 1, ei + 1)[0], t), y, lerp(P(k, ei + 1)[2], P(k + 1, ei + 1)[2], t)]; const f = s / (lerp(L2(k), L2(k + 1), t) || 1); return [lerp(A[0], B[0], f), y, lerp(A[2], B[2], f)]; };
  for (let i = 0; i < pos.count; i++) { const p = mapPt(pos.getX(i), pos.getY(i)); pos.setXYZ(i, p[0], p[1], p[2]); uv.setXY(i, pos.getX(i) / 7, pos.getY(i) / 7); }
  sg.computeVertexNormals(); const gm = new THREE.Mesh(sg, mat); gm.castShadow = true; gm.receiveShadow = true; g.add(gm); STATS.add(sg.attributes.position.count / 3, 1);
  // 门内中庭：暖色木构 lobby 与发光地面
  const dirx = (P(2, ei + 1)[0] - P(2, ei)[0]), dirz = (P(2, ei + 1)[2] - P(2, ei)[2]); const dl = Math.hypot(dirx, dirz); const nx = dirz / dl, nz = -dirx / dl; // 东面外法线
  const mid = [(P(2, ei)[0] + P(2, ei + 1)[0]) / 2, (P(2, ei)[2] + P(2, ei + 1)[2]) / 2];
  const inn = new MB(); const back = [mid[0] - nx * 16, mid[1] - nz * 16]; const tb = [back[0] + dirx / dl * 13, back[1] + dirz / dl * 13], tb2 = [back[0] - dirx / dl * 13, back[1] - dirz / dl * 13];
  inn.quad([tb[0], y0, tb[1]], [tb2[0], y0, tb2[1]], [tb2[0], y0 + 26, tb2[1]], [tb[0], y0 + 26, tb[1]]); // 背墙（面朝东）
  inn.mesh(facade({ color: 0x7a5232, emissive: 0xffd9a0, roughness: 0.7, metalness: 0.05, night: 0.55 }), g, false, 'xiqu-lobby');
  const fl = new MB(); const e0 = [mid[0] + nx * 2 - dirx / dl * 12, mid[1] + nz * 2 - dirz / dl * 12], e1 = [mid[0] + nx * 2 + dirx / dl * 12, mid[1] + nz * 2 + dirz / dl * 12];
  fl.quad([back[0] - dirx / dl * 13, y0 + 0.2, back[1] - dirz / dl * 13], [back[0] + dirx / dl * 13, y0 + 0.2, back[1] + dirz / dl * 13], [e1[0], y0 + 0.2, e1[1]], [e0[0], y0 + 0.2, e0[1]]);
  fl.mesh(night({ color: 0x3a2f24, emissive: 0xffd2a0, emissiveIntensity: 0.6 }), g, false, 'xiqu-floor');
  ctx.register({ key: 'xiqu', id: L.id, name: '戏曲中心', nameEn: 'Xiqu Centre', height: 40, year: '2019', levels: '7', desc: '西九文化区首座落成的表演场地，2019 年 1 月开幕，由 Revery Architecture（前谭秉荣建筑事务所）与吕元祥建筑师事务所设计。弧形金属鳞片表皮取意「灯笼」，面向广东道的大圆洞「月门」内是挑空中庭，千座大剧院悬于 27 米高空。', group: g, lines: [['设计', 'Revery Architecture + 吕元祥建筑师事务所'], ['大剧院', '约 1,100 座']], focus: vec(c[0], 20, c[1]) });
  return 1;
}

// ================================================================ 香港西九龙站（w623740603）
export function buildHSR(ctx) {
  const L = ctx.find('hsr')[0]; if (!L) return 0; const g = grp(ctx, 'hsr');
  const ring = simplify(ccw(L.r[0]), 1.2); const bb = bbox(ring); const y0 = L.g;
  const per = ring.reduce((sc, p, i) => sc + Math.hypot(p[0] - ring[(i + ring.length - 1) % ring.length][0], p[1] - ring[(i + ring.length - 1) % ring.length][1]), 0);
  // 屋面高度场：自北向南升高，横向起拱
  const zN = bb.minz, zS = bb.maxz, zc = (zN + zS) / 2, WH = 6;
  const hOf = (x, z) => { const t = (z - zN) / (zS - zN); const along = 6 + 15 * smoothstep(0.08, 0.9, t); const lat = 1 - Math.min(1, Math.abs(x - bb.cx) / (bb.w * 0.6)); return y0 + WH + along + 4 * lat * lat; };
  // 站厅玻璃幕墙：直上到屋檐
  const gl = facadeTex(Math.round(per / 6), 2, { wall: 0xcfd3d6, wallTop: 0xb8bcbf, bandH: 0.1, glass: 0x1e2a33, glass2: 0x5a7080, mullion: 0.03, lit: 0.9, litColors: [0xffe8c4, 0xfff4e0, 0xe0f0ff], seed: 31 }, 31, 24, 14);
  const base = new MB(); let sc = 0;
  for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const ha = hOf(a[0], a[1]) - 0.4, hb = hOf(b[0], b[1]) - 0.4;
    base.quad([a[0], y0 - 2, a[1]], [b[0], y0 - 2, b[1]], [b[0], hb, b[1]], [a[0], ha, a[1]], [[sc / per, 0], [(sc + l) / per, 0], [(sc + l) / per, hb / 12], [sc / per, ha / 12]]); sc += l; }
  base.mesh(facade({ map: gl.map, emissiveMap: gl.emissiveMap, roughness: 0.35, metalness: 0.35, night: 1.2 }), g, true, 'hsr-glass');
  // 流线型屋面：对轮廓三角网细分 3 次成高度场
  const contour = ring.map(([x, z]) => new THREE.Vector2(x, z)); const T = THREE.ShapeUtils.triangulateShape(contour, []);
  const pts = ring.map(([x, z]) => [x, z]); let cur = T.map((t) => t.slice()); let key = new Map();
  const getMid = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a; if (key.has(k)) return key.get(k); pts.push([(pts[a][0] + pts[b][0]) / 2, (pts[a][1] + pts[b][1]) / 2]); key.set(k, pts.length - 1); return pts.length - 1; };
  for (let lv = 0; lv < 3; lv++) { key = new Map(); const nx = []; for (const [a, b, c] of cur) { const ab = getMid(a, b), bc = getMid(b, c), ca = getMid(c, a); nx.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]); } cur = nx; }
  const posA = [], nrmA = [], uvA = [], glassIdx = [], lawnIdx = []; const vid = new Map();
  const getV = (i) => { if (vid.has(i)) return vid.get(i); const [x, z] = pts[i]; const id = posA.length / 3; posA.push(x, hOf(x, z), z); uvA.push(x / 6, z / 6); vid.set(i, id); return id; };
  for (const [a, b, c] of cur) { const ia = getV(a), ib = getV(b), ic = getV(c); const cr = (pts[b][0] - pts[a][0]) * (pts[c][1] - pts[a][1]) - (pts[c][0] - pts[a][0]) * (pts[b][1] - pts[a][1]); const o = cr > 0 ? [ia, ic, ib] : [ia, ib, ic]; // 正面积(x,z)三角的法线朝下，需翻转
    const mx = (pts[a][0] + pts[b][0] + pts[c][0]) / 3, mz = (pts[a][1] + pts[b][1] + pts[c][1]) / 3; const tt = (mz - zN) / (zS - zN);
    const garden = tt < 0.5 && Math.abs(mx - bb.cx) < bb.w * (0.3 + 0.25 * tt) && Math.abs(mz - zc) > 20; (garden ? lawnIdx : glassIdx).push(...o); }
  for (let i = 0; i < posA.length; i += 3) { const x = posA[i], z = posA[i + 2], e = 0.8; const n = [-(hOf(x + e, z) - hOf(x - e, z)) / (2 * e), 1, -(hOf(x, z + e) - hOf(x, z - e)) / (2 * e)]; const l = Math.hypot(...n); nrmA.push(n[0] / l, n[1] / l, n[2] / l); }
  const mkGeo = (idx, up) => { const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(posA), 3)); if (up) { const nn = nrmA.slice(); for (let i = 1; i < nn.length; i += 3) nn[i] += 0.6; gg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nn), 3)); } else gg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nrmA), 3)); gg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvA), 2)); gg.setIndex(idx); gg.computeBoundingSphere(); return gg; };
  const roofTex = canvasTex(256, 256, (a, W, Hh) => { a.fillStyle = '#c3ccd3'; a.fillRect(0, 0, W, Hh); for (let k = 0; k < W; k += 32) { a.fillStyle = '#8a939a'; a.fillRect(k, 0, 2, Hh); a.fillRect(0, k, W, 2); } for (let i = 0; i < 90; i++) { a.fillStyle = 'rgba(255,255,255,0.07)'; a.fillRect((i * 97) % W, (i * 53) % Hh, 26, 26); } });
  const m1 = new THREE.Mesh(mkGeo(glassIdx, false), new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.3, metalness: 0.5, envMapIntensity: 1.2 })); m1.receiveShadow = true; m1.castShadow = true; g.add(m1);
  const lawnTex = canvasTex(128, 128, (a, W, Hh) => { a.fillStyle = '#4f6f32'; a.fillRect(0, 0, W, Hh); for (let i = 0; i < 260; i++) { a.fillStyle = `rgba(${120 + (i % 3) * 20},${150 + (i % 4) * 10},60,0.35)`; a.fillRect((i * 61) % W, (i * 37) % Hh, 3, 3); } });
  const m2 = new THREE.Mesh(mkGeo(lawnIdx, true), new THREE.MeshStandardMaterial({ map: lawnTex, roughness: 0.95 })); m2.receiveShadow = true; m2.position.y = 0.12; g.add(m2);
  STATS.add((glassIdx.length + lawnIdx.length) / 3, 2);
  // 屋檐外挑 3 m 的银色封边
  const edge = new MB(); const er = insetRing(ring, -3);
  for (let i = 0; i < er.length; i++) { const a = er[i], b = er[(i + 1) % er.length]; const ya = hOf(a[0], a[1]) - 0.2, hb = hOf(b[0], b[1]) - 0.2; edge.quad([a[0], ya - 1.4, a[1]], [b[0], hb - 1.4, b[1]], [b[0], hb + 0.5, b[1]], [a[0], ya + 0.5, a[1]]); }
  edge.mesh(plain(0xdfe3e6, 0.35, 0.6), g, true, 'hsr-edge');
  ctx.register({ key: 'hsr', id: L.id, name: '香港西九龙站', nameEn: 'Hong Kong West Kowloon Station', year: '2018', levels: '5', desc: '广深港高速铁路的香港终点站，2018 年 9 月启用，由 Aedas 的 Andrew Bromberg 设计。站厅设于地底，地面层是流线型玻璃天幕与空中花园，天幕由约 4,000 块玻璃与铝板拼成，向海一侧逐渐升高。', group: g, lines: [['设计', 'Andrew Bromberg（Aedas）'], ['启用', '2018 年 9 月 23 日']], focus: vec(bb.cx, 20, bb.cz) });
  return 1;
}

// ================================================================ 自由空间（w549702816）
export function buildFreespace(ctx) {
  const L = ctx.find('freespace')[0]; if (!L) return 0; const g = grp(ctx, 'freespace');
  const ring = simplify(ccw(L.r[0]), 0.8); const y0 = L.g; const per = ring.reduce((s, p, i) => s + Math.hypot(p[0] - ring[(i + ring.length - 1) % ring.length][0], p[1] - ring[(i + ring.length - 1) % ring.length][1]), 0);
  const gl = facadeTex(Math.round(per / 5), 1, { wall: 0x2a2d30, wallTop: 0x202326, bandH: 0.08, glass: 0x1c262d, glass2: 0x5d7484, mullion: 0.03, lit: 0.9, litColors: [0xffe0b0, 0xfff1dc, 0xd0e6ff], seed: 41 }, 41, 24, 14);
  const tiers = [[ring, 0, 6], [insetRing(ring, 7), 6, 11.5], [insetRing(ring, 17), 11.5, 18]];
  const glass = new MB(), lawn = new MB(); const R = rng(9);
  tiers.forEach(([r, ya, yb], k) => { glass.walls(r, y0 + ya - (k ? 0.4 : 2), y0 + yb, { tileW: per, tileH: 6, uvOff: R() * 0.5 }); lawn.cap(r, y0 + yb + 0.05, true); });
  glass.mesh(facade({ map: gl.map, emissiveMap: gl.emissiveMap, roughness: 0.4, metalness: 0.3, night: 1.1 }), g, true, 'freespace-glass');
  lawn.mesh(plain(0x55763a, 0.95), g, false, 'freespace-lawn');
  // 面海的阶梯式看台草坪（东南侧的大台阶）
  const c = centroid(ring); const bb = bbox(ring);
  const steps = new MB(); for (let k = 0; k < 5; k++) { const w = 30 - k * 3.2, d = 3.4; const x = c[0] + 6 + k * 1.6, z = bb.maxz + 8 + k * d - 10; steps.box(x, z, y0 + 0.1 + k * 0.9, y0 + 1.0 + k * 0.9, w, d, -0.35, 4); }
  steps.mesh(plain(0xbfc2c2, 0.9), g, false, 'freespace-steps');
  ctx.register({ key: 'freespace', id: L.id, name: '自由空间', nameEn: 'Freespace', height: 18, year: '2019', levels: '3', desc: '西九文化区的当代表演场地，2019 年 6 月启用，内设黑盒剧场「盒子」与排演室。建筑以阶梯式屋顶花园融入艺术公园，可远眺维港。', group: g, lines: [['剧场', '黑盒剧场「盒子」']], focus: vec(c[0], 10, c[1]) });
  return 1;
}

// ================================================================ 西九艺术公园小型配套（办事处、艺术展亭、公厕等）
export function buildWKCDSmall(ctx) {
  const Ls = ctx.find('wkcdsmall'); if (!Ls.length) return 0; const g = grp(ctx, 'wkcdsmall'); let n = 0;
  const walls = new MB(), roofs = new MB(); const info = { w791242998: ['西九艺术公园办事处', 'Art Park Management Office', 11, '艺术公园内的小型管理办公楼。'], r14241228: ['艺术展亭', 'Arts Pavilion', 8, '艺术公园内的展览亭，2016 年启用，曾作为 M+ 展亭举办当代艺术展览。'] };
  for (const L of Ls) { const inf = info[L.id]; const h = inf ? inf[2] : 4.5; const ring = simplify(ccw(L.r[0]), 0.6); const y0 = L.g;
    walls.walls(ring, y0 - 2, y0 + h - 0.7, { tileW: 12, tileH: h }); roofs.walls(ring, y0 + h - 0.7, y0 + h, { tileW: 8, tileH: 1 }); roofs.cap(ring, y0 + h, true);
    if (inf) { const c = centroid(ring); ctx.register({ key: 'wkcdsmall', id: L.id, name: inf[0], nameEn: inf[1], height: h, levels: '2', desc: inf[3], group: g, lines: [], focus: vec(c[0], 5, c[1]) }); }
    n++; }
  walls.mesh(facade({ color: 0x26323a, emissive: 0xffe2b8, roughness: 0.3, metalness: 0.3, night: 0.8, envMapIntensity: 1.1 }), g, true, 'wkcdsmall-walls'); roofs.mesh(plain(0xe6e6e2, 0.8), g, true, 'wkcdsmall-roofs');
  return n;
}
// ================================================================ 西九海滨长廊草坪：植栽与路灯
export function buildWKCDGreen(ctx) {
  const g = grp(ctx, 'wkcd-green'); const city = ctx.data?.city; if (!city) return 0;
  const parks = (city.parks || []).filter((p) => p.r && p.r[0] && p.r[0].length > 5).map((p) => ({ n: p.n, r: ccw(p.r[0]) })).filter((p) => { const b = bbox(p.r); return b.maxx < -380 && b.minx > -1010 && b.maxz < -940 && b.minz > -1340; });
  const lmRings = []; for (const k of ['mplus', 'palacemuseum', 'freespace', 'xiqu']) for (const l of ctx.find(k)) lmRings.push({ r: ccw(l.r[0]), b: bbox(l.r[0]), m: 6 });
  const free = (x, z) => { for (const o of lmRings) { if (x > o.b.minx - o.m && x < o.b.maxx + o.m && z > o.b.minz - o.m && z < o.b.maxz + o.m) return false; } return true; };
  const R = rng(2024); const spots = [];
  for (const p of parks) { const b = bbox(p.r); const n = Math.min(70, Math.round((b.w * b.d) / 650)); let tries = 0; let got = 0;
    while (got < n && tries++ < n * 12) { const x = b.minx + R() * b.w, z = b.minz + R() * b.d; if (!pointInRing(x, z, p.r) || !free(x, z)) continue; let near = false; for (const q of spots) if (Math.hypot(q[0] - x, q[2] - z) < 9) { near = true; break; } if (near) continue; spots.push([x, ctx.heightAt(x, z) - 0.2, z, 0.8 + R() * 0.9, R()]); got++; } }
  // 海滨长廊成排行道树（距岸约 18 m）
  const coast = [[-533, -1066], [-507, -1086], [-428, -1117], [-389, -1131], [-252, -1149], [-6, -1176], [104, -1194], [178, -1204]];
  for (let i = 0; i + 1 < coast.length; i++) { const a = coast[i], b = coast[i + 1]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const n = Math.floor(L / 16); const nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L; // 岸线左侧为陆地（北）
    for (let k = 1; k < n; k++) { const t = k / n; const x = a[0] + (b[0] - a[0]) * t - nx * 18, z = a[1] + (b[1] - a[1]) * t - nz * 18; /* 法线朝海，向陆侧偏移 */ if (free(x, z)) spots.push([x, ctx.heightAt(x, z) - 0.2, z, 0.85 + R() * 0.5, R()]); } }
  makeTrees(g, spots, 'wkcd-trees');
  // 路灯（单杆，间距 ~26 m），夜间亮
  const poles = new MB(), heads = new MB(); for (let i = 0; i + 1 < coast.length; i++) { const a = coast[i], b = coast[i + 1]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const n = Math.floor(L / 26); const nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
    for (let k = 0; k <= n; k++) { const t = k / Math.max(1, n); const x = a[0] + (b[0] - a[0]) * t - nx * 9, z = a[1] + (b[1] - a[1]) * t - nz * 9; lampPost(poles, heads, x, ctx.heightAt(x, z), z, 8, 0.14); } }
  poles.mesh(plain(0x2b2d2f, 0.6, 0.5), g, true, 'wkcd-poles'); heads.mesh(night({ color: 0x444444, emissive: 0xffe2b8, emissiveIntensity: 1.6 }), g, false, 'wkcd-lamps');
  return 0;
}
