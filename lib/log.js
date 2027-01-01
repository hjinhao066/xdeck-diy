// Small append-only log for finding out what went wrong after the fact.
// Lives in the OS log folder; rotated at 512 KB, one old file kept.
// Never log page content, cookies or full URLs (see short()).
const fs = require('fs');
const path = require('path');

const MAX = 512 * 1024;
let file = null, queue = [], busy = false;

function init(dir) {
  try { fs.mkdirSync(dir, { recursive: true }); file = path.join(dir, 'xdeck.log'); } catch (_) { file = null; }
}
// Host + first path segments only: enough to tell columns apart, no search terms.
// Site and kind of page only: no user names, post or conversation numbers.
const PAGES = new Set(['home', 'explore', 'search', 'notifications', 'messages', 'i', 'settings', 'compose', 'login', 'bookmarks', 'jobs']);
function short(url) {
  try {
    const u = new URL(url), first = u.pathname.split('/')[1];
    return u.hostname + '/' + (PAGES.has(first) ? first : first ? '…' : '');
  } catch (_) { return '?'; }
}
async function drain() {
  if (busy || !file) return;
  busy = true;
  try {
    while (queue.length) {
      const lines = queue.splice(0).join('');
      const st = await fs.promises.stat(file).catch(() => null);
      if (st && st.size > MAX) await fs.promises.rename(file, file + '.1').catch(() => {});
      await fs.promises.appendFile(file, lines);
    }
  } catch (_) { /* logging must never break the app */ }
  busy = false;
}
function log(...parts) {
  const text = parts.map((p) => (typeof p === 'string' ? p : JSON.stringify(p))).join(' ');
  queue.push(new Date().toISOString() + ' ' + text + '\n');
  if (queue.length > 500) queue.splice(0, queue.length - 500);
  drain();
}
function flushSync() {
  if (!file || !queue.length) return;
  try { fs.appendFileSync(file, queue.splice(0).join('')); } catch (_) {}
}
module.exports = { init, log, short, flushSync };
