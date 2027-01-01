// What is the app busy with?  node tests/bench/trace.js <devtools port> [seconds]
(async () => {
  const [port, secs = 3] = process.argv.slice(2);
  const v = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
  const ws = new WebSocket(v.webSocketDebuggerUrl);
  let id = 0; const pend = new Map(), ev = []; let done; const fin = new Promise((r) => { done = r; });
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend.get(d.id)(d); else if (d.method === 'Tracing.dataCollected') ev.push(...d.params.value); else if (d.method === 'Tracing.tracingComplete') done(); };
  await new Promise((r) => { ws.onopen = r; });
  await send('Tracing.start', { traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.invalidationTracking', 'blink.animations', 'cc', 'viz', 'gpu', 'media', 'toplevel'] }, transferMode: 'ReportEvents' });
  await new Promise((r) => setTimeout(r, secs * 1000));
  await send('Tracing.end'); await fin;
  const pn = {}, tn = {};
  ev.forEach((e) => { if (e.name === 'process_name') pn[e.pid] = e.args.name; if (e.name === 'thread_name') tn[e.pid + ':' + e.tid] = e.args.name; });
  const agg = {};
  ev.filter((e) => e.ph === 'X' && e.dur).forEach((e) => { const k = `${pn[e.pid]}/${tn[e.pid + ':' + e.tid]}`; const o = agg[k] = agg[k] || { total: 0, n: {} }; const q = o.n[e.name] = o.n[e.name] || [0, 0]; q[0]++; q[1] += e.tdur || e.dur; });
  for (const [k, o] of Object.entries(agg).sort((a, b) => Math.max(...Object.values(b[1].n).map((x) => x[1])) - Math.max(...Object.values(a[1].n).map((x) => x[1]))).slice(0, 7)) {
    console.log('==', k); Object.entries(o.n).sort((a, b) => b[1][1] - a[1][1]).slice(0, 11).forEach(([n, [c, us]]) => console.log(`${(us / 1000 / secs).toFixed(1).padStart(8)} ms/s ${String(Math.round(c / secs)).padStart(6)}/s  ${n}`));
  }
  const inv = {}; ev.filter((e) => /InvalidationTracking|FireAnimationFrame|RequestAnimationFrame|TimerFire/.test(e.name)).forEach((e) => { const d = (e.args && e.args.data) || {}; const k = [e.name, d.nodeName, d.reason, d.extraData, (d.stackTrace || [])[0] && d.stackTrace[0].functionName + '@' + d.stackTrace[0].url.split('/').pop()].filter(Boolean).join(' | ').slice(0, 170); inv[k] = (inv[k] || 0) + 1; });
  const fc = {}; ev.filter((e) => e.name === 'FunctionCall' || e.name === 'TimerInstall').forEach((e) => { const d = e.args.data || {}; const f = e.name === 'TimerInstall' ? (d.stackTrace || [])[0] || {} : d; const k = `${e.name} ${d.timeout !== undefined ? d.timeout + 'ms ' : ''}${f.functionName || 'anon'}@${(f.url || '').split('/').pop()}:${f.lineNumber}:${f.columnNumber}`; const q = fc[k] = fc[k] || [0, 0]; q[0]++; q[1] += e.dur || 0; });
  console.log('-- calls'); Object.entries(fc).sort((a, b) => b[1][0] - a[1][0]).slice(0, 12).forEach(([k, [n, us]]) => console.log(String(Math.round(n / secs)).padStart(6) + '/s', (us / 1000 / secs).toFixed(1) + ' ms/s', k));
  console.log('-- why'); Object.entries(inv).sort((a, b) => b[1] - a[1]).slice(0, 14).forEach(([k, n]) => console.log(String(Math.round(n / secs)).padStart(6) + '/s', k));
  process.exit();
})();
