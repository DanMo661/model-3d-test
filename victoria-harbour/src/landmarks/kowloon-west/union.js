// 九龙站 Union Square 上盖：圆方（Elements）基座、天玺、凯旋门、擎天半岛、漾日居、君临天下。
// 各塔按 OSM 真实轮廓拉伸到真实高度；立面为程序化贴图（按层/跨，夜间窗光来自 emissiveMap）；屋顶为弧形檐板 crown + 夜间 LED 檐边。
import * as THREE from 'three';
import { MB, STATS, ccw, centroid, bbox, simplify, scaleRing, rect, facade, facadeTex, plain, night, arcCrown, textPlane } from './lib.js';
import { vec } from '../../core/landmark-api.js';

const grp = (ctx, name) => { const g = new THREE.Group(); g.name = name; ctx.root.add(g); return g; };
const perim = (r) => r.reduce((s, p, i) => s + Math.hypot(p[0] - r[(i + r.length - 1) % r.length][0], p[1] - r[(i + r.length - 1) % r.length][1]), 0);
const axes = (r) => { const c = centroid(r); let xx = 0, xz = 0, zz = 0; for (const p of r) { const a = p[0] - c[0], b = p[1] - c[1]; xx += a * a; xz += a * b; zz += b * b; } const th = 0.5 * Math.atan2(2 * xz, xx - zz); return { c, dir: [Math.cos(th), Math.sin(th)], perp: [-Math.sin(th), Math.cos(th)] }; };
const extent = (r, d, c) => { let m = 0; for (const p of r) m = Math.max(m, Math.abs((p[0] - c[0]) * d[0] + (p[1] - c[1]) * d[1])); return m; };

/** 塔：真实轮廓 → 立面（walls）+ 屋顶/机房/crown（roofs）+ 檐边 LED（led）。返回 { top, c, ring, per } */
function tower(ring, y0, h, floors, walls, roofs, led, o = {}) {
  ring = simplify(ccw(ring), 0.45); const c = centroid(ring); const top = y0 + h; const taper = o.taper ?? 0.975; const per = perim(ring);
  walls.walls(ring, y0 - 2, top, { taper, tileW: per, tileH: top - y0, yBase: y0 });
  const tr = scaleRing(ring, taper, c); roofs.cap(tr, top, true);
  const rb = scaleRing(ring, 0.35, c); roofs.walls(rb, top, top + 5, { tileW: 8, tileH: 5 }); roofs.cap(rb, top + 5, true);
  if (o.crown !== false) {
    const { dir, perp } = axes(ring); const d = (extent(ring, dir, c) >= extent(ring, perp, c)) ? dir : perp; // 沿长轴横跨
    const half = extent(ring, d, c) * taper + 1.5; const rise = o.crownRise ?? 8, depth = o.crownDepth ?? 7;
    const path = arcCrown(roofs, c, half, d, top, rise, depth, 1.3, 0.6, 0, 12);
    const px = -d[1], pz = d[0]; for (let i = 0; i + 1 < path.length; i++) { const a = path[i], b = path[i + 1]; led.strut([a[0] + px * depth * 0.5, a[1] + 0.9, a[2] + pz * depth * 0.5], [b[0] + px * depth * 0.5, b[1] + 0.9, b[2] + pz * depth * 0.5], 0.35, 4); }
  }
  return { top, c, ring, per };
}

const WARM = [0xffd9a0, 0xffe9c8, 0xd6ecff];
function towerMesh(parent, ring, y0, h, floors, style, seed, roofs, leds, o, name, matOpts = {}) {
  const walls = new MB(); const m = tower(ring, y0, h, floors, walls, roofs, leds, o);
  const t = facadeTex(Math.max(6, Math.round(m.per / (o.bay ?? 3.2))), floors, style, seed, 24, 10);
  walls.mesh(facade({ map: t.map, emissiveMap: t.emissiveMap, roughness: matOpts.roughness ?? 0.6, metalness: matOpts.metalness ?? 0.12, envMapIntensity: 1.1, night: 1.0 }), parent, true, name);
  return m;
}
function podiumMesh(parent, ring, y0, h, seed, name, color = 0xe3ddd2) {
  ring = simplify(ccw(ring), 1.0); const per = perim(ring); const w = new MB();
  const t = facadeTex(Math.round(per / 6), Math.max(2, Math.round(h / 7)), { wall: color, wallTop: 0xd2cbbf, bandH: 0.18, glass: 0x1f2b33, glass2: 0x6d8794, mullion: 0.04, lit: 0.78, litColors: WARM, seed }, seed, 24, 12);
  w.walls(ring, y0 - 2, y0 + h, { tileW: per, tileH: h }); w.mesh(facade({ map: t.map, emissiveMap: t.emissiveMap, roughness: 0.45, metalness: 0.3, night: 1.1 }), parent, true, name);
  const r = new MB(); r.cap(ring, y0 + h, true); r.mesh(plain(0xb9b7b2, 0.9), parent, false, name + '-roof'); return { ring, per };
}

export function buildUnion(ctx) {
  let n = 0; const Y0 = 4, POD = 30;
  const roofMat = plain(0xe6e6e3, 0.75, 0.05); const ledMat = night({ color: 0x3a3a3a, emissive: 0xd8ecff, emissiveIntensity: 1.6 });

  // ---------------- 圆方 Elements 基座
  { const L = ctx.byId('w1415166820') || ctx.find('elements')[0]; if (L) { const g = grp(ctx, 'elements'); const { ring } = podiumMesh(g, L.r[0], Y0, POD, 71, 'elements'); const c = centroid(ring);
    const sgn = textPlane('圓方 ELEMENTS', 34, 5.2, { w: 1024, h: 160, size: 92, color: '#ffffff', glow: 1.6 }); sgn.position.set(c[0] + 150, Y0 + 20, c[1] - 196); sgn.rotation.y = 0.55; g.add(sgn); STATS.add(2, 1);
    ctx.register({ key: 'elements', id: L.id, name: '圆方（Elements）', nameEn: 'Elements', height: 30, year: '2007', levels: '4', desc: '九龙站上盖 Union Square 的大型商场，2007 年 10 月开业，位于各住宅塔楼的基座之内，以金、木、水、火、土五大元素为主题分区，并连通机场快线九龙站。', group: g, lines: [], focus: vec(c[0], 16, c[1]) }); n++; } }

  // ---------------- 天玺 The Cullinan（I: w200726114 / II: w25608721），270 m，68 层
  { const Ls = ctx.find('cullinan'); if (Ls.length) { const g = grp(ctx, 'cullinan'); const roofs = new MB(), leds = new MB();
    const style = { wall: 0xeef0f2, wallTop: 0xf6f7f8, bandH: 0.4, glass: 0x16303a, glass2: 0x2b5560, glassVar: 0.5, mullion: 0.05, lit: 0.3, litColors: WARM, line: 0xc8cdd0, vary: true };
    for (const L of Ls) { const m = towerMesh(g, L.r[0], Y0 + POD - 2, 270, 68, style, 100 + (+L.id.slice(1) % 50), roofs, leds, { taper: 0.975, crownRise: 11, crownDepth: 9, bay: 3.0 }, 'cullinan-' + L.id, { roughness: 0.35, metalness: 0.4 });
      ctx.register({ key: 'cullinan', id: L.id, name: L.id === 'w200726114' ? '天玺 I' : '天玺 II', nameEn: L.id === 'w200726114' ? 'The Cullinan I' : 'The Cullinan II', height: 270, year: '2007–2009', levels: '68', desc: '九龙站 Union Square 第六期的高尚住宅，由 KPF 设计，新鸿基地产与港铁发展，2007–2009 年落成。两座 270 米、68 层的双子塔以白色横向饰带与深色玻璃幕墙著称，是香港结构高度最高的住宅建筑之一。', group: g, lines: [['建筑师', 'KPF / 王欧阳'], ['单位', '825 个']], focus: vec(m.c[0], 140, m.c[1]) }); n++; }
    roofs.mesh(roofMat, g, true, 'cullinan-roof'); leds.mesh(ledMat, g, false, 'cullinan-led'); } }

  // ---------------- 凯旋门 The Arch，231 m，65 层，2006
  { const Ls = ctx.find('arch'); if (Ls.length) { const g = grp(ctx, 'arch'); const roofs = new MB(), leds = new MB();
    const style = { wall: 0xd7a48b, wallTop: 0xf0e4d7, bandH: 0.3, glass: 0x4c7c76, glass2: 0x93bcb0, glassVar: 0.5, mullion: 0.05, balcony: true, lit: 0.3, litColors: WARM, line: 0xe9d9cc };
    const names = { w1047822851: ['摩天阁', 'Skytower'], w294457120: ['朝日阁', 'Suntower'], w294457121: ['映月阁', 'Moontower'], w1047822850: ['观星阁', 'Startower'] };
    for (const L of Ls) {
      let ring = ccw(L.r[0]); const bb = bbox(ring); const c = centroid(ring);
      if (L.id === 'w1047822851') ring = rect(20, 18, bb.cx + 2, bb.cz - 3);                                                      // 摩天阁：取主体（不含南侧檐板条）
      if (L.id === 'w294457120') ring = ring.filter((p) => !((p[0] - c[0]) < -15 && (p[1] - c[1]) > 5));                           // 朝日阁：去掉与摩天阁相连的西向檐板条
      const m = towerMesh(g, ring, Y0 + POD - 2, 231, 65, style, 200 + (+L.id.slice(1) % 50), roofs, leds, { taper: 0.98, crownRise: 9, crownDepth: 7 }, 'arch-' + L.id);
      if (L.id === 'w1047822851' || L.id === 'w294457120') {
        // 拱门：两塔之间的门洞（至约 118 m）+ 玻璃空中会所（118–155 m）+ 上部住宅（155–205 m）+ 弧形檐板
        const sky = ctx.byId('w1047822851'), sun = ctx.byId('w294457120'); const bs = bbox(sky.r[0]); const x0 = bs.minx + 21, x1 = bbox(sun.r[0]).minx + 3; const zc = bs.maxz - 4; const wdt = x1 - x0;
        const lint = new MB(); lint.box((x0 + x1) / 2, zc, Y0 + 118, Y0 + 155, wdt, 8, 0, 4); lint.mesh(facade({ color: 0x8fc7b8, emissive: 0xbfe8d8, roughness: 0.2, metalness: 0.6, night: 0.7, envMapIntensity: 1.3 }), g, true, 'arch-skyclub');
        const up = new MB(); up.box((x0 + x1) / 2, zc, Y0 + 155, Y0 + 205, wdt, 7, 0, 4); up.cap(rect(wdt, 7, (x0 + x1) / 2, zc), Y0 + 205, true); up.mesh(facade({ color: 0xd7a48b, emissive: 0xffd9a0, roughness: 0.6, metalness: 0.1, night: 0.25 }), g, true, 'arch-upper');
        arcCrown(roofs, [(x0 + x1) / 2, zc], wdt / 2 + 1, [1, 0], Y0 + 205, 6, 6, 1.2, 0.5, 0, 8);
      }
      const nm = names[L.id] || ['凯旋门', 'The Arch'];
      ctx.register({ key: 'arch', id: L.id, name: '凯旋门 · ' + nm[0], nameEn: nm[1] + ' (The Arch)', height: 231, year: '2006', levels: '65', desc: '九龙站 Union Square 第三期住宅，新鸿基地产与港铁发展，2006 年落成。四座塔楼中摩天阁与朝日阁顶部以四层高的空中会所相连，形成「拱门」，因而得名凯旋门。', group: g, lines: [['空中会所', 'Sky Club（59–62 楼）']], focus: vec(m.c[0], 120, m.c[1]) }); n++; }
    roofs.mesh(roofMat, g, true, 'arch-roof'); leds.mesh(ledMat, g, false, 'arch-led'); } }

  // ---------------- 擎天半岛 Sorrento（第 1/2/3/5/6 座 + 基座 w25608839）
  { const all = ctx.find('sorrento'); const Ls = all.filter((l) => l.h > 60); const pod = ctx.byId('w25608839');
    if (Ls.length) { const g = grp(ctx, 'sorrento'); const roofs = new MB(), leds = new MB();
      const style = { wall: 0xcdb68e, wallTop: 0xf0e9db, bandH: 0.25, glass: 0x5b8b7c, glass2: 0x9fc7b2, glassVar: 0.5, mullion: 0.1, balcony: true, lit: 0.32, litColors: WARM, line: 0xe8dfcf };
      const no = { w200726103: '1', w200720178: '2', w200720170: '3', w200720177: '5', w200720176: '6' };
      if (pod) { const { ring } = podiumMesh(g, pod.r[0], Y0, 25, 73, 'sorrento-podium', 0xded8cc); const c = centroid(ring);
        ctx.register({ key: 'sorrento', id: pod.id, name: '擎天半岛基座（九龙站）', nameEn: 'Sorrento Podium', height: 25, year: '2003', levels: '6', desc: '擎天半岛的六层基座，内含港铁东涌线及机场快线九龙站大堂与商场，上盖五座住宅塔楼。', group: g, lines: [], focus: vec(c[0], 12, c[1]) }); n++; }
      for (const L of Ls) { const floors = { w200726103: 75, w200720178: 66, w200720170: 64, w200720177: 62, w200720176: 60 }[L.id] || 64;
        const m = towerMesh(g, L.r[0], Y0 + 23, L.h, floors, style, 300 + (+L.id.slice(1) % 50), roofs, leds, { taper: 0.985, crownRise: 8, crownDepth: 7 }, 'sorrento-' + L.id);
        ctx.register({ key: 'sorrento', id: L.id, name: '擎天半岛 第' + (no[L.id] || '') + '座', nameEn: 'Sorrento Tower ' + (no[L.id] || ''), height: Math.round(L.h), year: L.id === 'w200726103' ? '2004' : '2003', levels: String(floors), desc: '九龙站 Union Square 第二期住宅，由王欧阳建筑师事务所设计，港铁、九龙仓及会德丰发展，2003–2004 年落成。五座 61–75 层塔楼以米色与绿色玻璃立面著称，第 1 座高 256 米，是全港最高的住宅之一。', group: g, lines: [['建筑师', '王欧阳建筑师事务所'], ['单位', '2,126 个']], focus: vec(m.c[0], 120, m.c[1]) }); n++; }
      roofs.mesh(roofMat, g, true, 'sorrento-roof'); leds.mesh(ledMat, g, false, 'sorrento-led'); } }

  // ---------------- 漾日居 The Waterfront（6 塔，142 m，46 层，2000）
  { const Ls = ctx.find('waterfront'); if (Ls.length) { const g = grp(ctx, 'waterfront'); const roofs = new MB(), leds = new MB();
    const style = { wall: 0xe6dfd2, wallTop: 0xf5f1ea, bandH: 0.3, glass: 0x66899a, glass2: 0xb1c9d2, glassVar: 0.5, mullion: 0.07, balcony: true, lit: 0.28, litColors: WARM, line: 0xe9e3d8 };
    const no = { w200720171: '1', w200720174: '2', w200720175: '3', w200720173: '5', w200720172: '7', w200720169: '6' };
    for (const L of Ls) { const m = towerMesh(g, L.r[0], Y0 + POD - 2, 142, 46, style, 400 + (+L.id.slice(1) % 50), roofs, leds, { taper: 0.985, crownRise: 7, crownDepth: 6 }, 'waterfront-' + L.id);
      ctx.register({ key: 'waterfront', id: L.id, name: '漾日居 第' + (no[L.id] || '') + '座', nameEn: 'The Waterfront Tower ' + (no[L.id] || ''), height: 142, year: '2000', levels: '46', desc: '九龙站 Union Square 第一期住宅，2000 年落成，是九龙站上盖最早建成的屋苑。六座 46 层塔楼高约 142 米，米白色与浅蓝玻璃立面面向维港与西九文化区。', group: g, lines: [], focus: vec(m.c[0], 75, m.c[1]) }); n++; }
    roofs.mesh(roofMat, g, true, 'waterfront-roof'); leds.mesh(ledMat, g, false, 'waterfront-led'); } }

  // ---------------- 君临天下 The Harbourside（3 塔，255 m，74 层，2004）
  { const Ls = ctx.find('harbourside'); if (Ls.length) { const g = grp(ctx, 'harbourside'); const roofs = new MB(), leds = new MB();
    const style = { wall: 0xd8b89c, wallTop: 0xf1e7da, bandH: 0.25, glass: 0x5f8d84, glass2: 0xa3c9ba, glassVar: 0.5, mullion: 0.1, balcony: true, lit: 0.3, litColors: WARM, line: 0xe8dccc };
    const no = { w1047822854: '1', w1047822853: '2', w1047822852: '3' };
    for (const L of Ls) { const m = towerMesh(g, L.r[0], Y0 + POD - 2, 255, 74, style, 500 + (+L.id.slice(1) % 50), roofs, leds, { taper: 0.985, crownRise: 9, crownDepth: 7 }, 'harbourside-' + L.id);
      ctx.register({ key: 'harbourside', id: L.id, name: '君临天下 第' + (no[L.id] || '') + '座', nameEn: 'The Harbourside Tower ' + (no[L.id] || ''), height: 255, year: '2004', levels: '74', desc: '九龙站 Union Square 第四期住宅，恒隆地产与港铁发展，2004 年落成。三座 74 层塔楼高约 255 米，在底部、中部与顶部相连，面向维港与西九文化区。', group: g, lines: [['建筑师', 'P & T Architects & Engineers']], focus: vec(m.c[0], 130, m.c[1]) }); n++; }
    roofs.mesh(roofMat, g, true, 'harbourside-roof'); leds.mesh(ledMat, g, false, 'harbourside-led'); } }

  return n;
}
