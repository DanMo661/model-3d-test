// 查询某点落在哪个公园/水体多边形内（排查地表类型错误）。node tools/which-park.mjs x z
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const city = JSON.parse(readFileSync(join(ROOT, 'data', 'city.json'), 'utf8'));
const [x, z] = process.argv.slice(2).map(Number);
const pip = (px, pz, r) => { let inside = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > pz) !== (b[1] > pz) && px < ((b[0] - a[0]) * (pz - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside; } return inside; };
const ext = (r) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const p of r) { a = Math.min(a, p[0]); c = Math.max(c, p[0]); b = Math.min(b, p[1]); d = Math.max(d, p[1]); } return `${Math.round(c - a)}x${Math.round(d - b)}m @(${a.toFixed(0)},${b.toFixed(0)})-(${c.toFixed(0)},${d.toFixed(0)}) pts=${r.length}`; };
for (const k of ['parks', 'water', 'woods']) for (const p of city[k]) { if (pip(x, z, p.r[0]) && !p.r.slice(1).some((h) => pip(x, z, h))) console.log(k, JSON.stringify(p.n), ext(p.r[0]), 'rings=' + p.r.length); }
