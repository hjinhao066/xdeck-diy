// Saving memory must never cost the user anything: drafts, playback, place,
// keyboard focus. Plus what happens after sleep, errors and bad networks.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { startSite, startApp, suite, until, sleep } = require('./harness');

(async () => {
  const t = suite('keep');
  const C = ['/a', '/b', '/c', '/d', '/e', '/f', '/g'];
  const pic = path.join(os.tmpdir(), `xdeck-e2e-pic-${process.pid}.png`); fs.writeFileSync(pic, 'x');
  const fresh = async (fn) => { const site = await startSite(); const app = await startApp({ site, columns: C }); const { deck } = app; try { await until(async () => (await app.live()).length === 3, 'first three'); const g = await app.guest('/a'); for (const p of ['/b', '/c']) (await app.guest(p)).close(); await sleep(200); await fn({ app, deck, g, site, W: 'deck.children[0]' }); g.close(); } finally { await app.quit(); app.dispose(); site.srv.close(); } };
  const click = async (g, x, y) => { for (const type of ['mousePressed', 'mouseReleased']) await g.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); };
  // off screen with a tiny limit: is the page still there afterwards?
  const survives = async ({ deck, site }) => { await deck.eval("setOnScreen(deck.children[0], false); XDeckLifecycle.LIMITS.normal.off = 50; scheduleLifecycle(0); 1"); await sleep(900); return deck.eval('deck.children[0].__s.loaded'); };
  const VIDEO = (id, css = '') => `(() => { const c = document.createElement('canvas'); const p = c.getContext('2d'); setInterval(() => p.fillRect(Math.random() * 300, 0, 9, 9), 50); const v = document.createElement('video'); v.id = '${id}'; v.muted = true; v.style.cssText = 'position:absolute;width:200px;height:100px;${css}'; v.srcObject = c.captureStream(5); document.body.append(v); })()`;
  const paused = (g, id) => g.eval(`document.getElementById('${id}').paused`);

  // Each scenario has its own app, so they run side by side, three at a time.
  const cases = [
    ['a picture attached without text is a draft', async (x) => {
      await x.g.send('DOM.enable'); const { result: { root } } = await x.g.send('DOM.getDocument'); const { result: { nodeId } } = await x.g.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#f' });
      await x.g.send('DOM.setFileInputFiles', { nodeId, files: [pic] }); await sleep(100); assert.equal(await survives(x), true);
    }],
    ['a preview of an unsent picture is a draft, also after hours', async (x) => { await x.g.eval("window.dispatchEvent(Object.assign(new DragEvent('drop', { dataTransfer: (() => { const d = new DataTransfer(); d.items.add(new File(['x'], 'a.png', { type: 'image/png' })); return d; })() }))); 1"); await x.g.eval("document.body.append(Object.assign(new Image(), { src: URL.createObjectURL(new Blob(['x'])) })); 1"); assert.equal(await survives(x), true); }],
    ['a typed poll choice is a draft, a search is not', async (x) => {
      await x.deck.eval(`${x.W}.__wv.focus(); 1`); await sleep(200); await x.g.eval("document.getElementById('q').focus(); 1"); await x.g.send('Input.insertText', { text: 'nvda' }); assert.equal(await x.g.eval("document.getElementById('q').value"), 'nvda'); const r = await x.deck.eval(`askPage(${x.W})`); assert.equal(r.busy, false);
      await x.g.eval("document.getElementById('poll').focus(); 1"); await x.g.send('Input.insertText', { text: 'yes' }); assert.equal(await survives(x), true);
    }],
    ['a page with nothing in it is let go', async (x) => assert.equal(await survives(x), false)],
    ['sound from a player outside the page keeps it', async (x) => {
      await x.g.send('Runtime.evaluate', { userGesture: true, awaitPromise: true, expression: "(async () => { const c = new AudioContext(); window.__a = new Audio(); __a.srcObject = c.createMediaStreamDestination().stream; __a.play().catch(() => {}); })()" });
      assert.equal(await survives(x), true); await x.g.eval('__a.pause(); 1'); assert.equal((await x.deck.eval(`askPage(${x.W})`)).busy, false);
    }],
    ['a video someone hears is not stopped', async (x) => {
      await x.g.eval(VIDEO('v', 'top:200px;left:0')); await x.g.eval("document.getElementById('v').play().catch(() => {}); 1"); await x.g.eval("document.getElementById('v').muted = false; 1");
      await x.deck.eval(`setOnScreen(${x.W}, false)`); await sleep(300); assert.equal(await paused(x.g, 'v'), false);
    }],
    ['a click on a video counts however slowly it starts; a click elsewhere does not', async (x) => {
      await x.g.eval(VIDEO('mine', 'top:200px;left:0')); await x.g.eval(VIDEO('auto', 'top:400px;left:0'));
      await click(x.g, 50, 250); await sleep(2200); await x.g.eval("document.getElementById('mine').play().catch(() => {}); 1"); await x.g.eval("document.getElementById('auto').play().catch(() => {}); 1");
      await x.deck.eval(`setOnScreen(${x.W}, false)`); await sleep(1500); assert.deepEqual([await paused(x.g, 'mine'), await paused(x.g, 'auto')], [false, true]);
      await x.g.eval("document.getElementById('mine').pause(); 1"); assert.equal((await x.deck.eval(`askPage(${x.W})`)).midway, true);
    }],
    ['a click in a page makes it the current column; refresh hits that one', async ({ app, deck }) => {
      const at = (i) => deck.eval(`(() => { const r = deck.children[${i}].getBoundingClientRect(); return [r.left + 100, r.top + 300]; })()`);
      for (const i of [1, 0, 1]) { const [px, py] = await at(i); await click(deck, px, py); await until(() => deck.eval(`activeCol === columns[${i}]`), 'current ' + i, 2000); }
      await deck.eval('setActiveCol(columns[0]); 1'); const [px, py] = await at(1); await click(deck, px, py); await until(() => deck.eval('activeCol === columns[1]'), 'again, with the focus already there', 2000);
    }],
    ['jumping to a column that is not loaded takes the keyboard along', async ({ app, deck, g, site }) => {
      await g.eval("window.__k = []; addEventListener('keydown', (e) => __k.push(e.key)); 1"); await deck.eval('deck.children[0].__wv.focus(); 1'); await sleep(300); await deck.eval('jumpToColumn(columns[6]); 1');
      assert.equal(await deck.eval("document.activeElement !== deck.children[0].__wv"), true);
      await until(() => deck.eval("!!deck.children[6].__wv && document.activeElement === deck.children[6].__wv"), 'focus in the new page');
    }],
    ['after the computer slept, columns load at once', async ({ deck, site }) => {
      await deck.eval("(() => { unmountGuest(deck.children[1]); clearTimeout(lifecycleTimer); lifecycleTimer = null; scheduleLifecycle(7200000); const real = Date.now; Date.now = () => real() + 8 * 3600e3; scheduleLifecycle(50); })()");
      await until(() => deck.eval('deck.children[1].__s.loaded'), 'loaded', 3000);
    }],
    ['a retry that came due out of sight happens on return', async ({ deck, site }) => {
      site.status['/b'] = 500; await deck.eval("refreshColumn(deck.children[1]); 1"); await until(() => deck.eval("!!deck.children[1].querySelector('.col-error')"), 'error'); await deck.eval("setOnScreen(deck.children[1], false)");
      site.status['/b'] = 200; await sleep(5400); const n = site.hits['/b']; await deck.eval("setOnScreen(deck.children[1], true); scheduleLifecycle(0); 1");
      await until(() => deck.eval("!deck.children[1].querySelector('.col-error')"), 'recovered', 4000); await until(() => site.hits['/b'] > n, 'asked again', 4000);
    }],
    ['Wi-Fi flapping does not break the pause X asked for, and retries others once', async ({ deck, site }) => {
      await deck.eval("columnFailed(deck.children[0], 'x', 429); columnFailed(deck.children[2], 'y'); window.__n = [0, 0]; const r = refreshColumn; refreshColumn = (w, auto) => { __n[w === deck.children[0] ? 0 : 1]++; return r(w, auto); }; 1");
      for (let i = 0; i < 5; i++) { await deck.eval("window.dispatchEvent(new Event('online'))"); await sleep(150); }
      await sleep(2300); assert.deepEqual(await deck.eval('__n'), [0, 1]);
    }],
    ['a column that keeps crashing stays stopped until the user retries', async ({ deck, site }) => {
      await deck.eval("(() => { const w = deck.children[1]; unmountGuest(w); w.__s.stopped = true; showColumnError(w, 'x'); setOnScreen(w, false); setOnScreen(w, true); scheduleLifecycle(0); })()"); await sleep(400);
      assert.equal(await deck.eval('deck.children[1].__s.loaded'), false); await deck.eval("deck.children[1].querySelector('.col-error button').click()"); await until(() => deck.eval('deck.children[1].__s.loaded'), 'retry');
    }],
    ['back still leads to the column after its page was let go inside a post', async ({ app, deck, g, site }) => {
      await click(g, 200, 300); await sleep(200);
      await g.eval("location.href = '/a/status/9'; 1"); await until(() => site.hits['/a/status/9'], 'post'); await sleep(600);
      await deck.eval('unmountGuest(deck.children[0]); scheduleLifecycle(0); 1'); await until(() => site.hits['/a/status/9'] === 2, 'reopened'); await sleep(600);
      assert.equal(await deck.eval("deck.children[0].querySelector('[aria-label=后退]').hidden"), false); const n = site.hits['/a'];
      await deck.eval("deck.children[0].querySelector('[aria-label=后退]').click()"); await until(() => site.hits['/a'] === n + 1, 'home'); await sleep(300);
    }],
    ['undo brings back the same page, draft and width; its button fits and goes away', async ({ app, deck, g, site }) => {
      await g.eval("document.getElementById('t').value = 'half a post'; 1"); await deck.eval("columns[0].title = '很长的标题'.repeat(40); removeCol(columns[0]); 1"); await sleep(100);
      await deck.send('Emulation.setDeviceMetricsOverride', { width: 640, height: 600, deviceScaleFactor: 1, mobile: false }); await sleep(300);
      const r = await deck.eval("(() => { const b = document.querySelector('.toast-btn').getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth; })()"); assert.equal(r, true);
      assert.equal(await deck.eval("!!document.activeElement.closest('.colnav-item')"), true); await deck.send('Emulation.clearDeviceMetricsOverride'); await sleep(300);
      await deck.eval("applyFitCols(2); document.querySelector('.toast-btn').click()"); await sleep(600);
      assert.equal(await g.eval("document.getElementById('t').value"), 'half a post'); assert.equal(await deck.eval('new Set(columns.map(c => c.width)).size'), 1); assert.equal(await deck.eval("columns[0].title.startsWith('很长')"), true);
      await sleep(600); assert.equal(await deck.eval("getComputedStyle(document.getElementById('deckToast')).visibility"), 'hidden');
      await deck.eval("UNDO_MS, removeCol(columns[1]), 1"); await sleep(7600); assert.equal(await deck.eval("deck.children.length === columns.length && !document.querySelector('.column[hidden]')"), true);
    }],
    ['switching 4K leaves a half-written post alone', async ({ app, deck, g, site }) => {
      await g.eval("document.getElementById('t').value = 'half a post'; 1"); const n = site.hits['/c']; await deck.eval("toggleVideo4k(); document.querySelector('.toast-btn').click()"); await until(() => site.hits['/c'] > n, 'others reopened');
      assert.equal(await g.eval("document.getElementById('t').value"), 'half a post'); assert.match(await deck.eval("document.querySelector('.toast-text').textContent"), /1 列正在写帖/);
    }],
    ["the page's own control over its animations is untouched", async ({ g }) => {
      await g.eval(`(() => { const s = document.createElement('style'); s.textContent = '@keyframes spin { to { transform: rotate(1turn) } } .spin { width: 20px; height: 20px; animation: spin 1s linear infinite } .stop { animation-play-state: paused }'; document.head.append(s);
        document.body.insertAdjacentHTML('afterbegin', '<div id=held class="spin stop"></div><div id=later class=spin></div><div id=panel style="opacity:0"><div id=inner class=spin></div></div>'); document.getElementById('panel').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, fill: 'forwards' }); })()`);
      const st = (i) => g.eval(`document.getElementById('${i}').getAnimations()[0].playState`);
      await until(async () => await st('inner') === 'running', 'fade-in panel'); await sleep(700); assert.equal(await st('inner'), 'running'); assert.equal(await st('held'), 'paused');
      await g.eval('scrollTo(0, 5000); 1'); await until(async () => await st('later') === 'paused', 'rests'); await g.eval('scrollTo(0, 0); 1'); await until(async () => await st('later') === 'running', 'runs'); assert.equal(await st('held'), 'paused');
      await g.eval("document.getElementById('later').classList.add('stop'); 1"); assert.equal(await st('later'), 'paused');
    }],
  ];
  const low = (deck) => deck.eval('lowPowerMode || toggleLowPower(); 1').then(() => sleep(300));
  const LOOP = (html) => `(() => { const s = document.createElement('style'); s.textContent = '@keyframes spin { to { transform: rotate(1turn) } } @keyframes fadein { from { opacity: 0 } } .spin { width: 20px; height: 20px; animation: spin 1s linear infinite } .in { animation: fadein .4s both }'; document.head.append(s); document.body.insertAdjacentHTML('afterbegin', ${JSON.stringify(html)}); })()`;
  const error = (i) => `!!deck.children[${i}].querySelector('.col-error')`;
  cases.push(
    ['a card that fades in with a spinner inside shows, also from below the fold', async ({ g }) => {
      await g.eval(LOOP('<div style="position:absolute;top:3000px"><div id=card class=in><div class=spin id=inner></div></div><div id=both style="width:9px;height:9px;animation:fadein .4s both, spin 1s linear infinite"></div></div>'));
      await sleep(900); await g.eval("window.__end = 0; card.addEventListener('animationend', () => __end++); card.classList.remove('in'); void card.offsetWidth; card.classList.add('in'); 1"); await until(() => g.eval('__end === 1'), 'animationend fires out of view', 3000);
      await g.eval('scrollTo(0, 2900); 1'); await until(() => g.eval("[card, both].every((e) => getComputedStyle(e).opacity === '1') && inner.getAnimations()[0].playState === 'running'"), 'shown', 3000);
    }],
    ['a blinking dot keeps blinking', async ({ g }) => {
      await g.eval(LOOP('<style>@keyframes blink{0%,80%{opacity:0}81%,100%{opacity:1}}</style><div style="position:absolute;top:3000px"><div id=dot style="width:9px;height:9px;animation:blink .5s linear infinite"></div></div>')); await sleep(500); await g.eval('scrollTo(0, 2900); 1');
      await sleep(900); assert.equal(await g.eval("(async () => { for (let i = 0; i < 40; i++) { if (dot.getAnimations()[0].playState !== 'running') return 'stopped'; await new Promise((r) => setTimeout(r, 30)); } return 'running'; })()"), 'running');
    }],
    ['a panel shown through any attribute wakes its spinner; a transparent loop rests; SVG parts are left alone', async ({ g }) => {
      await g.eval(LOOP('<style>.p{opacity:0}.p[data-state=open]{opacity:1}</style><div class=p id=panel><div class=spin id=inner></div></div><div id=self class=spin style="opacity:0"></div><svg width=40 height=40><circle id=c cx=20 cy=20 r=9 style="animation:spin 1s linear infinite"></circle></svg>'));
      const st = (i) => g.eval(`document.getElementById('${i}').getAnimations()[0].playState`);
      await until(async () => await st('inner') === 'paused' && await st('self') === 'paused', 'rest', 3000); await g.eval("panel.dataset.state = 'open'; 1"); await until(async () => await st('inner') === 'running', 'wakes', 3000); assert.equal(await st('c'), 'running');
    }],
    ['low power: what the user starts plays (sound, a post opened from the feed, the keyboard)', async ({ deck, g }) => {
      await low(deck); await g.eval(`document.body.insertAdjacentHTML('beforeend', '<audio id=au></audio><button id=pb style="position:fixed;top:400px;left:20px;width:80px;height:40px">play</button>'); au.srcObject = new AudioContext().createMediaStreamDestination().stream; pb.onclick = () => { au.play().catch(() => {}); }; 1`);
      await click(g, 50, 420); await sleep(400); assert.equal(await g.eval('au.paused'), false); await g.eval('pb.remove(); 1');
      await g.eval('scrollTo(0, 2500); 1'); await g.eval(VIDEO('thumb', 'top:2700px;left:0')); await g.eval("thumb.onclick = () => { thumb.remove(); history.pushState({}, '', '/a/status/5'); scrollTo(0, 0); }; 1"); await sleep(200); await click(g, 60, 250); await sleep(1900);
      await g.eval(VIDEO('post', 'top:20px;left:0')); await g.eval('post.play().catch(() => {}); 1'); await sleep(400); assert.equal(await g.eval('post.paused'), false);
      await g.eval(VIDEO('dm', 'position:static')); await g.eval("(() => { const o = document.createElement('div'); o.innerHTML = '<div></div><button>play</button>'; o.firstChild.append(dm); document.body.prepend(o); o.lastChild.onclick = () => setTimeout(() => dm.play().catch(() => {}), 1800); o.lastChild.focus(); })()");
      await deck.eval('deck.children[0].__wv.focus(); 1'); await sleep(200); await g.key('Enter', { text: '\r' }); await sleep(2300); assert.equal(await g.eval('dm.paused'), false);
    }],
    ['players that cannot be heard do not keep a page for ever', async (x) => {
      await x.g.eval("window.__a = new Audio('/nope.mp3'); __a.play().catch(() => {}); 1"); await x.g.eval(VIDEO('v')); await x.g.eval("window.__v = document.createElement('video'); __v.muted = true; __v.srcObject = v.srcObject; v.remove(); __v.play().catch(() => {}); 1"); await sleep(600);
      assert.equal(await x.g.eval("(async () => { try { await HTMLMediaElement.prototype.play.call({}); return 'no error'; } catch (e) { return e.name; } })()"), 'TypeError'); assert.equal(await survives(x), false);
    }],
    ['unmuted by a click, then paused: the place in the video counts', async (x) => {
      await x.g.eval(VIDEO('v', 'top:200px;left:0')); await x.g.eval('v.onclick = () => { if (v.muted) v.muted = false; else v.pause(); }; v.play(); 1'); await sleep(200); await click(x.g, 50, 250); await sleep(1500); await click(x.g, 50, 250); await sleep(200);
      assert.equal((await x.deck.eval(`askPage(${x.W})`)).midway, true); assert.equal(await survives(x), true);
    }],
    ['a video attached without text is still a draft after an hour', async (x) => {
      await x.g.eval("(() => { const d = new DataTransfer(); d.items.add(new File(['x'], 'a.mp4', { type: 'video/mp4' })); window.dispatchEvent(new DragEvent('drop', { dataTransfer: d })); })()"); assert.equal((await x.deck.eval(`askPage(${x.W})`)).busy, true);
      await x.app.guestWorld('/a', 'const n = Date.now; Date.now = () => n() + 61 * 60000;'); assert.equal((await x.deck.eval(`askPage(${x.W})`)).busy, true);
    }],
    ['a new network gives a column all its retries back; a retry by hand is not repeated', async ({ deck, site }) => {
      site.status['/b'] = 500; await deck.eval("deck.children[1].__s.failures = 4; columnFailed(deck.children[1], 'x'); 1"); assert.equal(await deck.eval('deck.children[1].__s.retryTimer'), null);
      await deck.eval("window.dispatchEvent(new Event('online')); 1"); await sleep(2600); site.status['/b'] = 200; await until(async () => !(await deck.eval(error(1))), 'healed by itself', 8000);
      await deck.eval("[0, 1, 2].forEach((i) => { const w = deck.children[i]; columnFailed(w, 'x'); w.__s.retryMissed = true; }); scheduleLifecycle(0); 1"); await sleep(150); const n = site.hits['/c']; await deck.eval("deck.children[2].querySelector('.col-error button').click()"); await sleep(1900); assert.equal(site.hits['/c'], n + 1);
    }],
    ['a rate-limited column is not asked for again just because it was out of sight', async ({ deck, site }) => {
      site.status['/a'] = 429; await deck.eval('refreshColumn(deck.children[0]); 1'); await until(() => deck.eval(error(0)), 'limited'); const n = site.hits['/a'];
      await deck.eval("setOnScreen(deck.children[0], false); XDeckLifecycle.LIMITS.normal.off = 50; scheduleLifecycle(0); 1"); await sleep(500); await deck.eval("setOnScreen(deck.children[0], true); scheduleLifecycle(0); 1"); await sleep(900); assert.equal(site.hits['/a'], n);
    }],
    ['closing a picture leaves the keyboard in the column jumped to meanwhile', async ({ deck }) => {
      await deck.eval("deck.children[0].__wv.focus(); openLightbox('data:image/gif;base64,R0lGODlhAQABAAAAACw='); 1"); await sleep(200); await deck.eval('jumpToColumn(columns[1]); closeLightbox(); 1'); assert.equal(await deck.eval('document.activeElement === deck.children[1].__wv'), true);
    }],
    ['a column whose address redirects gets no back button for it; the side button goes home', async ({ app, deck, site }) => {
      const b = await app.guest('/b'); await b.eval("history.replaceState({}, '', '/b/home'); 1"); await sleep(200); await deck.eval('unmountGuest(deck.children[1]); scheduleLifecycle(0); 1'); await until(() => site.hits['/b/home'], 'reopened'); await sleep(500);
      const back = "deck.children[1].querySelector('[aria-label=后退]').hidden"; assert.equal(await deck.eval(back), true); b.close();
      const c = await app.guest('/b/home'); await click(c, 200, 300); await sleep(200); await c.eval("location.href = '/b/status/2'; 1"); await until(() => site.hits['/b/status/2'], 'post'); await sleep(500); await deck.eval('unmountGuest(deck.children[1]); scheduleLifecycle(0); 1'); await until(() => site.hits['/b/status/2'] === 2, 'again'); await sleep(500); assert.equal(await deck.eval(back), false); c.close();
      const d = await app.guest('/b/status/2'); const n = site.hits['/b']; await d.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 200, y: 300, button: 'back', clickCount: 1 }); await until(() => site.hits['/b'] === n + 1, 'side button'); d.close();
    }],
    ['4K: a half-watched video stays, a deleted column is not counted', async ({ deck, g, site }) => {
      await g.eval(VIDEO('v', 'top:200px;left:0')); await click(g, 50, 250); await g.eval('v.play().catch(() => {}); 1'); await sleep(1400); await g.eval('v.pause(); window.__same = 1');
      await deck.eval("deck.children[1].__wv.executeJavaScript(\"document.getElementById('t').value = 'draft'\")"); await deck.eval('removeCol(columns[1]); 1'); const n = site.hits['/c']; await deck.eval("toggleVideo4k(); document.querySelector('.toast-btn').click()"); await until(() => site.hits['/c'] > n, 'the other reopened');
      assert.equal(await g.eval('window.__same'), 1); await until(async () => /^1 列/.test(await deck.eval("document.querySelector('.toast-text').textContent")), 'one kept', 3000);
    }],
    ['deleting from the column menu by keyboard keeps the focus in the rail', async ({ deck }) => {
      await deck.eval("(() => { const b = deck.children[1].querySelector('[aria-label=更多]'); b.focus(); b.click(); })()"); await sleep(250); await deck.eval("[...document.querySelectorAll('.pop-item')].find((x) => x.textContent.includes('删除')).click()"); await sleep(400);
      assert.equal(await deck.eval("!!document.activeElement.closest('.colnav-item')"), true);
    }],
  );
  const only = process.argv[2]; const queue = cases.filter(([n]) => !only || n.includes(only));
  await Promise.all([0, 1, 2].map(async () => { for (let c; (c = queue.shift());) await t.test(c[0], () => fresh(c[1])); }));
  fs.unlinkSync(pic); t.done(); process.exit();
})().catch((e) => { console.error(e); process.exit(1); });
