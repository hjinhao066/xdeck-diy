// Frame timing. Runs by itself after the other suites: with five apps starting
// at the same time it would measure the computer, not the deck. Three rounds,
// judged by the median one: another program can steal a single frame.
const assert = require('node:assert/strict');
const os = require('node:os');
const { startSite, startApp, suite, until, sleep } = require('./harness');
(async () => {
  const t = suite('smooth'); const site = await startSite();
  const app = await startApp({ site, columns: ['/a', '/b', '/c', '/d', '/e', '/f'] }); const { deck } = app;
  await until(() => site.hits['/c'], 'load'); await sleep(1500);
  await t.test('jumps, menus, dialogs and 30 columns: no frame over 200 ms', async () => {
    const rounds = [];
    for (let n = 0; n < 3; n++) rounds.push(await deck.eval(`(async () => {
      const laf = [], gaps = []; const po = new PerformanceObserver(l => l.getEntries().forEach(e => laf.push(Math.round(e.duration)))); po.observe({ type: 'long-animation-frame' });
      let on = true, last = performance.now(); const tick = (n) => { gaps.push(n - last); last = n; if (on) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
      const nap = (ms) => new Promise(r => setTimeout(r, ms));
      for (const i of [5, 0, 3, 1, 4, 0]) { jumpToColumn(columns[i]); await nap(350); }
      for (let i = 0; i < 8; i++) { openRailMenu(document.getElementById('railMoreBtn')); await nap(90); closePopMenu(); await nap(60); }
      for (let i = 0; i < 4; i++) { openDialog(); await nap(150); dlg.close(); await nap(80); }
      columns.push(...Array.from({ length: 24 }, (_, i) => ({ title: 's' + i, url: '${site.url}/s' + i, manualTitle: true }))); const t0 = performance.now(); render(); const build = performance.now() - t0; await nap(500);
      on = false; po.disconnect(); columns.splice(6); render(); await nap(400); gaps.sort((a, b) => a - b); const q = (p) => +gaps[Math.floor(gaps.length * p)].toFixed(1);
      return { frames: gaps.length, p50: q(.5), p95: q(.95), p99: q(.99), max: q(.9999), laf, build: +build.toFixed(1) }; })()`));
    rounds.forEach((r) => console.log('       ', JSON.stringify(r)));
    const mid = (f) => rounds.map(f).sort((a, b) => a - b)[1];
    console.log('        load per core', (os.loadavg()[0] / os.cpus().length).toFixed(1));
    assert.ok(mid((r) => Math.max(0, ...r.laf)) < 200, 'long frames'); assert.ok(mid((r) => r.p95) < 34, 'p95');
  });
  await app.quit(); app.dispose(); site.srv.close(); t.done(); process.exit();
})().catch((e) => { console.error(e); process.exit(1); });
