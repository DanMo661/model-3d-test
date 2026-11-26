// Procedural canvas textures — no external image assets required.
import * as THREE from 'three';

export const CJK = '"Yu Gothic", "Meiryo", "Microsoft YaHei", "Noto Sans JP", "Hiragino Sans GB", sans-serif';

export function rng(seed = 1) {
  let s = (seed * 2654435761) >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function toTexture(canvas, { srgb = true, repeat = null, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

function grain(ctx, w, h, amount, rand) {
  const img = ctx.getImageData(0, 0, w, h); const d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (rand() - 0.5) * amount; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  ctx.putImageData(img, 0, 0);
}

export function textTexture(w, h, draw, opts = {}) {
  const c = makeCanvas(w, h); const ctx = c.getContext('2d');
  draw(ctx, w, h);
  return toTexture(c, opts);
}

/* ---------- ground ---------- */
export function sidewalkTexture() {
  const S = 512, c = makeCanvas(S, S), ctx = c.getContext('2d'), rand = rng(7);
  ctx.fillStyle = '#8a7c88'; ctx.fillRect(0, 0, S, S);
  const n = 3, cell = S / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const v = (rand() - 0.5) * 16;
    ctx.fillStyle = `rgb(${Math.round(182 + v)},${Math.round(166 + v)},${Math.round(176 + v)})`;
    ctx.fillRect(i * cell + 3, j * cell + 3, cell - 6, cell - 6);
    ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 2; ctx.strokeRect(i * cell + 5, j * cell + 5, cell - 10, cell - 10);
  }
  grain(ctx, S, S, 20, rand);
  return toTexture(c);
}

export function asphaltTexture() {
  const S = 512, c = makeCanvas(S, S), ctx = c.getContext('2d'), rand = rng(11);
  ctx.fillStyle = '#2a2e55'; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 12000; i++) {
    const x = rand() * S, y = rand() * S, r = 0.5 + rand() * 1.6, l = 22 + rand() * 55;
    ctx.fillStyle = `hsla(230, 28%, ${l}%, ${0.2 + rand() * 0.35})`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  return toTexture(c);
}

export function tactileTexture() {
  const S = 128, c = makeCanvas(S, S), ctx = c.getContext('2d');
  ctx.fillStyle = '#e4bb3c'; ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(0, 0, S, 3); ctx.fillRect(0, 0, 3, S);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
    const x = 14 + i * 25.5, y = 14 + j * 25.5;
    ctx.fillStyle = '#c39a1f'; ctx.beginPath(); ctx.arc(x + 1.5, y + 1.5, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2cf5a'; ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
  }
  return toTexture(c);
}

export function roofTileTexture() {
  const S = 256, c = makeCanvas(S, S), ctx = c.getContext('2d');
  ctx.fillStyle = '#1a2150'; ctx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 16) {
    ctx.fillStyle = 'rgba(96,116,210,0.38)'; ctx.fillRect(0, y, S, 2);
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(0, y + 13, S, 3);
    const off = ((y / 16) % 2) * 16;
    for (let x = off; x < S; x += 32) { ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(x, y, 1, 16); }
  }
  return toTexture(c);
}

export function floorTileTexture() {
  const S = 256, c = makeCanvas(S, S), ctx = c.getContext('2d');
  ctx.fillStyle = '#ebe6da'; ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = 'rgba(120,110,100,0.35)'; ctx.lineWidth = 2;
  for (let i = 0; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 128, 0); ctx.lineTo(i * 128, S); ctx.moveTo(0, i * 128); ctx.lineTo(S, i * 128); ctx.stroke(); }
  return toTexture(c);
}

export function manholeTexture() {
  return textTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#3a3d4c'; ctx.beginPath(); ctx.arc(128, 128, 126, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#555a6c'; ctx.lineWidth = 6;
    for (let r = 20; r < 120; r += 22) { ctx.beginPath(); ctx.arc(128, 128, r, 0, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = '#252733';
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; ctx.fillRect(128 + Math.cos(a) * 100 - 5, 128 + Math.sin(a) * 100 - 5, 10, 10); }
  });
}

export function grateTexture() {
  return textTexture(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#2a2d3a'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#555a6c'; for (let x = 8; x < w; x += 24) ctx.fillRect(x, 8, 10, h - 16);
    ctx.strokeStyle = '#555a6c'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, w - 6, h - 6);
  });
}

export function stripeTexture() {
  return textTexture(128, 256, (ctx, w, h) => {
    ctx.fillStyle = '#e6bc2e'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#15151a';
    for (let y = -128; y < h + 128; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y - 40); ctx.lineTo(w, y - 10); ctx.lineTo(0, y + 30); ctx.closePath(); ctx.fill(); }
  });
}

/* ---------- signs ---------- */
export function fasciaTexture() {
  return textTexture(2048, 160, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fffaf0'); g.addColorStop(1, '#f3ecdd');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e9a23b'; ctx.fillRect(w * 0.44, h - 7, w * 0.36, 5);
    ctx.fillStyle = '#1f2b6e'; ctx.font = `bold 104px ${CJK}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('ほしのマート', w * 0.62, h * 0.5);
    ctx.fillStyle = '#16a3a3'; ctx.font = `bold 30px ${CJK}`; ctx.fillText('HOSHINO MART', w * 0.88, h * 0.5);
  });
}

export function roofSignTexture() {
  return textTexture(256, 768, (ctx, w, h) => {
    ctx.fillStyle = '#f7f9fb'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#16b3a6'; ctx.font = `bold 150px ${CJK}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('24', w / 2, 118);
    ctx.strokeStyle = '#16b3a6'; ctx.lineWidth = 4; ctx.strokeRect(40, 228, 176, 496);
    ctx.fillStyle = '#1d9d90'; ctx.font = `bold 84px ${CJK}`;
    ['時', '間', '営', '業'].forEach((ch, i) => ctx.fillText(ch, w / 2, 296 + i * 118));
  });
}

export function aFrameTexture() {
  return textTexture(256, 384, (ctx, w, h) => {
    ctx.fillStyle = '#fbfbf7'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#d7262b'; ctx.font = `bold 30px ${CJK}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('おにぎり', w / 2, 48); ctx.fillText('全品', w / 2, 86);
    ctx.fillStyle = '#1a1a1a'; ctx.font = `bold 104px ${CJK}`; ctx.fillText('100', w / 2 - 20, 180);
    ctx.font = `bold 62px ${CJK}`; ctx.fillText('円', w / 2 + 80, 190);
    ctx.font = `bold 26px ${CJK}`; ctx.fillText('から', w / 2, 240);
    ctx.fillStyle = '#d7262b'; ctx.font = `bold 28px ${CJK}`; ctx.fillText('たこ焼き 100円', w / 2, 292);
    ctx.fillStyle = '#1a1a1a'; ctx.font = `bold 22px ${CJK}`; ctx.fillText('16:00 ~ 22:00', w / 2, 336);
  });
}

export function parkingSignTexture() {
  return textTexture(384, 288, (ctx, w, h) => {
    ctx.fillStyle = '#1e4fa0'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 10; ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = '#fff'; ctx.font = `bold 118px ${CJK}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('驻车场', w / 2, h / 2 + 4);
  });
}

export function arrowSignTexture() {
  return textTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#1e4fa0'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#fff'; ctx.font = `bold 50px ${CJK}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('驻车场', w / 2, 70);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(180, 195); ctx.lineTo(180, 145); ctx.lineTo(70, 145); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(70, 145); ctx.lineTo(100, 118); ctx.moveTo(70, 145); ctx.lineTo(100, 172); ctx.stroke();
  });
}

export function noParkingTexture() {
  return textTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(128, 128, 124, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1d3f9e'; ctx.beginPath(); ctx.arc(128, 128, 104, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = `bold 112px ${CJK}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('P', 128, 128);
    ctx.strokeStyle = '#d7262b'; ctx.lineWidth = 22; ctx.beginPath(); ctx.arc(128, 128, 114, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(48, 48); ctx.lineTo(208, 208); ctx.stroke();
  });
}

export function welcomeMatTexture() {
  return textTexture(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#8d8d97'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 6; ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = '#f4f4f4'; ctx.font = `bold 76px ${CJK}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('WELCOME', w / 2, h / 2);
  });
}

export function vendingTexture() {
  return textTexture(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#c8202a'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e8ecf2'; ctx.fillRect(24, 36, w - 48, 190);
    const colors = ['#f3c33c', '#2f7fd0', '#e24a3a', '#3bb37a', '#f5f5f5', '#8a56c9'];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) { ctx.fillStyle = colors[(r * 5 + c) % colors.length]; ctx.fillRect(34 + c * 40, 50 + r * 60, 30, 48); }
    ctx.fillStyle = '#1a1a1a'; ctx.fillRect(30, 256, w - 60, 60);
    for (let c = 0; c < 5; c++) { ctx.fillStyle = '#f5d060'; ctx.fillRect(38 + c * 40, 268, 20, 20); ctx.fillStyle = '#3a3a3a'; ctx.fillRect(38 + c * 40, 294, 20, 10); }
    ctx.fillStyle = '#111'; ctx.fillRect(30, 336, w - 60, 18);
    ctx.fillStyle = '#222'; ctx.fillRect(40, 404, w - 80, 62);
    ctx.fillStyle = '#fff'; ctx.font = `bold 22px ${CJK}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('つめた〜い', w / 2, 20);
  });
}

export function atmTexture() {
  return textTexture(256, 384, (ctx, w, h) => {
    ctx.fillStyle = '#5b6070'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2a2f3c'; ctx.fillRect(20, 30, w - 40, 120);
    ctx.fillStyle = '#4ec3ff'; ctx.fillRect(36, 46, w - 72, 88);
    ctx.fillStyle = '#0b2a44'; ctx.font = `bold 40px ${CJK}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('ATM', w / 2, 92);
    ctx.fillStyle = '#1a1d26'; ctx.fillRect(60, 190, w - 120, 30);
    ctx.fillStyle = '#9aa3b5'; ctx.fillRect(30, 250, w - 60, 40);
    ctx.fillStyle = '#333'; ctx.fillRect(40, 320, w - 80, 40);
  });
}

export function acGrillTexture() {
  return textTexture(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#dfe3e8'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#9aa3ad'; ctx.lineWidth = 2;
    for (let r = 10; r < 120; r += 9) { ctx.beginPath(); ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = '#b7bec8'; ctx.beginPath(); ctx.arc(w / 2, h / 2, 8, 0, Math.PI * 2); ctx.fill();
  });
}

export function shelfTexture(seed = 3, rows = 4) {
  const w = 512, h = rows * 64, c = makeCanvas(w, h), ctx = c.getContext('2d'), rand = rng(seed);
  ctx.fillStyle = '#d8d2c4'; ctx.fillRect(0, 0, w, h);
  const colors = ['#e5533d', '#f2b134', '#3b8fd9', '#43a86b', '#f4f1e8', '#8f5fd6', '#f08aa0', '#2f3a4a', '#ffd34d', '#57c7d4'];
  for (let row = 0; row < rows; row++) {
    const y = row * 64;
    ctx.fillStyle = '#8a8478'; ctx.fillRect(0, y + 58, w, 6);
    let x = 4;
    while (x < w - 10) {
      const bw = 14 + rand() * 22, bh = 34 + rand() * 18;
      ctx.fillStyle = colors[Math.floor(rand() * colors.length)]; ctx.fillRect(x, y + 56 - bh, bw, bh);
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x + 2, y + 56 - bh + 3, bw - 4, 5);
      x += bw + 3 + rand() * 6;
    }
  }
  return toTexture(c);
}

export function spokeTexture() {
  return textTexture(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(200,205,215,0.9)'; ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(64, 64); ctx.lineTo(64 + Math.cos(a) * 62, 64 + Math.sin(a) * 62); ctx.stroke(); }
  });
}

export function meshTexture() {
  return textTexture(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(170,178,190,0.95)'; ctx.lineWidth = 3;
    for (let i = 0; i <= 8; i++) { const p = i * 16; ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, h); ctx.moveTo(0, p); ctx.lineTo(w, p); ctx.stroke(); }
  });
}
