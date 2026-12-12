const { contextBridge, ipcRenderer, webFrame } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  loadConfig: () => ipcRenderer.sendSync('load-config-sync'),
  saveAccount: (payload) => ipcRenderer.sendSync('save-account-sync', payload),
  deleteAccount: (id) => ipcRenderer.send('delete-account-async', id),
  openAccountWindow: (id) => ipcRenderer.send('open-account-window', id),
  setActivePartition: (partition) => ipcRenderer.send('set-active-partition', partition),
  setZoomFactor: (factor) => webFrame.setZoomFactor(factor),
  onOpenImage: (cb) => ipcRenderer.on('open-image', (_e, src) => cb(src)),
  onJumpColumn: (cb) => ipcRenderer.on('jump-column', (_e, n) => cb(n)),
  onTextSize: (cb) => ipcRenderer.on('text-size', (_e, k) => cb(k)),
  onWindowFocusChanged: (cb) => ipcRenderer.on('window-focus-changed', (_e, focused) => cb(!!focused))
});
