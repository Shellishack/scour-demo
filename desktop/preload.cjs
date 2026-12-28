const { contextBridge } = require('electron')
contextBridge.exposeInMainWorld('formaDesktop', true)
