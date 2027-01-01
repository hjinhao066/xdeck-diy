// After a crash macOS wants to ask "reopen the windows?" and holds the next
// launch until someone answers. Alone: the other tests share the app's identity.
const { startSite, startApp, suite, sleep } = require('./harness');

(async () => {
  const t = suite('relaunch');
  const site = await startSite();
  await t.test('the launch after a crash is not held up', async () => {
    const a = await startApp({ site, columns: ['/a'] }); await sleep(600);
    a.proc.kill('SIGKILL'); await new Promise((r) => a.proc.once('exit', r)); a.dispose(); await sleep(1000);
    const t0 = Date.now(); const b = await startApp({ site, columns: ['/a'] }); const ms = Date.now() - t0;
    await b.quit(); b.dispose(); if (ms > 5000) throw new Error(ms + ' ms');
  });
  site.srv.close(); t.done(); process.exit();
})().catch((e) => { console.error(e); process.exit(1); });
