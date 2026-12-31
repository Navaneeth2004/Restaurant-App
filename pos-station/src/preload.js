'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('helper', {
  state: () => ipcRenderer.invoke('app:state'),
  kitchens: () => ipcRenderer.invoke('app:kitchens'),
  pair: (form) => ipcRenderer.invoke('app:pair', form),
  unpair: () => ipcRenderer.invoke('app:unpair'),
  savePrinters: (printers) => ipcRenderer.invoke('app:save-printers', printers),
  installUpdate: () => ipcRenderer.invoke('app:install-update'),
  onUpdate: (fn) => { ipcRenderer.on('update', (_e, u) => fn(u)); },
  test: (key, paper) => ipcRenderer.invoke('app:test', key, paper),
  onStatus: (fn) => { ipcRenderer.on('status', (_e, status) => fn(status)); },
});

// running the POS on this computer
const call = (name) => (...args) => ipcRenderer.invoke(`station:${name}`, ...args);
contextBridge.exposeInMainWorld('station', {
  info: call('info'), setMode: call('set-mode'), retry: call('retry'), start: call('start'), stop: call('stop'), restart: call('restart'), openPos: call('open-pos'),
  firewall: call('firewall'), makePrivate: call('make-private'), acceptAddress: call('accept-address'), clearNotice: call('clear-notice'), backupNow: call('backup-now'), restore: call('restore'), pickFolder: call('pick-folder'),
  configure: call('configure'), createOwner: call('create-owner'), resetPassword: call('reset-password'), connectPrinters: call('connect-printers'),
  setName: call('set-name'), unlock: call('unlock'), unlockAdmin: call('unlock-admin'), quit: call('quit'), setTheme: call('theme'),
  updateInfo: call('update-info'), checkUpdate: call('update-check'), exportMove: call('export-move'), pickMoveFile: call('pick-move-file'), importMove: call('import-move'),
  checks: call('checks'), support: call('support'), openFolder: call('open-folder'), version: call('version'),
  onChange: (fn) => { ipcRenderer.on('station', (_e, s) => fn(s)); },
  onMode: (fn) => { ipcRenderer.on('mode', () => fn()); },
  onDo: (fn) => { ipcRenderer.on('do', (_e, what) => fn(what)); },
});
