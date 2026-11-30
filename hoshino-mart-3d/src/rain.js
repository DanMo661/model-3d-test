// GPU rain streaks (line segments) + splash ripples (points).
import * as THREE from 'three';

export class Rain {
  constructor(count = 6000) {
    const area = new THREE.Vector3(48, 22, 48);
    const base = new Float32Array(count * 2 * 3), end = new Float32Array(count * 2), speed = new Float32Array(count * 2), pos = new Float32Array(count * 2 * 3);
    for (let i = 0; i < count; i++) {
      const x = Math.random() * area.x, y = Math.random() * area.y, z = Math.random() * area.z, s = 15 + Math.random() * 11;
      for (let k = 0; k < 2; k++) { const j = i * 2 + k; base[j * 3] = x; base[j * 3 + 1] = y; base[j * 3 + 2] = z; end[j] = k; speed[j] = s; }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aBase', new THREE.BufferAttribute(base, 3));
    geo.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uArea: { value: area }, uCenter: { value: new THREE.Vector3() },
        uLen: { value: 0.5 }, uOpacity: { value: 0.38 }, uColor: { value: new THREE.Color(0.80, 0.86, 1.0) },
        uWind: { value: new THREE.Vector2(0.07, 0.025) },
      },
      vertexShader: `
        attribute vec3 aBase; attribute float aEnd; attribute float aSpeed;
        uniform float uTime, uLen; uniform vec3 uArea, uCenter; uniform vec2 uWind;
        varying float vFade;
        void main() {
          vec3 p = aBase;
          float fall = uTime * aSpeed;
          p.y = mod(aBase.y - fall, uArea.y);
          p.x = mod(aBase.x + fall * uWind.x, uArea.x);
          p.z = mod(aBase.z + fall * uWind.y, uArea.z);
          vec3 len = vec3(uWind.x, -1.0, uWind.y) * uLen * (aSpeed / 18.0);
          if (aEnd > 0.5) p += len;
          p += uCenter - uArea * 0.5;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vFade = smoothstep(0.0, 1.5, p.y) * (0.55 + 0.45 * (1.0 - smoothstep(8.0, 45.0, -mv.z)));
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform vec3 uColor; uniform float uOpacity; varying float vFade;
        void main() { gl_FragColor = vec4(uColor, uOpacity * vFade); }`,
      transparent: true, depthWrite: false,
    });
    this.mesh = new THREE.LineSegments(geo, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
  }
  update(t, center) { this.material.uniforms.uTime.value = t; this.material.uniforms.uCenter.value.copy(center); }
  setIntensity(v) { this.material.uniforms.uOpacity.value = 0.38 * v; this.mesh.visible = v > 0.01; }
}

export class Ripples {
  constructor(count = 420, area = 40) {
    const pos = new Float32Array(count * 3), phase = new Float32Array(count);
    const onWalk = (x, z) => (x > -4.5 && x < 8 && z > 3.5 && z < 7) || (x > 4.5 && x < 8 && z > -9 && z < 3.5) || (z > 10.5 && z < 12);
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * area + 2, z = (Math.random() - 0.5) * area + 4;
      pos[i * 3] = x; pos[i * 3 + 1] = onWalk(x, z) ? 0.165 : 0.012; pos[i * 3 + 2] = z; phase[i] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    this.material = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: Math.min(devicePixelRatio, 2) }, uAmount: { value: 1 } },
      vertexShader: `
        attribute float aPhase; uniform float uTime, uPixelRatio; varying float vA;
        void main() {
          float t = fract(uTime * 1.5 + aPhase);
          vA = (1.0 - t) * smoothstep(0.0, 0.06, t);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = (4.0 + 16.0 * t) * uPixelRatio * (16.0 / max(2.0, -mv.z));
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform float uAmount; varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float ring = smoothstep(0.28, 0.47, d) * (1.0 - smoothstep(0.47, 0.5, d));
          gl_FragColor = vec4(vec3(0.85, 0.9, 1.0), ring * vA * 0.5 * uAmount);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.mesh = new THREE.Points(geo, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 15;
  }
  update(t) { this.material.uniforms.uTime.value = t; }
  setIntensity(v) { this.material.uniforms.uAmount.value = v; this.mesh.visible = v > 0.01; }
}
