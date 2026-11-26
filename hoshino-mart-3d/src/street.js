// Street: wet asphalt, sidewalks, tactile paving, markings, utility poles, wires, signals, signs, street lamp.
import * as THREE from 'three';
import { makeWet } from './wet.js';
import * as T from './textures.js';

export function buildStreet(ctx) {
  const { reflection } = ctx;
  const g = new THREE.Group(); g.name = 'street';
  const api = { group: g, interactives: [], lamp: null, signals: null, lampMeshes: [] };
  const wet = (mat, opts) => makeWet(mat, reflection, opts);
  const add = (geo, mat, x, y, z, o = {}) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
    m.castShadow = o.cast ?? false; m.receiveShadow = o.recv ?? true;
    if (o.rot) m.rotation.set(o.rot[0], o.rot[1], o.rot[2]);
    (o.parent || g).add(m); return m;
  };
  const flat = (w, d, mat, x, y, z, o = {}) => add(new THREE.PlaneGeometry(w, d), mat, x, y, z, { rot: [-Math.PI / 2, 0, 0], ...o });
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

  /* ---------- ground ---------- */
  const asph = T.asphaltTexture(); asph.repeat.set(45, 45);
  const roadMat = wet(new THREE.MeshStandardMaterial({ map: asph, roughness: 0.42, metalness: 0.02 }), { wetness: 1, puddleAmount: 0.55, puddleScale: 0.22, distort: 0.012 });
  const road = flat(90, 90, roadMat, 0, 0, 0); reflection.hidden.push(road);

  const tileTex = T.sidewalkTexture();
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x8f8794, roughness: 0.8 });
  const sidewalk = (w, d, x, z) => {
    const tex = tileTex.clone(); tex.needsUpdate = true; tex.repeat.set(w / 0.9, d / 0.9);
    const top = wet(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 }), { wetness: 1, puddleAmount: 0.12, puddleScale: 0.3, distort: 0.01, strength: 0.35 });
    const m = new THREE.Mesh(box(w, 0.15, d), [curbMat, curbMat, top, curbMat, curbMat, curbMat]);
    m.position.set(x, 0.075, z); m.receiveShadow = true; m.castShadow = true; g.add(m); reflection.hidden.push(m); return m;
  };
  sidewalk(12.5, 3.5, 1.75, 5.25);      // in front of the store  x -4.5..8, z 3.5..7
  sidewalk(4.5, 12.5, 5.75, -2.75);     // right of the store    x 3.5..8,  z -9..3.5
  sidewalk(90, 1.5, 0, 11.25);          // near sidewalk          z 10.5..12

  // tactile paving
  const tacTex = T.tactileTexture();
  const tactile = (w, d, x, z, y = 0.152) => {
    const tex = tacTex.clone(); tex.needsUpdate = true; tex.repeat.set(w / 0.3, d / 0.3);
    const mat = wet(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 }), { wetness: 1, puddleAmount: 0.2, puddleScale: 0.3, distort: 0.008, strength: 0.4 });
    const m = flat(w, d, mat, x, y, z); reflection.hidden.push(m); return m;
  };
  tactile(12.5, 0.3, 1.75, 6.65); tactile(0.3, 3.1, 0.1, 5.0); tactile(0.6, 0.6, 0.1, 6.35);
  tactile(90, 0.3, 0, 10.75); tactile(0.3, 15.5, 7.65, -1.25);

  // road markings
  const paint = wet(new THREE.MeshStandardMaterial({ color: 0xd8d8e2, roughness: 0.5 }), { wetness: 1, puddleAmount: 0.3, puddleScale: 0.2, distort: 0.006 });
  const line = (w, d, x, z, y = 0.006) => { const m = flat(w, d, paint, x, y, z); reflection.hidden.push(m); return m; };
  line(12.5, 0.15, 1.75, 7.3); line(31, 0.15, 29.5, 7.3); line(90, 0.15, 0, 10.2);
  for (let x = -44; x < 44; x += 4) { line(2, 0.15, x + 1, 8.75); }
  // parking lot lines
  for (let z = 14; z <= 26; z += 2.6) line(2.4, 0.1, -5.85, z, 0.008);
  line(0.1, 12.5, -7.0, 20, 0.008);
  // manhole + drain grate
  flat(0.7, 0.7, new THREE.MeshStandardMaterial({ map: T.manholeTexture(), roughness: 0.5, metalness: 0.4 }), -1.5, 0.008, 8.8);
  flat(0.5, 0.32, new THREE.MeshStandardMaterial({ map: T.grateTexture(), roughness: 0.5, metalness: 0.5 }), -2.6, 0.154, 6.2);

  // striped bollard at the lot corner
  const stripes = T.stripeTexture();
  const bollard = add(new THREE.CylinderGeometry(0.06, 0.06, 0.7, 10), new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.6 }), -5.0, 0.35, 3.9, { cast: true });

  /* ---------- utility poles ---------- */
  const concrete = new THREE.MeshStandardMaterial({ color: 0xa9adb3, roughness: 0.9 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x8a8f96, roughness: 0.6, metalness: 0.5 });
  const insMat = new THREE.MeshStandardMaterial({ color: 0xe8eef2, roughness: 0.3 });
  const poles = {};
  function pole(name, x, z, h = 9, r0 = 0.17, r1 = 0.11, mat = concrete, base = 0.15, armDir = null) {
    const grp = new THREE.Group(); grp.position.set(x, base, z); g.add(grp);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 14), mat); p.position.y = h / 2; p.castShadow = true; p.receiveShadow = true; grp.add(p);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(r0 + 0.015, r0 + 0.03, 0.75, 14), new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.7 })); st.position.y = 0.5; grp.add(st);
    const arm = new THREE.Group(); arm.position.y = h - 0.5; grp.add(arm);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 0.1), steel); arm.add(bar);
    [-0.65, 0, 0.65].forEach(dx => { const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.16, 8), insMat); ins.position.set(dx, 0.13, 0); arm.add(ins); });
    for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6), steel); s.rotation.z = Math.PI / 2; if (i % 2) s.rotation.x = Math.PI / 2; s.position.set(0, 2.4 + i * 0.95, 0); grp.add(s); }
    if (armDir) arm.rotation.y = -Math.atan2(armDir.z, armDir.x);
    const wp = [-0.65, 0, 0.65].map(dx => new THREE.Vector3(dx, 0.21, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), arm.rotation.y).add(new THREE.Vector3(x, base + h - 0.5, z)));
    poles[name] = { grp, wp, pos: new THREE.Vector3(x, base, z), h, top: new THREE.Vector3(x, base + h, z) };
    api.interactives.push({ object: p, id: 'pole', label: '电线杆', hint: name });
    return poles[name];
  }
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x0b0b12, roughness: 0.6 });
  function wire(a, b, sag = 0.6, r = 0.014) {
    const mid = a.clone().add(b).multiplyScalar(0.5); mid.y -= sag;
    const curve = new THREE.CatmullRomCurve3([a, mid, b]);
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, r, 5, false), wireMat); g.add(m); return m;
  }
  const link = (A, B, n = 3, sag = 0.6) => { for (let i = 0; i < n; i++) wire(A.wp[i], B.wp[i], sag); };

  const pA = pole('P1', -6.9, 5.4, 8, 0.22, 0.14, concrete, 0, new THREE.Vector3(0.52, 0, 0.85));
  const pB = pole('P2', 6.3, 2.7, 8.5, 0.18, 0.12, concrete, 0.15, new THREE.Vector3(0.52, 0, 0.85));
  const pC = pole('P3', -6.0, -12, 10, 0.18, 0.12, concrete, 0, new THREE.Vector3(1, 0, 0));
  const pD = pole('P4', 16.5, -8, 10, 0.18, 0.12, concrete, 0.15, new THREE.Vector3(1, 0, 0));
  const pE = pole('P5', 2, -25, 10, 0.18, 0.12, concrete, 0, new THREE.Vector3(1, 0, 0));
  link(pA, pB, 3, 0.9);
  link(pA, pC, 2, 0.5);
  link(pB, pD, 2, 0.5);
  link(pB, pE, 2, 0.8);
  link(pC, pE, 2, 0.6);
  link(pD, pE, 2, 0.6);
  // transformer + service drop on P2
  const tf = add(new THREE.CylinderGeometry(0.32, 0.32, 0.85, 16), new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.7 }), 6.3 + 0.45, 6.6, 2.7, { cast: true });
  add(box(0.9, 0.08, 0.08), steel, 6.3 + 0.3, 7.1, 2.7, { cast: true });
  wire(new THREE.Vector3(6.3, 7.3, 2.7), new THREE.Vector3(3.6, 3.4, 1.2), 0.25, 0.012);

  /* ---------- street lamp + vehicle signal arm on P2 ---------- */
  const armDir = new THREE.Vector3(1.6, 0, 1.55);
  const armLen = armDir.length();
  const armMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, armLen, 8), steel);
  armMesh.position.set(6.3 + armDir.x / 2, 0.15 + 5.6, 2.7 + armDir.z / 2);
  armMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), armDir.clone().normalize()); armMesh.castShadow = true; g.add(armMesh);
  const lampPos = new THREE.Vector3(6.3 + armDir.x, 0.15 + 5.6, 2.7 + armDir.z);
  const headMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.5, metalness: 0.5 });
  const glowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeaf2ff, emissiveIntensity: 2.2, roughness: 0.3 });
  add(box(0.7, 0.12, 0.36), headMat, lampPos.x, lampPos.y - 0.1, lampPos.z, { cast: true, rot: [0, -Math.PI / 4, 0] });
  const lampGlow = add(new THREE.PlaneGeometry(0.6, 0.28), glowMat, lampPos.x, lampPos.y - 0.17, lampPos.z, { rot: [-Math.PI / 2, 0, 0] });
  const lamp = new THREE.SpotLight(0xd6e4ff, 260, 40, 0.85, 0.55, 2);
  lamp.position.copy(lampPos).add(new THREE.Vector3(0, -0.2, 0)); lamp.target.position.set(lampPos.x - 0.5, 0, lampPos.z + 2.2); g.add(lamp); g.add(lamp.target);
  lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.bias = -0.0003; lamp.shadow.normalBias = 0.02; lamp.shadow.camera.near = 0.5; lamp.shadow.camera.far = 30;
  api.lamp = lamp; api.lampMeshes.push(lampGlow); api.lampMat = glowMat;
  api.interactives.push({ object: headMat ? lampGlow : lampGlow, id: 'lamp', label: '路灯', hint: '点击 开/关 路灯' });

  // vehicle signal hanging from the arm
  const sigGroup = new THREE.Group(); sigGroup.position.set(lampPos.x - 0.4, lampPos.y - 0.75, lampPos.z + 0.1); g.add(sigGroup);
  const hanger = add(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 8), steel, 0, 0.45, 0, { parent: sigGroup, cast: true });
  const housing = add(box(1.05, 0.34, 0.24), new THREE.MeshStandardMaterial({ color: 0x5a5f68, roughness: 0.6, metalness: 0.3 }), 0, 0, 0, { parent: sigGroup, cast: true });
  const mkLamp = (color, emissive, on, parent, x, y, z) => {
    const m = new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: on ? 2.8 : 0.0, roughness: 0.3 });
    const l = add(new THREE.CircleGeometry(0.1, 24), m, x, y, z, { parent }); return { mesh: l, mat: m };
  };
  const veh = {
    red: mkLamp(0x3a0a0a, 0xff3b2f, false, sigGroup, -0.33, 0, 0.125),
    yellow: mkLamp(0x3a3008, 0xffc23a, false, sigGroup, 0, 0, 0.125),
    green: mkLamp(0x083a1a, 0x2bff8a, true, sigGroup, 0.33, 0, 0.125),
  };
  const plate = add(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshStandardMaterial({ map: T.arrowSignTexture(), roughness: 0.6 }), 0.1, -0.55, 0.0, { parent: sigGroup });
  api.interactives.push({ object: housing, id: 'signal', label: '信号灯', hint: '点击 切换 红/绿' });

  /* ---------- pedestrian signal ---------- */
  const pedGroup = new THREE.Group(); pedGroup.position.set(2.3, 0.15, 4.6); g.add(pedGroup);
  const pedPole = add(new THREE.CylinderGeometry(0.045, 0.05, 2.5, 10), steel, 0, 1.25, 0, { parent: pedGroup, cast: true });
  const pedBox = add(box(0.32, 0.74, 0.2), new THREE.MeshStandardMaterial({ color: 0x6a707a, roughness: 0.6, metalness: 0.3 }), 0, 2.85, 0, { parent: pedGroup, cast: true });
  const ped = {
    red: mkLamp(0x3a0a0a, 0xff3b2f, false, pedGroup, 0, 3.03, 0.105),
    green: mkLamp(0x083a1a, 0x2bff8a, true, pedGroup, 0, 2.67, 0.105),
  };
  api.interactives.push({ object: pedBox, id: 'signal', label: '行人信号灯', hint: '点击 切换 红/绿' });
  api.signals = {
    green: true,
    toggle() {
      this.green = !this.green;
      ped.green.mat.emissiveIntensity = this.green ? 2.8 : 0; ped.red.mat.emissiveIntensity = this.green ? 0 : 2.8;
      veh.green.mat.emissiveIntensity = this.green ? 2.8 : 0; veh.red.mat.emissiveIntensity = this.green ? 0 : 2.8;
      return this.green;
    },
  };

  /* ---------- signs ---------- */
  add(new THREE.PlaneGeometry(0.66, 0.5), new THREE.MeshStandardMaterial({ map: T.parkingSignTexture(), roughness: 0.5 }), 6.3, 2.65, 2.7 + 0.19);
  add(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshStandardMaterial({ map: T.noParkingTexture(), roughness: 0.5 }), 6.3, 3.9, 2.7 + 0.19);
  // small arrow sign near the bike
  const arrowGroup = new THREE.Group(); arrowGroup.position.set(-4.3, 0.15, 5.6); g.add(arrowGroup);
  add(new THREE.CylinderGeometry(0.03, 0.03, 1.7, 8), steel, 0, 0.85, 0, { parent: arrowGroup, cast: true });
  const arrowSign = add(box(0.46, 0.46, 0.03), new THREE.MeshStandardMaterial({ map: T.arrowSignTexture(), roughness: 0.5 }), 0, 1.55, 0, { parent: arrowGroup, cast: true });
  api.interactives.push({ object: arrowSign, id: 'parking', label: '驻车场指示牌', hint: '停车场 → 左转' });

  return api;
}
