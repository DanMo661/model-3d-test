// Multi-view real-time screenshot tool (one Chrome session, many URLs).
//   node tools/multishot.mjs <views.json> <outDir> [waitMs=12000] [W=1280] [H=640] [DPR=1]
// views.json: [{ "n": "name", "q": "hud=0&time=night&cam=tst", "base": "http://127.0.0.1:8125/" }, ...]
// Chrome is launched by tools/multishot.ps1 (CDP_NO_SPAWN=1, CDP_PORT set).
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [jsonFile, outDirArg, waitArg, W, H, DPR] = process.argv.slice(2);
const views = JSON.parse(readFileSync(resolve(jsonFile), 'utf8'));
const outDir = resolve(outDirArg || 'shots/sheet'); const waitMs = Number(waitArg || 12000);
const port = Number(process.env.CDP_PORT || (9400 + Math.floor(Math.random() * 400)));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(outDir, { recursive: true });

let target = null;
for (let i = 0; i < 60 && !target; i++) { try { const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); target = list.find((t) => t.type === 'page'); } catch { await sleep(250); } }
if (!target) { console.error('CDP: no page target'); process.exit(1); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0; const pending = new Map(); let logs = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
  if (m.method === 'Runtime.consoleAPICalled') logs.push(`[console.${m.params.type}] ` + m.params.args.map((a) => a.value ?? a.description ?? a.type).join(' ').slice(0, 300));
  if (m.method === 'Runtime.exceptionThrown') logs.push('[exception] ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text || '').slice(0, 300));
  if (m.method === 'Log.entryAdded') logs.push(`[log.${m.params.entry.level}] ${m.params.entry.text.slice(0, 300)}`);
};
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
const evalDiag = async () => { const r = await send('Runtime.evaluate', { expression: '(function(){ try { return JSON.stringify(window.__diag ? window.__diag() : {nodiaG:1}); } catch(e) { return JSON.stringify({err: e.message}); } })()', returnByValue: true }); return r.result?.result?.value || ''; };

for (const v of views) {
  logs = []; const url = (v.base || 'http://127.0.0.1:8125/') + '?' + (v.q || '');
  const t0 = Date.now(); await send('Page.navigate', { url });
  let diag = null;
  while (Date.now() - t0 < (v.wait || waitMs)) { await sleep(1000); if (Date.now() - t0 > 5000) { try { const d = JSON.parse(await evalDiag()); diag = d; } catch {} } }
  const shot = await send('Page.captureScreenshot', { format: 'png', clip: v.clip ? { ...v.clip, scale: 1 } : undefined });
  const file = join(outDir, v.n + '.png'); if (shot.result?.data) writeFileSync(file, Buffer.from(shot.result.data, 'base64'));
  const errs = logs.filter((l) => /exception|console\.error|log\.error|log\.warning/.test(l));
  console.log(`${v.n.padEnd(26)} ${shot.result?.data ? Math.round(shot.result.data.length * 0.75 / 1024) + 'KB' : 'FAILED'} ready=${diag?.ready} lm=${diag?.lm ?? '-'} fps=${diag?.fps ?? '-'} calls=${diag?.calls ?? '-'} nan=${diag?.lmNaN ? JSON.stringify(diag.lmNaN) : 'no'} load=${diag?.loadMs ?? '-'}ms${diag?.err ? ' DIAGERR=' + diag.err : ''}${errs.length ? '\n    ERRORS: ' + errs.slice(0, 6).join(' || ') : ''}`);
}
ws.close();
