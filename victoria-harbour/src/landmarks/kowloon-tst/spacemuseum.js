// 香港太空馆：东翼蛋形穹顶（"菠萝包"，米色方砖 + 斜向铜线格，1980 年）与西翼（展览厅/入口）。
import * as THREE from 'three';
import { Parts, vc, walls, cap, lit, texMat, canvasOf, toTex, offsetRing, V, ringBBox, ringCentroid } from './lib.js';
import { sign, glass, std } from '../../core/mats.js';

// 蛋壳贴图：4 m × 4 m 一块，米色方砖 + 斜向分格线
function shellCanvas() {
  return canvasOf(256, 256, (x) => {
    x.fillStyle = '#d9d3c3'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 25.6) { x.fillStyle = 'rgba(60,50,40,0.35)'; x.fillRect(i, 0, 1.2, 256); x.fillRect(0, i, 256, 1.2); }
    for (let i = 0; i < 256; i += 25.6) for (let j = 0; j < 256; j += 25.6) { x.fillStyle = `rgba(${200 + Math.random() * 40},${190 + Math.random() * 40},${170 + Math.random() * 40},0.25)`; x.fillRect(i + 1.2, j + 1.2, 24.4, 24.4); }
    x.strokeStyle = 'rgba(150,120,70,0.9)'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(0, 0); x.lineTo(256, 256); x.moveTo(256, 0); x.lineTo(0, 256); x.stroke();
    x.fillStyle = '#c9b27a'; for (const [a, b] of [[128, 128], [0, 0], [256, 0], [0, 256], [256, 256]]) { x.beginPath(); x.arc(a, b, 5, 0, Math.PI * 2); x.fill(); }
  });
}

export function buildSpaceMuseum(ctx, list) {
  const egg = list.find((l) => l.id === 'w184731572') || list[0]; const west = list.find((l) => l.id === 'w37664428');
  const g = egg.g; const P = new Parts(); const shell = toTex(shellCanvas());
  const H = egg.h; // 25 m（地面以上）
  // 东翼：蛋形穹顶
  const r0 = egg.r[0]; const bb = ringBBox(r0); const [cx, cz] = [(bb.x0 + bb.x1) / 2, (bb.z0 + bb.z1) / 2]; const base = 3.2;
  const domeTex = shell.clone(); domeTex.needsUpdate = true; domeTex.repeat.set(Math.round(Math.PI * (bb.w + bb.d) / 4), 5);
  const domeM = texMat(domeTex, { flood: 0xf2e4ff, floodI: 0.55, roughness: 0.7 });
  const plinthM = vc(0xcfc8b6, { flood: 0xffeacc, floodI: 0.5, roughness: 0.85 });
  const gPl = P.g(plinthM); walls(gPl, r0, g, g + base, {}); cap(gPl, [r0], g + base, { want: [0, -1, 0] });
  // 穹顶几何：半椭球，向上略收（蛋形）
  const geo = new THREE.SphereGeometry(1, 72, 20, 0, Math.PI * 2, 0, Math.PI / 2); const rx = bb.w / 2 - 0.3, rz = bb.d / 2 - 0.3, ry = H - base;
  const pos = geo.attributes.position; for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); const k = 1 - 0.1 * y; pos.setXYZ(i, pos.getX(i) * rx * k, y * ry, pos.getZ(i) * rz * k); }
  geo.computeVertexNormals(); geo.translate(cx, g + base, cz); P.add(domeM, geo);
  // 西翼：平顶展馆 + 底层玻璃 + 入口招牌
  if (west) {
    const wr = west.r[0]; const wh = west.h; const tileM = texMat(shell, { flood: 0xfff0dc, floodI: 0.5, roughness: 0.75 }); const tileG = P.g(tileM);
    const gGlass = P.g(glass({ color: 0x3a4a56, roughness: 0.15, metalness: 0.7 }));
    const low = offsetRing(wr, -1.2); walls(gGlass, low, g, g + 4.2, {}); cap(tileG, [wr], g + 4.2, { want: [0, -1, 0] }); walls(tileG, wr, g + 4.2, g + wh, { tileW: 4, tileH: 4, bay: 4 }); cap(tileG, [wr], g + wh, { uvScale: 0.25 });
    const sg = sign('香港太空館', { width: 12, color: '#111', emissive: '#111111', glow: 0, w: 1024, h: 160 }); sg.position.set(764.2, g + 7.5, -461); sg.rotation.y = -Math.PI / 2; const sgp = new THREE.Group(); sgp.add(sg);
    // 招牌是独立网格：用 Parts.add 不了（需要变换），单独挂到最终组
    var extra = sg;
  }
  const grp = P.mesh('spacemuseum'); ctx.root.add(grp); if (extra) { extra.material.depthWrite = true; grp.add(extra); }
  ctx.register({ key: 'spacemuseum', id: egg.id, name: '香港太空馆', nameEn: 'Hong Kong Space Museum', height: 25, year: '1980', levels: '', desc: '1980 年 10 月开幕的太空科学博物馆，东翼的蛋形天象厅外号"菠萝包"，内设直径 23 米的半球银幕；西翼为展览厅与入口。', group: grp, lines: [['天象厅', '直径 23 米半球银幕'], ['别称', '菠萝包（蛋形方砖外墙）']], focus: V(cx, g + 12, cz) });
  return 1;
}
