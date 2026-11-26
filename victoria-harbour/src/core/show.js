// 幻彩咏香江：从参与地标的楼顶射出的旋转探照灯光柱。强度随 uShow（HUD 按钮）渐变。
import * as THREE from 'three';
import { U } from './env.js';

const VERT = `varying float vT; varying vec3 vN; varying vec3 vV;
void main() { vT = position.y; vec4 wp = modelMatrix * vec4(position, 1.0); vV = normalize(cameraPosition - wp.xyz); vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * wp; }`;
const FRAG = `varying float vT; varying vec3 vN; varying vec3 vV; uniform vec3 uColor; uniform float uI; uniform float uLen;
void main() { float t = clamp(vT / uLen, 0.0, 1.0); float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.6); float a = (1.0 - t); a = a * a * 0.5 + (1.0 - t) * 0.08; gl_FragColor = vec4(uColor * uI * a * edge, 1.0); }`;

export const SHOW_KEYS = ['icc', 'ifc2', 'boc', 'centralplaza', 'center', 'ckc', 'ckc2', 'shkcentre', 'revenue', 'immigration', 'k11atelier', 'cullinan', 'harbourcentre', 'emperor', 'ocecentre', 'exch', 'henderson', 'lippo', 'united', 'far east', 'conventionplaza', 'grandhyatt', 'masterpiece', 'isquare', 'empirecentre', 'tstcentre', 'admiralty', 'hysan', 'wtc', 'timessq', 'ifc1', 'jardine', 'hsbc'];

export function buildShow(reg) {
  const group = new THREE.Group(); group.name = 'show'; group.raycast = () => {};
  const cands = reg.filter((e) => SHOW_KEYS.includes(e.key) && e.group);
  const seen = new Set(); const beams = [];
  const box = new THREE.Box3();
  for (const e of cands) {
    const kk = e.key; if (seen.has(kk)) continue; seen.add(kk);
    box.setFromObject(e.group); const top = box.max.y; if (top < 90) continue;
    const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
    const len = 1100 + (top > 250 ? 700 : 0);
    const geo = new THREE.CylinderGeometry(90, 2.5, len, 10, 1, true); geo.translate(0, len / 2, 0);   // 细端在楼顶，向上张开
    const mat = new THREE.ShaderMaterial({ uniforms: { uColor: { value: new THREE.Color(0xffffff) }, uI: { value: 0 }, uLen: { value: len } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    const mesh = new THREE.Mesh(geo, mat); mesh.raycast = () => {}; mesh.frustumCulled = false;
    const pivot = new THREE.Group(); pivot.position.set(cx, top - 4, cz); pivot.add(mesh);
    mesh.rotation.z = 0.45 + (beams.length % 3) * 0.2;   // 与竖直方向夹角
    group.add(pivot);
    beams.push({ pivot, mat, speed: 0.25 + (beams.length % 4) * 0.09, phase: beams.length * 1.3, mesh });
    if (beams.length >= 14) break;
  }
  const palette = [new THREE.Color(0xffffff), new THREE.Color(0x7fd0ff), new THREE.Color(0xff7ad9), new THREE.Color(0x7dffb0), new THREE.Color(0xffd36a), new THREE.Color(0xa0a0ff)];
  function update(dt, t) {
    const I = U.uShow.value; group.visible = I > 0.01; if (!group.visible) return;
    for (const b of beams) { b.pivot.rotation.y = t * b.speed + b.phase; const ci = Math.floor((t * 0.25 + b.phase) / 2) % palette.length; b.mat.uniforms.uColor.value.copy(palette[ci]); b.mat.uniforms.uI.value = I * 0.38; }
  }
  return { group, update, count: beams.length };
}
