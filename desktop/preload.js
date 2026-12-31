const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('paker', {
  open: (o) => ipcRenderer.invoke('open', o),
  saveAs: (name, data) => ipcRenderer.invoke('saveAs', name, data),
  write: (token, data) => ipcRenderer.invoke('write', token, data),
  pickFolder: () => ipcRenderer.invoke('pickFolder'),
  jobs: () => ipcRenderer.invoke('jobsList'),
  jobDraft: (l) => ipcRenderer.invoke('jobDraft', l),
  jobSave: (j) => ipcRenderer.invoke('jobSave', j),
  jobDelete: (id) => ipcRenderer.invoke('jobDelete', id),
  jobRun: (id, o) => ipcRenderer.invoke('jobRun', id, o),
  jobCancel: () => ipcRenderer.invoke('jobCancel'),
  jobVerify: (id) => ipcRenderer.invoke('jobVerify', id),
  jobRestore: (id) => ipcRenderer.invoke('jobRestore', id),
  onProgress: (cb) => { ipcRenderer.on('backup-progress', (_e, p) => { if (typeof cb === 'function') cb(p); }); },
});
contextBridge.exposeInMainWorld('pakerFolder', (a) => ipcRenderer.invoke('paker-folder', a));
