// Everything about the column pages (<webview> guests) and the popups they open.
const { app, BrowserWindow, Menu, clipboard, shell, session } = require('electron');
const path = require('path');
const { log, short } = require('./log');

// Popups (target=_blank links, window.open) from a column: links to other
// sites open in the system default browser. Only X's own pages and the sign-in
// providers X uses stay in an in-app window, since they need this account's
// session (cookies) to work.
const IN_APP_POPUP_HOSTS = ['x.com', 'twitter.com', 'accounts.google.com', 'appleid.apple.com'];
function hostIn(rawUrl, list) {
  let u;
  try { u = new URL(rawUrl); } catch (_) { return false; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
  const h = u.hostname.toLowerCase();
  return list.some((d) => h === d || h.endsWith('.' + d));
}
const keepPopupInApp = (url) => hostIn(url, IN_APP_POPUP_HOSTS);
function openOutside(rawUrl) {
  try {
    const u = new URL(rawUrl);
    if (['https:', 'http:', 'mailto:'].includes(u.protocol)) shell.openExternal(rawUrl).catch(() => {});
  } catch (_) {}
}

// Cmd/Ctrl + Plus / Minus / Zero anywhere in a deck window is the column text
// size: forward it to the deck page and keep Chromium's own page zoom out of it.
function textSizeKey(input) {
  if (input.type !== 'keyDown' || input.alt || !(input.meta || input.control)) return null;
  if (input.key === '=' || input.key === '+') return 'up';
  if (input.key === '-' || input.key === '_') return 'down';
  if (input.key === '0' && !input.shift) return 'reset';
  return null;
}

function popupContextMenu(contents, params) {
  const tpl = [];
  const nav = contents.navigationHistory;
  if (params.mediaType === 'image') {
    tpl.push(
      { label: '全屏查看图片', click: () => {
          // The deck page (webview host) renders the window-wide lightbox.
          if (contents.hostWebContents) contents.hostWebContents.send('open-image', params.srcURL);
        } },
      { label: '复制图片', click: () => contents.copyImageAt(params.x, params.y) },
      { label: '复制图片地址', click: () => clipboard.writeText(params.srcURL) },
      { label: '保存图片…', click: () => contents.downloadURL(params.srcURL) },
      { label: '在浏览器中打开', click: () => openOutside(params.srcURL) },
      { type: 'separator' },
    );
  }
  if (params.linkURL) {
    tpl.push({ label: '复制链接地址', click: () => clipboard.writeText(params.linkURL) }, { type: 'separator' });
  }
  if (params.isEditable) {
    tpl.push({ role: 'cut', label: '剪切' }, { role: 'copy', label: '复制' }, { role: 'paste', label: '粘贴' }, { type: 'separator' });
  } else if (params.selectionText) {
    tpl.push({ role: 'copy', label: '复制' }, { type: 'separator' });
  }
  tpl.push(
    { label: '返回', enabled: nav.canGoBack(), click: () => nav.goBack() },
    { label: '前进', enabled: nav.canGoForward(), click: () => nav.goForward() },
    { label: '重新加载', click: () => contents.reload() },
  );
  Menu.buildFromTemplate(tpl).popup();
}

// Electron grants every permission by default. X needs a few; nothing else in
// a column needs any.
const X_PERMISSIONS = new Set(['fullscreen', 'clipboard-sanitized-write', 'media', 'notifications', 'pointerLock', 'background-sync', 'persistent-storage', 'storage-access', 'top-level-storage-access']);
const ANY_PERMISSIONS = new Set(['fullscreen', 'clipboard-sanitized-write', 'storage-access', 'top-level-storage-access']);
function allowPermission(permission, originUrl, externalUrl) {
  // A mail or phone link clicked in a column opens that app.
  if (permission === 'openExternal') return /^(mailto|tel|sms):/i.test(externalUrl || '');
  return ANY_PERMISSIONS.has(permission) || (X_PERMISSIONS.has(permission) && hostIn(originUrl, ['x.com', 'twitter.com']));
}
const prepared = new WeakSet();
function prepareSession(ses) {
  if (prepared.has(ses)) return ses;
  prepared.add(ses);
  ses.setPermissionRequestHandler((wc, permission, cb, details) => {
    const ok = allowPermission(permission, (details && details.requestingUrl) || (wc && wc.getURL()) || '', details && details.externalURL);
    if (!ok) log('permission denied', permission);
    cb(ok);
  });
  ses.setPermissionCheckHandler((_wc, permission, origin) => allowPermission(permission, origin));
  return ses;
}

function popupHandler(partitionOf) {
  return ({ url }) => {
    if (!keepPopupInApp(url)) { openOutside(url); return { action: 'deny' }; }
    return {
      action: 'allow',
      overrideBrowserWindowOptions: { width: 620, height: 700, webPreferences: { partition: partitionOf(), sandbox: true } },
    };
  };
}

function attachGuest(contents) {
  const host = () => contents.hostWebContents;
  const toHost = (channel, ...args) => { const h = host(); if (h && !h.isDestroyed()) h.send(channel, ...args); };
  prepareSession(contents.session);
  contents.on('context-menu', (_ev, params) => popupContextMenu(contents, params));
  contents.setWindowOpenHandler(popupHandler(() => {
    const win = host() && BrowserWindow.fromWebContents(host());
    return (win && win.__partition) || 'persist:x';
  }));
  contents.on('before-input-event', (ev, input) => {
    const k = textSizeKey(input);
    if (k && host()) { ev.preventDefault(); toHost('text-size', k); return; }
    // Cmd/Ctrl+1..9 while a column has focus: let the deck jump columns.
    if (input.type !== 'keyDown' || input.alt || input.shift || !(input.meta || input.control)) return;
    if (!/^[1-9]$/.test(input.key) || !host()) return;
    ev.preventDefault();
    toHost('jump-column', Number(input.key));
  });
  contents.on('did-fail-load', (_e, code, desc, url, isMain) => { if (isMain && code !== -3) log('load failed', code, desc, short(url)); });
  contents.on('render-process-gone', (_e, d) => log('column process gone', d.reason, d.exitCode, short(contents.getURL())));
  contents.on('unresponsive', () => log('column unresponsive', short(contents.getURL())));
}

function installGuestPolicy(appDir) {
  const guestPreload = path.join(appDir, 'webview-preload.js');
  app.on('web-contents-created', (_e, contents) => {
    // The deck page may only embed plain sandboxed web pages with our preload.
    contents.on('will-attach-webview', (ev, prefs, params) => {
      prefs.preload = guestPreload;
      prefs.nodeIntegration = false;
      prefs.nodeIntegrationInSubFrames = false;
      prefs.contextIsolation = true;
      prefs.sandbox = true;
      prefs.webSecurity = true;
      if (prefs.xdeck4k) prefs.additionalArguments = ['--xdeck-4k']; // read by webview-preload.js
      // Test windows are invisible: a fullscreen video must not take over the display.
      if (app.commandLine.hasSwitch('xdeck-background')) prefs.disableHtmlFullscreenWindowResize = true;
      if (!/^persist:x(-[\w-]+)?$/.test(params.partition || '')) ev.preventDefault();
    });
    const type = contents.getType();
    if (type === 'webview') attachGuest(contents);
    else if (type === 'window') {
      // In-app popups (compose, sign-in). Deck windows replace this handler.
      contents.setWindowOpenHandler(popupHandler(() => partitionOfSession(contents.session)));
    }
  });
}
// Popups opened from a popup stay in the same account.
const sessionNames = new WeakMap();
function sessionFor(partition) {
  const ses = prepareSession(session.fromPartition(partition));
  sessionNames.set(ses, partition);
  return ses;
}
const partitionOfSession = (ses) => sessionNames.get(ses) || 'persist:x';

module.exports = { installGuestPolicy, sessionFor, textSizeKey, openOutside, keepPopupInApp, allowPermission, hostIn };
