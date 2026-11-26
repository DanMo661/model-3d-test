// 从 Wikimedia Commons 下载参考图（仅用于建模时对照观察，不进入成品）。
// 用法: node tools/get-ref.mjs "<搜索词>" <数量> [宽度]
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'ref');
mkdirSync(OUT, { recursive: true });
const H = { 'User-Agent': 'victoria-harbour-3d/1.0 (hobby 3D scene of Hong Kong)' };

const [, , search = 'Victoria Harbour skyline', nStr = '6', wStr = '1600'] = process.argv;
const n = +nStr, width = +wStr;
const api = 'https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=' +
  encodeURIComponent(search + ' filetype:bitmap') + `&gsrnamespace=6&gsrlimit=${n}&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=${width}&format=json`;
const j = await (await fetch(api, { headers: H })).json();
const pages = Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index);
for (const p of pages) {
  const info = p.imageinfo?.[0];
  if (!info) continue;
  const url = info.thumburl.split('?')[0];
  const ext = url.split('.').pop().split('-')[0];
  const safe = p.title.replace(/^File:/, '').replace(/[^\w\u4e00-\u9fa5.-]+/g, '_').slice(0, 70);
  const file = join(OUT, `${safe}.${ext}`);
  const lic = info.extmetadata?.LicenseShortName?.value || '?';
  console.log(`${p.title} | ${lic} | ${file}`);
  if (existsSync(file)) continue;
  try {
    const r = await fetch(url, { headers: H });
    if (!r.ok) { console.log('  HTTP', r.status); continue; }
    writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  } catch (e) { console.log('  ERR', e.message); }
}
