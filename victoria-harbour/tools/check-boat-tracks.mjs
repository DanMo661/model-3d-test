// 船只航迹离线校验（node tools/check-boat-tracks.mjs）：航迹对海岸线/码头的净空、最小转弯半径、航迹间最小距离。
// 离线校验：航迹对海岸/码头的净空、最小转弯半径、航迹间最小距离、按时刻的船间距离。
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const T = await import('file://' + ROOT + '/src/boats/tracks.js');
const ML = 111412.84 * Math.cos(22.29 * Math.PI / 180) - 93.5 * Math.cos(3 * 22.29 * Math.PI / 180), MA = 111132.92 - 559.82 * Math.cos(2 * 22.29 * Math.PI / 180);
const toXZ = (lon, lat) => [(lon - 114.164) * ML, -(lat - 22.29) * MA];
const segs = [];
for (const f of readdirSync(join(ROOT, 'data', 'osm'))) { if (!f.endsWith('.json')) continue; const j = JSON.parse(readFileSync(join(ROOT, 'data', 'osm', f), 'utf8'));
  for (const e of j.elements || []) { if (e.type !== 'way' || e.tags?.natural !== 'coastline') continue; const p = e.geometry.map((g) => toXZ(g.lon, g.lat)); for (let i = 0; i < p.length - 1; i++) segs.push([[p[i][0], p[i][1]], [p[i + 1][0], p[i + 1][1]]]); } }
const C = JSON.parse(readFileSync(join(ROOT, 'data', 'city.json'), 'utf8'));
const L = JSON.parse(readFileSync(join(ROOT, 'data', 'landmarks.json'), 'utf8'));
for (const p of C.piers) { if (!p.a) continue; const r = p.r; for (let i = 0; i < r.length; i++) segs.push([[r[i][0], r[i][1]], [r[(i + 1) % r.length][0], r[(i + 1) % r.length][1]]]); }
for (const l of L) if (l.key === 'tstpier') for (const r of l.r) for (let i = 0; i < r.length; i++) segs.push([[r[i][0], r[i][1]], [r[(i + 1) % r.length][0], r[(i + 1) % r.length][1]]]);
const CELL = 100; const grid = new Map();
for (const s of segs) { const x0 = Math.floor(Math.min(s[0][0], s[1][0]) / CELL), x1 = Math.floor(Math.max(s[0][0], s[1][0]) / CELL), z0 = Math.floor(Math.min(s[0][1], s[1][1]) / CELL), z1 = Math.floor(Math.max(s[0][1], s[1][1]) / CELL); for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const k = x + ',' + z; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(s); } }
function segDist(a, b, c, d) {
  const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  if (o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0) return 0;
  const pd = (p, q, r) => { const dx = q[0] - p[0], dz = q[1] - p[1]; const l2 = dx * dx + dz * dz; let t = l2 ? ((r[0] - p[0]) * dx + (r[1] - p[1]) * dz) / l2 : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(p[0] + dx * t - r[0], p[1] + dz * t - r[1]); };
  return Math.min(pd(a, b, c), pd(a, b, d), pd(c, d, a), pd(c, d, b)); }
function clearance(x, z, h, Lp, W) { const u = T.dirOf(h), v = [-u[1], u[0]]; const hl = Lp / 2 + 0.3, hw = W / 2 + 0.3;
  const c = [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]].map(([a, b]) => [x + u[0] * a + v[0] * b, z + u[1] * a + v[1] * b]);
  let best = 1e9; const x0 = Math.floor((x - hl - 40) / CELL), x1 = Math.floor((x + hl + 40) / CELL), z0 = Math.floor((z - hl - 40) / CELL), z1 = Math.floor((z + hl + 40) / CELL); const seen = new Set();
  for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) for (const s of grid.get(gx + ',' + gz) || []) { if (seen.has(s)) continue; seen.add(s); let d = 1e9; for (let i = 0; i < 4; i++) d = Math.min(d, segDist(c[i], c[(i + 1) % 4], s[0], s[1])); if (d < best) best = d; }
  return best; }
export function checkTrack(name, tr, Lp, W, step = 2) { let min = 1e9, at = null; const o = {}; let minR = 1e9, atR = null; const bad = [];
  for (let s = 0; s <= tr.len; s += step) { tr.at(s, o); const c = clearance(o.x, o.z, o.h, Lp, W); if (c < min) { min = c; at = [Math.round(o.x), Math.round(o.z), Math.round(o.h)]; } if (c < 2 && bad.length < 6 && (bad.length === 0 || s - bad[bad.length - 1].s > 30)) bad.push({ s, x: Math.round(o.x), z: Math.round(o.z), h: Math.round(o.h), c: +c.toFixed(1), near: (grid.get(Math.floor(o.x / CELL) + ',' + Math.floor(o.z / CELL)) || []).slice(0, 2) });
    tr.at(Math.min(tr.len, s + 8), o); const h2 = o.h; tr.at(Math.max(0, s - 8), o); const h1 = o.h; const dh = Math.abs(((h2 - h1 + 540) % 360) - 180); const R = dh > 1e-6 ? 16 / (dh * Math.PI / 180) : 1e9; if (R < minR) { minR = R; atR = [Math.round(o.x), Math.round(o.z)]; } }
  console.log(`${name.padEnd(26)} len=${tr.len.toFixed(0).padStart(5)} m  minClear=${min.toFixed(1).padStart(6)} m at ${JSON.stringify(at)}  minR=${minR === 1e9 ? '-' : minR.toFixed(0)} at ${JSON.stringify(atR)}`); if (bad.length) console.log('    low-clear samples:', JSON.stringify(bad.map((b) => [b.s, b.x, b.z, b.h, b.c]))); return min; }
export function buildTracks() { const B = T.BERTH; const W = { arrive: T.track([[0,0],[1,1]]), loop: T.WORLDSTAR_LOOP }; const S1 = T.sunFerryRoute('cen6E'), S2 = T.sunFerryRoute('cen6W', { out: 150, R: 70 });
  return { W, S1, S2, cenE: T.ferryTrack(B.tstC, B.cen7E), cenW: T.ferryTrack(B.tstC, B.cen7W), wanE: T.wanchaiTrack(B.wanE) }; }
if (process.argv[2] !== 'lib') {
  const K = buildTracks();
  for (const [n, pr] of Object.entries({ cenE: K.cenE, cenW: K.cenW, wanE: K.wanE })) { checkTrack('star ' + n + ' out', pr.out, 39.7, 9.1); checkTrack('star ' + n + ' in', pr.inn, 39.7, 9.1); }
  const sep = (a, b) => { let m = 1e9, at = null; const o = {}; const q = {}; for (let s = 150; s <= a.len - 150; s += 5) { a.at(s, o); for (let s2 = 150; s2 <= b.len - 150; s2 += 5) { b.at(s2, q); const d = Math.hypot(q.x - o.x, q.z - o.z); if (d < m) { m = d; at = [Math.round(o.x), Math.round(o.z)]; } } } return [m, at]; };
  checkTrack('worldstar loop', T.WORLDSTAR_LOOP, 46, 9.3);
  checkTrack('sunferry cen6E arrive', K.S1.arrive, 40, 10); checkTrack('sunferry cen6E depart', K.S1.depart, 40, 10);
  checkTrack('sunferry cen6W arrive', K.S2.arrive, 40, 10); checkTrack('sunferry cen6W depart', K.S2.depart, 40, 10);
  checkTrack('junk loop', T.JUNK_LOOP, 28, 7);
  checkTrack('taxi loop', T.TAXI_LOOP, 11, 3.2); checkTrack('police loop', T.POLICE_LOOP, 22, 5.5); checkTrack('tug loop', T.TUG_LOOP, 32, 10);
  for (const b of T.BUOYS) console.log('buoy', JSON.stringify(b.p), 'clear', clearance(b.p[0], b.p[1], 0, 3, 3).toFixed(1));
  function trackDist(a, b2) { let m = 1e9, at = null; const o = {}; const p = {}; for (let s = 0; s <= a.len; s += 3) { a.at(s, o); for (let s2 = 0; s2 <= b2.len; s2 += 3) { b2.at(s2, p); const d = Math.hypot(p.x - o.x, p.z - o.z); if (d < m) { m = d; at = [Math.round(o.x), Math.round(o.z)]; } } } return [m, at]; }
  for (const [n, pr] of Object.entries({ cenE: K.cenE, cenW: K.cenW, wanE: K.wanE })) { const [m, at] = sep(pr.out, pr.inn); console.log(`  lane separation ${n}: ${m.toFixed(0)} m at ${JSON.stringify(at)}`); }
  const list = { cenEout: K.cenE.out, cenEin: K.cenE.inn, cenWout: K.cenW.out, cenWin: K.cenW.inn, wanEout: K.wanE.out, wanEin: K.wanE.inn, sunEa: K.S1.arrive, sunEd: K.S1.depart, sunWa: K.S2.arrive, sunWd: K.S2.depart, ws: T.WORLDSTAR_LOOP, junk: T.JUNK_LOOP, taxi: T.TAXI_LOOP, police: T.POLICE_LOOP, tug: T.TUG_LOOP };
  const ks = Object.keys(list); for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) { const [m, at] = trackDist(list[ks[i]], list[ks[j]]); if (m < 70) console.log(`  ${ks[i]} ~ ${ks[j]}: ${m.toFixed(0)} m at ${JSON.stringify(at)}`); }
  // ---- 时域仿真：与 src/boats/index.js 相同的时刻表，统计 1 小时内各船中心点的最小间距
  const o = {};
  function shuttle(pr, offset, t, dwell = 50) { const TO = pr.out, TI = pr.inn; const f = T.profile(TO, 4.3, 0.12), r = T.profile(TI, 4.3, 0.12); const Tc = 2 * (dwell + f.T); const ph = (((t + offset) % Tc) + Tc) % Tc; let s = 0, rev = false;
    if (ph < dwell) s = 0; else if (ph < dwell + f.T) s = f.at(ph - dwell); else if (ph < 2 * dwell + f.T) { s = TI.len; rev = true; } else { s = TI.len - r.at(ph - 2 * dwell - f.T); rev = true; }
    const tr = rev ? TI : TO; const q = tr.at(s, o); return { x: q.x, z: q.z, name: `${rev ? 'in' : 'out'}@${s.toFixed(0)}` }; }
  const sim = [];
  const Tc = 2 * (50 + T.profile(K.cenE.out, 4.3, 0.12).T), Tw = 2 * (50 + T.profile(K.wanE.out, 4.3, 0.12).T);
  [['DayStar', K.cenE, 0], ['MorningStar', K.cenE, Tc / 4], ['ShiningStar', K.cenE, Tc / 2], ['NightStar', K.cenE, 3 * Tc / 4], ['SilverStar', K.wanE, 10], ['MeridianStar', K.wanE, 10 + Tw / 3], ['SolarStar', K.wanE, 10 + 2 * Tw / 3]].forEach(([n, pr, off]) => sim.push({ n, pr, off, pos: null }));
  const minD = new Map(); let worst = null;
  for (let t = 0; t < 3600; t += 1) { for (const v of sim) v.pos = shuttle(v.pr, v.off, t);
    for (let i = 0; i < sim.length; i++) for (let j = i + 1; j < sim.length; j++) { const a = sim[i], b = sim[j]; const d = Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z); const key = a.n + '~' + b.n; if (!minD.has(key) || d < minD.get(key).d) minD.set(key, { d, t, where: [Math.round(a.pos.x), Math.round(a.pos.z)], s: [a.pos.name, b.pos.name] }); } }
  for (const [k, v] of [...minD.entries()].sort((a, b) => a[1].d - b[1].d)) console.log(`  sim ${k.padEnd(28)} min ${v.d.toFixed(0).padStart(4)} m at t=${v.s[0]}/${v.s[1]} (${v.where})`);
}
