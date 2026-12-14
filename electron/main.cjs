// Electron wrapper: loads the built web app (dist/) in a desktop window.
const { app, BrowserWindow, shell, Menu } = require('electron')
const path = require('node:path')

const isDev = !app.isPackaged && process.env.ELECTRON_DEV_URL

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 380,
    minHeight: 600,
    title: 'InvestInfo',
    icon: path.join(__dirname, 'icon.png'),
    backgroundColor: '#F7F7FB',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  if (isDev) win.loadURL(process.env.ELECTRON_DEV_URL)
  else win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))

  // External links (annonces, Supabase e-mails…) open in the default browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (e, url) => {
    if (/^https?:/.test(url) && !url.startsWith(process.env.ELECTRON_DEV_URL ?? '\0')) {
      e.preventDefault()
      shell.openExternal(url)
    }
  })
}

Menu.setApplicationMenu(null)
app.whenReady().then(() => {
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
