const { contextBridge, ipcRenderer, webFrame } = require('electron');

const on = (channel, map = (v) => v) => (cb) => ipcRenderer.on(channel, (_e, v) => cb(map(v)));

contextBridge.exposeInMainWorld('electronAPI', {
  loadConfig: () => ipcRenderer.sendSync('load-config-sync'),
  saveAccount: (payload) => ipcRenderer.send('save-account', payload),
  deleteAccount: (id) => ipcRenderer.send('delete-account-async', id),
  openAccountWindow: (id) => ipcRenderer.send('open-account-window', id),
  setActivePartition: (partition) => ipcRenderer.send('set-active-partition', partition),
  setZoomFactor: (factor) => webFrame.setZoomFactor(factor),
  log: (text) => ipcRenderer.send('log', text),
  onSaveFailed: on('save-failed'),
  onCommand: on('command', String),
  onOpenImage: on('open-image'),
  onJumpColumn: on('jump-column'),
  onTextSize: on('text-size'),
  onWindowFocusChanged: on('window-focus-changed', Boolean),
});
