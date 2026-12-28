const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('formaDesktop', true)
contextBridge.exposeInMainWorld('onFormaExport', (callback) => {
  ipcRenderer.on('forma-export', (_, file) => callback(file))
})
