// 尖沙咀海滨长廊 / 星光大道：沿海岸线的木/石铺步道、向海一侧的白色护栏、暖色路灯、长椅与棕榈树（实例化）。
import * as THREE from 'three';
import { Parts, Geo, lit, texMat, canvasOf, toTex, strut, V, rng, mat4, instanced, cylinder } from './lib.js';
import { std } from '../../core/mats.js';

// 海岸线点列（场景坐标，米）：天星码头 → 文化中心 → 太空馆 → K11 MUSEA
export const COAST = [[533, -393], [551, -387], [568, -328], [686, -332], [723, -345], [831, -352], [906, -359], [914, -369], [966, -419], [1104, -364]];

function densify(pts, step) {
  const out = [];
  for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const n = Math.max(1, Math.ceil(l / step)); for (let k = 0; k < n; k++) { const t = k / n; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, i + t]); } }
  const last = pts[pts.length - 1]; out.push([last[0], last[1], pts.length - 1]); return out;
}
// 每点的左法线（海一侧）：在原始折线顶点处用相邻两段的平均方向
function normals(d, pts) {
  return d.map(([x, z, s]) => { const i = Math.min(pts.length - 2, Math.floor(s)); const a = pts[i], b = pts[i + 1]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const t = (k) => { const p = pts[Math.max(0, Math.min(pts.length - 1, k))], q = pts[Math.max(0, Math.min(pts.length - 1, k + 1))]; const ll = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / ll, (q[1] - p[1]) / ll]; };
    let tx, tz; if (Math.abs(s - i) < 1e-6 && i > 0) { const t0 = t(i - 1), t1 = t(i); tx = t0[0] + t1[0]; tz = t0[1] + t1[1]; } else { tx = (b[0] - a[0]) / l; tz = (b[1] - a[1]) / l; }
    const nl = Math.hypot(tx, tz) || 1; return [-tz / nl, tx / nl]; });
}
const at = (p, n, d, y) => [p[0] + n[0] * d, y, p[1] + n[1] * d];

export function buildPromenade(ctx) {
  const g = 4; const P = new Parts(); const rnd = rng(2024);
  const d = densify(COAST, 2.5); const N = normals(d, COAST);
  // 材料
  const paveTex = toTex(canvasOf(256, 256, (x) => { x.fillStyle = '#cfc8ba'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 256; i += 64) { x.fillStyle = 'rgba(70,60,50,0.3)'; x.fillRect(i, 0, 2, 256); x.fillRect(0, i, 256, 2); } for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(${150 + Math.random() * 80},${140 + Math.random() * 70},${125 + Math.random() * 60},0.2)`; x.fillRect(Math.random() * 256, Math.random() * 256, 5, 3); } })); paveTex.repeat.set(1, 1);
  const paveM = texMat(paveTex, { roughness: 0.9, flood: 0xffd9a8, floodI: 0.22 });
  const deckSideM = lit(0x8d8a82, { roughness: 0.95 });
  const pileM = lit(0x4a3c2e, { roughness: 0.95 });
  const whiteM = lit(0xf2f1ec, { roughness: 0.5, flood: 0xffe6c4, floodI: 0.35, side: THREE.DoubleSide });
  const poleM = lit(0x3a3a3a, { roughness: 0.5, metalness: 0.5 });
  const lampM = std({ color: 0xfff1d6, roughness: 0.4, emissive: 0xffc880, emissiveIntensity: 2.6 });
  const woodM = lit(0x8a6a48, { roughness: 0.8 });
  const trunkM = lit(0x8f8a7c, { roughness: 0.95 });
  const leafM = lit(0x3f6b2e, { roughness: 0.9, side: THREE.DoubleSide });
  const gPave = P.g(paveM), gSide = P.g(deckSideM);
  // 步道铺装（陆侧 14 m）与向海悬挑平台（海侧 5.5 m）
  for (let i = 0; i + 1 < d.length; i++) { const a = d[i], b = d[i + 1], na = N[i], nb = N[i + 1];
    gPave.quad(at(a, na, -14, g + 0.05), at(b, nb, -14, g + 0.05), at(b, nb, 0.2, g + 0.05), at(a, na, 0.2, g + 0.05), [[0, 0], [1, 0], [1, 1], [0, 1]], V(0, 1, 0));
    gPave.quad(at(a, na, 0.2, g + 0.07), at(b, nb, 0.2, g + 0.07), at(b, nb, 5.5, g + 0.07), at(a, na, 5.5, g + 0.07), [[0, 0], [1, 0], [1, 1], [0, 1]], V(0, 1, 0));
    gSide.quad(at(a, na, 5.5, g + 0.07), at(b, nb, 5.5, g + 0.07), at(b, nb, 5.5, 1.8), at(a, na, 5.5, 1.8), null, V(na[0], 0, na[1]));
    gSide.quad(at(a, na, 0.2, 1.8), at(b, nb, 0.2, 1.8), at(b, nb, 5.5, 1.8), at(a, na, 5.5, 1.8), null, V(0, -1, 0)); }
  for (let i = 0; i < d.length; i += 3) { const a = d[i], na = N[i]; P.add(pileM, cylinder(0.3, 0.28, 6.2, a[0] + na[0] * 4.6, -4.2, a[1] + na[1] * 4.6, 6, true)); }
  // ---- 实例化构件：一段护栏（局部 x 0→1）= 立柱 + 3 道横杆 + 下部栏板
  const R = new Parts(); const gW = R.g(whiteM); strut(gW, [0, 0, 0], [0, 1.1, 0], 0.09); for (const y of [1.08, 0.78, 0.5]) strut(gW, [0, y, 0], [1, y, 0], 0.06); gW.quad([0, 0.02, 0], [1, 0.02, 0], [1, 0.34, 0], [0, 0.34, 0], null, V(0, 0, 1)); gW.quad([0, 0.34, 0], [1, 0.34, 0], [1, 0.02, 0], [0, 0.02, 0], null, V(0, 0, -1));
  const railGeo = R.g(whiteM).build();
  const poleGeo = new THREE.CylinderGeometry(0.07, 0.11, 6.2, 6, 1, true).translate(0, 3.1, 0); const headGeo = new THREE.BoxGeometry(0.42, 0.34, 0.42).translate(0, 6.3, 0);
  const benchGeo = new THREE.BoxGeometry(1.9, 0.1, 0.5).translate(0, 0.45, 0); const legs = new THREE.BoxGeometry(0.08, 0.45, 0.46).translate(-0.8, 0.225, 0); const legs2 = legs.clone().translate(1.6, 0, 0);
  const bench = mergeGeos([benchGeo, legs, legs2]);
  // 棕榈树干（略弯、上细下粗）与扇形叶冠
  const trunkGeo = palmTrunk(); const leafGeo = palmLeaves();
  const railM = [], poleM4 = [], benchM = [], palmM = [], poolM = [];
  let accR = 0, nextLamp = 8, nextPalm = 6, nextBench = 14;
  const line = []; let L = 0;
  for (let i = 0; i + 1 < d.length; i++) { const a = d[i], b = d[i + 1], na = N[i], nb = N[i + 1]; const p0 = at(a, na, 4.2, g + 0.07), p1 = at(b, nb, 4.2, g + 0.07); const l = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]); line.push({ p0, p1, l, s: L }); L += l; }
  // 护栏：按弧长每 2.4 m 一段
  for (const seg of line) { let t = accR; while (t < seg.l) { const k = t / seg.l; const x = seg.p0[0] + (seg.p1[0] - seg.p0[0]) * k, z = seg.p0[2] + (seg.p1[2] - seg.p0[2]) * k; const dx = (seg.p1[0] - seg.p0[0]) / seg.l, dz = (seg.p1[2] - seg.p0[2]) / seg.l; railM.push(mat4(x, g + 0.07, z, Math.atan2(-dz, dx), 1)); t += 2.4; } accR = t - seg.l; }
  // 灯柱 20 m、长椅 ~30 m、棕榈 15–25 m（都在护栏内侧 2–8 m）
  const place = (arr, seg, s, dIn, ryOff = 0) => { const k = s / seg.l; const a = d[line.indexOf(seg)], na = N[line.indexOf(seg)]; const x = seg.p0[0] + (seg.p1[0] - seg.p0[0]) * k, z = seg.p0[2] + (seg.p1[2] - seg.p0[2]) * k; const dx = (seg.p1[0] - seg.p0[0]) / seg.l, dz = (seg.p1[2] - seg.p0[2]) / seg.l; const nx = -dz, nz = dx; arr.push([x - nx * dIn, z - nz * dIn, Math.atan2(-dz, dx) + ryOff]); };
  for (const seg of line) { while (nextLamp < seg.s + seg.l) { const o = []; place(o, seg, nextLamp - seg.s, 1.6); poleM4.push(mat4(o[0][0], g, o[0][1], o[0][2])); poolM.push(o[0]); nextLamp += 20; } while (nextBench < seg.s + seg.l) { const o = []; place(o, seg, nextBench - seg.s, 3.2, Math.PI / 2); benchM.push(mat4(o[0][0], g + 0.05, o[0][1], o[0][2])); nextBench += 28 + rnd() * 8; } while (nextPalm < seg.s + seg.l) { const o = []; place(o, seg, nextPalm - seg.s, 6.5 + rnd() * 2.5, rnd() * Math.PI * 2); palmM.push(mat4(o[0][0], g, o[0][1], o[0][2], 0.85 + rnd() * 0.35)); nextPalm += 15 + rnd() * 10; } }
  const grp = P.mesh('promenade');
  grp.add(instanced(railGeo, whiteM, railM, 'railing')); grp.add(instanced(poleGeo, poleM, poleM4, 'lamps')); grp.add(instanced(headGeo, lampM, poleM4, 'lampheads')); grp.add(instanced(bench, woodM, benchM, 'benches'));
  const palmT = instanced(trunkGeo, trunkM, palmM, 'palm-trunks'); const palmL = instanced(leafGeo, leafM, palmM, 'palm-leaves'); grp.add(palmT, palmL);
  // 路灯下的地面光斑（夜间发光贴图）
  const poolTex = toTex(canvasOf(128, 128, (x) => { const gr = x.createRadialGradient(64, 64, 2, 64, 64, 62); gr.addColorStop(0, 'rgba(255,214,160,1)'); gr.addColorStop(0.5, 'rgba(255,190,120,0.45)'); gr.addColorStop(1, 'rgba(255,170,90,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); })); poolTex.wrapS = poolTex.wrapT = THREE.ClampToEdgeWrapping;
  const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0x000000 }); poolMat.onBeforeCompile = (s) => { s.uniforms.uNight = ctx.U.uNight; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= uNight; diffuseColor.rgb = vec3(1.0);'); };
  const poolGeo = new THREE.PlaneGeometry(9, 9); poolGeo.rotateX(-Math.PI / 2);
  grp.add(instanced(poolGeo, poolMat, poolM.map(([x, z]) => mat4(x, g + 0.12, z)), 'lightpools'));
  ctx.root.add(grp);
  ctx.register({ key: 'promenade', id: '', name: '尖沙咀海滨长廊 · 星光大道', nameEn: 'Tsim Sha Tsui Promenade / Avenue of Stars', height: 0, year: '', levels: '', desc: '沿尖沙咀海岸线从天星码头经文化中心、太空馆延伸至维港文化汇的海滨步道，向海一侧设白色护栏，沿途有暖色路灯、长椅与棕榈树；星光大道段地面嵌有电影工作者手印。', group: grp, lines: [['长度', '约 1.2 km（天星码头至维港文化汇）'], ['地面标高', '+4 m']], focus: V(700, g + 2, -345) });
  return 1;
}
function mergeGeos(list) { const pos = [], nrm = [], uv = []; for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; pos.push(...g.attributes.position.array); nrm.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g; }
function palmTrunk() { const pts = []; for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push(new THREE.Vector2(0.22 - 0.08 * t, t * 9)); } const g = new THREE.LatheGeometry(pts, 7); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + (y / 9) * (y / 9) * 0.8); } g.computeVertexNormals(); return g; }
function palmLeaves() { const g = new Geo(); const n = 9; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const dx = Math.cos(a), dz = Math.sin(a); const L = 3.2 + (i % 3) * 0.4; const base = [0.6 * dx, 9.1, 0.6 * dz]; const mid = [base[0] + dx * L * 0.55, 9.6 + 0.3, base[2] + dz * L * 0.55]; const tip = [base[0] + dx * L, 9.1 - 0.6, base[2] + dz * L]; const px = -dz, pz = dx; const w1 = 0.55, w2 = 0.75, w3 = 0.1;
    g.quad([base[0] + px * w1, base[1], base[2] + pz * w1], [base[0] - px * w1, base[1], base[2] - pz * w1], [mid[0] - px * w2, mid[1], mid[2] - pz * w2], [mid[0] + px * w2, mid[1], mid[2] + pz * w2], null, V(0, 1, 0));
    g.quad([mid[0] + px * w2, mid[1], mid[2] + pz * w2], [mid[0] - px * w2, mid[1], mid[2] - pz * w2], [tip[0] - px * w3, tip[1], tip[2] - pz * w3], [tip[0] + px * w3, tip[1], tip[2] + pz * w3], null, V(0, 1, 0)); }
  // 叶冠基部
  const s = new THREE.IcosahedronGeometry(0.7, 0).translate(0.6, 9.0, 0); const out = g.build(); const m = mergeGeos([out, s]); return m; }
