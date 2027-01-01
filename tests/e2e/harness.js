// Starts the app invisibly on a throwaway profile, pointed at a local fake site
// (never at X), and drives the deck page over the DevTools protocol.
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const ROOT = path.join(__dirname, '..', '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, what, ms = 8000) {
  const end = Date.now() + ms;
  let last;
  while (Date.now() < end) { last = await fn(); if (last) return last; await sleep(40); }
  throw new Error('timed out: ' + what + ' (last: ' + JSON.stringify(last) + ')');
}

function startSite() {
  const hits = {}; const status = {};
  const srv = http.createServer((req, res) => {
    const p = req.url.split('?')[0];
    if (p === '/favicon.ico') { res.writeHead(204); res.end(); return; }
    hits[p] = (hits[p] || 0) + 1;
    const code = status[p] || 200;
    res.writeHead(code, { 'content-type': 'text/html; charset=utf-8' });
    res.end(`<!doctype html><title>(3) ${p} / X</title><body style="margin:0"><textarea id="t"></textarea><input id="poll"><input id="q" type="search"><input id="f" type="file">
      <a id="go" href="#x" onclick="history.pushState({}, '', '${p}/status/1'); return false">open</a>
      <div style="height:9000px">${'<p>row</p>'.repeat(300)}</div></body>`);
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r({ srv, hits, status, url: 'http://127.0.0.1:' + srv.address().port })));
}

// Killed from outside: still run the 'exit' handlers, which stop the apps we started.
['SIGTERM', 'SIGINT', 'SIGHUP'].forEach((sig) => process.on(sig, () => process.exit(1)));

class Page {
  static async open(url) {
    const p = new Page(); p.n = 0; p.wait = new Map(); p.errors = [];
    p.ws = new WebSocket(url);
    await new Promise((r, j) => { p.ws.onopen = r; p.ws.onerror = j; });
    p.ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id) { const w = p.wait.get(d.id); p.wait.delete(d.id); if (w) w(d); }
      else if (d.method === 'Runtime.exceptionThrown') p.errors.push((d.params.exceptionDetails.exception || {}).description || d.params.exceptionDetails.text);
    };
    p.ws.onclose = () => { p.wait.forEach((w) => w({})); p.wait.clear(); };
    await p.send('Runtime.enable');
    return p;
  }
  send(method, params = {}) {
    return new Promise((r, j) => {
      const id = ++this.n;
      const late = setTimeout(() => { this.wait.delete(id); j(new Error(`no answer in 15 s: ${method} ${String(params.expression || '').slice(0, 160)}`)); }, 15000);
      this.wait.set(id, (d) => { clearTimeout(late); r(d); });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const r = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.result && r.result.exceptionDetails) throw new Error(((r.result.exceptionDetails.exception || {}).description || r.result.exceptionDetails.text) + '\n in: ' + expression.slice(0, 200));
    return r.result && r.result.result ? r.result.result.value : undefined;
  }
  async key(key, { code = key, modifiers = 0, text } = {}) {
    await this.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, modifiers, text });
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, modifiers });
  }
  close() { try { this.ws.close(); } catch (_) {} }
}

const freePort = () => new Promise((r) => { const s = require('node:net').createServer(); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => r(port)); }); });
async function startApp({ site, columns, profile, config = {}, app, inspect }) {
  const port = await freePort(), mainPort = inspect ? await freePort() : 0;
  const dir = profile || fs.mkdtempSync(path.join(os.tmpdir(), 'xdeck-e2e-'));
  if (!profile) {
    const defaults = columns.map((c) => ({ title: c, url: site.url + c, manualTitle: true }));
    fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify({ theme: 'dark', window: { x: 60, y: 60, width: 1300, height: 760 }, // same layout on any display
      accounts: [{ id: 'default', name: 'T', columns: defaults, defaultColumns: defaults, defaultsVersion: 99 }], ...config }));
  }
  const args = [`--user-data-dir=${dir}`, `--remote-debugging-port=${port}`, '--xdeck-background', '--disable-backgrounding-occluded-windows',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']; // a test never reaches the real X;
  const proc = app ? spawn(app, args, { stdio: 'ignore' }) : spawn(require('electron'), [...(inspect ? [`--inspect=${mainPort}`] : []), ROOT, ...args], { stdio: 'ignore' });
  process.setMaxListeners(0);
  process.once('exit', () => { try { proc.kill('SIGKILL'); } catch (_) {} }); // also when a test fails
  const list = async () => { try { return await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch (_) { return []; } };
  const t = await until(async () => (await list()).find((x) => x.type === 'page' && x.url.startsWith('file:')), 'deck page', 20000);
  const deck = await Page.open(t.webSocketDebuggerUrl);
  await until(() => deck.eval("typeof columns !== 'undefined' && document.querySelectorAll('.column').length > 0"), 'columns');
  return {
    proc, deck, dir, list,
    // path -> true for every column that currently holds a page
    live: () => deck.eval("[...document.querySelectorAll('.column')].filter(w => w.__s.loaded).map(w => new URL(w.__col.url).pathname).sort()"),
    guest: async (p) => {
      const g = await until(async () => (await list()).find((x) => x.type === 'webview' && new URL(x.url || 'about:blank', 'http://x').pathname.startsWith(p)), 'guest ' + p);
      const page = await Page.open(g.webSocketDebuggerUrl);
      await until(() => page.eval(`location.pathname.startsWith('${p}') && document.readyState === 'complete'`), 'loaded ' + p);
      return page;
    },
    // Runs code in the preload's isolated world of a column page.
    guestWorld: async (p, code) => {
      const g = (await list()).find((x) => x.type === 'webview' && new URL(x.url).pathname.startsWith(p));
      const page = new Page(); page.n = 0; page.wait = new Map(); const worlds = [];
      page.ws = new WebSocket(g.webSocketDebuggerUrl); await new Promise((r) => { page.ws.onopen = r; });
      page.ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) page.wait.get(d.id)(d); else if (d.method === 'Runtime.executionContextCreated') worlds.push(d.params.context); };
      await page.send('Runtime.enable'); await sleep(100);
      const w = worlds.find((c) => c.auxData.type === 'isolated' && /Electron/.test(c.name));
      const r = await page.send('Runtime.evaluate', { contextId: w.id, expression: code }); page.close();
      if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails));
    },
    // Runs code in the main process (needs inspect: true); `electron` is in scope.
    main: async (code) => {
      const [t2] = await (await fetch(`http://127.0.0.1:${mainPort}/json`)).json();
      const p = await Page.open(t2.webSocketDebuggerUrl);
      try { return await p.eval(`(async () => { const electron = process.mainModule.require('electron'); ${code} })()`); } finally { p.close(); }
    },
    quit: async () => {
      const gone = new Promise((r) => proc.once('exit', r));
      // Windows has no SIGTERM: a kill there is always a hard one, so close the window.
      if (process.platform === 'win32') await Promise.race([deck.eval('window.close()').catch(() => {}), sleep(500)]);
      deck.close();
      if (proc.exitCode === null) { if (process.platform !== 'win32') proc.kill('SIGTERM'); await Promise.race([gone, sleep(6000)]); }
      if (proc.exitCode === null && proc.signalCode === null) proc.kill('SIGKILL');
    },
    dispose: () => { if (dir.startsWith(os.tmpdir()) && path.basename(dir).startsWith('xdeck-e2e-')) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); },
  };
}

// Named checks; every one runs, failures are listed at the end.
function suite(name) {
  const fails = []; let n = 0;
  return {
    async test(title, fn) {
      n++;
      try { await fn(); console.log('  ok  ', title); } catch (e) { fails.push(title); console.log('  FAIL', title, '\n       ', String(e.stack || e).split('\n').slice(0, 14).join('\n        ')); }
    },
    done() { console.log(`${name}: ${n - fails.length}/${n} passed`); process.exitCode = fails.length ? 1 : 0; },
  };
}
// [{ pid, ppid, cmd }] of everything running.
function processes() {
  const { execFileSync } = require('node:child_process'); const opt = { maxBuffer: 1 << 27, encoding: 'utf8' };
  if (process.platform === 'win32') {
    const json = execFileSync('powershell', ['-NoProfile', '-Command', "Get-CimInstance Win32_Process -Filter \"Name='electron.exe'\" | Select-Object ProcessId, ParentProcessId, CommandLine | ConvertTo-Json -Compress"], opt);
    return [].concat(JSON.parse(json || '[]')).map((p) => ({ pid: p.ProcessId, ppid: p.ParentProcessId, cmd: p.CommandLine || '' }));
  }
  return execFileSync('ps', ['-axo', 'pid=,ppid=,command='], opt).split('\n').map((l) => l.trim().match(/^(\d+)\s+(\d+)\s+(.*)$/)).filter(Boolean).map((m) => ({ pid: Number(m[1]), ppid: Number(m[2]), cmd: m[3] }));
}
// Where Chromium keeps the cookies of an account.
const cookieFile = (dir, name = 'x') => path.join(dir, 'Partitions', name, ...(process.platform === 'win32' ? ['Network'] : []), 'Cookies');
module.exports = { startSite, startApp, Page, suite, until, sleep, processes, cookieFile, ROOT };
