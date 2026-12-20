const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('sonoreDesktop', {
  isElectron: true,
  platform: process.platform,
});
