// 把 OSM 原始数据 + 地形高程 → 场景可用的数据：
//   data/terrain.bin      处理后的地形高程（Int16, 0.1 m），含海陆与地表类型
//   data/coast.bin        精确海岸带网格（地面 + 海堤 + 内缘裙边）
//   data/lightmap.bin     夜间路灯光晕图（R8）
//   data/buildings.bin    一般建筑的合并几何（墙面/屋顶/屋顶附属物）
//   data/city.json        道路/码头/公园/建筑元数据
//   data/landmarks.json   需要精细建模的地标的真实轮廓与属性
// 以及 ref/debug_map.png（覆盖范围自检图）。
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import * as THREE from 'three';
import { toXZ, toLonLat, OSM_BBOX, M_PER_DEG_LON, M_PER_DEG_LAT, ORIGIN, hash32 } from '../src/core/geo.js';
import { LANDMARK_RULES } from './landmarks.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(ROOT, 'data');
const OSM = join(DATA, 'osm');
mkdirSync(DATA, { recursive: true });
const SEA_Y = -6, GROUND_Y = 4;
// 并发保护：多个模块负责人可能同时运行本脚本
{ const lock = join(DATA, '.process.lock'); const fs = await import('node:fs');
  for (let i = 0; i < 120; i++) { if (!fs.existsSync(lock)) break; try { if (Date.now() - fs.statSync(lock).mtimeMs > 90000) fs.unlinkSync(lock); } catch {} await new Promise((r) => setTimeout(r, 1000)); }
  fs.writeFileSync(lock, String(process.pid)); process.on('exit', () => { try { fs.unlinkSync(lock); } catch {} }); }

// ---------------------------------------------------------------- 工具
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
const ringArea = (r) => { let a = 0; for (let i = 0, n = r.length; i < n; i++) { const p = r[i], q = r[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
const centroid = (r) => { let x = 0, z = 0; for (const p of r) { x += p[0]; z += p[1]; } return [x / r.length, z / r.length]; };
function cleanRing(r) {
  const out = [];
  for (const p of r) { const l = out[out.length - 1]; if (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) > 0.05) out.push(p); }
  while (out.length > 1 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < 0.05) out.pop();
  return out.length >= 3 ? out : null;
}
function pointInRing(x, z, r) {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i], b = r[j];
    if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
function crc32(buf) { let c, crc = ~0; for (let n = 0; n < buf.length; n++) { c = (crc ^ buf[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return ~crc >>> 0; }
function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; Buffer.from(rgba.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); }
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}

// ---------------------------------------------------------------- 读取 OSM
const els = new Map();
for (const f of readdirSync(OSM)) {
  if (!f.endsWith('.json')) continue;
  const j = JSON.parse(readFileSync(join(OSM, f), 'utf8'));
  if (!j.elements) { console.log('skip empty', f); continue; }
  for (const e of j.elements) if (!els.has(e.type + e.id)) els.set(e.type + e.id, e);
}
const all = [...els.values()];
console.log('OSM elements:', all.length);
const isLandmark = (e) => { for (const [key, rule] of LANDMARK_RULES) { if (rule.id && rule.id === e.type[0] + e.id) return key; if (rule.names && e.tags && (rule.names.includes(e.tags['name:en']) || rule.names.includes(e.tags['name:zh']) || rule.names.includes(e.tags.name))) return key; } return null; };

function assemble(chains) {
  const rings = []; const rest = chains.map((c) => c.slice()); let cur = null;
  while (rest.length || cur) {
    if (!cur) cur = rest.pop();
    const first = cur[0], last = cur[cur.length - 1];
    if (same(first, last)) { rings.push(cur); cur = null; continue; }
    let found = -1, rev = false, atStart = false;
    for (let i = 0; i < rest.length; i++) { const c = rest[i];
      if (same(c[0], last)) { found = i; break; } if (same(c[c.length - 1], last)) { found = i; rev = true; break; }
      if (same(c[c.length - 1], first)) { found = i; atStart = true; break; } if (same(c[0], first)) { found = i; rev = true; atStart = true; break; } }
    if (found < 0) { rings.push(cur); cur = null; continue; }
    const c = rest.splice(found, 1)[0]; if (rev) c.reverse();
    if (atStart) cur = c.slice(0, -1).concat(cur); else cur = cur.slice(0, -1).concat(c);
  }
  return rings;
}
const ll = (g) => [g.lat, g.lon];
function ringsOf(el) {
  if (el.type === 'way') return [el.geometry.map(ll)];
  const outers = [], inners = [];
  for (const m of el.members || []) { if (m.type !== 'way' || !m.geometry) continue; (m.role === 'inner' ? inners : outers).push(m.geometry.map(ll)); }
  return [...assemble(outers), ...assemble(inners)];
}
const toRing = (r) => cleanRing(r.map(([la, lo]) => toXZ(lo, la)));

// ---------------------------------------------------------------- 分类
const isBuilding = (e) => e.tags && e.tags.building && e.tags.building !== 'no' && (e.type === 'way' || e.type === 'relation');
// building=no 的地标（如香港故宫文化博物馆）若被规则按 id 指定，也纳入
const buildingsRaw = all.filter((e) => isBuilding(e) || (e.tags?.building && isLandmark(e)));const coastWays = all.filter((e) => e.type === 'way' && e.tags?.natural === 'coastline');
const pierWays = all.filter((e) => e.tags?.man_made === 'pier');
const roads = all.filter((e) => e.type === 'way' && e.tags?.highway && !e.tags.tunnel && !e.tags.covered);
const waterPolys = all.filter((e) => e.tags?.natural === 'water' || e.tags?.water);
const parkPolys = all.filter((e) => e.tags?.leisure === 'park' || e.tags?.landuse === 'grass' || e.tags?.landuse === 'recreation_ground' || e.tags?.landuse === 'cemetery');
const woodPolys = all.filter((e) => e.tags?.natural === 'wood' || e.tags?.natural === 'scrub' || e.tags?.landuse === 'forest');
console.log('buildings', buildingsRaw.length, 'coast', coastWays.length, 'piers', pierWays.length, 'roads', roads.length, 'water', waterPolys.length, 'park', parkPolys.length, 'wood', woodPolys.length);

// ---------------------------------------------------------------- 地形网格（19 m 级，行 0 = 北）
const T = JSON.parse(readFileSync(join(DATA, 'terrain.json'), 'utf8'));
const NX = T.meta.nx, NY = T.meta.ny;
const xAt = (c) => +toXZ(T.meta.lon0 + (c * (T.meta.lon1 - T.meta.lon0)) / (NX - 1), 0)[0].toFixed(3);
const zAt = (r) => +toXZ(0, T.meta.lat1 - (r * (T.meta.lat1 - T.meta.lat0)) / (NY - 1))[1].toFixed(3);
const X0 = xAt(0), Z0 = zAt(0), DX = (xAt(NX - 1) - X0) / (NX - 1), DZ = (zAt(NY - 1) - Z0) / (NY - 1);
const toC = (x) => (x - X0) / DX, toR = (z) => (z - Z0) / DZ;
console.log('terrain grid', NX, 'x', NY, 'cell', DX.toFixed(1), 'x', DZ.toFixed(1), 'origin', X0, Z0);
const dsm = Float32Array.from(T.data);
const cov = new Uint8Array(NX * NY); // 1 = 被 OSM 建筑覆盖
const landMask = new Uint8Array(NX * NY); // 1 = 陆地

// ---------------------------------------------------------------- 建筑解析
const parseH = (s) => { if (s == null) return null; let m = /^\s*([\d.]+)\s*(m|m\.|meters?)?\s*$/i.exec(String(s)); if (m) return parseFloat(m[1]); m = /^\s*([\d.]+)\s*(ft|')\s*$/i.exec(String(s)); if (m) return parseFloat(m[1]) * 0.3048; return null; };
const parseLv = (s) => { if (s == null) return null; const m = /(-?\d+(?:\.\d+)?)/.exec(String(s)); return m ? parseFloat(m[1]) : null; };
const kindOf = (t) => { const b = t.building; if (/office/.test(b)) return 'office'; if (/retail|commercial/.test(b)) return 'commercial'; if (/residential|apartment|dormitory|barracks/.test(b)) return 'residential'; if (/hotel/.test(b)) return 'hotel'; if (/house|terrace|detached|semidetached|bungalow/.test(b)) return 'house'; if (/industrial|warehouse|manufacture|factory/.test(b)) return 'industrial'; if (/school|university|college|hospital|church|cathedral|temple|mosque|government|public|civic|train_station|transportation/.test(b)) return 'civic'; if (/garage|parking|shed|hut|roof|carport|greenhouse|service/.test(b)) return 'aux'; return 'yes'; };
const FLOOR = { office: 3.9, commercial: 3.9, hotel: 3.6, residential: 3.05, house: 3.2, industrial: 4.0, civic: 3.8, aux: 3.2, yes: 3.3 };
function buildingInfo(e) {
  const t = e.tags; const kind = kindOf(t);
  let h = parseH(t.height ?? t['building:height']);
  const lv = parseLv(t['building:levels']);
  if (h == null && lv != null && lv > 0) h = lv * FLOOR[kind] + (lv >= 15 ? 4 : 1.5);
  if (h == null) { // 无数据：按类型给保守默认值
    h = { house: 8, aux: 4, industrial: 30, civic: 20, hotel: 60, office: 60, commercial: 35, residential: 45, yes: 18 }[kind];
  }
  h = Math.max(3.2, Math.min(520, h));
  return { kind, h, lv, levels: lv ?? Math.max(1, Math.round(h / FLOOR[kind])) };
}

// 建筑覆盖栅格（用于把 DEM 中建筑的贡献抹掉）
const bboxes = [];
for (const e of buildingsRaw) {
  const rings = ringsOf(e).map(toRing).filter(Boolean); if (!rings.length) continue;
  let minx = 1e9, minz = 1e9, maxx = -1e9, maxz = -1e9;
  for (const p of rings[0]) { minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); minz = Math.min(minz, p[1]); maxz = Math.max(maxz, p[1]); }
  bboxes.push({ e, rings, minx, minz, maxx, maxz, info: buildingInfo(e) });
  const c0 = Math.max(0, Math.floor(toC(minx))), c1 = Math.min(NX - 1, Math.ceil(toC(maxx))), r0 = Math.max(0, Math.floor(toR(minz))), r1 = Math.min(NY - 1, Math.ceil(toR(maxz)));
  if ((c1 - c0) * (r1 - r0) > 40000) continue;
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const x = X0 + c * DX, z = Z0 + r * DZ; if (pointInRing(x, z, rings[0])) cov[r * NX + c] = 1; }
}

// ---------------------------------------------------------------- 地形：抹掉建筑 → 平地约束
{
  const known = new Uint8Array(NX * NY); for (let i = 0; i < known.length; i++) known[i] = cov[i] ? 0 : 1;
  const terr = Float32Array.from(dsm);
  const radii = [1, 2, 3, 4, 6, 8, 11, 15, 20, 27];
  for (const R of radii) {
    const fill = [];
    for (let r = 0; r < NY; r++) for (let c = 0; c < NX; c++) { const i = r * NX + c; if (known[i]) continue;
      let sw = 0, st = 0, any = false;
      for (let dr = -R; dr <= R; dr++) { const rr = r + dr; if (rr < 0 || rr >= NY) continue; for (let dc = -R; dc <= R; dc++) { const cc = c + dc; if (cc < 0 || cc >= NX) continue; const j = rr * NX + cc; if (!known[j]) continue; const d = Math.max(Math.abs(dr), Math.abs(dc)); if (d < R - 1 && R > 2) continue; const w = 1 / (d + 0.5); sw += w; st += w * terr[j]; any = true; } }
      if (any) { fill.push(i, st / sw); }
    }
    for (let k = 0; k < fill.length; k += 2) { terr[fill[k]] = fill[k + 1]; known[fill[k]] = 1; }
  }
  // 平滑被填充的区域
  const unknown = new Uint8Array(NX * NY); for (let i = 0; i < unknown.length; i++) unknown[i] = cov[i];
  let a = terr, b = Float32Array.from(terr);
  for (let it = 0; it < 8; it++) {
    for (let r = 1; r < NY - 1; r++) for (let c = 1; c < NX - 1; c++) { const i = r * NX + c; if (!unknown[i]) continue; b[i] = (a[i - 1] + a[i + 1] + a[i - NX] + a[i + NX] + 0.5 * (a[i - NX - 1] + a[i - NX + 1] + a[i + NX - 1] + a[i + NX + 1])) / 6; }
    [a, b] = [b, a];
  }
  const t2 = a;
  // 低地压平：150 m 窗口最小值 < 12 m 视为填海平地
  const W = 8; const mn = Float32Array.from(t2);
  // 可分离最小值滤波
  const tmp = Float32Array.from(t2);
  for (let r = 0; r < NY; r++) for (let c = 0; c < NX; c++) { let m = 1e9; for (let d = -W; d <= W; d++) { const cc = Math.min(NX - 1, Math.max(0, c + d)); const v = t2[r * NX + cc]; if (v < m) m = v; } tmp[r * NX + c] = m; }
  for (let r = 0; r < NY; r++) for (let c = 0; c < NX; c++) { let m = 1e9; for (let d = -W; d <= W; d++) { const rr = Math.min(NY - 1, Math.max(0, r + d)); const v = tmp[rr * NX + c]; if (v < m) m = v; } mn[r * NX + c] = m; }
  const smooth = (e0, e1, v) => { const t = Math.min(1, Math.max(0, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < t2.length; i++) { const s = smooth(12, 45, mn[i]); t2[i] = GROUND_Y + (t2[i] - GROUND_Y) * s; }
  dsm.set(t2);
}
const terrAt = (x, z) => {
  const c = Math.min(NX - 1.001, Math.max(0, toC(x))), r = Math.min(NY - 1.001, Math.max(0, toR(z)));
  const c0 = Math.floor(c), r0 = Math.floor(r), fc = c - c0, fr = r - r0; const i = r0 * NX + c0;
  return dsm[i] * (1 - fc) * (1 - fr) + dsm[i + 1] * fc * (1 - fr) + dsm[i + NX] * (1 - fc) * fr + dsm[i + NX + 1] * fc * fr;
};

// ---------------------------------------------------------------- 海岸线 SDF（9.5 m 细网格，节点采样）
const coastSegs = [];
for (const w of coastWays) { const pts = w.geometry.map((g) => toXZ(g.lon, g.lat)); for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.01) continue; coastSegs.push([a[0], a[1], b[0], b[1]]); } }
console.log('coast segments', coastSegs.length);
const [bx0, bz0] = toXZ(OSM_BBOX.lon0, OSM_BBOX.lat1), [bx1, bz1] = toXZ(OSM_BBOX.lon1, OSM_BBOX.lat0);
const BK = 150; const bcols = Math.ceil((bx1 - bx0) / BK), brows = Math.ceil((bz1 - bz0) / BK); const buckets = Array.from({ length: bcols * brows }, () => []);
coastSegs.forEach((s, i) => { const c0 = Math.max(0, Math.floor((Math.min(s[0], s[2]) - bx0) / BK)), c1 = Math.min(bcols - 1, Math.floor((Math.max(s[0], s[2]) - bx0) / BK)); const r0 = Math.max(0, Math.floor((Math.min(s[1], s[3]) - bz0) / BK)), r1 = Math.min(brows - 1, Math.floor((Math.max(s[1], s[3]) - bz0) / BK)); for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) buckets[r * bcols + c].push(i); });
function coastSDF(x, z) {
  if (x < bx0 || x > bx1 || z < bz0 || z > bz1) return -1000;
  const bc = Math.floor((x - bx0) / BK), br = Math.floor((z - bz0) / BK); let best = 1e9, bestSeg = -1;
  for (let ring = 0; ring < 12; ring++) {
    const r0 = Math.max(0, br - ring), r1 = Math.min(brows - 1, br + ring), c0 = Math.max(0, bc - ring), c1 = Math.min(bcols - 1, bc + ring);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { if (ring > 0 && r > r0 && r < r1 && c > c0 && c < c1) continue; for (const i of buckets[r * bcols + c]) { const s = coastSegs[i]; const dx = s[2] - s[0], dz = s[3] - s[1]; const l2 = dx * dx + dz * dz; let t = ((x - s[0]) * dx + (z - s[1]) * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const px = s[0] + t * dx, pz = s[1] + t * dz; const d = (x - px) * (x - px) + (z - pz) * (z - pz); if (d < best) { best = d; bestSeg = i; } } }
    if (bestSeg >= 0 && Math.sqrt(best) < (ring) * BK - 50) break;
  }
  if (bestSeg < 0) return -1000;
  const s = coastSegs[bestSeg]; const aE = s[0], aN = -s[1], bE = s[2], bN = -s[3];
  const cross = (bE - aE) * (-z - aN) - (bN - aN) * (x - aE); // >0 = 左侧 = 陆地
  const d = Math.sqrt(best); return cross > 0 ? -d : d;
}
const NX2 = NX * 2, NY2 = NY * 2; const DX2 = DX / 2, DZ2 = DZ / 2;
const sdf = new Float32Array((NX2 + 1) * (NY2 + 1));
for (let r = 0; r <= NY2; r++) for (let c = 0; c <= NX2; c++) sdf[r * (NX2 + 1) + c] = coastSDF(X0 + c * DX2, Z0 + r * DZ2);
for (let r = 0; r < NY; r++) for (let c = 0; c < NX; c++) landMask[r * NX + c] = sdf[(r * 2) * (NX2 + 1) + c * 2] < 0 ? 1 : 0;
for (let i = 0; i < dsm.length; i++) if (!landMask[i]) dsm[i] = SEA_Y;

// 地表类型：公园/林地/水面 → 掩码
const landuse = new Uint8Array(NX * NY);
function rasterPolys(polys, code) {
  for (const e of polys) {
    const rings = ringsOf(e).map(toRing).filter(Boolean); if (!rings.length) continue;
    const r0 = rings[0]; let minx = 1e9, minz = 1e9, maxx = -1e9, maxz = -1e9; for (const p of r0) { minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); minz = Math.min(minz, p[1]); maxz = Math.max(maxz, p[1]); }
    const c0 = Math.max(0, Math.floor(toC(minx))), c1 = Math.min(NX - 1, Math.ceil(toC(maxx))), rr0 = Math.max(0, Math.floor(toR(minz))), rr1 = Math.min(NY - 1, Math.ceil(toR(maxz)));
    for (let r = rr0; r <= rr1; r++) for (let c = c0; c <= c1; c++) { const x = X0 + c * DX, z = Z0 + r * DZ; if (pointInRing(x, z, r0)) { let inHole = false; for (let k = 1; k < rings.length; k++) if (pointInRing(x, z, rings[k])) { inHole = true; break; } if (!inHole) landuse[r * NX + c] = code; } }
  }
}
rasterPolys(parkPolys, 1); rasterPolys(woodPolys, 2); rasterPolys(waterPolys, 3);
// 山地（高于 60 m）默认按林地处理
for (let i = 0; i < landuse.length; i++) if (dsm[i] > 60 && landuse[i] === 0) landuse[i] = 2;

// 输出 terrain.bin：Int16 高程(0.1m) + Uint8 类型
const terr16 = new Int16Array(NX * NY); for (let i = 0; i < terr16.length; i++) terr16[i] = Math.round(dsm[i] * 10);
writeFileSync(join(DATA, 'terrain.bin'), Buffer.concat([Buffer.from(terr16.buffer), Buffer.from(landuse.buffer)]));
writeFileSync(join(DATA, 'terrain-meta.json'), JSON.stringify({ nx: NX, ny: NY, x0: X0, z0: Z0, dx: DX, dz: DZ, seaY: SEA_Y, groundY: GROUND_Y }));

// ---------------------------------------------------------------- 海岸带网格（marching squares）
{
  const F = NX2 + 1; const S = (r, c) => sdf[r * F + c];
  const isLand = (v) => v < 0;
  const near = new Uint8Array(NX2 * NY2);
  for (let r = 0; r < NY2; r++) for (let c = 0; c < NX2; c++) { const v00 = S(r, c), v10 = S(r, c + 1), v11 = S(r + 1, c + 1), v01 = S(r + 1, c); if ((v00 < 0) !== (v10 < 0) || (v10 < 0) !== (v11 < 0) || (v11 < 0) !== (v01 < 0)) near[r * NX2 + c] = 1; }
  const strip = new Uint8Array(NX2 * NY2); const D = 4;
  for (let r = 0; r < NY2; r++) for (let c = 0; c < NX2; c++) { if (!near[r * NX2 + c]) continue; for (let dr = -D; dr <= D; dr++) for (let dc = -D; dc <= D; dc++) { const rr = r + dr, cc = c + dc; if (rr < 0 || cc < 0 || rr >= NY2 || cc >= NX2) continue; strip[rr * NX2 + cc] = 1; } }
  const topPos = [], topIdx = [], wallPos = [], wallIdx = [], skirtPos = [], skirtIdx = [];
  const yOf = (x, z) => Math.max(GROUND_Y, terrAt(x, z));
  for (let r = 0; r < NY2; r++) for (let c = 0; c < NX2; c++) {
    if (!strip[r * NX2 + c]) continue;
    const v00 = S(r, c), v10 = S(r, c + 1), v11 = S(r + 1, c + 1), v01 = S(r + 1, c);
    const x0 = X0 + c * DX2, x1 = x0 + DX2, z0 = Z0 + r * DZ2, z1 = z0 + DZ2;
    const l00 = v00 < 0, l10 = v10 < 0, l11 = v11 < 0, l01 = v01 < 0;
    const anyLand = l00 || l10 || l11 || l01; if (!anyLand) continue;
    const cross = (ax, az, va, bx, bz, vb) => { const t = va / (va - vb); return [ax + (bx - ax) * t, az + (bz - az) * t]; };
    const poly = []; // 绕单元一周：角点与交点交替
    if (l00) poly.push([x0, z0]);
    if (l00 !== l10) poly.push(cross(x0, z0, v00, x1, z0, v10));
    if (l10) poly.push([x1, z0]);
    if (l10 !== l11) poly.push(cross(x1, z0, v10, x1, z1, v11));
    if (l11) poly.push([x1, z1]);
    if (l11 !== l01) poly.push(cross(x1, z1, v11, x0, z1, v01));
    if (l01) poly.push([x0, z1]);
    if (l01 !== l00) poly.push(cross(x0, z1, v01, x0, z0, v00));
    const polys = [];
    if (poly.length === 6 && ((l00 && l11 && !l10 && !l01) || (l10 && l01 && !l00 && !l11))) {
      // 鞍点：按中心值决定连通方式
      const center = (v00 + v10 + v11 + v01) / 4;
      if (center < 0) polys.push(poly); else { if (l00) polys.push([poly[0], poly[1], poly[5]]); if (l11) polys.push([poly[3], poly[4], poly[2]]); if (l10) polys.push([poly[0], poly[1], poly[2]]); if (l01) polys.push([poly[3], poly[4], poly[5]]); }
    } else polys.push(poly);
    for (const p of polys) {
      if (p.length < 3) continue; const base = topPos.length / 3;
      for (const q of p) topPos.push(q[0], yOf(q[0], q[1]), q[1]);
      for (let k = 1; k + 1 < p.length; k++) { const ax = p[0][0], az = p[0][1], bx = p[k][0], bz = p[k][1], cx = p[k + 1][0], cz = p[k + 1][1]; if (Math.abs((bx - ax) * (cz - az) - (cx - ax) * (bz - az)) < 1e-6) continue; if ((bx - ax) * (cz - az) - (cx - ax) * (bz - az) > 0) topIdx.push(base, base + k, base + k + 1); else topIdx.push(base, base + k + 1, base + k); }
    }
    // 海堤：每条海岸线段（相邻两个交点）向下做一个面
    const e = [];
    if (l00 !== l10) e.push(cross(x0, z0, v00, x1, z0, v10));
    if (l10 !== l11) e.push(cross(x1, z0, v10, x1, z1, v11));
    if (l11 !== l01) e.push(cross(x1, z1, v11, x0, z1, v01));
    if (l01 !== l00) e.push(cross(x0, z1, v01, x0, z0, v00));
    if (e.length === 2 && !(e.length === 2 && Math.hypot(e[0][0] - e[1][0], e[0][1] - e[1][1]) < 0.01)) {
      const b = wallPos.length / 3; const y0 = yOf(e[0][0], e[0][1]), y1 = yOf(e[1][0], e[1][1]);
      wallPos.push(e[0][0], y0 + 0.02, e[0][1], e[1][0], y1 + 0.02, e[1][1], e[1][0], -4, e[1][1], e[0][0], -4, e[0][1]);
      wallIdx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    } else if (e.length === 4) { // 鞍点两段
      const pairs = [[0, 1], [2, 3]];
      for (const [i0, i1] of pairs) { const b = wallPos.length / 3; wallPos.push(e[i0][0], yOf(e[i0][0], e[i0][1]) + 0.02, e[i0][1], e[i1][0], yOf(e[i1][0], e[i1][1]) + 0.02, e[i1][1], e[i1][0], -4, e[i1][1], e[i0][0], -4, e[i0][1]); wallIdx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    }
    // 内缘裙边：与海岸带外的陆地单元相接的边
    const inner = [[x0, z0, x1, z0, r - 1, c], [x1, z0, x1, z1, r, c + 1], [x1, z1, x0, z1, r + 1, c], [x0, z1, x0, z0, r, c - 1]];
    for (const [ax, az, bx, bz, rr, cc] of inner) {
      if (rr < 0 || cc < 0 || rr >= NY2 || cc >= NX2 || strip[rr * NX2 + cc]) continue;
      const vA = (ax === x0 && az === z0) ? v00 : (ax === x1 && az === z0) ? v10 : (ax === x1 && az === z1) ? v11 : v01; void vA;
      // 该边两端都为陆地才需要裙边
      const landA = ((ax === x0 && az === z0) ? l00 : (ax === x1 && az === z0) ? l10 : (ax === x1 && az === z1) ? l11 : l01);
      const landB = ((bx === x0 && bz === z0) ? l00 : (bx === x1 && bz === z0) ? l10 : (bx === x1 && bz === z1) ? l11 : l01);
      if (!landA || !landB) continue;
      const b = skirtPos.length / 3; const ya = yOf(ax, az), yb = yOf(bx, bz);
      skirtPos.push(ax, ya, az, bx, yb, bz, bx, GROUND_Y - 6, bz, ax, GROUND_Y - 6, az); skirtIdx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  const pack = (pos, idx) => { const p = Float32Array.from(pos), i = Uint32Array.from(idx); const hb = Buffer.alloc(8); hb.writeUInt32LE(p.length, 0); hb.writeUInt32LE(i.length, 4); return Buffer.concat([hb, Buffer.from(p.buffer), Buffer.from(i.buffer)]); };
  void pack;  writeFileSync(join(DATA, 'coast.bin'), Buffer.concat([pack(topPos, topIdx), pack(wallPos, wallIdx), pack(skirtPos, skirtIdx)]));
  console.log('coast strip: top verts', topPos.length / 3, 'tris', topIdx.length / 3, 'wall tris', wallIdx.length / 3, 'skirt tris', skirtIdx.length / 3);
}

// ---------------------------------------------------------------- 光晕图（道路夜间照明）
{
  const LW = 2048, LH = 1536; const lm = new Float32Array(LW * LH);
  const lx0 = bx0, lz0 = bz0, ldx = (bx1 - bx0) / (LW - 1), ldz = (bz1 - bz0) / (LH - 1);
  const widthOf = (cls) => ({ motorway: 22, trunk: 20, primary: 16, secondary: 13, tertiary: 11, residential: 8, unclassified: 7, living_street: 6, pedestrian: 7, service: 5 }[cls] || 6);
  for (const w of roads) {
    if (w.tags.bridge && w.tags.layer && +w.tags.layer >= 2) continue;
    const pts = w.geometry.map((g) => toXZ(g.lon, g.lat)); const wd = widthOf(w.tags.highway) + 14;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1]; const c0 = Math.floor((Math.min(a[0], b[0]) - wd - lx0) / ldx), c1 = Math.ceil((Math.max(a[0], b[0]) + wd - lx0) / ldx), r0 = Math.floor((Math.min(a[1], b[1]) - wd - lz0) / ldz), r1 = Math.ceil((Math.max(a[1], b[1]) + wd - lz0) / ldz);
      const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
      for (let r = Math.max(0, r0); r <= Math.min(LH - 1, r1); r++) for (let c = Math.max(0, c0); c <= Math.min(LW - 1, c1); c++) {
        const x = lx0 + c * ldx, z = lz0 + r * ldz; let t = ((x - a[0]) * dx + (z - a[1]) * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const d = Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
        const v = Math.max(0, 1 - d / (wd * 0.5)); if (v > lm[r * LW + c]) lm[r * LW + c] = v;
      }
    }
  }
  // 盒式模糊 ×2
  const blur = (src, rad) => { const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
    for (let r = 0; r < LH; r++) { for (let c = 0; c < LW; c++) { let s = 0, n = 0; for (let d = -rad; d <= rad; d++) { const cc = c + d; if (cc < 0 || cc >= LW) continue; s += src[r * LW + cc]; n++; } tmp[r * LW + c] = s / n; } }
    for (let r = 0; r < LH; r++) for (let c = 0; c < LW; c++) { let s = 0, n = 0; for (let d = -rad; d <= rad; d++) { const rr = r + d; if (rr < 0 || rr >= LH) continue; s += tmp[rr * LW + c]; n++; } out[r * LW + c] = s / n; }
    return out; };
  let l2 = blur(lm, 2); l2 = blur(l2, 5); l2 = blur(l2, 9);
  const out = new Uint8Array(LW * LH); let mx = 1e-6; for (let i = 0; i < l2.length; i++) if (l2[i] > mx) mx = l2[i];
  for (let i = 0; i < l2.length; i++) out[i] = Math.min(255, Math.round(Math.pow(l2[i] / mx, 0.8) * 255));
  writeFileSync(join(DATA, 'lightmap.bin'), Buffer.from(out.buffer));
  writeFileSync(join(DATA, 'lightmap-meta.json'), JSON.stringify({ w: LW, h: LH, x0: lx0, z0: lz0, x1: bx1, z1: bz1 }));
}

// ---------------------------------------------------------------- 道路 / 码头输出
const CLS = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street', 'pedestrian', 'service', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link'];
const rd = (v) => Math.round(v * 10) / 10;
const roadsOut = [];
for (const w of roads) {
  const pts = w.geometry.map((g) => toXZ(g.lon, g.lat)); if (pts.length < 2) continue;
  let cls = w.tags.highway.replace(/_link$/, '_link'); const ci = CLS.indexOf(cls); if (ci < 0) continue;
  const elevated = (w.tags.bridge && w.tags.bridge !== 'no') || (+w.tags.layer >= 1);
  roadsOut.push({ id: w.id, c: ci, n: w.tags['name:zh'] || w.tags.name || '', e: w.tags['name:en'] || '', b: elevated ? 1 : 0, p: pts.map(([x, z]) => [rd(x), rd(z)]) });
}
const piersOut = [];
for (const w of pierWays) {
  const rings = ringsOf(w).map(toRing).filter(Boolean); if (!rings.length) continue; const r0 = rings[0];
  if (r0.length > 3 && ringArea(r0) > 20) piersOut.push({ id: w.id, a: 1, r: r0.map(([x, z]) => [rd(x), rd(z)]) });
  else { const line = w.geometry.map((g) => toXZ(g.lon, g.lat)); piersOut.push({ id: w.id, a: 0, w: +(w.tags.width || 12), r: line.map(([x, z]) => [rd(x), rd(z)]) }); }
}
const polysOut = (list) => list.map((e) => { const rings = ringsOf(e).map(toRing).filter(Boolean); return rings.length ? { n: e.tags['name:zh'] || e.tags.name || '', r: rings.map((r) => r.map(([x, z]) => [rd(x), rd(z)])) } : null; }).filter(Boolean);

// ---------------------------------------------------------------- 建筑几何
const landmarksOut = [];
const pos = [], nrm = [], uv = [], info = [], col = [], idx = []; let vcount = 0;
const meta = []; const triStarts = []; const cxOf = [], czOf = [], baseOf = [];
const TYPES = { glass: 0, modern: 1, residential: 2, old: 3, industrial: 4, civic: 5, hotel: 6, house: 7, podium: 8, plain: 9, dark: 10 };
const PALETTES = {
  glass: [[0.62, 0.70, 0.78], [0.55, 0.64, 0.72], [0.70, 0.76, 0.82], [0.50, 0.60, 0.70], [0.66, 0.74, 0.72], [0.60, 0.66, 0.74], [0.74, 0.78, 0.80]],
  modern: [[0.80, 0.80, 0.78], [0.72, 0.74, 0.76], [0.86, 0.84, 0.80], [0.62, 0.66, 0.70], [0.78, 0.74, 0.68], [0.66, 0.72, 0.74]],
  residential: [[0.92, 0.90, 0.84], [0.88, 0.82, 0.72], [0.84, 0.78, 0.70], [0.93, 0.92, 0.90], [0.90, 0.84, 0.80], [0.80, 0.74, 0.66], [0.86, 0.86, 0.80], [0.94, 0.88, 0.78], [0.78, 0.70, 0.62], [0.88, 0.80, 0.74]],
  old: [[0.90, 0.88, 0.82], [0.82, 0.80, 0.76], [0.86, 0.82, 0.74], [0.76, 0.78, 0.76], [0.88, 0.84, 0.86], [0.80, 0.84, 0.82], [0.92, 0.90, 0.86], [0.72, 0.70, 0.66]],
  industrial: [[0.78, 0.76, 0.72], [0.70, 0.70, 0.68], [0.82, 0.78, 0.70], [0.66, 0.70, 0.72]],
  civic: [[0.86, 0.84, 0.78], [0.80, 0.78, 0.74], [0.90, 0.88, 0.84], [0.74, 0.72, 0.68]],
  house: [[0.92, 0.90, 0.86], [0.86, 0.82, 0.76], [0.80, 0.80, 0.78]],
  plain: [[0.62, 0.62, 0.62], [0.70, 0.70, 0.68], [0.56, 0.56, 0.56]],
  dark: [[0.30, 0.30, 0.32]],
};
const pushWall = (ax, az, bx, bz, y0, y1, u0, v0, nx, nz, type, seed, lit, c) => {
  const len = Math.hypot(bx - ax, bz - az); const b = vcount;
  pos.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y1, az);
  for (let k = 0; k < 4; k++) nrm.push(nx, 0, nz);
  uv.push(u0, v0, u0 + len, v0, u0 + len, v0 + (y1 - y0), u0, v0 + (y1 - y0));
  for (let k = 0; k < 4; k++) { info.push(type, seed, lit, 0); col.push(c[0], c[1], c[2], c[3] ?? 128); }
  idx.push(b, b + 2, b + 1, b, b + 3, b + 2); vcount += 4;
};
const pushRoof = (rings, y, type, seed, lit, c, uOff) => {
  const contour = rings[0].map(([x, z]) => new THREE.Vector2(x, z)); const holes = rings.slice(1).map((r) => r.map(([x, z]) => new THREE.Vector2(x, z)));
  let tris; try { tris = THREE.ShapeUtils.triangulateShape(contour, holes); } catch { return; }
  const allp = [...rings[0], ...rings.slice(1).flat()];
  for (const t of tris) { const a = allp[t[0]], b = allp[t[1]], cc = allp[t[2]]; const cr = (b[0] - a[0]) * (cc[1] - a[1]) - (cc[0] - a[0]) * (b[1] - a[1]); if (Math.abs(cr) < 1e-6) continue;
    const base = vcount; const ord = cr > 0 ? [a, b, cc] : [a, cc, b];
    for (const p of ord) { pos.push(p[0], y, p[1]); nrm.push(0, 1, 0); uv.push(uOff + p[0], p[1]); info.push(type, seed, lit, 1); col.push(c[0], c[1], c[2], c[3] ?? 128); vcount++; }
    idx.push(base, base + 1, base + 2); }
};
const pushBox = (cx, cz, w, d, y0, y1, rot, type, seed, lit, c, uOff) => {
  const cs = Math.cos(rot), sn = Math.sin(rot); const pts = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([x, z]) => [cx + x * cs - z * sn, cz + x * sn + z * cs]);
  const ring = ringArea(pts) > 0 ? pts : pts.reverse(); let u = uOff;
  for (let i = 0; i < 4; i++) { const a = ring[i], b = ring[(i + 1) % 4]; const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); pushWall(a[0], a[1], b[0], b[1], y0, y1, u, y0, dz / l, -dx / l, type, seed, lit, c); u += l; }
  pushRoof([ring], y1, type, seed, lit, c, uOff);
};
const pick = (arr, r) => arr[Math.floor(r * arr.length) % arr.length];
let generic = 0, skipped = 0;
for (const B of bboxes) {
  const { e, rings, info: bi } = B; const outer = rings[0];
  if (ringArea(outer) < 0) outer.reverse(); for (let k = 1; k < rings.length; k++) if (ringArea(rings[k]) > 0) rings[k].reverse();
  const area = Math.abs(ringArea(outer)); if (area < 4) { skipped++; continue; }
  const [cx, cz] = centroid(outer); const lmKey = isLandmark(e);
  const ground = Math.max(GROUND_Y, terrAt(cx, cz)); let base = ground - 3; for (const p of outer) base = Math.min(base, terrAt(p[0], p[1]) - 2); base = Math.min(base, ground - 1);
  const top = ground + bi.h;
  if (lmKey) { landmarksOut.push({ key: lmKey, id: e.type[0] + e.id, n: e.tags['name:zh'] || e.tags.name || '', e: e.tags['name:en'] || '', h: bi.h, lv: bi.levels, g: +ground.toFixed(1), b: +base.toFixed(1), t: +top.toFixed(1), r: rings.map((r) => r.map(([x, z]) => [rd(x), rd(z)])), tags: Object.fromEntries(Object.entries(e.tags).filter(([k]) => /^(height|building:levels|start_date|architect|wikidata|building|roof:|addr:|name)/.test(k) && k !== 'name')) }); continue; }
  // 类型
  let type, pal;
  const lv = bi.levels; const r0 = hash32(e.id * 7 + 13), r1 = hash32(e.id * 31 + 5), r2 = hash32(e.id * 17 + 99);
  if (bi.kind === 'aux') { type = TYPES.plain; pal = PALETTES.plain; }
  else if (bi.kind === 'house') { type = TYPES.house; pal = PALETTES.house; }
  else if (bi.kind === 'industrial') { type = TYPES.industrial; pal = PALETTES.industrial; }
  else if (bi.kind === 'civic') { type = TYPES.civic; pal = PALETTES.civic; }
  else if (bi.kind === 'hotel') { type = TYPES.hotel; pal = PALETTES.glass; }
  else if (bi.kind === 'office' || bi.kind === 'commercial') { type = lv >= 12 || bi.h > 45 ? (r1 < 0.7 ? TYPES.glass : TYPES.modern) : (r1 < 0.5 ? TYPES.podium : TYPES.modern); pal = r1 < 0.6 ? PALETTES.glass : PALETTES.modern; }
  else if (bi.kind === 'residential') { type = lv >= 25 && r1 < 0.5 ? TYPES.glass : lv >= 8 ? TYPES.residential : TYPES.old; pal = type === TYPES.glass ? PALETTES.glass : type === TYPES.old ? PALETTES.old : PALETTES.residential; }
  else { // yes
    if (lv >= 20) { type = r1 < 0.75 ? TYPES.glass : TYPES.modern; pal = r1 < 0.6 ? PALETTES.glass : PALETTES.modern; }
    else if (lv >= 7) { type = r1 < 0.25 ? TYPES.glass : r1 < 0.7 ? TYPES.residential : TYPES.modern; pal = type === TYPES.glass ? PALETTES.glass : type === TYPES.residential ? PALETTES.residential : PALETTES.modern; }
    else if (lv <= 5 && area < 600) { type = TYPES.old; pal = PALETTES.old; }
    else { type = r1 < 0.5 ? TYPES.residential : TYPES.podium; pal = type === TYPES.residential ? PALETTES.residential : PALETTES.modern; }
  }
  const c = pick(pal, r0); const cc = [Math.round(c[0] * 255), Math.round(c[1] * 255), Math.round(c[2] * 255), 255];
  const lit = Math.round((type === TYPES.glass ? 0.25 + r1 * 0.25 : type === TYPES.residential ? 0.15 + r1 * 0.3 : type === TYPES.old ? 0.25 + r1 * 0.3 : 0.2 + r1 * 0.3) * 255);
  const seed = Math.round(r2 * 255); const uOff = r0 * 50; triStarts.push(idx.length / 3); const vStartB = vcount; cxOf.push(cx); czOf.push(cz); baseOf.push(base);  let u = uOff; let wallIdx = 0;
  for (let k = 0; k < rings.length; k++) { const r = rings[k]; let uu = u; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 0.05) continue; pushWall(a[0], a[1], b[0], b[1], base, top, uu, base, dz / l, -dx / l, type, seed, lit, [cc[0], cc[1], cc[2], Math.min(254, wallIdx++)]); uu += l; } }
  const roofC = [Math.round(c[0] * 160), Math.round(c[1] * 160), Math.round(c[2] * 160), 128];
  pushRoof(rings, top, TYPES.plain, seed, 0, roofC, uOff);
  // 屋顶附属物
  const minx = B.minx, maxx = B.maxx, minz = B.minz, maxz = B.maxz; const w = maxx - minx, d = maxz - minz;
  const concrete = [150, 148, 142, 128], grey = [96, 96, 98, 128];
  const far = Math.hypot(cx, cz) > 2300;   // 远景楼群不生成屋顶附属物（节省顶点）
  if (!far && bi.h > 22 && area > 250 && r1 < 0.7) { const pw = Math.max(4, w * (0.2 + r0 * 0.2)), pd = Math.max(4, d * (0.2 + r2 * 0.2)); pushBox(minx + w * (0.3 + r2 * 0.4), minz + d * (0.3 + r0 * 0.4), pw, pd, top - 0.5, top + 2.5 + r0 * 4, 0, TYPES.plain, seed, 0, concrete, uOff); }
  if (!far && bi.h > 25 && r2 < 0.35) { const mh = 4 + r0 * (bi.h > 100 ? 22 : 8); pushBox(cx + (r1 - 0.5) * w * 0.4, cz + (r0 - 0.5) * d * 0.4, 0.8, 0.8, top - 0.5, top + mh, 0, TYPES.dark, seed, 0, PALETTES.dark[0].map((v) => Math.round(v * 255)), uOff); }
  if (!far && bi.h < 20 && area < 500) { const n = 1 + Math.floor(r1 * 3); for (let k = 0; k < n; k++) { const rr = hash32(e.id * 101 + k * 7), rq = hash32(e.id * 53 + k * 11); pushBox(minx + w * (0.2 + rr * 0.6), minz + d * (0.2 + rq * 0.6), 1.5 + rr * 2, 1.5 + rq * 2, top - 0.3, top + 1.5 + rq * 2.5, rr * 3, TYPES.plain, seed, 0, k % 2 ? concrete : grey, uOff); } }
  meta.push({ i: e.type[0] + e.id, n: e.tags['name:zh'] || e.tags.name || '', e: e.tags['name:en'] || '', h: +bi.h.toFixed(0), l: bi.levels, k: bi.kind, y: e.tags.start_date || '', v: vStartB });
  generic++;
}
for (let k = 0; k < triStarts.length; k++) meta[k].s = triStarts[k];
console.log('generic buildings', generic, 'skipped', skipped, 'landmarks', landmarksOut.length, 'verts', vcount, 'tris', idx.length / 3);
// 打包 v2（压缩）：每栋楼一个原点(Int32×3, cm)；顶点：pos i16×3(x/z: cm 相对原点, y: 2cm 相对 base)、nrm i8×3、uv u16×2(2cm)、info u8×4、col u8×4；索引 u32
const n = vcount, nb_ = meta.length;
const pb = Buffer.alloc(n * 6), nb = Buffer.alloc(n * 3), ub = Buffer.alloc(n * 4), ib = Buffer.alloc(n * 4), cb = Buffer.alloc(n * 4);
const origins = Buffer.alloc(nb_ * 12);
for (let b = 0; b < nb_; b++) {
  const v0 = meta[b].v, v1 = b + 1 < nb_ ? meta[b + 1].v : n;
  const ox = Math.round(cxOf[b] * 100), oy = Math.round(baseOf[b] * 100), oz = Math.round(czOf[b] * 100);
  origins.writeInt32LE(ox, b * 12); origins.writeInt32LE(oy, b * 12 + 4); origins.writeInt32LE(oz, b * 12 + 8);
  for (let k = v0; k < v1; k++) {
    const cl = (v) => Math.max(-32768, Math.min(32767, v));
    pb.writeInt16LE(cl(Math.round((pos[k * 3] - ox / 100) * 100)), k * 6); pb.writeInt16LE(cl(Math.round((pos[k * 3 + 1] - oy / 100) * 50)), k * 6 + 2); pb.writeInt16LE(cl(Math.round((pos[k * 3 + 2] - oz / 100) * 100)), k * 6 + 4);
    nb.writeInt8(Math.round(nrm[k * 3] * 127), k * 3); nb.writeInt8(Math.round(nrm[k * 3 + 1] * 127), k * 3 + 1); nb.writeInt8(Math.round(nrm[k * 3 + 2] * 127), k * 3 + 2);
    ub.writeUInt16LE(Math.min(65535, Math.max(0, Math.round(uv[k * 2] * 50))), k * 4); ub.writeUInt16LE(Math.min(65535, Math.max(0, Math.round(uv[k * 2 + 1] * 50))), k * 4 + 2);
    ib.writeUInt32LE((info[k * 4] | (info[k * 4 + 1] << 8) | (info[k * 4 + 2] << 16) | (info[k * 4 + 3] << 24)) >>> 0, k * 4);
    cb.writeUInt32LE((col[k * 4] | (col[k * 4 + 1] << 8) | (col[k * 4 + 2] << 16) | (col[k * 4 + 3] << 24)) >>> 0, k * 4);
  }
}
const idxBuf = Buffer.alloc(idx.length * 4); idx.forEach((v, k) => idxBuf.writeUInt32LE(v, k * 4));
const hb = Buffer.alloc(16); hb.writeUInt32LE(n, 0); hb.writeUInt32LE(idx.length, 4); hb.writeUInt32LE(nb_, 8); hb.writeUInt32LE(2, 12);
// 每段之间填充到 4 字节对齐，便于浏览器端创建类型数组视图
const pad4 = (b) => (b.length % 4 ? Buffer.concat([b, Buffer.alloc(4 - (b.length % 4))]) : b);
writeFileSync(join(DATA, 'buildings.bin'), Buffer.concat([hb, pad4(origins), pad4(pb), pad4(nb), pad4(ub), pad4(ib), pad4(cb), idxBuf]));
writeFileSync(join(DATA, 'buildings-meta.json'), JSON.stringify(meta));
writeFileSync(join(DATA, 'landmarks.json'), JSON.stringify(landmarksOut));
writeFileSync(join(DATA, 'city.json'), JSON.stringify({ roads: roadsOut, piers: piersOut, water: polysOut(waterPolys), parks: polysOut(parkPolys), woods: polysOut(woodPolys), cls: CLS }));
console.log('city.json: roads', roadsOut.length, 'piers', piersOut.length);

// ---------------------------------------------------------------- 自检图
{
  const W = 1600, H = 1200; const img = new Uint8Array(W * H * 4); for (let i = 0; i < W * H; i++) { img[i * 4] = 20; img[i * 4 + 1] = 40; img[i * 4 + 2] = 70; img[i * 4 + 3] = 255; }
  const sx = (x) => Math.round(((x - X0) / (DX * (NX - 1))) * (W - 1)), sz = (z) => Math.round(((z - Z0) / (DZ * (NY - 1))) * (H - 1));
  for (let r = 0; r < NY; r += 1) for (let c = 0; c < NX; c += 1) { if (!landMask[r * NX + c]) continue; const v = dsm[r * NX + c]; const g = Math.min(255, 60 + v * 0.4); const x = Math.round((c / (NX - 1)) * (W - 1)), z = Math.round((r / (NY - 1)) * (H - 1)); const i = (z * W + x) * 4; img[i] = g * 0.8; img[i + 1] = g; img[i + 2] = g * 0.7; }
  for (const w of roads) { const pts = w.geometry.map((g) => toXZ(g.lon, g.lat)); for (let i = 0; i + 1 < pts.length; i++) { const a = [sx(pts[i][0]), sz(pts[i][1])], b = [sx(pts[i + 1][0]), sz(pts[i + 1][1])]; const n = Math.max(1, Math.hypot(b[0] - a[0], b[1] - a[1])); for (let k = 0; k <= n; k++) { const x = Math.round(a[0] + (b[0] - a[0]) * k / n), z = Math.round(a[1] + (b[1] - a[1]) * k / n); if (x < 0 || z < 0 || x >= W || z >= H) continue; const q = (z * W + x) * 4; img[q] = 200; img[q + 1] = 200; img[q + 2] = 120; } } }
  for (const B of bboxes) { const r0 = B.rings[0]; for (let i = 0; i < r0.length; i++) { const a = [sx(r0[i][0]), sz(r0[i][1])], b = [sx(r0[(i + 1) % r0.length][0]), sz(r0[(i + 1) % r0.length][1])]; const n = Math.max(1, Math.hypot(b[0] - a[0], b[1] - a[1])); for (let k = 0; k <= n; k++) { const x = Math.round(a[0] + (b[0] - a[0]) * k / n), z = Math.round(a[1] + (b[1] - a[1]) * k / n); if (x < 0 || z < 0 || x >= W || z >= H) continue; const q = (z * W + x) * 4; img[q] = 255; img[q + 1] = 80; img[q + 2] = 60; } } }
  mkdirSync(join(ROOT, 'ref'), { recursive: true }); writeFileSync(join(ROOT, 'ref', 'debug_map.png'), png(W, H, img));
}
console.log('done');
