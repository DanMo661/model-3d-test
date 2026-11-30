# 模型 3D 测试

三个 three.js 交互式 3D 场景 demo，**全部由 GLM-5.4 生成**：程序化纹理、零外部素材、本地直开。

## GLM-5.4 生成标签

![](https://img.shields.io/badge/%E7%94%9F%E6%88%90%E5%B7%A5%E5%85%B7-GLM--5.4-blue) ![](https://img.shields.io/badge/AI--Generated-GLM--5.4-8A2BE2) ![](https://img.shields.io/badge/three.js-r170-E6526F)

> 本仓库所有场景代码与美术均由智谱 GLM-5.4 模型 AI 生成，人类仅提出需求与验收。

## 目录

| 目录 | 场景 | 说明 |
|---|---|---|
| hoshino-mart-3d/ | ほしのマート · 雨夜便利店 | 日式便利店街角 1:1 还原：物理光照、湿地反射、GPU 雨丝与涟漪、泛光后期 |
| pelican-saturn-bus/ | 鹈鹕巴士 · 星环线 | 鹈鹕开公交车行驶在土星 A 环最外沿，真实比例缩放，基勒环缝透空 |
| victoria-harbour/ | 香港 · 维多利亚港 3D 实景 | OSM 真实建筑轮廓/道路/海岸线 + 真实地形 1:1 重建，界面全中文（OSM 原始数据不入库，见其 README） |

## 运行

`node_modules/data/ref` 不入库；两个可玩场景的 `dist/` 单文件版**随仓库提交**（它就是双击入口），改完源码 `npm run build` 后记得一起提交。

- **双击玩**：打开本仓库根的 `index.html` 导航页，或直接双击各项目的单文件构建版
  - `hoshino-mart-3d/dist/hoshino-mart.html`（约 850KB，全内联，file:// 直开）
  - `pelican-saturn-bus/dist/pelican-saturn-bus.html`（约 615KB，同上）
- **开发模式**：源码 `index.html` 用的是 ES Module + importmap，`file://` 协议下会被浏览器 CORS 拦截（表现就是加载页无限转圈），必须起本地服务：`npm install && npm start`（node server.mjs）
- **重新构建单文件**：`npm run build`（esbuild 全内联，产物写进 dist/）
- **victoria-harbour**：模块化工程，需 `npm install && node server.mjs` 后访问本地服务（OSM 数据不入库，见其 README）

## Tags

`threejs` `webgl` `glm-5.4` `ai-generated` `3d` `interactive`
