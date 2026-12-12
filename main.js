const { app, BrowserWindow, session, Menu, clipboard, shell, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

// History helpers. Electron 30 still has webContents.canGoBack()/goBack();
// newer versions move them to webContents.navigationHistory. Feature-detect
// the METHOD (the navigationHistory object exists in 30 but without these).
const canBack = (c) => (typeof c.canGoBack === 'function' ? c.canGoBack() : c.navigationHistory.canGoBack());
const canFwd  = (c) => (typeof c.canGoForward === 'function' ? c.canGoForward() : c.navigationHistory.canGoForward());
const goBack  = (c) => (typeof c.goBack === 'function' ? c.goBack() : c.navigationHistory.goBack());
const goFwd   = (c) => (typeof c.goForward === 'function' ? c.goForward() : c.navigationHistory.goForward());

// Webview navigation helpers injected into each column's page.
const WEBVIEW_NAV_JS = `
(function(){
  if (window.__xdeckNavButtons) return; window.__xdeckNavButtons = true;

  // Support mouse side buttons (back and forward)
  addEventListener('mousedown', function(e){
    if (e.button === 3) {
      e.preventDefault();
      history.back();
    } else if (e.button === 4) {
      e.preventDefault();
      history.forward();
    }
  });
})();
`;

function popupContextMenu(contents, params) {
  const tpl = [];
  if (params.mediaType === 'image') {
    tpl.push(
      { label: '全屏查看图片', click: () => {
          // The deck page (webview host) renders the window-wide lightbox.
          if (contents.hostWebContents) contents.hostWebContents.send('open-image', params.srcURL);
        } },
      { label: '复制图片', click: () => contents.copyImageAt(params.x, params.y) },
      { label: '复制图片地址', click: () => clipboard.writeText(params.srcURL) },
      { label: '保存图片…', click: () => contents.downloadURL(params.srcURL) },
      { label: '在浏览器中打开', click: () => shell.openExternal(params.srcURL) },
      { type: 'separator' },
    );
  }
  if (params.linkURL) {
    tpl.push({ label: '复制链接地址', click: () => clipboard.writeText(params.linkURL) }, { type: 'separator' });
  }
  if (params.isEditable) {
    tpl.push({ role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { type: 'separator' });
  } else if (params.selectionText) {
    tpl.push({ role: 'copy' }, { type: 'separator' });
  }
  tpl.push(
    { label: '返回', enabled: canBack(contents), click: () => goBack(contents) },
    { label: '前进', enabled: canFwd(contents), click: () => goFwd(contents) },
    { label: '重新加载', click: () => contents.reload() },
  );
  Menu.buildFromTemplate(tpl).popup();
}

// Use a normal desktop Chrome UA so x.com serves the full web app.
const CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

const isMac = process.platform === 'darwin';

// Keep horizontal trackpad swipes available for deck/column scrolling instead
// of letting Chromium treat them as browser history navigation.
app.commandLine.appendSwitch('disable-features', 'OverscrollHistoryNavigation');

// Each account = its own persistent session partition (independent login/cookies).
// 'default' keeps the original partition so existing logins are preserved.
function partitionFor(accountId) {
  return (!accountId || accountId === 'default') ? 'persist:x' : 'persist:x-' + accountId;
}

// Popups (target=_blank links, window.open) from a column: links to other
// sites open in the system default browser. Only X's own pages and the sign-in
// providers X uses stay in an in-app window, since they need this account's
// session (cookies) to work.
const IN_APP_POPUP_HOSTS = [
  'x.com', 'twitter.com',
  'accounts.google.com', 'appleid.apple.com',
];
function keepPopupInApp(rawUrl) {
  let u;
  try { u = new URL(rawUrl); } catch (_) { return false; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
  const h = u.hostname.toLowerCase();
  return IN_APP_POPUP_HOSTS.some(d => h === d || h.endsWith('.' + d));
}
function openOutside(rawUrl) {
  try {
    const u = new URL(rawUrl);
    if (['https:', 'http:', 'mailto:'].includes(u.protocol)) shell.openExternal(rawUrl).catch(() => {});
  } catch (_) {}
}

// Cmd/Ctrl + Plus / Minus / Zero anywhere in a deck window (the deck page or
// any column page) is the column text size: forward it to the deck page and
// keep Chromium's own page zoom (and the default View menu zoom) out of it.
function textSizeKey(input) {
  if (input.type !== 'keyDown' || input.alt || !(input.meta || input.control)) return null;
  if (input.key === '=' || input.key === '+') return 'up';
  if (input.key === '-' || input.key === '_') return 'down';
  if (input.key === '0' && !input.shift) return 'reset';
  return null;
}

// One deck window, bound to a single account. Open several for several accounts —
// they run independent sessions and don't interfere.
function createWindow(accountId = 'default') {
  const partition = partitionFor(accountId);
  session.fromPartition(partition).setUserAgent(CHROME_UA);

  const win = new BrowserWindow({
    width: 1600,
    height: 950,
    minWidth: 640,
    minHeight: 480,
    title: 'XDeck',
    backgroundColor: '#000000',
    // Clean chrome: hidden inset title bar puts traffic lights over the left rail
    titleBarStyle: isMac ? 'hiddenInset' : 'default',
    trafficLightPosition: isMac ? { x: 14, y: 16 } : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      webviewTag: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.__partition = partition; // updated when the window switches account
  win.webContents.on('before-input-event', (ev, input) => {
    const k = textSizeKey(input);
    if (!k) return;
    ev.preventDefault();
    win.webContents.send('text-size', k);
  });
  win.loadFile('index.html', { query: { account: accountId } });
  win.on('focus', () => win.webContents.send('window-focus-changed', true));
  win.on('blur', () => win.webContents.send('window-focus-changed', false));

  // Compose / external popups open as a small window sharing THIS window's account.
  win.webContents.setWindowOpenHandler(() => ({
    action: 'allow',
    overrideBrowserWindowOptions: {
      width: 620,
      height: 700,
      webPreferences: { partition: win.__partition },
    },
  }));
  // win.webContents.openDevTools({ mode: 'detach' });
}

const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const wins = BrowserWindow.getAllWindows();
    if (wins.length > 0) {
      if (wins[0].isMinimized()) wins[0].restore();
      wins[0].focus();
    }
  });

  app.whenReady().then(() => {
    const configPath = path.join(app.getPath('userData'), 'config.json');
  const backupPath = configPath + '.bak';
  const parseFile = (f) => {
    try { return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf-8')) : null; }
    catch (err) { return { __corrupt: err }; }
  };
  // A config that fails to parse is moved aside (never silently overwritten)
  // and the last good copy (.bak, kept by writeConfig) is used instead.
  // A missing config.json (e.g. just moved aside) also falls back to .bak, so
  // the next save starts from the last good file instead of an empty one.
  const readConfig = () => {
    const cfg = parseFile(configPath);
    if (cfg && !cfg.__corrupt) return cfg;
    if (cfg && cfg.__corrupt) {
      console.error('Config unreadable, keeping a copy:', cfg.__corrupt);
      try { fs.renameSync(configPath, configPath + '.corrupt-' + Date.now()); } catch (_) {}
    }
    const bak = parseFile(backupPath);
    return bak && !bak.__corrupt ? bak : null;
  };
  // Atomic: write + fsync a temp file, keep the old file as .bak, then rename.
  // A crash mid-write leaves either the old or the new file, never half of one.
  const writeConfig = (cfg) => {
    const tmp = configPath + '.tmp';
    try {
      const fd = fs.openSync(tmp, 'w');
      try { fs.writeSync(fd, JSON.stringify(cfg, null, 2)); fs.fsyncSync(fd); }
      finally { fs.closeSync(fd); }
      if (fs.existsSync(configPath)) fs.copyFileSync(configPath, backupPath);
      fs.renameSync(tmp, configPath);
      return true;
    } catch (err) {
      console.error('Error saving config:', err);
      try { fs.unlinkSync(tmp); } catch (_) {}
      return false;
    }
  };

  ipcMain.on('load-config-sync', (event) => { event.returnValue = readConfig(); });

  // Merge-save: a window only writes ITS account's slice (+ global theme/fit),
  // so multiple windows editing different accounts never clobber each other.
  ipcMain.on('save-account-sync', (event, payload) => {
    const cfg = readConfig() || { accounts: [], theme: 'dark', fitWindow: false };
    if (!Array.isArray(cfg.accounts)) cfg.accounts = [];
    if (payload && payload.account) {
      const i = cfg.accounts.findIndex(a => a.id === payload.account.id);
      const incoming = { ...payload.account };
      // Two windows on one account: a window holding an older copy of the
      // launch defaults must not overwrite a newer order saved by the other.
      const prev = i >= 0 ? cfg.accounts[i] : null;
      if (prev && (prev.defaultColumnsRev || 0) > (incoming.defaultColumnsRev || 0)) {
        incoming.defaultColumns = prev.defaultColumns;
        incoming.defaultColumnsRev = prev.defaultColumnsRev;
      }
      if (i >= 0) cfg.accounts[i] = incoming; else cfg.accounts.push(incoming);
    }
    if (payload && payload.theme !== undefined) cfg.theme = payload.theme;
    if (payload && payload.fitWindow !== undefined) cfg.fitWindow = payload.fitWindow;
    if (payload && payload.lastActiveAccount) cfg.lastActiveAccount = payload.lastActiveAccount;
    event.returnValue = writeConfig(cfg);
  });

  ipcMain.on('delete-account-async', (_e, id) => {
    const cfg = readConfig();
    if (!cfg || !Array.isArray(cfg.accounts)) return;
    cfg.accounts = cfg.accounts.filter(a => a.id !== id);
    writeConfig(cfg);
  });

  // A window tells us which account (partition) it's now showing, so its popups
  // (compose, external links) open in the right session.
  ipcMain.on('set-active-partition', (e, p) => {
    const w = BrowserWindow.fromWebContents(e.sender);
    if (w && p) w.__partition = p;
  });
  ipcMain.on('open-account-window', (_e, accountId) => createWindow(accountId || 'default'));

  // Per-column webview behaviors: desktop UA (for every account session),
  // right-click menu + mouse side-button navigation.
  app.on('web-contents-created', (_e, contents) => {
    if (contents.getType() !== 'webview') return;
    try { contents.session.setUserAgent(CHROME_UA); } catch (_) {}
    contents.on('context-menu', (_ev, params) => popupContextMenu(contents, params));
    contents.setWindowOpenHandler(({ url }) => {
      if (!keepPopupInApp(url)) { openOutside(url); return { action: 'deny' }; }
      const host = contents.hostWebContents;
      const win = host && BrowserWindow.fromWebContents(host);
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 620,
          height: 700,
          webPreferences: { partition: (win && win.__partition) || 'persist:x' },
        },
      };
    });
    contents.on('dom-ready', () => contents.executeJavaScript(WEBVIEW_NAV_JS).catch(() => {}));
    // Cmd/Ctrl+1..9 while a column has focus: let the deck jump columns.
    contents.on('before-input-event', (ev, input) => {
      const k = textSizeKey(input);
      if (k && contents.hostWebContents) {
        ev.preventDefault();
        contents.hostWebContents.send('text-size', k);
        return;
      }
      if (input.type !== 'keyDown' || input.alt || input.shift || !(input.meta || input.control)) return;
      if (!/^[1-9]$/.test(input.key)) return;
      const host = contents.hostWebContents;
      if (!host) return;
      ev.preventDefault();
      host.send('jump-column', Number(input.key));
    });
  });

  const startCfg = readConfig();
  createWindow(startCfg && startCfg.lastActiveAccount ? startCfg.lastActiveAccount : 'default');

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

  app.on('window-all-closed', () => {
    if (!isMac) app.quit();
  });
}
