// Link and permission policy, without starting Electron.
const assert = require('node:assert/strict');
const Module = require('node:module'); const opened = [];
const load = Module._load;
Module._load = function (id, ...r) { return id === 'electron' ? { app: {}, BrowserWindow: {}, Menu: {}, clipboard: {}, session: {}, shell: { openExternal: async (u) => { opened.push(u); } } } : load.call(this, id, ...r); };
const { keepPopupInApp, openOutside, allowPermission, textSizeKey } = require('../lib/guests');
for (const u of ['https://x.com/compose/post', 'https://mobile.twitter.com/a', 'https://accounts.google.com/o/oauth2', 'https://X.COM/a']) assert.equal(keepPopupInApp(u), true, u);
for (const u of ['https://evilx.com', 'https://x.com.evil.io', 'https://x.com@evil.io/', 'javascript:alert(1)', 'file:///etc/passwd', 'about:blank', '', null, 'https://t.co/abc']) assert.equal(keepPopupInApp(u), false, String(u));
for (const u of ['javascript:alert(1)', 'file:///etc/passwd', 'data:text/html,x', 'vscode://x', '', null]) openOutside(u);
assert.deepEqual(opened, []); openOutside('https://example.com/a?b=1'); openOutside('mailto:a@b.c'); assert.equal(opened.length, 2);
assert.equal(allowPermission('media', 'https://x.com/i/spaces/1'), true);
assert.equal(allowPermission('media', 'https://evil.io'), false); assert.equal(allowPermission('media', ''), false);
assert.equal(allowPermission('geolocation', 'https://x.com'), false); assert.equal(allowPermission('fullscreen', 'https://youtube.com'), true);
assert.equal(allowPermission('openExternal', 'https://x.com', 'mailto:a@b.c'), true);
for (const u of ['file:///etc/passwd', 'vscode://x', 'x-apple.systempreferences:a', '', undefined]) assert.equal(allowPermission('openExternal', 'https://x.com', u), false, String(u));
const { short } = require('../lib/log');
for (const [u, want] of [['https://x.com/messages/12345-67890?s=1', 'x.com/messages'], ['https://x.com/someone/status/18741', 'x.com/…'], ['https://x.com/home', 'x.com/home'], ['https://x.com/', 'x.com/'], ['nonsense', '?']]) assert.equal(short(u), want);
assert.equal(textSizeKey({ type: 'keyDown', meta: true, key: '=' }), 'up'); assert.equal(textSizeKey({ type: 'keyDown', key: '=' }), null); assert.equal(textSizeKey({ type: 'keyUp', meta: true, key: '=' }), null);
console.log('guests ok');
