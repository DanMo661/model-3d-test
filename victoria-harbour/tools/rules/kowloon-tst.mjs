// 尖沙咀海滨 专属地标规则（由 kowloon-tst 模块负责人维护）。格式: ['key', { names: ['name:en 或 name:zh'], id: 'w123' / 'r456' }]
// key 对应 data/landmarks.json 中的 key；匹配到的 OSM 建筑不再进入通用楼群，而是交给 src/landmarks/kowloon-tst.js 精细建模。
// 说明：以下地标在 OSM 中没有可按名称匹配的 tag（name:en 只是 "Tower 1"/"West Wing" 之类，或根本没有名字），因此按 id 指定。
export const RULES = [
  // ---- 香港太空馆：东翼（蛋形穹顶）与西翼
  ['spacemuseum', { id: 'w184731572' }],
  ['spacemuseum', { id: 'w37664428' }],
  // ---- 九龙公众码头（天星码头东侧的带顶棚公众码头，OSM 为 building=roof 的码头平台）
  ['klnpier', { id: 'w184574181' }],
  // ---- 半岛酒店：1928 年主楼（H 形，7 层）+ 1994 年新翼塔楼（OSM 均未命名）
  ['peninsula', { id: 'w120833435' }],
  ['peninsula', { id: 'w152073879' }],
  // ---- 港威大厦 The Gateway（海港城写字楼部分）：第1、2座（广东道25号，1994）、第5、6座（1999）、第3座（英国保诚保险大厦）、香港港威酒店、港威商场基座
  ['gateway', { id: 'w152073862' }],
  ['gateway', { id: 'w152073863' }],
  ['gateway', { id: 'w152073809' }],
  ['gateway', { id: 'w152073864' }],
  ['gateway', { id: 'w152073851' }],
  ['gateway', { id: 'w152073859' }],
  ['gateway', { id: 'r19760571' }],
  // ---- 中港城：五座写字楼塔楼（第1、2、3、5、6座，位于高 15 m 的基座上）+ 皇家太平洋酒店两翼（基座已由 BASE 规则匹配）
  ['chinatk', { id: 'w232889179' }],
  ['chinatk', { id: 'w232889180' }],
  ['chinatk', { id: 'w232889181' }],
  ['chinatk', { id: 'w232889712' }],
  ['chinatk', { id: 'w232889183' }],
  ['chinatk', { id: 'w232889178' }],
  ['chinatk', { id: 'w232889182' }],
  // ---- 九龙清真寺暨伊斯兰中心
  ['klnmosque', { id: 'w149352980' }],
  // ---- 尖沙咀中心（么地道66号，1980）+ 基座；帝国中心（么地道68号，1981）
  ['tstcentre', { id: 'w185137474' }],
  ['tstcentre', { id: 'w236062127' }],
  ['empirecentre', { id: 'w29403978' }],
  // ---- 尖沙咀东海滨平台花园（OSM: building=yes + leisure=park 的架空平台，通用拉伸会得到一个 18 m 高的实心块，需单独处理）
  ['podiumgarden', { id: 'w33613654' }],
];
