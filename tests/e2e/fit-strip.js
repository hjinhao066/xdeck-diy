// Fit-strip picker: opens on hover, closes right after a choice (pointer still on it),
// reopens after the pointer leaves and returns. Run against the app started with
// --remote-debugging-port=9333.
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
  const mouse = (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: 'none', ...extra });
  const click = async (x, y) => { await mouse('mousePressed', x, y, { button: 'left', clickCount: 1 }); await mouse('mouseReleased', x, y, { button: 'left', clickCount: 1 }); };
  const center = async (sel) => ev(`(()=>{const r=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()`);
  const open = () => ev(`+getComputedStyle(document.getElementById('fitStrip')).opacity>0.5`);
  const before = await ev(`appConfig.fitCols`);
  const R = {};
  const [bx, by] = await center('.fit-wrap > button');
  await mouse('mouseMoved', bx, by); await sl(500);
  R.opensOnHover = await open();
  const pick = before === 4 ? 3 : 4;
  const [nx, ny] = await center(`.fit-num:nth-of-type(${pick - 1})`);
  const label = await ev(`document.querySelector('.fit-num:nth-of-type(${pick - 1})').textContent.trim()`);
  await mouse('mouseMoved', nx, ny); await sl(300);
  await click(nx, ny); await sl(400);
  R.picked = `${label} -> fitCols=${await ev('appConfig.fitCols')}`;
  R.closedAfterPick = !(await open());
  await mouse('mouseMoved', 600, 400); await sl(400);
  await mouse('mouseMoved', bx, by); await sl(500);
  R.pickedClassAfterLeave = await ev(`document.querySelector('.fit-wrap').className`);
  R.reopensOnReturn = await open();
  await mouse('mouseMoved', 36, 300); await sl(500);
  R.closedOnLeave = !(await open());
  await ev(`applyFitCols(${before}),1`);
  console.log(JSON.stringify(R, null, 1));
  process.exit(0);
})();
