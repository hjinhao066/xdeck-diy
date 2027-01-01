// The deck's own UI. Replaces the old print-only scripts (regress, fit-strip,
// reorder): same checks, now asserted and run against the fake site.
const assert = require('node:assert/strict');
const { startSite, startApp, suite, until, sleep } = require('./harness');

(async () => {
  const t = suite('deck');
  const site = await startSite();
  const C = ['/a', '/b', '/c', '/d', '/e', '/f'];
  const app = await startApp({ site, columns: C });
  const { deck } = app;
  const mouse = (type, x, y, extra = {}) => deck.send('Input.dispatchMouseEvent', { type, x, y, button: 'none', ...extra });
  const center = (sel) => deck.eval(`(() => { const r = ${sel}.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
  const order = () => deck.eval(`({ cols: columns.map(c => c.title).join(), rail: [...document.querySelectorAll('.colnav-item')].map(e => e.title.split('  ')[0]).join(),
    visual: [...deck.children].filter((w) => !w.hidden).sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left).map(w => w.__col.title).join(), defaults: getAccount().defaultColumns.map(c => c.title).join() })`);
  await deck.eval(`window.__p = { cls: 0, moved: [] };
    new PerformanceObserver(l => l.getEntries().forEach(e => { if (e.hadRecentInput) return; __p.cls += e.value; __p.moved.push(e.value.toFixed(3) + ' at ' + Math.round(e.startTime) + ' ' + e.sources.map((s) => s.node && (s.node.className || s.node.id || s.node.nodeName)).join('|')); })).observe({ type: 'layout-shift' });`);
  await until(() => site.hits['/c'], 'load');

  await t.test('interrupted jumps leave the highlight on the right icon', async () => {
    await deck.eval('(async () => { for (const i of [4, 0, 3, 1, 2, 0]) { jumpToColumn(columns[i]); await new Promise(r => setTimeout(r, 50)); } })()');
    await until(() => deck.eval("new DOMMatrix(getComputedStyle(document.getElementById('navIndicator')).transform).m42 === document.querySelector('.colnav-item.active').offsetTop"), 'highlight', 3000);
    assert.equal(await deck.eval('activeCol === columns[0]'), true);
  });
  await t.test('a closing menu fades out and cannot be clicked', async () => {
    await deck.eval("openRailMenu(document.getElementById('railMoreBtn'))"); await sleep(300);
    const r = await deck.eval(`(async () => { closePopMenu(); await new Promise(r => setTimeout(r, 30)); const m = document.querySelector('.pop-backdrop.closing .pop-menu'); const b = m.getBoundingClientRect(); const hit = document.elementFromPoint(b.left + 20, b.top + 20);
      return [+getComputedStyle(m).opacity < 1, getComputedStyle(m.querySelector('.pop-item')).pointerEvents, !!(hit && hit.closest('.pop-menu'))]; })()`);
    assert.deepEqual(r, [true, 'none', false]);
  });
  await t.test('20 fast menu toggles and 6 fast dialogs leave nothing behind', async () => {
    await deck.eval("(async () => { for (let i = 0; i < 20; i++) { openRailMenu(document.getElementById('railMoreBtn')); await new Promise(r => setTimeout(r, i % 3 ? 10 : 70)); if (i % 2) closePopMenu(); } closePopMenu(); })()"); await sleep(400);
    await until(() => deck.eval("document.querySelectorAll('.pop-backdrop').length === 0"), 'menus gone', 3000);
    await deck.eval("(async () => { for (let i = 0; i < 6; i++) { openDialog(); await new Promise(r => setTimeout(r, i % 2 ? 15 : 150)); dlg.close(); } })()"); await sleep(300);
    assert.equal(await deck.eval('dlg.open'), false);
  });
  await t.test('adding and removing a column keeps every other page', async () => {
    const ids = async () => (await app.list()).filter((x) => x.type === 'webview').map((x) => x.id);
    const before = await ids();
    await deck.eval(`addColumn({ title: 't', url: '${site.url}/t', manualTitle: true })`); await until(() => site.hits['/t'], 't');
    await deck.eval('removeCol(columns[columns.length - 1])'); await sleep(300);
    const after = new Set(await ids());
    assert.deepEqual(before.filter((i) => !after.has(i)), []);
  });
  await t.test('editing a column that has not loaded yet: the new address wins', async () => {
    await deck.eval(`(() => { const c = { title: 'q', url: '${site.url}/old', manualTitle: true }; columns.push(c); deck.appendChild(buildColumn(c)); const w = wrapForCol(c); syncDeckOrder(); mountGuest(w, 500); openDialog(columns.indexOf(c)); urlInput.value = '${site.url}/edited'; document.getElementById('dlgSave').click(); window.__q = c; })()`);
    await until(() => site.hits['/edited'], 'edited');
    await sleep(500);
    assert.equal(site.hits['/old'], undefined);
    await deck.eval('removeCol(__q)');
  });
  await t.test('column-count strip: opens on hover, closes after a pick, reopens on return', async () => {
    await deck.eval("jumpToColumn(columns[0])"); await sleep(600);
    const open = () => deck.eval("+getComputedStyle(document.getElementById('fitStrip')).opacity > 0.5");
    const [bx, by] = await center("document.querySelector('.fit-wrap > button')");
    await mouse('mouseMoved', bx, by); await sleep(450); assert.equal(await open(), true);
    const [nx, ny] = await center("document.querySelector('.fit-num[data-cols=\"4\"]')");
    await mouse('mouseMoved', nx, ny); await sleep(200);
    await mouse('mousePressed', nx, ny, { button: 'left', clickCount: 1 }); await mouse('mouseReleased', nx, ny, { button: 'left', clickCount: 1 }); await sleep(400);
    assert.equal(await deck.eval('appConfig.fitCols'), 4); assert.equal(await open(), false);
    await mouse('mouseMoved', 600, 20); await sleep(300); await mouse('mouseMoved', bx, by); await sleep(450);
    assert.equal(await open(), true);
    await mouse('mouseMoved', 36, 300); await sleep(450); assert.equal(await open(), false);
  });
  await t.test('widening to 4 columns loads the one that came into view', async () => { await until(async () => (await app.live()).includes('/d'), 'fourth'); await deck.eval('__p.keep = __p.cls; applyFitCols(3)'); await sleep(600); await deck.eval('__p.cls = __p.keep; __p.moved.pop()'); });

  const press = async (from, to, release = true) => {
    const at = (i) => center(`document.querySelectorAll('.colnav-item')[${i}]`);
    const [x, y0] = await at(from), [, y1] = await at(to);
    await mouse('mousePressed', x, y0, { button: 'left', clickCount: 1 });
    for (let k = 1; k <= 8; k++) { await mouse('mouseMoved', x, y0 + (y1 - y0) * k / 8, { button: 'left', buttons: 1 }); await sleep(30); }
    if (release) { await mouse('mouseReleased', x, y1, { button: 'left', clickCount: 1 }); await sleep(500); }
    return [x, y1];
  };
  await t.test('dragging an icon reorders rail, deck and launch order; no page reloads', async () => {
    await sleep(400); const hits = JSON.stringify(site.hits);
    await press(5, 4);
    const want = '/a,/b,/c,/d,/f,/e';
    assert.deepEqual(await order(), { cols: want, rail: want, visual: want, defaults: want });
    await press(5, 4);
    assert.equal((await order()).defaults, C.join());
    assert.equal(JSON.stringify(site.hits), hits);
  });
  await t.test('Esc during a drag puts everything back', async () => {
    const [x, y] = await press(5, 3, false);
    assert.notEqual((await order()).cols, C.join());
    await deck.key('Escape'); await mouse('mouseReleased', x, y, { button: 'left', clickCount: 1 }); await sleep(400);
    assert.deepEqual(await order(), { cols: C.join(), rail: C.join(), visual: C.join(), defaults: C.join() });
    assert.equal(await deck.eval("document.body.classList.contains('reordering')"), false);
  });
  await t.test('a temporary column with a default address does not move the defaults', async () => {
    await deck.eval("addColumn({ title: 'tmp', url: columns[1].url, manualTitle: true }); syncDefaultOrder()");
    assert.equal((await order()).defaults, C.join());
    await deck.eval('removeCol(columns[columns.length - 1])');
  });
  await t.test('text size keys change the page zoom of every column', async () => {
    await deck.eval('jumpToColumn(columns[0])'); await sleep(500);
    const g = await app.guest('/a'); await g.eval('1');
    const size = await deck.eval('textScale'); await deck.eval('setTextScale(0.6)'); await sleep(300); // small: a narrow column limits the zoom
    const w0 = await g.eval('innerWidth'); await deck.eval("stepTextSize('up')");
    await until(async () => await g.eval('innerWidth') < w0, 'page zoomed in');
    await deck.eval(`setTextScale(${size})`); g.close();
  });
  await t.test('theme switch and dark background', async () => {
    assert.equal(await deck.eval('getComputedStyle(document.documentElement).backgroundColor'), 'rgb(0, 0, 0)');
    assert.equal(await deck.eval("getComputedStyle(document.getElementById('colNav')).backgroundColor"), 'rgb(0, 0, 0)');
    await deck.eval("document.getElementById('themeBtn').click()");
    assert.equal(await deck.eval("document.documentElement.dataset.theme"), 'light');
    await deck.eval("document.getElementById('themeBtn').click()");
  });
  await t.test('30 columns: only what is on screen holds a page, layout stays quick', async () => {
    await mouse('mouseMoved', 600, 400); // resting on an icon would preload its column
    const ms = await deck.eval(`(() => { const t0 = performance.now(); const add = Array.from({ length: 24 }, (_, i) => ({ width: 380, title: 's' + i, url: '${site.url}/s' + i, manualTitle: true })); columns.push(...add); render(); return performance.now() - t0; })()`);
    await sleep(900);
    assert.deepEqual(await app.live(), ['/a', '/b', '/c']);
    console.log('        30 columns built in', Math.round(ms), 'ms');
    assert.ok(ms < 300);
    await deck.eval('columns.splice(6); render()'); await sleep(300);
  });
  await t.test('no layout shift, no script errors', async () => {
    const p = await deck.eval('__p');
    assert.ok(p.cls < 0.02, 'layout shifts: ' + p.moved.join('; ')); assert.deepEqual(deck.errors, []);
  });
  await app.quit(); app.dispose(); site.srv.close(); t.done(); process.exit();
})().catch((e) => { console.error(e); process.exit(1); });
