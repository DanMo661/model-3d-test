# 香港 · 维多利亚港 3D 实景 (Victoria Harbour, Hong Kong)

依据 **OpenStreetMap 真实建筑轮廓 / 道路 / 海岸线** 与 **真实地形高程** 1:1 重建的维多利亚港两岸，可 3D 交互。three.js r170，界面全中文。

## 运行

- **直接打开**：双击 `dist/victoria-harbour.html`。单文件（约 35 MB），代码与全部数据都内联，`file://` 下即可运行，首次打开约 3–5 秒（解码数据 + 预编译着色器）。
- **开发模式**：

  ```
  cd victoria-harbour
  npm install          # 仅需 three 与 esbuild
  npm start            # 零依赖静态服务器 → http://127.0.0.1:8125/
  npm run build        # 重新生成 dist/victoria-harbour.html
  ```

  修改源码后刷新页面即可（无需构建步骤）；`data/` 已生成好，除非改了 `tools/landmarks.mjs` 的规则或重新拉取 OSM 数据，否则不用再跑 `npm run process`。

## 操作

| 操作 | 说明 |
|---|---|
| 左键拖拽 / 滚轮 / 右键拖拽 | 旋转 / 缩放 / 平移 |
| 点击建筑或船只 | 查看名称、高度、层数、落成年份与简介 |
| 信息卡 → “飞到这里” | 相机飞到该地标的对岸视角（自动避开邻楼、码头与山体） |
| `1`–`6` | 机位：尖沙咀海滨 · 太平山顶（卢吉道观景台）· 中环码头 · 维港上空 · 西九海滨 · 天星小轮（站在上层甲板随船过海） |
| `T` | 切换 白天 → 黄昏 → 夜景；“按当前时间”按钮按本机时钟选择时刻 |
| 幻彩咏香江 | 每晚 20:00 的灯光秀：楼顶探照灯光柱 + 玻璃幕墙彩色光波 |
| `F` | 自由飞行（WASD 移动、Shift 加速、Q/E 升降、Esc 退出） |

## 数据来源与真实性

- **建筑与道路**：OpenStreetMap（© OpenStreetMap contributors, ODbL）。范围 22.268–22.358°N / 114.105–114.258°E，共约 3.2 万栋建筑、2.8 万条道路。每栋楼的平面位置、朝向、外形轮廓都是真实数据；有 `height` / `building:levels` 标签的用真实高度。
- **地形**：Mapzen terrain tiles（含 SRTM），在建筑覆盖处做了“去建筑”处理以得到真实地面。太平山、狮子山、飞鹅山等的山脊线是真实高程。
- **海岸线、码头、行人天桥**：来自 OSM 的真实矢量，岸线精确到米级。
- **精细地标 128 处**：中银大厦、国际金融中心二期、环球贸易广场、中环广场、汇丰总行、怡和大厦、中环中心、力宝中心、会展中心、合和中心、凌霄阁、尖沙咀钟楼、文化中心、太空馆、海港城、维港文化汇、M+、香港故宫文化博物馆、戏曲中心、西九龙站、红磡体育馆、黄埔号、启德邮轮码头与体育园、中环码头群、摩天轮等，按参考照片建模，登记了中英文名、高度、层数、年份与简介。
- **船只**：天星小轮 7 艘（船名已核对）往返中环—尖沙咀、湾仔—尖沙咀，另有张保仔号、鸭灵号两张帆船、港外线渡轮、观光船、水上的士、水警艇、拖船等共 17 艘，以及航标浮标。

### 与真实情况的差异（请知悉）

- “1:1”指**位置、轮廓、高度、层数**来自真实数据；**普通建筑的立面是程序化生成的**（按建筑类型生成窗格、材质与夜间亮窗），不是逐栋实景建模。没有高度标签的楼按类型估算（住宅约 3.05 m/层、写字楼约 3.9 m/层）。
- 少数地标的细部尺寸是按参考照片推算的：文化中心屋面各处高度、红磡体育馆屋面高度（约 34 m）、四季酒店塔楼位置（OSM 只有基座轮廓）。
- 天星小轮航速取 4.3 m/s，尖沙咀—中环单程约 4.5 分钟，比真实的 8–9 分钟快；观光船“世星”未靠泊尖沙咀/湾仔，改为在中段环航；航标浮标位置为假定值。
- 昂船洲大桥只有桥面道路（抬高到约 53 m），未建桥塔与斜拉索。
- OSM 本身有缺口：没被测绘到的小型构筑物（凉亭、部分天桥等）不会出现。

## 目录

```
index.html, src/hud.css, src/hud.js        界面
src/main.js                               入口：渲染器、后处理、机位、拾取、着色器预编译、循环
src/core/env.js                           天空、光照、时刻预设（白天/黄昏/夜景）、共享 uniform
src/core/water.js                         维港水面（平面反射 + 涟漪）
src/core/terrain.js, trees.js             山体、海岸带、海堤、山坡树林
src/core/city.js                          通用楼群（程序化窗格/招牌/夜景亮窗）、道路、码头、行人天桥、航空障碍灯
src/core/mats.js, landmark-api.js        材质工具与地标模块接口
src/core/batch.js                         静态合批（降低 draw call）
src/core/show.js                          幻彩咏香江
src/landmarks/*.js                        地标模块（island-central / island-north / island-wheel / island-wanchai / kowloon-tst / kowloon-west）
src/boats/*.js                            天星小轮等船只与航线
tools/fetch-osm.mjs, fetch-terrain.mjs    下载原始数据（Overpass / 地形瓦片）
tools/fetch-footbridges.mjs               下载行人天桥
tools/landmarks.mjs, tools/rules/*.mjs    地标规则（哪些 OSM 建筑交给精细建模）
tools/process-osm.mjs                     生成 data/*.bin 与 city.json / landmarks.json
tools/cdp-shot.ps1                        单张实时截图（DevTools 协议）
tools/multishot.ps1 + views/*.json        批量机位实时截图；tools/sheet.py 拼成对比图
tools/build-dist.mjs                      打包单文件 dist
```

## 调试参数

`?hud=0` 隐藏界面 · `time=day|dusk|night` · `cam=tst|peak|central|aerial|west|ferry` · `cx,cy,cz,tx,ty,tz,fov` 自由机位 · `hide=buildings,terrain,roads,piers,coast,water,sky,avi,fb,trees` · `hideMod=<模块名>` / `hideLm=<key>` 隐藏指定模块或地标 · `show=1` 开灯光秀 · `pick=x,y` 模拟点击 · `flyto=<key>` 模拟“飞到这里” · `batch=0` 关闭合批 · `window.__diag()` 诊断信息（fps、draw call、着色器数、地标数、加载耗时等）。

## 性能说明

- 加载分三步：读取并解码数据（约 0.4 s）→ 构建场景（约 1 s）→ 异步预编译着色器并预热首帧（约 1–3 s），全程显示进度。
- 着色器程序数量直接决定首帧快慢：场景里共有约 120 个着色器程序，**所有数值参数都走 uniform**，程序只按开关组合区分；新增材质请遵守这一点，并且**不要开关灯光的 castShadow**（会让全部程序重编），需要“夜间无阴影”时把阴影相机移远即可（见 `syncRenderState`）。
- 水面反射在相机静止或远离水面时隔帧更新；半径小于 9 m 的细节网格不参与反射。
