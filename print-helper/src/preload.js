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
