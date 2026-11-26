// 从 OpenStreetMap (Overpass API) 拉取维多利亚港两岸的真实地图数据：
// 建筑轮廓、海岸线、道路、码头、铁路、公园水体等。按瓦片分块下载，带重试与镜像。
// 用法: node fetch-osm.mjs [shard/total]   例: 0/2 与 1/2 并行跑两个进程
import { mkdirSync, writeFileSync, readFileSync, existsSync, statSync, renameSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'data', 'osm');
mkdirSync(OUT, { recursive: true });

// 旧的 t00..t33 命名迁移为按经纬度命名
for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) {
  const old = join(OUT, `t${i}${k}.json`);
  if (existsSync(old)) renameSync(old, join(OUT, nameOf(22.268 + i / 60, 114.138 + k / 60)));
}
function nameOf(lat, lon) { return `t${lat.toFixed(5)}_${lon.toFixed(5)}.json`; }

const MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.openstreetmap.fr/api/interpreter',
  'https://overpass.zwang-michel.de/api/interpreter',
];
const UA = 'victoria-harbour-3d/1.0 (hobby 3D scene of Hong Kong; contact: local)';
const LAT0 = 22.268, LAT1 = 22.358, LON0 = 114.138 - 2 / 60, LON1 = 114.258;
const STEP = 1 / 60; // 0.01667° ≈ 1.85 km
const START = +(process.argv[3] || 0); // 起始镜像编号（分片错开）

const CLASSES = 'motorway|trunk|primary|secondary|tertiary|residential|unclassified|pedestrian|living_street|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link|service';
const q = (b) => `[out:json][timeout:300];
(
  way["building"](${b});
  relation["building"](${b});
  way["man_made"="pier"](${b});
  way["natural"="coastline"](${b});
  way["highway"~"^(${CLASSES})$"](${b});
  way["railway"~"^(rail|light_rail)$"](${b});
  way["natural"="water"](${b});
  way["leisure"="park"](${b});
  way["landuse"~"^(grass|forest|recreation_ground|cemetery)$"](${b});
  way["natural"~"^(wood|scrub)$"](${b});
);
out geom;`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchTile(url, body) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 290000);
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'User-Agent': UA, Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'data=' + encodeURIComponent(body),
      signal: ctrl.signal,
    });
    const txt = await r.text();
    if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + txt.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 200));
    return JSON.parse(txt);
  } finally { clearTimeout(t); }
}

async function getBox(b, name) {
  const file = join(OUT, name);
  if (existsSync(file) && statSync(file).size > 40) {
    const j = JSON.parse(readFileSync(file, 'utf8')); if (j.elements && j.elements.length) return j;
  }
  let lastErr;
  for (let attempt = 0; attempt < 8; attempt++) {
    const url = MIRRORS[(attempt + START) % MIRRORS.length];
    try {
      console.log(`  ${name} -> ${url.split('/')[2]} (attempt ${attempt + 1})`);
      const t = Date.now();
      const j = await fetchTile(url, q(b));
      writeFileSync(file, JSON.stringify(j));
      console.log(`  ${name}: ${j.elements.length} elements, ${(JSON.stringify(j).length / 1e6).toFixed(1)} MB, ${((Date.now() - t) / 1000).toFixed(0)}s`);
      return j;
    } catch (e) { lastErr = e; console.log(`  ${name} failed: ${e.message}`); await sleep(15000 * (attempt + 1)); }
  }
  throw lastErr;
}

async function main() {
  const [shard, total] = (process.argv[2] || '0/1').split('/').map(Number);
  const tiles = [];
  for (let lat = LAT0; lat < LAT1 - 1e-9; lat += STEP)
    for (let lon = LON0; lon < LON1 - 1e-9; lon += STEP) {
      const a = +lat.toFixed(5), b = +lon.toFixed(5), c = +Math.min(lat + STEP, LAT1).toFixed(5), d = +Math.min(lon + STEP, LON1).toFixed(5);
      tiles.push([a, b, c, d]);
    }
  let n = 0;
  for (const [a, b, c, d] of tiles) {
    if (n++ % total !== shard) continue;
    const name = nameOf(a, b);
    const file = join(OUT, name);
    if (existsSync(file) && statSync(file).size > 40) continue;
    console.log(`${name}: ${a},${b},${c},${d}`);
    await getBox(`${a},${b},${c},${d}`, name);
  }
  console.log('shard done');
}
main().catch((e) => { console.error(e); process.exit(1); });
