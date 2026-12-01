// 山坡树林：在 OSM 林地/公园格点上撒低多边形树（InstancedMesh，每实例颜色）。
import * as THREE from 'three';
import { hash32 } from './geo.js';

function treeGeometry() {
  const parts = [];
  const trunk = new THREE.CylinderGeometry(0.22, 0.4, 4.5, 5, 1); trunk.translate(0, 2.25, 0); parts.push(trunk);
  const c1 = new THREE.IcosahedronGeometry(3.4, 1); c1.scale(1.0, 0.85, 1.0); c1.translate(0, 6.2, 0); parts.push(c1);
  const c2 = new THREE.IcosahedronGeometry(2.4, 0); c2.scale(1, 0.9, 1); c2.translate(0.8, 8.6, 0.4); parts.push(c2);
  const c3 = new THREE.IcosahedronGeometry(2.2, 0); c3.translate(-1.0, 7.6, -0.8); parts.push(c3);
  // 合并（手工拼接 position/normal）
  let n = 0; for (const g of parts) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3); let o = 0;
  for (const g of parts) { const p = g.attributes.position.array, nn = g.attributes.normal.array; pos.set(p, o * 3); nrm.set(nn, o * 3); o += g.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  return g;
}

export function buildTrees(tm, h16, use) {
  // 候选区域：太平山北坡（对岸可见）、卢吉道周边、九龙山脊南坡
  const inZone = (x, z) => (Math.hypot(x + 1300, z - 1200) < 3300) || (z < -3700 && z > -6300 && x > -4800 && x < 5200) || (x < -1300 && x > -3300 && z > 200 && z < 1400);
  const pts = [];
  const step = 2; // 每 2 格（≈25 m）一个候选
  const PEAK_CAM = [-2084, 1350];   // 太平山顶机位（卢吉道观景平台及其向海视线）：附近 70 m 内不放树
  for (let r = 0; r < tm.ny; r += 1) for (let c = 0; c < tm.nx; c += 1) {
    const i = r * tm.nx + c; const code = use[i]; if (code !== 2 && !(code === 1 && hash32(i) < 0.3)) continue;
    const x = tm.x0 + c * tm.dx, z = tm.z0 + r * tm.dz; if (!inZone(x, z)) continue;
    const dL = Math.hypot(x - PEAK_CAM[0], z - PEAK_CAM[1]); const nearLookout = dL < 450;   // 卢吉道观景台周围的山坡：每格都考虑，其余每 2 格
    if (!nearLookout && (r % step || c % step)) continue;
    if (dL < 60) continue;
    const h = h16[i] * 0.1; if (h < 8) continue;
    const rnd = hash32(i * 3 + 7); if (rnd > (nearLookout ? 0.96 : 0.62)) continue;
    pts.push([x + (rnd - 0.5) * tm.dx * 1.6, h - 0.3, z + (hash32(i * 5 + 1) - 0.5) * tm.dz * 1.6, hash32(i * 11 + 3), hash32(i * 13 + 5)]);
  }
  const n = pts.length; if (!n) return null;
  const geo = treeGeometry();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, flatShading: true });
  const mesh = new THREE.InstancedMesh(geo, mat, n); mesh.frustumCulled = false; mesh.name = 'trees'; mesh.raycast = () => {};
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color();
  for (let k = 0; k < n; k++) { const [x, y, z, r1, r2] = pts[k]; const sc = 0.75 + r1 * 0.9; p.set(x, y, z); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r2 * 6.283); s.set(sc, sc * (0.9 + r2 * 0.4), sc); m.compose(p, q, s); mesh.setMatrixAt(k, m);
    col.setHSL(0.26 + r1 * 0.06, 0.42 + r2 * 0.2, 0.16 + r1 * 0.1); mesh.setColorAt(k, col); }
  mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
  return mesh;
}
