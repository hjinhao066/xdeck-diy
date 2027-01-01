const { app, BrowserWindow, Menu, dialog, ipcMain, screen, session, systemPreferences } = require('electron');
const path = require('path');
const { createConfigStore } = require('./lib/config-store');
const { readOldCookies, restoreCookies } = require('./lib/cookie-migrate');
const { installGuestPolicy, sessionFor, textSizeKey, openOutside } = require('./lib/guests');
const logger = require('./lib/log');
const { log } = logger;

const isMac = process.platform === 'darwin';
// For tests and benchmarks: show the window without stealing focus.
const BACKGROUND = app.commandLine.hasSwitch('xdeck-background');
// After a crash macOS asks "reopen the windows?" before the next launch goes on.
// The deck comes back by itself, so there is nothing to ask.
if (process.platform === 'darwin') systemPreferences.registerDefaults({ ApplePersistenceIgnoreState: true });

// Present as the Chromium this really is, on the OS it really runs on. The old
// fixed "Windows / Chrome 124" string contradicted the client hints and was
// drifting toward X's "unsupported browser" page.
const UA_OS = isMac ? 'Macintosh; Intel Mac OS X 10_15_7' : process.platform === 'win32' ? 'Windows NT 10.0; Win64; x64' : 'X11; Linux x86_64';
app.userAgentFallback = `Mozilla/5.0 (${UA_OS}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${process.versions.chrome.split('.')[0]}.0.0.0 Safari/537.36`;

// Keep horizontal trackpad swipes available for deck scrolling instead of
// letting Chromium treat them as browser history navigation.
// (Test windows sit under the user's own: covered must not mean hidden there.)
app.commandLine.appendSwitch('disable-features', 'OverscrollHistoryNavigation' + (BACKGROUND ? ',MacWebContentsOcclusion' : ''));

// All x.com columns of one account share a renderer process instead of one
// each: X's ~10 MB of JavaScript is then compiled and held once, not per column.
// (Sites stay isolated from each other; only same-site pages share.)
app.commandLine.appendSwitch('process-per-site');

// A playing video keeps up to 150 MB of stream buffered by default. 30 MB is
// still well over half a minute at 1080p.
app.commandLine.appendSwitch('mse-video-buffer-size-limit-mb', '30');
app.commandLine.appendSwitch('mse-audio-buffer-size-limit-mb', '4');

// X's JavaScript: favour a small heap over the last bit of speed (30-45 MB less).
app.commandLine.appendSwitch('js-flags', '--optimize-for-size,--max-semi-space-size=4');

// Each account = its own persistent session partition (independent login/cookies).
// 'default' keeps the original partition so existing logins are preserved.
function partitionFor(accountId) {
  return (!accountId || accountId === 'default') ? 'persist:x' : 'persist:x-' + accountId;
}

let store = null;
const deckWindows = new Set();

// Reopen where the window was, unless that display is gone.
function savedBounds() {
  const b = ((store.load() || {}).window) || {};
  if (![b.x, b.y, b.width, b.height].every(Number.isFinite) || b.width < 640 || b.height < 480) return null;
  const visible = screen.getAllDisplays().some(({ workArea: w }) =>
    Math.min(b.x + b.width, w.x + w.width) - Math.max(b.x, w.x) >= b.width / 2 && b.y >= w.y - 10 && b.y < w.y + w.height - 100);
  return visible ? b : null;
}

// One deck window, bound to a single account. Open several for several accounts;
// they run independent sessions and don't interfere.
function createWindow(accountId = 'default') {
  const partition = partitionFor(accountId);
  sessionFor(partition);
  const b = deckWindows.size === 0 ? savedBounds() : null;

  const win = new BrowserWindow({
    width: 1600,
    height: 950,
    ...(b ? { x: b.x, y: b.y, width: b.width, height: b.height } : {}),
    minWidth: 640,
    minHeight: 480,
    title: 'XDeck',
    show: !BACKGROUND,
    ...(BACKGROUND ? { movable: false, resizable: false, fullscreenable: false } : {}), // out of reach of window managers
    backgroundColor: '#000000',
    // Clean chrome: hidden inset title bar puts traffic lights over the left rail
    titleBarStyle: isMac ? 'hiddenInset' : 'default',
    trafficLightPosition: isMac ? { x: 14, y: 16 } : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      webviewTag: true,
      disableHtmlFullscreenWindowResize: BACKGROUND, // a test never takes the display
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  if (BACKGROUND) { // invisible, click-through, and above everything: a covered window counts as hidden
    win.setOpacity(0); win.setIgnoreMouseEvents(true);
    win.setAlwaysOnTop(true, 'screen-saver');
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
    win.showInactive();
  }
  if (b && b.maximized && !BACKGROUND) win.maximize();

  win.__partition = partition; // both updated when the window switches account
  win.__account = accountId;
  deckWindows.add(win);
  const wc = win.webContents;
  wc.on('before-input-event', (ev, input) => {
    const k = textSizeKey(input);
    if (!k) return;
    ev.preventDefault();
    wc.send('text-size', k);
  });
  const open = () => win.loadFile('index.html', { query: { account: win.__account } }).catch(() => {});
  open();
  const tell = (ch, v) => { if (!wc.isDestroyed()) wc.send(ch, v); };
  win.on('focus', () => tell('window-focus-changed', true));
  win.on('blur', () => tell('window-focus-changed', false));

  let boundsTimer = null;
  const keepBounds = () => {
    clearTimeout(boundsTimer);
    boundsTimer = setTimeout(() => {
      if (win.isDestroyed() || win.isMinimized() || win.isFullScreen() || BACKGROUND) return;
      store.set('window', { ...win.getNormalBounds(), maximized: win.isMaximized() });
    }, 500);
  };
  win.on('resize', keepBounds);
  win.on('move', keepBounds);
  win.on('closed', () => { clearTimeout(boundsTimer); deckWindows.delete(win); store.flush(); });

  // The deck page itself never navigates or opens windows. Without this, a link
  // or file dropped on the rail replaced the whole deck.
  wc.on('will-navigate', (ev, url) => { ev.preventDefault(); openOutside(url); });
  wc.setWindowOpenHandler(({ url }) => { openOutside(url); return { action: 'deny' }; });
  let crashes = [];
  wc.on('render-process-gone', (_e, d) => {
    log('deck page gone', d.reason);
    if (d.reason === 'clean-exit' || win.isDestroyed()) return;
    crashes = [...crashes.filter((t) => Date.now() - t < 60000), Date.now()];
    // Straight back the first times; then slowly, so a page that dies on
    // arrival does not spin forever.
    setTimeout(() => { if (!win.isDestroyed()) open(); }, crashes.length <= 3 ? 0 : 15000);
  });
  return win;
}

const focusedDeck = () => {
  const w = BrowserWindow.getFocusedWindow();
  return w && deckWindows.has(w) ? w : null;
};
function buildMenu() {
  const cmd = (name) => () => { const w = focusedDeck(); if (w) w.webContents.send('command', name); };
  // In a popup (compose, sign-in) Cmd+R reloads that popup; in the deck it
  // refreshes the current column. The stock menu reloaded every column.
  const refresh = (name) => () => {
    const w = BrowserWindow.getFocusedWindow();
    if (w && !deckWindows.has(w)) w.webContents.reload(); else cmd(name)();
  };
  // Text size: of the columns in the deck, of the page in a popup.
  const zoom = (name, step) => () => {
    const w = BrowserWindow.getFocusedWindow();
    if (!w) return;
    if (deckWindows.has(w)) w.webContents.send('text-size', name);
    else w.webContents.setZoomLevel(step === null ? 0 : w.webContents.getZoomLevel() + step);
  };
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    isMac ? { role: 'appMenu' } : { label: '文件', submenu: [{ role: 'quit', label: '退出' }] },
    { role: 'editMenu', label: '编辑' },
    { label: '列', submenu: [
      { label: '刷新当前列', accelerator: 'CmdOrCtrl+R', click: refresh('refresh-column') },
      { label: '刷新全部列', accelerator: 'CmdOrCtrl+Shift+R', click: refresh('refresh-all') },
      { type: 'separator' },
      { label: '添加列…', accelerator: 'CmdOrCtrl+N', click: cmd('add-column') },
      { label: '默认打开设置…', accelerator: 'CmdOrCtrl+,', click: cmd('default-columns') },
    ] },
    { label: '显示', submenu: [
      { label: '放大字号', accelerator: 'CmdOrCtrl+Plus', click: zoom('up', 0.5) },
      { label: '缩小字号', accelerator: 'CmdOrCtrl+-', click: zoom('down', -0.5) },
      { label: '恢复字号', accelerator: 'CmdOrCtrl+0', click: zoom('reset', null) },
      { type: 'separator' },
      { role: 'togglefullscreen', label: '全屏' },
    ] },
    { role: 'window', label: '窗口', submenu: [
      { role: 'minimize', label: '最小化' },
      ...(isMac ? [{ role: 'zoom', label: '缩放' }] : []),
      { role: 'close', label: '关闭窗口' },
      ...(isMac ? [{ type: 'separator' }, { role: 'front', label: '前置全部窗口' }] : []),
    ] },
    { label: '帮助', submenu: [
      { label: '打开日志文件夹', click: () => require('electron').shell.openPath(app.getPath('logs')) },
      { role: 'toggleDevTools', label: '开发者工具' },
    ] },
  ]));
}

// IPC is only for our own deck page, never for a column or a popup.
const fromDeck = (e) => !!e.senderFrame && e.senderFrame.url.startsWith('file:') && deckWindows.has(BrowserWindow.fromWebContents(e.sender));
function registerIpc() {
  const seen = new WeakMap(); // window -> what it last loaded or saved (see config-store)
  ipcMain.on('load-config-sync', (e) => {
    if (!fromDeck(e)) { e.returnValue = null; return; }
    seen.set(e.sender, store.snapshot());
    e.returnValue = store.load();
  });
  ipcMain.on('save-account', (e, payload) => { if (fromDeck(e)) store.saveAccount(payload, seen.get(e.sender)); });
  ipcMain.on('delete-account-async', (e, id) => { if (fromDeck(e)) store.deleteAccount(id); });
  // A window tells us which account (partition) it's now showing, so its popups
  // (compose, external links) open in the right session.
  ipcMain.on('set-active-partition', (e, p) => {
    if (!fromDeck(e) || !/^persist:x(-[\w-]+)?$/.test(String(p))) return;
    sessionFor(p);
    const win = BrowserWindow.fromWebContents(e.sender);
    win.__partition = p;
    win.__account = p === 'persist:x' ? 'default' : p.slice('persist:x-'.length);
  });
  ipcMain.on('open-account-window', (e, id) => { if (fromDeck(e)) createWindow(String(id || 'default')); });
  ipcMain.on('log', (e, text) => { if (fromDeck(e)) log('deck:', String(text).slice(0, 300)); });
}
const lastAccount = () => {
  const cfg = store.load();
  return (cfg && typeof cfg.lastActiveAccount === 'string' && cfg.lastActiveAccount) || 'default';
};

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  let started = false; // false while logins are being carried over: the first window is on its way
  let ending = false, openAgain = false; // Windows: closed, still saving
  app.on('second-instance', () => {
    if (ending) { openAgain = true; return; }
    if (!started) return;
    const win = [...deckWindows][0];
    if (!win) { createWindow(lastAccount()); return; }
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });

  process.on('uncaughtException', (err) => { log('uncaught', err.stack || String(err)); });
  process.on('unhandledRejection', (err) => { log('unhandled', (err && err.stack) || String(err)); });

  app.whenReady().then(async () => {
    const userData = app.getPath('userData');
    logger.init(app.commandLine.hasSwitch('user-data-dir') ? path.join(userData, 'logs') : app.getPath('logs'));
    log('start', app.getVersion(), 'electron', process.versions.electron, process.platform, process.arch);
    store = createConfigStore(path.join(userData, 'config.json'), {
      log,
      onError: () => deckWindows.forEach((w) => w.webContents.send('save-failed')),
    });
    installGuestPolicy(__dirname);
    registerIpc();
    buildMenu();
    // Must come before anything opens a session (see cookie-migrate.js).
    const { jobs, blocked } = readOldCookies(userData, log);
    if (blocked) {
      const choice = BACKGROUND ? 0 : dialog.showMessageBoxSync({
        type: 'warning', buttons: ['退出', '仍然打开'], defaultId: 0, cancelId: 0,
        message: '登录信息没能备份，先不打开',
        detail: '现在打开，X 账号可能会掉登录。请确认磁盘有空间、没有别的程序占用 XDeck 的文件，然后重新打开。',
      });
      if (choice === 0) { logger.flushSync(); app.exit(0); return; }
    }
    if (jobs.length) await restoreCookies(session, jobs, log);
    createWindow(lastAccount());
    started = true;

    app.on('activate', () => { if (deckWindows.size === 0) createWindow(lastAccount()); });
  });

  app.on('child-process-gone', (_e, d) => { if (d.reason !== 'clean-exit') log('child gone', d.type, d.reason, d.exitCode); });
  app.on('window-all-closed', () => { if (!isMac) app.quit(); });
  // On Windows, Chromium 156 now and then never finishes shutting down after the last window
  // closes and leaves a process of 130 MB behind, one more each time. So there we have it write
  // out cookies and site data, then end the process ourselves.
  const sessions = new Set();
  app.on('session-created', (s) => sessions.add(s));
  app.on('will-quit', (ev) => {
    if (store) store.flush();
    if (process.platform !== 'win32') { log('quit'); logger.flushSync(); return; }
    ev.preventDefault();
    if (ending) return;
    ending = true;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const saved = Promise.all([...sessions].map((s) => { s.flushStorageData(); return s.cookies.flushStore(); }));
    Promise.race([saved.catch((err) => log('flush failed', String(err))), wait(3000)])
      .then(() => wait(400)) // flushStorageData does not say when it is done
      .then(() => {
        if (openAgain) app.relaunch(); // opened again meanwhile: starts once this process is gone
        log('quit'); logger.flushSync();
        process.kill(process.pid, 'SIGKILL');
      });
  });
}
