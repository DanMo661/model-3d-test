// 中环/金钟地标模块共用工具：放样几何、幕墙贴图、夜间亮窗材质、桁架等。
import * as THREE from 'three';
import { U } from '../../core/mats.js';

// 确定性伪随机（LCG），保证每次刷新生成的贴图一致
export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

const _c = new THREE.Color();
export const rgb = (hex) => { _c.set(hex); return [Math.round(_c.r * 255), Math.round(_c.g * 255), Math.round(_c.b * 255)]; };
export const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

/** 让 MeshStandardMaterial 的 emissiveMap 只在夜间生效（乘以全局 uNight）。k 为夜间整体强度。 */
export function nightMapMat(m, k = 1.0) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uNight = U.uNight; s.uniforms.uNK = { value: k };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight; uniform float uNK;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= uNight * uNK;');
  };
  m.customProgramCacheKey = () => 'nightmap';   // 强度 k 走 uniform，所有材质共用一份着色器程序
  return m;
}

/**
 * 幕墙贴图。o: { w, h(米), ppm(px/米), cell:[dx,dy](米), glass:[r,g,b], glassVar, frame, frameW(px),
 *   spandrel:{f, color}, lit(0..1), litWarm(0..1), seed, repeat:[ru,rv](平铺时每米重复度对应), majorX, rows:[{y0,y1,color}], cols:[{x,w,color}], top, topColor }
 * 返回 { map, emap, w, h, ppm }
 */
export function curtainTex(o) {
  const ppm = o.ppm ?? 4, w = Math.max(8, Math.round(o.w * ppm)), h = Math.max(8, Math.round(o.h * ppm));
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  const e = document.createElement('canvas'); e.width = w; e.height = h; const xe = e.getContext('2d');
  const mc = document.createElement('canvas'); mc.width = w; mc.height = h; const xm = mc.getContext('2d');   // 金属度/粗糙度图：G=粗糙度 B=金属度
  const R = rng(o.seed ?? 7);
  const frame = o.frame ?? [232, 236, 240], fw = o.frameW ?? 1.5;
  const [dx, dy] = o.cell ?? [1.5, 3.9];
  const glass = o.glass ?? [140, 165, 190], gv = o.glassVar ?? 18;
  const lit = o.lit ?? 0, litWarm = o.litWarm ?? 0.5, litK = o.litK ?? 1;
  const sp = o.spandrel;
  const mrFrame = `rgb(0,${Math.round((o.frameRough ?? 0.55) * 255)},${Math.round((o.frameMetal ?? 0.1) * 255)})`;
  const mrGlass = `rgb(0,${Math.round((o.glassRough ?? 0.12) * 255)},${Math.round((o.glassMetal ?? 0.78) * 255)})`;
  x.fillStyle = css(frame); x.fillRect(0, 0, w, h); xm.fillStyle = mrFrame; xm.fillRect(0, 0, w, h);
  xe.fillStyle = '#000'; xe.fillRect(0, 0, w, h);
  const ny = Math.ceil(o.h / dy), nx = Math.ceil(o.w / dx);
  for (let j = 0; j < ny; j++) {
    const yTop = o.h - j * dy, yBot = yTop - dy;           // 楼层 j 的顶/底（米，自下而上）
    const cy0 = h - yTop * ppm, cy1 = h - yBot * ppm;      // 像素行
    const winH = (sp ? (1 - sp.f) : 1) * dy * ppm - fw, winW = dx * ppm - fw, spH = sp ? sp.f * dy * ppm : 0;
    const rowLit = lit > 0 && o.litRows && R() < o.litRows ? 0.3 + 0.4 * R() : 0;
    for (let i = 0; i < nx; i++) {
      const px = i * dx * ppm + fw / 2, py = cy0 + fw / 2, mx = px / ppm;   // mx：列中心（米）。注意不要用 xm，它与上面的金属度画布上下文重名
      let g = [glass[0], glass[1], glass[2]]; const v = (R() - 0.5) * 2 * gv; g = [g[0] + v, g[1] + v, g[2] + v];
      let ov = null;
      for (const r of o.rows || []) if (yBot >= r.y0 - 1e-6 && yTop <= r.y1 + 1e-6) ov = r.color;
      for (const cc of o.cols || []) if (mx >= cc.x && mx < cc.x + cc.w) ov = cc.color;
      if (ov) g = ov;
      if (o.top != null && yBot >= o.top - 1e-6) g = o.topColor ?? frame;
      x.fillStyle = css(g); x.fillRect(px, py, winW, winH); xm.fillStyle = mrGlass; xm.fillRect(px, py, winW, winH);
      if (sp) { x.fillStyle = css(sp.color ?? frame); x.fillRect(px, py + winH, winW, spH); xm.fillStyle = mrFrame; xm.fillRect(px, py + winH, winW, spH); }
      if (o.majorX && i % o.majorX === 0) { x.fillStyle = css(frame); x.fillRect(px - fw / 2 - 1, cy0, fw + 2, cy1 - cy0); xm.fillStyle = mrFrame; xm.fillRect(px - fw / 2 - 1, cy0, fw + 2, cy1 - cy0); }
      if (lit > 0) {
        const r1 = R(); let on = r1 < lit ? (0.55 + 0.45 * R()) : 0;
        if (rowLit) on = Math.max(on, rowLit);
        if (on > 0) {
          const warm = R() < litWarm; const col = warm ? [255, 214, 150] : [214, 232, 255]; const b = on * litK;
          xe.fillStyle = css([col[0] * b, col[1] * b, col[2] * b]); xe.fillRect(px, py, winW, winH * 0.85);
        }
      }
    }
  }
  if (o.top != null) { x.fillStyle = css(o.topColor ?? frame); x.fillRect(0, 0, w, Math.round((o.h - o.top) * ppm)); xe.fillStyle = '#000'; xe.fillRect(0, 0, w, Math.round((o.h - o.top) * ppm)); xm.fillStyle = mrFrame; xm.fillRect(0, 0, w, Math.round((o.h - o.top) * ppm)); }
  // 窗格内细分格线（如基座的深色格窗）
  if (o.subGrid) { x.fillStyle = css(o.subColor ?? frame, 0.55); const [sx, sy] = o.subGrid; for (let i = 1; i < sx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nx; k++) { const px = k * dx * ppm + (i * (dx * ppm) / sx); const cy0 = h - (o.h - j * dy) * ppm; x.fillRect(px, cy0 + 1, 1, dy * ppm - 2); } for (let j = 1; j < sy; j++) for (let k = 0; k < ny; k++) for (let i = 0; i < nx; i++) { const py = h - (o.h - k * dy) * ppm + (j * (dy * ppm) / sy); x.fillRect(i * dx * ppm + 1, py, dx * ppm - 2, 1); } }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const mr = new THREE.CanvasTexture(mc); mr.anisotropy = 4;
  const emap = lit > 0 ? new THREE.CanvasTexture(e) : null; if (emap) { emap.colorSpace = THREE.SRGBColorSpace; emap.anisotropy = 4; }
  for (const t of [map, emap, mr]) { if (!t) continue; t.wrapS = t.wrapT = o.tile ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.needsUpdate = true; }
  return { map, emap, mr, w, h, ppm, tile: !!o.tile };
}

/** 幕墙材质（贴图 + 金属度/粗糙度图 + 夜间亮窗图）。tile: true 时 UV 以米为单位（repeat = 1/贴图米数） */
export function curtainMat(tex, o = {}) {
  const m = new THREE.MeshStandardMaterial({
    map: tex.map, metalnessMap: tex.mr || null, roughnessMap: tex.mr || null, metalness: tex.mr ? (o.metalness ?? 1.0) : (o.metalness ?? 0.6), roughness: tex.mr ? (o.roughness ?? 1.0) : (o.roughness ?? 0.22),
    emissiveMap: tex.emap || null, emissive: tex.emap ? 0xffffff : 0x000000, emissiveIntensity: 1,
    color: o.tint ?? 0xffffff, envMapIntensity: o.envMapIntensity ?? 1.25, side: o.side ?? THREE.FrontSide,
  });
  if (tex.tile) { const r = o.tileM ?? [tex.w / tex.ppm, tex.h / tex.ppm]; for (const t of [tex.map, tex.emap, tex.mr]) if (t) t.repeat.set(1 / r[0], 1 / r[1]); }
  if (tex.emap) nightMapMat(m, o.litK ?? 1.0);
  return m;
}

// ---------------------------------------------------------------- 几何
/**
 * 放样：ring = [[x,z],...]，levels = [{ y, s, cx?, cz?, off? }]（s 为相对 ring 中心的缩放；off = 每顶点 [dx,dz] 偏移数组，用于立面缺口）。
 * 侧面法线逐面朝外；UV: u = 沿周长累计长度（米），v = 高度（米）——配 tile 贴图时 repeat 取 1/贴图米数。
 */
export function loft(ring, levels, o = {}) {
  const n = ring.length; let cx = 0, cz = 0; for (const p of ring) { cx += p[0]; cz += p[1]; } cx /= n; cz /= n;
  if (o.center) { cx = o.center[0]; cz = o.center[1]; }
  const uSc = o.uScale ?? 1, vSc = o.vScale ?? 1, v0 = o.v0 ?? 0;   // UV：(周长米)/uScale，(y − v0)/vScale；默认均为米
  const pos = [], nrm = [], uv = [], idx = [];
  const per = [0]; for (let i = 1; i <= n; i++) { const a = ring[i - 1], b = ring[i % n]; per.push(per[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const P = (i, L) => { const of = L.off ? L.off[i] : [0, 0]; return [cx + (ring[i][0] - cx) * (L.s ?? 1) + of[0], L.y, cz + (ring[i][1] - cz) * (L.s ?? 1) + of[1]]; };   // off：逐顶点偏移（用于立面缺口）
  for (let k = 0; k + 1 < levels.length; k++) {
    const A = levels[k], B = levels[k + 1];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const a0 = P(i, A), a1 = P(j, A), b0 = P(i, B), b1 = P(j, B);
      const ex = a1[0] - a0[0], ez = a1[1] - a0[1]; let nx = -ez, nz = ex; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
      const mx = (a0[0] + a1[0]) / 2 - cx, mz = (a0[1] + a1[1]) / 2 - cz; const flip = (nx * mx + nz * mz < 0); if (flip) { nx = -nx; nz = -nz; }
      // 从外看逆时针：BL, BR, TR, TL。法线 = 行走方向 × up 在右侧 ⇒ 观察者(在外)看到 a 在左、b 在右；翻转后相反
      const BL = flip ? a1 : a0, BR = flip ? a0 : a1, TR = flip ? b0 : b1, TL = flip ? b1 : b0;
      const uL = flip ? per[i + 1] : per[i], uR = flip ? per[i] : per[i + 1];
      const base = pos.length / 3;
      pos.push(BL[0], BL[1], BL[2], BR[0], BR[1], BR[2], TR[0], TR[1], TR[2], TL[0], TL[1], TL[2]);
      for (let q = 0; q < 4; q++) nrm.push(nx, 0, nz);
      uv.push(uL / uSc, (A.y - v0) / vSc, uR / uSc, (A.y - v0) / vSc, uR / uSc, (B.y - v0) / vSc, uL / uSc, (B.y - v0) / vSc);
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
/** 顶盖（水平多边形）。scale 相对 center；down=true 时法线朝下（用作架空层底板） */
export function capGeometry(ring, y, scale = 1, center = null, down = false) {
  let cx = 0, cz = 0; for (const p of ring) { cx += p[0]; cz += p[1]; } cx /= ring.length; cz /= ring.length; if (center) { cx = center[0]; cz = center[1]; }
  let pts = ring.map(([x, z]) => new THREE.Vector2(cx + (x - cx) * scale, cz + (z - cz) * scale));
  if (THREE.ShapeUtils.isClockWise(pts)) pts = pts.reverse();
  const tris = THREE.ShapeUtils.triangulateShape(pts, []);
  const pos = [], uv = [], idx = [];
  for (const p of pts) { pos.push(p.x, y, p.y); uv.push(p.x / 8, p.y / 8); }
  for (const t of tris) idx.push(t[0], t[2], t[1]);   // xy 逆时针 → xz 平面朝上需翻转
  if (down) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals(); return g;
}
/** 竖直面任意多边形：pts = [[x,y,z],...]，按“从外看逆时针”给出；法线由首边方向 × 上 得出。UV: u = 沿首边米/uScale，v = (y − v0)/vScale */
export function polyFace(pts, uvS = null) {
  const p0 = pts[0], p1 = pts[1];
  const hx = p1[0] - p0[0], hz = p1[2] - p0[2]; const hl = Math.hypot(hx, hz) || 1; const ux = hx / hl, uz = hz / hl;
  let nx = -hz, nz = hx; const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
  const uSc = uvS?.uScale ?? 1, vSc = uvS?.vScale ?? 1, v0 = uvS?.v0 ?? 0;
  const pos = [], nrm = [], uv = [], idx = [];
  pts.forEach((p) => { pos.push(p[0], p[1], p[2]); nrm.push(nx, 0, nz); const rx = p[0] - p0[0], rz = p[2] - p0[2]; uv.push((rx * ux + rz * uz) / uSc, (p[1] - v0) / vSc); });
  for (let i = 1; i + 1 < pts.length; i++) idx.push(0, i, i + 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
/** 竖直四边形：a,b = [x,z]，inside 为建筑内部参考点；自动保证法线朝外且贴图不镜像 */
export function faceQuad(a, b, inside, y0, y1, uvS = null) {
  const [pa, pb] = outwardPair(a, b, inside);
  return polyFace([[pa[0], y0, pa[1]], [pb[0], y0, pb[1]], [pb[0], y1, pb[1]], [pa[0], y1, pa[1]]], uvS);
}
/** 竖直多边形（可含斜边）：poly = [[x,z,y],...] 沿面依次给出；inside 内部参考点 */
export function facePoly(poly, inside, uvS = null) {
  const a = [poly[0][0], poly[0][1]], b = [poly[1][0], poly[1][1]]; const [pa] = outwardPair(a, b, inside);
  const same = pa[0] === a[0] && pa[1] === a[1]; const list = same ? poly : poly.slice().reverse();
  return polyFace(list.map((p) => [p[0], p[2], p[1]]), uvS);
}
function outwardPair(a, b, inside) {
  const nx = -(b[1] - a[1]), nz = (b[0] - a[0]); const mx = (a[0] + b[0]) / 2 - inside[0], mz = (a[1] + b[1]) / 2 - inside[1];
  return (nx * mx + nz * mz < 0) ? [b, a] : [a, b];
}
/** 面朝外法线（水平，单位向量） */
export function faceNormal(a, b, inside) { const [p, q] = outwardPair(a, b, inside); const nx = -(q[1] - p[1]), nz = (q[0] - p[0]); const l = Math.hypot(nx, nz) || 1; return [nx / l, nz / l]; }
/** 立面桁架杆：从 (p0,y0) 到 (p1,y1)，沿外法线外凸 d；w 为面内宽度，h 为厚度 */
export function facadeBeam(p0, y0, p1, y1, inside, w, h, mat, d = 0.5) {
  const [nx, nz] = faceNormal(p0, p1, inside);
  return makeBeam(new THREE.Vector3(p0[0] + nx * d, y0, p0[1] + nz * d), new THREE.Vector3(p1[0] + nx * d, y1, p1[1] + nz * d), w, h, mat, [nx, 0, nz]);
}
/** 杆件：a→b，截面 w×h；normal 给出 h 的朝向（局部 z） */
export function makeBeam(a, b, w, h, mat, normal = null) {
  if (normal && !normal.isVector3) normal = new THREE.Vector3(normal[0], normal[1], normal[2]);
  const len = a.distanceTo(b); const m = new THREE.Mesh(new THREE.BoxGeometry(w, len, h), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  const dir = b.clone().sub(a).normalize(); const yAxis = dir; const zAxis = normal ? normal.clone() : (Math.abs(dir.y) > 0.99 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize());
  if (normal) zAxis.sub(yAxis.clone().multiplyScalar(zAxis.dot(yAxis))).normalize();
  const xAxis = new THREE.Vector3().crossVectors(yAxis, zAxis).normalize(); zAxis.crossVectors(xAxis, yAxis).normalize();
  m.setRotationFromMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis));
  m.castShadow = true; m.receiveShadow = true; return m;
}
/** X 形斜撑：面两端 p0,p1 在 [ya0,ya1] / [yb0,yb1] 高度区间之间交叉 */
export function xbrace(p0, ya0, ya1, p1, yb0, yb1, inside, w, h, mat, d = 0.5) {
  const g = new THREE.Group();
  g.add(facadeBeam(p0, ya0, p1, yb1, inside, w, h, mat, d), facadeBeam(p0, ya1, p1, yb0, inside, w, h, mat, d));
  return g;
}
/** 三角面（任意三点），法线自动朝远离 inside 的一侧 */
export function tri(p, q, r, inside, uScale = 4, vScale = 4) {
  const a = new THREE.Vector3(...p), b = new THREE.Vector3(...q), c = new THREE.Vector3(...r);
  const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
  const mid = a.clone().add(b).add(c).multiplyScalar(1 / 3); const ins = new THREE.Vector3(inside[0], inside[1] ?? mid.y, inside[2]);
  const pts = n.dot(mid.clone().sub(ins)) > 0 ? [a, b, c] : [a, c, b];
  const g = new THREE.BufferGeometry(); const pos = [], uv = [];
  pts.forEach((v) => { pos.push(v.x, v.y, v.z); uv.push((v.x - a.x + v.z - a.z) / uScale, (v.y - a.y) / vScale); });
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals(); return g;
}
/** 平面多边形板（屋顶/斜面），顶点顺序自动调整为法线远离 inside（[x,y,z]） */
export function slabPoly(pts3, inside, uScale = 4, vScale = 4) {
  const vs = pts3.map((p) => new THREE.Vector3(...p));
  const n = new THREE.Vector3(); for (let i = 0; i < vs.length; i++) { const a = vs[i], b = vs[(i + 1) % vs.length]; n.x += (a.y - b.y) * (a.z + b.z); n.y += (a.z - b.z) * (a.x + b.x); n.z += (a.x - b.x) * (a.y + b.y); }
  const mid = vs.reduce((s, v) => s.add(v), new THREE.Vector3()).multiplyScalar(1 / vs.length);
  const ref = new THREE.Vector3(inside[0], inside[1], inside[2]);
  const list = n.dot(mid.clone().sub(ref)) > 0 ? vs : vs.slice().reverse();
  const pos = [], uv = []; const o = list[0];
  for (const v of list) { pos.push(v.x, v.y, v.z); uv.push((v.x - o.x) / uScale, (v.z - o.z) / vScale); }
  const idx = []; for (let i = 1; i + 1 < list.length; i++) idx.push(0, i, i + 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export function mesh(geo, mat, o = {}) { const m = new THREE.Mesh(geo, mat); m.castShadow = o.shadow !== false; m.receiveShadow = o.receive !== false; return m; }
/** 合并几何（统一 position/normal/uv），减少 draw call */
export function mergeGeos(geos) {
  const list = geos.filter((g) => g && g.attributes.position && g.attributes.position.count > 0);
  if (!list.length) return null;
  if (list.length === 1) return list[0];
  const n = list.reduce((s, g) => s + (g.index ? g.index.count : g.attributes.position.count), 0);
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
  for (const g of list) {
    const cnt = g.index ? g.index.count : g.attributes.position.count; const P = g.attributes.position, N = g.attributes.normal, Uv = g.attributes.uv;
    if (!N) g.computeVertexNormals();
    for (let i = 0; i < cnt; i++) { const k = g.index ? g.index.getX(i) : i; pos[o * 3] = P.getX(k); pos[o * 3 + 1] = P.getY(k); pos[o * 3 + 2] = P.getZ(k); nrm[o * 3] = N.getX(k); nrm[o * 3 + 1] = N.getY(k); nrm[o * 3 + 2] = N.getZ(k); if (Uv) { uv[o * 2] = Uv.getX(k); uv[o * 2 + 1] = Uv.getY(k); } o++; }
  }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return out;
}
export function mergeMesh(geos, mat, o = {}) { const g = mergeGeos(geos); return g ? mesh(g, mat, o) : null; }
export function box(cx, cy, cz, sx, sy, sz, mat, rotY = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat); m.position.set(cx, cy, cz); m.rotation.y = rotY; m.castShadow = true; m.receiveShadow = true; return m; }
/** box 几何（便于合并）：中心 (cx,cy,cz)，尺寸，绕 y 旋转 */
export function boxGeo(cx, cy, cz, sx, sy, sz, rotY = 0) { const g = new THREE.BoxGeometry(sx, sy, sz); if (rotY) g.rotateY(rotY); g.translate(cx, cy, cz); return g; }
export function cylinder(x, z, y0, y1, r0, r1, mat, segs = 8) { const h = y1 - y0; const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, segs), mat); m.position.set(x, y0 + h / 2, z); m.castShadow = true; return m; }
export function cylGeo(x, z, y0, y1, r0, r1, segs = 8) { const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, segs); g.translate(x, (y0 + y1) / 2, z); return g; }
/** 障碍灯（红色小球，常亮） */
export function beacon(x, y, z, r = 0.9, color = 0xff2a1a) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.5) })); m.position.set(x, y, z); m.userData.lamp = true; return m;
}
/** 环工具 */
export function perimeter(ring) { let s = 0; for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; s += Math.hypot(b[0] - a[0], b[1] - a[1]); } return s; }
export function ringCenter(ring) { let x = 0, z = 0; for (const p of ring) { x += p[0]; z += p[1]; } return [x / ring.length, z / ring.length]; }
export function bbox(ring) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const p of ring) { a = Math.min(a, p[0]); c = Math.max(c, p[0]); b = Math.min(b, p[1]); d = Math.max(d, p[1]); } return { x0: a, z0: b, x1: c, z1: d, w: c - a, d: d - b, cx: (a + c) / 2, cz: (b + d) / 2 }; }
/** 真实轮廓简化：合并过近点并移除近似共线点 */
export function simplifyRing(ring, tol = 0.6) {
  const out = []; for (const p of ring) { const l = out[out.length - 1]; if (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) > tol) out.push([p[0], p[1]]); }
  if (out.length > 2 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) <= tol) out.pop();
  const res = []; const n = out.length;
  for (let i = 0; i < n; i++) { const a = out[(i - 1 + n) % n], b = out[i], c = out[(i + 1) % n]; const cr = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])); const l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (cr / (l || 1) > tol * 0.5) res.push(b); }
  return res.length >= 3 ? res : out;
}
/** 最小外接矩形（按环的边方向尝试），返回 { x, z, w, d, rot }（rot 为绕 y 旋转角，使局部 x 沿长边） */
export function minRect(ring) {
  let best = null;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 3) continue;
    const th = Math.atan2(b[1] - a[1], b[0] - a[0]); const c = Math.cos(-th), s = Math.sin(-th);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const p of ring) { const x = p[0] * c - p[1] * s, z = p[0] * s + p[1] * c; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const area = (x1 - x0) * (z1 - z0); if (!best || area < best.area) best = { area, th, w: x1 - x0, d: z1 - z0, lx: (x0 + x1) / 2, lz: (z0 + z1) / 2 };
  }
  const c = Math.cos(best.th), s = Math.sin(best.th); best.x = best.lx * c - best.lz * s; best.z = best.lx * s + best.lz * c; return best;
}
