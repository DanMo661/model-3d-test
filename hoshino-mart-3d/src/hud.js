// HUD wiring: toolbar buttons, camera presets, keyboard shortcuts, FPS.
import { Interactions, toast } from './interact.js';

export function createHUD({ renderer, camera, scene, entries, actions, rain, flyTo, setBloom }) {
  const inter = new Interactions({ renderer, camera, scene, entries, onAction: (id, ent) => actions.perform(id, ent) });
  const $ = id => document.getElementById(id);
  const setOn = (id, on) => { const b = $(id); if (!b) return; b.classList.toggle('on', !!on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); };

  const applyRain = () => { rain.rain.setIntensity(rain.on ? rain.amount : 0); rain.ripples.setIntensity(rain.on ? rain.amount : 0); };
  const st = () => actions.state();
  $('btn-rain').onclick = () => { rain.on = !rain.on; applyRain(); setOn('btn-rain', rain.on); toast(rain.on ? '雨：开' : '雨：停'); };
  $('btn-lights').onclick = () => { actions.perform('lights'); setOn('btn-lights', st().lights); };
  $('btn-door').onclick = () => { actions.perform('door'); setOn('btn-door', st().door); };
  $('btn-signal').onclick = () => { actions.perform('signal'); setOn('btn-signal', st().signal); };
  $('btn-lamp').onclick = () => { actions.perform('lamp'); setOn('btn-lamp', st().lamp); };
  $('btn-bloom').onclick = () => { setOn('btn-bloom', setBloom()); };
  $('btn-pink').onclick = () => { actions.perform('pink'); setOn('btn-pink', st().pink); };
  $('btn-fans').onclick = () => { actions.perform('ac'); setOn('btn-fans', st().fans); };
  $('rain-amount').addEventListener('input', e => { rain.amount = parseFloat(e.target.value) / 100; applyRain(); });
  for (const v of ['ref', 'street', 'top', 'inside']) { const b = $('cam-' + v); if (b) b.onclick = () => flyTo(v); }

  window.addEventListener('keydown', e => {
    if (e.target && e.target.tagName === 'INPUT') return;
    switch (e.key.toLowerCase()) {
      case 'r': $('btn-rain').click(); break;
      case 'l': $('btn-lights').click(); break;
      case 'd': $('btn-door').click(); break;
      case 's': $('btn-signal').click(); break;
      case '1': flyTo('ref'); break;
      case '2': flyTo('street'); break;
      case '3': flyTo('top'); break;
      case '4': flyTo('inside'); break;
      case 'h': document.body.classList.toggle('hide-hud'); break;
    }
  });

  applyRain();
  ['btn-rain', 'btn-lights', 'btn-signal', 'btn-lamp', 'btn-bloom', 'btn-pink', 'btn-fans'].forEach(id => setOn(id, true));
  setOn('btn-door', false);

  let frames = 0, last = performance.now();
  const fpsEl = $('fps');
  return {
    inter,
    tick() {
      frames++;
      const now = performance.now();
      if (now - last > 1000) { if (fpsEl) fpsEl.textContent = Math.round(frames * 1000 / (now - last)) + ' fps'; frames = 0; last = now; }
    },
  };
}
