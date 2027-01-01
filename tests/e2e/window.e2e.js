// Menu commands, window position, and a long session of column hopping.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { startSite, startApp, suite, until, sleep } = require('./harness');
(async () => {
  const t = suite('window'); const site = await startSite();
  const C = Array.from({ length: 12 }, (_, i) => '/w' + i);
  const saved = { x: 30, y: 40, width: 900, height: 620 }; // fits the smallest display
  const app = await startApp({ site, columns: C, config: { window: saved }, inspect: true }); const { deck } = app;
  const command = (n) => app.main(`electron.BrowserWindow.getAllWindows()[0].webContents.send('command', '${n}');`);
  await until(() => site.hits['/w2'], 'load'); await sleep(600);

  await t.test('the window opens where it was left', async () => {
    assert.deepEqual(await app.main('return electron.BrowserWindow.getAllWindows()[0].getNormalBounds();'), saved);
  });
  await t.test('menu: every command is there with its shortcut', async () => {
    const items = await app.main("return electron.Menu.getApplicationMenu().items.flatMap((m) => m.submenu.items).filter((i) => i.accelerator).map((i) => i.accelerator + ' ' + i.label);");
    for (const want of ['CmdOrCtrl+R 刷新当前列', 'CmdOrCtrl+Shift+R 刷新全部列', 'CmdOrCtrl+N 添加列…', 'CmdOrCtrl+, 默认打开设置…']) assert.ok(items.includes(want), want + ' missing in ' + items);
  });
  await t.test('menu: nothing of the standard one is missing', async () => {
    const roles = await app.main("const all = (m) => m.items.flatMap((i) => [i.role || i.label, ...(i.submenu ? all(i.submenu) : [])]); return all(electron.Menu.getApplicationMenu()).map((r) => String(r).toLowerCase());");
    for (const want of ['close', 'minimize', 'togglefullscreen', 'quit', ...(process.platform === 'darwin' ? ['hide'] : []), 'copy', 'paste', 'selectall', 'undo', '放大字号', '缩小字号', '恢复字号']) assert.ok(roles.includes(want), want + ' missing in ' + roles);
  });
  await t.test('after a crash the deck comes back on the account it was showing', async () => {
    await deck.eval(`(() => { const cols = [{ title: 'z', url: '${site.url}/second', manualTitle: true }]; const acc = { id: 'a1', name: '二号', columns: cols, defaultColumns: cols, defaultsVersion: 99 }; appConfig.accounts.push(acc); window.electronAPI.saveAccount({ account: acc }); switchAccount('a1'); })()`);
    await until(() => site.hits['/second'], 'second account'); const n = site.hits['/second'];
    await app.main('electron.BrowserWindow.getAllWindows()[0].webContents.forcefullyCrashRenderer();');
    await until(() => site.hits['/second'] > n, 'second account again');
    assert.equal(await app.main('return electron.BrowserWindow.getAllWindows()[0].__partition;'), 'persist:x-a1');
    await app.main("const w = electron.BrowserWindow.getAllWindows()[0]; w.__account = 'default'; w.__partition = 'persist:x'; await w.loadFile('index.html', { query: { account: 'default' } });"); await until(() => site.hits['/w0'] === 2 && site.hits['/w1'] === 2 && site.hits['/w2'] === 2, 'first account'); await sleep(500);
  });
  await t.test('refresh current reloads one column, refresh all reloads the loaded ones', async () => {
    await deck.eval('setActiveCol(columns[1])'); await command('refresh-column'); await until(() => site.hits['/w1'] === 3, 'one'); await sleep(300);
    assert.equal(site.hits['/w0'], 2);
    await command('refresh-all'); await until(() => site.hits['/w0'] === 3 && site.hits['/w1'] === 4 && site.hits['/w2'] === 3, 'all'); await sleep(300);
    assert.equal(site.hits['/w5'], undefined);
  });
  await t.test('add and default-columns commands open their dialogs, never two at once', async () => {
    await command('add-column'); await until(() => deck.eval('dlg.open'), 'add'); await command('default-columns'); await sleep(200);
    assert.equal(await deck.eval("document.querySelectorAll('dialog[open]').length"), 1);
    await deck.eval('dlg.close()'); await sleep(300); await command('default-columns'); await until(() => deck.eval("!!document.querySelector('dialog[open]')"), 'defaults');
    await deck.eval("document.querySelector('dialog[open]').close()");
  });
  await t.test('the deck page cannot be replaced by a dropped link', async () => {
    const here = await deck.eval('location.href');
    for (const u of ['file:///etc/hosts', 'vscode://x']) { await deck.eval(`location.href = '${u}'; 1`); await sleep(300); assert.equal(await deck.eval('location.href'), here); }
  });
  await t.test('hopping 12 columns for 4 rounds: pages, DOM and memory do not pile up', async () => {
    await deck.eval('XDeckLifecycle.LIMITS.normal.off = 300; XDeckLifecycle.LIMITS.normal.deep = 300; 1');
    const size = async () => { await deck.send('HeapProfiler.collectGarbage'); return { heap: await deck.eval('performance.memory.usedJSHeapSize'), nodes: await deck.eval("document.querySelectorAll('*').length") }; };
    const round = () => deck.eval('(async () => { for (const c of columns) { jumpToColumn(c); await new Promise(r => setTimeout(r, 170)); } jumpToColumn(columns[0]); })()');
    await deck.eval("window.__vis = []; document.addEventListener('visibilitychange', () => __vis.push(Math.round(performance.now()) + ' ' + document.visibilityState)); 1");
    await round(); await sleep(1500); const a = await size();
    for (let i = 0; i < 3; i++) await round();
    await until(async () => (await app.live()).join() === '/w0,/w1,/w2', 'only what is on screen', 9000); await sleep(700); const b = await size();
    const views = (await app.list()).filter((x) => x.type === 'webview').length;
    console.log('        heap', (a.heap / 1e6).toFixed(1), '->', (b.heap / 1e6).toFixed(1), 'MB, nodes', a.nodes, '->', b.nodes, ', pages', views, 'visibility', await deck.eval('document.visibilityState + " " + JSON.stringify(window.__vis || [])'));
    assert.equal(views, 3); assert.equal((await app.live()).join(), '/w0,/w1,/w2'); assert.ok(b.heap - a.heap < 3e6); assert.ok(Math.abs(b.nodes - a.nodes) <= 12); assert.deepEqual(deck.errors, []);
  });
  await app.quit();
  await t.test('a window saved on a display that is gone opens on this one', async () => {
    const f = path.join(app.dir, 'config.json'); const c = JSON.parse(fs.readFileSync(f, 'utf8')); c.window = { ...saved, x: 90000, y: 90000 }; fs.writeFileSync(f, JSON.stringify(c));
    const again = await startApp({ site, columns: C, profile: app.dir, inspect: true });
    assert.ok((await again.main('return electron.BrowserWindow.getAllWindows()[0].getBounds();')).x < 20000); await again.quit();
  });
  app.dispose(); site.srv.close(); t.done(); process.exit();
})().catch((e) => { console.error(e); process.exit(1); });
