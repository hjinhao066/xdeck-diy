const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { startSite, startApp, suite, until, sleep } = require('./harness');

(async () => {
  const t = suite('failures');
  const site = await startSite();
  site.status['/b'] = 429; site.status['/c'] = 503;
  const app = await startApp({ site, columns: ['/a', '/b', '/c', '/d'] });
  const { deck } = app;
  const err = (p) => deck.eval(`(() => { const e = wrapForCol(columns.find(c => c.url.endsWith('${p}'))).querySelector('.col-error p'); return e && e.textContent; })()`);
  const wrap = (p) => `wrapForCol(columns.find(c => c.url.endsWith('${p}')))`;

  await t.test('429 and 5xx are explained in the column, with a retry time', async () => {
    assert.match(await until(() => err('/b'), 'b error'), /限流，60 秒后自动重试/);
    assert.match(await until(() => err('/c'), 'c error'), /503.*5 秒后自动重试/);
    assert.equal(await err('/a'), null);
  });
  await t.test('a 5xx column heals itself once the server is back', async () => {
    site.status['/c'] = 200;
    await until(async () => (await err('/c')) === null && site.hits['/c'] >= 2, 'auto retry', 9000);
  });
  await t.test('the retry button works at once', async () => {
    site.status['/b'] = 200;
    await deck.eval(`${wrap('/b')}.querySelector('.col-error button').click()`);
    await until(async () => (await err('/b')) === null && site.hits['/b'] === 2, 'manual retry');
  });
  await t.test('an unreachable address shows an error instead of a blank column', async () => {
    await deck.eval(`(() => { const c = columns.find(c => c.url.endsWith('/a')); c.__old = c.url; c.url = 'http://127.0.0.1:9/a'; goColumnHome(${wrap('/a').replace("'/a'", "':9/a'")}); })()`);
    assert.match(await until(() => err(':9/a'), 'refused'), /没打开/);
    await deck.eval(`(() => { const c = columns.find(c => c.url.endsWith(':9/a')); c.url = c.__old; delete c.__old; goColumnHome(wrapForCol(c)); })()`);
    await until(async () => (await err('/a')) === null && site.hits['/a'] >= 2, 'recovered');
  });
  await t.test('a renderer crash brings the columns back by themselves', async () => {
    const before = { ...site.hits };
    const out = execFileSync('ps', ['-axo', 'pid=,ppid=,command='], { maxBuffer: 1 << 26 }).toString().split('\n');
    const deckPid = await deck.eval('1') && null;
    // Every renderer child of this app except the deck page's own one.
    const kids = out.filter((l) => l.trim().split(/\s+/)[1] === String(app.proc.pid) || l.includes(app.dir)).filter((l) => l.includes('--type=renderer'));
    assert.ok(kids.length >= 2 && deckPid === null, 'renderers found: ' + kids.length);
    const t0 = Date.now();
    // The deck page's renderer is the first one started (lowest client id).
    const id = (l) => Number((l.match(/--renderer-client-id=(\d+)/) || [])[1]);
    kids.sort((a, b) => id(a) - id(b)).slice(1).forEach((l) => process.kill(Number(l.trim().split(/\s+/)[0]), 'SIGKILL'));
    await until(() => site.hits['/a'] > before['/a'] && site.hits['/b'] > before['/b'] && site.hits['/c'] > before['/c'], 'revived', 10000);
    console.log('        recovered in', Date.now() - t0, 'ms');
    assert.equal(await err('/a'), null);
  });
  await t.test('the deck page cannot be navigated away or open windows', async () => {
    const href = await deck.eval('location.href');
    await deck.eval("location.href = 'file:///etc/hosts'"); await sleep(400);
    assert.equal(await deck.eval('location.href'), href);
    assert.equal(await deck.eval("window.open('file:///etc/hosts') === null"), true);
  });
  await t.test('columns get no Node, no bridge, and run sandboxed', async () => {
    const g = await app.guest('/b');
    assert.equal(await g.eval("typeof require + typeof process + typeof electronAPI"), 'undefinedundefinedundefined');
    g.close();
  });
  await t.test('a webview outside the account sessions is refused', async () => {
    const n = (await app.list()).filter((x) => x.type === 'webview').length;
    await deck.eval(`(() => { const w = document.createElement('webview'); w.id = 'evil'; w.setAttribute('partition', 'persist:other'); w.src = '${site.url}/evil'; document.body.append(w); })()`);
    await sleep(600);
    assert.equal(site.hits['/evil'], undefined);
    assert.equal((await app.list()).filter((x) => x.type === 'webview').length, n);
    await deck.eval("document.getElementById('evil').remove()");
  });
  await t.test('keyboard: arrows move along the rail, Enter opens, Alt+arrow reorders', async () => {
    await deck.eval("navItems.get(columns[0]).el.focus()");
    await deck.key('ArrowDown');
    assert.equal(await deck.eval("document.activeElement === navItems.get(columns[1]).el"), true);
    await deck.key('Enter');
    assert.equal(await deck.eval("activeCol === columns[1]"), true);
    await deck.eval("navItems.get(columns[1]).el.focus()");
    const moved = await deck.eval('columns[1].url.slice(-2)');
    await deck.key('ArrowDown', { modifiers: 1 });
    assert.equal(await deck.eval('columns[2].url.slice(-2)'), moved);
    assert.equal(await deck.eval("document.activeElement === navItems.get(columns[2]).el"), true);
  });
  await t.test('menu: opens focused, Esc closes and gives focus back', async () => {
    await deck.eval("document.getElementById('railMoreBtn').focus(); document.getElementById('railMoreBtn').click()");
    await deck.key('ArrowDown');
    assert.equal(await deck.eval("document.activeElement.className.includes('pop-item')"), true);
    await deck.key('Escape');
    assert.equal(await deck.eval("document.activeElement.id"), 'railMoreBtn');
    assert.equal(await deck.eval("!!document.getElementById('popBackdrop')"), false);
  });
  await t.test('Enter saves a new column, but not while composing pinyin', async () => {
    await deck.eval(`openDialog(); urlInput.value = '${site.url}/new'; titleInput.value = '新'; titleInput.focus()`);
    await deck.eval("titleInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, isComposing: true }))");
    assert.equal(await deck.eval('dlg.open'), true);
    await deck.key('Enter');
    assert.equal(await deck.eval('dlg.open'), false);
    await until(() => site.hits['/new'] === 1, 'new column');
  });
  await t.test('odd titles and URLs are shown as text', async () => {
    await deck.eval(`insertColumn({ width: 380, title: '<img src=x onerror=window.__pwn=1>', url: '${site.url}/q?a=<b>&c=%F0', manualTitle: true }, columns.length)`);
    await sleep(500);
    assert.equal(await deck.eval('window.__pwn'), undefined);
  });
  await t.test('no script errors in the deck page', async () => assert.deepEqual(deck.errors, []));
  await app.quit(); app.dispose(); site.srv.close();
  t.done(); process.exit();
})().catch((e) => { console.error(e); process.exit(1); });
