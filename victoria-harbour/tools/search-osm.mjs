// 按名称关键字搜索 OSM 建筑：node tools/search-osm.mjs <关键字> [<关键字2> ...]
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toLonLat } from '../src/core/geo.js';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const els = new Map();
for (const f of readdirSync(join(ROOT, 'data', 'osm'))) { if (!f.endsWith('.json')) continue; const j = JSON.parse(readFileSync(join(ROOT, 'data', 'osm', f), 'utf8')); for (const e of j.elements || []) if (!els.has(e.type + e.id)) els.set(e.type + e.id, e); }
const keys = process.argv.slice(2).map((k) => k.toLowerCase());
const seen = new Set();
for (const e of els.values()) {
  if (!e.tags?.building) continue;
  const names = Object.entries(e.tags).filter(([k]) => k.startsWith('name') || k === 'addr:housename').map(([, v]) => v).join(' | ');
  if (!keys.some((k) => names.toLowerCase().includes(k))) continue;
  if (seen.has(e.type + e.id)) continue; seen.add(e.type + e.id);
  const gs = e.type === 'way' ? e.geometry : (e.members || []).flatMap((m) => m.geometry || []);
  if (!gs.length) continue;
  let x = 0, z = 0; for (const g of gs) { const [a, b] = [g.lon, g.lat]; x += a; z += b; } x /= gs.length; z /= gs.length;
  let minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9; for (const g of gs) { minx = Math.min(minx, g.lon); maxx = Math.max(maxx, g.lon); miny = Math.min(miny, g.lat); maxy = Math.max(maxy, g.lat); }
  const [X, Z] = [Math.round((x - 114.164) * 103060), Math.round(-(z - 22.29) * 110734)];
  console.log(`${e.type[0]}${e.id} h=${e.tags.height || '-'} lv=${e.tags['building:levels'] || '-'} ${e.tags.building} @${z.toFixed(4)},${x.toFixed(4)} (${X},${Z} ${Math.round((maxx - minx) * 103060)}x${Math.round((maxy - miny) * 110734)}m) ${names}`);
}
