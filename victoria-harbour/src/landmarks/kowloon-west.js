// 地标模块：九龙 · 西九文化区 / 油麻地 / 红磡 / 启德（环球贸易广场、M+、香港故宫文化博物馆、戏曲中心、西九龙站、
// 红磡体育馆、九龙站上盖各塔、黄埔、启德邮轮码头、启德体育园、昂船洲大桥等）。导出 build(ctx)，返回登记的地标数量。
// 子文件在 ./kowloon-west/ 目录下。
import { buildICC } from './kowloon-west/icc.js';
import { buildMplus, buildPalaceMuseum, buildXiqu, buildHSR, buildFreespace, buildWKCDGreen, buildWKCDSmall } from './kowloon-west/wkcd.js';
import { buildUnion } from './kowloon-west/union.js';
import { buildColiseum, buildWhampoa, buildWhampoaGarden, buildHHPiers, buildHotels } from './kowloon-west/hunghom.js';
import { buildCruise, buildSportsPark } from './kowloon-west/kaitak.js';
import { STATS } from './kowloon-west/lib.js';

const BUILDERS = [buildICC, buildMplus, buildPalaceMuseum, buildXiqu, buildHSR, buildFreespace, buildWKCDGreen, buildWKCDSmall, buildUnion, buildColiseum, buildWhampoa, buildWhampoaGarden, buildHHPiers, buildHotels, buildCruise, buildSportsPark];

export function build(ctx) {
  let n = 0;
  for (const fn of BUILDERS) { try { n += fn(ctx) || 0; } catch (e) { console.error('[kowloon-west] 地标构建失败：', fn.name, e); } }
  ctx.root.userData.kwStats = STATS;   // { tris, meshes } 供诊断
  return n;
}
