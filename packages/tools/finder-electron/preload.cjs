const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('blFinder', {
  isElectron: true,
  saveFile: (filename, content) => ipcRenderer.invoke('bl-finder:save-file', filename, content),
  loadDB: () => ipcRenderer.invoke('bl-finder:load-db'),
  saveDB: (db) => ipcRenderer.invoke('bl-finder:save-db', db),
  getDBPath: () => ipcRenderer.invoke('bl-finder:get-db-path'),
  openDataFolder: () => ipcRenderer.invoke('bl-finder:open-data-folder'),
  quitApp: () => ipcRenderer.invoke('bl-finder:quit'),
  onNavigate: (cb) => ipcRenderer.on('bl-finder:navigate', (_e, view) => cb(view)),
  onAction: (cb) => ipcRenderer.on('bl-finder:action', (_e, action) => cb(action)),
});
