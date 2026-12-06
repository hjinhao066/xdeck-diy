(async () => {
  const list = await (await fetch('http://localhost:9333/json')).json();
  const t = list.find(x => x.type === 'page' && x.url.startsWith('file://'));
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  let id = 0; const pend = {}; const errs = [];
  const send = (m, p = {}) => new Promise(r => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method: m, params: p })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend[d.id]) pend[d.id](d); if (d.method === 'Runtime.exceptionThrown') errs.push(d.params.exceptionDetails.exception?.description?.slice(0, 160)); };
  await new Promise(r => ws.onopen = r);
  await send('Runtime.enable');
  const ev = async (e) => (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result.result.value;
  const sl = ms => new Promise(r => setTimeout(r, ms));
  const R = {};
  await ev(`window.__p={laf:[],cls:0};new PerformanceObserver(l=>l.getEntries().forEach(e=>__p.laf.push(Math.round(e.duration)))).observe({type:'long-animation-frame'});new PerformanceObserver(l=>l.getEntries().forEach(e=>__p.cls+=e.value)).observe({type:'layout-shift'});1`);
  R.columns = await ev(`columns.map(c=>c.title).join(',')`);
  R.rail = await ev(`document.querySelectorAll('.colnav-item').length`);
  // indicator: rapid interrupted jumps end on the right tile
  await ev(`(async()=>{for(const i of [4,0,3,1,2,0]){jumpToColumn(columns[i]);await new Promise(r=>setTimeout(r,50))}})()`); await sl(700);
  R.indicatorOnActive = await ev(`(()=>{const a=document.querySelector('.colnav-item.active');return new DOMMatrix(getComputedStyle(document.getElementById('navIndicator')).transform).m42===a.offsetTop})()`);
  // P1-1: during exit, the closing menu must not be clickable and must be animating out
  await ev(`openRailMenu(document.getElementById('railMoreBtn')),1`); await sl(300);
  R.closingState = await ev(`(async()=>{closePopMenu();await new Promise(r=>setTimeout(r,30));const bd=document.querySelector('.pop-backdrop.closing');const m=bd&&bd.querySelector('.pop-menu');const r=m.getBoundingClientRect();const hit=document.elementFromPoint(r.left+20,r.top+20);return {opacity:+getComputedStyle(m).opacity<1, pe:getComputedStyle(m.querySelector('.pop-item')).pointerEvents, hitIsMenu:!!(hit&&hit.closest('.pop-menu'))}})()`);
  await sl(300);
  // torture: 20 fast open/close
  await ev(`(async()=>{for(let i=0;i<20;i++){openRailMenu(document.getElementById('railMoreBtn'));await new Promise(r=>setTimeout(r,i%3?10:70));if(i%2)closePopMenu()}closePopMenu()})()`); await sl(400);
  R.menuLeftovers = await ev(`document.querySelectorAll('.pop-backdrop').length`);
  // dialogs fast
  await ev(`(async()=>{for(let i=0;i<6;i++){openDialog();await new Promise(r=>setTimeout(r,i%2?15:150));document.getElementById('colDialog').close()}})()`); await sl(300);
  R.dialogClosed = await ev(`!document.getElementById('colDialog').open`);
  // add/remove: original webviews survive
  const ids = async () => new Set((await (await fetch('http://localhost:9333/json')).json()).filter(x => x.type === 'webview').map(x => x.id));
  const before = await ids();
  await ev(`addColumn({title:'t',url:'https://x.com/notifications',manualTitle:true}),1`); await sl(2500);
  await ev(`removeCol(columns[columns.length-1]),1`); await sl(1500);
  const after = await ids();
  R.reloadedOnAddRemove = [...before].filter(i => !after.has(i)).length;
  // P1-2: edit a column whose staggered load hasn't fired yet → new URL wins
  R.editQueued = await ev(`(async()=>{const c={title:'q',url:'https://x.com/notifications',manualTitle:true};columns.push(c);const w=buildColumn(c);deck.appendChild(w);const wv=w.querySelector('webview');loadWebview(wv,c,800);const i=columns.indexOf(c);openDialog(i);document.getElementById('urlInput').value='https://x.com/explore/tabs/news';document.getElementById('dlgSave').click();await new Promise(r=>setTimeout(r,1500));const src=wv.getAttribute('src');removeCol(c);return src})()`);
  // P1-3: a user-started video is not paused when its column scrolls off-screen
  R.userVideoGuard = await ev(`(async()=>{const wv=[...document.querySelectorAll('webview')].find(w=>w.dataset.loaded==='1');return await wv.executeJavaScript(\`(async()=>{const v=document.createElement('video');document.body.appendChild(v);window.__xdeckGuard&&(window.__xdeckGuard.mode=1);v.__xdUser=true;let paused=false;v.pause=()=>{paused=true};v.dispatchEvent(new Event('play'));const auto=document.createElement('video');document.body.appendChild(auto);let ap=false;auto.pause=()=>{ap=true};window.__xdeckGuard.input=0;auto.dispatchEvent(new Event('play'));v.remove();auto.remove();return {userVideoPaused:paused, autoplayPaused:ap}})()\`)})()`);
  R.longFrames = await ev(`__p.laf.length`); R.cls = await ev(`+__p.cls.toFixed(3)`);
  R.errors = errs;
  console.log(JSON.stringify(R, null, 1)); ws.close();
})();
