// The city bus: shell with real window openings, interior, door, lamps, wheels.
// Local frame: +X forward, +Y up, +Z right (Saturn side). Driver sits on the left (−Z).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { textTexture } from './profile.js';

export const DESTINATIONS = ['星环线', '恩克环缝线', '卡西尼环线', '泰坦方向', 'F环折返'];

const CJK = '"Yu Gothic", "Meiryo", "Microsoft YaHei", "Noto Sans SC", sans-serif';
const led = (w, h, text, size) => textTexture(w, h, (ctx) => {
  ctx.fillStyle = '#0b0b0d'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#ff9a2e'; ctx.font = `bold ${size}px ${CJK}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2 + size * 0.04);
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  for (let x = 0; x < w; x += 4) ctx.fillRect(x, 0, 1, h);
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
});

export function buildBus() {
  const g = new THREE.Group(); g.name = 'bus';
  const body = new THREE.Group(); body.name = 'body'; g.add(body);
  const api = { group: g, body, interactives: [] };

  const M = {
    cream: new THREE.MeshStandardMaterial({ color: 0xefe6d0, roughness: 0.42, metalness: 0.05 }),
    teal: new THREE.MeshStandardMaterial({ color: 0x1c8c84, roughness: 0.4, metalness: 0.1 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x24272d, roughness: 0.75 }),
    mid: new THREE.MeshStandardMaterial({ color: 0x585d67, roughness: 0.6, metalness: 0.2 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xcfd5dc, roughness: 0.25, metalness: 0.9 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1.0, roughness: 0.01, metalness: 0, ior: 1.5, thickness: 0.01, envMapIntensity: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.02, side: THREE.DoubleSide }),
    tire: new THREE.MeshStandardMaterial({ color: 0x141519, roughness: 0.92 }),
    hub: new THREE.MeshStandardMaterial({ color: 0xbfc5cc, roughness: 0.3, metalness: 0.8 }),
    seat: new THREE.MeshStandardMaterial({ color: 0x3f5f9f, roughness: 0.9 }),
    floor: new THREE.MeshStandardMaterial({ color: 0x5b5f68, roughness: 0.9 }),
    lining: new THREE.MeshStandardMaterial({ color: 0xe9e5da, roughness: 0.9 }),
    dash: new THREE.MeshStandardMaterial({ color: 0x2b2e35, roughness: 0.7 }),
    white: new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.5 }),
  };
  api.mats = M;
  const add = (geo, mat, x, y, z, o = {}) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
    if (o.rot) m.rotation.set(o.rot[0], o.rot[1], o.rot[2]);
    m.castShadow = o.cast ?? true; m.receiveShadow = o.recv ?? true; (o.parent || body).add(m); return m;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const rbox = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 3, r);
  const plane = (w, h, mat, x, y, z, ry = 0, rx = 0, o = {}) => { const m = add(new THREE.PlaneGeometry(w, h), mat, x, y, z, { cast: false, ...o }); m.rotation.set(rx, ry, 0); return m; };
  const tube = (a, b, r, mat, parent = body) => {
    const dir = new THREE.Vector3().subVectors(b, a), len = dir.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
    m.position.copy(a).addScaledVector(dir, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    m.castShadow = true; parent.add(m); return m;
  };

  /* ---------- shell ---------- */
  add(box(10.4, 0.3, 2.0), M.dark, 0, 0.32, 0);
  add(box(10.9, 0.1, 2.2), M.floor, 0, 0.5, 0);
  add(rbox(11.0, 0.52, 2.3, 0.12), M.cream, 0, 2.86, 0);
  add(rbox(0.12, 0.96, 2.3, 0.04), M.cream, 5.45, 0.98, 0);
  add(rbox(0.4, 0.5, 2.38, 0.1), M.mid, 5.5, 0.62, 0);
  add(rbox(0.12, 1.46, 2.3, 0.04), M.cream, -5.45, 1.23, 0);
  add(rbox(0.35, 0.45, 2.36, 0.1), M.mid, -5.5, 0.62, 0);
  add(box(0.12, 0.64, 0.4), M.cream, -5.45, 2.28, 0.95); add(box(0.12, 0.64, 0.4), M.cream, -5.45, 2.28, -0.95);
  plane(1.5, 0.62, M.glass, -5.47, 2.28, 0, Math.PI);
  // skirts with wheel wells
  [[4.725, 1.45], [0.625, 4.35], [-4.95, 1.0]].forEach(([cx, w]) => { add(rbox(w, 1.0, 0.08, 0.03), M.cream, cx, 1.0, 1.1); add(rbox(w, 1.0, 0.08, 0.03), M.cream, cx, 1.0, -1.1); });
  [[3.4, 1.2], [-3.0, 2.9]].forEach(([cx, w]) => { add(box(w, 0.62, 0.05), M.dark, cx, 0.81, 1.0, { cast: false }); add(box(w, 0.62, 0.05), M.dark, cx, 0.81, -1.0, { cast: false }); });
  const livery = textTexture(1024, 72, (ctx, w, h) => {
    ctx.fillStyle = '#1c8c84'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f4f1e6'; ctx.font = `bold 46px ${CJK}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('星环交通', w / 2 + 50, h / 2);
    ctx.font = `bold 17px ${CJK}`; ctx.fillStyle = '#bfe9e4'; ctx.fillText('RING TRANSIT', w / 2 + 50, h - 13);
    ctx.strokeStyle = '#f4f1e6'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(70, h / 2, 15, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(70, h / 2, 34, 9, -0.35, 0, Math.PI * 2); ctx.stroke();
  });
  const liveryMat = new THREE.MeshStandardMaterial({ map: livery, roughness: 0.4 });
  // A plane rotated by π about Y maps its local +X to world −X; a viewer on the −Z side has −X on their right, so the texture reads correctly as-is.
  plane(4.35, 0.3, liveryMat, 0.625, 1.18, 1.165); plane(4.35, 0.3, liveryMat, 0.625, 1.18, -1.165, Math.PI);
  [[4.725, 1.45], [-4.95, 1.0]].forEach(([cx, w]) => { plane(w, 0.3, M.teal, cx, 1.18, 1.165); plane(w, 0.3, M.teal, cx, 1.18, -1.165, Math.PI); });
  // window pillars, glass, sills (right side carries the door behind the front wheel)
  const pillar = (x, z) => add(box(0.12, 1.1, 0.08), M.cream, x, 2.05, z);
  [3.25, 1.75, 0.3, -1.15, -2.6, -4.05].forEach(x => pillar(x, -1.1));
  [3.4, 0.95, -0.55, -2.0, -3.45, -4.9].forEach(x => pillar(x, 1.1));
  const sideGlass = [[4.35, 2.0], [2.475, 1.35], [1.025, 1.35], [-0.425, 1.35], [-1.875, 1.35], [-3.325, 1.35], [-4.725, 1.25]];
  sideGlass.forEach(([cx, w]) => plane(w, 1.08, M.glass, cx, 2.05, -1.13, 0));
  [[4.425, 1.85], [0.175, 1.35], [-1.275, 1.35], [-2.725, 1.35], [-4.175, 1.35], [-5.15, 0.4]].forEach(([cx, w]) => plane(w, 1.08, M.glass, cx, 2.05, 1.13, Math.PI));
  [-1.14, 1.14].forEach(z => { add(box(10.8, 0.05, 0.04), M.dark, 0, 1.5, z, { cast: false }); add(box(10.8, 0.05, 0.04), M.dark, 0, 2.6, z, { cast: false }); });
  // windshield + front details
  plane(2.14, 1.12, M.glass, 5.46, 2.06, 0, Math.PI / 2);
  add(rbox(0.14, 1.2, 0.14, 0.05), M.cream, 5.42, 2.05, 1.08); add(rbox(0.14, 1.2, 0.14, 0.05), M.cream, 5.42, 2.05, -1.08);
  add(box(0.03, 0.72, 0.03), M.dark, 5.52, 1.82, 0.5, { rot: [0, 0, 0.45] }); add(box(0.03, 0.72, 0.03), M.dark, 5.52, 1.82, -0.5, { rot: [0, 0, 0.45] });
  const destMats = DESTINATIONS.map(t => new THREE.MeshStandardMaterial({ map: led(512, 118, t, 76), emissive: 0xffffff, emissiveMap: led(512, 118, t, 76), emissiveIntensity: 1.6, roughness: 0.6 }));
  const destMat = destMats[0];
  const dest = plane(1.3, 0.3, destMat, 5.525, 2.86, 0.25, Math.PI / 2);
  const routeNo = new THREE.MeshStandardMaterial({ map: led(96, 96, '6', 78), emissive: 0xffffff, emissiveMap: led(96, 96, '6', 78), emissiveIntensity: 1.6, roughness: 0.6 });
  plane(0.3, 0.3, routeNo, 5.525, 2.86, -0.85, Math.PI / 2);
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1d6, emissiveIntensity: 3.5, roughness: 0.3 });
  const amberMat = new THREE.MeshStandardMaterial({ color: 0x6a4a10, emissive: 0xffa02e, emissiveIntensity: 0.15, roughness: 0.3 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0x6a1414, emissive: 0xff2a2a, emissiveIntensity: 1.2, roughness: 0.3 });
  const heads = [0.72, -0.72].map(z => add(box(0.06, 0.24, 0.42), headMat, 5.52, 0.98, z, { cast: false }));
  const ambers = [1.02, -1.02].map(z => add(box(0.06, 0.14, 0.22), amberMat, 5.52, 0.98, z, { cast: false }));
  [0.95, -0.95].forEach(z => { add(box(0.06, 0.28, 0.2), redMat, -5.53, 1.45, z, { cast: false }); add(box(0.06, 0.14, 0.2), amberMat, -5.53, 1.15, z, { cast: false }); });
  plane(0.44, 0.22, new THREE.MeshStandardMaterial({ map: textTexture(220, 110, (ctx) => { ctx.fillStyle = '#f6f6f2'; ctx.fillRect(0, 0, 220, 110); ctx.strokeStyle = '#2f7a4a'; ctx.lineWidth = 6; ctx.strokeRect(6, 6, 208, 98); ctx.fillStyle = '#2f7a4a'; ctx.font = `bold 34px ${CJK}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('星环 500', 110, 36); ctx.font = `bold 30px ${CJK}`; ctx.fillText('A · 06-23', 110, 80); }), roughness: 0.5 }), 5.725, 0.62, 0, Math.PI / 2);
  [1, -1].forEach(s => { tube(new THREE.Vector3(5.25, 2.55, 1.2 * s), new THREE.Vector3(5.1, 2.72, 1.45 * s), 0.018, M.chrome); add(rbox(0.1, 0.42, 0.24, 0.04), M.dark, 5.1, 2.5, 1.45 * s); });
  add(rbox(2.4, 0.3, 1.5, 0.08), new THREE.MeshStandardMaterial({ color: 0xdde1e6, roughness: 0.6 }), 0.6, 3.26, 0);
  [-0.2, 0.6, 1.4].forEach(x => add(box(0.5, 0.02, 1.2), M.mid, x, 3.415, 0, { cast: false }));
  add(rbox(0.7, 0.08, 0.7, 0.03), M.white, -3.2, 3.15, 0);

  /* ---------- door (right side) ---------- */
  const mkDoorPanel = (sign) => {
    const hinge = new THREE.Group(); hinge.position.set(1.85 + 0.85 * sign, 0, 1.14); body.add(hinge);
    const ox = -0.425 * sign;
    add(rbox(0.84, 1.0, 0.06, 0.02), M.cream, ox, 1.0, 0, { parent: hinge });
    plane(0.74, 1.0, M.glass, ox, 2.06, 0.0, Math.PI, 0, { parent: hinge });
    add(box(0.84, 0.06, 0.06), M.dark, ox, 2.58, 0, { parent: hinge }); add(box(0.84, 0.06, 0.06), M.dark, ox, 1.53, 0, { parent: hinge });
    add(box(0.05, 1.08, 0.06), M.dark, ox - 0.4 * sign, 2.06, 0, { parent: hinge }); add(box(0.05, 1.08, 0.06), M.dark, ox + 0.4 * sign, 2.06, 0, { parent: hinge });
    api.interactives.push({ object: hinge, id: 'door', label: '车门', hint: '点击 开/关 车门' });
    return hinge;
  };
  const doorL = mkDoorPanel(-1), doorR = mkDoorPanel(1);
  api.door = { panels: [doorL, doorR], open: false, t: 0 };

  /* ---------- interior ---------- */
  plane(10.7, 2.08, M.lining, 0, 1.56, -1.04, 0, 0, { recv: true }); plane(10.7, 2.08, M.lining, 0, 1.56, 1.04, Math.PI);
  plane(10.7, 2.08, M.lining, 0, 2.585, 0, 0, Math.PI / 2); plane(2.08, 2.08, M.lining, -5.38, 1.56, 0, Math.PI / 2);
  add(rbox(0.5, 0.12, 0.5, 0.04), M.seat, 4.15, 1.02, -0.55); add(rbox(0.12, 0.62, 0.5, 0.04), M.seat, 3.9, 1.38, -0.55, { rot: [0, 0, 0.1] });
  add(rbox(0.1, 0.18, 0.3, 0.04), M.seat, 3.86, 1.78, -0.55); add(box(0.3, 0.4, 0.3), M.dark, 4.15, 0.77, -0.55);
  add(box(0.4, 0.06, 0.12), M.dark, 4.2, 1.3, -0.26);
  const rowsL = [2.0, 1.0, 0, -1, -2, -3, -4], rowsR = [0.3, -0.7, -1.7, -2.7, -3.7, -4.3];   // right column starts behind the door
  const seats = [];
  rowsL.forEach(x => seats.push([x, -0.62])); rowsR.forEach(x => seats.push([x, 0.62]));
  const cushions = new THREE.InstancedMesh(rbox(0.48, 0.1, 0.44, 0.04), M.seat, seats.length);
  const backs = new THREE.InstancedMesh(rbox(0.1, 0.56, 0.44, 0.04), M.seat, seats.length);
  const legs = new THREE.InstancedMesh(box(0.1, 0.42, 0.1), M.dark, seats.length);
  const mtx = new THREE.Matrix4();
  seats.forEach(([x, z], k) => {
    mtx.makeTranslation(x, 1.0, z); cushions.setMatrixAt(k, mtx);
    mtx.makeTranslation(x - 0.22, 1.3, z); backs.setMatrixAt(k, mtx);
    mtx.makeTranslation(x, 0.76, z); legs.setMatrixAt(k, mtx);
  });
  [cushions, backs, legs].forEach(m => { m.castShadow = true; m.receiveShadow = true; body.add(m); });
  add(rbox(0.55, 0.5, 2.08, 0.08), M.dash, 5.1, 1.25, 0);
  add(rbox(0.5, 0.04, 2.04, 0.02), M.mid, 5.1, 1.51, 0, { cast: false });
  const cluster = textTexture(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#0e1014'; ctx.fillRect(0, 0, w, h);
    const dial = (cx, label, frac) => {
      ctx.strokeStyle = '#5ee6d8'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx, h / 2, 82, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
      ctx.strokeStyle = '#20484a'; ctx.lineWidth = 3; for (let i = 0; i <= 12; i++) { const a = Math.PI * 0.75 + i / 12 * Math.PI * 1.5; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 70, h / 2 + Math.sin(a) * 70); ctx.lineTo(cx + Math.cos(a) * 80, h / 2 + Math.sin(a) * 80); ctx.stroke(); }
      ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(cx, h / 2); ctx.lineTo(cx + Math.cos(Math.PI * 0.75 + frac * Math.PI * 1.5) * 66, h / 2 + Math.sin(Math.PI * 0.75 + frac * Math.PI * 1.5) * 66); ctx.stroke();
      ctx.fillStyle = '#5ee6d8'; ctx.font = `bold 20px ${CJK}`; ctx.textAlign = 'center'; ctx.fillText(label, cx, h / 2 + 58);
    };
    dial(130, 'km/h', 0.62); dial(382, 'H₂ / 氷', 0.8);
  });
  plane(0.36, 0.2, new THREE.MeshStandardMaterial({ map: cluster, emissive: 0xffffff, emissiveMap: cluster, emissiveIntensity: 1.1, roughness: 0.5 }), 4.82, 1.38, -0.55, -Math.PI / 2);
  const navTex = textTexture(256, 112, (ctx, w, h) => { ctx.fillStyle = '#0b0d12'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#5ee6d8'; ctx.font = `bold 34px ${CJK}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('A环外沿 →', w / 2, 38); ctx.font = `22px ${CJK}`; ctx.fillStyle = '#ffd27a'; ctx.fillText('r = 136,690 km', w / 2, 82); });
  plane(0.5, 0.22, new THREE.MeshStandardMaterial({ map: navTex, emissive: 0xffffff, emissiveMap: navTex, emissiveIntensity: 1.0, roughness: 0.5 }), 4.82, 1.2, 0.35, -Math.PI / 2);
  // steering wheel
  const steerPivot = new THREE.Group(); steerPivot.position.set(4.5, 1.55, -0.55); steerPivot.rotation.z = 0.5; body.add(steerPivot);
  add(new THREE.CylinderGeometry(0.045, 0.05, 0.5, 10), M.dash, 0.25, 0, 0, { parent: steerPivot, rot: [0, 0, -Math.PI / 2] });
  const steerOrient = new THREE.Group(); steerOrient.rotation.y = Math.PI / 2; steerPivot.add(steerOrient);
  const steerSpin = new THREE.Group(); steerOrient.add(steerSpin);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x2a2b2f, roughness: 0.6 });
  add(new THREE.TorusGeometry(0.21, 0.025, 10, 32), wheelMat, 0, 0, 0, { parent: steerSpin });
  for (let i = 0; i < 3; i++) add(box(0.2, 0.03, 0.02), wheelMat, Math.cos(i * 2.094) * 0.1, Math.sin(i * 2.094) * 0.1, 0, { parent: steerSpin, rot: [0, 0, i * 2.094] });
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 16), wheelMat, 0, 0, 0, { parent: steerSpin, rot: [Math.PI / 2, 0, 0] });
  api.interactives.push({ object: steerSpin, id: 'horn', label: '方向盘', hint: '点击 鸣笛' });
  add(box(0.2, 0.03, 0.14), M.dark, 4.85, 0.72, -0.65, { rot: [0, 0, -0.5] }); add(box(0.2, 0.03, 0.14), M.dark, 4.85, 0.72, -0.42, { rot: [0, 0, -0.5] });
  add(rbox(0.38, 0.85, 0.4, 0.04), M.teal, 0.5, 0.98, 0.8); add(rbox(0.14, 0.2, 0.1, 0.02), M.dark, 0.0, 1.25, 0.92);
  // handrails + swinging straps
  [-0.42, 0.42].forEach(z => { tube(new THREE.Vector3(2.6, 2.4, z), new THREE.Vector3(-5.2, 2.4, z), 0.02, M.chrome); tube(new THREE.Vector3(-1.3, 0.55, z), new THREE.Vector3(-1.3, 2.4, z), 0.02, M.chrome); });
  const straps = [];
  for (let x = 2; x >= -4; x -= 1) [-0.42, 0.42].forEach(z => {
    const s = new THREE.Group(); s.position.set(x, 2.4, z); body.add(s);
    add(box(0.012, 0.26, 0.012), M.white, 0, -0.13, 0, { parent: s, cast: false });
    add(new THREE.TorusGeometry(0.055, 0.012, 6, 16), M.white, 0, -0.31, 0, { parent: s, cast: false });
    straps.push(s);
  });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0dc, emissiveIntensity: 3.0, roughness: 0.4 });
  [-0.5, 0.5].forEach(z => add(box(9.2, 0.025, 0.16), lampMat, -0.6, 2.572, z, { cast: false }));
  const innerLights = [3.0, 0.2, -2.6].map(x => { const l = new THREE.PointLight(0xfff0dc, 9, 7, 2); l.position.set(x, 2.3, 0); body.add(l); return l; });

  /* ---------- wheels (unsprung) ---------- */
  const wheels = [];
  const mkWheel = (x, z, steerable) => {
    const yaw = new THREE.Group(); yaw.position.set(x, 0.5, z); g.add(yaw);
    const spin = new THREE.Group(); yaw.add(spin);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.13, 14, 32), M.tire); tire.castShadow = true; spin.add(tire);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.25, 24), M.hub); hub.rotation.x = Math.PI / 2; hub.castShadow = true; spin.add(hub);
    for (let i = 0; i < 6; i++) { const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.27, 8), M.dark); lug.rotation.x = Math.PI / 2; const a = i / 6 * Math.PI * 2; lug.position.set(Math.cos(a) * 0.16, Math.sin(a) * 0.16, 0); spin.add(lug); }
    const w = { yaw, spin, steerable }; wheels.push(w);
    api.interactives.push({ object: tire, id: 'wheel', label: '车轮', hint: '点击 加速' });
    return w;
  };
  mkWheel(3.4, 0.98, true); mkWheel(3.4, -0.98, true); mkWheel(-2.4, 0.98, false); mkWheel(-2.4, -0.98, false); mkWheel(-3.6, 0.98, false); mkWheel(-3.6, -0.98, false);

  /* ---------- head / interior lights ---------- */
  const headLights = [0.72, -0.72].map(z => {
    const s = new THREE.SpotLight(0xfff1d6, 55, 90, 0.33, 0.85, 2); s.position.set(5.55, 0.98, z); s.target.position.set(40, -0.6, z * 2.8); body.add(s); body.add(s.target); return s;
  });
  api.lights = { head: true, inner: true, headLights, innerLights, headMat, lampMat };

  /* ---------- state / animation ---------- */
  api.steerSpin = steerSpin; api.straps = straps;
  api.destination = 0;
  api.setDestination = (i) => { api.destination = (i + DESTINATIONS.length) % DESTINATIONS.length; dest.material = destMats[api.destination]; return DESTINATIONS[api.destination]; };
  api.toggleDoor = () => { api.door.open = !api.door.open; return api.door.open; };
  api.setHeadlights = (on) => { api.lights.head = on; headLights.forEach(l => { l.visible = on; }); headMat.emissiveIntensity = on ? 3.5 : 0.15; headMat.color.set(on ? 0xffffff : 0x6a6c70); return on; };
  api.interactives.push({ object: dest, id: 'destination', label: '方向幕', hint: '点击 更换目的地' });
  heads.forEach(h => api.interactives.push({ object: h, id: 'headlights', label: '车头灯', hint: '点击 开/关 车灯' }));
  const shellMesh = add(rbox(10.6, 0.02, 1.8, 0.01), M.cream, 0, 3.125, 0); shellMesh.castShadow = false;   // roof top: click = horn
  api.interactives.push({ object: shellMesh, id: 'horn', label: '巴士', hint: '点击 鸣笛' });

  api.update = (dt, st) => {
    const spd = Math.min(1, st.speed / 12);
    wheels.forEach(w => { w.spin.rotation.z = -st.dist / 0.51; if (w.steerable) w.yaw.rotation.y = -st.steer * 0.45; });
    steerSpin.rotation.z = -st.steer * 2.4;
    body.position.y = (0.012 * Math.sin(st.t * 2.3) + 0.006 * Math.sin(st.t * 5.1 + 1)) * spd + st.bump * 0.05;
    body.rotation.z = -st.accel * 0.004 + 0.003 * Math.sin(st.t * 1.7) * spd;
    body.rotation.x = -st.steer * 0.03 * spd + st.bump * Math.sin(st.t * 30) * 0.01;
    g.rotation.y = -st.steer * 0.1 * spd;
    g.position.z = st.z;
    redMat.emissiveIntensity = st.braking ? 4.0 : 1.2;
    const blink = Math.floor(st.t * 2.5) % 2 === 0;
    ambers.forEach((a, i) => { const side = i === 0 ? 1 : -1; a.emissiveIntensity = (Math.abs(st.steer) > 0.15 && Math.sign(st.steer) === side && blink) ? 4.0 : 0.15; });
    const d = api.door; d.t += ((d.open ? 1 : 0) - d.t) * Math.min(1, dt * 3.5);
    d.panels[0].rotation.y = -1.55 * d.t; d.panels[1].rotation.y = 1.55 * d.t;
    straps.forEach((s, i) => { s.rotation.z = -st.accel * 0.04 * spd + 0.06 * Math.sin(st.t * 2.3 + i * 0.7) * spd; s.rotation.x = st.steer * 0.25 * spd; });
  };
  return api;
}
