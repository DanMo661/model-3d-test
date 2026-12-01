// 地标模块：港岛 · 中环/金钟。导出 build(ctx)，返回登记的地标数量。
// 子模块按建筑分文件存放于 ./island-central/，逐个 try/catch，互不影响。
import { buildBOC } from './island-central/boc.js';
import { buildIFC2 } from './island-central/ifc2.js';
import { buildJardine, buildCenter, buildCKC, buildLippo } from './island-central/towers.js';
import { buildHSBC } from './island-central/hsbc.js';

const PARTS = [buildBOC, buildIFC2, buildJardine, buildHSBC, buildCenter, buildCKC, buildLippo];

export function build(ctx) {
  let n = 0;
  for (const fn of PARTS) { try { n += fn(ctx) || 0; } catch (e) { console.error('island-central 地标构建失败:', fn.name, e); } }
  return n;
}
