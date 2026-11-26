// 环球贸易广场 ICC（九龙站 Union Square 第 7 期）：484 m、118 层、2010 年落成，KPF 设计。
// 平面：对角约 80 m 的正方形旋转 45°（四角指向 N/E/S/W），四角带竖向凹槽（OSM 轮廓中的小缺口），向上略收分；顶部为收分 crown。
import * as THREE from 'three';
import { MB, ccw, centroid, scaleRing, facade, facadeTex, plain, glassy, rng, TAU, PI, night } from './lib.js';
import { vec } from '../../core/landmark-api.js';

const H = 484, FLOORS = 118, FLOOR_H = 4.05, PODIUM = 30, BAY = 3.0;

function iccPlan(a, e = 6.6, seg = 3) {
  const pts = []; const corners = [0, 1, 2, 3].map((k) => [a * Math.cos((k * PI) / 2), a * Math.sin((k * PI) / 2)]);
  for (let k = 0; k < 4; k++) {
    const C = corners[k], P = corners[(k + 3) % 4], N = corners[(k + 1) % 4];
    const u = (A, B) => { const d = [B[0] - A[0], B[1] - A[1]]; const l = Math.hypot(d[0], d[1]); return [d[0] / l, d[1] / l]; };
    const t1 = u(C, P), t2 = u(C, N); const A = [C[0] + t1[0] * e, C[1] + t1[1] * e], B = [C[0] + t2[0] * e, C[1] + t2[1] * e];
    const inw = u(C, [0, 0]); const Q = [C[0] + inw[0] * e * 0.95, C[1] + inw[1] * e * 0.95]; // 贝塞尔控制点：凹槽深约 e/2
    for (let i = 0; i <= seg; i++) { const t = i / seg, m = 1 - t; pts.push([m * m * A[0] + 2 * m * t * Q[0] + t * t * B[0], m * m * A[1] + 2 * m * t * Q[1] + t * t * B[1]]); }
  }
  return pts;
}

// ICC 幕墙贴图：银灰玻璃 + 每层 LED 细线；避难层/设备层为深色带；顶部 crown 为亮带
function iccTex(cols, rows) {
  const px = 24, py = 10, W = cols * px, Hh = rows * py; const R = rng(77);
  const a = document.createElement('canvas'); a.width = W; a.height = Hh; const ac = a.getContext('2d');
  const e = document.createElement('canvas'); e.width = W; e.height = Hh; const ec = e.getContext('2d');
  const mech = new Set([24, 25, 48, 49, 73, 74, 96, 97]); const crownFrom = rows - 8;
  for (let r = 0; r < rows; r++) {
    const y0 = (rows - 1 - r) * py; const isMech = mech.has(r), isCrown = r >= crownFrom;
    const litP = isMech ? 0 : 0.12 + (R() < 0.3 ? 0.55 : 0.1) * R();
    for (let c = 0; c < cols; c++) {
      const x0 = c * px; const v = R();
      if (isMech) { ac.fillStyle = `rgb(${58 + v * 10 | 0},${64 + v * 10 | 0},${76 + v * 10 | 0})`; ac.fillRect(x0, y0, px, py); ac.fillStyle = 'rgb(40,44,52)'; ac.fillRect(x0, y0 + 3, px, 1); ac.fillRect(x0, y0 + 7, px, 1); }
      else if (isCrown) { ac.fillStyle = `rgb(${196 + v * 18 | 0},${204 + v * 16 | 0},${214 + v * 14 | 0})`; ac.fillRect(x0, y0, px, py); ac.fillStyle = 'rgb(120,130,146)'; ac.fillRect(x0, y0 + py - 2, px, 2); }
      else { ac.fillStyle = `rgb(${150 + v * 26 | 0},${166 + v * 22 | 0},${186 + v * 18 | 0})`; ac.fillRect(x0, y0, px, py); ac.fillStyle = 'rgb(72,82,98)'; ac.fillRect(x0, y0 + py - 3, px, 3); }
      ac.fillStyle = 'rgba(70,80,96,0.75)'; ac.fillRect(x0 + px - 1, y0, 1, py);
      if (R() < litP) { const b = 0.45 + 0.55 * R(); ec.fillStyle = `rgb(${205 * b | 0},${218 * b | 0},${238 * b | 0})`; ec.fillRect(x0 + 1, y0 + 1, px - 2, py - 4); }
    }
    if (isMech) { ec.fillStyle = 'rgb(235,242,255)'; ec.fillRect(0, y0 + 2, W, 2); ec.fillRect(0, y0 + 7, W, 2); }
    else if (isCrown) { ec.fillStyle = 'rgb(255,255,255)'; ec.fillRect(0, y0 + 5, W, 3); }
    else { ec.fillStyle = 'rgb(225,236,255)'; ec.fillRect(0, y0 + py - 3, W, 2); }
  }
  const mk = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };
  return { map: mk(a), emissiveMap: mk(e) };
}

export function buildICC(ctx) {
  const L = ctx.find('icc')[0]; if (!L) return 0;
  const g = new THREE.Group(); g.name = 'icc'; ctx.root.add(g);
  const ring = ccw(L.r[0]); const [cx, cz] = centroid(ring);
  const bb = ring.reduce((b, p) => ({ minx: Math.min(b.minx, p[0]), maxx: Math.max(b.maxx, p[0]), minz: Math.min(b.minz, p[1]), maxz: Math.max(b.maxz, p[1]) }), { minx: 1e9, maxx: -1e9, minz: 1e9, maxz: -1e9 });
  const a = Math.max(bb.maxx - bb.minx, bb.maxz - bb.minz) / 2; // 半对角 ≈ 40
  const y0 = L.g, top = y0 + H;
  const plan = iccPlan(a).map((p) => [p[0] + cx, p[1] + cz]); const per = plan.reduce((s, p, i) => s + Math.hypot(p[0] - plan[(i + plan.length - 1) % plan.length][0], p[1] - plan[(i + plan.length - 1) % plan.length][1]), 0);
  const cols = Math.round(per / BAY), tileW = per; // 一周恰好铺满
  const rows = Math.round((H - PODIUM) / FLOOR_H); const tileH = rows * FLOOR_H;
  const tex = iccTex(cols, rows);
  const matTower = facade({ map: tex.map, emissiveMap: tex.emissiveMap, roughness: 0.32, metalness: 0.55, envMapIntensity: 1.25, night: 1.0, show: true, showI: 0.55, anim: 1 });

  // 塔身放样：基座 → 多段收分 → crown
  const S = (y, s) => ({ y, pts: scaleRing(plan, s, [cx, cz]) });
  const sections = [S(y0 + PODIUM, 1.0), S(y0 + 150, 0.986), S(y0 + 270, 0.972), S(y0 + 400, 0.955), S(y0 + 440, 0.948), S(y0 + 462, 0.922), S(top - 3, 0.885)];
  const mb = new MB(); mb.loft(sections, { crease: 0.5, tileW: per, tileH, yBase: y0 + PODIUM });
  // 女儿墙/顶盖
  const topRing = sections[sections.length - 1].pts;
  mb.walls(topRing, top - 3, top, { tileW: per, tileH, yBase: y0 + PODIUM });
  mb.cap(topRing, top, true);
  // 屋顶机房
  mb.loft([S(top, 0.62), S(top + 9, 0.5)], { crease: 0.5, tileW: 20, tileH: 10 }); mb.cap(S(top + 9, 0.5).pts, top + 9, true);
  mb.mesh(matTower, g, true, 'icc-tower');

  // 基座裙楼（商场/大堂，y0 → PODIUM）：浅色石材+玻璃，底层橱窗夜间亮
  const podCols = Math.round(per / 4), podRows = Math.round(PODIUM / 4);
  const ptex = facadeTex(podCols, podRows, { wall: 0xd9d6ce, wallTop: 0xc9c5bb, bandH: 0.22, glass: 0x2a3a48, glass2: 0x6f8aa0, mullion: 0.06, lit: 0.7, litRows: (r) => r <= 3, litColors: [0xffe2b0, 0xfff4dc, 0xd8ecff], seed: 3 }, 3, 24, 12);
  const matPod = facade({ map: ptex.map, emissiveMap: ptex.emissiveMap, roughness: 0.5, metalness: 0.25, envMapIntensity: 1.1, night: 1.1 });
  const pb = new MB(); pb.walls(plan, y0 - 2, y0 + PODIUM, { tileW: per, tileH: podRows * 4 }); pb.cap(plan, y0 + PODIUM, true);
  pb.mesh(matPod, g, true, 'icc-podium');

  // 朝海（东南面）的斜玻璃入口大棚：从地面外挑 ~26 m 升至裙楼顶
  const matGlass = glassy(0x9fc3d8, 0.12, 0.7);
  const eb = new MB();
  { const dir = [Math.SQRT1_2, Math.SQRT1_2]; const tang = [-dir[1], dir[0]]; // 东南面的外法线 dir，切向 tang
    const faceC = [cx + dir[0] * a * 0.5, cz + dir[1] * a * 0.5]; const w = 34, out = 24;
    const A = [faceC[0] - tang[0] * w + dir[0] * 2, y0 + PODIUM, faceC[1] - tang[1] * w + dir[1] * 2], B = [faceC[0] + tang[0] * w + dir[0] * 2, y0 + PODIUM, faceC[1] + tang[1] * w + dir[1] * 2];
    const C = [faceC[0] + tang[0] * (w + 6) + dir[0] * out, y0 + 7, faceC[1] + tang[1] * (w + 6) + dir[1] * out], D = [faceC[0] - tang[0] * (w + 6) + dir[0] * out, y0 + 7, faceC[1] - tang[1] * (w + 6) + dir[1] * out];
    eb.quad(A, B, C, D); // 斜面（朝上/朝海）
    // 两侧三角封板
    eb.tri(A, D, [D[0], y0, D[2]]); eb.tri(B, [C[0], y0, C[2]], C);
    // 底部立柱
    for (let k = -2; k <= 2; k++) { const px = D[0] + (C[0] - D[0]) * ((k + 2) / 4), pz = D[2] + (C[2] - D[2]) * ((k + 2) / 4); eb.strut([px, y0, pz], [px, y0 + 7, pz], 0.45, 6); }
  }
  eb.mesh(matGlass, g, true, 'icc-canopy');
  // 入口大棚夜间暖光（地面泛光）
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(60, 26), night({ color: 0x2a2a2a, emissive: 0xffd9a8, emissiveIntensity: 1.6 }));
  glow.rotation.x = -PI / 2; glow.position.set(cx + Math.SQRT1_2 * a * 0.5 + Math.SQRT1_2 * 13, y0 + 7.3, cz + Math.SQRT1_2 * a * 0.5 + Math.SQRT1_2 * 13); glow.castShadow = false; g.add(glow);

  // 顶部航空障碍灯
  const beacons = new THREE.Group();
  const beaconMat = night({ color: 0x330000, emissive: 0xff2010, emissiveIntensity: 3, flicker: 0.8 });
  for (const p of [[cx, top + 10, cz], ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => [cx + x * a * 0.885, top + 0.6, cz + z * a * 0.885])]) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.8, 8, 6), beaconMat); s.position.set(...p); beacons.add(s); }
  beacons.traverse((o) => { o.castShadow = false; }); g.add(beacons);

  ctx.register({ key: 'icc', id: L.id, name: '环球贸易广场', nameEn: 'International Commerce Centre', height: H, year: '2010', levels: String(FLOORS), desc: '楼高 484 米、共 118 层，是香港最高的建筑物，也是九龙站上盖 Union Square 的核心，由 KPF 设计。顶部设有丽思卡尔顿酒店与 sky100 观景台，朝海幕墙装有巨型 LED 灯幕，夜间上演灯光秀。', group: g, lines: [['设计', 'Kohn Pedersen Fox（KPF）'], ['别名', 'ICC'], ['观景台', 'sky100（约 393 米）']], focus: vec(cx, 250, cz) });
  return 1;
}
