// Things passing by on the ring (treadmill frame: the bus stays at the origin, the ground scrolls −X),
// floating ice shards, wheel tracks and ice dust.
// Layout across the lane (z):  void  < −8.5  |  edge  |  drivable band −5.5..150 (the Keeler gap 16.4..20.6 lies inside it and can be crossed)  |  layby with the stops > 150
import * as THREE from 'three';
import { textTexture, EDGE_KM, GAP_Z0, GAP_Z1, BUS_R_KM, KM, LANE_MIN, LANE_MAX } from './profile.js';

const EDGE_Z = (BUS_R_KM - EDGE_KM) * KM;                                   // −8.5

export function buildTraffic(parent) {
  const g = new THREE.Group(); g.name = 'traffic'; parent.add(g);
  const sub = { rocks: new THREE.Group(), furniture: new THREE.Group(), tracks: new THREE.Group(), dust: new THREE.Group(), shards: new THREE.Group() };
  for (const k of Object.keys(sub)) { sub[k].name = 'traffic-' + k; g.add(sub[k]); }
  const api = { group: g, sub, interactives: [], speed: 0 };

  /* ---------- ice boulders: spread over the whole drivable band; no rock may ever jump while in view ---------- */
  // Predictive clearance: a rock ahead of the bumper (x 8..70) inside the bus's corridor (|dz| < CLEAR_Z + radius) shrinks to nothing
  // over SHRINK_T seconds and is recycled far ahead (x ≥ 170), where it grows back in over GROW_T seconds. Coordinates are never snapped.
  const CLEAR_Z = 7, CLEAR_X0 = 8, CLEAR_X1 = 70, SHRINK_T = 0.4, GROW_T = 1.2;

  const rockGeo = new THREE.IcosahedronGeometry(1, 2);
  {
    const p = rockGeo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = 0.8 + 0.26 * (Math.sin(v.x * 3.1 + v.y * 2.3) * Math.cos(v.z * 2.7 - v.x * 1.9) * 0.5 + 0.5) + 0.07 * Math.sin(v.x * 9.0 + v.z * 7.0);
      v.multiplyScalar(n); p.setXYZ(i, v.x, v.y, v.z);
    }
    rockGeo.computeVertexNormals();
  }
  const iceMat = new THREE.MeshStandardMaterial({ color: 0xe6edf3, roughness: 0.3, metalness: 0.04, flatShading: true });
  const N_SMALL = 90, N_BIG = 5, N = N_SMALL + N_BIG;
  const rocks = new THREE.InstancedMesh(rockGeo, iceMat, N); rocks.castShadow = true; rocks.receiveShadow = true; sub.rocks.add(rocks);
  const data = [];
  const spawn = (i, initial) => {
    const big = i >= N_SMALL, s = big ? 3.5 + Math.random() * 3 : 0.3 + Math.pow(Math.random(), 2) * 1.8;
    const z = big ? GAP_Z1 + 4 + Math.random() * 120 : (LANE_MIN - 2) + Math.random() * (LANE_MAX - LANE_MIN + 10);   // uniform over the whole band: density per area, not per unit length
    let x = initial ? (Math.random() - 0.5) * 340 : 170 + Math.random() * 70;
    if (initial && Math.abs(x) < 9 && Math.abs(z - 4) < 10) x = (x < 0 ? -1 : 1) * (9 + Math.random() * 20);   // never start inside the bus (it starts at z = 4)
    // k = scale factor (1 full, 0 gone), dk = its rate of change: a (re)spawned rock grows in instead of popping
    data[i] = { x, z, s, rx: Math.random() * 6, ry: Math.random() * 6, rz: Math.random() * 6, alive: true, rebirth: 0, k: initial ? 1 : 0, dk: initial ? 0 : 1 / GROW_T };
  };
  for (let i = 0; i < N; i++) spawn(i, true);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), pos = new THREE.Vector3();
  const writeRock = (i) => {
    const d = data[i], k = d.alive ? d.k * d.k * (3 - 2 * d.k) : 0, s = d.s * k;
    if (k < 1e-3) { m4.makeScale(0.0001, 0.0001, 0.0001); rocks.setMatrixAt(i, m4); return; }
    e.set(d.rx, d.ry, d.rz); q.setFromEuler(e); pos.set(d.x, s * 0.4, d.z); sc.set(s, s * (0.72 + 0.28 * Math.abs(Math.sin(d.rx))), s);
    m4.compose(pos, q, sc); rocks.setMatrixAt(i, m4);
  };
  for (let i = 0; i < N; i++) writeRock(i);
  api.interactives.push({ object: rocks, id: 'rock', label: '冰砾', hint: '点击 敲碎它' });

  /* ---------- floating ice shards near the edge: the ring is a swarm of particles, not solid ground ---------- */
  const shardGeo = new THREE.TetrahedronGeometry(1, 0);
  const NS = 240, shards = new THREE.InstancedMesh(shardGeo, iceMat, NS); shards.castShadow = true; sub.shards.add(shards);
  const sd = [];
  const shardZ = () => -13 + Math.random() * 26, shardY = () => 0.15 + Math.pow(Math.random(), 1.6) * 4;   // above the ring only — never under the camera out over the void
  for (let i = 0; i < NS; i++) sd.push({ x: (Math.random() - 0.5) * 340, z: shardZ(), y: shardY(), s: 0.04 + Math.pow(Math.random(), 2.2) * 0.3, rx: Math.random() * 6, ry: Math.random() * 6, rz: Math.random() * 6, vx: (Math.random() - 0.5) * 0.3, vy: (Math.random() - 0.5) * 0.12, vz: (Math.random() - 0.5) * 0.3, w: (Math.random() - 0.5) * 0.8 });
  const writeShard = (i) => { const d = sd[i]; e.set(d.rx, d.ry, d.rz); q.setFromEuler(e); pos.set(d.x, d.y, d.z); sc.set(d.s, d.s * (0.6 + 0.8 * Math.abs(Math.sin(d.rx))), d.s); m4.compose(pos, q, sc); shards.setMatrixAt(i, m4); };
  for (let i = 0; i < NS; i++) writeShard(i);

  /* ---------- roadside furniture ---------- */
  const white = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.5 });
  const red = new THREE.MeshStandardMaterial({ color: 0xd7262b, roughness: 0.5 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xb9bfc8, roughness: 0.35, metalness: 0.8 });
  const add = (geo, mat, x, y, z, o = {}) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; (o.parent || sub.furniture).add(m); return m; };
  const CJK = '"Yu Gothic", "Meiryo", "Microsoft YaHei", "Noto Sans SC", sans-serif';
  const markers = [];
  for (let i = 0; i < 12; i++) {
    const grp = new THREE.Group(); grp.position.set(-160 + i * 55, 0, EDGE_Z + 1.3); sub.furniture.add(grp);
    add(new THREE.CylinderGeometry(0.035, 0.04, 2.4, 8), white, 0, 1.2, 0, { parent: grp });
    add(new THREE.CylinderGeometry(0.041, 0.041, 0.25, 8), red, 0, 0.5, 0, { parent: grp });
    const plate = add(new THREE.BoxGeometry(0.56, 0.36, 0.03), [white, white, white, white, red, white], 0, 2.2, 0, { parent: grp });
    add(new THREE.PlaneGeometry(0.5, 0.3), new THREE.MeshStandardMaterial({ map: textTexture(256, 160, (ctx, w, h) => { ctx.fillStyle = '#d7262b'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#fff'; ctx.font = `bold 58px ${CJK}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('A环', w / 2, 52); ctx.font = `bold 56px ${CJK}`; ctx.fillText('外沿 ' + (i * 55), w / 2, 116); }), roughness: 0.5 }), 0, 2.2, 0.017, { parent: grp });
    markers.push(grp);
    api.interactives.push({ object: plate, id: 'marker', label: '环沿警示桩', hint: 'A环外沿 · 再往外 9 米就是虚空' });
  }
  /* gap-edge delineators: short and sparse, so the Keeler gap reads as something you can drive across, not as a wall */
  const posts = [];
  for (let i = 0; i < 12; i++) {
    const grp = new THREE.Group(); grp.position.set(-168 + i * 56, 0, GAP_Z0 - 1.6); sub.furniture.add(grp);
    add(new THREE.CylinderGeometry(0.03, 0.035, 0.42, 6), white, 0, 0.21, 0, { parent: grp });
    add(new THREE.CylinderGeometry(0.032, 0.032, 0.1, 6), red, 0, 0.36, 0, { parent: grp });
    posts.push(grp);
  }
  /* bus stops in a layby at the inner end of the band, clear of the drivable z range */
  const stops = [];
  for (let i = 0; i < 2; i++) {
    const grp = new THREE.Group(); grp.position.set(-220 + i * 450, 0, LANE_MAX + 4.5); sub.furniture.add(grp);
    add(new THREE.CylinderGeometry(0.04, 0.05, 3.0, 8), steel, 0, 1.5, 0, { parent: grp });
    const signMat = new THREE.MeshStandardMaterial({ map: textTexture(256, 256, (ctx, w, h) => { ctx.fillStyle = '#1f56c9'; ctx.beginPath(); ctx.arc(128, 128, 124, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillRect(82, 86, 92, 62); ctx.fillStyle = '#1f56c9'; ctx.fillRect(90, 94, 76, 26); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(104, 156, 12, 0, Math.PI * 2); ctx.arc(152, 156, 12, 0, Math.PI * 2); ctx.fill(); }), roughness: 0.5 });
    const sign = add(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 32), [white, signMat, signMat], 0, 2.9, 0, { parent: grp });
    sign.rotation.x = Math.PI / 2;
    add(new THREE.BoxGeometry(1.8, 0.08, 0.45), new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.8 }), 1.6, 0.5, 0.5, { parent: grp });
    [[0.9, 0.3], [2.3, 0.3]].forEach(([x, z]) => add(new THREE.BoxGeometry(0.08, 0.46, 0.08), steel, x, 0.23, z, { parent: grp }));
    for (let k = 0; k < 2; k++) add(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 8), steel, 0.8 + k * 1.6, 1.2, 0.95, { parent: grp });
    add(new THREE.BoxGeometry(2.0, 0.05, 0.9), new THREE.MeshPhysicalMaterial({ color: 0xcfe3ee, transmission: 0.8, roughness: 0.1, thickness: 0.02 }), 1.6, 2.42, 0.6, { parent: grp });
    stops.push(grp);
    api.interactives.push({ object: sign, id: 'stop', label: '巴士站', hint: '「环沿站」· 绕土星一圈约 14 小时' });
  }

  /* ---------- wheel tracks (two fading ribbons) ---------- */
  const TN = 220, history = []; for (let i = 0; i < TN; i++) history.push({ gx: -1e9, z: 0 });
  let lastRec = -1e9;
  const alphaTex = textTexture(256, 1, (ctx, w, h) => { const gr = ctx.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.55, '#707070'); gr.addColorStop(1, '#000000'); ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h); });
  const trackMat = new THREE.MeshStandardMaterial({ color: 0x8a857e, roughness: 0.15, metalness: 0.0, transparent: true, alphaMap: alphaTex, depthWrite: false, side: THREE.DoubleSide });
  const mkRibbon = () => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TN * 2 * 3), 3));
    const nrm = new Float32Array(TN * 2 * 3); for (let i = 0; i < TN * 2; i++) nrm[i * 3 + 1] = 1;   // lit materials MUST have normals
    geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    const uv = new Float32Array(TN * 2 * 2), idx = [];
    for (let i = 0; i < TN; i++) { uv[i * 4] = i / (TN - 1); uv[i * 4 + 1] = 0; uv[i * 4 + 2] = i / (TN - 1); uv[i * 4 + 3] = 1; if (i < TN - 1) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }   // CCW seen from above
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);
    const m = new THREE.Mesh(geo, trackMat); m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = 1; sub.tracks.add(m); return m;
  };
  const ribbons = [mkRibbon(), mkRibbon()];

  /* ---------- ice dust ---------- */
  const DN = 1800;
  const dpos = new Float32Array(DN * 3), dvel = new Float32Array(DN * 3), dlife = new Float32Array(DN), dmax = new Float32Array(DN), dsize = new Float32Array(DN);
  for (let i = 0; i < DN; i++) { dmax[i] = 1; dpos[i * 3 + 1] = -50; }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  dustGeo.setAttribute('aLife', new THREE.BufferAttribute(dlife, 1));
  dustGeo.setAttribute('aSize', new THREE.BufferAttribute(dsize, 1));
  const dust = new THREE.Points(dustGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.NormalBlending,
    uniforms: { uPixelRatio: { value: Math.min(devicePixelRatio, 2) } },
    vertexShader: `attribute float aLife; attribute float aSize; varying float vA; uniform float uPixelRatio;
      void main(){ vA = aLife; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = min(26.0, aSize * uPixelRatio * (220.0 / max(1.0, -mv.z)) * (1.6 - 0.6 * aLife)); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.12, d) * vA * 0.6; gl_FragColor = vec4(vec3(0.9, 0.95, 1.0), a); }`,
  }));
  dust.frustumCulled = false; dust.renderOrder = 5; dust.raycast = () => {}; sub.dust.add(dust);
  let dHead = 0;
  const emit = (x, y, z, vx, vy, vz, life, size) => {
    const i = dHead; dHead = (dHead + 1) % DN;
    dpos[i * 3] = x; dpos[i * 3 + 1] = y; dpos[i * 3 + 2] = z; dvel[i * 3] = vx; dvel[i * 3 + 1] = vy; dvel[i * 3 + 2] = vz;
    dlife[i] = 1; dmax[i] = life; dsize[i] = size;
  };

  /* ---------- per-frame ---------- */
  api.update = (dt, st) => {
    const v = st.speed; api.speed = v;
    for (let i = 0; i < N; i++) {
      const d = data[i]; d.x -= v * dt;
      if (!d.alive) { d.rebirth -= dt; if (d.rebirth <= 0 && d.x < -150) spawn(i, false); continue; }   // dead rocks stay invisible; they only respawn behind / far ahead
      if (d.x < -190) spawn(i, false);   // out of sight behind: recycle at the far end (grows back in there)
      else {
        const dz = Math.abs(d.z - st.z);
        if (d.dk === 0 && d.x - d.s > CLEAR_X0 && d.x < CLEAR_X1 && dz < CLEAR_Z + d.s) d.dk = -1 / SHRINK_T;   // predictive clearance: ahead of the bumper, in the bus's corridor → shrink smoothly
        if (d.x - d.s < 5.8 && d.x + d.s > -5.8 && dz < d.s + 1.1) {   // touching the bus: only when the player steers in at the last moment
          if (d.s < 4) { api.shatter(i, v); if (st.hit) st.hit(d.s); continue; }
          if (d.dk === 0) d.dk = -1 / SHRINK_T;   // big ones never shatter
        }
        if (d.dk !== 0) { d.k += d.dk * dt; if (d.dk < 0 && d.k <= 0) spawn(i, false); else if (d.k >= 1) { d.k = 1; d.dk = 0; } }   // shrunk away → recycled far ahead (k 0, growing); fully grown → stop
      }
      writeRock(i);
    }
    rocks.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < NS; i++) {
      const d = sd[i]; d.x += (d.vx - v) * dt; d.z += d.vz * dt; d.y += d.vy * dt; d.rx += d.w * dt; d.ry += d.w * 0.7 * dt;
      if (d.y < 0.05 || d.y > 4.5) d.vy *= -1;
      if (d.x < -180) { d.x += 360; d.z = shardZ(); d.y = shardY(); }
      writeShard(i);
    }
    shards.instanceMatrix.needsUpdate = true;
    markers.forEach((m) => { m.position.x -= v * dt; if (m.position.x < -190) m.position.x += 12 * 55; });
    posts.forEach((m) => { m.position.x -= v * dt; if (m.position.x < -190) m.position.x += 12 * 56; });
    stops.forEach((m) => { m.position.x -= v * dt; if (m.position.x < -260) m.position.x += 900; });
    if (st.dist - lastRec > 0.5 || lastRec < -1e8) {
      lastRec = st.dist; history.pop(); history.unshift({ gx: st.dist - 2.4, z: st.z, yaw: st.yaw });
    }
    ribbons.forEach((rb, side) => {
      const arr = rb.geometry.attributes.position.array; const off = 0.98 * (side === 0 ? -1 : 1), hw = 0.16;
      for (let i = 0; i < TN; i++) {
        const h = history[i]; let x = h.gx - st.dist, z = h.z;
        if (h.gx < -1e8) { x = -2.4 - i * 0.5; z = st.z; }
        else { z += off * Math.cos(h.yaw); x += off * Math.sin(h.yaw); }
        arr[i * 6] = x; arr[i * 6 + 1] = 0.012; arr[i * 6 + 2] = z - hw; arr[i * 6 + 3] = x; arr[i * 6 + 4] = 0.012; arr[i * 6 + 5] = z + hw;
      }
      rb.geometry.attributes.position.needsUpdate = true;
    });
    if (v > 1.5) {
      const n = Math.min(48, Math.floor(v * dt * 7 + Math.random()));
      for (let k = 0; k < n; k++) {
        const wx = Math.random() < 0.5 ? -2.4 : -3.6, wz = st.z + (Math.random() < 0.5 ? -0.98 : 0.98);
        emit(wx + Math.random() * 0.3, 0.05, wz + (Math.random() - 0.5) * 0.5, -v * 0.8 - 2 - Math.random() * 6, 0.8 + Math.random() * 3.2, (Math.random() - 0.5) * 2.6, 2.2 + Math.random() * 2.2, 0.28 + Math.random() * 0.45);
      }
    }
    for (let i = 0; i < DN; i++) {
      if (dlife[i] <= 0) continue;
      dlife[i] -= dt / dmax[i];
      dpos[i * 3] += dvel[i * 3] * dt; dpos[i * 3 + 1] += dvel[i * 3 + 1] * dt; dpos[i * 3 + 2] += dvel[i * 3 + 2] * dt;
      if (dlife[i] <= 0) dpos[i * 3 + 1] = -50;
    }
    dustGeo.attributes.position.needsUpdate = true; dustGeo.attributes.aLife.needsUpdate = true; dustGeo.attributes.aSize.needsUpdate = true;
  };
  api.puff = (p) => { const v = api.speed; for (let k = 0; k < 320; k++) { const a = Math.random() * Math.PI * 2, r = 2 + Math.random() * 7; emit(p.x + (Math.random() - 0.5) * 0.6, 0.05, p.z + (Math.random() - 0.5) * 0.6, Math.cos(a) * r - v, 1.5 + Math.random() * 6, Math.sin(a) * r, 1.4 + Math.random() * 2.0, 0.3 + Math.random() * 0.6); } };
  api.shatter = (instanceId, speed) => { const d = data[instanceId]; if (!d || !d.alive) return false; d.alive = false; d.rebirth = 6; writeRock(instanceId); rocks.instanceMatrix.needsUpdate = true;
    for (let k = 0; k < 140; k++) { const a = Math.random() * Math.PI * 2, b = (Math.random() - 0.3) * Math.PI, r = 3 + Math.random() * 9; emit(d.x, d.s * 0.4 + Math.random() * d.s * 0.5, d.z, Math.cos(a) * Math.cos(b) * r - speed, Math.sin(b) * r, Math.sin(a) * Math.cos(b) * r, 1.6 + Math.random() * 2.4, 0.3 + Math.random() * 0.6 * Math.min(2, d.s)); } return true; };
  api.rockData = data; api.firstBig = N_SMALL;   // read-only handles for the self-test / headless checks
  return api;
}
