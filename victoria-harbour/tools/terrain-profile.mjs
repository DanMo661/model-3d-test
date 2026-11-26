// 打印地形剖面（检查 DEM 中建筑噪声的分布）
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const t = JSON.parse(readFileSync(join(ROOT, 'data', 'terrain.json'), 'utf8'));
const NX = t.meta.nx, NY = t.meta.ny;
const at = (lat, lon) => {
  const r = Math.round((t.meta.lat1 - lat) / ((t.meta.lat1 - t.meta.lat0) / (NY - 1)));
  const c = Math.round((lon - t.meta.lon0) / ((t.meta.lon1 - t.meta.lon0) / (NX - 1)));
  return t.data[r * NX + c];
};
const row = (title, fn) => { const s = []; for (let i = 0; i <= 50; i++) s.push(String(Math.round(fn(i / 50))).padStart(4)); console.log(title + '\n' + s.join('')); };
// 南北剖面：从南(左)到北(右)
row('N-S @114.1580 (Peak->Central->Harbour->TST->Mongkok->LionRock) lat 22.268..22.360', (u) => at(22.268 + u * 0.092, 114.1580));
row('N-S @114.1720 (WanChai->TST)  lat 22.270..22.312', (u) => at(22.270 + u * 0.042, 114.1720));
row('N-S @114.1850 (CausewayBay->HungHom->KlnCity) lat 22.270..22.330', (u) => at(22.270 + u * 0.060, 114.1850));
row('N-S @114.2000 lat 22.270..22.350', (u) => at(22.270 + u * 0.080, 114.2000));
row('N-S @114.1450 lat 22.268..22.320', (u) => at(22.268 + u * 0.052, 114.1450));
// 东西剖面：从西(左)到东(右)
row('E-W @22.2810 (WanChai) lon 114.150..114.195', (u) => at(22.2810, 114.150 + u * 0.045));
row('E-W @22.2830 (Central) lon 114.140..114.180', (u) => at(22.2830, 114.140 + u * 0.040));
row('E-W @22.2960 (TST) lon 114.155..114.195', (u) => at(22.2960, 114.155 + u * 0.040));
row('E-W @22.3100 (Mongkok) lon 114.150..114.200', (u) => at(22.3100, 114.150 + u * 0.050));
row('E-W @22.3250 lon 114.150..114.210', (u) => at(22.3250, 114.150 + u * 0.060));
row('E-W @22.2760 (Peak ridge) lon 114.130..114.185', (u) => at(22.2760, 114.130 + u * 0.055));
row('E-W @22.2730 lon 114.130..114.185', (u) => at(22.2730, 114.130 + u * 0.055));
row('E-W @22.3520 (Lion Rock) lon 114.165..114.200', (u) => at(22.3520, 114.165 + u * 0.035));
