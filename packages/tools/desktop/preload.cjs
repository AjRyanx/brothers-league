// What a page of the game may ask the app to do, to join a brother without a browser. The app checks
// who is asking: only the game on this computer may look for others.
const { contextBridge, ipcRenderer } = require('electron');
if (location.protocol === 'http:') contextBridge.exposeInMainWorld('desktop', {
  find: () => ipcRenderer.invoke('find'),
  join: (address) => ipcRenderer.invoke('join', address),
  leave: () => ipcRenderer.invoke('leave'),
  quit: () => ipcRenderer.invoke('quit'),
});
