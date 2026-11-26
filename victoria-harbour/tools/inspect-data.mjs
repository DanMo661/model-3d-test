// 检查地形数据采样点 + OSM 数据覆盖率统计
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const t = JSON.parse(readFileSync(join(ROOT, 'data', 'terrain.json'), 'utf8'));
const at = (lat, lon) => {
  const r = Math.round((t.meta.lat1 - lat) / ((t.meta.lat1 - t.meta.lat0) / (t.meta.ny - 1)));
  const c = Math.round((lon - t.meta.lon0) / ((t.meta.lon1 - t.meta.lon0) / (t.meta.nx - 1)));
  return t.data[r * t.meta.nx + c];
};
const pts = {
  'Central (Statue Sq ~ ground 8m)': [22.2830, 114.1590], 'Central waterfront': [22.2870, 114.1590], 'Mid-levels (Robinson Rd ~150m)': [22.2790, 114.1510],
  'Mid-levels (Magncinous... 22.2785,114.1480)': [22.2785, 114.1480], 'Victoria Peak (552m)': [22.2760, 114.1440], 'Peak Tower (~396m)': [22.2768, 114.1478],
  'Mount Cameron (439m) 22.2725,114.1655': [22.2725, 114.1655], 'Jardine Lookout (433m) 22.2715,114.1765': [22.2715, 114.1765], 'High West (494m) 22.2735,114.1360': [22.2735, 114.1360],
  'Wan Chai ground': [22.2810, 114.1720], 'Causeway Bay ground': [22.2805, 114.1840], 'TST ground': [22.2950, 114.1700], 'Harbour centre': [22.2900, 114.1640],
  'Mong Kok ground': [22.3110, 114.1700], 'Yau Ma Tei ground': [22.3060, 114.1690], 'Kowloon Park': [22.2985, 114.1680], 'Kowloon City ground': [22.3280, 114.1900],
  'Beacon Hill (457m) 22.3250,114.1740': [22.3250, 114.1740], 'Lion Rock (495m) 22.3520,114.1840': [22.3520, 114.1840], 'Tate\'s Cairn (577m) 22.3355,114.2025': [22.3355, 114.2025],
  'Kowloon Peak (602m) 22.3445,114.2360': [22.3445, 114.2360], 'Temple Hill (488m) 22.3440,114.2050': [22.3440, 114.2050], 'Hung Hom ground': [22.3050, 114.1860],
  'Tai Kok Tsui ground': [22.3160, 114.1560], 'Shek Kip Mei (ground ~30m)': [22.3300, 114.1650], 'Kennedy Town ground': [22.2820, 114.1280],
  'West Kowloon (ground 4m)': [22.3040, 114.1610], 'Kowloon Station / ICC': [22.3036, 114.1610], 'WKCD M+ (ground)': [22.3015, 114.1598],
};
for (const [k, [la, lo]] of Object.entries(pts)) console.log(k.padEnd(44), at(la, lo).toFixed(0));

if (existsSync(join(ROOT, 'data', 'osm'))) {
  const seen = new Map(); const dir = join(ROOT, 'data', 'osm');
  for (const f of readdirSync(dir)) { const j = JSON.parse(readFileSync(join(dir, f), 'utf8')); for (const e of j.elements) if (!seen.has(e.type + e.id)) seen.set(e.type + e.id, e); }
  const els = [...seen.values()];
  const cnt = (fn) => els.filter(fn).length;
  const b = els.filter((e) => e.tags && e.tags.building);
  console.log('\nOSM elements:', els.length, 'buildings:', b.length, 'ways:', cnt((e) => e.type === 'way' && e.tags?.building), 'relations:', cnt((e) => e.type === 'relation'));
  console.log('with height:', cnt((e) => e.tags?.building && e.tags.height), 'with building:levels:', cnt((e) => e.tags?.building && e.tags['building:levels']),
    'with name:', cnt((e) => e.tags?.building && e.tags.name), 'with wikidata:', cnt((e) => e.tags?.building && e.tags.wikidata));
  console.log('coastline ways:', cnt((e) => e.tags?.natural === 'coastline'), 'piers:', cnt((e) => e.tags?.man_made === 'pier'), 'highway ways:', cnt((e) => e.tags?.highway),
    'rail:', cnt((e) => e.tags?.railway), 'water:', cnt((e) => e.tags?.natural === 'water'), 'park:', cnt((e) => e.tags?.leisure === 'park'), 'wood:', cnt((e) => e.tags?.natural === 'wood'));
  const named = b.filter((e) => e.tags.name).sort((a, c) => (parseFloat(c.tags.height) || 0) - (parseFloat(a.tags.height) || 0));
  console.log('\nNamed buildings (top by height):');
  for (const e of named.slice(0, 120)) console.log(` ${e.type[0]}${e.id}  h=${e.tags.height || '-'}  lv=${e.tags['building:levels'] || '-'}  ${e.tags['name:zh'] || ''} | ${e.tags['name:en'] || e.tags.name}`);
}
