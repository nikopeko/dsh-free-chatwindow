/*
 * Desktop companion main process for dsh-free-chatwindow.
 *
 * Runs inside an independent Electron window (the DSH Desktop Electron
 * runtime is reused from a hard-linked cache directory). The window is
 * frameless, transparent and always-on-top across other applications.
 *
 * Collapsing turns it into a 56px bubble that can be dragged and snaps to
 * the nearest left/right edge of the current display. A docked bubble peeks
 * half off-screen and slides back in when the pointer approaches; clicking
 * expands the chat again.
 */
'use strict'

const { app, BrowserWindow, ipcMain, screen, shell } = require('electron')
const path = require('node:path')
const fs = require('node:fs')

const BALL = 56
const DEFAULT_WIDTH = 392
const DEFAULT_HEIGHT = 664
const MIN_WIDTH = 330
const MIN_HEIGHT = 440
const PEEK_OFFSET = 30
const PEEK_DELAY = 1500
const PEEK_AFTER_LEAVE = 1100
const EDGE_INSET = 14

function clamp(n, min, max) {
  return Math.min(Math.max(n, min), max)
}

function parseUrl(argv) {
  for (const arg of argv || []) {
    if (typeof arg === 'string' && arg.startsWith('--url=')) return arg.slice('--url='.length)
  }
  return ''
}

function isLocalOverlayUrl(value) {
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'http:' && parsed.hostname === '127.0.0.1' &&
      /^\d+$/.test(parsed.port) && parsed.pathname === '/overlay' &&
      !!parsed.searchParams.get('token')
  } catch (error) { return false }
}

function isSameOverlayTarget(candidate, current) {
  try {
    const next = new URL(candidate)
    const active = new URL(current)
    return next.origin === active.origin && next.pathname === active.pathname &&
      next.searchParams.get('token') === active.searchParams.get('token')
  } catch (error) { return false }
}

try {
  app.setPath('userData', path.join(app.getPath('appData'), 'dsh-free-chatwindow-companion'))
} catch (error) { /* default userData is fine */ }
try {
  // Give the companion its own Windows taskbar identity; the runtime shares
  // the DSH executable, and minimizing the main DSH window must never minimize
  // this always-on-top transparent window as part of the same app group.
  if (typeof app.setAppUserModelId === 'function') {
    app.setAppUserModelId('com.dsh.free-chatwindow.companion')
  }
} catch (error) { /* ignore unsupported platform */ }

let currentUrl = parseUrl(process.argv)
let win = null
let collapsed = false
let expandedSize = { width: DEFAULT_WIDTH, height: DEFAULT_HEIGHT }
let side = 'right'
let ballTop = null
let peeked = false
let draggingBubble = false
let dragStart = null
let resizeStart = null
let animTimer = null
let pollTimer = null
let lastHot = 0
let collapsedAt = 0
let stateFile = ''
let stateLoaded = false
let quitRequested = false

function loadState() {
  if (stateLoaded) return
  stateLoaded = true
  try {
    stateFile = path.join(app.getPath('userData'), 'window-state.json')
    const raw = JSON.parse(fs.readFileSync(stateFile, 'utf8'))
    if (raw && typeof raw === 'object') {
      if (Number.isFinite(raw.width)) expandedSize.width = clamp(raw.width, 240, 1400)
      if (Number.isFinite(raw.height)) expandedSize.height = clamp(raw.height, 320, 1600)
      if (raw.side === 'left' || raw.side === 'right') side = raw.side
      if (Number.isFinite(raw.ballTop)) ballTop = raw.ballTop
      // Always start visible on the desktop when DSH launches. Collapsing to
      // the edge bubble is a within-session action, not a startup state.
      collapsed = false
    }
  } catch (error) { /* first launch */ }
}

function saveState() {
  try {
    if (!stateFile) stateFile = path.join(app.getPath('userData'), 'window-state.json')
    fs.mkdirSync(path.dirname(stateFile), { recursive: true })
    fs.writeFileSync(stateFile, JSON.stringify({
      width: Math.round(expandedSize.width),
      height: Math.round(expandedSize.height),
      side,
      ballTop: ballTop === null ? null : Math.round(ballTop),
      collapsed: collapsed === true,
    }, null, 2))
  } catch (error) { /* persistence is best effort */ }
}

function workAreaFor(bounds) {
  try {
    if (bounds) return screen.getDisplayMatching(bounds).workArea
  } catch (error) { /* fall through */ }
  return screen.getPrimaryDisplay().workArea
}

function fitSize(wa, width, height) {
  const minW = Math.min(MIN_WIDTH, wa.width)
  const minH = Math.min(MIN_HEIGHT, wa.height)
  return {
    width: Math.round(clamp(width, minW, Math.max(minW, Math.min(1100, wa.width)))),
    height: Math.round(clamp(height, minH, Math.max(minH, Math.min(1400, wa.height)))),
  }
}

function fullBubbleX(wa, s) {
  return s === 'left' ? wa.x : wa.x + wa.width - BALL
}

function peekBubbleX(wa, s) {
  return s === 'left' ? wa.x - PEEK_OFFSET : wa.x + wa.width - BALL + PEEK_OFFSET
}

function sendCollapsed() {
  try {
    if (win && !win.isDestroyed()) {
      win.webContents.send('fcw:collapsed', collapsed)
      win.webContents.send('fcw:side', side)
    }
  } catch (error) { /* window closing */ }
}

function cancelAnim() {
  if (animTimer) {
    clearInterval(animTimer)
    animTimer = null
  }
}

function animateBounds(target, duration) {
  if (!win || win.isDestroyed() || win.isMinimized()) return
  cancelAnim()
  const start = win.getBounds()
  const started = Date.now()
  const dur = Math.max(1, duration || 150)
  animTimer = setInterval(() => {
    if (!win || win.isDestroyed() || win.isMinimized()) {
      cancelAnim()
      return
    }
    const t = Math.min(1, (Date.now() - started) / dur)
    const ease = 1 - Math.pow(1 - t, 3)
    win.setBounds({
      x: Math.round(start.x + (target.x - start.x) * ease),
      y: Math.round(start.y + (target.y - start.y) * ease),
      width: Math.round(start.width + (target.width - start.width) * ease),
      height: Math.round(start.height + (target.height - start.height) * ease),
    })
    if (t >= 1) cancelAnim()
  }, 16)
}

function startPolling() {
  if (pollTimer) return
  pollTimer = setInterval(tickCollapsed, 120)
}

function tickCollapsed() {
  if (!win || win.isDestroyed() || win.isMinimized() || !collapsed || draggingBubble || dragStart) return
  const bounds = win.getBounds()
  const wa = workAreaFor(bounds)
  const y = clamp(ballTop === null ? bounds.y : ballTop, wa.y, wa.y + wa.height - BALL)
  ballTop = y
  const fullX = fullBubbleX(wa, side)
  const peekX = peekBubbleX(wa, side)
  let cursor
  try { cursor = screen.getCursorScreenPoint() } catch (error) { return }
  const hot = cursor.x >= fullX - 5 && cursor.x <= fullX + BALL + 5 &&
    cursor.y >= y - 5 && cursor.y <= y + BALL + 5
  if (hot) {
    lastHot = Date.now()
    if (peeked) {
      peeked = false
      animateBounds({ x: fullX, y, width: BALL, height: BALL }, 130)
    }
    return
  }
  if (peeked) return
  const since = Date.now() - Math.max(lastHot, collapsedAt)
  const wait = lastHot > 0 ? PEEK_AFTER_LEAVE : PEEK_DELAY
  if (since > wait && bounds.x === fullX) {
    peeked = true
    animateBounds({ x: peekX, y, width: BALL, height: BALL }, 170)
  }
}

function collapseWindow() {
  if (!win || win.isDestroyed() || collapsed) return
  const bounds = win.getBounds()
  const wa = workAreaFor(bounds)
  expandedSize = { width: bounds.width, height: bounds.height }
  side = bounds.x + bounds.width / 2 < wa.x + wa.width / 2 ? 'left' : 'right'
  ballTop = clamp(bounds.y + Math.min(34, bounds.height / 2), wa.y, wa.y + wa.height - BALL)
  collapsed = true
  peeked = false
  draggingBubble = false
  dragStart = null
  resizeStart = null
  lastHot = 0
  collapsedAt = Date.now()
  saveState()
  cancelAnim()
  win.setBounds({ x: fullBubbleX(wa, side), y: ballTop, width: BALL, height: BALL })
  win.setAlwaysOnTop(true, 'screen-saver')
  sendCollapsed()
  startPolling()
}

function expandWindow() {
  if (!win || win.isDestroyed()) return
  if (!collapsed) {
    try { if (win.isMinimized()) win.restore() } catch (error) { /* ignore */ }
    win.show()
    win.focus()
    return
  }
  const bounds = win.getBounds()
  const wa = workAreaFor(bounds)
  const size = fitSize(wa, expandedSize.width, expandedSize.height)
  const y = clamp((ballTop === null ? bounds.y : ballTop) - 24, wa.y + 8, wa.y + wa.height - size.height - 8)
  const x = side === 'left' ? wa.x + EDGE_INSET : wa.x + wa.width - size.width - EDGE_INSET
  cancelAnim()
  collapsed = false
  peeked = false
  saveState()
  win.setBounds({ x: Math.round(x), y: Math.round(y), width: size.width, height: size.height })
  win.show()
  win.focus()
  win.setAlwaysOnTop(true, 'screen-saver')
  sendCollapsed()
}

function restoreOverlayChrome() {
  if (!win || win.isDestroyed() || quitRequested) return
  try { if (win.isMinimized()) win.restore() } catch (error) { /* ignore */ }
  try { if (!win.isVisible()) win.showInactive() } catch (error) { /* ignore */ }
  try { win.setAlwaysOnTop(true, 'screen-saver') } catch (error) { /* ignore */ }
  if (collapsed) {
    const bounds = win.getBounds()
    const wa = workAreaFor(bounds)
    const y = clamp(ballTop === null ? bounds.y : ballTop, wa.y, wa.y + wa.height - BALL)
    ballTop = y
    win.setBounds({ x: fullBubbleX(wa, side), y, width: BALL, height: BALL })
    sendCollapsed()
  }
}

function snapBubbleToNearestEdge() {
  if (!win || win.isDestroyed()) return
  const bounds = win.getBounds()
  const wa = workAreaFor(bounds)
  const center = bounds.x + bounds.width / 2
  const leftDistance = Math.abs(center - wa.x)
  const rightDistance = Math.abs(wa.x + wa.width - center)
  side = leftDistance <= rightDistance ? 'left' : 'right'
  ballTop = clamp(bounds.y, wa.y, wa.y + wa.height - BALL)
  collapsed = true
  peeked = false
  lastHot = Date.now()
  collapsedAt = Date.now()
  saveState()
  animateBounds({ x: fullBubbleX(wa, side), y: ballTop, width: BALL, height: BALL }, 170)
  startPolling()
  sendCollapsed()
}

function handleDisplayChange() {
  if (!win || win.isDestroyed()) return
  setTimeout(() => {
    if (!win || win.isDestroyed()) return
    if (collapsed) {
      const bounds = win.getBounds()
      const wa = workAreaFor(bounds)
      const y = clamp(ballTop === null ? bounds.y : ballTop, wa.y, wa.y + wa.height - BALL)
      ballTop = y
      cancelAnim()
      win.setBounds({ x: fullBubbleX(wa, side), y, width: BALL, height: BALL })
      peeked = false
      return
    }
    const bounds = win.getBounds()
    const wa = workAreaFor(bounds)
    const size = fitSize(wa, bounds.width, bounds.height)
    const x = clamp(bounds.x, wa.x, Math.max(wa.x, wa.x + wa.width - size.width))
    const y = clamp(bounds.y, wa.y, Math.max(wa.y, wa.y + wa.height - size.height))
    win.setBounds({ x: Math.round(x), y: Math.round(y), width: size.width, height: size.height })
    expandedSize = size
    saveState()
  }, 120)
}

function isTrustedSender(event) {
  return !!(win && !win.isDestroyed() && event && event.sender === win.webContents)
}

// Resolve a Markdown-authored local path only when it stays inside the active
// session directory, including after symlink resolution.
function resolveInsideRoot(filePath, root) {
  try {
    if (typeof filePath !== 'string' || typeof root !== 'string' || !filePath || !root) return null
    const resolvedFile = path.resolve(filePath.replace(/^file:\/\//i, ''))
    const resolvedRoot = path.resolve(root)
    const relative = path.relative(resolvedRoot, resolvedFile)
    if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) return null
    const realFile = fs.realpathSync(resolvedFile)
    const realRoot = fs.realpathSync(resolvedRoot)
    const realRelative = path.relative(realRoot, realFile)
    if (!realRelative || realRelative.startsWith('..') || path.isAbsolute(realRelative)) return null
    return realFile
  } catch (error) {
    return null
  }
}

// Local Markdown links may point at source/text/images under the session, but
// never launch an executable, script or shortcut by a single click.
const RISKY_OPEN_TARGET = /\.(?:exe|com|bat|cmd|ps1|vbs|vbe|js|jse|wsf|wsh|hta|lnk|scr|pif|reg|msi|msp|jar|cpl)$/i

function registerIpc() {
  ipcMain.handle('fcw:get-bounds', (event) => (
    isTrustedSender(event) && win && !win.isDestroyed() ? win.getBounds() : null
  ))

  ipcMain.handle('fcw:open-external', async (event, url) => {
    if (!isTrustedSender(event) || typeof url !== 'string') return { ok: false }
    try {
      const parsed = new URL(url)
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:' && parsed.protocol !== 'mailto:') {
        return { ok: false }
      }
      if (!shell || typeof shell.openExternal !== 'function') return { ok: false }
      await shell.openExternal(parsed.href)
      return { ok: true }
    } catch (error) {
      return { ok: false }
    }
  })

  ipcMain.handle('fcw:open-path', async (event, filePath, root) => {
    if (!isTrustedSender(event) || typeof filePath !== 'string' || typeof root !== 'string') return { ok: false }
    if (!filePath || !root) return { ok: false }
    try {
      // Existing files and directories under the active session directory are
      // both valid targets (the model often links a plugin/source folder).
      const resolvedFile = resolveInsideRoot(filePath, root)
      if (!resolvedFile) return { ok: false }
      if (RISKY_OPEN_TARGET.test(resolvedFile)) return { ok: false, error: 'executable link refused' }
      if (!shell || typeof shell.openPath !== 'function') return { ok: false }
      const error = await shell.openPath(resolvedFile)
      return { ok: !error, error: error || '' }
    } catch (error) {
      return { ok: false }
    }
  })

  ipcMain.handle('fcw:read-image', async (event, filePath, root) => {
    if (!isTrustedSender(event) || typeof filePath !== 'string' || typeof root !== 'string') return { ok: false }
    if (!filePath || !root) return { ok: false }
    try {
      const resolvedFile = resolveInsideRoot(filePath, root)
      if (!resolvedFile) return { ok: false }
      const types = {
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.webp': 'image/webp',
        '.gif': 'image/gif',
        '.avif': 'image/avif',
        '.bmp': 'image/bmp',
      }
      const type = types[path.extname(resolvedFile).toLowerCase()]
      if (!type) return { ok: false }
      const stat = fs.statSync(resolvedFile)
      if (!stat.isFile() || stat.size > 20 * 1024 * 1024) return { ok: false }
      const data = fs.readFileSync(resolvedFile)
      return { ok: true, dataUrl: 'data:' + type + ';base64,' + data.toString('base64') }
    } catch (error) {
      return { ok: false }
    }
  })

  // Bundled typography assets are read from the package itself so the default
  // Claude font works even while an older Host (without /fonts) is running.
  function bundledFontRoot() {
    // New Host builds copy the fonts beside this app. Older Host builds only
    // copy main/preload, but the app still lives under <plugin>/.runtime/...,
    // so fall back to the linked plugin's own companion/fonts directory.
    const candidates = [
      path.join(__dirname, 'fonts'),
      path.resolve(__dirname, '..', '..', '..', '..', 'companion', 'fonts'),
    ]
    for (const candidate of candidates) {
      if (fs.existsSync(path.join(candidate, 'manifest.json'))) return candidate
    }
    return candidates[0]
  }

  function bundledFontPath(fontName) {
    if (typeof fontName !== 'string' || !fontName) return null
    if (fontName.indexOf('\\') >= 0 || fontName.indexOf('..') >= 0) return null
    const segments = fontName.split('/')
    if (segments.length > 3 || !segments.every((segment) => /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(segment))) return null
    const types = { '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf' }
    if (!types[path.extname(fontName).toLowerCase()]) return null
    return path.join(bundledFontRoot(), fontName)
  }

  ipcMain.handle('fcw:read-font', async (event, fontName) => {
    if (!isTrustedSender(event)) return { ok: false }
    const fontPath = bundledFontPath(fontName)
    if (!fontPath) return { ok: false }
    try {
      const stat = fs.statSync(fontPath)
      if (!stat.isFile() || stat.size > 48 * 1024 * 1024) return { ok: false }
      return { ok: true, data: fs.readFileSync(fontPath) }
    } catch (error) {
      return { ok: false }
    }
  })

  ipcMain.handle('fcw:read-fonts', async (event, fontNames) => {
    if (!isTrustedSender(event) || !Array.isArray(fontNames) || fontNames.length === 0 || fontNames.length > 400) {
      return { ok: false }
    }
    try {
      const files = []
      for (const fontName of fontNames) {
        const fontPath = bundledFontPath(fontName)
        if (!fontPath) return { ok: false }
        const stat = fs.statSync(fontPath)
        if (!stat.isFile() || stat.size > 32 * 1024 * 1024) return { ok: false }
        files.push({ name: fontName, data: fs.readFileSync(fontPath) })
      }
      return { ok: true, files }
    } catch (error) {
      return { ok: false }
    }
  })

  ipcMain.handle('fcw:read-font-manifest', async (event) => {
    if (!isTrustedSender(event)) return { ok: false }
    try {
      const manifest = JSON.parse(fs.readFileSync(path.join(bundledFontRoot(), 'manifest.json'), 'utf8'))
      return { ok: true, manifest }
    } catch (error) {
      return { ok: false }
    }
  })

  ipcMain.on('fcw:collapse', (event) => {
    if (isTrustedSender(event)) collapseWindow()
  })
  ipcMain.on('fcw:expand', (event) => {
    if (isTrustedSender(event)) expandWindow()
  })
  ipcMain.on('fcw:quit', (event) => {
    if (!isTrustedSender(event)) return
    quitRequested = true
    app.quit()
  })

  // Dragging the collapsed bubble: the window follows the pointer until release.
  ipcMain.on('fcw:bubble-drag-start', (event, sx, sy) => {
    if (!isTrustedSender(event) || !win || !collapsed) return
    cancelAnim()
    draggingBubble = true
    dragStart = { sx: Number(sx) || 0, sy: Number(sy) || 0, bounds: win.getBounds() }
  })
  ipcMain.on('fcw:bubble-drag-move', (event, sx, sy) => {
    if (!isTrustedSender(event) || !dragStart) return
    const wa = workAreaFor(win.getBounds())
    let x = dragStart.bounds.x + ((Number(sx) || 0) - dragStart.sx)
    let y = dragStart.bounds.y + ((Number(sy) || 0) - dragStart.sy)
    x = clamp(x, wa.x - BALL / 2, wa.x + wa.width - BALL / 2)
    y = clamp(y, wa.y - BALL / 2, wa.y + wa.height - BALL / 2)
    peeked = false
    win.setBounds({ x: Math.round(x), y: Math.round(y), width: BALL, height: BALL })
  })
  ipcMain.on('fcw:bubble-drag-end', (event, moved) => {
    if (!isTrustedSender(event) || !dragStart) return
    dragStart = null
    draggingBubble = false
    if (moved) {
      snapBubbleToNearestEdge()
    } else {
      expandWindow()
    }
  })
  ipcMain.on('fcw:bubble-drag-cancel', (event) => {
    if (!isTrustedSender(event) || !dragStart) return
    dragStart = null
    draggingBubble = false
    snapBubbleToNearestEdge()
  })

  // Resizing the open window from the custom bottom-right handle.
  ipcMain.on('fcw:resize-start', (event, sx, sy) => {
    if (!isTrustedSender(event) || !win || collapsed) return
    cancelAnim()
    const bounds = win.getBounds()
    resizeStart = { sx: Number(sx) || 0, sy: Number(sy) || 0, bounds, wa: workAreaFor(bounds) }
  })
  ipcMain.on('fcw:resize-move', (event, sx, sy) => {
    if (!isTrustedSender(event) || !resizeStart || !win) return
    const wa = resizeStart.wa
    const minW = Math.min(MIN_WIDTH, wa.width)
    const minH = Math.min(MIN_HEIGHT, wa.height)
    const maxW = Math.max(minW, Math.min(1100, wa.x + wa.width - resizeStart.bounds.x))
    const maxH = Math.max(minH, Math.min(1400, wa.y + wa.height - resizeStart.bounds.y))
    const width = clamp(resizeStart.bounds.width + ((Number(sx) || 0) - resizeStart.sx), minW, maxW)
    const height = clamp(resizeStart.bounds.height + ((Number(sy) || 0) - resizeStart.sy), minH, maxH)
    win.setBounds({
      x: resizeStart.bounds.x,
      y: resizeStart.bounds.y,
      width: Math.round(width),
      height: Math.round(height),
    })
  })
  ipcMain.on('fcw:resize-end', (event) => {
    if (!isTrustedSender(event) || !resizeStart) return
    resizeStart = null
    if (win && !win.isDestroyed()) {
      const bounds = win.getBounds()
      expandedSize = { width: bounds.width, height: bounds.height }
      saveState()
    }
  })
}

function createWindow() {
  loadState()
  const wa = screen.getPrimaryDisplay().workArea
  let initial
  if (collapsed && ballTop !== null) {
    const y = clamp(ballTop, wa.y, wa.y + wa.height - BALL)
    initial = { x: fullBubbleX(wa, side), y, width: BALL, height: BALL }
  } else {
    collapsed = false
    const size = fitSize(wa, expandedSize.width, expandedSize.height)
    expandedSize = size
    initial = {
      x: Math.round(wa.x + wa.width - size.width - 20),
      y: Math.round(wa.y + wa.height - size.height - 20),
      width: size.width,
      height: size.height,
    }
  }

  win = new BrowserWindow({
    x: initial.x,
    y: initial.y,
    width: initial.width,
    height: initial.height,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    alwaysOnTop: true,
    resizable: true,
    minimizable: false,
    skipTaskbar: true,
    hasShadow: false,
    show: false,
    title: '悬浮聊天窗',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  })
  win.setAlwaysOnTop(true, 'screen-saver')
  try { win.setMinimizable(false) } catch (error) { /* Windows/Linux only */ }
  try { win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true }) } catch (error) { /* Windows */ }

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (event, url) => {
    try {
      if (new URL(url).origin !== new URL(currentUrl).origin) event.preventDefault()
    } catch (error) { event.preventDefault() }
  })
  // The companion has no native minimize affordance and is deliberately
  // absent from the taskbar. If the shell still sends minimize (Show Desktop,
  // a window-group command, etc.), recover on the next tick instead of
  // leaving a minimized transparent always-on-top window behind. Electron's
  // `minimize` event is not cancelable, so this is a restore, not a prevent.
  win.on('minimize', () => {
    if (quitRequested) return
    setImmediate(() => {
      if (!win || win.isDestroyed() || quitRequested) return
      restoreOverlayChrome()
    })
  })
  win.on('restore', () => {
    if (quitRequested) return
    setImmediate(() => {
      if (win && !win.isDestroyed() && !quitRequested) restoreOverlayChrome()
    })
  })
  win.webContents.on('did-finish-load', () => sendCollapsed())

  win.on('resize', () => {
    if (!collapsed && win && !win.isDestroyed() && !resizeStart) {
      const bounds = win.getBounds()
      if (bounds.width >= MIN_WIDTH - 20 && bounds.height >= MIN_HEIGHT - 20) {
        expandedSize = { width: bounds.width, height: bounds.height }
        saveState()
      }
    }
  })
  win.on('closed', () => {
    win = null
    cancelAnim()
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null }
    if (!quitRequested) app.quit()
  })
  win.once('ready-to-show', () => {
    if (!win || win.isDestroyed()) return
    win.showInactive()
    win.setAlwaysOnTop(true, 'screen-saver')
    sendCollapsed()
    if (collapsed) {
      collapsedAt = Date.now()
      lastHot = 0
      startPolling()
    }
  })
  win.loadURL(currentUrl).catch((error) => console.error('[fcw-companion] load failed', error && error.message ? error.message : error))

  try {
    screen.on('display-metrics-changed', handleDisplayChange)
    screen.on('display-removed', handleDisplayChange)
    screen.on('display-added', handleDisplayChange)
  } catch (error) { /* ignore */ }
}

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', (_event, commandLine) => {
    const nextUrl = parseUrl(commandLine)
    if (nextUrl && isLocalOverlayUrl(nextUrl) && isSameOverlayTarget(nextUrl, currentUrl)) {
      currentUrl = nextUrl
      if (win && !win.isDestroyed()) {
        win.loadURL(nextUrl).catch(() => {})
      }
    }
    if (win && !win.isDestroyed()) {
      if (collapsed) expandWindow()
      else {
        try { if (win.isMinimized()) win.restore() } catch (error) { /* ignore */ }
        win.show()
        win.focus()
      }
    }
  })
  app.whenReady().then(() => {
    if (!currentUrl || !isLocalOverlayUrl(currentUrl)) {
      console.error('[fcw-companion] missing local overlay URL')
      app.quit()
      return
    }
    registerIpc()
    createWindow()
  })
  app.on('window-all-closed', () => app.quit())
  app.on('before-quit', () => {
    quitRequested = true
    cancelAnim()
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null }
  })
}
