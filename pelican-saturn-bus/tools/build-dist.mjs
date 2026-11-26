// Build a single self-contained HTML (three.js + all modules inlined):  npm run build
// Output: dist/<package name>.html
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);
const outName = JSON.parse(readFileSync('package.json', 'utf8')).name + '.html';

const result = await build({
  entryPoints: ['src/main.js'],
  bundle: true, format: 'iife', minify: true, target: 'es2020', write: false, legalComments: 'none',
  alias: {
    three: './node_modules/three/build/three.module.js',
    'three/addons': './node_modules/three/examples/jsm',
  },
});
const js = result.outputFiles[0].text.replace(/<\/script/g, '<\\/script');

let html = readFileSync('index.html', 'utf8');
html = html.replace(/<script type="importmap">[\s\S]*?<\/script>\s*/, '');
html = html.replace('<script type="module" src="./src/main.js"></script>', () => '<script>\n' + js + '\n</script>');
if (html.includes('./src/main.js')) throw new Error('entry script tag not replaced');

mkdirSync('dist', { recursive: true });
writeFileSync('dist/' + outName, html);
console.log('dist/' + outName + ' written:', (html.length / 1024).toFixed(0), 'KB');
