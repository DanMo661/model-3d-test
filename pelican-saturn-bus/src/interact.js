// Raycast interactions (hover tooltip + click actions) + toast helper.
import * as THREE from 'three';

export class Interactions {
  constructor({ renderer, camera, scene, entries, onAction }) {
    this.renderer = renderer; this.camera = camera; this.scene = scene; this.onAction = onAction;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.map = new Map();
    for (const e of entries) {
      if (!e || !e.object) continue;
      e.object.traverse(o => { if (!this.map.has(o)) this.map.set(o, e); });
    }
    this.hovered = null; this.down = null;
    const el = renderer.domElement;
    el.addEventListener('pointermove', e => this.onMove(e));
    el.addEventListener('pointerdown', e => { this.down = [e.clientX, e.clientY]; });
    el.addEventListener('pointerup', e => {
      if (this.down && Math.hypot(e.clientX - this.down[0], e.clientY - this.down[1]) < 6) this.onClick(e);
      this.down = null;
    });
    el.addEventListener('pointerleave', () => this.setHover(null, null));
  }
  pick(e) {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.scene.children, true);
    for (const h of hits) { const ent = this.map.get(h.object); if (ent) return { ent, hit: h }; }
    return null;
  }
  onMove(e) { this.setHover(this.pick(e), e); }
  setHover(pick, e) {
    const ent = pick ? pick.ent : null;
    if (ent !== this.hovered) {
      this.hovered = ent;
      this.renderer.domElement.style.cursor = ent ? 'pointer' : '';
      const tt = document.getElementById('tooltip');
      if (tt) tt.style.display = ent ? 'block' : 'none';
      if (ent) { document.getElementById('tt-label').textContent = ent.label; document.getElementById('tt-hint').textContent = ent.hint || ''; }
    }
    if (ent && e) { const tt = document.getElementById('tooltip'); tt.style.left = (e.clientX + 16) + 'px'; tt.style.top = (e.clientY + 16) + 'px'; }
  }
  onClick(e) {
    const p = this.pick(e);
    if (!p) return;
    const msg = this.onAction(p.ent.id, p.ent, p.hit);
    if (msg) toast(msg);
  }
}

let toastTimer = null;
export function toast(msg, ms = 2400) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}
