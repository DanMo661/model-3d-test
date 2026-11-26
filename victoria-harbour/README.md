# 香港 · 维多利亚港 3D 实景 (Victoria Harbour, Hong Kong)

依据 **OpenStreetMap 真实建筑轮廓 / 道路 / 海岸线** 与 **真实地形高程** 1:1 重建的维多利亚港两岸，可 3D 交互。three.js r170，界面全中文。

## 运行

```
cd victoria-harbour
npm start            # 零依赖静态服务器 → http://127.0.0.1:8125/
```
或直接双击打开 `dist/victoria-harbour.html`（单文件版：代码内联，数据以 gzip+base64 内嵌在同名 `victoria-harbour.data.js` 中，首次打开需 2–4 秒解码）。

## 操作

| 操作 | 说明 |
|---|---|
| 左键拖拽 / 滚轮 / 右键拖拽 | 旋转 / 缩放 / 平移 |
| 点击建筑 | 查看名称、高度、层数、落成年份与简介 |
| `1`–`5` | 机位：尖沙咀海滨 · 太平山顶 · 中环码头 · 维港上空 · 西九海滨 |
| `T` | 切换 白天 → 黄昏 → 夜景 |
| 幻彩咏香江 | 每晚 20:00 的灯光秀：楼顶探照灯光柱 + 玻璃幕墙彩色光波 |
| `F` | 自由飞行（WASD 移动、Shift 加速、Q/E 升降、Esc 退出） |

## 数据来源与真实性

- 建筑平面轮廓、层数/高度、道路、海岸线、码头、公园林地：**OpenStreetMap**（© OpenStreetMap contributors, ODbL），范围 22.268–22.358°N / 114.105–114.258°E，共 ~3.2 万栋建筑。
- 地形：Mapzen terrain tiles（含 SRTM），并在建筑覆盖处做了“去建筑”处理以得到真实地面。
- 地标（中银大厦、国际金融中心二期、环球贸易广场、中环广场、会展中心、钟楼、文化中心、太空馆、M+、香港故宫文化博物馆、红磡体育馆等 ~60 处）按参考照片精细建模，位置使用 OSM 真实轮廓，高度/层数/年份以真实资料为准。
- 无高度数据的普通建筑按类型给出保守估计值（住宅 3.05 m/层、写字楼 3.9 m/层）；OSM 未覆盖的小型构筑物不存在。

## 目录

```
index.html, src/hud.css, src/hud.js        界面
src/main.js                               入口：渲染器、后处理、机位、拾取、循环
src/core/env.js                           天空、光照、时刻预设（白天/黄昏/夜景）、共享 uniform
src/core/water.js                         维港水面（平面反射 + 涟漪）
src/core/terrain.js, trees.js             山体、海岸带、海堤、山坡树林
src/core/city.js                          通用楼群（程序化窗格/招牌/夜景亮窗）、道路、码头、行人天桥、航空障碍灯
src/core/mats.js, landmark-api.js        材质工具与地标模块接口
src/core/show.js                          幻彩咏香江
src/landmarks/*.js                        各地标模块
src/boats/*.js                           天星小轮、张保仔号等船只与航线
tools/fetch-osm.mjs, fetch-terrain.mjs    下载原始数据
tools/process-osm.mjs                     生成 data/*.bin 与 city.json / landmarks.json
tools/cdp-shot.ps1                        实时截图验收（DevTools 协议）
tools/build-dist.mjs                      打包 dist
```

## 调试参数

`?hud=0` 隐藏界面 · `time=day|dusk|night` · `cam=tst|peak|central|aerial|west` · `cx,cy,cz,tx,ty,tz,fov` 自由机位 · `hide=buildings,terrain,roads,piers,coast,water,sky,avi,fb,trees` · `hideLm=<key>` 隐藏指定地标 · `window.__diag()` 诊断信息。
