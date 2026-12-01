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
    depthWrite: opts.depthWrite ?? true, vertexColors: !!opts.vertexColors, map: opts.map || null,
    // nightMap：贴图自发光（emissiveMap，如“亮窗图”）只在夜间可见
    emissive: new THREE.Color(opts.nightMap ? (opts.matEmissive ?? 0xffffff) : 0x000000), emissiveMap: opts.emissiveMap || null,
  });
  if (opts.emissive !== undefined || opts.spill || opts.show || opts.nightMap) nightify(m, opts);
  else if (!opts.map && !opts.vertexColors) m.userData.nk = 'plain';   // 可参与“顶点色合批”的素色材质
  return m;
}

// 注入：emissive * intensity * uNight (+ 地面路灯光晕 + 灯光秀)。材质带 defines.VH_VEMIS 时改用逐顶点自发光（合批用）。
export function nightify(m, opts = {}) {
  const hasE = opts.emissive !== undefined, spill = opts.spill ? (opts.spillI ?? 0.35) : 0, show = !!opts.show, flicker = opts.flicker ?? 0;
  const grad = opts.gradY ? opts.gradY : null;   // [yBottom, yTop]: 泛光照明自下而上衰减
  m.onBeforeCompile = (shader) => {
    for (const k of ['uNight', 'uDusk', 'uTime', 'uSunDir', 'uLightTex', 'uLightMeta', 'uShow', 'uShowT']) shader.uniforms[k] = U[k];
    shader.uniforms.uEmis = { value: new THREE.Color(opts.emissive ?? 0x000000) }; shader.uniforms.uEmisI = { value: opts.emissiveIntensity ?? 1 };
    const vc = m.defines && m.defines.VH_VEMIS !== undefined;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos; varying vec3 vWNrm;\n#ifdef VH_VEMIS\nattribute vec3 aEmis; varying vec3 vEmis;\n#endif')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vWNrm = normalize(mat3(modelMatrix) * normal);\n#ifdef VH_VEMIS\nvEmis = aEmis;\n#endif');
    // 所有“数值参数”都走 uniform：着色器源码只按开关组合不同，程序数量从上百降到十几个
    // （每个程序首次使用时 D3D11 都要创建一次着色器对象，约几十毫秒；程序越少首帧越快）
    shader.uniforms.uSpillI = { value: spill }; shader.uniforms.uShowI = { value: opts.showI ?? 0.5 }; shader.uniforms.uFlick = { value: flicker }; shader.uniforms.uNightI = { value: opts.emissiveIntensity ?? 1 };
    shader.uniforms.uGradY = { value: new THREE.Vector2(grad ? grad[0] : 0, grad ? grad[1] : 1) };
    let f = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos; varying vec3 vWNrm;\n#ifdef VH_VEMIS\nvarying vec3 vEmis;\n#endif\n' + SHARED_GLSL + '\nuniform vec3 uEmis; uniform float uEmisI; uniform float uSpillI; uniform float uShowI; uniform float uFlick; uniform float uNightI; uniform vec2 uGradY;');
    let add = '';
    if (hasE) { const tail = (flicker ? ' * (1.0 + uFlick * sin(uTime * 9.0 + vWPos.y * 0.7))' : '') + (grad ? ' * (1.0 - smoothstep(uGradY.x, uGradY.y, vWPos.y))' : '');
      add += `#ifdef VH_VEMIS\n totalEmissiveRadiance += vEmis * uNight${tail};\n#else\n totalEmissiveRadiance += uEmis * uEmisI * uNight${tail};\n#endif\n`; }
    if (spill) add += `{ float lmS = texture2D(uLightTex, (vWPos.xz - uLightMeta.xy) * uLightMeta.zw).r; totalEmissiveRadiance += vec3(1.0, 0.72, 0.42) * uNight * lmS * exp(-max(0.0, vWPos.y - 4.0) / 22.0) * uSpillI * (0.4 + 0.6 * abs(vWNrm.y)); }`;
    if (show) add += `{ float wv = sin(vWPos.x * 0.011 - uShowT * 2.2 + vWPos.z * 0.006); vec3 sc = 0.5 + 0.5 * cos(6.2831 * (wv + vec3(0.0, 0.33, 0.67)) + uShowT); totalEmissiveRadiance += sc * uShow * uShowI * (0.35 + 0.65 * abs(vWNrm.y)) ; }`;
    if (opts.nightMap) add += 'totalEmissiveRadiance *= uNight * uNightI;';
    f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + add);
    shader.fragmentShader = f;
  };
  const vc = m.defines && m.defines.VH_VEMIS !== undefined;
  m.customProgramCacheKey = () => `std|${hasE}|${spill > 0}|${show}|${flicker > 0}|${!!grad}|${vc}|${!!opts.nightMap}`;
  // 供静态合批去重用：相同的夜间发光参数才能共用材质
  m.userData.nk = [opts.emissive ?? null, opts.emissiveIntensity ?? 1, spill, show, flicker, grad || null, opts.showI ?? 0, opts.nightMap ? 'nm' : ''].join('|');
  return m;
}

// 反射玻璃：夜间环境贴图很暗，若不补一点底色会全黑。默认给一个很暗的蓝灰底（仅夜间可见），可被 opts.emissive 覆盖。
export const glass = (opts = {}) => {
  const o = { color: opts.color ?? 0x8fb0cc, roughness: opts.roughness ?? 0.12, metalness: opts.metalness ?? 0.75, envMapIntensity: opts.envMapIntensity ?? 1.3, ...opts };
  if (o.emissive === undefined) { o.emissive = o.nightColor ?? 0x141c2e; o.emissiveIntensity = o.nightI ?? 0.9; }
  return std(o);
};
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
  mat.onBeforeCompile = (s) => { s.uniforms.uNight = U.uNight; s.uniforms.uGlow = { value: opts.glow ?? 2.2 }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight; uniform float uGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= uNight * uGlow + 0.08;'); };
  mat.customProgramCacheKey = () => 'sign';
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
// 由 std() 创建的“素色”材质的可合批信息：返回 nk 字符串；null 表示不可合批
export function bakeInfo(m) {
  if (!m || m.type !== 'MeshStandardMaterial' || !m.isMeshStandardMaterial) return null;
  if (m.map || m.emissiveMap || m.normalMap || m.roughnessMap || m.metalnessMap || m.aoMap || m.alphaMap || m.bumpMap || m.displacementMap || m.transparent || m.alphaTest > 0) return null;
  if (m.userData.nk === undefined || (m.userData.nk || '').endsWith('|nm')) return null;   // 带贴图自发光的不参与合批
  if (m.defines && m.defines.VH_VEMIS !== undefined) return null;   // 已是合批材质
  return m.userData.nk;
}
// 为一批“素色 std 材质”生成带顶点色 + 逐顶点自发光的合批材质（颜色差异烘进顶点属性）
export function bakeMaterial(nk, proto) {
  let opts = {};
  if (nk !== 'plain') { const [e, ei, sp, sh, fl, gr, si] = nk.split('|'); opts = { emissive: (e === 'null' || e === '') ? undefined : (/^\d+$/.test(e) ? Number(e) : e), emissiveIntensity: parseFloat(ei), spill: sp !== '0', spillI: parseFloat(sp), show: sh === 'true', flicker: parseFloat(fl), gradY: (!gr || gr === 'null') ? undefined : gr.split(',').map(Number), showI: parseFloat(si) }; }
  const m = std({ color: 0xffffff, roughness: proto.roughness, metalness: proto.metalness, side: proto.side, envMapIntensity: proto.envMapIntensity, flatShading: proto.flatShading, ...opts });
  m.vertexColors = true; m.defines = Object.assign({}, m.defines, { VH_VEMIS: 1 }); m.userData.noBatch = true;
  return m;
}
export { U };
