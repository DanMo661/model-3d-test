// HUD：加载进度、标题、时间/机位按钮、信息卡、提示、toast、帧率。全部中文。
export const CJK = '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif';
const $ = (id) => document.getElementById(id);
const setOn = (id, on) => { const b = $(id); if (!b) return; b.classList.toggle('on', !!on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); };

export function initHud(h) {
  // 加载层
  const load = $('load'); const bar = $('load-bar'); const txt = $('load-txt');
  // 按钮组
  const timeBox = $('times'), camBox = $('cams');
  for (const [k, p] of Object.entries(h.P)) { const b = document.createElement('button'); b.textContent = p.label; b.dataset.k = k; b.onclick = () => { h.onPreset(k); [...camBox.children].forEach((c) => setOn(c.id, c === b)); b.blur(); }; b.id = 'cam-' + k; camBox.appendChild(b); }
  for (const k of ['day', 'dusk', 'night']) { const b = document.createElement('button'); b.textContent = { day: '白天', dusk: '黄昏', night: '夜景' }[k]; b.dataset.k = k; b.id = 'time-' + k; b.onclick = () => { h.onTime(k); [...timeBox.children].forEach((c) => c.classList.toggle('on', c.dataset.k === k && !c.dataset.show)); b.blur(); }; timeBox.appendChild(b); }
  const show = document.createElement('button'); show.textContent = '幻彩咏香江'; show.id = 'btn-show'; show.onclick = () => { const on = !show.classList.contains('on'); h.onShow(on); setOn('btn-show', on); show.blur(); }; timeBox.appendChild(show);
  const free = document.createElement('button'); free.textContent = '自由飞行'; free.id = 'btn-free'; free.onclick = () => { h.setFree(!h.getFree()); setOn('btn-free', h.getFree()); free.blur(); }; timeBox.appendChild(free);
  // 按本机当前时间选择时刻：06:30–17:00 白天，17:00–18:40 黄昏，其余夜景（20:00 前后自动开启幻彩咏香江）
  const now = new Date(), mins = now.getHours() * 60 + now.getMinutes(); const real = mins >= 390 && mins < 1020 ? 'day' : mins >= 1020 && mins < 1120 ? 'dusk' : 'night';
  const rt = document.createElement('button'); rt.textContent = '按当前时间'; rt.id = 'btn-real'; rt.onclick = () => { h.onTime(real); [...timeBox.querySelectorAll('button[data-k]')].forEach((c) => c.classList.toggle('on', c.dataset.k === real)); if (real === 'night' && mins >= 1195 && mins < 1230 && !show.classList.contains('on')) show.click(); rt.blur(); }; timeBox.appendChild(rt);
  const help = $('help'); if (help) help.onclick = () => { $('hint').classList.toggle('hidden'); help.blur(); };
  $('info-close')?.addEventListener('click', () => { $('info').classList.remove('show'); });
  setOn('time-dusk', true); setOn('cam-tst', true);
  addEventListener('keydown', (e) => {
    if (e.target && e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase(); const keys = Object.keys(h.P);
    if (k >= '1' && k <= '9') { const i = +k - 1; if (keys[i]) $('cam-' + keys[i])?.click(); }
    if (k === 't') { const order = ['day', 'dusk', 'night']; const cur = order.findIndex((x) => $('time-' + x).classList.contains('on')); $('time-' + order[(cur + 1) % 3])?.click(); }
    if (k === 'f') $('btn-free')?.click(); if (k === 'h') $('help')?.click();
  });
  return {
    setTime(k) { [...timeBox.querySelectorAll('button[data-k]')].forEach((c) => c.classList.toggle('on', c.dataset.k === k)); },
    setShow(v) { setOn('btn-show', v); },
    progress(p, msg) { if (!load) return; if (p < 0) { txt.textContent = msg; txt.style.color = '#ff7a6a'; return; } bar.style.width = Math.round(p * 100) + '%'; txt.textContent = msg; },
    loaded(w) { if (load) { load.classList.add('done'); setTimeout(() => load.remove(), 900); } const el = $('stat'); if (el) el.textContent = `${w.stats.landmarks} 处精细地标 · ${w.stats.boats} 艘船只与航标 · 加载 ${w.stats.loadMs} ms`; },
    info(entry) { const card = $('info'); if (!entry) { card.classList.remove('show'); return; }
      $('info-name').textContent = entry.name; $('info-en').textContent = entry.nameEn || ''; const ul = $('info-lines'); ul.innerHTML = '';
      for (const [k, v] of entry.lines || []) { if (!v) continue; const li = document.createElement('li'); li.innerHTML = `<b>${k}</b><span>${v}</span>`; ul.appendChild(li); }
      if (entry.desc) { const d = document.createElement('p'); d.className = 'desc'; d.textContent = entry.desc; ul.appendChild(d); }
      if (entry.focus && h.onFly) { const b = document.createElement('button'); b.className = 'fly'; b.textContent = '飞到这里'; b.onclick = () => { h.onFly(entry); b.blur(); }; ul.appendChild(b); }
      card.classList.add('show'); },
    fps(f) { const el = $('fps'); if (el) el.textContent = f + ' fps'; },
    setFree(v) { setOn('btn-free', v); },
  };
}
let toastEl = null, toastT = 0;
export function toast(msg) { toastEl = toastEl || $('toast'); if (!toastEl) return; toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), 2600); }
