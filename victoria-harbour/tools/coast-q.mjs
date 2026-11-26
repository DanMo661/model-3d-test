// 查询海岸线在给定矩形内的点（调试机位用）。node tools/coast-q.mjs x0 z0 x1 z1 [step]
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toXZ } from '../src/core/geo.js';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const [x0, z0, x1, z1, step = 1] = process.argv.slice(2).map(Number);
const seen = new Set();
for (const f of readdirSync(join(ROOT, 'data', 'osm'))) { if (!f.endsWith('.json')) continue; const j = JSON.parse(readFileSync(join(ROOT, 'data', 'osm', f), 'utf8'));
  for (const e of j.elements || []) { if (e.type !== 'way' || e.tags?.natural !== 'coastline' || seen.has(e.id)) continue; seen.add(e.id);
    const pts = e.geometry.map((g) => toXZ(g.lon, g.lat)); let inBox = false; for (const p of pts) if (p[0] >= x0 && p[0] <= x1 && p[1] >= z0 && p[1] <= z1) inBox = true; if (!inBox) continue;
    console.log(`way ${e.id}: ` + pts.filter((_, i) => i % step === 0).map((p) => `(${p[0].toFixed(0)},${p[1].toFixed(0)})`).join(' ')); } }
