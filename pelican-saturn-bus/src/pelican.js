// The pelican driver. Local frame: +X forward (faces the windshield), origin at the body centre.
import * as THREE from 'three';
import { textTexture } from './profile.js';

// Loft a smooth shape through rings: [{x, w, h, y, z}] — super-ellipse cross-sections in the YZ plane.
function loft(rings, mat, n = 14, p = 0.62) {
  const pts = [];
  const ringPts = (r) => { const out = []; for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    out.push([r.x, (r.y || 0) + (r.h / 2) * Math.sign(s) * Math.pow(Math.abs(s), p), (r.z || 0) + (r.w / 2) * Math.sign(c) * Math.pow(Math.abs(c), p)]); } return out; };
  const R = rings.map(ringPts);
  for (let s = 0; s < R.length - 1; s++) for (let k = 0; k < n; k++) {
    const k2 = (k + 1) % n, a = R[s][k], b = R[s][k2], c = R[s + 1][k2], d = R[s + 1][k];
    pts.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  const c0 = rings[0], c1 = rings[rings.length - 1];
  for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; pts.push(c0.x, c0.y || 0, c0.z || 0, ...R[0][k2], ...R[0][k]); pts.push(c1.x, c1.y || 0, c1.z || 0, ...R[R.length - 1][k], ...R[R.length - 1][k2]); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true;
  mat.side = THREE.DoubleSide; return m;
}
function bone(a, b, r0, r1, mat) {
  const dir = new THREE.Vector3().subVectors(b, a), len = dir.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, 12), mat);
  m.position.copy(a).addScaledVector(dir, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  m.castShadow = true; return m;
}
const sphere = (r, mat, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), mat); m.scale.set(sx, sy, sz); m.castShadow = true; return m; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildPelican() {
  const g = new THREE.Group(); g.name = 'pelican';
  const M = {
    white: new THREE.MeshStandardMaterial({ color: 0xf6f3ec, roughness: 0.88 }),
    black: new THREE.MeshStandardMaterial({ color: 0x1b1b20, roughness: 0.8 }),
    bill: new THREE.MeshStandardMaterial({ color: 0xf0b24c, roughness: 0.45 }),
    billDark: new THREE.MeshStandardMaterial({ color: 0xd9953a, roughness: 0.5 }),
    pouch: new THREE.MeshStandardMaterial({ color: 0xf08a3c, roughness: 0.55 }),
    iris: new THREE.MeshStandardMaterial({ color: 0xf2d35a, roughness: 0.3 }),
    pupil: new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.2 }),
    nail: new THREE.MeshStandardMaterial({ color: 0xd9482e, roughness: 0.4 }),
    cap: new THREE.MeshStandardMaterial({ color: 0x2b3a6b, roughness: 0.7 }),
    visor: new THREE.MeshStandardMaterial({ color: 0x151c33, roughness: 0.5 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xe3b64a, roughness: 0.3, metalness: 0.8 }),
    feet: new THREE.MeshStandardMaterial({ color: 0xe9963c, roughness: 0.6 }),
  };
  const add = (m, parent = g) => { parent.add(m); return m; };

  /* body, tail, neck */
  add(sphere(0.36, M.white, 1.08, 0.85, 0.92));
  const breast = add(sphere(0.28, M.white, 0.8, 0.92, 0.86)); breast.position.set(0.17, 0.03, 0);
  const tail = add(loft([{ x: -0.3, w: 0.3, h: 0.16, y: 0.06 }, { x: -0.48, w: 0.24, h: 0.1, y: 0.1 }, { x: -0.6, w: 0.1, h: 0.04, y: 0.14 }], M.white));
  const neckCurve = new THREE.CatmullRomCurve3([V(0.2, 0.2, 0), V(0.31, 0.42, 0), V(0.29, 0.6, 0), V(0.36, 0.78, 0)]);
  add(new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 16, 0.095, 12), M.white)).castShadow = true;

  /* head */
  const head = new THREE.Group(); head.position.set(0.38, 0.84, 0); g.add(head);
  add(sphere(0.155, M.white, 1.12, 1, 0.92), head);
  const crest = add(loft([{ x: -0.12, w: 0.1, h: 0.06, y: 0.1 }, { x: -0.24, w: 0.05, h: 0.03, y: 0.14 }], M.white), head);
  const eyes = [], lids = [];
  [1, -1].forEach(s => {
    const e = sphere(0.03, M.iris); e.position.set(0.078, 0.045, 0.118 * s); add(e, head); eyes.push(e);
    const pu = sphere(0.016, M.pupil); pu.position.set(0.098, 0.05, 0.13 * s); add(pu, head);
    const hl = sphere(0.006, M.white); hl.position.set(0.106, 0.062, 0.137 * s); add(hl, head);
    const lid = sphere(0.034, M.white); lid.position.copy(e.position); lid.scale.set(1, 0.001, 1); add(lid, head); lids.push(lid);
  });
  // upper bill with hooked nail
  const billG = new THREE.Group(); billG.position.set(0.12, -0.02, 0); head.add(billG);
  add(loft([{ x: 0, w: 0.19, h: 0.085 }, { x: 0.22, w: 0.16, h: 0.075, y: -0.005 }, { x: 0.44, w: 0.115, h: 0.06, y: -0.01 }, { x: 0.6, w: 0.06, h: 0.045, y: 0 }, { x: 0.66, w: 0.012, h: 0.012, y: 0.012 }], M.bill), billG);
  const nail = sphere(0.018, M.nail); nail.position.set(0.655, 0.0, 0); add(nail, billG);
  // lower mandible + gular pouch (hinged)
  const jaw = new THREE.Group(); jaw.position.set(0.12, -0.058, 0); head.add(jaw);
  add(loft([{ x: 0, w: 0.17, h: 0.028, y: -0.012 }, { x: 0.3, w: 0.13, h: 0.025, y: -0.012 }, { x: 0.6, w: 0.05, h: 0.02, y: -0.012 }], M.billDark), jaw);
  const pouch = add(loft([{ x: 0.0, w: 0.14, h: 0.08, y: -0.05 }, { x: 0.12, w: 0.17, h: 0.2, y: -0.11 }, { x: 0.28, w: 0.15, h: 0.21, y: -0.12 }, { x: 0.44, w: 0.1, h: 0.13, y: -0.07 }, { x: 0.56, w: 0.05, h: 0.05, y: -0.025 }], M.pouch), jaw);
  // driver's cap
  const cap = new THREE.Group(); cap.position.set(-0.01, 0.125, 0); cap.rotation.z = -0.08; head.add(cap);
  const crown = add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.cap), cap); crown.scale.set(1.08, 0.78, 1.0); crown.castShadow = true;
  const band = add(new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.014, 8, 32), M.visor), cap); band.rotation.x = Math.PI / 2; band.scale.set(1.08, 1, 1);
  const visorTilt = new THREE.Group(); visorTilt.position.set(0.06, 0.005, 0); visorTilt.rotation.z = -0.22; cap.add(visorTilt);
  const visor = add(new THREE.Mesh(new THREE.CircleGeometry(0.21, 24, -Math.PI / 3, Math.PI * 1.2), M.visor), visorTilt); visor.rotation.x = -Math.PI / 2; visor.castShadow = true;
  const badge = add(new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.01, 16), M.gold), cap); badge.position.set(0.155, 0.07, 0); badge.rotation.z = Math.PI / 2 - 0.35;

  /* wings */
  const mkWing = (side) => {              // side: -1 left (−Z), +1 right (+Z)
    const root = new THREE.Group(); root.position.set(0.05, 0.1, 0.26 * side); g.add(root);
    const elbow = V(0.05, -0.2, 0.07 * side), hand = V(0.17, -0.19, 0.02 * side);
    const upper = add(bone(V(0, 0, 0), elbow, 0.085, 0.065, M.white), root);
    add(sphere(0.068, M.white), root).position.copy(elbow);
    add(bone(elbow, hand, 0.062, 0.045, M.white), root);
    const feathers = add(loft([{ x: 0, w: 0.09, h: 0.05, y: 0, z: 0 }, { x: -0.22, w: 0.1, h: 0.03, y: -0.03 }], M.black), root); feathers.position.copy(hand); feathers.position.y -= 0.02;
    return root;
  };
  const wingR = mkWing(1);
  // left wing reaches the steering wheel
  const wingL = new THREE.Group(); wingL.position.set(0.05, 0.1, -0.28); g.add(wingL);
  const elbowL = V(0.1, -0.13, -0.04), handL = V(0.2, 0.1, 0.1);
  add(bone(V(0, 0, 0), elbowL, 0.085, 0.065, M.white), wingL); add(sphere(0.066, M.white), wingL).position.copy(elbowL);
  add(bone(elbowL, handL, 0.06, 0.042, M.white), wingL);
  const tipL = add(loft([{ x: 0, w: 0.09, h: 0.05 }, { x: -0.2, w: 0.1, h: 0.03, y: -0.03 }], M.black), wingL); tipL.position.copy(handL); tipL.position.y -= 0.02;

  /* legs and webbed feet on the pedals */
  [[-0.1, -0.08], [0.13, 0.08]].forEach(([fz, bz]) => {
    add(bone(V(0.08, -0.22, bz), V(0.6, -0.66, fz), 0.035, 0.028, M.feet));
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.14), M.feet); foot.position.set(0.68, -0.68, fz); foot.castShadow = true; g.add(foot);
    for (let i = -1; i <= 1; i++) { const toe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.025, 0.03), M.feet); toe.position.set(0.78, -0.675, fz + i * 0.045); g.add(toe); }
  });

  /* speech bubble for the horn */
  const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTexture(512, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#2b3a6b'; ctx.lineWidth = 10;
    const r = 56; ctx.beginPath(); ctx.moveTo(r, 20); ctx.lineTo(w - r, 20); ctx.quadraticCurveTo(w - 20, 20, w - 20, r); ctx.lineTo(w - 20, h - 70 - r); ctx.quadraticCurveTo(w - 20, h - 70, w - 20 - r, h - 70); ctx.lineTo(300, h - 70); ctx.lineTo(250, h - 14); ctx.lineTo(240, h - 70); ctx.lineTo(r, h - 70); ctx.quadraticCurveTo(20, h - 70, 20, h - 70 - r); ctx.lineTo(20, r); ctx.quadraticCurveTo(20, 20, 20 + r, 20); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2b3a6b'; ctx.font = 'bold 112px "Yu Gothic", "Meiryo", "Microsoft YaHei", "Noto Sans SC", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('叭叭！', w / 2, 92);
  }), transparent: true, depthTest: false }));
  bubble.scale.set(2.4, 1.2, 1); bubble.position.set(-0.4, 2.75, 0.25); bubble.renderOrder = 30; bubble.visible = false; bubble.raycast = () => {}; g.add(bubble);

  /* animation */
  const st = { honk: 0, wave: 0, blink: 0, nextBlink: 2 };
  const api = {
    group: g, head, jaw, pouch, cap, wingR, bubble, interactives: [],
    honk() { st.honk = 0.9; }, wave() { st.wave = 2.2; },
    update(dt, s) {
      const spd = Math.min(1, s.speed / 12), t = s.t;
      st.nextBlink -= dt; if (st.nextBlink < 0) { st.blink = 0.16; st.nextBlink = 2 + Math.random() * 4; }
      if (st.blink > 0) st.blink -= dt;
      const closed = st.blink > 0 ? 1 : 0.001; lids.forEach(l => { l.scale.y += (closed - l.scale.y) * Math.min(1, dt * 30); });
      // idle look-around + lean into the turn
      const lookYaw = 0.22 * Math.sin(t * 0.4) + 0.08 * Math.sin(t * 1.7) - s.steer * 0.3;
      let headPitch = 0.04 * Math.sin(t * 1.3), headRoll = 0.03 * Math.sin(t * 0.9);
      if (st.wave > 0) { st.wave -= dt; const k = Math.min(1, (2.2 - st.wave) * 3, st.wave * 2); wingR.rotation.x = k * (2.3 + 0.5 * Math.sin(t * 14)); wingR.rotation.z = -k * 0.3; headRoll += k * 0.2; }
      else { wingR.rotation.x += (0 - wingR.rotation.x) * Math.min(1, dt * 6); wingR.rotation.z *= 0.9; }
      if (st.honk > 0) {
        st.honk -= dt; const k = Math.sin(Math.PI * Math.min(1, Math.max(0, st.honk / 0.9))); k > 0 && (jaw.rotation.z = -0.5 * k);
        headPitch += 0.12 * k; bubble.visible = true; bubble.material.opacity = Math.min(1, k * 2);
      } else { jaw.rotation.z += (0 - jaw.rotation.z) * Math.min(1, dt * 10); bubble.visible = false; }
      head.rotation.set(0, lookYaw, headRoll); head.rotation.x = headPitch; head.position.y = 0.84 + 0.012 * Math.sin(t * 3.1) * spd + s.bump * 0.02;
      cap.rotation.z = -0.08 + 0.05 * Math.sin(t * 1.3) * 0.3;
      pouch.scale.y = 1 + 0.08 * Math.sin(t * 11) * spd + s.bump * 0.35;
      g.rotation.x = -s.steer * 0.08;
    },
  };
  api.interactives.push({ object: g, id: 'pelican', label: '鹈鹕司机', hint: '点击 它会向你挥手' });
  return api;
}
