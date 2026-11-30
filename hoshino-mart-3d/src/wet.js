// Planar reflection for wet ground + a MeshStandardMaterial patch that blends a blurred/sharp reflection.
import * as THREE from 'three';

export class PlanarReflection {
  constructor(renderer, { width = 1024, height = 512, planeY = 0, clipBias = 0.003 } = {}) {
    this.renderer = renderer;
    this.planeY = planeY;
    this.clipBias = clipBias;
    this.enabled = true;
    this.target = new THREE.WebGLRenderTarget(width, height, {
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      type: THREE.HalfFloatType,
    });
    this.textureMatrix = new THREE.Matrix4();
    this.virtualCamera = new THREE.PerspectiveCamera();
    this.hidden = []; // meshes hidden during the reflection pass
    this.uniforms = {
      uReflectTex: { value: this.target.texture },
      uTexMatrix: { value: this.textureMatrix },
      uTime: { value: 0 },
      uRain: { value: 1 }, // shared rain level, normalised 0..1 (1 at the default amount): drives the raindrop-impact ripples of every wet material
    };
    this._vis = []; // per-frame visibility backup of this.hidden
    this._v = {
      n: new THREE.Vector3(0, 1, 0), rp: new THREE.Vector3(), view: new THREE.Vector3(), camPos: new THREE.Vector3(),
      rot: new THREE.Matrix4(), look: new THREE.Vector3(), tgt: new THREE.Vector3(), plane: new THREE.Plane(),
      clip: new THREE.Vector4(), q: new THREE.Vector4(),
    };
  }

  setSize(w, h) { this.target.setSize(Math.max(2, w), Math.max(2, h)); }

  update(camera, scene) {
    if (!this.enabled) return;
    const r = this.renderer, V = this._v, vc = this.virtualCamera;
    V.camPos.setFromMatrixPosition(camera.matrixWorld);
    if (V.camPos.y <= this.planeY + 0.05) return;
    V.rp.set(0, this.planeY, 0);
    V.view.copy(V.rp).sub(V.camPos).reflect(V.n).negate().add(V.rp);
    V.rot.extractRotation(camera.matrixWorld);
    V.look.set(0, 0, -1).applyMatrix4(V.rot).add(V.camPos);
    V.tgt.copy(V.rp).sub(V.look).reflect(V.n).negate().add(V.rp);
    vc.position.copy(V.view);
    vc.up.set(0, 1, 0).applyMatrix4(V.rot).reflect(V.n);
    vc.lookAt(V.tgt);
    vc.near = camera.near; vc.far = camera.far;
    vc.updateMatrixWorld();
    vc.projectionMatrix.copy(camera.projectionMatrix);

    this.textureMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.textureMatrix.multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);

    // oblique near-plane clipping so nothing below the plane leaks into the reflection
    V.plane.setFromNormalAndCoplanarPoint(V.n, V.rp).applyMatrix4(vc.matrixWorldInverse);
    V.clip.set(V.plane.normal.x, V.plane.normal.y, V.plane.normal.z, V.plane.constant);
    const pm = vc.projectionMatrix;
    V.q.x = (Math.sign(V.clip.x) + pm.elements[8]) / pm.elements[0];
    V.q.y = (Math.sign(V.clip.y) + pm.elements[9]) / pm.elements[5];
    V.q.z = -1;
    V.q.w = (1 + pm.elements[10]) / pm.elements[14];
    V.clip.multiplyScalar(2 / V.clip.dot(V.q));
    pm.elements[2] = V.clip.x; pm.elements[6] = V.clip.y;
    pm.elements[10] = V.clip.z + 1 - this.clipBias; pm.elements[14] = V.clip.w;

    const prevTarget = r.getRenderTarget(), vis = this._vis;
    this.hidden.forEach((o, i) => { vis[i] = o.visible; o.visible = false; });
    r.setRenderTarget(this.target);
    r.state.buffers.depth.setMask(true);
    r.clear();
    r.render(scene, vc);
    r.setRenderTarget(prevTarget);
    this.hidden.forEach((o, i) => { o.visible = vis[i]; }); // restore, never force on: rain / ripples may be switched off
  }
}

/**
 * Patch a MeshStandardMaterial so it reflects the planar reflection texture with
 * fresnel-weighted sharp puddles and a blurred damp layer.
 */
export function makeWet(material, reflection, opts = {}) {
  const u = {
    uReflectTex: reflection.uniforms.uReflectTex,
    uTexMatrix: reflection.uniforms.uTexMatrix,
    uTime: reflection.uniforms.uTime,
    uRain: reflection.uniforms.uRain,
    uWetness: { value: opts.wetness ?? 1.0 },
    uPuddleScale: { value: opts.puddleScale ?? 0.3 },
    uPuddleAmount: { value: opts.puddleAmount ?? 0.5 },
    uDistort: { value: opts.distort ?? 0.012 },
    uReflStrength: { value: opts.strength ?? 1.0 },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWetPos;\nvarying vec2 vWetUv;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWetPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWetUv = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uReflectTex; uniform mat4 uTexMatrix;
        uniform float uTime, uWetness, uPuddleScale, uPuddleAmount, uDistort, uReflStrength, uRain;
        varying vec3 vWetPos; varying vec2 vWetUv;
        float wHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float wNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(wHash(i), wHash(i + vec2(1.0, 0.0)), f.x), mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        float wFbm(vec2 p) { float v = 0.0, a = 0.5; for (int k = 0; k < 4; k++) { v += a * wNoise(p); p = p * 2.03 + vec2(17.0, 9.0); a *= 0.5; } return v; }
        float wPuddle(vec2 p) { float n = wFbm(p * uPuddleScale); return smoothstep(0.50 - uPuddleAmount * 0.14, 0.60 - uPuddleAmount * 0.14, n); }`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        if (uWetness > 0.001) {
          vec4 rc = uTexMatrix * vec4(vWetPos, 1.0);
          vec2 ruv = rc.xy / max(rc.w, 1e-4);
          float pd = wPuddle(vWetPos.xz);
          float NoV = clamp(dot(normalize(normal), normalize(-vViewPosition)), 0.0, 1.0);
          float rip = wNoise(vWetPos.xz * 7.0 + vec2(uTime * 0.9, -uTime * 1.1)) * wNoise(vWetPos.xz * 5.0 - vec2(uTime * 0.6, uTime * 0.5)) * clamp(uRain, 0.0, 1.0);
          vec2 dist = (vec2(wNoise(vWetPos.xz * 16.0 + uTime * 0.4), wNoise(vWetPos.xz * 16.0 + 31.0 - uTime * 0.37)) - 0.5)
                      * uDistort * (1.0 + 8.0 * rip) * (1.0 - pd * 0.7);
          vec3 reflSharp = texture2D(uReflectTex, ruv + dist * 0.2, 0.0).rgb;
          vec3 reflBlur  = texture2D(uReflectTex, ruv + dist, 3.0).rgb;
          float F  = 0.03 + 0.97 * pow(1.0 - NoV, 5.0);
          float Fd = 0.05 + 0.50 * pow(1.0 - NoV, 2.5);
          vec3 base = gl_FragColor.rgb;
          vec3 damp = base * 0.60 + reflBlur * Fd * 1.7 * uReflStrength;
          vec3 pud  = base * 0.22 + reflSharp * (0.25 + 0.75 * F) * (1.0 - rip * 0.5) * uReflStrength;
          gl_FragColor.rgb = mix(base, mix(damp, pud, pd), uWetness);
        }`);
  };
  material.customProgramCacheKey = () => 'wet-v1';
  material.userData.wetUniforms = u;
  return material;
}
