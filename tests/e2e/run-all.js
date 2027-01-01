// Runs every *.e2e.js at the same time, each with its own app and profile,
// then the *.solo.js timing checks alone.
const { readdirSync } = require('node:fs');
const { spawn } = require('node:child_process');
require('electron'); // the first use downloads it: once, not from every suite at the same time
const t0 = Date.now();
const files = readdirSync(__dirname);
const run = (f) => new Promise((done) => {
  let out = ''; const p = spawn(process.execPath, [require('node:path').join(__dirname, f)]);
  p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
  const timer = setTimeout(() => { out += '\n' + f + ': TIMED OUT\n'; p.kill('SIGKILL'); }, 120000);
  p.on('exit', (code) => { clearTimeout(timer); console.log(out.trim() + '\n'); done(code === 0); });
});
(async () => {
  const r = await Promise.all(files.filter((f) => f.endsWith('.e2e.js')).map(run));
  for (const f of files.filter((x) => x.endsWith('.solo.js'))) r.push(await run(f));
  console.log(r.every(Boolean) ? 'ALL PASSED' : 'FAILED', ((Date.now() - t0) / 1000).toFixed(0) + 's'); process.exit(r.every(Boolean) ? 0 : 1);
})();
