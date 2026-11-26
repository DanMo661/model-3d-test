// Saturn, its rings (a thin slab with real edges and gaps), stars + Milky Way, and the Sun.
// Ring shadows on Saturn and Saturn's shadow on the rings are computed analytically in the shaders.
import * as THREE from 'three';
import { makeRingProfile, makeSaturnTexture, makeDetailTexture, makeRadialTexture, textTexture, SATURN_R, OBLATE, BUS_R, RING_IN_KM, RING_OUT_KM, KM, SATURN_POS,
  EDGE_KM, KEELER_KM, KEELER_HALF_KM, FRING_KM, RING_THICK } from './profile.js';

const GLSL_COMMON = `
  uniform sampler2D uProfile; uniform vec3 uSaturn; uniform vec3 uSunDir; uniform vec2 uKmRange;
  uniform float uScale; uniform float uSaturnR; uniform float uOblate;
  varying vec3 vWorldPos;
  float gSunVis = 1.0;
  vec4 ringProfile(float km) { float u = clamp((km - uKmRange.x) / (uKmRange.y - uKmRange.x), 0.0, 1.0); return texture2D(uProfile, vec2(u, 0.5)); }
  float hash11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }     // sine-free hash (robust for large inputs)
  float n1d(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash11(i), hash11(i + 1.0), f); }
  float saturnShadow(vec3 P) {
    vec3 toC = (uSaturn - P) * vec3(1.0, 1.0 / uOblate, 1.0);
    vec3 S = normalize(uSunDir * vec3(1.0, 1.0 / uOblate, 1.0));
    float along = dot(toC, S);
    float perp = length(toC - along * S);
    return (along > 0.0) ? smoothstep(uSaturnR, uSaturnR + 45.0, perp) : 1.0;   // 0 inside the umbra, 1 in sunlight
  }
`;
const DIR_LIGHT_PATCH = THREE.ShaderChunk.lights_pars_begin.replace(
  'light.color = directionalLight.color;', 'light.color = directionalLight.color * gSunVis;');
const VERT_COMMON = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos;')
    .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
};

function patchSaturn(material, U) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U); VERT_COMMON(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>' + GLSL_COMMON + `
        float ringShadowAt(vec3 Pw) {
          vec3 P = Pw - uSaturn; vec3 Sn = normalize(uSunDir);
          if (abs(Sn.y) < 1e-4) return 1.0;
          float t = -P.y / Sn.y;
          if (t <= 0.0) return 1.0;
          vec3 X = P + Sn * t; float km = length(X.xz) / uScale;
          if (km < uKmRange.x || km > uKmRange.y) return 1.0;
          float od = ringProfile(km).g * 2.5;
          float slant = min(1.0 / max(abs(Sn.y), 0.06), 14.0);
          return exp(-od * slant * 0.55);
        }`)
      .replace('#include <lights_pars_begin>', DIR_LIGHT_PATCH)
      .replace('#include <map_fragment>', `#include <map_fragment>
        gSunVis = 0.06 + 0.94 * ringShadowAt(vWorldPos);`);
  };
  material.customProgramCacheKey = () => 'saturn-planet';
}

/* only Saturn's shadow factor (edge walls, F ring) */
function patchShadowReceiver(material, U) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U); VERT_COMMON(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>' + GLSL_COMMON)
      .replace('#include <lights_pars_begin>', DIR_LIGHT_PATCH)
      .replace('#include <map_fragment>', '#include <map_fragment>\n gSunVis = saturnShadow(vWorldPos);');
  };
  material.customProgramCacheKey = () => 'saturn-shadow';
}

function patchRing(material, U) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U); VERT_COMMON(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>' + GLSL_COMMON + `
        uniform sampler2D uDetail; uniform float uScroll; uniform vec3 uRingColor;`)
      .replace('#include <lights_pars_begin>', DIR_LIGHT_PATCH)
      .replace('#include <map_fragment>', `
        float rUnits = length(vWorldPos.xz - uSaturn.xz);
        vec4 prof = ringProfile(rUnits / uScale);
        float albedoF = prof.r; float od = prof.g * 2.5;
        float camDist = length(vWorldPos - cameraPosition);
        float nearFade = 1.0 - smoothstep(400.0, 700.0, camDist);
        if (albedoF < 0.02 && nearFade > 0.0) discard;   // gaps and the void beyond the edge: space shows through (near the camera only — avoids speckle far away)
        float detailFade = exp(-camDist / 320.0);
        vec2 duv = (vWorldPos.xz + vec2(uScroll, 0.0)) / 5.0;
        float n1 = texture2D(uDetail, duv).r;
        float n2 = texture2D(uDetail, duv * 9.0).g;
        float spark = texture2D(uDetail, duv * 9.0).b;
        // countless narrow ringlets: banding across the lane at several radial scales
        float stripes = 0.52 + 0.46 * n1d(rUnits / 2.6) + 0.26 * (n1d(rUnits / 0.75) - 0.5) + 0.22 * (n1d(rUnits / 11.0) - 0.5);
        vec3 baseCol = uRingColor * min(1.0, albedoF * 1.35) * stripes;
        baseCol *= mix(1.0, (0.95 + 0.10 * n1) * (0.95 + 0.10 * n2), detailFade);
        diffuseColor.rgb *= baseCol;
        gSunVis = saturnShadow(vWorldPos);
        #if NUM_DIR_LIGHTS > 0
        vec3 sunCol = directionalLights[0].color * gSunVis;
        #else
        vec3 sunCol = vec3(0.0);
        #endif`)
      .replace('#include <roughnessmap_fragment>', `
        float roughnessFactor = mix(0.8, 0.68 + 0.14 * n1, detailFade) - 0.3 * spark * detailFade;`)
      .replace('#include <normal_fragment_maps>', `
        {
          float e = 1.0 / 512.0;
          float h0 = texture2D(uDetail, duv).r, hx = texture2D(uDetail, duv + vec2(e, 0.0)).r, hz = texture2D(uDetail, duv + vec2(0.0, e)).r;
          float g0 = texture2D(uDetail, duv * 9.0).g, gx = texture2D(uDetail, duv * 9.0 + vec2(e, 0.0)).g, gz = texture2D(uDetail, duv * 9.0 + vec2(0.0, e)).g;
          vec3 nW = vec3(-(hx - h0) * 2.5 - (gx - g0) * 1.2, 1.0, -(hz - h0) * 2.5 - (gz - g0) * 1.2);
          nW = normalize(mix(vec3(0.0, 1.0, 0.0), nW, detailFade));
          normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
          #ifdef DOUBLE_SIDED
          normal *= faceDirection;
          #endif
        }`)
      .replace('#include <dithering_fragment>', `
        {
          vec3 L = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
          vec3 V = normalize(-vViewPosition);
          float front = dot(normal, L);
          float back = max(-front, 0.0);
          reflectedLight.directDiffuse += sunCol * uRingColor * albedoF * back * 0.4 * exp(-od * 0.6);
          float glint = smoothstep(0.9, 1.0, spark) * detailFade * pow(max(dot(normal, normalize(L + V)), 0.0), 60.0) * smoothstep(0.0, 0.25, front);
          gl_FragColor.rgb += sunCol * glint * 3.0;
        }
        #include <dithering_fragment>`);
  };
  material.customProgramCacheKey = () => 'saturn-ring';
}

/* vertical ribbon following a circle around Saturn (edge / gap walls) */
function arcWall(rKm, yTop, yBot, thetaHalf, segs, mat) {
  const r = rKm * KM, pos = [], nrm = [], uv = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const th = -Math.PI / 2 - thetaHalf + 2 * thetaHalf * i / segs, x = r * Math.cos(th), z = r * Math.sin(th), nx = -Math.cos(th), nz = -Math.sin(th);
    pos.push(x, yTop, z, x, yBot, z); nrm.push(nx, 0, nz, nx, 0, nz); uv.push(i / segs, 1, i / segs, 0);
    if (i < segs) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const m = new THREE.Mesh(geo, mat); m.position.copy(SATURN_POS); m.receiveShadow = true; return m;
}

export function buildSaturn() {
  const g = new THREE.Group(); g.name = 'saturn';
  const U = {
    uProfile: { value: makeRingProfile() }, uDetail: { value: makeDetailTexture() },
    uSaturn: { value: SATURN_POS.clone() }, uSunDir: { value: new THREE.Vector3(-0.06, 0.24, -0.97).normalize() },
    uScroll: { value: 0 }, uKmRange: { value: new THREE.Vector2(RING_IN_KM, RING_OUT_KM) }, uScale: { value: KM },
    uSaturnR: { value: SATURN_R }, uOblate: { value: OBLATE }, uRingColor: { value: new THREE.Color(0xf6f4ef) },
  };

  /* planet + limb haze */
  const planetMat = new THREE.MeshStandardMaterial({ map: makeSaturnTexture(), roughness: 0.96, metalness: 0.0 });
  patchSaturn(planetMat, U);
  const planet = new THREE.Mesh(new THREE.SphereGeometry(SATURN_R, 192, 112), planetMat);
  planet.scale.set(1, OBLATE, 1); planet.position.copy(SATURN_POS); g.add(planet);
  const atmoMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uSunDir: U.uSunDir },
    vertexShader: `varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uSunDir; varying vec3 vN; varying vec3 vW;
      void main(){
        vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW);
        float f = pow(1.0 - max(dot(N, V), 0.0), 3.2);
        float lit = smoothstep(-0.25, 0.45, dot(N, uSunDir));
        vec3 c = mix(vec3(0.45, 0.55, 0.8), vec3(0.95, 0.88, 0.72), lit) * f * lit * 1.1;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(SATURN_R * 1.028, 128, 80), atmoMat);
  atmo.scale.set(1, OBLATE, 1); atmo.position.copy(SATURN_POS); g.add(atmo);

  /* the main ring slab: C / B / A rings, ending at the A ring's outer edge */
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0.0, side: THREE.DoubleSide, envMapIntensity: 0.15 });
  patchRing(ringMat, U);
  const ring = new THREE.Mesh(new THREE.RingGeometry(RING_IN_KM * KM, EDGE_KM * KM, 1024, 6), ringMat);
  ring.rotation.x = -Math.PI / 2; ring.position.copy(SATURN_POS); ring.receiveShadow = true; g.add(ring);

  /* edge walls: the ring is a thin slab (~10 m) — you can see its cut face at the outer edge and along the Keeler gap */
  const wallTex = textTexture(64, 256, (ctx, w, h) => {
    const gr = ctx.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f2efe8'); gr.addColorStop(0.35, '#c9c4ba'); gr.addColorStop(1, '#4e4f55');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { const y = Math.random() * h; ctx.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '30,30,36'},${0.08 + Math.random() * 0.18})`; ctx.fillRect(0, y, w, 1 + Math.random() * 2); }
  });
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.6, metalness: 0.0, side: THREE.DoubleSide });
  patchShadowReceiver(wallMat, U);
  const thetaHalf = 0.07;   // ±960 m of arc around the bus
  const walls = new THREE.Group(); walls.name = 'walls';
  walls.add(arcWall(EDGE_KM, 0.0, -RING_THICK, thetaHalf, 400, wallMat));
  walls.add(arcWall(KEELER_KM + KEELER_HALF_KM, 0.0, -RING_THICK, thetaHalf, 400, wallMat));
  walls.add(arcWall(KEELER_KM - KEELER_HALF_KM, 0.0, -RING_THICK, thetaHalf, 400, wallMat));
  g.add(walls);

  /* the F ring: a hair-thin bright thread 3,500 km further out, across the empty Roche division */
  const fMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.7, side: THREE.DoubleSide });
  patchShadowReceiver(fMat, U);
  const fRing = new THREE.Mesh(new THREE.RingGeometry((FRING_KM - 70) * KM, (FRING_KM + 70) * KM, 1024, 1), fMat);
  fRing.rotation.x = -Math.PI / 2; fRing.position.copy(SATURN_POS); g.add(fRing);

  /* stars: uniform field + galactic band + diffuse glow */
  const soft = makeRadialTexture(32, [[0, 'rgba(255,255,255,1)'], [0.5, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]);
  const starMat = (size, opacity = 1) => new THREE.PointsMaterial({ size, sizeAttenuation: false, map: soft, transparent: true, depthWrite: false, vertexColors: true, blending: THREE.AdditiveBlending, opacity });
  const mkPoints = (list, mat, order) => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(list.pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(list.col, 3)); const p = new THREE.Points(geo, mat); p.frustumCulled = false; p.renderOrder = order; g.add(p); return p; };
  const tint = (m) => { const t = Math.random(); return [m * (0.85 + 0.15 * t), m * (0.9 + 0.05 * t), m * (1.0 - 0.25 * t)]; };
  const R = 70000;
  const uni = { pos: [], col: [] };
  for (let i = 0; i < 9000; i++) {
    const z = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - z * z);
    uni.pos.push(R * r * Math.cos(a), R * z, R * r * Math.sin(a)); uni.col.push(...tint(0.25 + Math.pow(Math.random(), 5) * 0.75));
  }
  mkPoints(uni, starMat(2.0), -10);
  const n = new THREE.Vector3(0.35, 0.8, 0.49).normalize(), u = new THREE.Vector3().crossVectors(n, new THREE.Vector3(1, 0, 0)).normalize(), v = new THREE.Vector3().crossVectors(n, u);
  const gauss = () => { let s = 0; for (let k = 0; k < 4; k++) s += Math.random(); return (s - 2) / 0.577; };   // ~N(0,1)
  const band = { pos: [], col: [] }, glow = { pos: [], col: [] };
  const bandDir = (sigma) => { const phi = Math.random() * Math.PI * 2, d = gauss() * sigma; return new THREE.Vector3().addScaledVector(u, Math.cos(phi)).addScaledVector(v, Math.sin(phi)).multiplyScalar(Math.cos(d)).addScaledVector(n, Math.sin(d)); };
  for (let i = 0; i < 16000; i++) { const dir = bandDir(0.11); band.pos.push(R * dir.x, R * dir.y, R * dir.z); band.col.push(...tint(0.12 + Math.random() * 0.3)); }
  for (let i = 0; i < 900; i++) { const dir = bandDir(0.085); const m = 0.012 + Math.random() * 0.02; glow.pos.push(R * dir.x, R * dir.y, R * dir.z); glow.col.push(m * 0.8, m * 0.85, m); }
  mkPoints(band, starMat(1.5), -10);
  mkPoints(glow, new THREE.PointsMaterial({ size: 44, sizeAttenuation: false, map: makeRadialTexture(128, [[0, 'rgba(255,255,255,1)'], [0.5, 'rgba(255,255,255,0.3)'], [1, 'rgba(255,255,255,0)']]), transparent: true, depthWrite: false, vertexColors: true, blending: THREE.AdditiveBlending }), -11);
  g.traverse(o => { if (o.isPoints) o.raycast = () => {}; });   // never ray-test 25k stars on every mouse move

  /* the Sun: a small, blinding disc with a soft halo */
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeRadialTexture(256, [[0, 'rgba(255,255,255,1)'], [0.08, 'rgba(255,250,235,1)'], [0.16, 'rgba(255,240,210,0.55)'], [0.4, 'rgba(255,225,180,0.12)'], [1, 'rgba(255,215,170,0)']]),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  sunSprite.scale.set(2600, 2600, 1); sunSprite.renderOrder = -1; g.add(sunSprite);

  const api = {
    group: g, U, planet, ring, walls, fRing, sunSprite,
    sunDir: U.uSunDir.value,
    setSun(dir) { U.uSunDir.value.copy(dir).normalize(); sunSprite.position.copy(U.uSunDir.value).multiplyScalar(50000); },
    sunlightAt(p) {
      const toC = new THREE.Vector3().subVectors(SATURN_POS, p); toC.y /= OBLATE;
      const S = new THREE.Vector3().copy(U.uSunDir.value); S.y /= OBLATE; S.normalize();
      const along = toC.dot(S); if (along <= 0) return 1;
      const perp = Math.sqrt(Math.max(0, toC.lengthSq() - along * along));
      const t = Math.min(1, Math.max(0, (perp - SATURN_R) / 45)); return t * t * (3 - 2 * t);
    },
  };
  api.setSun(U.uSunDir.value);
  return api;
}
