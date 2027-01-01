// Detailed Chromium memory breakdown of a running instance:
//   node tests/bench/memdump.js <devtools port>
(async () => {
  const port = process.argv[2];
  const v = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
  const ws = new WebSocket(v.webSocketDebuggerUrl);
  let id = 0; const pend = new Map(); const ev = []; let done;
  const finished = new Promise((r) => { done = r; });
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { pend.get(d.id)(d); } else if (d.method === 'Tracing.dataCollected') ev.push(...d.params.value); else if (d.method === 'Tracing.tracingComplete') done(); };
  await new Promise((r) => { ws.onopen = r; });
  await send('Tracing.start', { traceConfig: { includedCategories: ['disabled-by-default-memory-infra'], excludedCategories: ['*'], memoryDumpConfig: { triggers: [] } }, transferMode: 'ReportEvents' });
  await send('Tracing.requestMemoryDump', { levelOfDetail: 'detailed' });
  await send('Tracing.end'); await finished;
  const names = {}; ev.filter((e) => e.name === 'process_name').forEach((e) => { names[e.pid] = e.args.name; });
  const by = {};
  for (const e of ev.filter((x) => x.ph === 'v')) {
    const a = e.args.dumps && e.args.dumps.allocators; if (!a) continue;
    const o = by[e.pid] = by[e.pid] || {};
    for (const [k, x] of Object.entries(a)) { const s = x.attrs && (x.attrs.effective_size || x.attrs.size); if (s) o[k] = parseInt(s.value, 16) / 1048576; }
  }
  for (const [pid, o] of Object.entries(by)) {
    const rows = Object.entries(o).filter(([k, mb]) => mb >= 2.5 && k.split('/').length <= 4 && !/^global|segment|0x[0-9a-f]{6}/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 34);
    if (!rows.length || rows[0][1] < 12) continue;
    console.log('==', pid, names[pid]); rows.forEach(([k, mb]) => console.log(mb.toFixed(1).padStart(8), k));
  }
  process.exit();
})();
