// Platform class (mac gets inset traffic lights over the rail)
if (/Mac/.test(navigator.userAgent)) document.body.classList.add('is-mac');

// ---- Lucide-style inline SVG icons ----
const S = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const ICONS = {
  left:    S('<polyline points="15 18 9 12 15 6"/>'),
  right:   S('<polyline points="9 18 15 12 9 6"/>'),
  back:    S('<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>'),
  forward: S('<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>'),
  minus:   S('<line x1="5" y1="12" x2="19" y2="12"/>'),
  reload:  S('<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>'),
  edit:    S('<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>'),
  close:   S('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>'),
  nav:     S('<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="9" y1="3" x2="9" y2="21"/>'),
  plus:    S('<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>'),
  list:    S('<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>'),
  compose: S('<path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z"/><line x1="16" y1="8" x2="2" y2="22"/><line x1="17.5" y1="15" x2="9" y2="15"/>'),
  sun:     S('<circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="4"/><line x1="12" y1="20" x2="12" y2="22"/><line x1="4.2" y1="4.2" x2="5.6" y2="5.6"/><line x1="18.4" y1="18.4" x2="19.8" y2="19.8"/><line x1="2" y1="12" x2="4" y2="12"/><line x1="20" y1="12" x2="22" y2="12"/><line x1="4.2" y1="19.8" x2="5.6" y2="18.4"/><line x1="18.4" y1="5.6" x2="19.8" y2="4.2"/>'),
  moon:    S('<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>'),
  reset:   S('<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>'),
  fit:     S('<polyline points="4 7 4 4 7 4"/><polyline points="20 7 20 4 17 4"/><polyline points="4 17 4 20 7 20"/><polyline points="20 17 20 20 17 20"/>'),
  battery: S('<rect x="2" y="7" width="16" height="10" rx="2"/><line x1="22" y1="11" x2="22" y2="13"/><line x1="6" y1="11" x2="10" y2="11"/>'),
  video:   S('<rect x="2" y="5" width="20" height="14" rx="2"/><polygon points="10 9 15 12 10 15"/>'),
  user:    S('<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'),
  grip:    S('<circle cx="9" cy="5" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="19" r="1"/>'),
  home:    S('<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>'),
  sparkles:S('<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>'),
  trend:   S('<polyline points="3 17 9 11 13 15 21 7"/><polyline points="15 7 21 7 21 13"/>'),
  bookmark:S('<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>'),
  bell:    S('<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>'),
  mail:    S('<rect x="3" y="5" width="18" height="14" rx="2"/><polyline points="3 7 12 13 21 7"/>'),
  search:  S('<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>'),
  layers:  S('<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>'),
  columns: S('<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="9" y1="4" x2="9" y2="20"/><line x1="15" y1="4" x2="15" y2="20"/>'),
  more:    S('<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>'),
  palm:    S('<path d="M13 8c0-2.76-2.46-5-5.5-5S2 5.24 2 8h2l1-1 1 1h4"/><path d="M13 7.14A5.82 5.82 0 0 1 16.5 6c3.04 0 5.5 2.24 5.5 5h-3l-1-1-1 1h-3"/><path d="M5.89 9.71c-2.15 2.15-2.3 5.47-.35 7.43l4.24-4.25.7-.7.71-.71 2.12-2.12c-1.95-1.96-5.27-1.8-7.42.35"/><path d="M11 15.5c.5 2.5-.17 4.5-1 6.5h4c2-5.5-.5-12-1-14"/>'),
  globe:   S('<circle cx="12" cy="12" r="9"/><line x1="3" y1="12" x2="21" y2="12"/><path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18z"/>'),
  check:   S('<polyline points="20 6 9 17 4 12"/>'),
  window:  S('<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/>'),
  trash:   S('<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>'),
  pin:     S('<line x1="12" y1="17" x2="12" y2="22"/><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/>'),
  sliders: S('<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>'),
};

// CSS injected into every X column: hide X's right "who to follow" sidebar,
// and (optionally) the left nav rail — we provide our own global rail.
// Endless animations nobody can see; webview-preload.js puts the mark on them.
const REST_CSS = ['', '::before', '::after'].map((x) => '[data-xdeck-rest]' + x).join() + '{animation-play-state:paused!important;}';
// X is moving accounts from its old front end (data-testid hooks) to a new one
// (data-app-frame, widths in CSS variables), so both are covered.
function columnCSS(hideNav) {
  let css = 'div[data-testid="sidebarColumn"],[data-app-frame] main~aside{display:none!important;}' + REST_CSS;
  if (hideNav) {
    // Also stretch the feed to the full column width: at small text scales the
    // page viewport exceeds X's ~500px desktop breakpoint, where the feed
    // would otherwise cap at 600px and center itself with dead whitespace.
    css += 'header[role="banner"],[data-app-frame-nav]{display:none!important;}'
         + '[data-testid="primaryColumn"]{border-left:none!important;'
         + 'max-width:none!important;width:100%!important;}'
         + '[data-app-frame]{max-width:none!important;--x-main-column-width:100%!important;--x-timeline-max-width:none!important;}'
         + '[data-app-frame] main{border-left:none!important;}';
  }
  return css;
}
function navHiddenFor(col) {
  return col.hideNav === undefined ? true : col.hideNav; // hidden by default
}

// ---- Persistence ----
const STORE_KEY = 'xdeck.columns.v1';
const THEME_KEY = 'xdeck.theme.v1';
const DEFAULT_WIDTH = 380;
const MIN_WIDTH = 240;
const MAX_WIDTH = 900;
const FIT_VISIBLE_COLUMNS = window.XDeckLayout.DEFAULT_VISIBLE_COLUMNS;
const FIT_MIN_WIDTH = window.XDeckLayout.MIN_FITTED_COLUMN_WIDTH;
const FIT_COLS_CHOICES = [2, 3, 4, 5, 6]; // user-pickable equal-column counts (fit button hover menu)
// Off: videos stop at 1080p, which a column cannot show more of anyway. On: the
// original up to 4K, for fullscreen on a 4K display (80 MB more per video).
const VIDEO_4K_KEY = 'xdeck.video4k.v1';
let video4k = localStorage.getItem(VIDEO_4K_KEY) === 'true';
const LOW_POWER_KEY = 'xdeck.lowPower.v1';
const Life = window.XDeckLifecycle;
let lowPowerMode = localStorage.getItem(LOW_POWER_KEY) === 'true';
function saveLowPowerPref() {
  try { localStorage.setItem(LOW_POWER_KEY, lowPowerMode ? 'true' : 'false'); } catch (_) {}
}

const DEFAULT_COLUMNS = [
  { title: '主页', url: 'https://x.com/home', manualTitle: true },
  { title: 'AI', url: 'https://x.com/i/lists/2062302318897611056', manualTitle: true },
  { title: '美股', url: 'https://x.com/i/lists/2059566674173743297', manualTitle: true },
  { title: '数字游民', url: 'https://x.com/i/lists/2129474075710091447', manualTitle: true },
  { title: '搜索', url: 'https://x.com/explore', manualTitle: true },
  { title: '书签', url: 'https://x.com/i/bookmarks', manualTitle: true },
];
// Bumped when a column is added to DEFAULT_COLUMNS, so accounts with their own
// saved default order get it once (and keep it removed if the user drops it).
const DEFAULTS_VERSION = 2;
const BOOKMARKS_COL = DEFAULT_COLUMNS[DEFAULT_COLUMNS.length - 1];

// v2: 书签 (bookmarks) goes right after 搜索 (or at the end if there is no 搜索).
function upgradeSavedDefaults(acc) {
  if (!acc || (acc.defaultsVersion || 0) >= DEFAULTS_VERSION) return false;
  acc.defaultsVersion = DEFAULTS_VERSION;
  const list = acc.defaultColumns;
  if (!Array.isArray(list) || !list.length) return true; // built-in list already has it
  if (list.some(c => /\/i\/bookmarks\b/.test(c.url || ''))) return true;
  const at = list.findIndex(c => /\/explore\b/.test(c.url || ''));
  list.splice(at >= 0 ? at + 1 : list.length, 0, { width: DEFAULT_WIDTH, ...BOOKMARKS_COL });
  acc.defaultColumnsRev = Date.now(); // newest edit wins across windows (main.js)
  return true;
}

function defaultCols(account) {
  let acc = account;
  if (!acc) {
    try {
      if (typeof getAccount === 'function') acc = getAccount();
    } catch (_) {
      acc = null;
    }
  }
  const list = (acc && Array.isArray(acc.defaultColumns) && acc.defaultColumns.length)
    ? acc.defaultColumns
    : DEFAULT_COLUMNS;
  return list.map(c => ({ width: DEFAULT_WIDTH, ...c }));
}

// theme/fitWindow are global; columns are PER ACCOUNT. Each account has its own
// independent login session (partition) and its own deck layout.
let appConfig = {
  theme: 'dark',
  fitWindow: false,
  fitCols: window.XDeckLayout.DEFAULT_VISIBLE_COLUMNS, // how many equal columns "fit" splits into
  accounts: [{ id: 'default', name: '账号 1', columns: DEFAULT_COLUMNS.map(c => ({ width: DEFAULT_WIDTH, ...c })) }],
};

// This window is bound to one account, passed by the main process via the URL.
let activeAccountId = new URLSearchParams(location.search).get('account') || 'default';

const isElectron = typeof window !== 'undefined' && window.electronAPI;

function normalizeConfig(saved) {
  if (!saved) return;
  if (saved.theme) appConfig.theme = saved.theme;
  if (saved.fitWindow !== undefined) appConfig.fitWindow = saved.fitWindow;
  if (FIT_COLS_CHOICES.includes(saved.fitCols)) appConfig.fitCols = saved.fitCols;
  if (Array.isArray(saved.accounts) && saved.accounts.length) {
    appConfig.accounts = saved.accounts.map(a => ({
      id: a.id,
      name: a.name || '账号',
      columns: (a.columns || []).map(c => ({ width: DEFAULT_WIDTH, ...c })),
      defaultColumns: Array.isArray(a.defaultColumns) && a.defaultColumns.length
        ? a.defaultColumns.map(c => ({ width: DEFAULT_WIDTH, ...c }))
        : undefined,
      defaultColumnsRev: a.defaultColumnsRev || 0,
      defaultsVersion: a.defaultsVersion || 0,
    }));
    appConfig.accounts.forEach(upgradeSavedDefaults);
  } else if (Array.isArray(saved.columns)) {
    // migrate the old single-account config into the accounts model
    appConfig.accounts = [{
      id: 'default',
      name: '账号 1',
      columns: saved.columns.map(c => ({ width: DEFAULT_WIDTH, ...c })),
      defaultColumns: Array.isArray(saved.defaultColumns)
        ? saved.defaultColumns.map(c => ({ width: DEFAULT_WIDTH, ...c }))
        : undefined,
    }];
  }
}

function loadConfig() {
  if (isElectron) {
    try { normalizeConfig(window.electronAPI.loadConfig()); }
    catch (e) { console.error('Failed to load config via IPC:', e); }
  } else {
    try {
      const saved = {};
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) saved.columns = JSON.parse(raw);
      const rawTheme = localStorage.getItem(THEME_KEY);
      if (rawTheme) saved.theme = rawTheme;
      const rawFit = localStorage.getItem('xdeck.fit.v1');
      if (rawFit !== null) saved.fitWindow = rawFit === 'true';
      normalizeConfig(saved);
    } catch (_) {}
  }
  // fitCols is a UI pref kept in localStorage in both modes (not in the IPC config).
  try {
    const rawFitCols = parseInt(localStorage.getItem('xdeck.fitcols.v2'), 10);
    if (FIT_COLS_CHOICES.includes(rawFitCols)) appConfig.fitCols = rawFitCols;
  } catch (_) {}
}

loadConfig();

// Earlier builds zoomed the whole app UI via webFrame (which shrank the
// columns and broke the fit); a non-1 factor can persist per-origin. Pin the
// app chrome back to 1 — text size is handled per-column via textScale.
if (isElectron && typeof window.electronAPI.setZoomFactor === 'function') {
  try { window.electronAPI.setZoomFactor(1); } catch (_) {}
}

function partitionFor(id) { return (!id || id === 'default') ? 'persist:x' : 'persist:x-' + id; }
function getAccount() {
  if (!appConfig || !Array.isArray(appConfig.accounts) || !appConfig.accounts.length) {
    return { id: 'default', name: '账号 1', columns: DEFAULT_COLUMNS.map(c => ({ width: DEFAULT_WIDTH, ...c })) };
  }
  return appConfig.accounts.find(a => a.id === activeAccountId) || appConfig.accounts[0];
}

// Make sure this window's account exists (e.g. first run, or a freshly created one).
if (!appConfig.accounts.find(a => a.id === activeAccountId)) {
  appConfig.accounts.push({ id: activeAccountId, name: activeAccountId === 'default' ? '账号 1' : activeAccountId, columns: defaultCols() });
}
let columns = getAccount().columns;

if (isElectron && window.electronAPI.setActivePartition) {
  window.electronAPI.setActivePartition(partitionFor(activeAccountId));
}

function showToast(msg, action) {
  let toast = document.getElementById('deckToast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'deckToast';
    toast.setAttribute('role', 'status');
    document.body.appendChild(toast);
  }
  const text = document.createElement('span');
  text.className = 'toast-text';
  text.textContent = msg;
  toast.replaceChildren(text);
  toast.classList.toggle('has-action', !!action);
  if (action) {
    const b = document.createElement('button');
    b.className = 'toast-btn';
    b.textContent = action.label;
    b.onclick = () => { toast.classList.remove('show'); action.onClick(); };
    toast.append(b);
  }
  toast.classList.add('show');
  clearTimeout(toast.__timer);
  toast.__timer = setTimeout(() => toast.classList.remove('show'), action ? UNDO_MS : 2500);
}

// Which default slot each live column came from. Kept off the column objects
// (a WeakMap) so it is never saved; a column added later, even with the same
// URL as a default, has no slot and never becomes a default.
const defaultSlot = new WeakMap();
function tagDefaultSlots() {
  const base = defaultCols(getAccount());
  const used = new Set();
  columns.forEach((c) => {
    const i = base.findIndex((d, k) => !used.has(k) && d.url === c.url);
    if (i >= 0) { used.add(i); defaultSlot.set(c, i); } else defaultSlot.delete(c);
  });
}

// Reordering columns by hand also reorders the launch defaults, so the order
// survives a restart. Only columns that came from a default slot move;
// defaults that were closed this session keep their place.
function syncDefaultOrder() {
  const acc = getAccount();
  const base = defaultCols(acc);
  const present = columns.filter(c => defaultSlot.has(c) && defaultSlot.get(c) < base.length);
  const slots = present.map(c => defaultSlot.get(c)).sort((a, b) => a - b);
  if (present.every((c, k) => defaultSlot.get(c) === slots[k])) return; // order unchanged
  const next = base.slice();
  present.forEach((c, k) => { next[slots[k]] = base[defaultSlot.get(c)]; });
  present.forEach((c, k) => defaultSlot.set(c, slots[k]));
  acc.defaultColumns = next;
  acc.defaultColumnsRev = Date.now(); // newest edit wins across windows (main.js)
}

function setCurAsDefaultAndNotify() {
  const acc = getAccount();
  acc.defaultColumns = columns.map(c => ({
    title: c.title || '列',
    url: c.url,
    manualTitle: true,
    hideNav: navHiddenFor(c),
    width: c.width || DEFAULT_WIDTH,
  }));
  acc.defaultColumnsRev = Date.now();
  tagDefaultSlots();
  saveColumns();
  showToast(`已将当前 ${columns.length} 列保存为每次默认打开项！`);
}

function saveColumns() {
  const acc = getAccount();
  acc.columns = columns; // columns is a live ref to the active account's array
  if (isElectron && window.electronAPI.saveAccount) {
    // Fire and forget: the main process drops no-op saves, groups real ones and
    // reports a failed write back through onSaveFailed.
    window.electronAPI.saveAccount({
      account: acc,
      theme: appConfig.theme,
      fitWindow: appConfig.fitWindow,
      lastActiveAccount: activeAccountId,
    });
    try { localStorage.setItem('xdeck.fitcols.v2', String(appConfig.fitCols || FIT_VISIBLE_COLUMNS)); } catch (_) {}
    return;
  }
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(columns));
    localStorage.setItem(THEME_KEY, appConfig.theme);
    localStorage.setItem('xdeck.fit.v1', appConfig.fitWindow ? 'true' : 'false');
    localStorage.setItem('xdeck.fitcols.v2', String(appConfig.fitCols || FIT_VISIBLE_COLUMNS));
  } catch (_) {}
}

let lastSaveWarn = 0;
if (isElectron && window.electronAPI.onSaveFailed) {
  window.electronAPI.onSaveFailed(() => {
    if (Date.now() - lastSaveWarn < 30000) return;
    lastSaveWarn = Date.now();
    showToast('设置没存上，重启后可能会丢');
  });
}

// ---- Accounts ----
// Electron doesn't support window.prompt(), so use our own <dialog> input.
function promptDialog(message, defaultValue = '') {
  return new Promise((resolve) => {
    let dlg = document.getElementById('promptDlg');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'promptDlg';
      dlg.innerHTML =
        '<h3 id="promptMsg"></h3>' +
        '<input id="promptInput" type="text" autocomplete="off" spellcheck="false" />' +
        '<div class="row">' +
        '<button class="btn" id="promptCancel">取消</button>' +
        '<button class="btn primary" id="promptOk">确定</button>' +
        '</div>';
      document.body.appendChild(dlg);
    }
    const input = dlg.querySelector('#promptInput');
    dlg.querySelector('#promptMsg').textContent = message;
    input.value = defaultValue;
    const done = (val) => { dlg.close(); resolve(val); };
    dlg.querySelector('#promptOk').onclick = () => done(input.value.trim());
    dlg.querySelector('#promptCancel').onclick = () => done(null);
    input.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); done(input.value.trim()); }
      else if (e.key === 'Escape') { e.preventDefault(); done(null); }
    };
    dlg.showModal();
    setTimeout(() => { input.focus(); input.select(); }, 50);
  });
}

function switchAccount(id) {
  if (id === activeAccountId) return;
  activeAccountId = id;
  columns = getAccount().columns;
  tagDefaultSlots();
  if (isElectron && window.electronAPI.setActivePartition) window.electronAPI.setActivePartition(partitionFor(id));
  saveColumns();
  render();
}
async function addAccountAndOpen() {
  const name = await promptDialog('新账号名称（会在新窗口打开，空白会话需登录一次）：', '账号 ' + (appConfig.accounts.length + 1));
  if (!name) return;
  const id = 'a' + Date.now();
  const acc = { id, name, columns: defaultCols() };
  appConfig.accounts.push(acc);
  if (isElectron && window.electronAPI.saveAccount) {
    window.electronAPI.saveAccount({ account: acc, theme: appConfig.theme, fitWindow: appConfig.fitWindow });
  }
  if (isElectron && window.electronAPI.openAccountWindow) window.electronAPI.openAccountWindow(id);
  else switchAccount(id);
}
function openCurrentInNewWindow() {
  if (isElectron && window.electronAPI.openAccountWindow) window.electronAPI.openAccountWindow(activeAccountId);
}
async function renameAccount() {
  const acc = getAccount();
  const name = await promptDialog('重命名当前账号：', acc.name);
  if (!name) return;
  acc.name = name; saveColumns();
}
function deleteAccount() {
  if (appConfig.accounts.length <= 1) { alert('至少保留一个账号'); return; }
  const acc = getAccount();
  if (!confirm(`删除账号「${acc.name}」？（该账号的列布局会清空，登录态仍保留在本地）`)) return;
  const id = acc.id;
  appConfig.accounts = appConfig.accounts.filter(a => a.id !== id);
  if (isElectron && window.electronAPI.deleteAccount) window.electronAPI.deleteAccount(id);
  activeAccountId = appConfig.accounts[0].id;
  columns = getAccount().columns;
  tagDefaultSlots();
  if (isElectron && window.electronAPI.setActivePartition) window.electronAPI.setActivePartition(partitionFor(activeAccountId));
  saveColumns(); render();
}

// ---- Popover menu (rail "more", column "more", layout picker) ----
// A transparent backdrop catches the outside click: clicks that land inside a
// <webview> never reach this document, so a document listener can't close it.
const MOTION_REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');
function cssMs(name) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return parseFloat(v) || 0;
}
// Close plays a short exit; a new menu opened meanwhile replaces it at once.
function closePopMenu() {
  const bd = document.getElementById('popBackdrop');
  if (!bd || bd.classList.contains('closing')) return;
  bd.classList.add('closing');
  bd.removeAttribute('id'); // the next open creates a fresh #popBackdrop
  setTimeout(() => bd.remove(), Math.max(cssMs('--dur-fade-2'), cssMs('--dur-move-2')) + 20);
}
function openPopMenu(anchor, items, side = 'right') {
  document.querySelectorAll('.pop-backdrop.closing').forEach((el) => el.remove());
  const prev = document.getElementById('popBackdrop');
  if (prev) prev.remove();
  const bd = document.createElement('div');
  bd.id = 'popBackdrop';
  bd.className = 'pop-backdrop';
  bd.addEventListener('mousedown', (e) => { if (e.target === bd) closePopMenu(); });
  const menu = document.createElement('div');
  menu.className = 'pop-menu';
  menu.setAttribute('role', 'menu');
  items.forEach((it) => {
    if (!it) return;
    if (it.sep) { const s = document.createElement('div'); s.className = 'pop-sep'; menu.appendChild(s); return; }
    if (it.header) { const h = document.createElement('div'); h.className = 'pop-head'; h.textContent = it.header; menu.appendChild(h); return; }
    const b = document.createElement('button');
    b.className = 'pop-item tap' + (it.danger ? ' danger' : '') + (it.active ? ' active' : '');
    b.setAttribute('role', 'menuitem');
    b.innerHTML = '<span class="pop-ico">' + (it.icon || '') + '</span><span class="pop-label"></span><span class="pop-check">' + (it.checked ? ICONS.check : '') + '</span>';
    b.querySelector('.pop-label').textContent = it.label;
    b.onclick = () => { closePopMenu(); if (anchor.isConnected) anchor.focus({ preventScroll: true }); if (it.onClick) it.onClick(); };
    menu.appendChild(b);
  });
  bd.appendChild(menu);
  document.body.appendChild(bd);
  const r = anchor.getBoundingClientRect();
  const mw = menu.offsetWidth, mh = menu.offsetHeight;
  let left, top;
  if (side === 'below') { left = r.right - mw; top = r.bottom + 6; }
  else { left = r.right + 10; top = r.bottom - mh; if (top < 8) top = r.top; }
  left = Math.max(8, Math.min(window.innerWidth - mw - 8, left));
  top = Math.max(8, Math.min(window.innerHeight - mh - 8, top));
  menu.style.left = left + 'px';
  menu.style.top = top + 'px';
  // Grow out of the anchor: origin is the corner nearest the button.
  const ox = side === 'below' ? 'right' : 'left';
  const oy = side === 'below' ? 'top' : (top + mh / 2 < r.top + r.height / 2 ? 'bottom' : 'top');
  menu.style.setProperty('--origin', ox + ' ' + oy);
  menu.tabIndex = -1;
  menu.focus({ preventScroll: true });
  menu.addEventListener('keydown', (e) => {
    const all = [...menu.querySelectorAll('.pop-item')];
    const at = all.indexOf(document.activeElement);
    const go = { ArrowDown: (at + 1) % all.length, ArrowUp: at <= 0 ? all.length - 1 : at - 1, Home: 0, End: all.length - 1 }[e.key];
    if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); closePopMenu(); if (anchor.isConnected) anchor.focus({ preventScroll: true }); }
    else if (go !== undefined) { e.preventDefault(); all[go].focus(); }
  });
}
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePopMenu(); });
window.addEventListener('blur', closePopMenu);

const MOD_KEY = /Mac/i.test(navigator.platform) ? '⌘' : 'Ctrl ';
function openRailMenu(anchor) {
  const items = [
    { label: '添加 X 列表', icon: ICONS.list, onClick: openListDialog },
    { label: '低电量模式', icon: ICONS.battery, checked: lowPowerMode, onClick: toggleLowPower },
    { label: '视频用 4K（更占内存）', icon: ICONS.video, checked: video4k, onClick: toggleVideo4k },
    { sep: true },
    { header: '字号 ' + Math.round(textScale * 100) + '%' },
    { label: '放大字号  ' + MOD_KEY + '+', icon: ICONS.plus, onClick: () => setTextScale(textScale + 0.1) },
    { label: '缩小字号  ' + MOD_KEY + '−', icon: ICONS.minus, onClick: () => setTextScale(textScale - 0.1) },
    { sep: true },
    { label: '默认打开设置', icon: ICONS.sliders, onClick: openDefaultColsDialog },
    { label: '当前列设为默认', icon: ICONS.pin, onClick: setCurAsDefaultAndNotify },
    { label: '恢复默认布局', icon: ICONS.reset, onClick: resetToDefaultLayout },
    { sep: true },
    { header: '账号' },
    ...appConfig.accounts.map(a => ({
      label: a.name, icon: ICONS.user, active: a.id === activeAccountId, checked: a.id === activeAccountId,
      onClick: () => switchAccount(a.id),
    })),
    { label: '新账号（新窗口）', icon: ICONS.plus, onClick: addAccountAndOpen },
    { label: '当前账号开新窗口', icon: ICONS.window, onClick: openCurrentInNewWindow },
    { label: '重命名当前账号', icon: ICONS.edit, onClick: renameAccount },
    { label: '删除当前账号', icon: ICONS.trash, danger: true, onClick: deleteAccount },
  ];
  openPopMenu(anchor, items, 'right');
}

function toggleLowPower() {
  lowPowerMode = !lowPowerMode;
  saveLowPowerPref();
  applyGuards();
  scheduleLifecycle(0);
  showToast(lowPowerMode ? '低电量模式已开：只保留可见列在线' : '低电量模式已关');
}

function toggleVideo4k() {
  video4k = !video4k;
  try { localStorage.setItem(VIDEO_4K_KEY, String(video4k)); } catch (_) {}
  // The choice is fixed when a page opens; reloading is left to the user, who
  // may be in the middle of a post.
  showToast(video4k ? '视频已放行 4K，重开列后生效' : '视频最高 1080p，重开列后生效', { label: '现在重开', onClick: () => {
    Promise.all([...deck.children].filter((w) => w.__wv && !w.hidden).map(async (w) => {
      const wv = w.__wv, r = await askPage(w);
      if (!r || r.busy || r.midway || isAudible(wv)) return 1;
      if (w.__wv === wv) unmountGuest(w);
      return 0;
    })).then((busy) => {
      scheduleLifecycle(0);
      const n = busy.reduce((a, b) => a + b, 0);
      if (n) showToast(`${n} 列正在写帖或播放，先没动`);
    });
  } });
}

function resetToDefaultLayout() {
  columns = defaultCols();
  getAccount().columns = columns;
  tagDefaultSlots();
  fitWidthsInto(columns, appConfig.fitCols || FIT_VISIBLE_COLUMNS);
  saveColumns();
  render();
  showToast('已恢复默认布局');
}

// ---- Theme ----
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const btn = document.getElementById('themeBtn');
  if (btn) {
    const changed = btn.dataset.theme && btn.dataset.theme !== theme;
    btn.dataset.theme = theme;
    btn.innerHTML = theme === 'dark' ? ICONS.sun : ICONS.moon;
    if (changed) btn.firstElementChild.classList.add('swap-in');
    btn.title = theme === 'dark' ? '切换浅色' : '切换深色';
    btn.setAttribute('aria-label', btn.title);
  }
  appConfig.theme = theme;
  saveColumns();
}

// ---- Left rail: one icon per column + utilities ----
function buildRail() {
  const bottom = document.getElementById('navBottom');
  bottom.innerHTML = '';

  // Hover reveals a number strip (2–6) beside the button; click a number to
  // split the window into that many equal columns. Clicking the button itself
  // re-equalizes at the current count.
  const refreshBtn = railBtn(ICONS.reload, '刷新全部列', () => {
    refreshAllColumns();
    const svg = refreshBtn.querySelector('svg');
    if (svg) { svg.classList.remove('spin-once'); void svg.getBoundingClientRect(); svg.classList.add('spin-once'); }
  });
  refreshBtn.id = 'refreshAllBtn';
  bottom.appendChild(refreshBtn);

  const fitWrap = document.createElement('div');
  fitWrap.className = 'fit-wrap';
  const layoutBtn = railBtn(ICONS.columns, '一屏几列', () => applyFitCols(appConfig.fitCols || FIT_VISIBLE_COLUMNS));
  layoutBtn.id = 'fitBtn';
  const strip = document.createElement('div');
  strip.className = 'fit-strip';
  strip.id = 'fitStrip';
  FIT_COLS_CHOICES.forEach((n) => {
    const b = document.createElement('button');
    b.className = 'fit-num tap';
    b.textContent = String(n);
    b.title = '一屏 ' + n + ' 列';
    b.setAttribute('aria-label', b.title);
    b.dataset.cols = String(n);
    b.onclick = (e) => {
      e.stopPropagation();
      applyFitCols(n);
      // Close right after choosing: keyboard users keep focus (Enter/Space
      // has detail 0), a mouse click drops it; .picked holds it shut until
      // the pointer leaves the button area.
      if (e.detail > 0) b.blur();
      fitWrap.classList.add('picked');
    };
    strip.appendChild(b);
  });
  const thumb = document.createElement('span');
  thumb.className = 'fit-thumb';
  strip.prepend(thumb);
  fitWrap.append(layoutBtn, strip);
  // Leaving straight into a column (a webview) may not deliver mouseleave to the
  // host, so any pointer movement on the host outside the picker also re-arms it.
  const unpick = () => fitWrap.classList.remove('picked');
  fitWrap.addEventListener('mouseleave', unpick);
  document.addEventListener('pointerover', (e) => {
    if (fitWrap.classList.contains('picked') && !fitWrap.contains(e.target)) unpick();
  }, { passive: true });
  window.addEventListener('blur', unpick);
  bottom.appendChild(fitWrap);

  const themeBtn = railBtn(ICONS.moon, '切换主题', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
  });
  themeBtn.id = 'themeBtn';
  bottom.appendChild(themeBtn);

  const moreBtn = railBtn(ICONS.more, '更多', () => openRailMenu(moreBtn));
  moreBtn.id = 'railMoreBtn';
  bottom.appendChild(moreBtn);

  applyTheme(appConfig.theme);
}

function railBtn(svg, tip, onClick) {
  const b = document.createElement('button');
  b.className = 'rail-btn tap';
  b.innerHTML = svg;
  b.title = tip;
  b.setAttribute('aria-label', tip);
  b.onclick = onClick;
  return b;
}

// Icon + short label for a column, derived from its URL (and title for lists).
function iconForCol(col) {
  const url = String(col.url || '');
  const title = String(col.title || '');
  if (/x\.com\/home\b/.test(url)) return ICONS.home;
  if (/\/bookmarks\b/.test(url)) return ICONS.bookmark;
  if (/\/notifications\b/.test(url)) return ICONS.bell;
  if (/\/messages\b/.test(url)) return ICONS.mail;
  if (/\/(search|explore)\b/.test(url)) return ICONS.search;
  if (/\/grok\b/.test(url) || /\bAI\b/i.test(title)) return ICONS.sparkles;
  if (/股|stock|market|\$/i.test(title)) return ICONS.trend;
  if (/游民|nomad|FIRE|退休/i.test(title)) return ICONS.palm;
  if (/\/lists\b/.test(url)) return ICONS.layers;
  return ICONS.user;
}
function fitWidthsInto(cols, n) {
  const width = window.XDeckLayout.computeFittedColumnWidth(deck.getBoundingClientRect().width, n, FIT_MIN_WIDTH);
  cols.forEach((col) => { col.width = width; });
}

// Equal-split the deck into n columns. While `fitted`, window resizes re-split;
// dragging a column edge by hand turns it off until the next fit.
let fitted = true;
function fitColumnsToViewport(cols) {
  const n = FIT_COLS_CHOICES.includes(cols) ? cols : (appConfig.fitCols || FIT_VISIBLE_COLUMNS);
  appConfig.fitCols = n;
  fitted = true;
  fitWidthsInto(columns, n);
  appConfig.fitWindow = false;
  saveColumns();
  updateColumnStyles();
}

function applyFitCols(n) {
  fitColumnsToViewport(n);
  refreshFitStrip();
}
function refreshFitStrip() {
  const cur = appConfig.fitCols || FIT_VISIBLE_COLUMNS;
  let idx = 0;
  document.querySelectorAll('#fitStrip .fit-num').forEach((el, i) => {
    const on = Number(el.dataset.cols) === cur;
    el.classList.toggle('active', on);
    if (on) idx = i;
  });
  const thumb = document.querySelector('#fitStrip .fit-thumb');
  if (thumb) thumb.style.transform = 'translateX(' + (idx * 34) + 'px)';
}

// ---- Column text size ----
// Ctrl/Cmd +/-/0 (or the rail menu) set textScale: the zoom factor of every
// column page. It is saved and identical on every display and column count.
// Small sizes push the page viewport past X's ~500px desktop breakpoint;
// columnCSS stretches the feed to full width so the column stays single-column.
const TEXT_SCALE_KEY = 'xdeck.textsize.v2';
const TEXT_SCALE_V1_KEY = 'xdeck.textscale.v1'; // old width-relative scale
const TEXT_SCALE_MIN = 0.5, TEXT_SCALE_MAX = 3.0;
let textScale = parseFloat(localStorage.getItem(TEXT_SCALE_KEY));
if (!Number.isFinite(textScale)) {
  textScale = window.XDeckLayout.migrateTextScale(parseFloat(localStorage.getItem(TEXT_SCALE_V1_KEY)));
  try { localStorage.setItem(TEXT_SCALE_KEY, String(textScale)); } catch (_) {}
}
textScale = Math.max(TEXT_SCALE_MIN, Math.min(TEXT_SCALE_MAX, textScale));
function saveTextScale() {
  try { localStorage.setItem(TEXT_SCALE_KEY, String(textScale)); } catch (_) {}
}
function setTextScale(next, announce = true) {
  textScale = Math.max(TEXT_SCALE_MIN, Math.min(TEXT_SCALE_MAX, Math.round(next * 10) / 10));
  saveTextScale();
  applyAllColumnZooms();
  if (announce) showToast('字号 ' + Math.round(textScale * 100) + '%');
}

function applyColumnZoom(wv, widthPx) {
  try {
    if (!wv || typeof wv.setZoomFactor !== 'function' || !wv.__domReady) return;
    const z = window.XDeckLayout.computeColumnZoom(widthPx, textScale);
    if (wv.__zoom === z) return;
    wv.__zoom = z;
    wv.setZoomFactor(z);
  } catch (err) {
    console.error('Error applying zoom to webview:', err);
  }
}

function applyAllColumnZooms() {
  document.querySelectorAll('.column').forEach(wrap => {
    const col = wrap.__col;
    applyColumnZoom(wrap.__wv, (col && col.width) || DEFAULT_WIDTH);
  });
}

// ---- Render columns ----
const deck = document.getElementById('deck');

function render() {
  onScreenObserver.disconnect();
  deck.innerHTML = '';
  columns.forEach((col) => deck.appendChild(buildColumn(col)));
  renderColNav();
  updateColumnStyles();
  measureOnScreen();
  scheduleLifecycle(0);
}

function updateColumnStyles() {
  syncDeckOrder();
  deck.querySelectorAll('.column').forEach((wrap) => {
    const col = wrap.__col; // DOM order != columns order (see syncDeckOrder)
    if (!col) return;
    wrap.style.flex = '0 0 auto';
    wrap.style.width = `${col.width || DEFAULT_WIDTH}px`;
    applyColumnZoom(wrap.__wv, col.width || DEFAULT_WIDTH);
  });
}

// ---- Column pages: load on sight, let go when forgotten (see lifecycle.js) ----
// A column without a page has no <webview> at all, so it costs nothing: no
// process memory, no requests, no timers. wrap.__s holds the facts per column.
let lifecycleTimer = null;
let lifecycleDue = Infinity;
let booted = false;
let hiddenAt = null;
let probeSeq = 0;
const probes = new Map(); // id -> callback

function newColumnState() {
  return {
    loaded: false, onScreen: false, wanted: false, leftAt: null, deep: false, holdUntil: 0,
    resumeUrl: null, resumed: false, touched: false, homeUrl: null, stopped: false, failures: 0, failCode: 0, retryTimer: null, retryMissed: false, mayRevive: Life.crashGuard(),
  };
}
// Run the planner after `delay` ms. An earlier pending run wins; "settling"
// runs (columns moving in and out during a scroll) push each other back.
function scheduleLifecycle(delay = 120, settle = false) {
  const due = performance.now() + delay; // stands still while the computer sleeps, like the timer itself
  if (lifecycleTimer && !settle && lifecycleDue <= due) return;
  clearTimeout(lifecycleTimer);
  lifecycleDue = due;
  lifecycleTimer = setTimeout(runLifecycle, delay);
}

function runLifecycle() {
  lifecycleTimer = null;
  const wraps = [...deck.children];
  const now = Date.now();
  const { load, release, nextCheck } = Life.plan(wraps.map((w) => w.__s), {
    now, hidden: booted && document.hidden, hiddenAt, lowPower: lowPowerMode,
  });
  // Left to right, a beat apart: X answers a burst of page loads with HTTP 429.
  load.sort((a, b) => columns.indexOf(wraps[a].__col) - columns.indexOf(wraps[b].__col));
  load.forEach((i, k) => mountGuest(wraps[i], k * 80));
  release.forEach((i) => tryRelease(wraps[i]));
  // A retry that came due while nobody was looking happens now.
  if (!document.hidden) {
    wraps.filter((w) => w.__s.retryMissed && w.__s.onScreen).forEach((w, k) => {
      w.__s.retryMissed = false;
      setTimeout(() => { if (w.isConnected && w.querySelector('.col-error')) refreshColumn(w, true); }, k * 600);
    });
  }
  booted = true;
  syncNav();
  if (nextCheck !== null) scheduleLifecycle(Math.min(nextCheck + 50, 2 ** 31 - 1));
}

function setOnScreen(wrap, on) {
  const s = wrap.__s;
  if (s.onScreen === on) return;
  s.onScreen = on;
  if (on) { s.leftAt = null; s.deep = false; s.holdUntil = 0; } else s.leftAt = Date.now();
  applyGuard(wrap);
}
const overlapIsVisible = (px) => px > 24;
const onScreenObserver = new IntersectionObserver((entries) => {
  entries.forEach((e) => { if (e.target.__s) setOnScreen(e.target, overlapIsVisible(e.intersectionRect.width)); });
  scheduleLifecycle(120, true);
}, { root: deck, threshold: Array.from({ length: 13 }, (_, i) => i / 100).concat(0.2) });
// Same question answered right now (launch, re-layout) instead of next frame.
function measureOnScreen() {
  const d = deck.getBoundingClientRect();
  [...deck.children].forEach((w) => {
    const r = w.getBoundingClientRect();
    setOnScreen(w, overlapIsVisible(Math.min(r.right, d.right) - Math.max(r.left, d.left)));
  });
}

// Ask the page whether the user would lose anything, then drop it.
function tryRelease(wrap) {
  const s = wrap.__s, wv = wrap.__wv;
  if (!wv || s.probing) return;
  // Showing an error: next to no memory, and its retry clock must go on.
  if (wrap.querySelector('.col-error')) { s.holdUntil = Date.now() + 5 * 60 * 1000; scheduleLifecycle(0); return; }
  s.probing = true;
  askPage(wrap).then((r) => {
    s.probing = false;
    if (wrap.__wv !== wv || !wrap.isConnected) return;
    if (s.onScreen && !document.hidden) return; // came back while we were asking
    if (!r || r.busy || isAudible(wv)) s.holdUntil = Date.now() + 5 * 60 * 1000; // in use, or no answer: ask again later
    else if ((r.y > Life.DEEP_SCROLL_PX || r.midway) && !s.deep) s.deep = true; // far into the feed or a video: gets the long limit
    else unmountGuest(wrap);
    scheduleLifecycle(0);
  });
}
const isAudible = (wv) => { try { return wv.isCurrentlyAudible(); } catch (_) { return false; } };
// -> { busy, y, midway }, or null when the page does not answer.
function askPage(wrap) {
  return new Promise((done) => {
    const id = ++probeSeq;
    const answer = (r) => { if (probes.delete(id)) { clearTimeout(timer); done(r); } };
    const timer = setTimeout(() => answer(null), 3000);
    probes.set(id, answer);
    try { wrap.__wv.send('xdeck-probe', id); } catch (_) { answer({ busy: false, y: 0 }); } // never became ready: nothing to lose
  });
}

// 0 = normal, 1 = nothing may start playing by itself.
function guardModeFor(wrap) {
  return lowPowerMode || document.hidden || !wrap.__s.onScreen ? 1 : 0;
}
function applyGuard(wrap) {
  const wv = wrap.__wv;
  if (!wv || !wv.__domReady) return;
  const mode = guardModeFor(wrap);
  if (wv.__guardMode === mode) return;
  try { wv.send('xdeck-guard', mode); wv.__guardMode = mode; } catch (_) {}
}
function applyGuards() { [...deck.children].forEach(applyGuard); }

function setLoading(wrap, on) { wrap.classList.toggle('loading', on); }

// A column that cannot show its page says so, and says what happens next.
function showColumnError(wrap, text, retryMs) {
  setLoading(wrap, false);
  let box = wrap.querySelector('.col-error');
  if (!box) {
    box = document.createElement('div');
    box.className = 'col-error';
    box.setAttribute('role', 'alert');
    const p = document.createElement('p');
    const b = document.createElement('button');
    b.className = 'btn';
    b.textContent = '重试';
    b.onclick = () => refreshColumn(wrap);
    box.append(p, b);
    wrap.append(box);
  }
  box.querySelector('p').textContent = text + (retryMs ? `，${Math.round(retryMs / 1000)} 秒后自动重试` : '');
}
function clearColumnError(wrap) {
  clearTimeout(wrap.__s.retryTimer);
  wrap.__s.retryTimer = null;
  wrap.__s.retryMissed = false;
  const box = wrap.querySelector('.col-error');
  if (box) box.remove();
}
function columnFailed(wrap, text, httpCode) {
  const s = wrap.__s;
  s.failures++;
  s.failCode = httpCode || 0;
  s.retryMissed = false;
  const wait = Life.retryDelay(s.failures, httpCode);
  clearTimeout(s.retryTimer);
  s.retryTimer = wait === null ? null : setTimeout(() => {
    s.retryTimer = null;
    if (!wrap.isConnected) return;
    if (s.onScreen && !document.hidden) refreshColumn(wrap, true); else s.retryMissed = true;
  }, wait);
  showColumnError(wrap, text, wait);
}

function unmountGuest(wrap) {
  const s = wrap.__s, wv = wrap.__wv;
  if (!wv) return;
  // Come back to the page the user had open in this column, not its front page.
  try { const u = wv.getURL(); if (/^https?:/.test(u)) s.resumeUrl = u; } catch (_) {}
  s.resumed = s.touched && s.resumeUrl !== s.homeUrl && s.resumeUrl !== wrap.__col.url;
  wrap.__wv = null;
  s.loaded = false; s.wanted = false; s.deep = false; s.holdUntil = 0; s.leftAt = null;
  wv.remove(); // destroys the guest page and frees its memory
  setLoading(wrap, false);
  wrap.__updateNavButtons();
}

function mountGuest(wrap, delay = 0) {
  const s = wrap.__s, col = wrap.__col;
  if (s.loaded || !col.url) return;
  s.loaded = true;
  s.wanted = false;
  if (!s.onScreen) s.leftAt = Date.now(); // loaded ahead of time: same clock as one that left
  clearColumnError(wrap);
  setLoading(wrap, true);
  const wv = wrap.__wv = document.createElement('webview');
  wv.setAttribute('partition', partitionFor(activeAccountId)); // this window's account session
  wv.setAttribute('allowpopups', 'true');
  if (video4k) wv.setAttribute('webpreferences', 'xdeck4k=yes');
  wv.setAttribute('preload', new URL('webview-preload.js', location.href).toString());
  const live = () => wrap.__wv === wv; // events of a page already let go are ignored

  wv.addEventListener('ipc-message', (e) => {
    if (e.channel === 'open-image' && e.args[0]) openLightbox(e.args[0]);
    else if (e.channel === 'xdeck-back') wrap.__back();
    else if (e.channel === 'xdeck-active') {
      setActiveCol(col);
      // Where the column's address led (/b may turn into /b/home) before the user went anywhere.
      if (!s.touched) { s.touched = true; try { s.homeUrl = wv.getURL(); } catch (_) {} }
    }
    else if (e.channel === 'xdeck-probe' && e.args[0] && probes.has(e.args[0].id)) probes.get(e.args[0].id)(e.args[0]);
  });
  // HTML5 fullscreen (video expand button): a webview only fullscreens within
  // its own bounds, so promote it to cover the whole window for the duration.
  wv.addEventListener('enter-html-full-screen', () => wv.classList.add('wv-fullscreen'));
  wv.addEventListener('leave-html-full-screen', () => wv.classList.remove('wv-fullscreen'));
  wv.addEventListener('dom-ready', () => {
    if (!live()) return;
    wv.insertCSS(columnCSS(navHiddenFor(col))).catch(() => {});
    wv.__domReady = true;
    wv.__zoom = undefined;      // new document: zoom + guard must be re-applied
    wv.__guardMode = undefined;
    applyColumnZoom(wv, col.width || DEFAULT_WIDTH);
    applyGuard(wrap);
    wrap.__updateNavButtons();
    if (focusWhenReady === col) {
      focusWhenReady = null;
      const at = document.activeElement;
      if (activeCol === col && (at === document.body || (at && at.closest('.colnav-item')))) wv.focus();
    }
  });
  wv.addEventListener('did-stop-loading', () => { if (live()) setLoading(wrap, false); });
  wv.addEventListener('did-navigate', (e) => {
    if (!live()) return;
    const code = e.httpResponseCode;
    if (code === 429) columnFailed(wrap, 'X 暂时限流', 429);
    else if (code >= 500) columnFailed(wrap, `X 服务器出错（${code}）`, code);
    else { s.failures = 0; clearColumnError(wrap); }
  });
  wv.addEventListener('did-fail-load', (e) => {
    if (!live() || !e.isMainFrame || e.errorCode === -3) return; // -3: replaced by a newer navigation
    columnFailed(wrap, navigator.onLine ? '页面没打开' : '网络断了');
  });
  wv.addEventListener('render-process-gone', () => {
    if (!live()) return;
    unmountGuest(wrap);
    if (s.mayRevive(Date.now())) { s.wanted = s.onScreen; scheduleLifecycle(500); }
    else { s.stopped = true; showColumnError(wrap, '这一列反复崩溃'); }
  });

  // In-column navigation (clicking tweets, profiles, lists, etc.) is browsing
  // and must NOT overwrite the column's defined URL.
  const syncState = () => {
    if (!live()) return;
    wrap.__updateNavButtons();
    // Auto-name only if title was not manually set or empty
    if (col.manualTitle || col.title || !/^https?:/.test(wv.getURL() || '')) return;
    const t = cleanPageTitle(wv.getTitle());
    if (t) setColumnTitle(col, t, false);
  };
  wv.addEventListener('did-navigate', syncState);
  wv.addEventListener('did-navigate-in-page', syncState);
  wv.addEventListener('page-title-updated', syncState);

  setTimeout(() => {
    if (!live() || !wrap.isConnected) return;
    if (!s.resumeUrl) s.resumed = s.touched = false;
    wv.setAttribute('src', s.resumeUrl || col.url); // read late: may have been edited while queued
    s.resumeUrl = null;
    wrap.insertBefore(wv, wrap.querySelector('.resizer'));
  }, delay);
}
// "(3) Home / X" -> "Home"
function cleanPageTitle(t) {
  return (t || '').replace(/^\(\d+\+?\)\s*/, '').replace(/\s*[\/|]\s*X\s*$/i, '').trim();
}

function refreshColumn(wrap, auto = false) {
  const s = wrap.__s, wv = wrap.__wv;
  if (!auto) { s.failures = 0; s.stopped = false; }
  if (!wv) { s.wanted = true; scheduleLifecycle(0); return; }
  const failed = !!wrap.querySelector('.col-error');
  clearColumnError(wrap);
  setLoading(wrap, true);
  try {
    if (failed) wv.loadURL(wv.getURL() || wrap.__col.url).catch(() => {}); // reload() of a failed first load does nothing
    else wv.reload();
  } catch (_) { /* still attaching: it is loading already */ }
}
// Reload what is on screen; drop what is not, so it comes back fresh when seen.
function refreshAllColumns() {
  let k = 0;
  [...deck.children].sort((a, b) => columns.indexOf(a.__col) - columns.indexOf(b.__col)).forEach((wrap) => {
    if (wrap.__s.onScreen) setTimeout(() => { if (wrap.isConnected) refreshColumn(wrap); }, 120 * k++);
    else if (wrap.__s.loaded && !wrap.hidden) { wrap.__s.deep = true; tryRelease(wrap); }
  });
}

function buildColumn(col) {
  const wrap = document.createElement('div');
  wrap.className = 'column';
  wrap.__col = col; // lets the sidebar map a column object back to its DOM node
  wrap.__wv = null;
  wrap.__s = newColumnState();
  wrap.addEventListener('mousedown', () => setActiveCol(col), true);
  wrap.addEventListener('focus', () => setActiveCol(col), true); // the keyboard went into the page

  wrap.style.flex = '0 0 auto';
  wrap.style.width = (col.width || DEFAULT_WIDTH) + 'px';

  const head = document.createElement('div');
  head.className = 'col-head';

  const dot = document.createElement('span');
  dot.className = 'dot';
  dot.innerHTML = iconForCol(col);

  const title = document.createElement('span');
  title.className = 'title';
  title.textContent = col.title || col.url;
  title.title = '双击重命名';
  attachHeadRename(title, col); // double-click to rename (synced with the sidebar)

  // Back/forward appear only when there is history; refresh + more stay.
  const secondary = document.createElement('span');
  secondary.className = 'secondary';
  // Every webview method throws until the page is attached and ready.
  const ask = (fn) => { try { return !!(wrap.__wv && wrap.__wv[fn]()); } catch (_) { return false; } };
  // A page that was let go and reopened has no history: back means the column's own page.
  wrap.__back = () => { if (ask('canGoBack')) wrap.__wv.goBack(); else if (wrap.__s.resumed) goColumnHome(wrap); };
  const backBtn = mkBtn(ICONS.back, '后退', () => wrap.__back());
  const fwdBtn = mkBtn(ICONS.forward, '前进', () => { if (ask('canGoForward')) wrap.__wv.goForward(); });
  wrap.__updateNavButtons = () => {
    backBtn.hidden = !(wrap.__wv && (ask('canGoBack') || wrap.__s.resumed));
    fwdBtn.hidden = !ask('canGoForward');
  };
  wrap.__updateNavButtons();
  secondary.append(backBtn, fwdBtn);

  const moreBtn = mkBtn(ICONS.more, '更多', () => {
    const i = columns.indexOf(col);
    openPopMenu(moreBtn, [
      { label: '显示 X 导航栏', icon: ICONS.nav, checked: !navHiddenFor(col), onClick: () => {
        col.hideNav = !navHiddenFor(col);
        saveColumns();
        refreshColumn(wrap);
      } },
      { label: '回到本列首页', icon: ICONS.home, onClick: () => goColumnHome(wrap) },
      { sep: true },
      i > 0 ? { label: '左移', icon: ICONS.left, onClick: () => move(col, -1) } : null,
      i < columns.length - 1 ? { label: '右移', icon: ICONS.right, onClick: () => move(col, 1) } : null,
      { label: '编辑', icon: ICONS.edit, onClick: () => openDialog(columns.indexOf(col)) },
      { label: '删除', icon: ICONS.trash, danger: true, onClick: () => removeCol(col) },
    ], 'below');
  });
  const reloadBtn = mkBtn(ICONS.reload, '刷新', () => refreshColumn(wrap));
  reloadBtn.classList.add('col-reload');
  head.append(dot, title, secondary, reloadBtn, moreBtn);

  const resizer = document.createElement('div');
  resizer.className = 'resizer';
  attachResize(resizer, wrap, col);

  wrap.append(head, resizer);
  onScreenObserver.observe(wrap);
  return wrap;
}
function goColumnHome(wrap) {
  wrap.__s.resumeUrl = null;
  wrap.__s.resumed = wrap.__s.touched = false;
  if (!wrap.__wv) { if (wrap.__s.onScreen) refreshColumn(wrap); return; }
  clearColumnError(wrap);
  try { wrap.__wv.loadURL(wrap.__col.url).catch(() => {}); } catch (_) {}
}

function mkBtn(svg, tip, onClick) {
  const b = document.createElement('button');
  b.className = 'icon-btn tap';
  b.innerHTML = svg;
  b.title = tip;
  b.setAttribute('aria-label', tip);
  b.onclick = onClick;
  return b;
}

// ---- Drag to resize ----
function attachResize(handle, wrap, col) {
  handle.addEventListener('mousedown', (e) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = wrap.getBoundingClientRect().width;
    document.body.classList.add('resizing');

    const wv = wrap.__wv;
    const onMove = (ev) => {
      let w = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, startW + (ev.clientX - startX)));
      wrap.style.width = w + 'px';
      applyColumnZoom(wv, w);
    };
    const onUp = () => {
      document.body.classList.remove('resizing');
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      col.width = Math.round(wrap.getBoundingClientRect().width);
      applyColumnZoom(wv, col.width);
      fitted = false;
      saveColumns();
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  });
}

// ---- Reorder / remove / add ----
const UNDO_MS = 6000;
function move(col, dir) {
  const idx = columns.indexOf(col);
  const j = idx + dir;
  if (j < 0 || j >= columns.length) return;
  [columns[idx], columns[j]] = [columns[j], columns[idx]];
  syncDefaultOrder();
  saveColumns();
  reorderDeck();
  reorderNavTiles();
}
// Add/remove touch only the affected column. A full render() would tear
// down and reload every webview (4 X pages) for a one-column change.
function removeCol(col) {
  const i = columns.indexOf(col);
  if (i < 0) return;
  columns.splice(i, 1);
  const wrap = wrapForCol(col);
  // Only hidden at first, so that undo brings back the very same page. Then gone.
  if (wrap) {
    wrap.hidden = true;
    wrap.__s.wanted = false;
    try { if (wrap.__wv) wrap.__wv.setAudioMuted(true); } catch (_) {}
    wrap.__purge = setTimeout(() => { onScreenObserver.unobserve(wrap); clearTimeout(wrap.__s.retryTimer); wrap.remove(); }, UNDO_MS + 1000);
  }
  syncDeckOrder();
  saveColumns();
  renderColNav();
  const account = activeAccountId;
  showToast(`已删除「${col.title || col.url}」`, { label: '撤销', onClick: () => {
    if (account !== activeAccountId || columns.includes(col)) return;
    insertColumn(col, Math.min(i, columns.length));
  } });
  // Deleted from the keyboard: stay in the rail instead of losing the focus.
  // After the menu has closed, which hands the focus back to the deleted column.
  setTimeout(() => {
    const at = document.activeElement, next = navItems.get(columns[Math.min(i, columns.length - 1)]);
    if (next && (at === document.body || (wrap && wrap.contains(at)))) next.el.focus();
  }, 0);
}
function insertColumn(col, at) {
  columns.splice(at, 0, col);
  const old = wrapForCol(col); // being undeleted
  if (old) {
    clearTimeout(old.__purge);
    old.hidden = false;
    try { if (old.__wv) old.__wv.setAudioMuted(false); } catch (_) {}
  } else deck.appendChild(buildColumn(col)); // CSS order puts it in place, see syncDeckOrder
  if (fitted) fitWidthsInto(columns, appConfig.fitCols || FIT_VISIBLE_COLUMNS);
  saveColumns();
  renderColNav();
  updateColumnStyles();
  jumpToColumn(col);
}
function addColumn(col) {
  const c = { width: DEFAULT_WIDTH, ...col };
  if (fitted) {
    const others = columns[0];
    c.width = (others && others.width) || c.width;
  }
  insertColumn(c, columns.length);
}

// ---- Column sidebar (list: click to jump, double-click rename, drag reorder) ----
const navListEl = document.getElementById('navList');
const navItems = new Map(); // col(object) -> { el, dot, label }
let activeCol = null;

// Map a column object to its live .column wrapper. Tagged in buildColumn so the
// mapping survives reordering (columns have no stable id).
function wrapForCol(col) {
  for (const child of deck.children) if (child.__col === col) return child;
  return null;
}

// One source of truth for a column's name so the header and the sidebar never
// drift. `manual=true` locks it so auto-naming (syncState) won't overwrite it.
function setColumnTitle(col, title, manual) {
  col.title = title;
  if (manual) col.manualTitle = true;
  const wrap = wrapForCol(col);
  if (wrap) { const t = wrap.querySelector('.col-head .title'); if (t && t.textContent !== title) t.textContent = title; }
  const nav = navItems.get(col);
  if (nav) { nav.el.title = title; nav.dot.innerHTML = iconForCol(col); }
  if (wrap) { const d = wrap.querySelector('.col-head .dot'); if (d) d.innerHTML = iconForCol(col); }
  saveColumns();
}

function navIndicator() {
  let el = document.getElementById('navIndicator');
  if (!el) {
    el = document.createElement('span');
    el.id = 'navIndicator';
    el.classList.add('instant'); // first placement must not slide in from the top
    navListEl.prepend(el);
  }
  return el;
}

// FLIP: elements that changed position animate from where they were (First)
// to where they are (Last) via transform only. Reading rects that include an
// in-flight transform makes a re-trigger continue from the current spot.
function flipFrom(firstTops, entries) {
  if (MOTION_REDUCED.matches) return;
  // all reads first (one layout), then all writes, then one reflow
  const moves = [];
  entries.forEach(([key, el]) => {
    const before = firstTops.get(key);
    if (before === undefined) return;
    const dy = before - el.getBoundingClientRect().top;
    if (dy) moves.push([el, dy]);
  });
  if (!moves.length) return;
  moves.forEach(([el, dy]) => { el.style.transition = 'none'; el.style.transform = 'translateY(' + dy + 'px)'; });
  navListEl.getBoundingClientRect();
  moves.forEach(([el]) => { el.style.transition = 'transform var(--dur-move-3) var(--ease-spring)'; el.style.transform = ''; });
}
// Reorder the existing rail tiles to match `columns` (no rebuild), animated.
function reorderNavTiles() {
  const firstTops = new Map();
  navItems.forEach((n, c) => firstTops.set(c, n.el.getBoundingClientRect().top));
  const add = navListEl.querySelector('.cn-add');
  columns.forEach((c, i) => {
    const n = navItems.get(c);
    if (!n) return;
    navListEl.insertBefore(n.el, add);
    n.el.title = (c.title || c.url) + (i < 9 ? '  ⌘' + (i + 1) : '');
  });
  flipFrom(firstTops, [...navItems].map(([c, n]) => [c, n.el]));
  syncNav();
}
// Columns are reordered visually with CSS `order`, never by moving nodes:
// re-inserting a <webview> into the DOM reloads its X page.
function syncDeckOrder() {
  for (const child of deck.children) {
    const i = columns.indexOf(child.__col);
    if (i >= 0) child.style.order = String(i);
  }
}
function reorderDeck() { syncDeckOrder(); }

function renderColNav() {
  if (!navListEl) return;
  if (activeCol && !columns.includes(activeCol)) activeCol = null;
  const firstTops = new Map();
  navItems.forEach((n, c) => firstTops.set(c, n.el.getBoundingClientRect().top));
  navItems.clear();
  const ind = navIndicator();
  navListEl.querySelectorAll('.colnav-item, .cn-add').forEach((el) => el.remove());
  columns.forEach((col, i) => {
    const item = document.createElement('div');
    item.className = 'colnav-item';
    item.setAttribute('role', 'tab');
    item.tabIndex = 0;
    item.addEventListener('keydown', (e) => onTileKey(e, col));
    // Resting on an icon usually ends in a click: start loading that column.
    let rest = null;
    // (a move, not an enter: the rail is rebuilt under a resting mouse too)
    item.addEventListener('pointermove', () => { if (!rest) rest = setTimeout(() => wantColumn(col), 120); });
    item.addEventListener('pointerleave', () => { clearTimeout(rest); rest = null; });
    const name = col.title || col.url;
    item.title = name + (i < 9 ? '  ⌘' + (i + 1) : '');
    item.setAttribute('aria-label', name);
    const dot = document.createElement('span'); dot.className = 'cn-icon tap';
    dot.innerHTML = iconForCol(col);
    item.append(dot);
    attachNavReorder(item, col);
    navListEl.appendChild(item);
    navItems.set(col, { el: item, dot });
  });
  const add = document.createElement('button');
  add.className = 'cn-add tap';
  add.innerHTML = ICONS.plus;
  add.title = '添加列';
  add.setAttribute('aria-label', '添加列');
  add.onclick = () => openDialog();
  navListEl.appendChild(add);
  if (firstTops.size) flipFrom(firstTops, [...navItems].map(([c, n]) => [c, n.el]));
  syncNav();
  if (ind.classList.contains('instant')) requestAnimationFrame(() => ind.classList.remove('instant'));
}

// Enter/Space opens, arrows move, Alt+arrows reorder.
function onTileKey(e, col) {
  const i = columns.indexOf(col);
  const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); jumpToColumn(col); return; }
  if (!step || e.metaKey || e.ctrlKey) return;
  e.preventDefault();
  if (e.altKey) move(col, step);
  const target = navItems.get(e.altKey ? col : columns[i + step]);
  if (target) target.el.focus();
}

function syncNav() {
  let activeEl = null;
  navItems.forEach((nav, col) => {
    const wrap = wrapForCol(col);
    const on = col === activeCol;
    if (on) activeEl = nav.el;
    if (nav.el.classList.contains('active') !== on) nav.el.classList.toggle('active', on);
    if (nav.el.getAttribute('aria-selected') !== String(on)) nav.el.setAttribute('aria-selected', String(on));
    const sus = !!(lowPowerMode && wrap && !wrap.__s.loaded);
    if (nav.el.classList.contains('suspended') !== sus) nav.el.classList.toggle('suspended', sus);
  });
  const ind = document.getElementById('navIndicator');
  if (!ind) return;
  ind.classList.toggle('on', !!activeEl);
  // offsetTop is layout position (ignores an in-flight FLIP transform), so the
  // pill targets the tile's final slot and springs there alongside it.
  if (activeEl) ind.style.transform = 'translateY(' + activeEl.offsetTop + 'px)';
}
function setActiveCol(col) { if (activeCol !== col) { activeCol = col; syncNav(); } }

let focusWhenReady = null; // column jumped to whose page was still loading

// Start loading a column before it is on screen.
function wantColumn(col) {
  const wrap = wrapForCol(col);
  if (!wrap || wrap.__s.loaded) return;
  wrap.__s.wanted = true;
  scheduleLifecycle(0);
}
function jumpToColumn(col) {
  const wrap = wrapForCol(col);
  if (!wrap) return;
  setActiveCol(col);
  wrap.scrollIntoView({ behavior: MOTION_REDUCED.matches ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
  wrap.classList.remove('flash');
  void wrap.offsetWidth; // restart the animation on repeated clicks
  wrap.classList.add('flash');
  clearTimeout(wrap.__flashT);
  wrap.__flashT = setTimeout(() => wrap.classList.remove('flash'), cssMs('--dur-flash') + 50);
  wantColumn(col);
  focusWhenReady = null;
  if (wrap.__wv && wrap.__wv.__domReady) { try { wrap.__wv.focus(); } catch (_) {} return; }
  // Not there yet: keys must not keep going to the page that is scrolling away.
  focusWhenReady = col;
  const at = document.activeElement;
  if (at && at.tagName === 'WEBVIEW') at.blur();
}

// Shared inline-rename used by both the header title and the sidebar label.
function startInlineRename(el, col, restoreText) {
  el.contentEditable = 'true'; el.spellcheck = false; el.focus();
  const range = document.createRange(); range.selectNodeContents(el);
  const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
  let cancelled = false;
  const onKey = (ev) => {
    ev.stopPropagation();
    if (ev.isComposing) return; // Enter / Esc belong to the input method
    if (ev.key === 'Enter') { ev.preventDefault(); el.blur(); }
    else if (ev.key === 'Escape') { ev.preventDefault(); cancelled = true; el.blur(); }
  };
  el.addEventListener('keydown', onKey);
  el.addEventListener('blur', () => {
    el.removeEventListener('keydown', onKey);
    el.contentEditable = 'false';
    window.getSelection().removeAllRanges();
    const v = el.textContent.trim();
    if (!cancelled && v) setColumnTitle(col, v, true); // manual rename → locks auto-naming
    else el.textContent = restoreText();
  }, { once: true });
}
function attachHeadRename(titleEl, col) {
  titleEl.addEventListener('dblclick', (e) => {
    e.preventDefault(); e.stopPropagation();
    startInlineRename(titleEl, col, () => col.title || col.url);
  });
}

// Drag a sidebar entry to reorder; the deck columns reflow to match live (no
// reload). Below the move threshold it's a plain click → jump to that column.
// The pointer is captured on the rail list (tiles themselves get re-inserted
// while reordering, which would drop a capture held by a tile), so the drag
// keeps tracking over the X columns and always gets its pointerup. Esc, window
// blur or a lost capture cancel it and put the original order back.
let endActiveDrag = null;
function attachNavReorder(item, col) {
  item.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    if (endActiveDrag) endActiveDrag(false);
    e.preventDefault();
    const pid = e.pointerId;
    const startX = e.clientX, startY = e.clientY;
    const startOrder = columns.slice();
    let dragging = false;
    try { navListEl.setPointerCapture(pid); } catch (_) {}
    const onMove = (ev) => {
      if (ev.pointerId !== pid) return;
      if (!dragging) {
        if (Math.abs(ev.clientX - startX) < 4 && Math.abs(ev.clientY - startY) < 4) return;
        dragging = true; document.body.classList.add('reordering');
      }
      // Hit-test against layout slots (offsetTop ignores the FLIP transform).
      // elementFromPoint saw a just-swapped tile still sliding through its old
      // spot under the pointer and swapped it straight back.
      const lr = navListEl.getBoundingClientRect();
      if (ev.clientX < lr.left || ev.clientX > lr.right) return;
      const y = ev.clientY - lr.top + navListEl.scrollTop;
      let overCol = null;
      navItems.forEach((n, c) => { const t = n.el.offsetTop; if (y >= t && y < t + n.el.offsetHeight) overCol = c; });
      if (!overCol || overCol === col) return;
      const from = columns.indexOf(col), to = columns.indexOf(overCol);
      if (from < 0 || to < 0 || from === to) return;
      columns.splice(from, 1); columns.splice(to, 0, col);
      reorderDeck(); // CSS order only — live webviews stay put
      reorderNavTiles();
      const fresh = navItems.get(col);
      if (fresh) fresh.el.classList.add('cn-dragging');
    };
    const finish = (commit) => {
      endActiveDrag = null;
      navListEl.removeEventListener('pointermove', onMove);
      navListEl.removeEventListener('pointerup', onUp);
      navListEl.removeEventListener('pointercancel', onCancel);
      navListEl.removeEventListener('lostpointercapture', onCancel);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('blur', onCancel);
      try { if (navListEl.hasPointerCapture(pid)) navListEl.releasePointerCapture(pid); } catch (_) {}
      document.body.classList.remove('reordering');
      const fresh = navItems.get(col);
      if (fresh) fresh.el.classList.remove('cn-dragging');
      if (!dragging) return;
      if (commit) { syncDefaultOrder(); saveColumns(); return; }
      const live = new Set(columns);
      columns.splice(0, columns.length, ...startOrder.filter(c => live.has(c)));
      reorderDeck(); reorderNavTiles();
    };
    const onUp = (ev) => {
      if (ev.pointerId !== pid) return;
      const wasDrag = dragging;
      finish(true);
      if (!wasDrag) jumpToColumn(col); // it was a click, not a drag
    };
    const onCancel = () => finish(false);
    const onKey = (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); finish(false); } };
    endActiveDrag = finish;
    navListEl.addEventListener('pointermove', onMove);
    navListEl.addEventListener('pointerup', onUp);
    navListEl.addEventListener('pointercancel', onCancel);
    navListEl.addEventListener('lostpointercapture', onCancel);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('blur', onCancel);
  });
}

// ---- Fullscreen image lightbox (escapes the column width) ----
// Tweet photos arrive as name=small/medium thumbnails; ask for the original.
function hiResImageURL(src) {
  try {
    const u = new URL(src);
    if (u.hostname === 'pbs.twimg.com') u.searchParams.set('name', 'orig');
    return u.toString();
  } catch (_) { return src; }
}

let lightboxEl = null;
function ensureLightbox() {
  if (lightboxEl) return lightboxEl;
  lightboxEl = document.createElement('div');
  lightboxEl.id = 'lightbox';
  lightboxEl.tabIndex = -1; // focusable, so Esc works even after clicking in a webview
  lightboxEl.innerHTML = '<img alt="" /><button class="lb-close tap" title="关闭 (Esc)" aria-label="关闭">' + ICONS.close + '</button>';
  document.body.appendChild(lightboxEl);
  const img = lightboxEl.querySelector('img');
  lightboxEl.addEventListener('click', (e) => {
    if (e.target === img) lightboxEl.classList.toggle('zoomed'); // 点图片放大到原始尺寸
    else closeLightbox();
  });
  lightboxEl.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); closeLightbox(); }
  });
  return lightboxEl;
}
function openLightbox(src) {
  const lb = ensureLightbox();
  clearTimeout(lb.__t);
  if (!lb.classList.contains('open')) lb.__from = document.activeElement;
  const img = lb.querySelector('img');
  const full = hiResImageURL(src);
  img.src = src;
  if (full !== src) {
    const hi = new Image();
    hi.onload = () => { if (lb.classList.contains('open') && img.src === src) img.src = full; };
    hi.src = full;
  }
  lb.classList.add('open');
  lb.classList.remove('zoomed');
  lb.focus();
}
function closeLightbox() {
  if (!lightboxEl) return;
  const at = document.activeElement; // elsewhere by now (jumped to another column): leave it there
  if (lightboxEl.classList.contains('open') && lightboxEl.__from && lightboxEl.__from.isConnected && (at === document.body || lightboxEl.contains(at) || at === lightboxEl.__from)) lightboxEl.__from.focus({ preventScroll: true });
  lightboxEl.classList.remove('open', 'zoomed');
  clearTimeout(lightboxEl.__t);
  lightboxEl.__t = setTimeout(() => {
    if (!lightboxEl.classList.contains('open')) lightboxEl.querySelector('img').removeAttribute('src');
  }, cssMs('--dur-fade-3') + 30);
}
// Right-click "全屏查看图片" in any column lands here via the main process.
if (isElectron && window.electronAPI.onOpenImage) {
  window.electronAPI.onOpenImage(openLightbox);
}

// ---- Add / edit dialog ----
const dlg = document.getElementById('colDialog');
const presetSel = document.getElementById('presetSel');
const titleInput = document.getElementById('titleInput');
const urlInput = document.getElementById('urlInput');
const dlgTitle = document.getElementById('dlgTitle');
const useCurrentUrlBtn = document.getElementById('useCurrentUrlBtn');
let editIndex = null;

presetSel.onchange = () => {
  if (presetSel.value) {
    urlInput.value = presetSel.value;
    const text = presetSel.options[presetSel.selectedIndex].text;
    titleInput.value = text.split(/[\s\/]/)[0];
  }
};
function openDialog(idx) {
  editIndex = (typeof idx === 'number') ? idx : null;
  dlgTitle.textContent = editIndex === null ? '添加列' : '编辑列';
  presetSel.value = '';
  titleInput.value = editIndex === null ? '' : (columns[editIndex].title || '');
  urlInput.value = editIndex === null ? '' : (columns[editIndex].url || '');

  if (useCurrentUrlBtn) {
    if (editIndex !== null) {
      const wrap = wrapForCol(columns[editIndex]);
      const wv = wrap ? wrap.__wv : null;
      // getURL throws until the webview is dom-ready (queued or suspended column)
      let curUrl = null;
      try { curUrl = wv && wv.__domReady ? wv.getURL() : null; } catch (_) {}
      if (curUrl && /^https?:/.test(curUrl) && curUrl !== columns[editIndex].url) {
        useCurrentUrlBtn.style.display = 'inline-flex';
        useCurrentUrlBtn.onclick = () => {
          urlInput.value = curUrl;
          const curTitle = cleanPageTitle(wv.getTitle());
          if (curTitle && !titleInput.value) titleInput.value = curTitle;
        };
      } else {
        useCurrentUrlBtn.style.display = 'none';
      }
    } else {
      useCurrentUrlBtn.style.display = 'none';
    }
  }
  dlg.showModal();
}
document.getElementById('dlgCancel').onclick = () => dlg.close();
document.getElementById('dlgSave').onclick = () => {
  let url = urlInput.value.trim();
  if (!url) return;
  if (!/^https?:\/\//.test(url)) url = 'https://' + url;
  const title = titleInput.value.trim() || url;
  if (editIndex === null) addColumn({ title, url, manualTitle: true });
  else {
    // Mutate in place (the DOM keeps a ref to this object) and reload only
    // this column if its URL changed.
    const col = columns[editIndex];
    const urlChanged = col.url !== url;
    col.url = url;
    setColumnTitle(col, title, true);
    const wrap = wrapForCol(col);
    if (wrap && urlChanged) goColumnHome(wrap);
  }
  dlg.close();
};

// ---- Add X List dialog ----
const listDlg = document.getElementById('listDialog');
const listInput = document.getElementById('listInput');
const listTitleInput = document.getElementById('listTitleInput');
function openListDialog() { listInput.value = ''; listTitleInput.value = ''; listDlg.showModal(); }
document.getElementById('listCancel').onclick = () => listDlg.close();
document.getElementById('openListsBtn').onclick = () => {
  addColumn({ title: '我的列表', url: 'https://x.com/i/lists' });
  listDlg.close();
};
document.getElementById('listSave').onclick = () => {
  let v = listInput.value.trim();
  if (!v) return;
  let url;
  const m = v.match(/lists\/(\d+)/);
  if (m) url = `https://x.com/i/lists/${m[1]}`;
  else if (/^\d+$/.test(v)) url = `https://x.com/i/lists/${v}`;
  else if (/^https?:\/\//.test(v)) url = v;
  else url = 'https://x.com/i/lists/' + v;
  addColumn({ title: listTitleInput.value.trim() || 'X 列表', url });
  listDlg.close();
};

// Enter in a dialog's text field = its primary button. An Enter that confirms a
// pinyin candidate is not a submit.
[[dlg, 'dlgSave'], [listDlg, 'listSave']].forEach(([d, save]) => {
  d.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing || e.target.tagName !== 'INPUT') return;
    e.preventDefault();
    document.getElementById(save).click();
  });
});

// ---- Default Columns Management (每次默认打开的列设置) ----
const defaultColsDlg = document.getElementById('defaultColsDialog');
const defaultColsListEl = document.getElementById('defaultColsList');

const DEFAULT_PRESETS = [
  { text: '— 快速填入预设 —', url: '', title: '' },
  { text: '主页 Home', url: 'https://x.com/home', title: '主页' },
  { text: 'AI 关注列表', url: 'https://x.com/i/lists/2062302318897611056', title: 'AI' },
  { text: '美股关注列表', url: 'https://x.com/i/lists/2059566674173743297', title: '美股' },
  { text: '收藏 / 书签 Bookmarks', url: 'https://x.com/i/bookmarks', title: '书签' },
  { text: '搜索 Search', url: 'https://x.com/explore', title: '搜索' },
  { text: '数字游民列表', url: 'https://x.com/i/lists/2129474075710091447', title: '数字游民' },
  { text: '通知 Notifications', url: 'https://x.com/notifications', title: '通知' },
  { text: '私信 Messages', url: 'https://x.com/messages', title: '私信' },
  { text: '我的列表 Lists', url: 'https://x.com/i/lists', title: '我的列表' },
  { text: '搜索: NVDA', url: 'https://x.com/search?q=NVDA%20OR%20Nvidia&f=live', title: 'NVDA' },
  { text: '搜索: $SPY/$QQQ', url: 'https://x.com/search?q=%24SPY%20OR%20%24QQQ&f=live', title: '$SPY/$QQQ' },
  { text: '新闻 News', url: 'https://x.com/explore/tabs/news', title: '新闻' },
];

function renderDefaultColsRows(items) {
  if (!defaultColsListEl) return;
  defaultColsListEl.innerHTML = '';
  items.forEach((item, idx) => {
    const row = document.createElement('div');
    row.className = 'default-col-row';

    const num = document.createElement('span');
    num.className = 'default-col-num';
    num.textContent = String(idx + 1);

    const fields = document.createElement('div');
    fields.className = 'default-col-fields';

    const inputs = document.createElement('div');
    inputs.className = 'default-col-inputs';

    const titleInp = document.createElement('input');
    titleInp.type = 'text';
    titleInp.className = 'default-col-title';
    titleInp.placeholder = '标题（如：AI）';
    titleInp.value = item.title || '';

    const urlInp = document.createElement('input');
    urlInp.type = 'text';
    urlInp.className = 'default-col-url';
    urlInp.placeholder = 'URL 链接（https://x.com/...）';
    urlInp.value = item.url || '';

    inputs.append(titleInp, urlInp);

    const sel = document.createElement('select');
    sel.className = 'default-col-preset';
    DEFAULT_PRESETS.forEach(p => {
      const opt = document.createElement('option');
      opt.value = p.url;
      opt.dataset.title = p.title;
      opt.textContent = p.text;
      sel.appendChild(opt);
    });
    sel.onchange = () => {
      if (sel.value) {
        urlInp.value = sel.value;
        const opt = sel.options[sel.selectedIndex];
        titleInp.value = opt.dataset.title || '';
      }
    };

    fields.append(inputs, sel);

    const btns = document.createElement('div');
    btns.className = 'default-col-btns';

    const upBtn = document.createElement('button');
    upBtn.type = 'button';
    upBtn.className = 'icon-btn';
    upBtn.textContent = '▲';
    upBtn.title = '上移';
    upBtn.disabled = (idx === 0);
    upBtn.onclick = () => {
      const cur = collectDefaultColsFromUI();
      if (idx > 0) {
        [cur[idx - 1], cur[idx]] = [cur[idx], cur[idx - 1]];
        renderDefaultColsRows(cur);
      }
    };

    const downBtn = document.createElement('button');
    downBtn.type = 'button';
    downBtn.className = 'icon-btn';
    downBtn.textContent = '▼';
    downBtn.title = '下移';
    downBtn.disabled = (idx === items.length - 1);
    downBtn.onclick = () => {
      const cur = collectDefaultColsFromUI();
      if (idx < cur.length - 1) {
        [cur[idx], cur[idx + 1]] = [cur[idx + 1], cur[idx]];
        renderDefaultColsRows(cur);
      }
    };

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'icon-btn danger';
    delBtn.textContent = '✕';
    delBtn.title = '删除';
    delBtn.onclick = () => {
      const cur = collectDefaultColsFromUI();
      if (cur.length <= 1) {
        alert('至少保留一列');
        return;
      }
      cur.splice(idx, 1);
      renderDefaultColsRows(cur);
    };

    btns.append(upBtn, downBtn, delBtn);
    row.append(num, fields, btns);
    defaultColsListEl.appendChild(row);
  });
}

function collectDefaultColsFromUI() {
  if (!defaultColsListEl) return [];
  const rows = defaultColsListEl.querySelectorAll('.default-col-row');
  const items = [];
  rows.forEach(r => {
    const t = r.querySelector('.default-col-title').value.trim();
    let u = r.querySelector('.default-col-url').value.trim();
    if (u && !/^https?:\/\//i.test(u)) u = 'https://' + u;
    items.push({ title: t || u, url: u, manualTitle: true });
  });
  return items;
}

function openDefaultColsDialog() {
  if (!defaultColsDlg) return;
  const acc = getAccount();
  const list = defaultCols(acc);
  renderDefaultColsRows(list);
  defaultColsDlg.showModal();
}

const defaultColsCancelBtn = document.getElementById('defaultColsCancel');
if (defaultColsCancelBtn) defaultColsCancelBtn.onclick = () => defaultColsDlg.close();

const addDefaultColBtn = document.getElementById('addDefaultColBtn');
if (addDefaultColBtn) {
  addDefaultColBtn.onclick = () => {
    const cur = collectDefaultColsFromUI();
    cur.push({ title: '新列表', url: 'https://x.com/home', manualTitle: true });
    renderDefaultColsRows(cur);
  };
}

const setCurAsDefaultBtn = document.getElementById('setCurAsDefaultBtn');
if (setCurAsDefaultBtn) {
  setCurAsDefaultBtn.onclick = () => {
    const cur = columns.map(c => ({
      title: c.title || '列',
      url: c.url,
      manualTitle: true,
    }));
    renderDefaultColsRows(cur);
    showToast('已载入当前窗口列，请确认后点击「保存并应用」');
  };
}

const resetSystemDefaultBtn = document.getElementById('resetSystemDefaultBtn');
if (resetSystemDefaultBtn) {
  resetSystemDefaultBtn.onclick = () => {
    renderDefaultColsRows(DEFAULT_COLUMNS.map(c => ({ ...c })));
    showToast('已载入系统推荐预设（主页 / AI / 美股 / 数字游民 / 搜索 / 书签）');
  };
}

const defaultColsSaveBtn = document.getElementById('defaultColsSave');
if (defaultColsSaveBtn) {
  defaultColsSaveBtn.onclick = () => {
    const items = collectDefaultColsFromUI().filter(c => !!c.url);
    if (!items.length) {
      alert('请至少输入一个有效网址');
      return;
    }
    const acc = getAccount();
    acc.defaultColumns = items.map(c => ({
      width: DEFAULT_WIDTH,
      ...c,
    }));
    // Apply immediately to current columns
    acc.defaultColumnsRev = Date.now();
    columns = acc.defaultColumns.map(c => ({ ...c }));
    acc.columns = columns;
    tagDefaultSlots();
    saveColumns();
    render();
    defaultColsDlg.close();
    showToast('默认打开的列已更新并立即生效！');
  };
}

// ---- Boot ----
buildRail();
// Every launch opens the same fixed deck (主页 / AI / 美股 / 数字游民 / 搜索 / 书签, or
// the account's saved defaults, which a drag in the rail reorders), equal-split so fitCols columns fill the window.
columns = defaultCols();
getAccount().columns = columns;
tagDefaultSlots();
fitWidthsInto(columns, appConfig.fitCols || FIT_VISIBLE_COLUMNS);
saveColumns();
render();
activeCol = columns[0] || null;
syncNav();
refreshFitStrip();

let refitTimer = null;
window.addEventListener('resize', () => {
  if (!fitted) return;
  clearTimeout(refitTimer);
  refitTimer = setTimeout(() => fitColumnsToViewport(appConfig.fitCols), 120);
});

document.addEventListener('visibilitychange', () => {
  hiddenAt = document.hidden ? Date.now() : null;
  applyGuards();
  scheduleLifecycle(document.hidden ? 0 : 50);
});
let onlineTimer = null;
// Back online: retry failed columns now instead of waiting out the delay.
window.addEventListener('online', () => {
  clearTimeout(onlineTimer); // Wi-Fi coming and going fires this many times
  onlineTimer = setTimeout(() => {
    [...deck.children].filter((w) => w.querySelector('.col-error') && w.__s.onScreen && !w.__s.stopped && w.__s.failCode !== 429)
      .forEach((w, k) => setTimeout(() => {
        if (!w.isConnected || !w.querySelector('.col-error')) return;
        w.__s.failures = 0; // a new network: all the retries again
        refreshColumn(w, true);
      }, k * 600));
  }, 1500);
});
if (isElectron && window.electronAPI.onCommand) {
  const commands = {
    'refresh-column': () => { const w = wrapForCol(activeCol || columns[0]); if (w) refreshColumn(w); },
    'refresh-all': refreshAllColumns,
    'add-column': () => { if (!document.querySelector('dialog[open]')) openDialog(); },
    'default-columns': () => { if (!document.querySelector('dialog[open]')) openDefaultColsDialog(); },
  };
  window.electronAPI.onCommand((name) => { if (commands[name]) commands[name](); });
}

// Global support for mouse side back/forward buttons in the main window
window.addEventListener('mousedown', (e) => {
  if (e.button === 3) {
    const hoveredWebview = document.querySelector('webview:hover');
    if (hoveredWebview && typeof hoveredWebview.canGoBack === 'function' && hoveredWebview.canGoBack()) {
      e.preventDefault();
      hoveredWebview.goBack();
    }
  } else if (e.button === 4) {
    const hoveredWebview = document.querySelector('webview:hover');
    if (hoveredWebview && typeof hoveredWebview.canGoForward === 'function' && hoveredWebview.canGoForward()) {
      e.preventDefault();
      hoveredWebview.goForward();
    }
  }
});

// Cmd/Ctrl+1..9 jumps to that column.
window.addEventListener('keydown', (e) => {
  if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
  const n = parseInt(e.key, 10);
  if (n >= 1 && n <= 9 && columns[n - 1]) { e.preventDefault(); jumpToColumn(columns[n - 1]); }
});

if (isElectron && typeof window.electronAPI.onJumpColumn === 'function') {
  window.electronAPI.onJumpColumn((n) => { if (columns[n - 1]) jumpToColumn(columns[n - 1]); });
}

// Ctrl/Cmd + Plus / Minus / Zero: column text size only (saved). Column count
// and widths never move. The main process catches the keys in the deck page
// and in every column page and sends them here.
function stepTextSize(k) {
  if (k === 'up') setTextScale(textScale + 0.1);
  else if (k === 'down') setTextScale(textScale - 0.1);
  else if (k === 'reset') setTextScale(window.XDeckLayout.migrateTextScale(1));
}
if (isElectron && typeof window.electronAPI.onTextSize === 'function') {
  window.electronAPI.onTextSize(stepTextSize);
}
// Fallback (browser preview, or a key the main process didn't catch). When the
// main process handles a key it cancels it, so this never double-steps.
window.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
  const k = (e.key === '=' || e.key === '+') ? 'up' : e.key === '-' ? 'down' : (e.key === '0' && !e.shiftKey) ? 'reset' : null;
  if (k) { e.preventDefault(); stepTextSize(k); }
});
