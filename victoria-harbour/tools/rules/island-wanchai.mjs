// 港岛 · 湾仔/铜锣湾/太平山顶 专属地标规则（由 island-wanchai 模块负责人维护）。
// 格式: ['key', { names: ['name:en 或 name:zh'], id: 'w123' / 'r456' }]
// key 对应 data/landmarks.json 中的 key；匹配到的 OSM 建筑不再进入通用楼群，而是交给 src/landmarks/island-wanchai.js 精细建模。
export const RULES = [
  // 湾仔码头（两层码头建筑，2014 年启用）
  ['wanchaipier', { id: 'r14953850' }],
  // 时代广场两座塔楼（OSM 名称仅“一座/二座”，需按 id 匹配）：一座 NatWest Tower 194 m、二座 Shell Tower 169 m
  ['timessq', { id: 'w199045545' }],
  ['timessq', { id: 'w199045544' }],
  // 崇光百货所在东角中心（轩尼诗道 555 号，OSM 无名称，按位置确认）
  ['sogo', { id: 'w198589977' }],
  // 会展中心新翼上层悬挑部分（layer=1 薄片，避免在通用楼群中形成薄片墙）
  ['hkcec', { id: 'w184761789' }],
];
