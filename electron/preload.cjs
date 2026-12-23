const { contextBridge, ipcRenderer } = require('electron');

const call = (channel) => (...args) => ipcRenderer.invoke(channel, ...args);

contextBridge.exposeInMainWorld('sonoreDesktop', {
  isElectron: true,
  platform: process.platform,
  karaoke: call('karaoke'),
  key: {
    status: call('key:status'),
    save: call('key:save'),
    remove: call('key:delete'),
    openPage: call('key:open-page'),
  },
  encoder: {
    info: call('encode:info'),
    cds: call('encode:cds'),
    pick: call('encode:pick'),
    chooseOutput: call('encode:output'),
    reveal: call('encode:reveal'),
    run: call('encode:run'),
    cancel: call('encode:cancel'),
    onProgress: (cb) => {
      const listener = (_e, p) => cb(p);
      ipcRenderer.on('encode:progress', listener);
      return () => ipcRenderer.removeListener('encode:progress', listener);
    },
  },
});
