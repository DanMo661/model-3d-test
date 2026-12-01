// 国际金融中心二期（Two IFC）：切角方形（八边形）平面、向上略收分，顶部为渐次升高的白色鳍片“冠”，夜间亮白蓝灯。
import { std } from '../../core/mats.js';
import { vec } from '../../core/landmark-api.js';
import { curtainTex, curtainMat, loft, capGeometry, mesh, mergeGeos, boxGeo, ringCenter, perimeter, beacon } from './util.js';

export function buildIFC2(ctx) {
  const [L] = ctx.find('ifc2'); if (!L) return 0;
  const g = new ctx.THREE.Group(); g.name = 'ifc2'; ctx.root.add(g);
  const ring = L.r[0]; const O = ringCenter(ring); const g0 = L.g;
  const H = 415.8, roofH = 385, topScale = 0.88;            // 屋面 385 m，冠部鳍片最高至 415.8 m
  const per = perimeter(ring);
  const tex = curtainTex({ w: per, h: H, ppm: 3, cell: [1.5, 4.6], glass: [128, 152, 178], glassVar: 14, frame: [236, 240, 244], frameW: 1.6, subGrid: [1, 2], subColor: [222, 228, 234], lit: 0.32, litWarm: 0.25, litRows: 0.22, seed: 21, glassRough: 0.1, glassMetal: 0.72, frameRough: 0.5, frameMetal: 0.08 });
  const mat = curtainMat(tex, { envMapIntensity: 1.3 });
  // 塔身：底部略外扩（基座），向上收分
  g.add(mesh(loft(ring, [{ y: g0 - 2, s: 1.04 }, { y: g0 + 30, s: 1.04 }, { y: g0 + 42, s: 1.0 }, { y: g0 + roofH, s: topScale }], { uScale: per, vScale: H, v0: g0 }), mat));
  const matRoof = std({ color: 0x8e949a, roughness: 0.8, metalness: 0.2 });
  g.add(mesh(capGeometry(ring, g0 + roofH, topScale, O), matRoof));
  // 屋顶设备
  const matEquip = std({ color: 0xc9ced3, roughness: 0.7, metalness: 0.2 });
  g.add(mesh(mergeGeos([boxGeo(O[0], g0 + roofH + 5, O[1], 26, 10, 20, 0.4), boxGeo(O[0] + 8, g0 + roofH + 3, O[1] - 6, 10, 6, 8, 0.4)]), matEquip));

  // 冠：把环按“短边分隔”归并为 8 个面，沿每面布置竖向白色鳍片，面中央最高
  const n = ring.length; const faces = []; let cur = null;
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n]; const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 3) { if (cur && cur.pts.length > 1) faces.push(cur); cur = null; continue; }
    if (!cur) cur = { pts: [a], len: 0 }; cur.pts.push(b); cur.len += len;
  }
  if (cur && cur.pts.length > 1) faces.push(cur);
  const matBlade = std({ color: 0xf0f4f8, roughness: 0.38, metalness: 0.3, emissive: 0xbfe0ff, emissiveIntensity: 2.0 });
  const blades = [];
  for (const f of faces) {
    const main = f.len > 24; const peak = main ? 13 : 30;              // 主面鳍片最高 13 m，切角面最高 30 m（至 415.8 m）
    // 面的首尾点（缩放到屋面）
    const p0 = f.pts[0], p1 = f.pts[f.pts.length - 1]; const fl = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    const count = Math.max(3, Math.round(fl * topScale / 2.6));
    for (let k = 0; k <= count; k++) {
      const t = k / count; const x = O[0] + (p0[0] + (p1[0] - p0[0]) * t - O[0]) * topScale, z = O[1] + (p0[1] + (p1[1] - p0[1]) * t - O[1]) * topScale;
      const h = 4 + (peak - 4) * Math.pow(1 - Math.pow(Math.abs(2 * t - 1), 1.8), 1.3);
      const rot = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
      // 鳍片：沿面方向宽 0.9 m，径向厚 1.6 m
      const out = [x - O[0], z - O[1]]; const ol = Math.hypot(out[0], out[1]) || 1;
      blades.push(boxGeo(x + out[0] / ol * 0.4, g0 + roofH - 2 + (h + 2) / 2, z + out[1] / ol * 0.4, 0.9, h + 2, 1.6, rot));
    }
  }
  g.add(mesh(mergeGeos(blades), matBlade));
  // 顶部障碍灯（各切角面冠顶）
  for (const f of faces) if (f.len <= 24) { const p0 = f.pts[0], p1 = f.pts[f.pts.length - 1]; const mx = O[0] + ((p0[0] + p1[0]) / 2 - O[0]) * topScale, mz = O[1] + ((p0[1] + p1[1]) / 2 - O[1]) * topScale; g.add(beacon(mx, g0 + roofH + 30.6, mz, 1.0)); }

  ctx.register({ key: 'ifc2', id: L.id, name: '国际金融中心二期', nameEn: 'Two International Finance Centre (Two IFC)', height: 415.8, year: '2003', levels: '90',
    desc: '香港岛最高的建筑，位于中环金融街8号国际金融中心，由西萨·佩里设计，2003 年落成。切角方形平面向上略收分，顶部以渐次升高的白色鳍片收束成冠；夜间冠部亮起白蓝灯光。',
    group: g, lines: [['设计师', 'Cesar Pelli（西萨·佩里）'], ['地址', '中环金融街 8 号'], ['备注', '香港岛最高建筑']], focus: vec(O[0], 220, O[1]) });
  return 1;
}
