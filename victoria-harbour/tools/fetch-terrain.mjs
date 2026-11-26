// 下载 AWS Open Data 的地形瓦片（Mapzen terrarium，来源含 SRTM），解码为高程栅格并保存为 JSON，
// 供地形网格使用。PNG 解码只用 Node 内置 zlib（8-bit RGB/RGBA 非隔行）。
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TDIR = join(ROOT, 'data', 'terrain');
mkdirSync(TDIR, { recursive: true });
const H = { 'User-Agent': 'victoria-harbour-3d/1.0 (hobby 3D scene of Hong Kong)' };

const Z = +(process.argv[2] || 13);
const LAT0 = 22.245, LAT1 = 22.375, LON0 = 114.115, LON1 = 114.265;

const lon2x = (lon, z) => ((lon + 180) / 360) * 2 ** z;
const lat2y = (lat, z) => ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** z;
const x2lon = (x, z) => (x / 2 ** z) * 360 - 180;
const y2lat = (y, z) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 2 ** z))) * 180) / Math.PI;

function decodePNG(buf) {
  let p = 8; const idat = []; let w, h, bitDepth, colorType, interlace;
  while (p < buf.length) {
    const len = buf.readUInt32BE(p); const type = buf.toString('ascii', p + 4, p + 8);
    const data = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); bitDepth = data[8]; colorType = data[9]; interlace = data[12]; }
    else if (type === 'IDAT') idat.push(data);
    p += 12 + len; if (type === 'IEND') break;
  }
  if (bitDepth !== 8 || interlace !== 0 || (colorType !== 2 && colorType !== 6)) throw new Error(`unsupported png ${bitDepth}/${colorType}/${interlace}`);
  const bpp = colorType === 6 ? 4 : 3;
  const raw = inflateSync(Buffer.concat(idat));
  const stride = w * bpp; const out = Buffer.alloc(w * h * bpp);
  for (let y = 0; y < h; y++) {
    const ft = raw[y * (stride + 1)];
    const src = y * (stride + 1) + 1, dst = y * stride;
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? out[dst + i - bpp] : 0, b = y > 0 ? out[dst - stride + i] : 0, c = y > 0 && i >= bpp ? out[dst - stride + i - bpp] : 0;
      let v = raw[src + i];
      if (ft === 1) v += a; else if (ft === 2) v += b; else if (ft === 3) v += (a + b) >> 1;
      else if (ft === 4) { const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      out[dst + i] = v & 255;
    }
  }
  return { w, h, bpp, data: out };
}

const x0 = Math.floor(lon2x(LON0, Z)), x1 = Math.floor(lon2x(LON1, Z)), y0 = Math.floor(lat2y(LAT1, Z)), y1 = Math.floor(lat2y(LAT0, Z));
const W = (x1 - x0 + 1) * 256, Hh = (y1 - y0 + 1) * 256;
const grid = new Float32Array(W * Hh).fill(NaN);
for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
  const file = join(TDIR, `${Z}_${tx}_${ty}.png`);
  let buf;
  if (existsSync(file)) buf = readFileSync(file);
  else {
    for (let a = 0; a < 5 && !buf; a++) {
      try { const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${tx}/${ty}.png`, { headers: H }); if (!r.ok) throw new Error('HTTP ' + r.status); buf = Buffer.from(await r.arrayBuffer()); writeFileSync(file, buf); }
      catch (e) { console.log('retry', tx, ty, e.message); await new Promise((r) => setTimeout(r, 2000)); }
    }
  }
  const png = decodePNG(buf);
  for (let py = 0; py < 256; py++) for (let px = 0; px < 256; px++) {
    const i = (py * png.w + px) * png.bpp;
    grid[((ty - y0) * 256 + py) * W + (tx - x0) * 256 + px] = png.data[i] * 256 + png.data[i + 1] + png.data[i + 2] / 256 - 32768;
  }
  console.log('tile', tx, ty, 'ok');
}
// 转成等经纬度栅格：行 0 = 北(LAT1)，列 0 = 西(LON0)
const NX = W, NY = Hh; const latStep = (LAT1 - LAT0) / (NY - 1), lonStep = (LON1 - LON0) / (NX - 1);
const out = new Float32Array(NX * NY);
let min = 1e9, max = -1e9, nan = 0;
for (let r = 0; r < NY; r++) {
  const lat = LAT1 - r * latStep; const gy = lat2y(lat, Z) * 256 - y0 * 256; const ry = Math.min(Hh - 1, Math.max(0, Math.round(gy)));
  for (let c = 0; c < NX; c++) {
    const lon = LON0 + c * lonStep; const gx = lon2x(lon, Z) * 256 - x0 * 256; const rx = Math.min(W - 1, Math.max(0, Math.round(gx)));
    let v = grid[ry * W + rx]; if (Number.isNaN(v)) { nan++; v = 0; }
    out[r * NX + c] = v; if (v < min) min = v; if (v > max) max = v;
  }
}
const meta = { z: Z, lat0: LAT0, lat1: LAT1, lon0: LON0, lon1: LON1, nx: NX, ny: NY, min, max, nan };
writeFileSync(join(ROOT, 'data', 'terrain.json'), JSON.stringify({ meta, data: Array.from(out) }));
console.log(JSON.stringify(meta));
