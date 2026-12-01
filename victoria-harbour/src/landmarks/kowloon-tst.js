// 地标模块：九龙 · 尖沙咀海滨。导出 build(ctx)，返回登记的地标数量。
// 子文件放在 ./kowloon-tst/ 下；共用工具在 ./kowloon-tst/lib.js。
import { buildClockTower } from './kowloon-tst/clocktower.js';
import { buildCultural } from './kowloon-tst/cultural.js';
import { buildSpaceMuseum } from './kowloon-tst/spacemuseum.js';
import { buildArtMuseum } from './kowloon-tst/artmuseum.js';
import { buildPiers } from './kowloon-tst/pier.js';
import { buildOceanTerminal } from './kowloon-tst/oceanterminal.js';
import { buildDockside } from './kowloon-tst/dockside.js';
import { buildPromenade } from './kowloon-tst/promenade.js';
import { buildPeninsula } from './kowloon-tst/peninsula.js';
import { buildHarbourCity } from './kowloon-tst/harbourcity.js';
import { buildTowers } from './kowloon-tst/towers.js';
import { buildMosque, buildTstCentre, buildEmpireCentre, buildPodiumGarden } from './kowloon-tst/misc.js';

const BUILDERS = [
  ['promenade', buildPromenade],
  ['clocktower', buildClockTower], ['cultural', buildCultural], ['spacemuseum', buildSpaceMuseum], ['artmuseum', buildArtMuseum],
  ['tstpier', buildPiers], ['klnpier', buildPiers], ['oceterm', buildOceanTerminal], ['k11musea', buildDockside],
  ['peninsula', buildPeninsula], ['ocecentre', buildHarbourCity], ['starhouse', buildTowers],
  ['klnmosque', buildMosque], ['tstcentre', buildTstCentre], ['empirecentre', buildEmpireCentre], ['podiumgarden', buildPodiumGarden],
];
// 说明：buildHarbourCity 同时处理 ocecentre / marcopolo / gateway；buildDockside 同时处理 k11musea / artus / k11atelier；
// buildTowers 同时处理 starhouse / langham / silvercord / chinatk / chungking / masterpiece / isquare / theone。

export function build(ctx) {
  let n = 0;
  for (const [key, fn] of BUILDERS) {
    if (!fn) continue;
    const list = key === 'promenade' ? [] : ctx.find(key); if (key !== 'promenade' && !list.length) continue;
    try { n += fn(ctx, list) || 0; } catch (e) { console.error('[kowloon-tst] 地标构建失败：' + key, e); }
  }
  return n;
}
