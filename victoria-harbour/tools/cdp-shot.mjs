// Real-time headless test harness over the Chrome DevTools Protocol.
//   node tools/cdp-shot.mjs <url> <out.png> [waitMs=15000] [w=2541] [h=1258] [dpr=1] [chromePath]
// Unlike --virtual-time-budget screenshots this lets the page run for real (many frames, particles, …),
// captures console messages / exceptions / WebGL diagnostics, then screenshots.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [url, outArg, waitArg, W, H, DPR, chromeArg] = process.argv.slice(2);
const out = resolve(outArg || 'shots/cdp.png');
const waitMs = Number(waitArg || 15000);
const chromePath = chromeArg || 'C:\\Program Files\\Google\\Chrome\\chrome.exe';
const port = Number(process.env.CDP_PORT || (9400 + Math.floor(Math.random() * 400)));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
mkdirSync(dirname(out), { recursive: true });

// Chrome is normally launched by the caller (tools/cdp-shot.ps1) — the bundled Node cannot see "Program Files".
let chrome = null;
if (!process.env.CDP_NO_SPAWN) {
  const profile = resolve(root, 'tools/cdp-profile');
  chrome = spawn(chromePath, [
    '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, `--window-size=${W},${H}`,
    `--force-device-scale-factor=${DPR}`, '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', 'about:blank',
  ], { stdio: 'ignore' });
}

let target = null;
for (let i = 0; i < 60 && !target; i++) { try { const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); target = list.find(t => t.type === 'page'); } catch { await sleep(250); } }
if (!target) { console.error('CDP: no page target'); chrome?.kill(); process.exit(1); }

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0; const pending = new Map(); const logs = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
  if (m.method === 'Runtime.consoleAPICalled') logs.push(`[console.${m.params.type}] ` + m.params.args.map(a => a.value ?? a.description ?? a.type).join(' ').slice(0, 400));
  if (m.method === 'Runtime.exceptionThrown') logs.push('[exception] ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text || '').slice(0, 600));
  if (m.method === 'Log.entryAdded') logs.push(`[log.${m.params.entry.level}] ${m.params.entry.text.slice(0, 400)}`);
};
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });

await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
const t0 = Date.now();
await send('Page.navigate', { url });
// sample diagnostics a few times during the run
const samples = [];
while (Date.now() - t0 < waitMs) {
  await sleep(Math.min(3000, waitMs - (Date.now() - t0)));
  const r = await send('Runtime.evaluate', { expression: `(function(){ try { return JSON.stringify(window.__diag ? window.__diag() : {nodiaG:1}); } catch(e) { return 'ERR ' + e.message; } })()`, returnByValue: true });
  samples.push(((Date.now() - t0) / 1000).toFixed(1) + 's ' + (r.result?.result?.value ?? JSON.stringify(r.result)));
}
const shot = await send('Page.captureScreenshot', { format: 'png' });
if (shot.result?.data) writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
console.log('saved:', out, shot.result?.data ? Math.round(shot.result.data.length * 0.75 / 1024) + ' KB' : 'FAILED');
console.log('samples:\n  ' + samples.join('\n  '));
console.log(logs.length ? 'console:\n  ' + logs.slice(0, 40).join('\n  ') : 'console: (empty)');
ws.close(); chrome?.kill();
try { if (chrome) rmSync(profile, { recursive: true, force: true }); } catch {}
process.exit(0);
