// Logins must survive the Electron 30 -> 45 upgrade (see lib/cookie-migrate.js).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { DatabaseSync } = require('node:sqlite');
const { startApp, suite, until, sleep, ROOT } = require('./harness');

const YEAR = 365 * 86400;
const webkit = (s) => BigInt(Math.floor(s) + 11644473600) * 1000000n;
function oldDb(file, rows) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`create table meta(key longvarchar not null unique primary key, value longvarchar);
    insert into meta values ('version','21'),('last_compatible_version','21');
    create table cookies(creation_utc integer not null, host_key text not null, top_frame_site_key text not null, name text not null, value text not null,
      encrypted_value blob not null, path text not null, expires_utc integer not null, is_secure integer not null, is_httponly integer not null,
      last_access_utc integer not null, has_expires integer not null, is_persistent integer not null, priority integer not null, samesite integer not null,
      source_scheme integer not null, source_port integer not null, last_update_utc integer not null);`);
  const ins = db.prepare("insert into cookies values (?, ?, ?, ?, ?, x'', '/', ?, 0, ?, 0, 1, 1, 1, ?, 1, -1, 0)");
  rows.forEach((r, i) => ins.run(BigInt(i + 1), r.host || '127.0.0.1', r.top || '', r.name, r.value, webkit(Date.now() / 1000 + (r.ttl ?? YEAR)), r.http ? 1 : 0, r.ss ?? -1));
  db.close();
}

(async () => {
  const t = suite('cookies');
  const seen = [];
  const srv = http.createServer((q, r) => { if (q.url !== '/favicon.ico') seen.push(q.headers.cookie || ''); r.setHeader('content-type', 'text/html'); r.end('<p>hi'); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const site = { url: 'http://127.0.0.1:' + srv.address().port };
  const profile = () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xdeck-e2e-'));
    const cols = [{ title: 'a', url: site.url + '/a', manualTitle: true }];
    fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify({ window: { x: 60, y: 60, width: 1300, height: 760 }, accounts: [{ id: 'default', name: 'T', columns: cols, defaultColumns: cols, defaultsVersion: 99 }] }));
    return dir;
  };
  const run = async (dir) => {
    const n = seen.length;
    const app = await startApp({ site, profile: dir });
    const cookie = await until(() => seen.length > n && { c: seen[n] }, 'request');
    await sleep(300); await app.quit();
    return { cookie: cookie.c, app };
  };
  const dir = profile();
  const file = path.join(dir, 'Partitions', 'x', 'Cookies');
  oldDb(file, [{ name: 'auth_token', value: 'abc', http: 1 }, { name: 'ct0', value: 'x'.repeat(160), ss: 1 }, { name: 'old', value: 'gone', ttl: -60 }, { name: 'part', value: 'p', top: 'https://x.com' }]);

  await t.test('old cookies are sent after the upgrade; expired ones are not', async () => {
    const { cookie } = await run(dir);
    assert.match(cookie, /auth_token=abc/); assert.match(cookie, /ct0=x{160}/);
    assert.doesNotMatch(cookie, /old=|part=/);
  });
  await t.test('they are stored for good, and the old file is kept for a rollback', async () => {
    const { cookie } = await run(dir);
    assert.match(cookie, /auth_token=abc/);
    assert.ok(fs.existsSync(file + '.pre-v2')); assert.ok(!fs.existsSync(file + '.pre-v2.pending'));
    assert.equal(fs.statSync(file + '.pre-v2').mode & 0o077, 0);
  });
  await t.test('a second launch does not overwrite newer cookies with old ones', async () => {
    const db = new DatabaseSync(file); db.exec("update cookies set value='NEW' where name='auth_token'"); db.close();
    assert.match((await run(dir)).cookie, /auth_token=NEW/);
  });
  await t.test('killed half-way through the upgrade: the next launch finishes it', async () => {
    const db = new DatabaseSync(file); db.exec('delete from cookies'); db.close();
    fs.writeFileSync(file + '.pre-v2.pending', '');
    assert.match((await run(dir)).cookie, /auth_token=abc/);
  });
  await t.test('the rollback copy is deleted after two weeks', async () => {
    const old = Date.now() / 1000 - 15 * 86400;
    fs.utimesSync(file + '.pre-v2', old, old);
    await run(dir);
    assert.ok(!fs.existsSync(file + '.pre-v2'));
  });
  await t.test('a damaged cookie file does not stop the app', async () => {
    const d2 = profile(); const f2 = path.join(d2, 'Partitions', 'x', 'Cookies');
    fs.mkdirSync(path.dirname(f2), { recursive: true }); fs.writeFileSync(f2, 'not a database');
    const { app } = await run(d2); app.dispose();
  });
  await t.test('opened twice while logins are being carried over: one window, settings intact', async () => {
    const d4 = profile(); const conf = JSON.parse(fs.readFileSync(path.join(d4, 'config.json'), 'utf8')); conf.accounts[0].name = '我的账号'; fs.writeFileSync(path.join(d4, 'config.json'), JSON.stringify(conf));
    oldDb(path.join(d4, 'Partitions', 'x', 'Cookies'), Array.from({ length: 3000 }, (_, i) => ({ name: 'c' + i, value: 'v'.repeat(60), host: `h${i % 60}.example.com` })));
    const spam = setInterval(() => require('node:child_process').spawn(require('electron'), [ROOT, `--user-data-dir=${d4}`, '--xdeck-background'], { stdio: 'ignore' }), 250);
    const app = await startApp({ site, profile: d4, inspect: true }); clearInterval(spam);
    await sleep(2500);
    assert.equal(await app.main('return electron.BrowserWindow.getAllWindows().length;'), 1);
    await app.quit(); const after = JSON.parse(fs.readFileSync(path.join(d4, 'config.json'), 'utf8')).accounts;
    assert.equal(after.length, 1); assert.equal(after[0].name, '我的账号'); assert.equal(after[0].defaultColumns[0].title, 'a'); app.dispose();
  });
  await t.test('a login that cannot be backed up is not opened', async () => {
    const d5 = profile(); const f5 = path.join(d5, 'Partitions', 'x', 'Cookies'); oldDb(f5, [{ name: 'auth_token', value: 'abc' }]); fs.mkdirSync(f5 + '.pre-v2');
    const p = require('node:child_process').spawn(require('electron'), [ROOT, `--user-data-dir=${d5}`, '--xdeck-background'], { stdio: 'ignore' });
    await new Promise((r) => { p.once('exit', r); setTimeout(() => { p.kill('SIGKILL'); }, 15000); });
    const db = new DatabaseSync(f5); assert.equal(db.prepare('select value from cookies').get().value, 'abc'); db.close();
    assert.match(fs.readFileSync(path.join(d5, 'logs', 'xdeck.log'), 'utf8'), /cannot set the old file aside/); fs.rmSync(d5, { recursive: true, force: true });
  });
  await t.test('a brand-new profile starts clean', async () => { const d3 = profile(); const { app, cookie } = await run(d3); assert.equal(cookie, ''); app.dispose(); });
  fs.rmSync(dir, { recursive: true, force: true }); srv.close();
  t.done(); process.exit();
})().catch((e) => { console.error(e); process.exit(1); });
