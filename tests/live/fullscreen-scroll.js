// Video fullscreen round-trip must leave the tweet where it was on screen.
// Against real X, old and new front end. Start the app with
// --remote-debugging-port=9333 --mute-audio --xdeck-background first.
// Usage: [PORT=9333] node tests/live/fullscreen-scroll.js [urlSubstring=x.com/home] [rounds=3]
(async () => {
  const want = process.argv[2] || 'x.com/home';
  const rounds = Number(process.argv[3] || 3);
  const deep = Number(process.argv[4] || 0);       // screens to scroll down first
  const exitBy = process.argv[5] || 'button';       // 'button' | 'esc'
  const list = await (await fetch('http://127.0.0.1:' + (process.env.PORT || 9333) + '/json')).json();
  const t = list.find(x => x.type === 'webview' && x.url.includes(want));
  if (!t) { console.log('no webview for', want); process.exit(2); }
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  let id = 0; const pend = {};
  const send = (m, p = {}) => new Promise(r => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method: m, params: p })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend[d.id]) pend[d.id](d); };
  await new Promise(r => ws.onopen = r);
  const ev = async (e) => (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result.result.value;
  const sl = ms => new Promise(r => setTimeout(r, ms));
  const mouse = (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: 'none', ...extra });
  const click = async (x, y) => { await mouse('mouseMoved', x, y); await mouse('mousePressed', x, y, { button: 'left', clickCount: 1 }); await mouse('mouseReleased', x, y, { button: 'left', clickCount: 1 }); };

  for (let i = 0; i < deep; i++) { await ev(`window.scrollBy(0, innerHeight*0.9), 1`); await sl(600); }
  // Find a video tweet below the current spot and park it mid-screen.
  let found = false;
  for (let i = 0; i < 40 && !found; i++) {
    found = await ev(`(()=>{const v=[...document.querySelectorAll('article video')].find(p=>{const r=p.getBoundingClientRect();return r.height>80&&r.top>-50});if(!v)return false;const a=v.closest('article');const ls=[...a.querySelectorAll('a[href*="/status/"]')];const l=ls.find(x=>x.querySelector('time'))||ls[0];window.__fsHref=l?l.getAttribute('href'):null;if(!window.__fsHref)return false;const r=a.getBoundingClientRect();window.scrollBy(0,r.top-innerHeight*0.4);return true})()`);
    if (!found) { await ev(`window.scrollBy(0, innerHeight*0.8), 1`); await sl(700); }
  }
  if (!found) { console.log('no video tweet found'); process.exit(2); }
  await sl(1200);
  const href = await ev(`window.__fsHref`);
  const A = `[...document.querySelectorAll('article')].find(a=>a.querySelector('a[href="${href}"]')&&a.querySelector('video'))`;
  const P = `${A}.querySelector('video')`;
  const R = [];
  for (let k = 0; k < rounds; k++) {
    const before = await ev(`(()=>{const a=${A};return {top:Math.round(a.getBoundingClientRect().top),y:Math.round(scrollY)}})()`);
    // Hover the player so its controls show, then click its fullscreen button.
    const pc = await ev(`(()=>{const r=${P}.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()`);
    const hover = async () => { for (let j = 0; j < 4; j++) { await mouse('mouseMoved', pc[0] + j * 6, pc[1] + j * 4); await sl(120); } await sl(300); };
    await hover();
    const fsBtn = () => ev(`(()=>{const b=[...${A}.querySelectorAll('button,[role=button]')].find(b=>/全屏|full ?screen/i.test(b.getAttribute('aria-label')||''));if(!b)return null;const r=b.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,b.getAttribute('aria-label')]})()`);
    let btn = await fsBtn();
    if (!btn) { // X shows the fullscreen control only once the video has started
      await click(pc[0], pc[1]); await sl(2000);
      await hover();
      btn = await fsBtn();
    }
    if (!btn) { R.push({ round: k, error: 'no fullscreen button' }); break; }
    await click(btn[0], btn[1]);
    await sl(1500);
    const inFs = await ev(`!!document.fullscreenElement`);
    if (exitBy === 'esc') {
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    } else {
      await mouse('mouseMoved', 200, 200); await sl(200);
      const ex = await ev(`(()=>{const f=document.fullscreenElement;if(!f)return null;const b=[...f.querySelectorAll('button,[role=button]')].find(b=>/退出全屏|exit full ?screen/i.test(b.getAttribute('aria-label')||''));if(!b)return null;const r=b.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()`);
      if (ex) await click(ex[0], ex[1]);
    }
    await sl(300);
    if (await ev(`!!document.fullscreenElement`)) { await ev(`document.exitFullscreen().then(()=>1)`); }
    await sl(1700);
    const after = await ev(`(()=>{const a=${A};return a?{top:Math.round(a.getBoundingClientRect().top),y:Math.round(scrollY)}:null})()`);
    R.push({ round: k, button: btn[2], wentFullscreen: inFs, before, after, moved: after ? after.top - before.top : 'gone' });
  }
  console.log(JSON.stringify(R, null, 1));
  const ok = R.length && R.every(r => r.wentFullscreen && typeof r.moved === 'number' && Math.abs(r.moved) <= 4);
  console.log(ok ? 'PASS' : 'FAIL');
  process.exit(ok ? 0 : 1);
})();
