const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('udsDesktop', {
  platform: process.platform,
  saveNativeFile: (defaultName, content) =>
    ipcRenderer.invoke('uds:save-native-file', { defaultName, content }),
  pickBackupFile: (defaultName) =>
    ipcRenderer.invoke('uds:pick-backup-file', { defaultName }),
  writeNativeFilePath: (filePath, content) =>
    ipcRenderer.invoke('uds:write-native-file-path', { filePath, content }),
  captureScreen: () => ipcRenderer.invoke('uds:capture-screen'),
  setCaptureShortcut: (accelerator) =>
    ipcRenderer.invoke('uds:set-shortcut', { accelerator }),
  onScreenshotCaptured: (callback) => {
    const listener = (_event, dataUrl) => callback(dataUrl);
    ipcRenderer.on('uds:screenshot-captured', listener);
    return () => ipcRenderer.removeListener('uds:screenshot-captured', listener);
  },
});
