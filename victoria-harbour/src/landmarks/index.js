// 地标总装：各模块用动态 import 加载并单独 try/catch —— 某个模块还在编写中（import 了尚不存在的子文件）时，其它模块照常显示。
// 新增地标模块只需在 LOADERS 里登记。
const LOADERS = [
  ['island-central', () => import('./island-central.js')],
  ['island-north', () => import('./island-north.js')],
  ['island-wheel', () => import('./island-wheel.js')],
  ['island-wanchai', () => import('./island-wanchai.js')],
  ['kowloon-tst', () => import('./kowloon-tst.js')],
  ['kowloon-west', () => import('./kowloon-west.js')],
  ['extra', () => import('./extra.js')],
];
export const LM_TIMES = {};
export async function buildLandmarks(ctx) {
  let n = 0;
  for (const [name, load] of LOADERS) {
    const t0 = performance.now(); const r0 = ctx.reg.length, u0 = ctx.onUpdate.length;
    try { const m = await load(); ctx._mod = name; n += Number(m.build(ctx)) || 0; }
    catch (e) { console.error('landmark module failed:', name, e?.message || e); }
    if (ctx.onUpdate.length > u0) ctx.markAnimated(r0);
    LM_TIMES[name] = Math.round(performance.now() - t0);
  }
  return n;
}
