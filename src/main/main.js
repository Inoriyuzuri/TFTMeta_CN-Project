'use strict';
const { app, BrowserWindow, Menu, Tray, globalShortcut, ipcMain, nativeImage, screen } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { fetchMeta } = require('../core/source');

const REFRESH_MS = 3 * 60 * 60 * 1000;
const RETRY_MS = 2 * 60 * 1000;
const file = (name) => path.join(app.getPath('userData'), name);

function readJson(name, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file(name), 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJson(name, data) {
  try {
    fs.writeFileSync(file(name), JSON.stringify(data));
  } catch (err) {
    console.error(`Could not save ${name}:`, err.message);
  }
}

let win;
let tray;
let settings;
let locked = false;
let inFlight = null;
let retryTimer;
// Window height to go back to when compact mode ends; null while not compact.
let fullHeight = null;

function refresh() {
  inFlight ||= fetchMeta()
    .then((meta) => {
      writeJson('meta.json', meta);
      return { meta, error: null };
    })
    .catch((err) => ({ meta: readJson('meta.json', null), error: err.message }))
    .then((result) => {
      win?.webContents.send('meta', result);
      // E.g. started before the network was up: don't wait hours for the next try.
      clearTimeout(retryTimer);
      if (result.error) retryTimer = setTimeout(refresh, RETRY_MS);
      return result;
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

function saveSettings(patch) {
  Object.assign(settings, patch);
  writeJson('settings.json', settings);
}

function setLocked(next) {
  locked = next;
  win.setIgnoreMouseEvents(locked, { forward: true });
  win.setFocusable(!locked);
  win.webContents.send('locked', locked);
  buildTrayMenu();
}

function hide() {
  win.hide();
  for (const accelerator of Object.keys(BROWSE_KEYS)) globalShortcut.unregister(accelerator);
}

function show() {
  win.showInactive();
  register(BROWSE_KEYS);
}

function toggleVisible() {
  if (win.isVisible()) hide();
  else show();
}

/** Resizes to the renderer's content height in compact mode; 0 restores the previous height. */
function fit(height) {
  const bounds = win.getBounds();
  if (height > 0) {
    fullHeight ??= bounds.height;
    const frame = bounds.height - win.getContentBounds().height;
    win.setBounds({ ...bounds, height: Math.round(height) + frame });
  } else if (fullHeight !== null) {
    win.setBounds({ ...bounds, height: fullHeight });
    fullHeight = null;
  }
}

const setOpacity = (percent) => win.setOpacity(Math.min(100, Math.max(35, Number(percent) || 95)) / 100);

const TOGGLE_KEYS = {
  'Alt+T': toggleVisible,
  'Alt+L': () => setLocked(!locked),
  'Alt+C': () => win.webContents.send('compact'),
};

// Released while the overlay is hidden: Alt+Left/Right is also "back/forward" in browsers.
const BROWSE_KEYS = {
  'Alt+Left': () => win.webContents.send('step', -1),
  'Alt+Right': () => win.webContents.send('step', 1),
  'Alt+Down': () => win.webContents.send('cycle'),
};

function register(keys) {
  for (const [accelerator, action] of Object.entries(keys)) globalShortcut.register(accelerator, action);
}

function buildTrayMenu() {
  tray?.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Show / hide  (Alt+T)', click: toggleVisible },
      { label: 'Click-through  (Alt+L)', type: 'checkbox', checked: locked, click: () => setLocked(!locked) },
      { label: 'Refresh data', click: refresh },
      { type: 'separator' },
      { label: 'Quit', click: () => app.quit() },
    ]),
  );
}

function trayIcon() {
  const size = 16;
  const pixels = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // BGRA gold diamond
      if (Math.abs(x - 7.5) + Math.abs(y - 7.5) <= 8) pixels.set([60, 180, 230, 255], (y * size + x) * 4);
    }
  }
  return nativeImage.createFromBitmap(pixels, { width: size, height: size });
}

function initialBounds() {
  const saved = settings.bounds;
  const onScreen =
    saved &&
    screen.getAllDisplays().some(({ workArea: a }) => {
      return saved.x < a.x + a.width - 40 && saved.x + saved.width > a.x + 40 && saved.y >= a.y && saved.y < a.y + a.height - 40;
    });
  if (onScreen) return saved;
  const { workArea } = screen.getPrimaryDisplay();
  const width = 420;
  const height = Math.min(720, workArea.height - 80);
  return { width, height, x: workArea.x + workArea.width - width - 20, y: workArea.y + 40 };
}

function createWindow() {
  win = new BrowserWindow({
    ...initialBounds(),
    minWidth: 360,
    minHeight: 260,
    frame: false,
    // Not `transparent`: Electron cannot reliably resize transparent windows. Opacity is set on the window instead.
    backgroundColor: '#111522',
    alwaysOnTop: true,
    skipTaskbar: true,
    fullscreenable: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  setOpacity(settings.opacity);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event) => event.preventDefault());

  let timer;
  const remember = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const bounds = win.getBounds();
      saveSettings({ bounds: { ...bounds, height: fullHeight ?? bounds.height } });
    }, 400);
  };
  win.on('move', remember);
  win.on('resize', remember);
  win.on('closed', () => {
    clearTimeout(timer);
    win = null;
  });
  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => win && show());

  app.whenReady().then(() => {
    settings = readJson('settings.json', {});

    ipcMain.handle('init', () => {
      const failedHotkeys = Object.keys({ ...TOGGLE_KEYS, ...BROWSE_KEYS }).filter((k) => !globalShortcut.isRegistered(k));
      return { settings, locked, meta: readJson('meta.json', null), failedHotkeys };
    });
    ipcMain.handle('refresh', refresh);
    ipcMain.on('save', (_e, patch) => {
      const { lang, opacity, selected, pinned } = patch || {};
      saveSettings(JSON.parse(JSON.stringify({ lang, opacity, selected, pinned })));
    });
    ipcMain.on('hide', hide);
    ipcMain.on('opacity', (_e, percent) => setOpacity(percent));
    ipcMain.on('fit', (_e, height) => fit(height));
    ipcMain.on('quit', () => app.quit());

    register(TOGGLE_KEYS);
    register(BROWSE_KEYS);
    createWindow();
    tray = new Tray(trayIcon());
    tray.setToolTip('TFT Meta CN');
    tray.on('click', toggleVisible);
    buildTrayMenu();
    setInterval(refresh, REFRESH_MS);
  });

  app.on('will-quit', () => globalShortcut.unregisterAll());
  app.on('window-all-closed', () => app.quit());
}
