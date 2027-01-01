// Cold-ish launch against a local fake site: node tests/bench/startup.js <runs> <app> [<app> ...]
const fs = require('fs'), os = require('os'), path = require('path');
const { spawn, execFileSync } = require('child_process');
const { startSite, until, sleep } = require('../e2e/harness');
(async () => {
  const runs = Number(process.argv[2]), apps = process.argv.slice(3);
  const site = await startSite();
  const at = {}; site.srv.on('request', (q) => { const p = q.url.split('?')[0]; if (!at[p]) at[p] = Date.now(); });
  const cols = ['/a', '/b', '/c', '/d', '/e', '/f'].map((c) => ({ title: c, url: site.url + c, manualTitle: true }));
  const out = apps.map(() => []);
  const dirs = apps.map(() => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'xdeck-e2e-')); fs.writeFileSync(path.join(d, 'config.json'), JSON.stringify({ accounts: [{ id: 'default', name: 'T', columns: cols, defaultColumns: cols, defaultsVersion: 99 }] })); return d; });
  for (let r = 0; r <= runs; r++) for (let i = 0; i < apps.length; i++) { // round 0 only warms up
    Object.keys(at).forEach((k) => delete at[k]);
    const port = 9700 + i, t0 = Date.now();
    spawn('open', ['-g', '-n', '-a', apps[i], '--args', `--user-data-dir=${dirs[i]}`, `--remote-debugging-port=${port}`, '--xdeck-background', '--disable-backgrounding-occluded-windows']);
    await until(() => at['/a'] && at['/b'] && at['/c'], 'columns', 15000);
    if (r) out[i].push([at['/a'] - t0, at['/b'] - t0, at['/c'] - t0]);
    await sleep(1500);
    const line = execFileSync('ps', ['-axo', 'pid=,command='], { maxBuffer: 1 << 26 }).toString().split('\n').find((l) => l.includes(dirs[i]) && !l.includes('--type=') && l.includes('/MacOS/'));
    process.kill(Number(line.trim().split(' ')[0]), 'SIGTERM'); await sleep(700);
  }
  const med = (v) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)];
  apps.forEach((a, i) => console.log(a.split('/').slice(-2).join('/'), '| column 1/2/3 requested, median ms:', [0, 1, 2].map((k) => med(out[i].map((x) => x[k]))).join(' / '), '| all runs', JSON.stringify(out[i])));
  dirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
  process.exit();
})();
