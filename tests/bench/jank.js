// Scroll one column while another loads from scratch; report the frame gaps.
//   node tests/bench/jank.js <devtools port>
const { Page, sleep } = require('../e2e/harness');
(async () => {
  const port = process.argv[2];
  const list = async () => (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const wv = (await list()).filter((t) => t.type === 'webview');
  const a = await Page.open(wv.find((t) => t.url.includes('/lists/')).webSocketDebuggerUrl);
  const deck = await Page.open((await list()).find((t) => t.url.startsWith('file:')).webSocketDebuggerUrl);
  a.ws.addEventListener('close', () => console.log('target closed'));
  const run = async (label, reload) => {
    await a.eval(`(() => { window.__g = []; let p = performance.now(); const f = (t) => { const n = performance.now(); __g.push(n - p); p = n; window.__on && requestAnimationFrame(f); }; window.__on = true; requestAnimationFrame(f); })()`);
    if (reload) await deck.eval(`refreshColumn([...deck.children].find((w) => w.__wv && !w.__col.url.includes('/lists/')))`);
    const n = 45; // 4.5 s of continuous wheel input, like a trackpad
    for (let i = 0; i < n; i++) { a.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 300, y: 500, deltaX: 0, deltaY: i < n * 0.7 ? 90 : -90 }); await sleep(100); }
    const g = await a.eval('window.__on = false; __g.slice(3)');
    const s = [...g].sort((x, y) => x - y), q = (p) => s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(0);
    console.log(`${label.padEnd(26)} frames ${g.length}  p50 ${q(.5)}  p95 ${q(.95)}  p99 ${q(.99)}  max ${q(1)} ms  >50ms: ${g.filter((x) => x > 50).length}  >200ms: ${g.filter((x) => x > 200).length}`);
  };
  await run('scroll', false); await sleep(1500);
  await run('scroll + other column loads', true); await sleep(5000);
  await run('scroll + other column loads', true);
  process.exit();
})();
