// 材质与贴图工具：所有带夜间发光的材质都通过共享 uniform uNight 自动响应昼夜。
import * as THREE from 'three';
import { U, SHARED_GLSL } from './env.js';

export const CJK = '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", "Microsoft JhengHei", "Noto Sans TC", sans-serif';
const SERIF = '"Noto Serif SC", "SimSun", "Songti SC", serif';

/**
 * 通用 PBR 材质。opts: color, roughness, metalness, side, transparent, opacity, envMapIntensity, flatShading,
 *   emissive(颜色) + emissiveIntensity(夜间强度), spill(受街灯地面反光), flicker(闪烁幅度), show(参与幻彩咏香江)
 */
export function std(opts = {}) {
  const m = new THREE.MeshStandardMaterial({
    color: opts.color ?? 0xffffff, roughness: opts.roughness ?? 0.8, metalness: opts.metalness ?? 0.0, side: opts.side ?? THREE.FrontSide,
    transparent: !!opts.transparent, opacity: opts.opacity ?? 1, envMapIntensity: opts.envMapIntensity ?? 1.0, flatShading: !!opts.flatShading,
    depthWrite: opts.depthWrite ?? true, vertexColors: !!opts.vertexColors, map: opts.map || null, emissive: new THREE.Color(0x000000),
  });
  if (opts.emissive !== undefined || opts.spill || opts.show) nightify(m, opts);
  return m;
}

// 注入：emissive * intensity * uNight (+ 地面路灯光晕 + 灯光秀)
export function nightify(m, opts = {}) {
  const hasE = opts.emissive !== undefined, spill = opts.spill ? (opts.spillI ?? 0.35) : 0, show = !!opts.show, flicker = opts.flicker ?? 0;
  const grad = opts.gradY ? opts.gradY : null;   // [yBottom, yTop]: 泛光照明自下而上衰减
  m.onBeforeCompile = (shader) => {
    for (const k of ['uNight', 'uDusk', 'uTime', 'uSunDir', 'uLightTex', 'uLightMeta', 'uShow', 'uShowT']) shader.uniforms[k] = U[k];
    shader.uniforms.uEmis = { value: new THREE.Color(opts.emissive ?? 0x000000) }; shader.uniforms.uEmisI = { value: opts.emissiveIntensity ?? 1 };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos; varying vec3 vWNrm;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vWNrm = normalize(mat3(modelMatrix) * normal);');
    let f = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos; varying vec3 vWNrm;\n' + SHARED_GLSL + '\nuniform vec3 uEmis; uniform float uEmisI;');
    let add = '';
    if (hasE) { const g = grad ? ` * (1.0 - smoothstep(${grad[0].toFixed(2)}, ${grad[1].toFixed(2)}, vWPos.y))` : ''; add += flicker ? `totalEmissiveRadiance += uEmis * uEmisI * uNight * (1.0 + ${flicker.toFixed(3)} * sin(uTime * 9.0 + vWPos.y * 0.7))${g};` : `totalEmissiveRadiance += uEmis * uEmisI * uNight${g};`; }
    if (spill) add += `{ float lmS = texture2D(uLightTex, (vWPos.xz - uLightMeta.xy) * uLightMeta.zw).r; totalEmissiveRadiance += vec3(1.0, 0.72, 0.42) * uNight * lmS * exp(-max(0.0, vWPos.y - 4.0) / 22.0) * ${spill.toFixed(3)} * (0.4 + 0.6 * abs(vWNrm.y)); }`;
    if (show) add += `{ float wv = sin(vWPos.x * 0.011 - uShowT * 2.2 + vWPos.z * 0.006); vec3 sc = 0.5 + 0.5 * cos(6.2831 * (wv + vec3(0.0, 0.33, 0.67)) + uShowT); totalEmissiveRadiance += sc * uShow * ${((opts.showI ?? 0.5)).toFixed(3)} * (0.35 + 0.65 * abs(vWNrm.y)) ; }`;
    f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + add);
    shader.fragmentShader = f;
  };
  m.customProgramCacheKey = () => `std|${hasE}|${spill}|${show}|${flicker}|${opts.showI ?? 0}|${grad ? grad.join(',') : ''}`;
  return m;
}

export const glass = (opts = {}) => std({ color: opts.color ?? 0x8fb0cc, roughness: opts.roughness ?? 0.12, metalness: opts.metalness ?? 0.75, envMapIntensity: opts.envMapIntensity ?? 1.3, ...opts });
export const concrete = (color = 0x8a8884, opts = {}) => std({ color, roughness: 0.92, ...opts });
export const metal = (color = 0xb8bcc0, opts = {}) => std({ color, roughness: 0.35, metalness: 0.9, ...opts });
export const paint = (color, opts = {}) => std({ color, roughness: 0.55, ...opts });

// 常亮光源（白天也亮，如 LED 屏、船灯）：用 emissive 本身（three 原生）并乘以 (0.35 + 0.65 uNight)
export function lamp(color, intensity = 2) { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), toneMapped: true }); return m; }

// 文字贴图
export function textTexture(text, opts = {}) {
  const w = opts.w ?? 512, h = opts.h ?? 128, c = document.createElement('canvas'); c.width = w; c.height = h; const ctx = c.getContext('2d');
  if (opts.bg) { ctx.fillStyle = opts.bg; ctx.fillRect(0, 0, w, h); }
  ctx.fillStyle = opts.color ?? '#ffffff'; ctx.font = `${opts.weight ?? 'bold'} ${opts.size ?? Math.round(h * 0.6)}px ${opts.serif ? SERIF : CJK}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (opts.stroke) { ctx.lineWidth = opts.strokeW ?? 6; ctx.strokeStyle = opts.stroke; ctx.strokeText(text, w / 2, h / 2); }
  ctx.fillText(text, w / 2, h / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// 广告牌 / 楼顶大字：白天可见、夜间发光
export function sign(text, opts = {}) {
  const tex = textTexture(text, opts);
  const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6, metalness: 0, emissive: new THREE.Color(opts.emissive ?? 0xffffff), emissiveMap: tex, emissiveIntensity: 0.0, side: opts.side ?? THREE.DoubleSide, depthWrite: false });
  mat.onBeforeCompile = (s) => { s.uniforms.uNight = U.uNight; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= uNight * ' + (opts.glow ?? 2.2).toFixed(2) + ' + 0.08;'); };
  mat.customProgramCacheKey = () => 'sign' + (opts.glow ?? 2.2);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(opts.width ?? 40, (opts.width ?? 40) * (opts.h ?? 128) / (opts.w ?? 512)), mat);
  return mesh;
}

// 沿点列生成管（中银的 X 桁架、桥梁拉索等）
export function tube(points, radius, mat, closed = false, segs = 64) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => p.clone()), closed, 'centripetal');
  const g = new THREE.TubeGeometry(curve, segs, radius, segs >= 32 ? 8 : 6, closed);
  return new THREE.Mesh(g, mat);
}
// 直线杆件（桁架 / 柱）
export function beam(a, b, w, h, mat) {
  const len = a.distanceTo(b); const m = new THREE.Mesh(new THREE.BoxGeometry(w, len, h), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); return m;
}
// 多边形拉伸：rings = [[x,z],...] 首环为外轮廓，其余为洞；y0..y1 为高度范围
export function extrude(rings, y0, y1, mat, opts = {}) {
  const shape = new THREE.Shape(rings[0].map(([x, z]) => new THREE.Vector2(x, z)));
  for (let i = 1; i < rings.length; i++) shape.holes.push(new THREE.Path(rings[i].map(([x, z]) => new THREE.Vector2(x, z))));
  const g = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false, curveSegments: 4 });
  g.rotateX(Math.PI / 2); g.translate(0, y1, 0);   // extrude 沿 +z → 旋转后向下
  if (opts.curveSteps) { const g2 = g.clone(); }
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = !!opts.shadow; return m;
}
export { U };
