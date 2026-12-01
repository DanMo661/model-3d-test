// 静态合批：把地标/船只下“可烘顶点色的素色材质”网格，按（拾取条目 + 着色变体 + 粗糙度/金属度…）合并成一个 Mesh，降低 draw call。
//  - 合并后的 Mesh 挂在该拾取条目的 Group 下：随 Group 移动/显隐；userData.pick 不变，点击信息不受影响
//  - 跳过：InstancedMesh / SkinnedMesh / 多材质 / 透明材质 / 带贴图 / 禁用了拾取的网格 / 自身或祖先带 userData.dynamic 的对象 /
//          相对其所属 Group 在检测窗口内发生位移的“动态”对象
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bakeInfo, bakeMaterial } from './mats.js';

const RAY = THREE.Mesh.prototype.raycast;
const isDrawable = (o) => o.isMesh || o.isInstancedMesh || o.isPoints || o.isLine;
const same = (a, b) => { for (let i = 0; i < 16; i++) if (Math.abs(a[i] - b[i]) > 2e-3) return false; return true; };
const groupOf = (root, o) => (o.userData.pick && o.userData.pick.group) || root;

// 记录每个网格“相对其所属 Group”的矩阵（稍后用 markDynamic 检测哪些对象在动）
export function snapshotRel(root, out = new Map()) {
  root.updateMatrixWorld(true); const inv = new THREE.Matrix4(), rel = new THREE.Matrix4();
  root.traverse((o) => { if (!isDrawable(o)) return; inv.copy(groupOf(root, o).matrixWorld).invert(); rel.multiplyMatrices(inv, o.matrixWorld); out.set(o, Array.from(rel.elements)); });
  return out;
}
export function markDynamic(snap, root) {
  root.updateMatrixWorld(true); let n = 0; const inv = new THREE.Matrix4(), rel = new THREE.Matrix4();
  for (const [o, s] of snap) { if (!o.parent) continue; inv.copy(groupOf(root, o).matrixWorld).invert(); rel.multiplyMatrices(inv, o.matrixWorld); if (!same(rel.elements, s)) { o.userData.dynamic = true; n++; } }
  return n;
}

function prep(geo, color, emis, inten) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
  g.morphAttributes = {};
  const n = g.attributes.position.count;
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  const c = new Float32Array(n * 3), e = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = color.r; c[i * 3 + 1] = color.g; c[i * 3 + 2] = color.b; e[i * 3] = emis.r * inten; e[i * 3 + 1] = emis.g * inten; e[i * 3 + 2] = emis.b * inten; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aEmis', new THREE.BufferAttribute(e, 3));
  return g;
}

export function batchStatic(root) {
  root.updateMatrixWorld(true);
  const isDyn = (o) => { for (let p = o; p && p !== root; p = p.parent) if (p.userData?.dynamic) return true; return false; };
  const groups = new Map(); let meshCount = 0;
  root.traverse((o) => {
    if (o === root || !o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material)) return;
    if (o.raycast !== RAY || o.userData?.noBatch || isDyn(o) || !o.visible) return;
    if (o.userData.pick && o.userData.pick.animated) return;   // 所属模块有逐帧动画：保守起见不合并
    const m = o.material; const nk = bakeInfo(m); if (nk === null) return;
    if (!o.geometry?.attributes?.position || (o.geometry.morphAttributes && Object.keys(o.geometry.morphAttributes).length)) return;
    meshCount++;
    const q = (v) => Math.round(v * 50) / 50;
    const key = (o.userData.pick ? o.userData.pick.key + '|' + (o.userData.pick.name || '') : '') + '#' + nk + '#' + m.customProgramCacheKey() + '#' + q(m.roughness) + '|' + q(m.metalness) + '|' + m.side + '|' + q(m.envMapIntensity) + '|' + (m.flatShading ? 1 : 0) + '#' + (o.castShadow ? 1 : 0) + (o.receiveShadow ? 1 : 0);
    let g = groups.get(key); if (!g) { g = { proto: m, nk, items: [], pick: o.userData.pick, cast: o.castShadow, recv: o.receiveShadow }; groups.set(key, g); }
    g.items.push(o);
  });
  let merged = 0, before = 0, after = 0;
  const holder = new THREE.Group(); holder.name = 'batchHolder'; root.add(holder);
  for (const g of groups.values()) {
    if (g.items.length < 2) { after += g.items.length; continue; }
    const parent = (g.pick && g.pick.group && g.pick.group.parent) ? g.pick.group : holder;
    const geos = [];
    const [es, eis] = g.nk.split('|'); const emis = g.nk === 'plain' ? BLACK : parseColor(es), inten = parseFloat(eis);
    const inv = new THREE.Matrix4().copy(parent.matrixWorld).invert();
    for (const it of g.items) { it.updateMatrixWorld(true); const gg = prep(it.geometry, it.material.color, emis, inten); gg.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, it.matrixWorld)); geos.push(gg); }
    let mg = null; try { mg = mergeGeometries(geos, false); } catch { mg = null; }
    if (!mg) { after += g.items.length; continue; }
    const mat = bakeMaterial(g.nk, g.proto); const mesh = new THREE.Mesh(mg, mat); mesh.castShadow = g.cast; mesh.receiveShadow = g.recv; mesh.userData.pick = g.pick; mesh.userData.batched = g.items.length; mesh.name = 'batch';
    // 原网格不从场景树移除（模块代码可能按 children 下标引用它们），只是放到没有任何相机使用的第 2 层：不再产生绘制，也不参与拾取
    for (const it of g.items) { before++; it.layers.set(2); }
    parent.add(mesh); merged++; after++;
  }
  return { meshCount, merged, before, after };
}
const BLACK = new THREE.Color(0x000000);
// nk 字符串里的颜色：纯数字串按十六进制整数解析，其余按 CSS 颜色字符串
export const parseColor = (s) => new THREE.Color(/^\d+$/.test(String(s)) ? Number(s) : s);
