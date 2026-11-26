// 港岛 · 中环/金钟 专属地标规则（由 island-central 模块负责人维护）。格式: ['key', { names: ['name:en 或 name:zh'], id: 'w123' / 'r456' }]
// key 对应 data/landmarks.json 中的 key；匹配到的 OSM 建筑不再进入通用楼群，而是交给 src/landmarks/island-central.js 精细建模。
export const RULES = [
  // 中环码头（民光街）：按 OSM id 指定
  ['cpier7', { id: 'w1483823682' }],   // 中环 7 号码头（天星码头，维多利亚式，钟楼）
  ['cpier8', { id: 'w1483823685' }],   // 中环 8 号码头
  ['cpier6', { id: 'w44574108' }],
  ['cpier5', { id: 'w44574066' }],
  ['cpier4', { id: 'w44574055' }],
  ['cpier3', { id: 'w44574053' }],
  ['cpier2', { id: 'w44573967' }],
  ['cpierhall', { id: 'w31821670' }],  // 中环码头连接大楼（Central Terminal Building）
  // 长江集团中心（皇后大道中 2 号）
  ['ckc', { id: 'w64897826' }],
  // 香港大会堂 高座 / 低座
  ['cityhall', { id: 'w25608273' }],
  ['cityhall', { id: 'w101959153' }],
  // 国际金融中心商场基座（四季酒店自此基座升起）
  ['fourseasons', { id: 'w1097239635' }],
  // 交易广场基座 / 富临阁
  ['exchpod', { id: 'w26434739' }],
  ['forum', { id: 'w32530568' }],
];
