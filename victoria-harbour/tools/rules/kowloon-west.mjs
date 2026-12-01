// 九龙 · 西九文化区/油麻地/红磡/启德 专属地标规则（由 src/landmarks/kowloon-west.js 负责人维护）。
// 格式 ['key', { names: ['name:en 或 name:zh'], id: 'w123' / 'r456' }]
// key 对应 data/landmarks.json 中的 key；匹配到的 OSM 建筑不再进入通用楼群，而是交给 src/landmarks/kowloon-west.js 精细建模。
export const RULES = [
  // ---- 西九文化区
  ['hsr', { id: 'w623740603' }],                                   // 香港西九龙站（OSM 无 name 标签）
  ['kaitaksports', { id: 'r13900176' }],                            // 启德主场馆
  ['kaitaksports', { id: 'w1339751141' }],                          // 启德体艺馆
  ['kaitaksports', { id: 'w1037933568' }],                          // 启德青年运动场
  // ---- 九龙站上盖 Union Square（OSM 标签为“第N座 Tower N”，无法按名称匹配）
  ['cullinan', { id: 'w200726114' }], ['cullinan', { id: 'w25608721' }],                       // 天玺 I / II
  ['arch', { id: 'w294457120' }], ['arch', { id: 'w294457121' }],                             // 凯旋门 朝日阁 / 映月阁
  ['arch', { id: 'w1047822850' }], ['arch', { id: 'w1047822851' }],                           // 凯旋门 观星阁 / 摩天阁
  ['sorrento', { id: 'w200726103' }], ['sorrento', { id: 'w200720178' }], ['sorrento', { id: 'w200720170' }],   // 擎天半岛 第1/2/3座
  ['sorrento', { id: 'w200720177' }], ['sorrento', { id: 'w200720176' }],                     // 擎天半岛 第5/6座
  ['waterfront', { id: 'w200720171' }], ['waterfront', { id: 'w200720174' }], ['waterfront', { id: 'w200720175' }],   // 漾日居 第1/2/3座
  ['waterfront', { id: 'w200720173' }], ['waterfront', { id: 'w200720172' }], ['waterfront', { id: 'w200720169' }],   // 漾日居 第5/7/6座
  ['harbourside', { id: 'w1047822854' }], ['harbourside', { id: 'w1047822853' }], ['harbourside', { id: 'w1047822852' }], // 君临天下 第1/2/3座
  // ---- 红磡 / 黄埔
  ['hhpier', { id: 'r14944629' }], ['hhpier', { id: 'r14944631' }],                           // 红磡（北）/（南）码头
  ['hpmetropolis', { id: 'w184765714' }],                          // 都会海逸酒店
  ['hgkowloon', { id: 'w151396617' }],                             // 九龙海逸君绰酒店
  // ---- 黄埔花园 17 层住宅座数（h=47 m；OSM 名称为“第N座 / Block N”，只能按 id）
  ['whampoagdn', { id: 'w151396491' }], ['whampoagdn', { id: 'w151396504' }], ['whampoagdn', { id: 'w151396508' }], ['whampoagdn', { id: 'w151396512' }],
  ['whampoagdn', { id: 'w151396515' }], ['whampoagdn', { id: 'w151396519' }], ['whampoagdn', { id: 'w151396522' }], ['whampoagdn', { id: 'w151396531' }],
  ['whampoagdn', { id: 'w151396539' }], ['whampoagdn', { id: 'w151396543' }], ['whampoagdn', { id: 'w151396547' }], ['whampoagdn', { id: 'w151396553' }],
  ['whampoagdn', { id: 'w151396556' }], ['whampoagdn', { id: 'w151396560' }], ['whampoagdn', { id: 'w151396568' }], ['whampoagdn', { id: 'w151396572' }],
  ['whampoagdn', { id: 'w151396574' }], ['whampoagdn', { id: 'w151396578' }], ['whampoagdn', { id: 'w151396582' }], ['whampoagdn', { id: 'w151396584' }],
  ['whampoagdn', { id: 'w151396586' }], ['whampoagdn', { id: 'w151396588' }], ['whampoagdn', { id: 'w151396589' }], ['whampoagdn', { id: 'w151396590' }],
  ['whampoagdn', { id: 'w151396591' }], ['whampoagdn', { id: 'w151396592' }], ['whampoagdn', { id: 'w151396593' }], ['whampoagdn', { id: 'w151396594' }],
  ['whampoagdn', { id: 'w151396595' }], ['whampoagdn', { id: 'w151396596' }], ['whampoagdn', { id: 'w151396597' }], ['whampoagdn', { id: 'w151396598' }],
  ['whampoagdn', { id: 'w161625773' }], ['whampoagdn', { id: 'w161625774' }], ['whampoagdn', { id: 'w161625775' }], ['whampoagdn', { id: 'w161625776' }],
  ['whampoagdn', { id: 'w161625777' }], ['whampoagdn', { id: 'w161625778' }], ['whampoagdn', { id: 'w176020028' }], ['whampoagdn', { id: 'w176020029' }],
  ['whampoagdn', { id: 'w176278158' }], ['whampoagdn', { id: 'w176278159' }], ['whampoagdn', { id: 'w176278160' }], ['whampoagdn', { id: 'w176278161' }],
  ['whampoagdn', { id: 'w176278162' }], ['whampoagdn', { id: 'w176278163' }], ['whampoagdn', { id: 'w176278164' }], ['whampoagdn', { id: 'w176278165' }],
  ['whampoagdn', { id: 'w176278166' }], ['whampoagdn', { id: 'w176278167' }], ['whampoagdn', { id: 'w176278168' }], ['whampoagdn', { id: 'w176278169' }],
  ['whampoagdn', { id: 'w176278170' }], ['whampoagdn', { id: 'w176278171' }], ['whampoagdn', { id: 'w176278172' }], ['whampoagdn', { id: 'w176278173' }],
  ['whampoagdn', { id: 'w184475404' }], ['whampoagdn', { id: 'w184475405' }], ['whampoagdn', { id: 'w184475410' }], ['whampoagdn', { id: 'w184475412' }],
  ['whampoagdn', { id: 'w184475414' }], ['whampoagdn', { id: 'w184475416' }], ['whampoagdn', { id: 'w184475417' }], ['whampoagdn', { id: 'w184475419' }],
  // ---- 地标轮廓内部的子建筑（基座/站台/屋顶多边形等），交给同一地标的精细模型处理，避免与通用楼群体量重叠
  ['mplus', { id: 'w1001704136' }], ['mplus', { id: 'w1001704137' }],
  ['palacemuseum', { id: 'w791245504' }], ['palacemuseum', { id: 'w1068799361' }], ['palacemuseum', { id: 'w1518633716' }], ['palacemuseum', { id: 'w1518634220' }],
  ['hpmetropolis', { id: 'w33620549' }],
  ['elements', { id: 'w200726094' }], ['elements', { id: 'w200726121' }], ['elements', { id: 'w200728341' }], ['elements', { id: 'w200728342' }], ['elements', { id: 'w1047822815' }], ['elements', { id: 'w1047822816' }], ['elements', { id: 'w1047822829' }], ['elements', { id: 'w1415166825' }], ['elements', { id: 'w1415651373' }],
  ['whampoa', { id: 'w1237382697' }], ['whampoa', { id: 'w1237382701' }],
  ['kaitaksports', { id: 'w1037933569' }], ['kaitaksports', { id: 'w1328817363' }], ['kaitaksports', { id: 'w1328456768' }],
  // ---- 西九艺术公园内的小型配套（OSM 无高度，通用管线会把 office 默认成 60 m 高楼）
  ['wkcdsmall', { id: 'w791242998' }],   // 西九艺术公园办事处 Art Park Management Office
  ['wkcdsmall', { id: 'r14241228' }],    // 艺术展亭 Arts Pavilion
  ['wkcdsmall', { id: 'w791243000' }], ['wkcdsmall', { id: 'w791243001' }], ['wkcdsmall', { id: 'w549702808' }], ['wkcdsmall', { id: 'w791242997' }], ['wkcdsmall', { id: 'w791242999' }], ['wkcdsmall', { id: 'w790792608' }],

];
