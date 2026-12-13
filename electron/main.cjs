const {
  app,
  BrowserWindow,
  Menu,
  desktopCapturer,
  dialog,
  globalShortcut,
  ipcMain,
  screen,
} = require('electron');
const path = require('path');
const fs = require('fs');

const isDev = process.env.NODE_ENV === 'development';
let mainWindow = null;
let activeShortcut = 'CommandOrControl+Alt+S';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Captures the primary display cleanly by temporarily hiding the studio window.
 * - Windows 10/11: uses Display scaleFactor for crisp HiDPI capture.
 * - Ubuntu X11: captures desktop directly via desktopCapturer.
 * - Ubuntu Wayland: requires PipeWire / xdg-desktop-portal WebRTC permission or
 *   falls back to in-app getDisplayMedia / OS PrintScreen + Ctrl+V paste.
 */
async function capturePrimaryScreen() {
  const wasVisible = mainWindow && mainWindow.isVisible();
  if (mainWindow && wasVisible) {
    mainWindow.hide();
    await sleep(220);
  }

  try {
    const primary = screen.getPrimaryDisplay();
    const scale = primary.scaleFactor || 1;
    const width = Math.round(primary.size.width * scale);
    const height = Math.round(primary.size.height * scale);

    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width, height },
    });

    if (!sources || sources.length === 0) {
      return null;
    }

    const match =
      sources.find((s) => String(s.display_id) === String(primary.id)) || sources[0];
    return match.thumbnail.toDataURL();
  } finally {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  }
}

function registerCaptureShortcut(accelerator) {
  globalShortcut.unregisterAll();
  const ok = globalShortcut.register(accelerator, async () => {
    try {
      const dataUrl = await capturePrimaryScreen();
      if (dataUrl && mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('uds:screenshot-captured', dataUrl);
      }
    } catch (err) {
      console.error('UDS global screenshot capture failed:', err);
    }
  });
  if (ok) {
    activeShortcut = accelerator;
  }
  return {
    ok,
    accelerator,
    reason: ok ? undefined : `Shortcut ${accelerator} is already claimed by another application.`,
  };
}

function resolveAppIcon() {
  const iconFile = process.platform === 'win32' ? 'icon.ico' : 'pwa-512x512.png';
  const candidates = [
    path.join(__dirname, '../dist', iconFile),
    path.join(__dirname, '../public', iconFile),
    path.join(__dirname, '../dist/pwa-512x512.png'),
    path.join(__dirname, '../public/pwa-512x512.png'),
  ];
  return candidates.find((p) => fs.existsSync(p));
}

function createWindow() {
  const windowIcon = resolveAppIcon();
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 768,
    minHeight: 600,
    title: 'Universal Drawing Studio',
    ...(windowIcon ? { icon: windowIcon } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:3000');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Capture Screenshot',
          accelerator: activeShortcut,
          click: async () => {
            const dataUrl = await capturePrimaryScreen();
            if (dataUrl && mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('uds:screenshot-captured', dataUrl);
            }
          },
        },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'togglefullscreen' },
        { role: 'toggleDevTools' },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

ipcMain.handle('uds:save-native-file', async (_evt, { defaultName, content }) => {
  const { canceled, filePath } = await dialog.showSaveDialog({
    defaultPath: defaultName,
    filters: [
      { name: 'UDS Project', extensions: ['uds.json', 'json'] },
      { name: 'All Files', extensions: ['*'] },
    ],
  });
  if (canceled || !filePath) return { saved: false };
  fs.writeFileSync(filePath, content, 'utf-8');
  return { saved: true, filePath };
});

ipcMain.handle('uds:pick-backup-file', async (_evt, { defaultName }) => {
  const { canceled, filePath } = await dialog.showSaveDialog({
    title: 'Choose Local Autosave Backup File',
    defaultPath: defaultName,
    filters: [
      { name: 'UDS Project Backup', extensions: ['uds.json', 'json'] },
      { name: 'All Files', extensions: ['*'] },
    ],
  });
  if (canceled || !filePath) return { canceled: true };
  return {
    canceled: false,
    filePath,
    fileName: path.basename(filePath),
  };
});

ipcMain.handle('uds:write-native-file-path', async (_evt, { filePath, content }) => {
  try {
    if (!filePath || typeof filePath !== 'string') {
      return { ok: false, reason: 'Invalid file path' };
    }
    fs.writeFileSync(filePath, content, 'utf-8');
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : 'Write failed' };
  }
});

ipcMain.handle('uds:capture-screen', async () => {
  return capturePrimaryScreen();
});

ipcMain.handle('uds:set-shortcut', async (_evt, { accelerator }) => {
  if (!accelerator || typeof accelerator !== 'string') {
    return { ok: false, reason: 'Invalid shortcut accelerator' };
  }
  return registerCaptureShortcut(accelerator);
});

app.whenReady().then(() => {
  createWindow();
  const status = registerCaptureShortcut(activeShortcut);
  if (!status.ok) {
    console.warn(status.reason);
  }
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
