#!/usr/bin/env node
/**
 * tools/capture.mjs — 用系统 Chrome（headless + 原生 CDP，Node 22 内置 WebSocket）截取参考成品画面。
 * 用法：node tools/capture.mjs
 * 产物：screenshots/title.png、play.png、pause.png、result.png（1280×800，画面内游戏为 960×640）
 * 说明：只是复现文档截图用；平时游玩请按 README 用 python -m http.server 启动。
 */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'screenshots');
const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = Number(process.env.CDP_PORT || 9377);
// 某些 Windows 沙箱里 Node 直接 spawn Chrome 会立即以 0x80000003 退出。
// 这时可先用 PowerShell 的 Start-Process 启动 Chrome，再设 CDP_EXTERNAL=1 让本脚本只连接它。
const EXTERNAL = process.env.CDP_EXTERNAL === '1';
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.md': 'text/plain; charset=utf-8',
};

// ---------------- static server ----------------
const server = http.createServer((req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const fp = path.normalize(path.join(ROOT, p));
    if (!fp.startsWith(ROOT)) { res.writeHead(403); res.end('forbidden'); return; }
    const data = fs.readFileSync(fp);
    res.writeHead(200, { 'Content-Type': MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  } catch {
    res.writeHead(404); res.end('not found');
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const webPort = server.address().port;
console.log('static server: http://127.0.0.1:' + webPort + '/reference/');

// ---------------- Chrome ----------------
fs.mkdirSync(OUT, { recursive: true });
const profile = path.join(ROOT, '.capture-profile-' + process.pid);
fs.mkdirSync(profile, { recursive: true });
const chrome = EXTERNAL ? null : spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--hide-scrollbars', '--mute-audio', '--disable-background-timer-throttling',
  '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
  '--force-device-scale-factor=1', '--remote-debugging-port=' + PORT,
  '--user-data-dir=' + profile, '--window-size=1280,800', 'about:blank',
], { stdio: 'ignore' });

async function getPageTarget() {
  for (let i = 0; i < 120; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page;
    } catch { /* not up yet */ }
    await sleep(250);
  }
  throw new Error('Chrome DevTools 端口未就绪');
}

let target;
try { target = await getPageTarget(); } catch (err) { if (chrome) chrome.kill(); server.close(); throw err; }

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', () => reject(new Error('WebSocket connect failed')), { once: true }); });

let nextId = 0;
const pending = new Map();
const problems = [];
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString('utf8'));
  if (msg.id) {
    const p = pending.get(msg.id);
    if (p) { pending.delete(msg.id); msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result); }
    return;
  }
  if (msg.method === 'Runtime.exceptionThrown') {
    problems.push('EXCEPTION ' + (msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text));
  } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    problems.push('CONSOLE ' + msg.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
  }
});
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression, awaitPromise = false) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise });
  if (r.exceptionDetails) {
    throw new Error('evaluate failed: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text) + ' — ' + expression.slice(0, 120));
  }
  return r.result.value;
}
async function waitFor(cond, timeoutMs, label) {
  const start = Date.now();
  for (;;) {
    if (await cond()) return;
    if (Date.now() - start > timeoutMs) throw new Error('timeout waiting for ' + (label || 'condition'));
    await sleep(150);
  }
}
async function shot(name) {
  const r = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
  const file = path.join(OUT, name);
  fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
  console.log('saved', path.join('screenshots', name), fs.statSync(file).size, 'bytes');
}

try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `http://127.0.0.1:${webPort}/reference/` });
  await waitFor(async () => {
    try {
      return await evaluate("document.readyState === 'complete' && !!window.__lanternBeat && (window.__lanternBeat.state === 'menu' || window.__lanternBeat.state === 'fatal')");
    } catch { return false; }
  }, 20000, 'app boot');
  const bootState = await evaluate('window.__lanternBeat.state');
  if (bootState !== 'menu') {
    const msg = await evaluate("(document.getElementById('fatal')||{}).textContent || ''");
    throw new Error('app did not reach menu: ' + msg);
  }
  await evaluate('document.fonts.ready.then(() => true)', true);
  await sleep(700);
  await shot('title.png');

  await evaluate("window.__lanternBeat.startAuto('charts/opening/hard.json')", true);
  await waitFor(async () => (await evaluate('window.__lanternBeat.timeMs')) >= 12000, 30000, 'time >= 12000ms');
  await sleep(120);
  await shot('play.png');

  await evaluate('window.__lanternBeat.togglePause()');
  await sleep(250);
  await shot('pause.png');
  await evaluate('window.__lanternBeat.togglePause()');

  const result = await evaluate('window.__lanternBeat.autoComplete()');
  await sleep(500);
  await shot('result.png');
  console.log('result:', JSON.stringify(result));
  console.log('dom rank:', await evaluate("document.getElementById('resRank').textContent"));
  console.log('dom best:', await evaluate("document.getElementById('resBest').textContent"));
  console.log('page errors:', problems.length ? problems : 'none');
  if (problems.length) process.exitCode = 2;
} catch (err) {
  console.error('CAPTURE FAILED:', err && err.stack || err);
  if (problems.length) console.error(problems.join('\n'));
  process.exitCode = 1;
} finally {
  if (!EXTERNAL) try { await send('Browser.close'); } catch { /* ignore */ }
  try { ws.close(); } catch { /* ignore */ }
  await sleep(500);
  if (chrome) try { chrome.kill(); } catch { /* ignore */ }
  server.close();
  if (!EXTERNAL) try { fs.rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
}
