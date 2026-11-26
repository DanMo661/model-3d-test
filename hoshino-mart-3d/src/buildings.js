// Surrounding buildings: dark-blue apartment on the left, houses behind the store, right-side buildings.
import * as THREE from 'three';
import * as T from './textures.js';

export function buildBuildings(ctx) {
  const g = new THREE.Group(); g.name = 'buildings';
  const api = { group: g, interactives: [], pinkLight: null };
  const add = (geo, mat, x, y, z, o = {}) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
    m.castShadow = o.cast ?? true; m.receiveShadow = o.recv ?? true;
    if (o.rot) m.rotation.set(o.rot[0], o.rot[1], o.rot[2]);
    (o.parent || g).add(m); return m;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

  const frameMat = new THREE.MeshStandardMaterial({ color: 0xeef0f4, roughness: 0.6 });
  const litWarm = (i = 1.3) => new THREE.MeshStandardMaterial({ color: 0x6b5a2a, emissive: 0xffd98a, emissiveIntensity: i * 0.55, roughness: 0.5 });
  const litCool = (i = 0.9) => new THREE.MeshStandardMaterial({ color: 0x8a94a8, emissive: 0xe8f0ff, emissiveIntensity: i * 0.55, roughness: 0.5 });
  const darkGlass = new THREE.MeshStandardMaterial({ color: 0x0c0e22, roughness: 0.12, metalness: 0.3, envMapIntensity: 1.5 });

  function window_(parent, w, h, x, y, z, { glass = litWarm(), panes = 2, face = '+z', frame = 0.06 } = {}) {
    const grp = new THREE.Group(); grp.position.set(x, y, z);
    grp.rotation.y = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 }[face];
    parent.add(grp);
    add(new THREE.PlaneGeometry(w + frame * 2, h + frame * 2), frameMat, 0, 0, 0, { parent: grp, cast: false });
    add(new THREE.PlaneGeometry(w, h), glass, 0, 0, 0.01, { parent: grp, cast: false });
    for (let i = 1; i < panes; i++) add(new THREE.PlaneGeometry(frame, h), frameMat, -w / 2 + i * (w / panes), 0, 0.02, { parent: grp, cast: false });
    return grp;
  }

  function gableRoof(w, d, rise, overhang, tileMat) {
    const grp = new THREE.Group();
    const half = d / 2 + overhang, slopeLen = Math.sqrt(half * half + rise * rise), angle = Math.atan2(rise, half);
    [1, -1].forEach(sign => {
      const slope = add(new THREE.BoxGeometry(w + overhang * 2, 0.12, slopeLen), tileMat, 0, rise / 2 + 0.05, sign * half / 2, { parent: grp, rot: [sign * angle, 0, 0] });
    });
    const tri = new THREE.Shape(); tri.moveTo(-d / 2, 0); tri.lineTo(d / 2, 0); tri.lineTo(0, rise); tri.closePath();
    const triGeo = new THREE.ShapeGeometry(tri);
    const gableMat = new THREE.MeshStandardMaterial({ color: 0x3b3350, roughness: 0.9, side: THREE.DoubleSide });
    [1, -1].forEach(sign => add(triGeo, gableMat, sign * w / 2, 0, 0, { parent: grp, rot: [0, sign * Math.PI / 2, 0] }));
    return grp;
  }
  const tileTex = T.roofTileTexture();
  const roofMat = (rep, tint = 0xffffff) => { const t = tileTex.clone(); t.needsUpdate = true; t.repeat.set(rep[0], rep[1]); return new THREE.MeshStandardMaterial({ map: t, color: tint, roughness: 0.75 }); };

  /* ---------- left: dark navy 3-story apartment ---------- */
  const left = new THREE.Group(); left.position.x = -0.3; g.add(left);
  const leftMat = new THREE.MeshStandardMaterial({ color: 0x3a4288, roughness: 0.9 });
  add(box(7.1, 9, 15), leftMat, -10.45, 4.5, -0.5, { parent: left });
  add(box(7.3, 0.35, 15.2), new THREE.MeshStandardMaterial({ color: 0x1f2450, roughness: 0.9 }), -10.45, 9.1, -0.5, { parent: left });
  // front face (z = 7)
  const fz = 7.01;
  window_(left, 1.2, 1.5, -8.75, 5.65, fz, { glass: litWarm(1.4) });
  window_(left, 0.9, 1.6, -7.5, 5.65, fz, { glass: litCool(0.8) });
  window_(left, 1.3, 1.7, -8.6, 2.6, fz, { glass: darkGlass });
  window_(left, 1.2, 1.3, -10.3, 5.65, fz, { glass: darkGlass });
  // side face (x = -6.9) facing the store
  window_(left, 1.2, 1.0, -6.89, 5.0, 3.0, { face: '+x', glass: litCool(0.7) });
  window_(left, 1.0, 1.0, -6.89, 1.8, 1.0, { face: '+x', glass: darkGlass });
  // porch post + lavender wall lamp
  add(box(0.5, 2.6, 0.5), new THREE.MeshStandardMaterial({ color: 0x3a3a44, roughness: 0.8 }), -6.6, 1.3, 7.3, { parent: left });
  const pinkLampMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xd9a0ff, emissiveIntensity: 2.5, roughness: 0.3 });
  const pinkLamp = add(box(0.14, 0.22, 0.12), pinkLampMat, -6.82, 2.4, 5.0, { parent: left });
  const pink = new THREE.PointLight(0xff9fd0, 11, 10, 2); pink.position.set(-6.3, 2.2, 5.0); left.add(pink);
  api.pinkLight = pink; api.pinkLampMat = pinkLampMat;
  api.interactives.push({ object: pinkLamp, id: 'pink', label: '壁灯', hint: '点击 开/关 淡紫色壁灯' });

  /* ---------- houses behind / beside the store ---------- */
  // H1: tall house with blue tiled roof (top of frame)
  const h1 = new THREE.Group(); h1.position.set(-3.5, 0, -18); g.add(h1);
  add(box(11, 7.5, 9), new THREE.MeshStandardMaterial({ color: 0x3a3550, roughness: 0.9 }), 0, 3.75, 0, { parent: h1 });
  const r1 = gableRoof(11, 9, 3.0, 0.5, roofMat([6, 3])); r1.position.y = 7.5; h1.add(r1);
  add(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshStandardMaterial({ color: 0xffe9a0, emissive: 0xffd060, emissiveIntensity: 0.8 }), 2.0, 8.6, 2.5, { parent: h1, rot: [-Math.PI / 2 + Math.atan2(3.0, 5.0), 0, 0], cast: false });
  window_(h1, 1.4, 1.2, -3.5, 5.6, 4.51, { glass: litWarm(0.7) });
  window_(h1, 1.4, 1.2, 3.0, 5.6, 4.51, { glass: darkGlass });
  // H3: beige house with two lit windows, right behind the store's left half
  const h3 = new THREE.Group(); h3.position.set(-1, 0, -8.5); g.add(h3);
  add(box(5, 6.5, 5), new THREE.MeshStandardMaterial({ color: 0x7a6e5a, roughness: 0.9 }), 0, 3.25, 0, { parent: h3 });
  add(box(5.2, 0.3, 5.2), new THREE.MeshStandardMaterial({ color: 0x4a4670, roughness: 0.9 }), 0, 6.6, 0, { parent: h3 });
  window_(h3, 1.0, 1.1, -1.2, 4.9, 2.51, { glass: litWarm(1.5), panes: 2 });
  window_(h3, 1.0, 1.1, 0.7, 4.9, 2.51, { glass: litWarm(1.5), panes: 2 });
  window_(h3, 1.2, 1.0, -0.5, 2.0, 2.51, { glass: darkGlass });
  // H2: low house with grey tiled roof to the right of the store
  const h2 = new THREE.Group(); h2.position.set(12, 0, -7); g.add(h2);
  add(box(6, 3.1, 6), new THREE.MeshStandardMaterial({ color: 0x4a4f70, roughness: 0.9 }), 0, 1.55, 0, { parent: h2 });
  const r2 = gableRoof(6, 6, 3.4, 0.5, roofMat([3, 2], 0xb8c0d8)); r2.position.y = 3.1; h2.add(r2);
  add(new THREE.PlaneGeometry(0.8, 1.0), litWarm(1.2), -0.3, 4.2, 2.5, { parent: h2, rot: [-Math.PI / 2 + Math.atan2(3.4, 3.5), 0, 0], cast: false });
  window_(h2, 1.2, 1.0, 1.8, 1.9, 3.01, { glass: litWarm(0.8) });

  /* ---------- right: buildings across the lane ---------- */
  const rightMat = new THREE.MeshStandardMaterial({ color: 0x2b3170, roughness: 0.9 });
  add(box(13, 9.5, 16), rightMat, 23.5, 4.75, -14);
  for (const y of [2.0, 5.0, 8.0]) for (const z of [-8, -12, -16]) {
    const lit = (y === 5 && z === -8) || (y === 8 && z === -12) || (y === 2 && z === -16);
    window_(g, 1.4, 1.2, 16.99, y, z, { face: '-x', glass: lit ? litWarm(1.2) : darkGlass });
  }
  window_(g, 1.4, 1.2, 23, 5.6, -5.99, { face: '+z', glass: litWarm(1.4) });
  window_(g, 1.4, 1.2, 27, 7.0, -5.99, { face: '+z', glass: litWarm(1.1) });
  window_(g, 1.4, 1.2, 20, 2.0, -5.99, { face: '+z', glass: darkGlass });
  add(box(7, 7, 12), new THREE.MeshStandardMaterial({ color: 0x2a2f66, roughness: 0.9 }), 20.5, 3.5, 0);
  add(box(7.2, 0.35, 12.2), new THREE.MeshStandardMaterial({ color: 0x1f2450, roughness: 0.9 }), 20.5, 7.1, 0);
  window_(g, 1.4, 1.2, 16.99, 5.0, -3.5, { face: '-x', glass: litWarm(1.3) });
  window_(g, 1.4, 1.2, 16.99, 1.8, -2.5, { face: '-x', glass: darkGlass });
  window_(g, 1.4, 1.2, 16.99, 5.0, -5.2, { face: '-x', glass: litCool(0.6) });
  // far right beyond the lane
  add(box(10, 6, 10), new THREE.MeshStandardMaterial({ color: 0x3a3060, roughness: 0.9 }), 36, 3, 2);
  window_(g, 1.4, 1.2, 30.99, 4.2, 0, { face: '-x', glass: litWarm(1.0) });

  // distant silhouettes for depth
  const sil = new THREE.MeshStandardMaterial({ color: 0x1c1f45, roughness: 1 });
  add(box(12, 12, 10), sil, -30, 6, -30, { cast: false }); add(box(10, 9, 10), sil, 35, 4.5, -40, { cast: false }); add(box(14, 10, 8), sil, 10, 5, -48, { cast: false });

  return api;
}
