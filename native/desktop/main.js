// Pawly desktop app (Windows, Mac, Linux): a window that opens the live site.
// The same site as the phone app, so every update on GitHub Pages arrives here at once.
const { app, BrowserWindow, Menu, shell, session } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const CFG = require('./app-config.json');          // written by build.mjs from native/apps.json
const START = new URL(CFG.url);
const SCOPE = START.origin + START.pathname;        // e.g. https://sargis-ma.github.io/Pawly/

// Only the app's own pages and Supabase/Sentry run inside the window;
// every other link (maps, phone, mail, Instagram…) opens in the normal browser.
const inScope = (url) => { try { return url.startsWith(SCOPE) || (CFG.alsoInApp || []).some(p => url.startsWith(p)); } catch { return false; } };

if (!app.requestSingleInstanceLock()) app.quit();

const stateFile = () => path.join(app.getPath('userData'), 'window.json');
function loadBounds() { try { return JSON.parse(fs.readFileSync(stateFile(), 'utf8')); } catch { return {}; } }

let win;
function createWindow() {
  const b = loadBounds();
  win = new BrowserWindow({
    width: b.width || 1200,
    height: b.height || 820,
    x: b.x, y: b.y,
    minWidth: 360, minHeight: 560,
    title: CFG.name,
    backgroundColor: CFG.backgroundColor,
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    show: false,
    webPreferences: { contextIsolation: true, sandbox: true, spellcheck: true },
  });
  win.once('ready-to-show', () => win.show());
  win.on('close', () => { try { fs.writeFileSync(stateFile(), JSON.stringify(win.getBounds())); } catch {} });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (inScope(url)) { win.loadURL(url); return { action: 'deny' }; }
    if (/^(https?|mailto|tel):/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!inScope(url)) { e.preventDefault(); if (/^(https?|mailto|tel):/.test(url)) shell.openExternal(url); }
  });
  // No internet on first start: show a short message instead of a blank window.
  win.webContents.on('did-fail-load', (_e, code, _desc, url, isMain) => {
    if (!isMain || code === -3) return;
    win.loadFile(path.join(__dirname, 'offline.html'), { query: { retry: url || CFG.url } });
  });
  win.loadURL(CFG.url);
}

app.whenReady().then(() => {
  // Notifications and location (for "near you") are asked by the site itself; allow them.
  session.defaultSession.setPermissionRequestHandler((_wc, perm, cb, details) => {
    const ok = ['notifications', 'geolocation', 'clipboard-sanitized-write', 'media', 'fullscreen'].includes(perm);
    cb(ok && inScope(details.requestingUrl || ''));
  });
  if (process.platform === 'darwin') {
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      { role: 'appMenu' }, { role: 'editMenu' },
      { label: 'View', submenu: [{ role: 'reload' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }] },
      { role: 'windowMenu' },
    ]));
  } else {
    Menu.setApplicationMenu(null);
  }
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
