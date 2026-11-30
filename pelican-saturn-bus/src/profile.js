// Scale: 1 scene unit = 1 metre next to the bus; 1 km = 0.1 units (bus ≈ 11 units long, Saturn's radius ≈ 6027 units).
// Constants plus all procedural textures: ring radial profile, Saturn bands, ice detail, sprites.
import * as THREE from 'three';

export const KM = 0.1;                       // scene units per kilometre
export const SATURN_R = 60268 * KM;          // equatorial radius → 6026.8 units
export const OBLATE = 0.902;                 // polar / equatorial
export const BUS_R_KM = 136690;              // the bus drives along the very outer edge of the A ring
export const BUS_R = BUS_R_KM * KM;          // 13669 units from Saturn's centre
export const EDGE_KM = 136775;               // outer edge of the A ring  (8.5 m outward of the bus)
export const KEELER_KM = 136505, KEELER_HALF_KM = 21;   // Keeler gap (18.5 m inward, 4.2 m wide)
export const GAP_Z0 = (BUS_R_KM - (KEELER_KM + KEELER_HALF_KM)) * KM, GAP_Z1 = (BUS_R_KM - (KEELER_KM - KEELER_HALF_KM)) * KM;   // the gap in scene z: 16.4 .. 20.6
export const FRING_KM = 140180;              // the thin F ring, 3,490 km further out
export const RING_THICK = 1.0;               // visible slab thickness at edges (10 m)
export const LANE_MIN = -5.5, LANE_MAX = 150; // steerable band (units): from the void edge, across the Keeler gap, deep into the broad A ring
export const RING_IN_KM = 66900, RING_OUT_KM = 141500;
export const SATURN_POS = new THREE.Vector3(0, 0, BUS_R);   // Saturn is to the bus's right (+Z)

const hash1 = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const vnoise1 = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash1(i) * (1 - u) + hash1(i + 1) * u; };
export const fbm1 = (x, oct = 4) => { let v = 0, a = 0.5, s = 0; for (let o = 0; o < oct; o++) { v += a * vnoise1(x); s += a; x = x * 2.13 + 17.3; a *= 0.5; } return v / s; };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const notch = (c, w, k) => 1 - Math.exp(-((k - c) * (k - c)) / (2 * w * w));
const bump = (c, w, k) => Math.exp(-((k - c) * (k - c)) / (2 * w * w));

/* ---------- ring radial profile: R = albedo, G = optical depth / 2.5 ---------- */
export function makeRingProfile() {
  const N = 4096, data = new Uint8Array(N * 4);
  for (let i = 0; i < N; i++) {
    const km = RING_IN_KM + (RING_OUT_KM - RING_IN_KM) * i / (N - 1);
    let od = 0, alb = 0;
    if (km < 74510) {                                             // D ring (very faint)
      od = 0.003 + 0.006 * fbm1(km / 400); alb = 0.12 * fbm1(km / 400);
    } else if (km < 92000) {                                      // C ring
      od = 0.07 + 0.07 * fbm1(km / 700) + 0.05 * (fbm1(km / 45, 3) - 0.5);
      alb = 0.2 + 0.1 * fbm1(km / 500 + 3);
      od *= notch(77870, 70, km) * notch(87500, 120, km) * notch(88690, 60, km);
      const pl = smooth(87400, 87700, km) * (1 - smooth(88300, 88600, km));
      od += 0.25 * pl; alb += 0.12 * pl;
    } else if (km < 117580) {                                     // B ring (brightest, densest)
      od = 1.1 + 1.2 * fbm1(km / 1500, 3) + 0.5 * (fbm1(km / 160, 3) - 0.5);
      alb = 0.6 + 0.16 * fbm1(km / 2400, 3) + 0.08 * (fbm1(km / 220, 3) - 0.5);
      alb *= 0.82 + 0.18 * smooth(92000, 99000, km); od *= 0.7 + 0.3 * smooth(92000, 99000, km);
      alb *= 1 - 0.28 * smooth(115000, 117000, km); od *= 1 - 0.4 * smooth(115000, 117000, km);
    } else if (km < 122170) {                                     // Cassini division
      od = 0.04 + 0.05 * fbm1(km / 400 + 9); alb = 0.28 + 0.1 * fbm1(km / 300 + 5);
      od += 0.5 * bump(117680, 90, km) + 0.3 * bump(118280, 55, km) + 0.25 * bump(118980, 45, km) + 0.35 * bump(120000, 110, km)
          + 0.2 * bump(120430, 40, km) + 0.25 * bump(121260, 55, km) + 0.3 * bump(122030, 45, km);
      alb += 0.2 * bump(117680, 90, km) + 0.15 * bump(120000, 110, km) + 0.1 * bump(122030, 45, km);
    } else if (km < 136775) {                                     // A ring
      od = 0.55 + 0.35 * fbm1(km / 1200, 3) + 0.2 * (fbm1(km / 90, 3) - 0.5);
      alb = 0.48 + 0.12 * fbm1(km / 1800, 3);
      if (km < 124000) { const r2 = fbm1(km / 55, 3); od *= 0.55 + 0.9 * r2; alb *= 0.85 + 0.3 * r2; }
      od *= notch(133589, 150, km) * notch(136505, 14, km);
      alb = alb * notch(133589, 110, km) * notch(136505, 12, km);          // gaps are see-through (albedo → 0 → discard)
      od += 0.3 * bump(133100, 25, km) + 0.25 * bump(133700, 20, km);
    } else if (km < 140800) {                                     // F ring
      od = 0.3 * bump(140180, 60, km) + 0.15 * bump(140330, 30, km);
      alb = 0.5 * bump(140180, 60, km) + 0.3 * bump(140330, 30, km);
    }
    data[i * 4] = Math.min(255, alb * 255); data[i * 4 + 1] = Math.min(255, od / 2.5 * 255); data[i * 4 + 2] = 0; data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, N, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  return tex;
}

/* ---------- Saturn: banded cloud tops (periodic noise, seamless in longitude) ---------- */
export function makeSaturnTexture() {
  const W = 1024, H = 512; const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d'); const img = ctx.createImageData(W, H); const d = img.data;
  const H2 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const pn = (x, y, P) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const m = (a) => ((a % P) + P) % P;
    const a = H2(m(ix), iy), b = H2(m(ix + 1), iy), e = H2(m(ix), iy + 1), f = H2(m(ix + 1), iy + 1);
    return (a * (1 - ux) + b * ux) * (1 - uy) + (e * (1 - ux) + f * ux) * uy;
  };
  const fbmP = (u, v, P0, oct) => { let val = 0, a = 0.5, s = 0, P = P0; for (let o = 0; o < oct; o++) { val += a * pn(u * P, v * P, P); s += a; a *= 0.5; P *= 2; } return val / s; };
  const stops = [[-90, [0x78, 0x86, 0x8c]], [-62, [0x8e, 0x99, 0x97]], [-45, [0xb8, 0xb5, 0xa2]], [-28, [0xd5, 0xc8, 0xa6]], [-14, [0xc8, 0xb7, 0x91]],
    [-5, [0xe8, 0xde, 0xc4]], [0, [0xf0, 0xe8, 0xd0]], [6, [0xe4, 0xd7, 0xb8]], [15, [0xcc, 0xb9, 0x94]], [26, [0xdb, 0xce, 0xad]],
    [38, [0xc5, 0xb7, 0x96]], [50, [0xb7, 0xb3, 0x9d]], [62, [0x9c, 0xa2, 0x9b]], [78, [0x8a, 0x94, 0x92]], [90, [0x8c, 0x99, 0x99]]];
  const sample = (lat) => {
    for (let i = 0; i < stops.length - 1; i++) {
      const [la, ca] = stops[i], [lb, cb] = stops[i + 1];
      if (lat >= la && lat <= lb) { const t = (lat - la) / (lb - la); return [ca[0] + (cb[0] - ca[0]) * t, ca[1] + (cb[1] - ca[1]) * t, ca[2] + (cb[2] - ca[2]) * t]; }
    }
    return stops[stops.length - 1][1];
  };
  const bandLUT = new Float32Array(2048);           // fine band brightness vs. latitude (1-D)
  for (let i = 0; i < 2048; i++) { const lat = -90 + 180 * i / 2043; bandLUT[i] = 1 + 0.16 * (fbm1(lat / 2.6 + 40, 4) - 0.5) + 0.08 * (fbm1(lat / 0.7 + 80, 3) - 0.5); }
  for (let y = 0; y < H; y++) {
    const lat = (0.5 - y / H) * 180;
    for (let x = 0; x < W; x++) {
      const lon = x / W, v = lat / 180 + 0.5;
      const turb = (fbmP(lon, v, 6, 3) - 0.5) * 2.4;                       // wavy band edges (degrees)
      const latP = Math.max(-90, Math.min(90, lat + turb));
      const [r, g, b] = sample(latP);
      const band = bandLUT[Math.min(2047, Math.max(0, Math.round((latP + 90) / 180 * 2043)))];
      const streak = 1 + 0.05 * (fbmP(lon, v, 40, 2) - 0.5) * 2;           // longitudinal streaks
      const k = band * streak;
      const i = (y * W + x) * 4; d[i] = r * k; d[i + 1] = g * k; d[i + 2] = b * k; d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/* ---------- tileable ice detail: R lumps, G grain, B sparkle ---------- */
export function makeDetailTexture() {
  const S = 512; const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d'); const img = ctx.createImageData(S, S); const d = img.data;
  const pn = (x, y, P) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const m = (a) => ((a % P) + P) % P;
    const h = (a, b) => hash1(m(a) * 131 + m(b) * 71 + P * 1000);
    return (h(ix, iy) * (1 - ux) + h(ix + 1, iy) * ux) * (1 - uy) + (h(ix, iy + 1) * (1 - ux) + h(ix + 1, iy + 1) * ux) * uy;
  };
  const fbmP = (u, v, P0, oct) => { let val = 0, a = 0.5, s = 0, P = P0; for (let o = 0; o < oct; o++) { val += a * pn(u * P, v * P, P); s += a; a *= 0.5; P *= 2; } return val / s; };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, i = (y * S + x) * 4;
    d[i] = 255 * fbmP(u, v, 6, 4);
    d[i + 1] = 255 * (0.6 * fbmP(u, v, 48, 3) + 0.4 * hash1(x * 7919 + y));
    d[i + 2] = hash1(x * 31 + y * 17) > 0.965 ? 255 : 0; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16;
  t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}

/* ---------- sprites ---------- */
export function makeRadialTexture(size, stops) {
  const c = document.createElement('canvas'); c.width = c.height = size; const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [p, col] of stops) g.addColorStop(p, col);
  ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function textTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
