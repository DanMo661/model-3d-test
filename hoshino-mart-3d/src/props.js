// Props: roof sign, AC units, ATM, vending machine, bicycle, A-frame board, trash, post box, hedges, trees.
import * as THREE from 'three';
import * as T from './textures.js';

export function buildProps(ctx) {
  const store = ctx.store;
  const g = new THREE.Group(); g.name = 'props';
  const api = { group: g, interactives: [], anims: [], update: null, trigger: null };

  const add = (geo, mat, x, y, z, o = {}) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
    m.castShadow = o.cast ?? true; m.receiveShadow = o.recv ?? true;
    if (o.rot) m.rotation.set(o.rot[0], o.rot[1], o.rot[2]);
    (o.parent || g).add(m); return m;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

  /* ---------- roof sign ---------- */
  const signTex = T.roofSignTexture();
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.6, roughness: 0.5 });
  const signSide = new THREE.MeshStandardMaterial({ color: 0xd9dde3, roughness: 0.6, metalness: 0.3 });
  const roofSign = add(box(0.95, 2.0, 0.24), [signSide, signSide, signSide, signSide, signMat, signMat], 0.2, store.roofY + 1.25, -2.3);
  add(box(0.08, 0.5, 0.08), signSide, -0.15, store.roofY + 0.25, -2.3); add(box(0.08, 0.5, 0.08), signSide, 0.55, store.roofY + 0.25, -2.3);
  api.interactives.push({ object: roofSign, id: 'roofSign', label: '屋顶招牌「24 時間営業」', hint: '点击 闪烁' });
  const roofSignLight = { visible: true };

  /* ---------- AC units ---------- */
  const grill = T.acGrillTexture();
  const acBody = new THREE.MeshStandardMaterial({ color: 0xd9dde3, roughness: 0.7 });
  const fans = [];
  const acUnit = (x) => {
    const u = add(box(0.9, 0.7, 0.36), [acBody, acBody, acBody, acBody, new THREE.MeshStandardMaterial({ map: grill, roughness: 0.7 }), acBody], x, store.roofY + 0.36, -2.4);
    const fan = add(new THREE.CircleGeometry(0.2, 24), new THREE.MeshStandardMaterial({ color: 0x30343c, roughness: 0.5 }), x, store.roofY + 0.36, -2.4 + 0.19, { cast: false });
    for (let i = 0; i < 3; i++) { const b = add(box(0.36, 0.03, 0.01), new THREE.MeshStandardMaterial({ color: 0x8a9099, roughness: 0.5 }), 0, 0, 0.005, { parent: fan, cast: false }); b.rotation.z = i * Math.PI * 2 / 3; }
    fans.push(fan);
    api.interactives.push({ object: u, id: 'ac', label: '空调外机', hint: '点击 启/停 风扇' });
    return u;
  };
  acUnit(-3.95); acUnit(-2.95);
  api.fans = fans; api.fansOn = true;

  /* ---------- ATM + vending machine ---------- */
  const atmTex = T.atmTexture(), vendTex = T.vendingTexture();
  const atmBody = new THREE.MeshStandardMaterial({ color: 0x5b6070, roughness: 0.6 });
  const atm = add(box(0.75, 1.35, 0.65), [atmBody, atmBody, atmBody, atmBody, new THREE.MeshStandardMaterial({ map: atmTex, emissive: 0x4ec3ff, emissiveMap: atmTex, emissiveIntensity: 0.9, roughness: 0.5 }), atmBody], 1.4, 0.15 + 0.675, 4.1);
  api.interactives.push({ object: atm, id: 'atm', label: 'ATM', hint: '点击 屏幕闪烁' });
  const vendBody = new THREE.MeshStandardMaterial({ color: 0xc8202a, roughness: 0.5 });
  const vend = add(box(0.85, 1.83, 0.6), [vendBody, vendBody, vendBody, vendBody, new THREE.MeshStandardMaterial({ map: vendTex, emissive: 0xffffff, emissiveMap: vendTex, emissiveIntensity: 0.4, roughness: 0.5 }), vendBody], 2.35, 0.15 + 0.915, 3.85);
  const vendLight = new THREE.PointLight(0xff6a6a, 3, 4, 2); vendLight.position.set(2.35, 1.4, 4.4); g.add(vendLight);
  api.interactives.push({ object: vend, id: 'vending', label: '自动售货机', hint: '点击 掉出一罐饮料' });
  const can = add(new THREE.CylinderGeometry(0.033, 0.033, 0.12, 16), new THREE.MeshStandardMaterial({ color: 0x2f7fd0, metalness: 0.8, roughness: 0.3 }), 2.35, 0.5, 4.2, { cast: false });
  can.visible = false; api.can = can; api.canState = null;

  /* ---------- bicycle ---------- */
  const bike = new THREE.Group(); bike.position.set(-4.0, 0.15, 4.6); bike.rotation.y = 0.1; g.add(bike);
  const teal = new THREE.MeshStandardMaterial({ color: 0x1f7f86, roughness: 0.35, metalness: 0.4 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xc8ced4, roughness: 0.3, metalness: 0.9 });
  const saddleMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 });
  const spokeTex = T.spokeTexture();
  const spokeMat = new THREE.MeshStandardMaterial({ map: spokeTex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.4, metalness: 0.6 });
  const tube = (a, b, r, mat, parent = bike) => {
    const dir = new THREE.Vector3().subVectors(b, a); const len = dir.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
    m.position.copy(a).addScaledVector(dir, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    m.castShadow = true; parent.add(m); return m;
  };
  const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
  const wheel = (x) => {
    const w = new THREE.Group(); w.position.set(x, 0.33, 0); bike.add(w);
    add(new THREE.TorusGeometry(0.33, 0.028, 10, 32), rubber, 0, 0, 0, { parent: w });
    add(new THREE.CircleGeometry(0.31, 24), spokeMat, 0, 0, 0, { parent: w, cast: false });
    add(new THREE.CylinderGeometry(0.04, 0.04, 0.08, 12), chrome, 0, 0, 0, { parent: w, rot: [Math.PI / 2, 0, 0] });
    return w;
  };
  const wf = wheel(0.55), wr = wheel(-0.55);
  // step-through frame
  tube(V(0.45, 0.98), V(-0.05, 0.36), 0.024, teal);                 // down tube
  tube(V(-0.05, 0.36), V(-0.26, 0.86), 0.022, teal);               // seat tube
  tube(V(0.42, 0.72), V(-0.2, 0.75), 0.02, teal);                  // low top tube
  tube(V(0.43, 0.78), V(0.47, 1.04), 0.026, teal);                 // head tube
  [-0.05, 0.05].forEach(dz => { tube(V(-0.05, 0.36, dz), V(-0.55, 0.33, dz * 1.4), 0.012, teal); tube(V(-0.26, 0.86, dz * 0.5), V(-0.55, 0.33, dz * 1.4), 0.011, teal); });
  [-0.05, 0.05].forEach(dz => tube(V(0.46, 0.95, dz), V(0.55, 0.33, dz * 1.3), 0.014, teal));
  tube(V(0.47, 1.04), V(0.42, 1.1), 0.02, chrome);                 // stem
  tube(V(0.42, 1.1, -0.27), V(0.42, 1.1, 0.27), 0.016, chrome);    // handlebar
  tube(V(0.42, 1.1, -0.27), V(0.42, 1.1, -0.16), 0.022, saddleMat); tube(V(0.42, 1.1, 0.16), V(0.42, 1.1, 0.27), 0.022, saddleMat);
  tube(V(-0.26, 0.86), V(-0.3, 0.98), 0.016, chrome);              // seat post
  add(box(0.26, 0.06, 0.16), saddleMat, -0.3, 1.0, 0, { parent: bike });
  add(new THREE.TorusGeometry(0.36, 0.018, 6, 20, Math.PI * 0.7), teal, 0.55, 0.33, 0, { parent: bike, rot: [0, 0, Math.PI * 0.15] });
  add(new THREE.TorusGeometry(0.36, 0.018, 6, 20, Math.PI * 0.8), teal, -0.55, 0.33, 0, { parent: bike, rot: [0, 0, Math.PI * 0.3] });
  // basket (wire mesh)
  const meshTex = T.meshTexture();
  const meshMat = new THREE.MeshStandardMaterial({ map: meshTex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.6, color: 0x9aa3ad });
  add(box(0.34, 0.26, 0.38), meshMat, 0.62, 0.84, 0, { parent: bike });
  add(box(0.36, 0.02, 0.4), chrome, 0.62, 0.97, 0, { parent: bike });
  // rear rack, chain guard, cranks, kickstand
  add(box(0.36, 0.02, 0.14), chrome, -0.55, 0.72, 0, { parent: bike });
  tube(V(-0.4, 0.71, -0.06), V(-0.55, 0.34, -0.06), 0.008, chrome); tube(V(-0.4, 0.71, 0.06), V(-0.55, 0.34, 0.06), 0.008, chrome);
  add(box(0.46, 0.09, 0.03), teal, -0.3, 0.38, 0.07, { parent: bike });
  add(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 20), chrome, -0.05, 0.36, 0.06, { parent: bike, rot: [Math.PI / 2, 0, 0] });
  tube(V(-0.05, 0.36, 0.08), V(0.08, 0.24, 0.12), 0.01, chrome); tube(V(-0.05, 0.36, -0.08), V(-0.18, 0.48, -0.12), 0.01, chrome);
  add(box(0.1, 0.03, 0.06), saddleMat, 0.08, 0.24, 0.14, { parent: bike }); add(box(0.1, 0.03, 0.06), saddleMat, -0.18, 0.48, -0.14, { parent: bike });
  tube(V(-0.1, 0.33, 0.05), V(-0.22, 0.0, 0.2), 0.01, chrome);
  add(new THREE.SphereGeometry(0.03, 10, 8), chrome, 0.42, 1.16, 0.08, { parent: bike }); // bell
  bike.rotation.z = 0.06;
  api.interactives.push({ object: bike, id: 'bike', label: '自行车', hint: '点击 按铃' });
  api.bike = bike;

  /* ---------- A-frame board ---------- */
  const aTex = T.aFrameTexture();
  const aframe = new THREE.Group(); aframe.position.set(-0.9, 0.15, 4.9); aframe.rotation.y = -0.5; g.add(aframe);
  const boardMat = new THREE.MeshStandardMaterial({ map: aTex, roughness: 0.6 });
  const backMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2e, roughness: 0.6 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.6 });
  const mkSide = (sign) => {
    const s = new THREE.Group(); s.position.y = 0.78; aframe.add(s);
    const b = add(box(0.56, 0.76, 0.02), sign > 0 ? boardMat : backMat, 0, -0.38, 0, { parent: s }); b.rotation.x = sign * 0.26; b.position.z = sign * 0.1;
    [[-0.29, -0.4], [0.29, -0.4]].forEach(([dx]) => { const leg = add(box(0.03, 0.82, 0.03), white, dx, -0.4, sign * 0.1, { parent: s }); leg.rotation.x = sign * 0.26; });
    return b;
  };
  mkSide(1); mkSide(-1);
  api.interactives.push({ object: aframe, id: 'aframe', label: '广告牌 100円', hint: '点击 转一圈' });
  api.aframe = aframe;

  /* ---------- trash bags + recycling box ---------- */
  const bagMat = new THREE.MeshStandardMaterial({ color: 0x0c0c12, roughness: 0.25, metalness: 0.1 });
  const bags = new THREE.Group(); bags.position.set(-5.1, 0, 2.6); g.add(bags);
  [[-0.3, 0.27, 0, 0.3], [0.15, 0.25, 0.25, 0.28], [-0.05, 0.22, -0.35, 0.26]].forEach(([x, y, z, r]) => {
    const b = add(new THREE.SphereGeometry(r, 14, 12), bagMat, x, y, z, { parent: bags }); b.scale.set(1, 0.92, 1); b.rotation.y = x * 7;
    add(new THREE.ConeGeometry(0.05, 0.12, 6), bagMat, x, y + r * 0.92, z, { parent: bags });
  });
  api.interactives.push({ object: bags, id: 'trash', label: '垃圾袋', hint: '今晚是可燃垃圾日' });
  add(box(0.55, 0.75, 0.45), new THREE.MeshStandardMaterial({ color: 0xe0b32a, roughness: 0.6 }), -5.3, 0.375, 1.4);
  add(box(0.58, 0.12, 0.48), new THREE.MeshStandardMaterial({ color: 0xd7262b, roughness: 0.6 }), -5.3, 0.81, 1.4);

  /* ---------- post box + wooden pole (near sidewalk) ---------- */
  const red = new THREE.MeshStandardMaterial({ color: 0xd7212a, roughness: 0.45, metalness: 0.2 });
  const post = new THREE.Group(); post.position.set(0.6, 0.15, 11.0); g.add(post);
  add(new THREE.CylinderGeometry(0.05, 0.06, 0.5, 10), chrome, 0, 0.25, 0, { parent: post });
  add(new THREE.CylinderGeometry(0.28, 0.28, 0.8, 24), red, 0, 0.9, 0, { parent: post });
  add(new THREE.SphereGeometry(0.28, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), red, 0, 1.3, 0, { parent: post });
  add(box(0.3, 0.05, 0.06), new THREE.MeshStandardMaterial({ color: 0x1a1a1a }), 0, 1.12, 0.27, { parent: post });
  add(box(0.22, 0.14, 0.01), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), 0, 0.95, 0.285, { parent: post });
  api.interactives.push({ object: post, id: 'post', label: '邮筒', hint: '日本邮便 〒' });
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a3a, roughness: 0.95 });
  const wpole = add(new THREE.CylinderGeometry(0.11, 0.14, 7.5, 10), wood, 0.3, 0.15 + 3.75, 11.6);
  add(box(0.4, 0.5, 0.35), new THREE.MeshStandardMaterial({ color: 0x8a8f96, roughness: 0.6, metalness: 0.3 }), 0.3 + 0.3, 3.1, 11.6);
  add(box(0.9, 0.08, 0.08), chrome, 0.3, 6.8, 11.6);

  /* ---------- hedges & trees ---------- */
  const leafMats = [0x2d7a78, 0x358a86, 0x276a66, 0x3f8f88].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, flatShading: true }));
  const rand = T.rng(42);
  const bush = (x, z, r, { base = 0.15, n = 5, sy = 1.0, y = 0 } = {}) => {
    const grp = new THREE.Group(); grp.position.set(x, base, z); g.add(grp);
    for (let i = 0; i < n; i++) {
      const rr = r * (0.55 + rand() * 0.4);
      const m = add(new THREE.IcosahedronGeometry(rr, 1), leafMats[i % leafMats.length], (rand() - 0.5) * r * 0.9, y + r * 0.75 + (rand() - 0.5) * r * 0.5, (rand() - 0.5) * r * 0.9, { parent: grp });
      m.scale.set(1, sy, 1);
    }
    api.interactives.push({ object: grp, id: 'bush', label: '灌木', hint: '点击 摇一摇' });
    return grp;
  };
  api.bushes = [];
  api.bushes.push(bush(-5.6, 11.3, 1.5, { sy: 1.4 })); api.bushes.push(bush(-3.3, 11.2, 1.6, { sy: 1.4 }));
  api.bushes.push(bush(-2.0, 11.1, 1.0, { sy: 1.3 }));
  const tree = (x, z, h, r) => {
    add(new THREE.CylinderGeometry(0.08, 0.12, h, 8), wood, x, 0.15 + h / 2, z);
    return bush(x, z, r, { y: h });
  };
  tree(13.0, -2.5, 1.8, 1.3); tree(8, -5, 2.6, 0.9);
  tree(-12.5, -10.5, 2.2, 1.6); tree(19, -6, 2.4, 1.7);

  /* ---------- animation system ---------- */
  api.animate = (dur, fn) => api.anims.push({ t: 0, dur, fn });
  let bell = 0;
  api.trigger = (id) => {
    switch (id) {
      case 'bike': bell = 1.2; api.animate(1.6, k => { bike.rotation.z = 0.06 + Math.sin(k * 28) * 0.08 * (1 - k); }); break;
      case 'aframe': { const s = aframe.rotation.y; api.animate(1.1, k => { aframe.rotation.y = s + k * Math.PI * 2; }); break; }
      case 'roofSign': api.animate(1.8, k => { const on = Math.floor(k * 6) % 2 === 0; signMat.emissiveIntensity = on ? 0.6 : 0.05; roofSignLight.visible = on; }); break;
      case 'ac': api.fansOn = !api.fansOn; break;
      case 'vending': can.visible = true; can.position.set(2.35, 0.55, 4.2); can.rotation.set(0, 0, 0); api.canState = { vy: 0, t: 0 }; break;
      case 'atm': api.animate(1.2, k => { const f = Math.sin(k * 40) > 0 ? 1.4 : 0.2; atm.material[4].emissiveIntensity = f; }); break;
      case 'bush': break;
    }
  };
  api.update = (dt, t) => {
    for (let i = api.anims.length - 1; i >= 0; i--) { const a = api.anims[i]; a.t += dt; const k = Math.min(1, a.t / a.dur); a.fn(k); if (k >= 1) api.anims.splice(i, 1); }
    if (api.fansOn) fans.forEach((f, i) => { f.rotation.z += dt * (18 + i * 2); });
    if (api.canState) {
      const s = api.canState; s.t += dt; s.vy -= 9.8 * dt; can.position.y += s.vy * dt; can.rotation.x += dt * 6;
      if (can.position.y <= 0.15 + 0.035) { can.position.y = 0.15 + 0.035; s.vy = 0; can.rotation.x = Math.PI / 2; can.position.z += dt * 0.4; }
      if (s.t > 4) { can.visible = false; api.canState = null; }
    }
  };
  return api;
}
