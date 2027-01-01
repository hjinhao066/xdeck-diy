// config.json: one in-memory copy, merged per account, written atomically.
//
// The old version re-read, re-wrote and fsync'ed the file synchronously on
// every save, also when nothing had changed (3 writes per launch, one per
// window resize). Now a save that changes nothing costs nothing, and real
// changes are coalesced into one write shortly after the last one.
const fs = require('fs');

function createConfigStore(configPath, { delay = 250, onError = () => {}, log = () => {} } = {}) {
  const backupPath = configPath + '.bak';
  const tmpPath = configPath + '.tmp';
  let cfg, onDisk = null, timer = null;
  const stats = { saves: 0, writes: 0 };

  const parseFile = (f) => {
    try { return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf-8')) : null; }
    catch (err) { return { __corrupt: err }; }
  };
  const usable = (c) => !!c && typeof c === 'object' && !Array.isArray(c) && !c.__corrupt;

  // A config that fails to parse is moved aside (never silently overwritten)
  // and the last good copy (.bak) is used instead.
  function load() {
    if (cfg !== undefined) return cfg;
    const main = parseFile(configPath);
    if (usable(main)) { cfg = main; onDisk = JSON.stringify(cfg, null, 2); return cfg; }
    if (main) {
      log('config unreadable, kept a copy');
      try { fs.renameSync(configPath, configPath + '.corrupt-' + Date.now()); } catch (_) {}
    }
    const bak = parseFile(backupPath);
    cfg = usable(bak) ? bak : null;
    return cfg;
  }

  // Atomic: write + fsync a temp file, keep the old file as .bak, then rename.
  // A crash mid-write leaves either the old or the new file, never half of one.
  function writeNow() {
    clearTimeout(timer); timer = null;
    if (!cfg) return true;
    const text = JSON.stringify(cfg, null, 2);
    if (text === onDisk) return true;
    try {
      const fd = fs.openSync(tmpPath, 'w', 0o600);
      try { fs.writeFileSync(fd, text); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
      if (fs.existsSync(configPath)) fs.copyFileSync(configPath, backupPath);
      fs.renameSync(tmpPath, configPath);
      onDisk = text;
      stats.writes++;
      return true;
    } catch (err) {
      log('config write failed', err.code || err.message);
      try { fs.unlinkSync(tmpPath); } catch (_) {}
      onError(err);
      return false;
    }
  }
  function touch() {
    stats.saves++;
    if (JSON.stringify(cfg, null, 2) === onDisk) { clearTimeout(timer); timer = null; return; }
    clearTimeout(timer);
    timer = setTimeout(writeNow, delay);
  }

  // A window only writes ITS account's slice (+ global theme/fit), so several
  // windows on different accounts never clobber each other. Every save carries
  // all the window knows, also what another window has changed since; `seen` is
  // what this window last loaded or saved, so only its own changes count.
  const deleted = new Set();
  const snapshot = () => { const c = load() || {}; return { theme: c.theme, fitWindow: c.fitWindow, names: Object.fromEntries((c.accounts || []).filter((a) => a && a.id).map((a) => [a.id, a.name])) }; };
  function saveAccount(payload, seen = { names: {} }) {
    load();
    if (!cfg) cfg = { accounts: [], theme: 'dark', fitWindow: false };
    if (!Array.isArray(cfg.accounts)) cfg.accounts = [];
    if (!payload || typeof payload !== 'object') return;
    const acc = payload.account;
    if (acc && typeof acc.id === 'string' && !deleted.has(acc.id)) { // another window may still show a deleted account
      const i = cfg.accounts.findIndex((a) => a && a.id === acc.id);
      const incoming = { ...acc };
      // Two windows on one account: a window holding an older copy of the
      // launch defaults must not overwrite a newer order saved by the other.
      const prev = i >= 0 ? cfg.accounts[i] : null;
      if (prev && (prev.defaultColumnsRev || 0) > (incoming.defaultColumnsRev || 0)) {
        incoming.defaultColumns = prev.defaultColumns;
        incoming.defaultColumnsRev = prev.defaultColumnsRev;
      }
      const renamed = seen.names[acc.id] !== acc.name;
      seen.names[acc.id] = acc.name;
      if (prev && !renamed) incoming.name = prev.name;
      if (i >= 0) cfg.accounts[i] = incoming; else cfg.accounts.push(incoming);
    }
    for (const k of ['theme', 'fitWindow']) {
      if (payload[k] !== undefined && payload[k] !== seen[k]) cfg[k] = seen[k] = payload[k];
    }
    if (payload.lastActiveAccount && !deleted.has(payload.lastActiveAccount)) cfg.lastActiveAccount = payload.lastActiveAccount;
    touch();
  }
  function deleteAccount(id) {
    deleted.add(id);
    load();
    if (!cfg || !Array.isArray(cfg.accounts)) return;
    cfg.accounts = cfg.accounts.filter((a) => a && a.id !== id);
    if (cfg.lastActiveAccount === id) delete cfg.lastActiveAccount;
    touch();
  }
  function set(key, value) {
    load();
    if (!cfg) cfg = { accounts: [], theme: 'dark', fitWindow: false };
    cfg[key] = value;
    touch();
  }
  return { load, snapshot, saveAccount, deleteAccount, set, flush: writeNow, stats };
}

module.exports = { createConfigStore };
