// 航标浮标：圆柱形浮体 + 锥顶 + 格构灯架 + 顶灯（夜间按 5 秒周期闪光）。
import * as THREE from 'three';
import { std } from '../core/mats.js';
import { Parts, box, cyl, strut, lightSphere, NL, waveY } from './lib.js';

export function buildBuoys(ctx, list, paintCol) {
  const buoys = [];
  for (const b of list) {
    const g = new THREE.Group(); g.name = 'buoy-' + b.col; const col = b.col === 'red' ? 0xc8281e : 0x1e8a46;
    const body = std({ color: col, roughness: 0.6 }); const P = new Parts();
    P.add(body, cyl(1.25, 1.1, 2.2, 16), { p: [0, 0.4, 0] }); P.add(body, cyl(0.35, 1.25, 1.0, 16), { p: [0, 2.0, 0] });
    P.add(std({ color: 0x2a2a2a, roughness: 0.6, metalness: 0.6 }), cyl(0.5, 0.5, 0.2, 10), { p: [0, 2.6, 0] });
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) P.add(std({ color: 0x2a2a2a, roughness: 0.6, metalness: 0.6 }), strut([0.35 * sx, 2.7, 0.35 * sz], [0.15 * sx, 5.6, 0.15 * sz], 0.05));
    for (const y of [3.7, 4.6]) P.add(std({ color: 0x2a2a2a, roughness: 0.6, metalness: 0.6 }), box(0.9 - (y - 3.7) * 0.35, 0.05, 0.05), { p: [0, y, 0.4 - (y - 3.7) * 0.2] });
    for (const m of P.build(false)) g.add(m);
    const lamp = new THREE.Mesh(lightSphere(0.3), NL.off); lamp.position.set(0, 5.9, 0); g.add(lamp);
    g.position.set(b.p[0], 0, b.p[1]); ctx.root.add(g);
    const isRed = b.col === 'red';
    ctx.register({ key: 'buoy', name: isRed ? '红色侧标浮标' : '绿色侧标浮标', nameEn: isRed ? 'Red Lateral Mark Buoy (Port Hand)' : 'Green Lateral Mark Buoy (Starboard Hand)', group: g,
      desc: isRed ? '香港采用 IALA 海上浮标系统 A 区（左红右绿）：自东向西进入维港时，红色浮标位于左侧（港岛一侧）。' : '香港采用 IALA 海上浮标系统 A 区（左红右绿）：自东向西进入维港时，绿色浮标位于右侧（九龙一侧）。',
      lines: [['类型', '圆柱形侧标，顶灯夜间闪光'], ['灯质', isRed ? '红光，每 5 秒闪一次' : '绿光，每 5 秒闪一次'], ['位置', `约 (${Math.round(b.p[0])}, ${Math.round(b.p[1])})（场景坐标）`]], focus: new THREE.Vector3(b.p[0], 3, b.p[1]) });
    buoys.push({ g, lamp, isRed, ph: b.p[0] * 0.01 });
  }
  ctx.onUpdate.push((dt, t) => {
    const on = (t % 5) < 0.75;
    for (const b of buoys) { const y = waveY(t, b.g.position.x, b.g.position.z) * 1.6; b.g.position.y = y - 0.3; b.g.rotation.set(0.04 * Math.sin(t * 0.9 + b.ph), 0, 0.04 * Math.cos(t * 0.7 + b.ph)); b.lamp.material = on ? (b.isRed ? NL.red : NL.green) : NL.off; }
  });
  return buoys.length;
}
