// Build: dist/victoria-harbour.html（代码内联）+ dist/victoria-harbour.data.js（数据 gzip+base64 内联，双击 HTML 可直接打开）。
// 用法: node tools/build-dist.mjs
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname, join } from 'node:path';
import { gzipSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);
const outName = JSON.parse(readFileSync('package.json', 'utf8')).name + '.html';

const result = await build({
  entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: true, target: 'es2020', write: false, legalComments: 'none',
  alias: { three: './node_modules/three/build/three.module.js', 'three/addons': './node_modules/three/examples/jsm' },
});
const js = result.outputFiles[0].text.replace(/<\/script/g, '<\\/script');

// 数据文件 → gzip → base64，写入独立的 data.js（经典脚本，file:// 下可加载）
const files = ['buildings.bin', 'terrain.bin', 'coast.bin', 'lightmap.bin', 'city.json', 'landmarks.json', 'buildings-meta.json', 'terrain-meta.json', 'lightmap-meta.json', 'footbridges.json'];
let total = 0;
const parts = [];
for (const f of files) {
  if (!existsSync(join('data', f))) continue;
  const buf = readFileSync(join('data', f)); const gz = gzipSync(buf, { level: 6 }); const b64 = gz.toString('base64'); total += b64.length;
  parts.push(`${JSON.stringify(f)}:"${b64}"`); console.log(`  ${f.padEnd(24)} ${(buf.length / 1048576).toFixed(1).padStart(7)} MB → ${(b64.length / 1048576).toFixed(1)} MB`);
}
mkdirSync('dist', { recursive: true });
writeFileSync(join('dist', 'victoria-harbour.data.js'), `window.__VH_DATA={${parts.join(',')}};\n`);

let html = readFileSync('index.html', 'utf8');
html = html.replace(/<script type="importmap">[\s\S]*?<\/script>\s*/, '');
html = html.replace('<link rel="stylesheet" href="./src/hud.css">', () => '<style>\n' + readFileSync('src/hud.css', 'utf8') + '\n</style>');
html = html.replace('<script type="module" src="./src/main.js"></script>', () => '<script src="./victoria-harbour.data.js"></script>\n<script>\n' + js + '\n</script>');
if (html.includes('./src/main.js') || html.includes('./src/hud.css')) throw new Error('entry tags not replaced');
writeFileSync(join('dist', outName), html);
console.log('dist/' + outName, 'written:', (html.length / 1024).toFixed(0), 'KB; data.js', (total / 1048576).toFixed(1), 'MB');
