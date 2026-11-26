// 检查地标匹配情况 & 按坐标查找附近建筑。  node tools/inspect-landmarks.mjs [lat lon radius]
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toLonLat } from '../src/core/geo.js';
import { LANDMARK_RULES } from './landmarks.mjs';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const els = new Map();
for (const f of readdirSync(join(ROOT, 'data', 'osm'))) { if (!f.endsWith('.json')) continue; const j = JSON.parse(readFileSync(join(ROOT, 'data', 'osm', f), 'utf8')); for (const e of j.elements || []) if (!els.has(e.type + e.id)) els.set(e.type + e.id, e); }
const all = [...els.values()].filter((e) => e.tags?.building);
const cen = (e) => { let x = 0, z = 0, n = 0; const gs = e.type === 'way' ? e.geometry : (e.members || []).flatMap((m) => m.geometry || []); for (const g of gs) { x += g.lon; z += g.lat; n++; } return n ? [x / n, z / n] : [0, 0]; };
const args = process.argv.slice(2).map(Number);
if (args.length >= 2) {
  const [la, lo, r = 120] = args;
  for (const e of all) { const [cl, ca] = cen(e); const d = Math.hypot((cl - lo) * 103060, (ca - la) * 110734); if (d < r) console.log(`${e.type[0]}${e.id} d=${d.toFixed(0)} h=${e.tags.height || '-'} lv=${e.tags['building:levels'] || '-'} ${e.tags.building} | ${e.tags['name:zh'] || ''} | ${e.tags['name:en'] || ''} | min_level=${e.tags['building:min_level'] || '-'} part=${e.tags['building:part'] || ''}`); }
} else {
  for (const [key, rule] of LANDMARK_RULES) {
    const hits = all.filter((e) => rule.names.includes(e.tags['name:en']) || rule.names.includes(e.tags['name:zh']) || rule.names.includes(e.tags.name));
    for (const e of hits) { const [cl, ca] = cen(e); console.log(`${key.padEnd(15)} ${e.type[0]}${String(e.id).padEnd(11)} h=${(e.tags.height || '-').padEnd(6)} lv=${(e.tags['building:levels'] || '-').padEnd(3)} ${e.tags.building.padEnd(14)} ${ca.toFixed(4)},${cl.toFixed(4)}  ${e.tags['name:zh'] || ''} | ${e.tags['name:en'] || ''} | min_lv=${e.tags['building:min_level'] || '-'}`); }
    if (!hits.length) console.log(`${key.padEnd(15)} (none)`);
  }
}
