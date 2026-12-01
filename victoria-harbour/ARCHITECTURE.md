# 维多利亚港 3D 实景 — 架构与协作约定

> **2026-11-27 更新**：项目已随工作区整理迁移到 `D:\Work_Project\模型3D测试\victoria-harbour\`（旧路径 `D:\Work_Project\victoria-harbour\` 已不存在）。它现在是 git 仓库 `模型3D测试`（公开仓）的一部分：**不要 git commit / add**，不要在项目外写文件，`shots/`、`data/`、`ref/`、`node_modules/`、`dist/` 已 gitignore。
> **2026-12-01 补充**（性能与稳定性，新增材质/模块必须遵守）：① 着色器程序数量决定首帧快慢——`onBeforeCompile` 里**所有数值参数都要走 uniform**，`customProgramCacheKey` 只区分“源码结构是否不同”（开关组合）。反例：`'facade-' + 每个材质独有的 id` 会让每个材质都编一份程序。② **不要开关灯光的 `castShadow`**（会改变所有程序的参数而全部重编）；夜间无阴影的做法是把阴影相机移到远处（main.js `syncRenderState`）。③ `renderer.compileAsync` 必须在绑定了渲染目标的状态下调用（main.js `precompile()`），否则编出来的程序与 EffectComposer 的正式渲染不匹配。④ 材质必须用 `std()`（或至少是真正的 `THREE.Material`）创建；把几何桶/普通对象当材质传给 `Mesh` 会被 `sanitizeMaterials` 换成灰色占位并在控制台报错。⑤ 含逐帧动画的模块：调用了 `ctx.onUpdate.push` 的模块，其登记的全部对象都不会参与静态合批——请把动画物体单独拆成一个模块文件并在 `src/landmarks/index.js` 的 `LOADERS` 登记（参考 `island-wheel.js`）。⑥ 加载期间主循环不渲染重场景（`if (!world.ready) return`），否则每个 `await` 都会被一帧重渲染拖慢（曾使加载从 1.5 s 变成 12 s）。
> **核心层修复记录**（2026-11-27）：① `glass()` 夜间不再全黑（默认带极暗蓝灰底色，可用 `nightColor/nightI` 调整，仍可被 `emissive` 覆盖）；环境贴图现在含一圈“城市暖光带”，且切换时刻后会自动刷新。② HUD 切换白天/夜景时太阳方向、天空色、半球光都会平滑过渡（之前只对 URL 参数生效）。③ `ctx.register` 会自动从模型包围盒计算 `pick.focus / pick.radius`，信息卡新增“飞到这里”按钮；你不需要传 focus。④ 高架道路（bridge）跨海处桥面至少高出水面 13 m；昂船洲大桥（名称含 Stonecutters/昂船洲）的道路带固定在 53 m。⑤ 地标总装改为逐模块动态 import + try/catch；`ctx.onUpdate` 每帧调用。⑥ 通用楼群数据为压缩格式 v2（由 city.js 解码，无需关心）。

项目目录：`D:\Work_Project\模型3D测试\victoria-harbour\`（three.js r170 + esbuild，零依赖静态服务器）。命令一律在该目录下执行。
目标：依据真实数据 1:1 还原香港维多利亚港两岸（不可杜撰街景），可 3D 交互，建模精致，光影真实，界面全中文。

## 坐标与数据（已就绪，直接使用）
- 场景单位 = 米。**+X = 东，+Z = 南（-Z = 北），+Y = 上**。原点 = 纬度 22.2900°N、经度 114.1640°E。
- 经纬度 → 场景坐标：`import { toXZ } from '../core/geo.js'`；`toXZ(lon, lat)` 返回 `[x, z]`。`toLonLat(x, z)` 反向。
- 地面标高：海平面 y=0；填海平地 y≈4。`ctx.heightAt(x, z)` 返回（去除建筑后的）地形高度。
- 通用楼群/道路/海岸/地形已由 `tools/process-osm.mjs` 生成到 `data/`（OpenStreetMap 真实轮廓 + 真实高程）。
- **地标真实轮廓**：`data/landmarks.json`，每项 `{ key, id, n(中文名), e(英文名), h(高度), lv(层数), g(地面高), b(底部), t(顶部), r: [环1, 洞1, ...]（米，环 = [[x,z],...]）, tags }`。用 `ctx.find('key')` 取同 key 的所有项，`ctx.byId('w123')` 按 OSM id 取。
- 若某地标未被匹配（`ctx.find` 为空）：`node tools/inspect-landmarks.mjs <lat> <lon> <radius>` 列出附近建筑，或 `node tools/search-osm.mjs <名称关键字>`；然后在你**自己的**规则文件 `tools/rules/<module>.mjs` 里加一行 `['key', { id: 'w123' }]`（或 `names: [...]`），再运行 `node tools/process-osm.mjs`（约 15 s，有并发锁，可放心运行）。匹配后该建筑不再出现在通用楼群里。

## 地标模块接口
文件：`src/landmarks/<module>.js`，导出 `build(ctx)`，返回登记的地标数量。
```js
import * as THREE from 'three';
import { std, glass, concrete, metal, paint, sign, tube, beam, extrude, CJK } from '../core/mats.js';
import { ringArea, ringCentroid, ringBBox, vec } from '../core/landmark-api.js';
import { toXZ } from '../core/geo.js';
export function build(ctx) {
  const [L] = ctx.find('clocktower'); if (!L) return 0;
  const g = new THREE.Group(); ctx.root.add(g);
  // ... 用 L.r[0]（真实轮廓）、L.g（地面）、L.h（高度）建模 ...
  ctx.register({ key: 'clocktower', id: L.id, name: '尖沙咀钟楼', nameEn: 'Tsim Sha Tsui Clock Tower', height: 44, year: '1915', levels: '', desc: '……一两句准确的中文介绍。', group: g, lines: [['设计师', '…']], focus: vec(cx, 22, cz) });
  return 1;
}
```
- `ctx` 字段：`THREE, root(地标总 Group), U(共享 uniform), data(全部数据), heightAt, find, byId, register, bearingOf(from, to)`。
- 所有网格请设置 `castShadow = true; receiveShadow = true`（近景阴影）。
- 尽量**合并几何**（同一材质的多个 BoxGeometry 用 `BufferGeometryUtils.mergeGeometries` 合并，或直接用 `extrude`/`tube`），单个地标控制在 2 万三角面以内（地标总计 ≤ 30 万）。
- 夜间发光统一用 `std({ emissive: 0xffc080, emissiveIntensity: 1.5 })`（随全局 uNight 自动点亮，白天自动熄灭），可用 `gradY: [y0, y1]` 做自下而上的泛光衰减。常亮光源（LED 屏、船灯）用 `lamp()`。
- 招牌/文字：`sign('星光行', { width: 30, color: '#fff', emissive: '#ffffff', glow: 2 })`（Canvas 贴图，夜间发光）。
- 不要修改 `src/core/*`、`src/main.js`、`tools/landmarks.mjs`（只改你自己的模块文件与 `tools/rules/<module>.mjs`）。若确需核心改动，在最终汇报里提出。

## 材质工具（src/core/mats.js）
- `std(opts)`：MeshStandardMaterial。`{ color, roughness=0.8, metalness=0, side, transparent, opacity, envMapIntensity, flatShading, emissive, emissiveIntensity, gradY, spill(受街灯溢光), show(参与幻彩咏香江), flicker }`
- `glass(opts)` 反射玻璃（默认偏蓝灰，metalness 0.75 / roughness 0.12）；`concrete(color, opts)`；`metal(color, opts)`；`paint(color, opts)`；`lamp(color, intensity)` 常亮。
- `extrude(rings, y0, y1, mat, {shadow})`：按真实轮廓（首环外轮廓，其余为洞）拉伸成实体。`tube(points, radius, mat, closed, segs)`；`beam(a, b, w, h, mat)`；`textTexture`；`sign`。

## 真实性要求
- 位置、朝向、平面轮廓、高度、层数以 OSM 数据为准；体形、立面、屋顶、配色、夜间照明以参考照片为准。
- 参考图已下载在 `ref/`（Wikimedia Commons，CC 许可，仅作对照，不进入成品）。用 `read_image` 查看。缺的用：
  `node tools/get-ref.mjs "<英文搜索词>" <数量> <宽度>`（下载到 `ref/`）。
- 需要事实（高度、年份、建筑师）时可用 `web_search`；拿不准的宁可不写，不要编造。
- 所有 UI 文本、地名用简体中文 + 英文名。

## 预览与验收（必须实时、不得用虚拟时间截图）
```
powershell -ExecutionPolicy Bypass -File tools/cdp-shot.ps1 -Url "http://127.0.0.1:8125/?hud=0&time=dusk&cx=<x>&cy=<y>&cz=<z>&tx=<x>&ty=<y>&tz=<z>&fov=45" -Out shots/<name>.png -WaitMs 9000 -W 1280 -H 640 -Dpr 1
```
- `time=dusk|night|day`；机位预设 `cam=tst|peak|central|aerial|west`；`cx..fov` 自由机位（**北 = -z，南 = +z，东 = +x**）。
- `hide=buildings,terrain,roads,piers,coast,water,sky,avi,fb,trees` 可隐藏对应图层以单独检查你的地标；`hideLm=key,id` 隐藏指定地标；`show=1` 开启幻彩咏香江；`pick=x,y` 加载后模拟一次点击（验证信息卡）。
- 服务器已在 `http://127.0.0.1:8125/` 运行（若打不开：在项目目录后台运行 `node server.mjs 8125`，node 路径 `C:\Users\Administrator\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`）。
- 每次输出会附带 `console:` 行，**必须为 (empty)**（无着色器错误/异常）。`__diag` 中 `landmarks` 为已登记地标数，`lmNaN` 为含 NaN 顶点的地标列表（必须不出现）。
- 请对每个地标至少检查：白天近景、夜景近景、从对岸/山顶远景。完成后把代表性的 1–2 张截图路径写进汇报。

## 船只模块接口（src/boats/）
- 入口 `src/boats/index.js` 导出 `buildBoats(ctx)` → `{ group, update(dt, t) }`。`ctx` 同地标接口（`ctx.root` 为船只总 Group，`ctx.onUpdate` 为每帧更新函数列表：`ctx.onUpdate.push((dt, t) => {...})`），`ctx.register({...})` 同样用于点击信息。
- 船体模型请放在 `src/boats/<name>.js`，在 index.js 中 import 组装。水面 y=0，码头面 y≈4，海底 y≈-6。
- 真实航线（场景坐标，1:1）：天星小轮 尖沙咀天星码头 (455,-390) ↔ 中环天星码头 (约 -250,370；7 号码头 w1483823682 在 (-295,340)) 以及 尖沙咀 ↔ 湾仔码头 (1258,719)。航速按真实的 4–5 m/s（8–10 节），可用 `?` 参数无需加速。
- 船只总量控制在 12–18 艘，单船 ≤ 1.5 万三角面；船名、涂装、灯光以真实为准（天星小轮：白色上层、墨绿色船身、奶白色烟囱）。

## 现有地标 key（data/landmarks.json）
港岛：boc, ifc2, ifc1, center, jardine, hsbc, ckc2, lippo, cityhall(未匹配), legco(未匹配), cfa, henderson, exch×3, far east, admiralty×2, united, shuntak×2, centralplaza, hkcec(新翼/旧翼), hopewell, shkcentre, emperor, revenue, immigration, conventionplaza, grandhyatt, renaissance, wanchaitower, harbourcentre, greateagle, timessq, hysan, wtc, peaktower
九龙：clocktower, cultural, spacemuseum(未匹配, 实际 id 见 search), artmuseum, peninsula(未匹配), tstpier, oceterm, ocecentre, gateway(未匹配), starhouse, k11musea, k11atelier, artus, masterpiece, silvercord, chinatk, chungking, isquare, theone, langham, marcopolo, icc, cullinan(部分), sorrento, waterfront(部分), harbourside(部分), elements, mplus, palacemuseum(未匹配, id w640750810), xiqu, freespace, hsr(未匹配, id w623740603), coliseum, whampoa, kaitakcruise, moko
