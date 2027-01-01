const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { createConfigStore } = require('../lib/config-store');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xdeck-e2e-'));
const file = path.join(dir, 'config.json');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const read = () => JSON.parse(fs.readFileSync(file, 'utf8'));
const acc = (id, n, o = {}) => ({ account: { id, name: n, columns: [], ...o } });
(async () => {
  let s = createConfigStore(file, { delay: 20 });
  assert.equal(s.load(), null);
  for (let i = 0; i < 50; i++) s.saveAccount(acc('default', 'n' + i));
  await sleep(60);
  assert.equal(s.stats.writes, 1); assert.equal(read().accounts[0].name, 'n49'); // 50 saves, one write, last one wins
  s.saveAccount(acc('default', 'n49')); await sleep(50); assert.equal(s.stats.writes, 1); // nothing changed
  s.saveAccount(acc('default', 'x')); s.saveAccount(acc('default', 'n49')); await sleep(50); assert.equal(s.stats.writes, 1); // changed back in time
  s.saveAccount(acc('b', 'B')); assert.equal(s.flush(), true); assert.equal(read().accounts.length, 2); // quit right after a change
  assert.equal(JSON.parse(fs.readFileSync(file + '.bak', 'utf8')).accounts.length, 1);
  // an older window must not undo a newer launch order
  s.saveAccount(acc('b', 'B', { defaultColumns: ['new'], defaultColumnsRev: 9 })); s.saveAccount(acc('b', 'B2', { defaultColumns: ['old'], defaultColumnsRev: 3 })); s.flush();
  assert.deepEqual(read().accounts[1].defaultColumns, ['new']); assert.equal(read().accounts[1].name, 'B2');
  s.set('lastActiveAccount', 'b'); s.deleteAccount('b'); s.flush(); assert.equal(read().accounts.length, 1); assert.equal(read().lastActiveAccount, undefined);
  for (const junk of [null, 'x', 7, {}, { account: null }, { account: { id: 5 } }]) s.saveAccount(junk);
  s.flush(); assert.equal(read().accounts.length, 1);
  // two windows: each save carries everything that window knows, old values too
  { const f2 = path.join(dir, 'two.json'); fs.writeFileSync(f2, JSON.stringify({ theme: 'dark', fitWindow: false, accounts: [{ id: 'default', name: 'A' }, { id: 'b', name: 'B' }] }));
    const q = createConfigStore(f2); const w1 = q.snapshot(), w2 = q.snapshot(); const now = () => q.load();
    q.saveAccount({ account: { id: 'default', name: 'A' }, theme: 'light', fitWindow: false }, w1);
    q.saveAccount({ account: { id: 'b', name: 'B' }, theme: 'dark', fitWindow: false }, w2); assert.equal(now().theme, 'light');
    q.saveAccount({ account: { id: 'b', name: 'B' }, theme: 'light' }, w2); q.saveAccount({ account: { id: 'b', name: 'B' }, theme: 'dark' }, w2); assert.equal(now().theme, 'dark');
    q.saveAccount({ account: { id: 'default', name: 'Renamed' } }, w1); q.saveAccount({ account: { id: 'default', name: 'A', columns: [1] } }, w2);
    assert.equal(now().accounts[0].name, 'Renamed'); assert.deepEqual(now().accounts[0].columns, [1]);
    q.deleteAccount('b'); q.saveAccount({ account: { id: 'b', name: 'B' }, lastActiveAccount: 'b' }, w2); assert.equal(now().accounts.length, 1); assert.equal(now().lastActiveAccount, undefined); q.flush(); }
  // half-written file: kept aside, last good copy used
  fs.writeFileSync(file, '{"accounts": [{'); s = createConfigStore(file, { delay: 5 });
  assert.ok(s.load().accounts.length >= 1); assert.ok(fs.readdirSync(dir).some((f) => f.includes('.corrupt-')));
  for (const bad of ['[]', '"str"', 'null', '']) { fs.writeFileSync(file, bad); assert.doesNotThrow(() => createConfigStore(file).load()); }
  if (process.platform !== 'win32') { // folder permissions do not block writes there
  // disk trouble is reported, not thrown, and the old file survives
  fs.writeFileSync(file, '{"accounts":[]}'); let failed = 0; s = createConfigStore(file, { onError: () => failed++ }); s.load(); s.saveAccount(acc('z', 'Z'));
  fs.chmodSync(dir, 0o500); const ok = s.flush(); fs.chmodSync(dir, 0o700);
  assert.equal(ok, false); assert.equal(failed, 1); assert.deepEqual(read(), { accounts: [] });
  assert.equal(s.flush(), true); assert.equal(read().accounts[0].id, 'z'); // next try succeeds
  }
  // a nearly full disk may take only part of one write without an error
  { const real = fs.writeSync; fs.writeSync = (fd, t) => real(fd, String(t).slice(0, 60));
    s = createConfigStore(file); s.load(); s.saveAccount(acc('long', 'x'.repeat(500)));
    try { assert.equal(s.flush(), true); } finally { fs.writeSync = real; }
    assert.ok(read().accounts.some((a) => a.id === 'long')); }
  fs.rmSync(dir, { recursive: true, force: true }); console.log('config-store ok');
})().catch((e) => { console.error(e); process.exit(1); });
