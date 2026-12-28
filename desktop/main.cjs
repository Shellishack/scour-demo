const { app, BrowserWindow } = require('electron')
const { spawn } = require('node:child_process')
const path = require('node:path')
const { randomUUID } = require('node:crypto')
const origin = 'http://127.0.0.1:3038'
let server
app.whenReady().then(async () => {
  const root = path.resolve(__dirname, '..')
  const token = randomUUID()
  server = spawn('node', ['server.mjs', '--production'], {
    cwd: root,
    env: { ...process.env, FORMA_DESKTOP_TOKEN: token, FORMA_PORT: '3038' },
    windowsHide: true,
    stdio: 'inherit',
  })
  const win = new BrowserWindow({
    width: 1480,
    height: 960,
    minWidth: 440,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      partition: 'persist:forma-desktop',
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
  win.webContents.session.on('will-download', (_, item, contents) => {
    if (
      contents !== win.webContents ||
      item.getFilename() !== 'forma-study.glb'
    )
      return
    const file = 'forma-study-' + randomUUID().slice(0, 8) + '.glb'
    item.setSavePath(path.join(app.getPath('downloads'), file))
    item.once('done', (_, state) => {
      if (!contents.isDestroyed())
        contents.send('forma-export', state === 'completed' ? file : null)
    })
  })
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (
      /^https:\/\/www\.morentz\.com\/products\/[\w-]+$/.test(url) ||
      /^https:\/\/scour\.design\/(products\/|tables\b|seating\b|storage\b|lighting\b|decor\b|outdoor\b)/.test(
        url,
      )
    )
      require('electron').shell.openExternal(url)
    return { action: 'deny' }
  })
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
