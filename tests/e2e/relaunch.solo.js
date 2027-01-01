// After a crash macOS wants to ask "reopen the windows?" and holds the next
// launch until someone answers. Alone: the other tests share the app's identity.
const fs = require('node:fs'), path = require('node:path');
const { startSite, startApp, suite, sleep, processes } = require('./harness');

(async () => {
  const t = suite('relaunch');
  const site = await startSite();
  await t.test('the launch after a crash is not held up', async () => {
    const a = await startApp({ site, columns: ['/a'] }); await sleep(600);
    a.proc.kill('SIGKILL'); await new Promise((r) => a.proc.once('exit', r)); a.dispose(); await sleep(1000);
    const t0 = Date.now(); const b = await startApp({ site, columns: ['/a'] }); const ms = Date.now() - t0;
    await b.quit(); b.dispose(); if (ms > 5000) throw new Error(ms + ' ms');
  });
  await t.test('closing ends the process, and what a page had just stored is still there', async () => {
    const a = await startApp({ site, columns: ['/a'] }); const g = await a.guest('/a'); const gone = new Promise((r) => a.proc.once('exit', r));
    await g.eval("document.cookie = 'kept=yes; max-age=86400; path=/'; localStorage.setItem('kept', 'yes')"); g.close();
    const t0 = Date.now(); if (process.platform === 'win32') a.deck.eval('window.close()').catch(() => {}); else a.proc.kill('SIGTERM');
    const ended = await Promise.race([gone.then(() => true), sleep(5000)]); const ms = Date.now() - t0; a.deck.close();
    if (!ended) { a.proc.kill('SIGKILL'); throw new Error('still running after 5 s'); }
    const left = processes().filter((p) => p.cmd.includes(a.dir)).length; if (left) { await sleep(1000); if (processes().some((p) => p.cmd.includes(a.dir))) throw new Error(left + ' processes left'); }
    const last = fs.readFileSync(path.join(a.dir, 'logs', 'xdeck.log'), 'utf8').trim().split('\n').pop(); if (!/ quit$/.test(last)) throw new Error('last log line: ' + last);
    const b = await startApp({ site, profile: a.dir }); const h = await b.guest('/a');
    const kept = await h.eval("[/kept=yes/.test(document.cookie), localStorage.getItem('kept')].join()"); h.close(); await b.quit(); b.dispose();
    if (kept !== 'true,yes') throw new Error('kept: ' + kept); console.log('       ended after', ms, 'ms');
  });
  site.srv.close(); t.done(); process.exit();
})().catch((e) => { console.error(e); process.exit(1); });
