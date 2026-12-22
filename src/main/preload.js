'use strict';
const { contextBridge, ipcRenderer } = require('electron');

const on = (channel) => (handler) => ipcRenderer.on(channel, (_e, value) => handler(value));

contextBridge.exposeInMainWorld('overlay', {
  init: () => ipcRenderer.invoke('init'),
  refresh: () => ipcRenderer.invoke('refresh'),
  save: (patch) => ipcRenderer.send('save', patch),
  hide: () => ipcRenderer.send('hide'),
  fit: (height) => ipcRenderer.send('fit', height),
  setOpacity: (percent) => ipcRenderer.send('opacity', percent),
  quit: () => ipcRenderer.send('quit'),
  onMeta: on('meta'),
  onLocked: on('locked'),
  onStep: on('step'),
  onCompact: on('compact'),
  onCycle: on('cycle'),
});
