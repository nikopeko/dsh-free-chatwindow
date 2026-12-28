/*
 * Logic verification for companion/main.cjs with Electron replaced by a
 * small in-process mock. Covers always-on-top creation, collapse, edge
 * peeking/unpeeking, bubble drag + nearest-edge snap, expand, and resize.
 * Not shipped in the plugin bundle.
 */
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { EventEmitter } = require('node:events')
const Module = require('node:module')

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const workArea = { x: 0, y: 0, width: 1920, height: 1040 }
const cursor = { x: 20, y: 20 }
const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'fcw-main-test-'))
const sent = []
const shellCalls = []
const ipcHandlers = new Map()
let created = null

// A previous session may have been collapsed to the edge bubble. Startup must
// still show the expanded desktop window when DSH launches.
fs.mkdirSync(path.join(userData, 'dsh-free-chatwindow-companion'), { recursive: true })
fs.writeFileSync(
  path.join(userData, 'dsh-free-chatwindow-companion', 'window-state.json'),
  JSON.stringify({ width: 392, height: 664, side: 'right', ballTop: 200, collapsed: true }),
)

class FakeWindow extends EventEmitter {
  constructor(options) {
    super()
    this.options = options
    this.bounds = { x: options.x, y: options.y, width: options.width, height: options.height }
    this.topmost = false
    this.skipTaskbar = options.skipTaskbar === true
    this.minimized = false
    this.destroyed = false
    this.visible = false
    this.loadedUrls = []
    this.webContents = new EventEmitter()
    this.webContents.send = (channel, value) => sent.push([channel, value])
    this.webContents.setWindowOpenHandler = () => {}
    this.webContents.on = this.webContents.on.bind(this.webContents)
    created = this
  }
  getBounds() { return Object.assign({}, this.bounds) }
  setBounds(next) {
    this.bounds = {
      x: Math.round(next.x), y: Math.round(next.y),
      width: Math.round(next.width), height: Math.round(next.height),
    }
    this.emit('resize')
  }
  setAlwaysOnTop(flag, level) { this.topmost = flag === true; this.topmostLevel = level }
  setMinimizable(flag) { this.minimizable = flag === true }
  setVisibleOnAllWorkspaces() {}
  setSkipTaskbar(flag) { this.skipTaskbar = flag === true }
  loadURL(url) { this.loadedUrls.push(url); return Promise.resolve() }
  show() { this.visible = true }
  showInactive() { this.visible = true }
  focus() {}
  isMinimized() { return this.minimized }
  isVisible() { return this.visible }
  restore() {
    if (!this.minimized) return
    this.minimized = false
    this.emit('restore')
  }
  isDestroyed() { return this.destroyed }
}

const fakeElectron = {
  app: Object.assign(new EventEmitter(), {
    paths: { appData: userData, userData: path.join(userData, 'user-data') },
    setPath(name, value) { this.paths[name] = value },
    getPath(name) { return this.paths[name] },
    requestSingleInstanceLock() { return true },
    whenReady() { return Promise.resolve() },
    quit() {},
    appUserModelIds: [],
    setAppUserModelId(id) { this.appUserModelIds.push(id) },
  }),
  BrowserWindow: FakeWindow,
  ipcMain: {
    on(channel, handler) { ipcHandlers.set(channel, handler) },
    handle(channel, handler) { ipcHandlers.set(channel, handler) },
  },
  screen: {
    getPrimaryDisplay() { return { workArea: Object.assign({}, workArea) } },
    getDisplayMatching() { return { workArea: Object.assign({}, workArea) } },
    getCursorScreenPoint() { return Object.assign({}, cursor) },
    on() {},
  },
  shell: {
    async openExternal(url) { shellCalls.push(['external', url]) },
    async openPath(filePath) { shellCalls.push(['path', filePath]); return '' },
  },
}

const originalLoad = Module._load
Module._load = function (request, parent, isMain) {
  if (request === 'electron') return fakeElectron
  return originalLoad.call(this, request, parent, isMain)
}

process.argv = process.argv.slice(0, 2).concat(['--url=http://127.0.0.1:17321/overlay?token=test-token'])
require('../companion/main.cjs')

const senderEvent = (payload) => ({ sender: created.webContents, payload })
const fire = (channel, ...args) => {
  const handler = ipcHandlers.get(channel)
  assert.equal(typeof handler, 'function', 'handler registered for ' + channel)
  return handler({ sender: created.webContents }, ...args)
}

async function main() {
  await sleep(30)
  assert.ok(created, 'BrowserWindow created')
  assert.equal(created.options.frame, false)
  assert.equal(created.options.transparent, true)
  assert.equal(created.options.alwaysOnTop, true)
  assert.equal(created.options.hasShadow, false, 'frameless window has no unnatural native shadow')
  assert.equal(created.skipTaskbar, true, 'floating companion has no taskbar button even while expanded')
  assert.equal(created.topmost, true)
  assert.equal(created.topmostLevel, 'screen-saver')
  assert.equal(created.options.webPreferences.contextIsolation, true)
  assert.equal(created.options.webPreferences.nodeIntegration, false)
  assert.equal(created.options.minimizable, false, 'the companion cannot enter the broken native minimized state')
  assert.equal(created.options.skipTaskbar, true, 'floating companion stays out of the taskbar')
  assert.notEqual(created.options.webPreferences.backgroundThrottling, false, 'transparent window keeps normal background throttling')
  assert.ok(fakeElectron.app.appUserModelIds.includes('com.dsh.free-chatwindow.companion'), 'companion gets its own Windows taskbar identity')
  assert.deepEqual(created.loadedUrls, ['http://127.0.0.1:17321/overlay?token=test-token'], 'initial local overlay URL loads')
  // A second instance must not be able to navigate the preload-enabled window
  // to an arbitrary page; only the exact same local overlay target is accepted.
  fakeElectron.app.emit('second-instance', {}, ['app', '--url=http://evil.example/overlay?token=test-token'])
  fakeElectron.app.emit('second-instance', {}, ['app', '--url=http://127.0.0.1:17321/overlay?token=other-token'])
  fakeElectron.app.emit('second-instance', {}, ['app', '--url=http://127.0.0.1:17321/other?token=test-token'])
  fakeElectron.app.emit('second-instance', {}, ['app', '--url=https://127.0.0.1:17321/overlay?token=test-token'])
  assert.equal(created.loadedUrls.length, 1, 'second-instance ignores external, other-token, other-path, and non-http targets')
  fakeElectron.app.emit('second-instance', {}, ['app', '--url=http://127.0.0.1:17321/overlay?token=test-token'])
  assert.equal(created.loadedUrls.length, 2, 'second-instance may reload the same local overlay target')
  // Default expanded window sits at the bottom-right of the work area.
  assert.deepEqual(created.bounds, { x: 1508, y: 356, width: 392, height: 664 })
  created.emit('ready-to-show')
  assert.equal(created.visible, true)
  assert.ok(sent.some(([ch, value]) => ch === 'fcw:collapsed' && value === false))
  assert.ok(sent.some(([ch, value]) => ch === 'fcw:side' && value === 'right'))

  // Markdown links may open web/mail links and files only inside the active session directory.
  const openExternal = ipcHandlers.get('fcw:open-external')
  assert.equal(typeof openExternal, 'function')
  assert.deepEqual(await openExternal({ sender: created.webContents }, 'https://example.com/a?b=1'), { ok: true })
  assert.deepEqual(shellCalls.at(-1), ['external', 'https://example.com/a?b=1'])
  assert.deepEqual(await openExternal({ sender: created.webContents }, 'file:///C:/Windows/System32/cmd.exe'), { ok: false })
  assert.deepEqual(await openExternal({ sender: created.webContents }, 'javascript:alert(1)'), { ok: false })
  const openPath = ipcHandlers.get('fcw:open-path')
  assert.equal(typeof openPath, 'function')
  const allowedFile = path.join(userData, 'link-target.txt')
  fs.writeFileSync(allowedFile, 'ok')
  assert.deepEqual(await openPath({ sender: created.webContents }, allowedFile, userData), { ok: true, error: '' })
  assert.deepEqual(shellCalls.at(-1), ['path', allowedFile])
  assert.deepEqual(await openPath({ sender: created.webContents }, 'C:/Windows/win.ini', userData), { ok: false })
  assert.deepEqual(await openPath({ sender: created.webContents }, path.join(userData, '..', 'outside.txt'), userData), { ok: false })
  assert.deepEqual(await openPath({ sender: created.webContents }, userData, path.dirname(userData)), { ok: true, error: '' })
  const blockedExe = path.join(userData, 'dropped.exe')
  fs.writeFileSync(blockedExe, 'not really executable')
  const shellCountBeforeExe = shellCalls.length
  assert.deepEqual(await openPath({ sender: created.webContents }, blockedExe, userData), { ok: false, error: 'executable link refused' }, 'local links never launch executables/scripts/shortcuts')
  assert.equal(shellCalls.length, shellCountBeforeExe, 'blocked executable never reaches shell.openPath')
  const readImage = ipcHandlers.get('fcw:read-image')
  assert.equal(typeof readImage, 'function')
  const imageFile = path.join(userData, 'preview.png')
  fs.writeFileSync(imageFile, Buffer.from([0x89, 0x50, 0x4e, 0x47]))
  const imageResult = await readImage({ sender: created.webContents }, imageFile, userData)
  assert.equal(imageResult.ok, true)
  assert.match(imageResult.dataUrl, /^data:image\/png;base64,/)
  assert.deepEqual(await readImage({ sender: created.webContents }, 'C:/Windows/win.ini', userData), { ok: false })
  const textFile = path.join(userData, 'not-image.txt')
  fs.writeFileSync(textFile, 'hello')
  assert.deepEqual(await readImage({ sender: created.webContents }, textFile, userData), { ok: false })

  // Collapse -> 56px bubble at the nearest right edge.
  fire('fcw:collapse')
  assert.deepEqual(created.bounds, { x: 1864, y: 390, width: 56, height: 56 })
  assert.equal(created.skipTaskbar, true)
  assert.ok(sent.some(([ch, value]) => ch === 'fcw:collapsed' && value === true))

  // With the pointer away, the bubble peeks half off-screen.
  cursor.x = 20; cursor.y = 20
  await sleep(2150)
  assert.equal(created.bounds.x, 1894, 'peeked 30px past the right edge')
  assert.equal(created.bounds.width, 56)

  // Pointer approaching the visible strip slides the bubble back in.
  cursor.x = 1900; cursor.y = 400
  await sleep(450)
  assert.equal(created.bounds.x, 1864, 'unpeeked on hover')

  // Drag the bubble across the screen and release: snaps to the left edge.
  cursor.x = 20; cursor.y = 20
  fire('fcw:bubble-drag-start', 1900, 400)
  fire('fcw:bubble-drag-move', 700, 500)
  assert.equal(created.bounds.x, 664)
  assert.equal(created.bounds.y, 490)
  fire('fcw:bubble-drag-end', true)
  await sleep(320)
  assert.equal(created.bounds.x, 0, 'snapped to the left edge')
  assert.equal(created.bounds.y, 490)
  assert.equal(created.bounds.width, 56)
  assert.ok(sent.some(([ch, value]) => ch === 'fcw:side' && value === 'left'), 'docking side reaches the renderer')

  // A click (no drag) expands the chat near the docked side; it stays out of the taskbar.
  fire('fcw:bubble-drag-start', 20, 510)
  fire('fcw:bubble-drag-end', false)
  assert.equal(created.bounds.x, 14)
  assert.equal(created.bounds.y, 368)
  assert.equal(created.bounds.width, 392)
  assert.equal(created.bounds.height, 664)
  assert.equal(created.skipTaskbar, true)
  assert.ok(sent.some(([ch, value]) => ch === 'fcw:collapsed' && value === false))

  // Custom resize handle: shrink with minimum clamping, then end saves size.
  fire('fcw:resize-start', 500, 500)
  fire('fcw:resize-move', 200, 300)
  assert.equal(created.bounds.width, 330)
  assert.equal(created.bounds.height, 464)
  assert.equal(created.bounds.x, 14)
  assert.equal(created.bounds.y, 368)
  fire('fcw:resize-move', 900, 900)
  assert.ok(created.bounds.width > 330)
  assert.ok(created.bounds.height > 464)
  fire('fcw:resize-end')
  const resized = Object.assign({}, created.bounds)

  // Collapse again: center is on the left half, so it docks to the left edge.
  fire('fcw:collapse')
  assert.deepEqual(created.bounds, { x: 0, y: 402, width: 56, height: 56 })
  // Expand remembers the resized dimensions.
  fire('fcw:expand')
  assert.equal(created.bounds.width, resized.width)
  assert.equal(created.bounds.height, resized.height)
  assert.equal(created.bounds.x, 14)

  // Left dock peeks off the left edge and returns on hover.
  fire('fcw:collapse')
  cursor.x = 500; cursor.y = 500
  await sleep(2150)
  assert.equal(created.bounds.x, -30, 'peeked 30px past the left edge')
  cursor.x = 5; cursor.y = 420
  await sleep(450)
  assert.equal(created.bounds.x, 0, 'returned from the left edge on hover')

  // Topmost is reasserted on every expand/collapse path.
  assert.equal(created.topmost, true)
  // If Windows sends minimize (for example from a shell "minimize all"),
  // Electron's minimize event cannot be cancelled; recover on the next tick
  // instead of leaving a minimized transparent always-on-top window.
  fire('fcw:expand')
  assert.ok(created.bounds.width > 200)
  const expandedBeforeMinimize = Object.assign({}, created.bounds)
  created.minimized = true
  created.emit('minimize')
  await sleep(30)
  assert.equal(created.minimized, false, 'minimize is recovered on the next tick')
  assert.equal(created.topmost, true, 'topmost is reasserted after minimize recovery')
  assert.deepEqual(created.bounds, expandedBeforeMinimize, 'recovery preserves the expanded geometry')
  created.minimized = true
  created.emit('restore')
  await sleep(30)
  assert.equal(created.minimized, false)
  assert.equal(created.topmost, true)
  console.log('main process logic test passed:', {
    workArea: workArea.width + 'x' + workArea.height,
    resized: resized.width + 'x' + resized.height,
    finalBounds: created.bounds,
  })
  process.exit(0)
}

main().catch((error) => {
  console.error('MAIN LOGIC TEST FAILED', error)
  try { fs.rmSync(userData, { recursive: true, force: true }) } catch (e) { /* ignore */ }
  process.exit(1)
})
