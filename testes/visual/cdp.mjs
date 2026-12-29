// Mini cliente CDP sem dependências (Node 22): controla o Edge headless.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
export async function abrir({ largura = 1366, altura = 820, porta = 9333, mobile = false } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'edge-'));
  const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${porta}`, `--user-data-dir=${dir}`, `--window-size=${largura},${altura}`, '--no-first-run', '--disable-gpu', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });
  let alvo;
  for (let i = 0; i < 60; i++) {
    try { const l = await (await fetch(`http://127.0.0.1:${porta}/json`)).json(); alvo = l.find((x) => x.type === 'page'); if (alvo) break; } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  if (!alvo) throw new Error('Edge não abriu');
  const ws = new WebSocket(alvo.webSocketDebuggerUrl);
  await new Promise((ok, falha) => { ws.onopen = ok; ws.onerror = falha; });
  let id = 0; const pend = new Map(); const eventos = [];
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { const { ok, falha } = pend.get(d.id); pend.delete(d.id); d.error ? falha(new Error(d.error.message)) : ok(d.result); } else if (d.method) eventos.push(d); };
  const cmd = (method, params = {}) => new Promise((ok, falha) => { const i = ++id; pend.set(i, { ok, falha }); ws.send(JSON.stringify({ id: i, method, params })); });
  await cmd('Page.enable'); await cmd('Runtime.enable'); await cmd('Log.enable');
  await cmd('Emulation.setDeviceMetricsOverride', { width: largura, height: altura, deviceScaleFactor: 1, mobile });
  const api = {
    cmd, eventos,
    ir: async (url) => { await cmd('Page.navigate', { url }); await new Promise((r) => setTimeout(r, 1500)); },
    js: async (expr) => { const r = await cmd('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; },
    foto: async (arq) => { const r = await cmd('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(arq, Buffer.from(r.data, 'base64')); return arq; },
    espera: (ms) => new Promise((r) => setTimeout(r, ms)),
    erros: () => eventos.filter((e) => (e.method === 'Runtime.exceptionThrown') || (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error')).map((e) => JSON.stringify(e.params).slice(0, 300)),
    fechar: () => { try { ws.close(); } catch {} proc.kill(); },
  };
  return api;
}
