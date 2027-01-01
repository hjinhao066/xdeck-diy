// Carry logins across the Electron 30 -> 45 upgrade.
//
// Chromium drops a cookie database whose schema is too old to migrate: opening
// a v21 file (Electron 30) with Electron 45 silently recreates it EMPTY, which
// would sign every account out of X. So, before Chromium opens the file, read
// the old rows with SQLite, and put them back through session.cookies.
//
// Order matters: readOldCookies() must run before the first
// session.fromPartition() for that partition.
const fs = require('fs');
const path = require('path');

const CURRENT_SCHEMA = 24;          // what Electron 45 writes
const KEEP_BACKUP_MS = 14 * 86400e3; // old file kept this long, for a rollback to 1.9
const MAX_TRIES = 3;
// SQLite: no permission, busy, locked, I/O error, cannot open. The file may well
// be fine, unlike one that is damaged, which nobody can save.
const TROUBLE = new Set([3, 5, 6, 10, 14]);
const WEBKIT_EPOCH_S = 11644473600;
const SAMESITE = { '-1': 'unspecified', 0: 'no_restriction', 1: 'lax', 2: 'strict' };

function partitionDirs(userData) {
  const root = path.join(userData, 'Partitions');
  try {
    return fs.readdirSync(root, { withFileTypes: true })
      .filter((d) => d.isDirectory()).map((d) => ({ name: d.name, dir: path.join(root, d.name) }));
  } catch (_) { return []; }
}

// A row of the old table -> details for session.cookies.set().
function toDetails(r) {
  const hostOnly = !r.host_key.startsWith('.');
  const host = hostOnly ? r.host_key : r.host_key.slice(1);
  const d = {
    url: (r.is_secure ? 'https://' : 'http://') + host + (r.path || '/'),
    name: r.name,
    value: r.value,
    path: r.path || '/',
    secure: !!r.is_secure,
    httpOnly: !!r.is_httponly,
    sameSite: SAMESITE[String(r.samesite)] || 'unspecified',
  };
  if (!hostOnly) d.domain = r.host_key;
  if (r.has_expires) d.expirationDate = Number(r.expires_s) - WEBKIT_EPOCH_S;
  return d;
}

// Opened for writing on purpose: if the old build was killed while saving, this
// is when SQLite undoes the half-written part ("hot journal"). The file must be
// whole by itself before it is moved, because the journal does not move along.
function readOne(file, now) {
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(file);
  try {
    const meta = db.prepare("select value from meta where key='version'").get();
    const version = Number(meta && meta.value);
    if (!(version > 0) || version >= CURRENT_SCHEMA) return null;
    // Microseconds since 1601 overflow a JS number, so divide inside SQLite.
    const rows = db.prepare(
      'select host_key, name, value, path, is_secure, is_httponly, samesite, has_expires, '
      + "expires_utc / 1000000 as expires_s from cookies where value != '' and top_frame_site_key = ''"
    ).all();
    return rows.map(toDetails).filter((c) => c.expirationDate === undefined || c.expirationDate > now / 1000);
  } finally { db.close(); }
}

const attempts = (marker) => { try { return Number(fs.readFileSync(marker, 'utf8')) || 0; } catch (_) { return -1; } };

// -> { jobs: [{ partition, cookies, backup }], blocked }
// blocked: an old database is there but could not be put aside. Opening the
// account now would empty it, so the caller must not.
//
// The file is moved, not copied: that needs no disk space and cannot stop half
// way. The ".pending" marker (holding the number of tries) exists from before
// the move until every cookie is back in the jar.
function readOldCookies(userData, log = () => {}, now = Date.now()) {
  const jobs = [];
  let blocked = false;
  for (const { name, dir } of partitionDirs(userData)) {
    for (const file of [path.join(dir, 'Network', 'Cookies'), path.join(dir, 'Cookies')]) { // Windows, macOS
      const backup = file + '.pre-v2', marker = backup + '.pending';
      if (fs.existsSync(file)) {
        let cookies = null;
        try { cookies = readOne(file, now); } catch (err) {
          log('cookie-migrate read failed', name, err.message);
          if (TROUBLE.has(err.errcode)) { blocked = true; continue; }
        }
        if (cookies) {
          try {
            fs.writeFileSync(marker, '0');
            fs.renameSync(file, backup);
          } catch (err) {
            blocked = true;
            log('cookie-migrate cannot set the old file aside', name, err.code || err.message);
            continue;
          }
          try { const t = now / 1000; fs.utimesSync(backup, t, t); fs.chmodSync(backup, 0o600); } catch (_) {} // its age counts from today
          jobs.push({ partition: 'persist:' + name, cookies, backup });
          continue;
        }
      }
      if (!fs.existsSync(backup)) continue;
      try {
        // An earlier launch did not get to the end: the backup still has them.
        const tries = attempts(marker);
        if (tries >= 0 && tries < MAX_TRIES) {
          const cookies = readOne(backup, now);
          if (cookies) jobs.push({ partition: 'persist:' + name, cookies, backup });
        } else if (now - fs.statSync(backup).mtimeMs > KEEP_BACKUP_MS) {
          fs.unlinkSync(backup);
          fs.rmSync(marker, { force: true });
        }
      } catch (err) { log('cookie-migrate backup unreadable', name, err.message); }
    }
  }
  return { jobs, blocked };
}

async function restoreCookies(session, jobs, log = () => {}) {
  const key = (domain, p, name) => [domain.replace(/^\./, ''), p || '/', name].join(' ');
  for (const { partition, cookies, backup } of jobs) {
    const marker = backup + '.pending';
    try {
      const jar = session.fromPartition(partition).cookies;
      // On a second try the user may have signed in again: theirs is newer.
      const have = new Set((await jar.get({})).map((c) => key(c.domain || '', c.path, c.name)));
      const missing = cookies.filter((c) => !have.has(key(c.domain || new URL(c.url).hostname, c.path, c.name)));
      const results = await Promise.allSettled(missing.map((c) => jar.set(c)));
      const failed = results.filter((r) => r.status === 'rejected').length;
      await jar.flushStore();
      log('cookie-migrate', partition, 'restored', missing.length - failed, 'failed', failed, 'kept', cookies.length - missing.length);
      if (!failed) { fs.rmSync(marker, { force: true }); continue; }
    } catch (err) { log('cookie-migrate restore failed', partition, err.message); }
    try { fs.writeFileSync(marker, String(attempts(marker) + 1)); } catch (_) {}
  }
}

module.exports = { readOldCookies, restoreCookies, toDetails, CURRENT_SCHEMA };
