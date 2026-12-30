const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const HTML_CANDIDATES = [
  path.join(__dirname, 'Tactic Finder.html'),
  path.resolve(__dirname, '../../../../Tactic Finder.html'),
];

const dbPath = () => path.join(app.getPath('userData'), 'tactic-finder-db.json');

let mainWin = null;
let allowQuit = false;

function sendToWin(channel, payload) {
  if (mainWin && !mainWin.isDestroyed()) {
    mainWin.webContents.send(channel, payload);
  }
}

function buildMenu() {
  const isMac = process.platform === 'darwin';
  const nav = (label, view, accel) => ({
    label,
    accelerator: accel,
    click: () => sendToWin('bl-finder:navigate', view),
  });

  const template = [
    ...(isMac
      ? [{
          label: app.name,
          submenu: [
            { role: 'about' },
            { type: 'separator' },
            { label: 'Open Data Folder', click: () => shell.showItemInFolder(dbPath()) },
            { type: 'separator' },
            { role: 'hide' },
            { role: 'hideOthers' },
            { role: 'unhide' },
            { type: 'separator' },
            { label: 'Quit Tactic Finder', accelerator: 'CmdOrCtrl+Q', click: () => app.quit() },
          ],
        }]
      : []),
    {
      label: 'File',
      submenu: [
        { label: 'Import Team Export…', accelerator: 'CmdOrCtrl+O', click: () => sendToWin('bl-finder:action', 'import-team') },
        { label: 'Test Tactic File…', accelerator: 'CmdOrCtrl+T', click: () => sendToWin('bl-finder:action', 'test-tactic') },
        { type: 'separator' },
        { label: 'Export Database Backup…', click: () => sendToWin('bl-finder:action', 'export-db') },
        { label: 'Open Data Folder', click: () => {
          const p = dbPath();
          if (fs.existsSync(p)) shell.showItemInFolder(p);
          else shell.openPath(path.dirname(p));
        }},
        { type: 'separator' },
        { label: 'Exit', accelerator: isMac ? 'CmdOrCtrl+Q' : 'Alt+F4', click: () => app.quit() },
      ],
    },
    {
      label: 'Navigate',
      submenu: [
        nav('Main Menu', 'home', 'CmdOrCtrl+1'),
        nav('My Team Finder', 'team', 'CmdOrCtrl+2'),
        nav('General Search', 'general', 'CmdOrCtrl+3'),
        nav('Test Tactic', 'test', 'CmdOrCtrl+4'),
        { type: 'separator' },
        nav('Tactic Library', 'library', 'CmdOrCtrl+5'),
        nav('Run History', 'history', 'CmdOrCtrl+6'),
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
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  // Running unpackaged (`npm start`): give the Dock the app's own icon too
  if (process.platform === 'darwin' && !app.isPackaged && app.dock) {
    const iconPath = path.join(__dirname, 'build', 'icon.png');
    if (fs.existsSync(iconPath)) app.dock.setIcon(iconPath);
  }
  mainWin = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 920,
    minHeight: 620,
    title: 'Brothers League · Tactic Finder',
    backgroundColor: '#0b0e14',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWin.on('close', (e) => {
    if (allowQuit) return;
    // Allow close immediately; renderer sets beforeunload if a run is active
    const choice = dialog.showMessageBoxSync(mainWin, {
      type: 'question',
      buttons: ['Cancel', 'Exit Tactic Finder'],
      defaultId: 1,
      cancelId: 0,
      title: 'Exit Tactic Finder',
      message: 'Exit Brothers League Tactic Finder?',
      detail: 'All saved tactics, run history, and imported teams are stored automatically.',
    });
    if (choice === 0) e.preventDefault();
    else allowQuit = true;
  });

  const htmlPath = HTML_CANDIDATES.find((p) => fs.existsSync(p));
  if (!htmlPath) {
    mainWin.loadURL(`data:text/html,<body style="background:#0d131a;color:#edf2f7;font-family:system-ui;padding:40px"><h2>Tactic Finder.html not found</h2><p>Run <code>npm run finder -- page</code> from <code>brothers-league/</code> first.</p></body>`);
    return;
  }
  mainWin.loadFile(htmlPath);
}

/* ---- IPC handlers ---- */
ipcMain.handle('bl-finder:save-file', async (event, filename, content) => {
  const win = BrowserWindow.fromWebContents(event.sender) ?? mainWin;
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: 'Save file',
    defaultPath: filename,
    filters: [{ name: 'JSON Files', extensions: ['json'] }, { name: 'All Files', extensions: ['*'] }],
  });
  if (canceled || !filePath) return false;
  fs.writeFileSync(filePath, content, 'utf8');
  return true;
});

ipcMain.handle('bl-finder:load-db', async () => {
  const p = dbPath();
  if (!fs.existsSync(p)) return null;
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return null;
  }
});

ipcMain.handle('bl-finder:save-db', async (_event, db) => {
  try {
    const p = dbPath();
    fs.mkdirSync(path.dirname(p), { recursive: true });
    const tmp = `${p}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
    fs.renameSync(tmp, p);
    return true;
  } catch {
    return false;
  }
});

ipcMain.handle('bl-finder:get-db-path', async () => dbPath());

ipcMain.handle('bl-finder:open-data-folder', async () => {
  const p = dbPath();
  fs.mkdirSync(path.dirname(p), { recursive: true });
  if (fs.existsSync(p)) shell.showItemInFolder(p);
  else await shell.openPath(path.dirname(p));
  return true;
});

ipcMain.handle('bl-finder:quit', async () => {
  allowQuit = true;
  app.quit();
});

app.whenReady().then(() => {
  buildMenu();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      allowQuit = false;
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
