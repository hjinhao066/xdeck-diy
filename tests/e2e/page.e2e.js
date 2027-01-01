// What webview-preload.js does inside a column page.
const assert = require('node:assert/strict');
const { startSite, startApp, suite, until, sleep } = require('./harness');
const MASTER = (...sizes) => ['#EXTM3U', '#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="a",NAME="a",URI="/pl/audio.m3u8"', ...sizes.flatMap((z, i) => [`#EXT-X-STREAM-INF:BANDWIDTH=${900000 * (i + 1)},RESOLUTION=${z},CODECS="avc1",AUDIO="a"`, `/pl/${z}.m3u8`]), ''].join('\n');

(async () => {
  const t = suite('page');
  const site = await startSite();
  const app = await startApp({ site, columns: ['/a', '/b', '/c', '/d'] });
  const { deck } = app;
  let g = await app.guest('/a');
  await until(() => g.eval("document.readyState === 'complete'"), 'page');
  const rate = (ms) => g.eval(`(async () => { let n = 0, on = true; const f = () => { n++; if (on) requestAnimationFrame(f); }; requestAnimationFrame(f); await new Promise(r => setTimeout(r, ${ms})); on = false; return n / ${ms} * 1000; })()`);
  const touch = () => g.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 50 + Math.random() * 50, y: 90 });

  await t.test('an idle animation-frame loop is slowed; input brings it to full speed', async () => {
    await sleep(1700);
    let idle; await until(async () => { idle = await rate(1000); return idle > 8 && idle < 22; }, 'idle rate (last ' + idle + ')', 9000);
    await touch(); const busy = await rate(800); assert.ok(busy > 50, 'busy ' + busy);
    console.log('        idle', Math.round(idle), '/s, active', Math.round(busy), '/s');
  });
  await t.test('a single request is not delayed', async () => {
    await sleep(1800);
    const ms = await g.eval('new Promise(r => { const t = performance.now(); requestAnimationFrame(() => r(performance.now() - t)); })');
    assert.ok(ms < 40, ms + ' ms');
  });
  await t.test('requestAnimationFrame keeps its contract', async () => {
    assert.deepEqual(await g.eval(`(async () => {
      const log = []; const wait = async () => { for (let i = 0; i < 3; i++) await new Promise(r => requestAnimationFrame(() => setTimeout(r))); };
      const a = requestAnimationFrame(() => log.push('cancelled')); cancelAnimationFrame(a); await wait();
      let b; requestAnimationFrame(() => { log.push('first'); cancelAnimationFrame(b); requestAnimationFrame(() => log.push('nested')); }); b = requestAnimationFrame(() => log.push('cancelled in round')); await wait();
      let threw = false; try { requestAnimationFrame(1); } catch (e) { threw = e instanceof TypeError; } log.push(threw);
      const errs = []; addEventListener('error', e => { errs.push(e.message); e.preventDefault(); }, { once: true });
      requestAnimationFrame(() => { throw new Error('boom'); }); requestAnimationFrame((ts) => log.push(typeof ts, ts > 0)); await wait();
      cancelAnimationFrame(undefined); cancelAnimationFrame(12345); log.push(errs.length); return log; })()`), ['first', 'nested', true, 'number', true, 1]);
  });
  await t.test('videos never go below 720p, unless they were made smaller; 4K stays', async () => {
    const LISTS = {
      wide: [['480x270', '640x360', '1280x720', '1920x1080', '3840x2160'], ['1280x720', '1920x1080', '3840x2160']],
      tall: [['320x568', '720x1280', '1080x1920'], ['720x1280', '1080x1920']],
      film: [['480x200', '640x268', '1280x536', '1920x804'], ['1280x536', '1920x804']], // 720p and 1080p of a 2.39:1 film
      odd: [['640x358', '1278x718'], ['1278x718']],
      small: [['320x240', '640x480'], ['640x480']],
      tiny: [['480x270'], ['480x270']],
    };
    await g.send('Fetch.enable', { patterns: [{ urlPattern: 'https://video.twimg.com/*' }, { urlPattern: 'https://other.example/*' }] });
    const old = g.ws.onmessage;
    g.ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.method !== 'Fetch.requestPaused') { old(m); return; }
      const list = LISTS[d.params.request.url.match(/\/(\w+)\.m3u8/)[1]];
      g.send('Fetch.fulfillRequest', { requestId: d.params.requestId, responseCode: 200, responseHeaders: [{ name: 'access-control-allow-origin', value: '*' }], body: Buffer.from(list ? MASTER(...list[0]) : '#EXTM3U\n#EXTINF:3,\n/seg.mp4').toString('base64') }); };
    const get = (u) => g.eval(`new Promise(r => { const x = new XMLHttpRequest(); x.open('GET', '${u}'); x.onload = () => r([x.responseText, x.response === x.responseText]); x.onerror = () => r('error'); x.send(); })`);
    for (const [name, [, want]] of Object.entries(LISTS)) {
      const [text, same] = await get(`https://video.twimg.com/v/pl/${name}.m3u8?tag=1`);
      assert.deepEqual([...text.matchAll(/^\/pl\/(\d+x\d+)/gm)].map((m) => m[1]), want, name);
      assert.equal([...text.matchAll(/STREAM-INF/g)].length, want.length); assert.ok(text.includes('audio.m3u8') && same);
    }
    assert.match((await get('https://video.twimg.com/v/pl/segments.m3u8'))[0], /seg\.mp4/); // a list of segments is left alone
    assert.equal((await get('https://other.example/wide.m3u8'))[0], MASTER(...LISTS.wide[0]));
    await g.send('Fetch.disable'); g.ws.onmessage = old;
  });
  await t.test('endless animations rest while out of view or transparent, and resume', async () => {
    await g.eval(`(() => { scrollTo(0, 0); const s = document.createElement('style'); s.textContent = '@keyframes spin { to { transform: rotate(1turn) } } .spin { width: 20px; height: 20px; animation: spin 1s linear infinite } .veil { opacity: 0; transition: opacity .2s } .veil.on { opacity: 1 } #low { position: absolute; top: 6000px }'; document.head.append(s);
      document.body.insertAdjacentHTML('afterbegin', '<div id=near class=spin></div><div id=veil class=veil><div id=ghost class=spin></div></div><div id=low class=spin></div>'); })()`);
    const states = () => g.eval("['near', 'ghost', 'low'].map(i => document.getElementById(i).getAnimations()[0].playState).join()");
    await until(async () => (await states()) === 'running,paused,paused', 'rest');
    await g.eval("document.getElementById('veil').classList.add('on')");
    await until(async () => (await states()) === 'running,running,paused', 'unveiled');
    await g.eval("document.getElementById('veil').classList.remove('on')");
    await until(async () => (await states()) === 'running,paused,paused', 'veiled again');
    await g.eval('scrollTo(0, 5900)');
    await until(async () => (await states()) === 'paused,paused,running', 'scrolled');
    await g.eval('scrollTo(0, 0)');
  });
  await t.test('out of sight: autoplay is stopped, a video the user started is not', async () => {
    await g.eval(`(() => { const mk = (id) => { const c = document.createElement('canvas'); c.getContext('2d'); const v = document.createElement('video'); v.id = id; v.muted = true; v.srcObject = c.captureStream(5); document.body.prepend(v); return v; }; mk('auto'); mk('mine'); })()`);
    await sleep(1700);
    await g.eval("document.getElementById('auto').play().catch(() => {}); 1"); await sleep(200);
    assert.equal(await g.eval("document.getElementById('auto').paused"), false);
    const [vx, vy] = await g.eval("(() => { const r = document.getElementById('mine').getBoundingClientRect(); return [r.left + 20, r.top + 20]; })()");
    for (const type of ['mousePressed', 'mouseReleased']) await g.send('Input.dispatchMouseEvent', { type, x: vx, y: vy, button: 'left', clickCount: 1 });
    await g.eval("document.getElementById('mine').play().catch(() => {}); 1"); await sleep(1600);
    await deck.eval("setOnScreen(deck.children[0], false)"); await sleep(300);
    assert.deepEqual(await g.eval("[document.getElementById('auto').paused, document.getElementById('mine').paused]"), [true, false]);
    await g.eval("document.getElementById('auto').play().catch(() => {}); 1"); await sleep(200);
    assert.equal(await g.eval("document.getElementById('auto').paused"), true);
    await deck.eval("setOnScreen(deck.children[0], true)");
  });
  await t.test('playing media keeps a column alive', async () => {
    await deck.eval("setOnScreen(deck.children[0], false); XDeckLifecycle.LIMITS.normal.off = 100; scheduleLifecycle(0)"); await sleep(900);
    assert.ok((await app.live()).includes('/a'));
  });
  g.close(); await app.quit(); app.dispose(); site.srv.close(); t.done(); process.exit();
})().catch((e) => { console.error(e); process.exit(1); });
