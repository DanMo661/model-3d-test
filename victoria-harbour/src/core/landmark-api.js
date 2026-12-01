// 地标模块统一接口。每个 src/landmarks/<name>.js 导出 build(ctx)，用真实轮廓（data/landmarks.json）建模并挂到 ctx.root。
import * as THREE from 'three';
import { U } from './env.js';
import { toLonLat } from './geo.js';

export const ringArea = (r) => { let a = 0; for (let i = 0, n = r.length; i < n; i++) { const p = r[i], q = r[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
export const ringCentroid = (r) => { let x = 0, z = 0; for (const p of r) { x += p[0]; z += p[1]; } return [x / r.length, z / r.length]; };
export function ringBBox(r) { let minx = 1e9, minz = 1e9, maxx = -1e9, maxz = -1e9; for (const p of r) { minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); minz = Math.min(minz, p[1]); maxz = Math.max(maxz, p[1]); } return { minx, minz, maxx, maxz, w: maxx - minx, d: maxz - minz, cx: (minx + maxx) / 2, cz: (minz + maxz) / 2 }; }
export const vec = (x, y, z) => new THREE.Vector3(x, y, z);

export function makeCtx({ scene, data, heightAt, name = 'landmarks' }) {
  const root = new THREE.Group(); root.name = name; scene.add(root);
  const reg = []; const onUpdate = []; const animMod = new Set();   // animMod: 登记了逐帧更新的模块名
  const ctx = {
    THREE, root, U, data, heightAt, reg, onUpdate,
    // 标记自 from 起登记的对象为“有逐帧动画”（合批时跳过，避免破坏动画/灯光切换）
    markAnimated: (from = 0) => { for (let i = from; i < reg.length; i++) if (reg[i].pick) reg[i].pick.animated = true; },
    find: (key) => data.landmarks.filter((l) => l.key === key),
    byId: (id) => data.landmarks.find((l) => l.id === id),
    // 旋转角度：使建筑的“正面”朝向某罗盘方位（这里返回逆时针弧度，用于 Object3D.rotation.y）
    bearingOf: (from, to) => { const dx = to[0] - from[0], dz = to[1] - from[1]; return Math.atan2(dx, -dz); },
    register(entry) {
      // entry: { key, id?, name, nameEn, height?, year?, levels?, desc?, lines?: [[k,v]], group, focus?: Vector3 }
      const g = entry.group; const lines = [];
      if (entry.height) lines.push(['高度', entry.height + ' m']); if (entry.levels) lines.push(['层数', entry.levels]); if (entry.year) lines.push(['落成', entry.year]);
      for (const l of entry.lines || []) lines.push(l);
      const pick = { name: entry.name, nameEn: entry.nameEn || '', desc: entry.desc || '', lines, key: entry.key, id: entry.id, group: g, animated: !!ctx._anim };
      // 点击定位 / 飞行用的视点：从模型包围盒计算（比手工传 focus 可靠）
      g.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(g); const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
      pick.focus = c.clone(); pick.focus.y = Math.max(c.y, box.min.y + size.y * 0.45); pick.radius = Math.max(12, Math.max(size.x, size.y, size.z) * 0.5);
      if (entry.focus && Number.isFinite(entry.focus.x) && Number.isFinite(entry.focus.y) && Number.isFinite(entry.focus.z)) pick.focus.copy(entry.focus);   // 模块传入的 focus 含 NaN 时忽略
      g.userData.pick = pick; g.traverse((o) => { o.userData.pick = pick; });
      reg.push({ ...entry, pick, module: ctx._mod || '' }); return entry;
    },
    focusOf(ring, y) { const [cx, cz] = ringCentroid(ring); return new THREE.Vector3(cx, y, cz); },
  };
  return ctx;
}
export const ll = (x, z) => { const [lon, lat] = toLonLat(x, z); return [lat, lon]; };
