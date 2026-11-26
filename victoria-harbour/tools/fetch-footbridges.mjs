// 补充数据：行人天桥（highway=footway/pedestrian + bridge=yes），覆盖中环/金钟/湾仔/尖沙咀核心区。
// 输出 data/footbridges.json：[{ id, layer, p: [[x,z],...] }]
import { writeFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toXZ } from '../src/core/geo.js';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'data', 'footbridges.json');
if (existsSync(OUT) && statSync(OUT).size > 100 && !process.argv.includes('--force')) { console.log('exists'); process.exit(0); }
const H = { 'User-Agent': 'victoria-harbour-3d/1.0 (hobby 3D scene of Hong Kong)', Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' };
const mirrors = ['https://overpass.openstreetmap.fr/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
// 分块：4 个瓦片
const boxes = [];
for (const [la0, lo0] of [[22.2900, 114.1550], [22.2900, 114.1660], [22.2820, 114.1550], [22.2820, 114.1660]]) boxes.push([la0, lo0, la0 + 0.0078, lo0 + 0.0115]);
const q = (b) => `[out:json][timeout:120];way["highway"~"^(footway|pedestrian)$"]["bridge"="yes"](${b.join(',')});out geom;`;
const out = []; const seen = new Set();
for (const b of boxes) {
  let j = null;
  for (let a = 0; a < 8 && !j; a++) { try { const r = await fetch(mirrors[a % mirrors.length], { method: 'POST', headers: H, body: 'data=' + encodeURIComponent(q(b)) }); if (!r.ok) throw new Error('HTTP ' + r.status); j = await r.json(); } catch (e) { console.log('retry', e.message); await new Promise((r) => setTimeout(r, 5000)); } }
  if (!j) { console.log('box failed', b); continue; }
  for (const w of j.elements || []) { if (seen.has(w.id) || !w.geometry) continue; seen.add(w.id);
    out.push({ id: w.id, layer: +(w.tags?.layer || 1), n: w.tags?.['name:zh'] || w.tags?.name || '', p: w.geometry.map((g) => toXZ(g.lon, g.lat).map((v) => Math.round(v * 10) / 10)) }); }
  console.log('box', b.join(','), 'ways', (j.elements || []).length);
}
writeFileSync(OUT, JSON.stringify(out)); console.log('footbridges:', out.length);
