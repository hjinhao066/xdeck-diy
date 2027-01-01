// The login carry-over, without Electron: every way it can be interrupted.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { spawnSync } = require('node:child_process');
const { DatabaseSync } = require('node:sqlite');
const { readOldCookies, restoreCookies } = require('../lib/cookie-migrate');
const SCHEMA = (v) => `create table meta(key longvarchar not null unique primary key, value longvarchar); insert into meta values ('version','${v}');
  create table cookies(host_key text, top_frame_site_key text, name text, value text, path text, expires_utc integer, is_secure integer, is_httponly integer, has_expires integer, samesite integer);`;
const FAR = "13600000000000000"; // year 2031
const made = [];
function profile(rows, { sub = '', version = 21 } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xdeck-e2e-')); made.push(dir);
  const file = path.join(dir, 'Partitions', 'x', sub, 'Cookies'); fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file); db.exec(SCHEMA(version)); rows.forEach(([n, v]) => db.exec(`insert into cookies values ('.x.com','','${n}','${v}','/',${FAR},1,1,1,0)`)); db.close();
  return { dir, file, backup: file + '.pre-v2', pending: file + '.pre-v2.pending' };
}
const count = (f) => { const db = new DatabaseSync(f); try { return db.prepare('select count(*) n from cookies').get().n; } finally { db.close(); } };
// Stand-in for Chromium's cookie jar; `broken` names are refused.
const jar = (broken = () => false, has = []) => { const m = new Map(has.map(([n, v]) => [n, { name: n, value: v, domain: '.x.com', path: '/' }]));
  return { m, fromPartition: () => ({ cookies: { get: async () => [...m.values()], set: async (c) => { if (broken(c.name)) throw new Error('refused'); m.set(c.name, c); }, flushStore: async () => {} } }) }; };
const val = (j, n) => (j.m.get(n) || {}).value;
const ROWS = [['auth_token', 'A'], ['ct0', 'C']];

(async () => {
  for (const sub of ['', 'Network']) { // macOS, Windows
    const p = profile(ROWS, { sub }); const { jobs, blocked } = readOldCookies(p.dir);
    assert.equal(blocked, false); assert.equal(jobs.length, 1);
    assert.ok(!fs.existsSync(p.file), 'moved aside before Chromium can empty it'); assert.equal(count(p.backup), 2); assert.ok(fs.existsSync(p.pending));
    const j = jar(); await restoreCookies(j, jobs); assert.equal(val(j, 'auth_token'), 'A'); assert.ok(!fs.existsSync(p.pending));
  }
  { // the copy cannot be put aside: nothing may be opened, the old file stays whole
    const p = profile(ROWS); fs.mkdirSync(p.backup); fs.writeFileSync(path.join(p.backup, 'x'), '');
    const { jobs, blocked } = readOldCookies(p.dir);
    assert.equal(blocked, true); assert.equal(jobs.length, 0); assert.equal(count(p.file), 2);
    fs.unlinkSync(path.join(p.backup, 'x')); fs.rmdirSync(p.backup);
    assert.equal(readOldCookies(p.dir).jobs.length, 1, 'works once the trouble is gone');
  }
  { // power cut after the move, before or while the new file is made
    for (const left of ['nothing', 'empty file', 'no tables', 'new and empty']) {
      const p = profile(ROWS); readOldCookies(p.dir);
      if (left === 'empty file') fs.writeFileSync(p.file, '');
      if (left === 'no tables') { const db = new DatabaseSync(p.file); db.exec('create table t(a)'); db.close(); }
      if (left === 'new and empty') { const db = new DatabaseSync(p.file); db.exec(SCHEMA(24)); db.close(); }
      const { jobs } = readOldCookies(p.dir); assert.equal(jobs.length, 1, left);
      const j = jar(); await restoreCookies(j, jobs); assert.equal(val(j, 'auth_token'), 'A', left);
      assert.equal(readOldCookies(p.dir).jobs.length, 0, left + ': done once');
    }
  }
  { // a retry never replaces what the user has signed in with since
    const p = profile(ROWS); readOldCookies(p.dir); const { jobs } = readOldCookies(p.dir);
    const j = jar(undefined, [['auth_token', 'NEWLOGIN']]); await restoreCookies(j, jobs);
    assert.equal(val(j, 'auth_token'), 'NEWLOGIN'); assert.equal(val(j, 'ct0'), 'C');
  }
  { // every write refused: try again next time, but not forever
    const p = profile(ROWS);
    for (let i = 0; i < 3; i++) { const { jobs } = readOldCookies(p.dir); assert.equal(jobs.length, 1, 'try ' + i); await restoreCookies(jar(() => true), jobs); }
    assert.equal(readOldCookies(p.dir).jobs.length, 0); assert.equal(count(p.backup), 2);
    const q = profile([...ROWS, ['junk', 'x']]); const { jobs } = readOldCookies(q.dir); await restoreCookies(jar((n) => n === 'junk'), jobs);
    assert.ok(fs.existsSync(q.pending), 'one refused cookie is retried too');
  }
  { // the old version was killed while writing: the backup must be whole by itself
    const p = profile(Array.from({ length: 200 }, (_, i) => ['c' + i, 'v'])); const jf = p.file + '-journal';
    const child = spawnSync(process.execPath, ['-e', `const { DatabaseSync } = require('node:sqlite'); const db = new DatabaseSync(${JSON.stringify(p.file)}); db.exec('pragma cache_size=1; begin; delete from cookies; '); for (let i = 0; i < 4000; i++) db.exec("insert into cookies values ('.x.com','','z" + i + "','" + 'y'.repeat(300) + "','/',${FAR},1,1,1,0)"); process.kill(process.pid, 'SIGKILL');`]);
    assert.ok(child.signal === 'SIGKILL' || (process.platform === 'win32' && child.status === 1), 'killed'); assert.ok(fs.statSync(jf).size > 0, 'a hot journal was left');
    const { jobs } = readOldCookies(p.dir); assert.equal(jobs[0].cookies.length, 200);
    const alone = path.join(p.dir, 'alone'); fs.copyFileSync(p.backup, alone); assert.equal(count(alone), 200);
  }
  { // kept for 14 days from the upgrade, however old the file itself was
    const p = profile(ROWS); const old = Date.now() / 1000 - 90 * 86400; fs.utimesSync(p.file, old, old);
    await restoreCookies(jar(), readOldCookies(p.dir).jobs); readOldCookies(p.dir); assert.ok(fs.existsSync(p.backup));
    readOldCookies(p.dir, undefined, Date.now() + 15 * 86400e3); assert.ok(!fs.existsSync(p.backup));
  }
  { const p = profile(ROWS, { version: 24 }); assert.deepEqual(readOldCookies(p.dir), { jobs: [], blocked: false }); assert.equal(count(p.file), 2); }
  for (const d of made) fs.rmSync(d, { recursive: true, force: true });
  console.log('cookie-migrate ok');
})().catch((e) => { console.error(e); process.exit(1); });
