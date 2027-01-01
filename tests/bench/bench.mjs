// Real-world benchmark: launches a build in the background against a CLONED
// profile, then records memory, CPU, energy, network and startup timings.
//
//   node tests/bench/bench.mjs --app "/Applications/XDeck DIY.app" \
//        --profile "<cloned userData>" --out result.json [--visible 60] [--hidden 60]
//
// Never point --profile at the live userData folder. Every run loads real X
// pages, so keep runs few and spaced out (X rate-limits with HTTP 429).
import { spawn, execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const has = (n) => process.argv.includes('--' + n);
const CODE = arg('code', ''); // app source folder, when --app is a bare Electron.app
const APP = arg('app'), PROFILE = arg('profile'), OUT = arg('out');
const PORT = Number(arg('port', 9341));
const T_SETTLE = Number(arg('settle', 45)), T_VIS = Number(arg('visible', 60)), T_HID = Number(arg('hidden', 60));
const EXTRA = (arg('extra', '') || '').split(' ').filter(Boolean);
if (!APP || !PROFILE || !OUT) { console.error('need --app --profile --out'); process.exit(2); }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

function mainPid() {
  const out = execFileSync('ps', ['-axo', 'pid=,command='], { maxBuffer: 1 << 26 }).toString();
  for (const l of out.split('\n')) {
    if (l.includes(PROFILE) && l.includes('/Contents/MacOS/') && !l.includes('--type=') && !l.includes('bench.mjs')) return Number(l.trim().split(' ')[0]);
  }
  return null;
}
// WindowServer composites every app, so this is only comparable between runs
// made back to back with the same things on screen.
function windowServerCpu() {
  const t = execFileSync('ps', ['-axo', 'time=,comm=']).toString().split('\n').find((l) => l.endsWith('/WindowServer'));
  return t ? t.trim().split(/\s+/)[0].split(':').reduce((a, x) => a * 60 + Number(x), 0) : 0;
}
const snap = (pid) => JSON.parse(execFileSync('python3', [path.join(here, 'procstat.py'), String(pid)]).toString());
function total(s) {
  const t = { procs: s.procs.length, mem_mb: 0, cpu_s: 0, wakeups: 0, energy_j: 0, written_mb: 0, byKind: {} };
  for (const p of s.procs) {
    for (const k of ['mem_mb', 'cpu_s', 'wakeups', 'energy_j', 'written_mb']) t[k] += p[k];
    const b = t.byKind[p.kind] || (t.byKind[p.kind] = { n: 0, mem_mb: 0 });
    b.n++; b.mem_mb += p.mem_mb;
  }
  t.mem_mb = +t.mem_mb.toFixed(1); t.cpu_s = +t.cpu_s.toFixed(3); t.energy_j = +t.energy_j.toFixed(3); t.written_mb = +t.written_mb.toFixed(2);
  for (const b of Object.values(t.byKind)) b.mem_mb = +b.mem_mb.toFixed(1);
  return t;
}
// CPU used between two snapshots, per pid (a process that exited is ignored,
// a process that appeared counts from zero).
function delta(a, b) {
  const secs = b.t - a.t, prev = new Map(a.procs.map((p) => [p.pid, p]));
  const d = { secs: +secs.toFixed(1), cpu_s: 0, wakeups: 0, energy_j: 0, written_mb: 0, byKind: {} };
  for (const p of b.procs) {
    const q = prev.get(p.pid) || { cpu_s: 0, wakeups: 0, energy_j: 0, written_mb: 0 };
    for (const k of ['cpu_s', 'wakeups', 'energy_j', 'written_mb']) d[k] += p[k] - q[k];
    d.byKind[p.kind] = (d.byKind[p.kind] || 0) + p.cpu_s - q.cpu_s;
  }
  d.perPid = b.procs.map((p) => [p.kind, p.pid, +(p.cpu_s - ((prev.get(p.pid) || {}).cpu_s || 0)).toFixed(2), Math.round(p.mem_mb)]).sort((x, y) => y[2] - x[2]);
  d.cpu_pct = +(100 * d.cpu_s / secs).toFixed(2);
  d.cpu_s_per_min = +(60 * d.cpu_s / secs).toFixed(3);
  d.wakeups_per_s = +(d.wakeups / secs).toFixed(1);
  d.energy_w = +(d.energy_j / secs).toFixed(4);
  for (const k of ['cpu_s', 'energy_j', 'written_mb']) d[k] = +d[k].toFixed(3);
  for (const k of Object.keys(d.byKind)) d.byKind[k] = +d.byKind[k].toFixed(3);
  return d;
}

class CDP {
  static async open(url) {
    const c = new CDP(); c.id = 0; c.pend = new Map(); c.handlers = [];
    c.ws = new WebSocket(url);
    await new Promise((r, j) => { c.ws.onopen = r; c.ws.onerror = j; });
    c.ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id) { const p = c.pend.get(d.id); c.pend.delete(d.id); if (p) p(d); } else c.handlers.forEach((h) => h(d));
    };
    c.ws.onclose = () => { for (const p of c.pend.values()) p({ error: 'closed' }); c.pend.clear(); };
    return c;
  }
  send(method, params = {}) {
    return new Promise((r) => { const i = ++this.id; this.pend.set(i, r); this.ws.send(JSON.stringify({ id: i, method, params })); setTimeout(() => { if (this.pend.delete(i)) r({ error: 'timeout' }); }, 8000); });
  }
  async eval(expression) {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    return r.result && r.result.result ? r.result.result.value : undefined;
  }
  close() { try { this.ws.close(); } catch {} }
}
const targets = async () => { try { return await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); } catch { return []; } };

const PAGE_PROBE = `({ url: location.href, vis: document.visibilityState, cells: document.querySelectorAll('article').length,
  playing: [...document.querySelectorAll('video')].filter(v => !v.paused).length, videos: document.querySelectorAll('video').length,
  nodes: document.getElementsByTagName('*').length, iw: innerWidth, ih: innerHeight, y: Math.round(scrollY),
  heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize/1048576) : null,
  res: performance.getEntriesByType('resource').length })`;
async function probePages() {
  const out = [];
  for (const t of (await targets()).filter((x) => x.type === 'webview' || (x.type === 'page' && !x.url.startsWith('file:')))) {
    try { const c = await CDP.open(t.webSocketDebuggerUrl); out.push(await c.eval(PAGE_PROBE)); c.close(); } catch { out.push({ url: t.url, err: true }); }
  }
  return out;
}

const res = { app: APP, code: CODE, when: new Date().toISOString(), extra: EXTRA };
if (mainPid()) { console.error('an app is already running on this profile'); process.exit(3); }

const flags = [`--user-data-dir=${PROFILE}`, `--remote-debugging-port=${PORT}`, ...EXTRA];
// The window may be covered by the user's own windows while we measure; for the
// "visible" phase tell Chromium to treat it as visible anyway (both builds alike).
flags.push('--disable-backgrounding-occluded-windows');
const t0 = Date.now();
spawn('open', ['-g', '-n', '-a', APP, '--args', ...(CODE ? [CODE] : []), ...flags], { stdio: 'ignore' });

// ---- startup: shell painted, then first tweet in each on-screen column ----
let host;
while (!host && Date.now() - t0 < 20000) { host = (await targets()).find((t) => t.type === 'page' && t.url.startsWith('file:')); if (!host) await sleep(25); }
if (!host) { console.error('host page never appeared'); process.exit(4); }
const pid = mainPid();
log('main pid', pid);
const h = await CDP.open(host.webSocketDebuggerUrl);
while (!(await h.eval(`document.querySelectorAll('.column').length`)) && Date.now() - t0 < 20000) await sleep(20);
res.shell_ms = Date.now() - t0;
res.fcp_ms = await h.eval(`(performance.getEntriesByName('first-contentful-paint')[0]||{}).startTime`);

const conns = new Map(), firstTweet = new Map(), net = { requests: 0, bytes: 0, byHost: {}, status: {} };
const deadline = Date.now() + 40000;
let want = null;
while (Date.now() < deadline) {
  for (const t of (await targets()).filter((x) => x.type === 'webview')) {
    if (conns.has(t.id)) continue;
    conns.set(t.id, null);
    CDP.open(t.webSocketDebuggerUrl).then((c) => {
      conns.set(t.id, c);
      c.handlers.push((d) => {
        if (d.method === 'Network.requestWillBeSent') {
          net.requests++; try { const u = new URL(d.params.request.url); const k = u.hostname + (u.hostname.endsWith('x.com') ? u.pathname.replace(/\/[\w-]{20,}\//, '/*/').slice(0, 60) : ''); net.byHost[k] = (net.byHost[k] || 0) + 1; } catch {}
        } else if (d.method === 'Network.loadingFinished') net.bytes += d.params.encodedDataLength || 0;
        else if (d.method === 'Network.responseReceived') { const s = d.params.response.status; net.status[s] = (net.status[s] || 0) + 1; }
      });
      c.send('Network.enable');
    }).catch(() => conns.delete(t.id));
  }
  for (const [id, c] of conns) {
    if (!c || firstTweet.has(id)) continue;
    const r = await c.eval(`({n: document.querySelectorAll('article,[data-testid="trend"],[data-testid="emptyState"]').length, u: location.href})`);
    if (r && r.n > 0) { firstTweet.set(id, { ms: Date.now() - t0, url: r.u }); log('content', r.u, Date.now() - t0); }
  }
  if (want === null) want = await h.eval(`(() => { const d = document.getElementById('deck').getBoundingClientRect(); return [...document.querySelectorAll('.column')].filter(c => { const r = c.getBoundingClientRect(); return Math.min(r.right,d.right)-Math.max(r.left,d.left) > 24; }).length; })()`);
  const live = await h.eval(`document.querySelectorAll('webview[src]:not([src="about:blank"])').length`);
  if (firstTweet.size >= Math.max(want, live || 0) && Date.now() - t0 > 6000) break;
  await sleep(60);
}
res.on_screen_columns = want;
res.first_content = [...firstTweet.values()].sort((a, b) => a.ms - b.ms);
await sleep(Math.max(0, 20000 - (Date.now() - t0))); // network window: first 20 s after launch
res.startup_net = { requests: net.requests, mb: +(net.bytes / 1048576).toFixed(2), status: net.status, top: Object.entries(net.byHost).sort((a, b) => b[1] - a[1]).slice(0, 25) };
log('startup', JSON.stringify(res.first_content), res.startup_net.requests, 'req', res.startup_net.mb, 'MB');
for (const c of conns.values()) if (c) c.close();

// ---- visible, idle ----
await sleep(T_SETTLE * 1000);
res.pages_visible = await probePages();
await sleep(2000);
let a = snap(pid), ws = windowServerCpu(); res.visible_mem = total(a);
await sleep(T_VIS * 1000);
let b = snap(pid); res.windowserver_cpu_pct = +(100 * (windowServerCpu() - ws) / (b.t - a.t)).toFixed(1); res.visible_cpu = delta(a, b); res.visible_mem_end = total(b);
log('visible', res.visible_mem_end.mem_mb, 'MB', res.visible_mem_end.procs, 'procs', res.visible_cpu.cpu_pct, '% cpu');

res.pages_visible_end = await probePages();

// ---- same, with every video paused: what plays differs from launch to launch ----
if (has('still')) {
  for (const t of (await targets()).filter((x) => x.type === 'webview')) {
    try { const c = await CDP.open(t.webSocketDebuggerUrl); await c.eval(`(() => { const stop = () => document.querySelectorAll('video').forEach((v) => v.pause()); stop(); window.__stop = setInterval(stop, 250); setTimeout(() => clearInterval(__stop), 22000); })()`); c.close(); } catch {}
  }
  await sleep(5000); a = snap(pid); await sleep(15000); b = snap(pid);
  res.still_mem = total(b); res.still_cpu = delta(a, b); res.pages_still = await probePages();
  log('still', res.still_mem.mem_mb, 'MB', res.still_cpu.cpu_pct, '% cpu');
}

// ---- after looking at every column once: the most pages the user can have open ----
if (has('tour')) {
  const n = await h.eval(`document.querySelectorAll('.column').length`);
  for (let i = 0; i < n; i++) { await h.eval(`document.querySelectorAll('.column')[${i}].scrollIntoView({ inline: 'center', behavior: 'instant' })`); await sleep(4000); }
  await h.eval(`document.querySelectorAll('.column')[0].scrollIntoView({ inline: 'center', behavior: 'instant' })`);
  await sleep(10000); a = snap(pid); await sleep(15000); b = snap(pid);
  res.tour_mem = total(b); res.tour_cpu = delta(a, b); res.pages_tour = await probePages();
  log('tour', res.tour_mem.mem_mb, 'MB', res.tour_mem.procs, 'procs', res.tour_cpu.cpu_pct, '% cpu');
}

// ---- left alone after that ----
if (Number(arg('linger', 0))) {
  await sleep(Number(arg('linger', 0)) * 1000); a = snap(pid); await sleep(15000); b = snap(pid);
  res.linger_mem = total(b); res.linger_cpu = delta(a, b); res.pages_linger = await probePages();
  log('linger', res.linger_mem.mem_mb, 'MB', res.linger_mem.procs, 'procs', res.linger_cpu.cpu_pct, '% cpu');
}

// ---- hidden (Cmd-H equivalent, no focus change) ----
if (T_HID > 0) {
  execFileSync('osascript', ['-e', `tell application "System Events" to set visible of (first process whose unix id is ${pid}) to false`]);
  await sleep(Number(arg('hidden-settle', 25)) * 1000);
  a = snap(pid);
  await sleep(T_HID * 1000);
  b = snap(pid);
  res.hidden_cpu = delta(a, b); res.hidden_mem = total(b);
  if (!has('no-probe-hidden')) res.pages_hidden = await probePages();
  log('hidden', res.hidden_mem.mem_mb, 'MB', res.hidden_mem.procs, 'procs', res.hidden_cpu.cpu_pct, '% cpu');
}
h.close();
writeFileSync(OUT, JSON.stringify(res, null, 1));
if (!has('keep')) { process.kill(pid, 'SIGTERM'); for (let i = 0; i < 40 && mainPid(); i++) await sleep(250); log('quit', mainPid() ? 'STILL RUNNING' : 'ok'); }
process.exit(0);
