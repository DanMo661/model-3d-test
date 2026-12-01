// 香港摩天轮（Hong Kong Observation Wheel）：中环海滨活动空间，2014 年启用，轮径约 60 m，42 个胶囊车厢。
// 位置取自 OSM 中“香港摩天輪”园区的中心；轮面与海岸线平行（东西向），逐帧缓慢转动（单独成模块：含动画，不参与静态合批）。
import * as THREE from 'three';
import { std, metal, concrete, lamp, beam } from '../core/mats.js';

export function build(ctx) {
  const X = -230, Z = 517, R = 30, BASE = 4.6, HUB = BASE + 30.5;
  const grp = new THREE.Group(); grp.position.set(X, 0, Z); ctx.root.add(grp);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(46, 0.6, 28), concrete(0xb9b6ae)); deck.position.y = BASE - 0.3; deck.receiveShadow = true; grp.add(deck);
  const legM = metal(0xe4e8ea, { roughness: 0.4 }), white = std({ color: 0xf2f4f5, roughness: 0.5, metalness: 0.2, emissive: 0xffffff, emissiveIntensity: 0.7 });
  for (const sz of [-5, 5]) for (const sx of [-16, 16]) { grp.add(beam(new THREE.Vector3(sx, BASE, sz), new THREE.Vector3(0, HUB, sz), 1.3, 1.3, legM)); }
  for (const sz of [-5, 5]) grp.add(beam(new THREE.Vector3(-9, 18.5, sz), new THREE.Vector3(9, 18.5, sz), 0.8, 0.8, legM));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 13, 16), legM); hub.rotation.x = Math.PI / 2; hub.position.y = HUB; hub.castShadow = true; grp.add(hub);
  const wheel = new THREE.Group(); wheel.position.y = HUB; grp.add(wheel);
  const led = lamp(0xffffff, 1.0); const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.5, 8, 120), led); wheel.add(rim);
  const rim2 = new THREE.Mesh(new THREE.TorusGeometry(R - 2.4, 0.24, 6, 120), white); wheel.add(rim2);
  const caps = [];
  for (let k = 0; k < 42; k++) {
    const a = (k / 42) * Math.PI * 2;
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, R, 5), white); sp.position.set(Math.cos(a) * R / 2, Math.sin(a) * R / 2, 0); sp.rotation.z = a - Math.PI / 2; wheel.add(sp);
    const cg = new THREE.Group(); cg.position.set(Math.cos(a) * (R + 0.6), Math.sin(a) * (R + 0.6), 0); wheel.add(cg);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(1.35, 1.3, 4, 12), white); body.position.y = -2.2; body.castShadow = true; cg.add(body);
    const win = new THREE.Mesh(new THREE.CylinderGeometry(1.37, 1.37, 0.9, 14), std({ color: 0x2a3a46, roughness: 0.15, metalness: 0.6, emissive: 0xffe6c0, emissiveIntensity: 1.2 })); win.position.y = -2.2; cg.add(win);
    caps.push(cg);
  }
  const SPEED = (Math.PI * 2) / 600;   // 约 10 分钟一圈
  ctx.onUpdate.push((dt, t) => { wheel.rotation.z = t * SPEED; for (const c of caps) c.rotation.z = -wheel.rotation.z; const n = ctx.U.uNight.value; led.color.setHSL((t * 0.05) % 1, 0.85 * n, 0.66).multiplyScalar(1.0 + 1.6 * n); });
  ctx.register({ key: 'observationwheel', name: '香港摩天轮', nameEn: 'Hong Kong Observation Wheel', height: 60, year: '2014', levels: '', group: grp,
    desc: '位于中环海滨活动空间，2014 年启用，轮高约 60 米，设 42 个胶囊车厢，可俯瞰维多利亚港两岸。', lines: [['车厢', '42 个'], ['一圈约', '15–20 分钟']] });
  return 1;
}
