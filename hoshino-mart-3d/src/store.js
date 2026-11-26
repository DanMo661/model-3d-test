// HOSHINO MART — the convenience store building, its glowing fascia and interior.
import * as THREE from 'three';
import * as T from './textures.js';

export function buildStore(ctx) {
  const g = new THREE.Group(); g.name = 'store';
  const x0 = -4.5, x1 = 3.5, W = x1 - x0, cx = (x0 + x1) / 2;      // 8 m wide
  const D = 7, z0 = -3.5, z1 = 3.5;                                 // 7 m deep, front faces +Z
  const wallH = 3.05, baseY = 0.15, fasciaH = 0.7, parapetH = 0.35;
  const yWallTop = baseY + wallH, yFascia = yWallTop + fasciaH, yRoof = yFascia + parapetH;

  const api = { group: g, interactives: [], lights: {}, doors: null, roofY: yRoof, x0, x1, z0, z1 };

  /* materials */
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xcfc6cc, roughness: 0.92 });
  const innerMat = new THREE.MeshStandardMaterial({ color: 0xf3f0ea, roughness: 0.95 });
  const fasciaMat = new THREE.MeshStandardMaterial({ color: 0xfaf5ea, emissive: 0xfff3d6, emissiveIntensity: 0.85, roughness: 0.6 });
  const parapetMat = new THREE.MeshStandardMaterial({ color: 0x2a3470, roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x38428c, roughness: 0.9 });
  const alu = new THREE.MeshStandardMaterial({ color: 0x9aa4ae, metalness: 0.7, roughness: 0.35 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x2a2d36, roughness: 0.6 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, transmission: 0.9, roughness: 0.02, metalness: 0, ior: 1.5, thickness: 0.02,
    envMapIntensity: 1.6, clearcoat: 1, clearcoatRoughness: 0.02, side: THREE.DoubleSide,
  });

  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const add = (geo, mat, x, y, z, o = {}) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
    m.castShadow = o.cast !== false; m.receiveShadow = o.recv !== false;
    if (o.rot) m.rotation.set(o.rot[0], o.rot[1], o.rot[2]);
    (o.parent || g).add(m); return m;
  };
  const plane = (w, h, mat, x, y, z, rx = 0, ry = 0, o = {}) => {
    const m = add(new THREE.PlaneGeometry(w, h), mat, x, y, z, { cast: false, ...o });
    m.rotation.set(rx, ry, 0); return m;
  };

  /* slab + walls */
  add(box(W + 0.3, baseY, D + 0.3), new THREE.MeshStandardMaterial({ color: 0x8a8494, roughness: 0.9 }), cx, baseY / 2, 0);
  add(box(0.2, wallH, D), wallMat, x0, baseY + wallH / 2, 0);
  add(box(0.2, wallH, D), wallMat, x1, baseY + wallH / 2, 0);
  add(box(W, wallH, 0.2), wallMat, cx, baseY + wallH / 2, z0);
  add(box(3.7, 0.5, 0.2), wallMat, (x0 - 0.8) / 2, baseY + 0.25, z1);          // sill under window
  add(box(W, 0.45, 0.2), wallMat, cx, yWallTop - 0.225, z1);                    // header
  add(box(2.7, wallH, 0.2), wallMat, (1.0 + x1) / 2, baseY + wallH / 2, z1);    // solid right section
  add(box(0.12, 2.6, 0.14), alu, -0.76, baseY + 1.3, z1);
  add(box(0.12, 2.6, 0.14), alu, 0.96, baseY + 1.3, z1);

  /* interior lining */
  const floorTex = T.floorTileTexture(); floorTex.repeat.set(W / 1.2, D / 1.2);
  plane(D - 0.2, wallH, innerMat, x0 + 0.11, baseY + wallH / 2, 0, 0, Math.PI / 2);
  plane(D - 0.2, wallH, innerMat, x1 - 0.11, baseY + wallH / 2, 0, 0, -Math.PI / 2);
  plane(W - 0.2, wallH, innerMat, cx, baseY + wallH / 2, z0 + 0.11);
  plane(W - 0.2, D - 0.2, new THREE.MeshStandardMaterial({ color: 0xd9d6cf, roughness: 0.95 }), cx, yWallTop, 0, Math.PI / 2);
  plane(W - 0.2, D - 0.2, new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.3, envMapIntensity: 0.5 }), cx, baseY + 0.002, 0, -Math.PI / 2);

  /* window + frames */
  plane(3.6, 2.15, glass, -2.7, baseY + 0.5 + 1.075, z1 + 0.02);
  [-4.44, -3.3, -2.16, -0.96].forEach(x => add(box(0.07, 2.25, 0.08), alu, x, baseY + 0.5 + 1.075, z1 + 0.04));
  add(box(3.7, 0.07, 0.08), alu, -2.7, baseY + 0.5 + 2.15 + 0.02, z1 + 0.04);
  add(box(3.7, 0.07, 0.08), alu, -2.7, baseY + 0.48, z1 + 0.04);
  plane(1.4, 0.1, new THREE.MeshStandardMaterial({ color: 0x7fd6a8, emissive: 0x2f8f6a, emissiveIntensity: 0.5, transparent: true, opacity: 0.85 }), -2.7, baseY + 1.55, z1 + 0.035);

  /* sliding door */
  const mkPanel = (xc, z) => {
    const p = new THREE.Group(); p.position.set(xc, baseY + 1.27, z);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 2.5), glass); gl.position.z = 0.01; p.add(gl);
    [[0, 1.22, 0.8, 0.06], [0, -1.22, 0.8, 0.06], [-0.38, 0, 0.05, 2.5], [0.38, 0, 0.05, 2.5]].forEach(([dx, dy, w, h]) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), alu); b.position.set(dx, dy, 0); b.castShadow = true; p.add(b);
    });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 0.06), alu); bar.position.set(0, -0.3, 0.05); p.add(bar);
    g.add(p); return p;
  };
  const panelL = mkPanel(-0.3, z1 + 0.02), panelR = mkPanel(0.5, z1 + 0.07);
  api.doors = { panels: [panelL, panelR], open: false, t: 0, baseX: [-0.3, 0.5] };
  api.interactives.push({ object: panelL, id: 'door', label: '自动门', hint: '点击 开/关 门' });
  api.interactives.push({ object: panelR, id: 'door', label: '自动门', hint: '点击 开/关 门' });

  /* awning over the left part of the window */
  const awning = add(box(1.8, 0.06, 0.9), new THREE.MeshStandardMaterial({ color: 0xb4a3d8, roughness: 0.7 }), -3.5, 2.82, z1 + 0.45, { rot: [0.12, 0, 0] });
  add(box(1.8, 0.25, 0.04), new THREE.MeshStandardMaterial({ color: 0xb4a3d8, roughness: 0.7 }), -3.5, 2.72, z1 + 0.9);

  /* fascia, text, parapet, roof */
  add(box(W + 0.4, fasciaH, D + 0.4), fasciaMat, cx, yWallTop + fasciaH / 2, 0);
  const fasciaTex = T.fasciaTexture();
  const fasciaFace = new THREE.MeshStandardMaterial({ map: fasciaTex, emissive: 0xffffff, emissiveMap: fasciaTex, emissiveIntensity: 0.85, roughness: 0.6 });
  const fasciaPlane = plane(W + 0.4, fasciaH, fasciaFace, cx, yWallTop + fasciaH / 2, z1 + 0.21);
  api.interactives.push({ object: fasciaPlane, id: 'lights', label: '店内灯光 / 招牌', hint: '点击 开/关 灯' });
  add(box(W + 0.3, parapetH, D + 0.3), parapetMat, cx, yFascia + parapetH / 2, 0);
  plane(W + 0.3, D + 0.3, roofMat, cx, yRoof, 0, -Math.PI / 2);

  /* wall-mounted box on the left wall */
  add(box(0.12, 0.5, 0.35), new THREE.MeshStandardMaterial({ color: 0x3f8f6a, roughness: 0.6 }), x0 - 0.16, 1.7, 2.2);
  add(box(0.3, 0.2, 0.4), new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.8 }), x0 - 0.25, 2.2, 1.4);

  /* ---- interior ---- */
  const panelMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1d6, emissiveIntensity: 1.8, roughness: 0.4 });
  const panels = [];
  [[-2.6, 1.4], [-2.6, -1.2], [1.2, 1.4], [1.2, -1.2]].forEach(([x, z]) => { panels.push(add(box(1.2, 0.04, 0.25), panelMat, x, yWallTop - 0.03, z, { cast: false })); });

  const interior = [];
  [[-2.4, 2.7, 0.6], [1.2, 2.7, 0.4], [-0.6, 2.7, -1.8]].forEach(([x, y, z]) => {
    const l = new THREE.PointLight(0xffe6c0, 42, 12, 2); l.position.set(x, y, z); g.add(l); interior.push(l);
  });
  const spill = new THREE.SpotLight(0xffdcae, 40, 26, 1.0, 0.6, 2);
  spill.position.set(0.1, 2.9, 2.9); spill.target.position.set(0.1, 0, 9); g.add(spill); g.add(spill.target);
  spill.castShadow = true; spill.shadow.mapSize.set(1024, 1024); spill.shadow.bias = -0.0004; spill.shadow.normalBias = 0.02; spill.shadow.camera.near = 0.2; spill.shadow.camera.far = 26;
  const rect = new THREE.RectAreaLight(0xfff1d8, 1.4, W + 0.4, fasciaH);
  rect.position.set(cx, yWallTop + fasciaH / 2, z1 + 0.26); rect.lookAt(cx, yWallTop + fasciaH / 2, 10); g.add(rect);
  api.lights = { interior, spill, rect, panelMat, fasciaMats: [fasciaMat, fasciaFace], on: true };

  // shelves
  const shelfSide = new THREE.MeshStandardMaterial({ color: 0xcfcac0, roughness: 0.8 });
  const shelfFace = (seed, rows) => new THREE.MeshStandardMaterial({ map: T.shelfTexture(seed, rows), roughness: 0.7 });
  const gondola = (x, z) => add(box(2.0, 1.45, 0.55), [shelfSide, shelfSide, shelfSide, shelfSide, shelfFace(3, 4), shelfFace(5, 4)], x, baseY + 0.725, z);
  gondola(-2.0, 0.4); gondola(-2.0, -1.4);
  add(box(4.5, 1.9, 0.45), [shelfSide, shelfSide, shelfSide, shelfSide, shelfFace(9, 5), shelfSide], -1.8, baseY + 0.95, z0 + 0.4);
  add(box(1.6, 1.1, 0.35), [shelfSide, shelfSide, shelfSide, shelfSide, shelfFace(13, 3), shelfFace(17, 3)], -3.4, baseY + 0.55, z1 - 0.45);
  // counter
  add(box(2.2, 0.95, 0.65), new THREE.MeshStandardMaterial({ color: 0xece6dc, roughness: 0.6 }), 1.6, baseY + 0.475, 0.9);
  add(box(0.42, 0.3, 0.38), darkMat, 1.1, baseY + 1.1, 0.9);
  add(box(0.6, 0.45, 0.45), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 0.8, roughness: 0.05, thickness: 0.01, transparent: true }), 2.2, baseY + 1.18, 0.9, { cast: false });
  add(box(0.56, 0.05, 0.4), new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xff9a2a, emissiveIntensity: 0.8 }), 2.2, baseY + 0.99, 0.9, { cast: false });
  add(box(0.8, 1.0, 0.6), new THREE.MeshStandardMaterial({ color: 0xdfe3e8, roughness: 0.7 }), 2.8, baseY + 0.5, z0 + 0.6);
  plane(1.0, 1.4, new THREE.MeshStandardMaterial({ map: T.shelfTexture(21, 3), roughness: 0.8 }), -3.5, baseY + 1.8, z0 + 0.13);
  plane(0.9, 0.5, new THREE.MeshStandardMaterial({ map: T.shelfTexture(23, 1), roughness: 0.8 }), 1.0, baseY + 2.1, z0 + 0.13);

  // welcome mat on the sidewalk
  plane(1.5, 0.8, new THREE.MeshStandardMaterial({ map: T.welcomeMatTexture(), roughness: 0.9 }), 0.1, baseY + 0.012, z1 + 0.6, -Math.PI / 2);

  /* per-frame update: door animation */
  api.update = (dt) => {
    const d = api.doors;
    const target = d.open ? 1 : 0;
    d.t += (target - d.t) * Math.min(1, dt * 4.5);
    d.panels[0].position.x = d.baseX[0] - 0.78 * d.t;
    d.panels[1].position.x = d.baseX[1] - 0.78 * d.t;
  };

  api.setLights = (on) => {
    api.lights.on = on;
    interior.forEach(l => { l.visible = on; });
    spill.visible = on; rect.visible = on;
    panelMat.emissiveIntensity = on ? 1.8 : 0.0; panelMat.color.set(on ? 0xffffff : 0x555a66);
    fasciaMat.emissiveIntensity = on ? 0.85 : 0.0; fasciaFace.emissiveIntensity = on ? 0.85 : 0.0;
    fasciaMat.color.set(on ? 0xfaf5ea : 0x8e8a86); fasciaFace.color.set(on ? 0xffffff : 0x6a6664);
  };
  api.toggleDoor = () => { api.doors.open = !api.doors.open; return api.doors.open; };

  return api;
}
