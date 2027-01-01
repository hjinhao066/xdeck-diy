// On its own: a fullscreen video covers the windows of the other tests, and a
// covered window counts as hidden.
const assert = require('node:assert/strict');
const { startSite, startApp, suite, until, sleep } = require('./harness');

(async () => {
  const t = suite('fullscreen');
  const site = await startSite();
  const app = await startApp({ site, columns: ['/a', '/b', '/c'] });
  const { deck } = app;
  const g = await app.guest('/a');
  await t.test('a video tweet is where it was after fullscreen, even if the page jumps', async () => {
    await g.eval(`(() => { const a = document.createElement('article'); a.id = 'tw'; a.style.cssText = 'position:absolute;top:4000px;left:0;width:300px;height:260px'; a.innerHTML = '<div id="pl" style="width:300px;height:200px;background:#333"></div><button id="fsb">fs</button>'; document.body.append(a);
      document.getElementById('fsb').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.getElementById('pl').requestFullscreen();
      document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) { scrollTo(0, 0); setTimeout(() => scrollTo(0, 900), 90); } });
      scrollTo({ top: 3800, behavior: 'instant' }); })()`);
    await sleep(300);
    const top = () => g.eval("Math.round(document.getElementById('tw').getBoundingClientRect().top)");
    const before = await top();
    for (let k = 0; k < 2; k++) {
      const [x, y] = await g.eval("(() => { const r = document.getElementById('fsb').getBoundingClientRect(); return [r.left + 5, r.top + 5]; })()");
      for (const type of ['mousePressed', 'mouseReleased']) await g.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
      await until(() => g.eval('!!document.fullscreenElement'), 'fullscreen');
      await until(() => deck.eval("!!document.querySelector('webview.wv-fullscreen')"), 'column covers the window');
      await sleep(200); await g.eval('document.exitFullscreen().then(() => 1)'); await sleep(1400);
      assert.ok(Math.abs(await top() - before) <= 2, `round ${k}: ${before} -> ${await top()}`);
      assert.equal(await deck.eval("!!document.querySelector('webview.wv-fullscreen')"), false);
    }
    await g.eval('scrollTo(0, 0)');
  });
  g.close(); await app.quit(); app.dispose(); site.srv.close(); t.done(); process.exit();
})().catch((e) => { console.error(e); process.exit(1); });
