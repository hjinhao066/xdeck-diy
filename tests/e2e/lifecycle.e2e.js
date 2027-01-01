const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { startSite, startApp, suite, until, sleep } = require('./harness');

(async () => {
  const t = suite('lifecycle');
  const site = await startSite();
  const C = ['/a', '/b', '/c', '/d', '/e', '/f'];
  let app = await startApp({ site, columns: C });
  const { deck } = app;
  const isLive = (p) => app.live().then((l) => l.includes(p));
  const col = (p) => `columns.find(c => c.url.endsWith('${p}'))`;
  const jump = (p) => deck.eval(`jumpToColumn(${col(p)})`);
  const limits = (o) => deck.eval(`Object.assign(XDeckLifecycle.LIMITS.normal, ${JSON.stringify(o)}); scheduleLifecycle(0)`);

  await t.test('launch loads the three columns on screen and nothing else', async () => {
    await until(() => site.hits['/a'] && site.hits['/b'] && site.hits['/c'], 'first three');
    await sleep(900);
    assert.deepEqual(await app.live(), ['/a', '/b', '/c']);
    assert.deepEqual(site.hits, { '/a': 1, '/b': 1, '/c': 1 });
  });
  await t.test('resting on a rail icon preloads that column; brushing past does not', async () => {
    await deck.eval(`(() => { const el = navItems.get(${col('/d')}).el; el.dispatchEvent(new PointerEvent('pointermove')); el.dispatchEvent(new PointerEvent('pointerleave')); })()`);
    await sleep(300);
    assert.equal(site.hits['/d'], undefined);
    await deck.eval(`navItems.get(${col('/e')}).el.dispatchEvent(new PointerEvent('pointermove'))`);
    await until(() => site.hits['/e'], 'preload');
  });
  await t.test('jumping to the far end loads the target, not the columns flown past', async () => {
    await jump('/f');
    await until(() => site.hits['/f'], 'target');
    await sleep(800);
    assert.equal(site.hits['/f'], 1);
    assert.equal(site.hits['/a'], 1);
  });
  await t.test('back to the start: pages still there, nothing reloaded', async () => {
    await jump('/a');
    await sleep(900);
    assert.equal(site.hits['/a'], 1); assert.equal(site.hits['/b'], 1);
  });
  await t.test('a forgotten column is released; its guest page is really gone', async () => {
    await limits({ off: 300 });
    await until(async () => !(await isLive('/f')) && !(await isLive('/e')), 'release');
    await until(async () => !(await app.list()).some((x) => x.type === 'webview' && /\/[ef]$/.test(x.url)), 'guest gone');
    assert.ok(await isLive('/a'));
    await limits({ off: 600000 });
  });
  await t.test('a released column comes back to the page that was open in it', async () => {
    await jump('/f');
    const g = await app.guest('/f');
    await until(() => g.eval("!!document.getElementById('go')"), 'page');
    await g.eval("document.getElementById('go').click()");
    await until(() => g.eval("location.pathname === '/f/status/1'"), 'pushState');
    g.close();
    await jump('/a'); await sleep(700);
    await limits({ off: 200 });
    await until(async () => !(await isLive('/f')), 'release');
    await limits({ off: 600000 });
    await jump('/f');
    await until(() => site.hits['/f/status/1'] === 1, 'resumed');
    assert.equal(await deck.eval(`${col('/f')}.url.endsWith('/f')`), true); // the column itself is unchanged
  });
  await t.test('a half-written post keeps its column alive', async () => {
    await jump('/e');
    const g = await app.guest('/e');
    await until(() => g.eval("!!document.getElementById('t')"), 'page');
    await g.eval("document.getElementById('t').value = 'draft'");
    await jump('/a'); await sleep(700);
    await limits({ off: 200 });
    await sleep(1200);
    assert.ok(await isLive('/e'));
    assert.equal(await g.eval("document.getElementById('t').value"), 'draft');
    g.close();
    await limits({ off: 600000 });
    await deck.eval("[...deck.children].forEach(w => { w.__s.holdUntil = 0; })");
  });
  await t.test('a column scrolled deep gets the long limit, then goes too', async () => {
    await jump('/d');
    const g = await app.guest('/d');
    await until(() => g.eval("document.readyState === 'complete'"), 'page');
    await g.eval("scrollTo(0, 5000)");
    await jump('/a'); await sleep(700);
    await limits({ off: 200, offDeep: 2500 });
    await sleep(900);
    assert.ok(await isLive('/d'));
    await until(async () => !(await isLive('/d')), 'deep release', 5000);
    g.close();
    await limits({ off: 600000, offDeep: 3600000 });
  });
  await t.test('hidden window: on-screen columns go after the long limit and return on show', async () => {
    const hide = (v) => deck.eval(`Object.defineProperty(document, 'hidden', { value: ${v}, configurable: true }); document.dispatchEvent(new Event('visibilitychange'))`);
    await hide(true); await sleep(400);
    assert.ok(await isLive('/a'));
    await limits({ hidden: 300 });
    await until(async () => !(await isLive('/a')) && !(await isLive('/b')), 'hidden release');
    const before = site.hits['/a'];
    await limits({ hidden: 1800000 });
    await hide(false);
    await until(async () => (await isLive('/a')) && site.hits['/a'] === before + 1, 'back');
  });
  await t.test('refresh all reloads what is on screen only', async () => {
    await jump('/f'); await until(() => isLive('/f'), 'f'); await jump('/a'); await sleep(900);
    const before = { ...site.hits };
    await deck.eval('refreshAllColumns()');
    await until(() => site.hits['/a'] === before['/a'] + 1 && site.hits['/b'] === before['/b'] + 1, 'reload');
    await sleep(500);
    assert.equal(site.hits['/f'], before['/f']);
    assert.ok(!(await isLive('/f')), 'off-screen column is dropped, fresh on next visit');
    assert.ok(await isLive('/e'), 'the draft is kept');
  });
  await t.test('refreshing a column with no page loads it once, not twice', async () => {
    const before = site.hits['/d'] || 0;
    await deck.eval(`refreshColumn(wrapForCol(${col('/d')}))`);
    await until(() => (site.hits['/d'] || 0) > before, 'load'); await sleep(400);
    assert.equal(site.hits['/d'], before + 1);
  });
  await t.test('delete + undo puts the column back in place without touching the others', async () => {
    const before = { ...site.hits };
    await deck.eval(`removeCol(${col('/b')})`);
    assert.equal(await deck.eval('columns.length'), 5);
    await deck.eval("document.querySelector('#deckToast .toast-btn').click()");
    assert.equal(await deck.eval("columns.map(c => c.url.slice(-2)).join()"), '/a,/b,/c,/d,/e,/f');
    await sleep(500); assert.ok(await isLive('/b')); assert.equal(site.hits['/b'], before['/b']); // the same page, not a new one
    assert.equal(site.hits['/a'], before['/a']);
  });
  await t.test('reordering reloads nothing', async () => {
    await sleep(500);
    const before = JSON.stringify(site.hits);
    await deck.eval(`move(${col('/a')}, 1); move(${col('/a')}, 1); move(${col('/a')}, -1); move(${col('/a')}, -1)`);
    await sleep(600);
    assert.equal(JSON.stringify(site.hits), before);
  });
  await t.test('no script errors in the deck page', async () => assert.deepEqual(deck.errors, []));

  // ---- persistence: an unchanged relaunch writes nothing ----
  await app.quit();
  const cfg = path.join(app.dir, 'config.json');
  app = await startApp({ site, profile: app.dir }); await sleep(900); await app.quit();
  const m1 = fs.statSync(cfg).mtimeMs, text = fs.readFileSync(cfg, 'utf8');
  app = await startApp({ site, profile: app.dir }); await sleep(900);
  await t.test('an unchanged launch does not rewrite the config', async () => {
    await app.quit();
    const lines = (x) => x.split('\n'); const now = lines(fs.readFileSync(cfg, 'utf8')), was = lines(text);
    assert.ok(now.join() === was.join(), 'changed: ' + JSON.stringify(was.filter((l) => !now.includes(l))) + ' -> ' + JSON.stringify(now.filter((l) => !was.includes(l))) + ` (${was.length} -> ${now.length} lines)`);
    assert.equal(fs.statSync(cfg).mtimeMs, m1);
  });
  app.dispose(); site.srv.close();
  t.done();
  process.exit();
})().catch((e) => { console.error(e); process.exit(1); });
