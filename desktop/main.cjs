const { app, BrowserWindow } = require('electron')
const { spawn } = require('node:child_process')
const path = require('node:path')
const { randomUUID } = require('node:crypto')
const origin = 'http://127.0.0.1:3037'
let server
app.whenReady().then(async () => {
  const root = path.resolve(__dirname, '..')
  const token = randomUUID()
  server = spawn('node', ['server.mjs', '--production'], {
    cwd: root,
    env: { ...process.env, FORMA_DESKTOP_TOKEN: token },
    windowsHide: true,
    stdio: 'ignore',
  })
  const win = new BrowserWindow({
    width: 1480,
    height: 960,
    minWidth: 440,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      partition: 'forma-desktop',
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  })
  win.webContents.session.webRequest.onBeforeSendHeaders(
    { urls: [origin + '/api/generate'] },
    (details, done) => {
      if (details.webContentsId === win.webContents.id)
        details.requestHeaders['X-Forma-Desktop'] = token
      done({ requestHeaders: details.requestHeaders })
    },
  )
  server.on('exit', () => app.quit())
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (event, url) => {
    if (new URL(url).origin !== origin) event.preventDefault()
  })
  for (let i = 0; i < 100; i++) {
    const ready = await fetch(origin + '/studio.html').catch(() => null)
    if (ready?.ok) {
      await win.loadURL(origin + '/studio.html')
      return
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  app.quit()
})
app.on('window-all-closed', () => app.quit())
app.on('will-quit', () => server?.kill())
