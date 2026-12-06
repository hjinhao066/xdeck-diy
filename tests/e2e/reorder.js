// Rail drag reorder: deck follows visually, no X page reloads, launch order saved.
// Drags the last tile above the one before it, checks, then drags it back.
// Run against the app started with --remote-debugging-port=9333.
(async () => {
  const list = await (await fetch('http://localhost:9333/json')).json();
  const t = list.find(x => x.type === 'page' && x.url.startsWith('file://'));
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  let id = 0; const pend = {};
  const send = (m, p = {}) => new Promise(r => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method: m, params: p })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend[d.id]) pend[d.id](d); };
  await new Promise(r => ws.onopen = r);
  const ev = async (e) => (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result.result.value;
  const sl = ms => new Promise(r => setTimeout(r, ms));
  const tile = (i) => ev(`(()=>{const r=document.querySelectorAll('.colnav-item')[${i}].getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()`);
  const drag = async (from, to) => {
    const [x0, y0] = await tile(from), [, y1] = await tile(to);
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x0, y: y0, button: 'left', clickCount: 1 });
    for (let k = 1; k <= 8; k++) { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0, y: y0 + (y1 - y0) * k / 8, button: 'left', buttons: 1 }); await sl(40); }
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x0, y: y1, button: 'left', clickCount: 1 });
    await sl(800);
  };
  const marks = `Promise.all([...document.querySelectorAll('webview')].map(w=>w.executeJavaScript('window.__mk=window.__mk||Math.random().toString(36).slice(2)').catch(()=>'ERR')))`;
  const state = () => ev(`({
    cols: columns.map(c=>c.title).join(','),
    visual: [...document.querySelectorAll('#deck > .column')].sort((a,b)=>a.getBoundingClientRect().left-b.getBoundingClientRect().left).map(w=>w.__col.title).join(','),
    rail: [...document.querySelectorAll('.colnav-item')].map(e=>e.title.split('  ')[0]).join(','),
    defaults: (getAccount().defaultColumns||[]).map(c=>c.title).join(',')
  })`);
  const R = { start: await state() };
  const m0 = await ev(marks);
  const n = await ev(`columns.length`);
  await drag(n - 1, n - 2);
  R.afterDrag = await state();
  await sl(1500);
  const m1 = await ev(marks);
  R.pagesKept = `${m1.filter(k => m0.includes(k) && k !== 'ERR').length}/${m0.length}`;
  await drag(n - 1, n - 2);
  R.afterDragBack = await state();
  // Esc mid-drag: order snaps back, launch order not written
  const defs0 = (await state()).defaults;
  {
    const [x0, y0] = await tile(n - 1), [, y1] = await tile(n - 3);
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x0, y: y0, button: 'left', clickCount: 1 });
    for (let k = 1; k <= 8; k++) { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0, y: y0 + (y1 - y0) * k / 8, button: 'left', buttons: 1 }); await sl(40); }
    R.midDrag = (await state()).cols;
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await sl(200);
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x0, y: y1, button: 'left', clickCount: 1 });
    await sl(800);
    const st = await state();
    R.escCancel = { cols: st.cols, visual: st.visual, defaultsUnchanged: st.defaults === defs0, reordering: await ev(`document.body.classList.contains('reordering')`) };
  }
  // A temporary column with the same URL as a default must not move the defaults
  R.tempDupUrl = await ev(`(async()=>{
    const before = (getAccount().defaultColumns||[]).map(c=>c.title).join(',');
    addColumn({ title: 'tmp', url: columns[1].url, manualTitle: true });
    await new Promise(r=>setTimeout(r,300));
    const tmp = columns[columns.length-1];
    // tmp sits last; matching by URL used to read it as AI and move AI to the end
    syncDefaultOrder();
    const after = (getAccount().defaultColumns||[]).map(c=>c.title).join(',');
    removeCol(tmp);
    return { unchanged: before === after, after };
  })()`);
  console.log(JSON.stringify(R, null, 1));
  process.exit(0);
})();
