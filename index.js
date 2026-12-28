/**
 * dsh-free-chatwindow — Host half.
 *
 * Besides making the bundle installable, the Host runs a tiny loopback relay
 * and, on DSH Desktop for Windows, launches an independent Electron
 * companion window that is always-on-top across other applications.
 *
 * The headless Client (which renders no DSH page UI) pushes the real session
 * catalog and visible conversation state to this relay. The desktop companion
 * renders that state and sends open/list/send/stop/close commands back through
 * the relay to the in-page Client, which still owns the real Session
 * Controller calls. Nothing leaves 127.0.0.1 and every route needs the
 * per-launch token that is injected into the DSH page.
 */
import http from 'node:http'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn, execFileSync } from 'node:child_process'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const COMPANION_DIR = path.join(HERE, 'companion')
const LOG_PREFIX = '[dsh-free-chatwindow]'
const OVERLAY_VERSION = '1.0.0'
const PREFERRED_PORT = Number(process.env.DSH_FREECHATWINDOW_PORT) || 17321
const MAX_BODY = 8 * 1024 * 1024

export const name = 'dsh-free-chatwindow'

function log(...args) {
  console.log(LOG_PREFIX, ...args)
}

function warn(...args) {
  console.warn(LOG_PREFIX, ...args)
}

function clamp(n, min, max) {
  return Math.min(Math.max(n, min), max)
}

function isFile(file) {
  try { return fs.statSync(file).isFile() } catch (error) { return false }
}

function isDir(dir) {
  try { return fs.statSync(dir).isDirectory() } catch (error) { return false }
}

function jsonForScript(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

function injectBridgeConfig(html, base, token) {
  if (typeof html !== 'string') return html
  if (html.includes('__DSH_FREECHATWINDOW__')) return html
  const script = '<script>window.__DSH_FREECHATWINDOW__=' +
    jsonForScript({ base, token, version: OVERLAY_VERSION }) + ';</script>'
  const head = html.search(/<\/head>/i)
  if (head >= 0) return html.slice(0, head) + script + html.slice(head)
  return script + html
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY) {
        reject(new Error('request body too large'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8')
        resolve(raw ? JSON.parse(raw) : {})
      } catch (error) {
        reject(new Error('invalid JSON body'))
      }
    })
    req.on('error', reject)
  })
}

function writeSse(res, event, data) {
  res.write('event: ' + event + '\ndata: ' + JSON.stringify(data) + '\n\n')
}

/**
 * Locate the Electron executable that hosts DSH Desktop. The distribution
 * layout puts app/ next to tools/; installed layouts are tried too. A slow
 * parent-process lookup is the last resort.
 */
function findDesktopExe() {
  const candidates = []
  const add = (p) => { if (p) candidates.push(p) }
  const fromEnv = process.env.DSH_FREECHATWINDOW_DESKTOP_EXE || process.env.DSH_DESKTOP_EXE
  if (fromEnv) add(fromEnv)

  const scanDir = (dir) => {
    try {
      for (const entry of fs.readdirSync(dir)) {
        if (/^DSH Desktop.*\.exe$/i.test(entry)) add(path.join(dir, entry))
      }
    } catch (error) { /* not a directory */ }
  }

  // Layout around the running Node executable (DSH Desktop distribution).
  const starts = [path.dirname(process.execPath)]
  if (process.env.DSH_INSTALL_DIR) starts.push(path.resolve(process.env.DSH_INSTALL_DIR))
  for (const start of starts) {
    let dir = start
    for (let i = 0; i < 7; i++) {
      scanDir(dir)
      scanDir(path.join(dir, 'app'))
      const parent = path.dirname(dir)
      if (parent === dir) break
      dir = parent
    }
  }

  // Common install roots.
  const local = process.env.LOCALAPPDATA
  if (local) {
    for (const name of ['dsh-desktop', 'dsh-desktop-dc', 'DSH Desktop', 'DeepSeek Harness']) {
      const base = path.join(local, 'Programs', name)
      scanDir(base)
      scanDir(path.join(base, 'app'))
    }
  }

  const valid = () => candidates.find((exe) =>
    isFile(exe) && isDir(path.join(path.dirname(exe), 'resources', 'app')))

  let found = valid()
  if (found) return found

  // Parent process chain (Windows only, may take a moment).
  if (process.platform === 'win32') {
    try {
      const script = "$p = " + process.pid + "; for ($i = 0; $i -lt 8; $i++) { $x = Get-CimInstance Win32_Process -Filter \"ProcessId=$p\" -ErrorAction SilentlyContinue; if (-not $x) { break }; if ($x.ExecutablePath -and $x.Name -like 'DSH Desktop*.exe') { [Console]::Out.Write($x.ExecutablePath); break }; $p = $x.ParentProcessId }"
      const out = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
        encoding: 'utf8', timeout: 8000, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'],
      }).trim()
      if (out) add(out)
    } catch (error) { /* fall through */ }
  }
  found = valid()
  return found
}

function linkOrCopyFile(from, to) {
  try {
    if (fs.existsSync(to)) fs.unlinkSync(to)
  } catch (error) { /* ignore */ }
  try {
    fs.linkSync(from, to)
  } catch (error) {
    fs.copyFileSync(from, to)
  }
}

function mirrorEntry(from, to) {
  const stat = fs.lstatSync(from)
  if (stat.isDirectory()) {
    fs.mkdirSync(to, { recursive: true })
    for (const entry of fs.readdirSync(from)) {
      mirrorEntry(path.join(from, entry), path.join(to, entry))
    }
  } else if (stat.isFile()) {
    linkOrCopyFile(from, to)
  }
}

/**
 * Electron resolves resources/app next to its executable. Build a small cache
 * directory that hard-links the installed Electron runtime (same volume: no
 * extra disk space) and supplies our own tiny companion app in resources/app.
 * A copy fallback covers a different cache volume.
 */
function ensureElectronRuntime(desktopExe) {
  const sourceDir = path.dirname(desktopExe)
  const exeName = path.basename(desktopExe)
  let cacheBase = path.join(HERE, '.runtime')
  try {
    fs.mkdirSync(cacheBase, { recursive: true })
  } catch (error) {
    cacheBase = path.join(os.tmpdir(), 'dsh-free-chatwindow-runtime')
    fs.mkdirSync(cacheBase, { recursive: true })
  }
  const root = path.join(cacheBase, 'electron')
  const marker = path.join(root, '.fcw-source.json')
  const stamp = { source: desktopExe, size: 0, mtimeMs: 0, version: OVERLAY_VERSION }
  try {
    const stat = fs.statSync(desktopExe)
    stamp.size = stat.size
    stamp.mtimeMs = stat.mtimeMs
  } catch (error) { /* handled below */ }
  let fresh = false
  try {
    if (fs.existsSync(marker)) {
      const old = JSON.parse(fs.readFileSync(marker, 'utf8'))
      fresh = old && old.source === stamp.source && old.size === stamp.size &&
        old.mtimeMs === stamp.mtimeMs && isFile(path.join(root, exeName))
    }
  } catch (error) { fresh = false }
  if (!fresh) {
    try { fs.rmSync(root, { recursive: true, force: true }) } catch (error) { /* ignore */ }
    fs.mkdirSync(path.join(root, 'resources', 'app'), { recursive: true })
    for (const entry of fs.readdirSync(sourceDir, { withFileTypes: true })) {
      if (entry.name === 'resources') continue
      if (/^Uninstall/i.test(entry.name)) continue
      if (entry.name === '7zip-installer-COPYING.txt' || entry.name === '7zip-installer-LICENSE.txt') continue
      mirrorEntry(path.join(sourceDir, entry.name), path.join(root, entry.name))
    }
    fs.writeFileSync(marker, JSON.stringify(stamp, null, 2))
  }
  // Always refresh our own tiny app code next to the linked runtime.
  const appDir = path.join(root, 'resources', 'app')
  fs.mkdirSync(appDir, { recursive: true })
  fs.writeFileSync(path.join(appDir, 'package.json'), JSON.stringify({
    name: 'dsh-free-chatwindow-companion',
    version: OVERLAY_VERSION,
    private: true,
    main: 'main.cjs',
  }, null, 2))
  for (const file of ['main.cjs', 'preload.cjs']) {
    fs.copyFileSync(path.join(COMPANION_DIR, file), path.join(appDir, file))
  }
  const fontsSource = path.join(COMPANION_DIR, 'fonts')
  const fontsTarget = path.join(appDir, 'fonts')
  if (fs.existsSync(fontsSource)) {
    try {
      fs.rmSync(fontsTarget, { recursive: true, force: true })
      mirrorEntry(fontsSource, fontsTarget)
    } catch (error) {
      warn('could not mirror bundled fonts:', error && error.message ? error.message : error)
    }
  }
  return {
    exe: path.join(root, exeName),
    appRoot: root,
  }
}

export function apply(ctx, rawConfig) {
  const config = Object.assign({ autoStart: true }, rawConfig && typeof rawConfig === 'object' ? rawConfig : {})
  const token = crypto.randomBytes(24).toString('hex')
  const pageClients = new Map()
  const overlayClients = new Set()
  let latestState = null
  let activeClient = null
  let offlineTimer = null
  let port = 0
  let base = ''
  let disposeTap = null
  let companionChild = null
  let launching = null
  let disposed = false

  function offlineState() {
    return {
      v: 2,
      connected: false,
      catalog: [],
      catalogPhase: 'pending',
      activeSessionId: null,
      state: null,
    }
  }

  function broadcastState(state) {
    for (const client of overlayClients) {
      try { writeSse(client, 'state', state) } catch (error) { overlayClients.delete(client) }
    }
  }

  function sendJson(res, status, value) {
    const body = JSON.stringify(value)
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body) })
    res.end(body)
  }

  // Only our own surfaces may talk to the loopback relay: the DSH packaged
  // desktop origin, loopback web origins (development / web GUI), and local
  // clients that send no Origin header. Opaque origins such as sandboxed
  // iframes or file:// pages send `Origin: null` and must never get the token.
  function isAllowedBridgeOrigin(origin) {
    if (!origin) return true
    if (origin === 'dsh-app://app') return true
    return /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/i.test(origin)
  }

  function serveFile(res, file, type) {
    try {
      const data = fs.readFileSync(file)
      res.writeHead(200, { 'Content-Type': type, 'Content-Length': data.length, 'Cache-Control': 'no-store' })
      res.end(data)
    } catch (error) {
      sendJson(res, 500, { ok: false, error: 'asset unavailable' })
    }
  }

  function handleOverlayHtml(res) {
    try {
      let html = fs.readFileSync(path.join(COMPANION_DIR, 'overlay.html'), 'utf8')
      const boot = jsonForScript({ base, token, version: OVERLAY_VERSION })
      html = html.replace('/*__FCW_BOOT__*/null', boot)
      const data = Buffer.from(html, 'utf8')
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': data.length, 'Cache-Control': 'no-store' })
      res.end(data)
    } catch (error) {
      sendJson(res, 500, { ok: false, error: 'overlay unavailable' })
    }
  }

  function attachSse(req, res, onClose) {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    })
    if (typeof res.flushHeaders === 'function') res.flushHeaders()
    const heartbeat = setInterval(() => { try { res.write(': ping\n\n') } catch (error) { /* closed */ } }, 15000)
    let closed = false
    const close = () => {
      if (closed) return
      closed = true
      clearInterval(heartbeat)
      try { onClose() } catch (error) { /* ignore */ }
    }
    req.on('close', close)
    res.on('close', close)
    return heartbeat
  }

  async function handle(req, res) {
    const requestOrigin = typeof req.headers.origin === 'string' ? req.headers.origin : ''
    if (!isAllowedBridgeOrigin(requestOrigin)) {
      res.removeHeader('Access-Control-Allow-Origin')
      sendJson(res, 403, { ok: false, error: 'forbidden origin' })
      return
    }
    res.setHeader('Vary', 'Origin')
    if (requestOrigin) res.setHeader('Access-Control-Allow-Origin', requestOrigin)
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
    res.setHeader('Cache-Control', 'no-store')
    if (req.method === 'OPTIONS') {
      res.writeHead(204)
      res.end()
      return
    }
    let url
    try { url = new URL(req.url || '/', 'http://127.0.0.1') } catch (error) {
      sendJson(res, 400, { ok: false, error: 'bad url' })
      return
    }
    const pathname = url.pathname

    if (pathname === '/overlay.js') {
      serveFile(res, path.join(COMPANION_DIR, 'overlay.js'), 'text/javascript; charset=utf-8')
      return
    }
    if (pathname === '/overlay.css') {
      serveFile(res, path.join(COMPANION_DIR, 'overlay.css'), 'text/css; charset=utf-8')
      return
    }
    if (pathname === '/fonts/manifest.json') {
      serveFile(res, path.join(COMPANION_DIR, 'fonts', 'manifest.json'), 'application/json; charset=utf-8')
      return
    }
    if (pathname.indexOf('/fonts/') === 0) {
      let fontName = ''
      try { fontName = decodeURIComponent(pathname.slice('/fonts/'.length)) } catch (error) { fontName = '' }
      const fontTypes = {
        '.woff2': 'font/woff2',
        '.woff': 'font/woff',
        '.ttf': 'font/ttf',
        '.otf': 'font/otf',
      }
      const extension = path.extname(fontName).toLowerCase()
      const segments = fontName.split('/')
      const safe = /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(fontName.replace(/\//g, '')) &&
        fontName.indexOf('..') < 0 && fontName.indexOf('\\') < 0 &&
        segments.length <= 3 && segments.every((segment) => /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(segment))
      if (!safe || !fontTypes[extension]) {
        sendJson(res, 404, { ok: false, error: 'font unavailable' })
        return
      }
      serveFile(res, path.join(COMPANION_DIR, 'fonts', fontName), fontTypes[extension])
      return
    }
    if (pathname === '/overlay' || pathname === '/overlay/') {
      if (url.searchParams.get('token') !== token) {
        sendJson(res, 403, { ok: false, error: 'forbidden' })
        return
      }
      handleOverlayHtml(res)
      return
    }
    if (pathname === '/favicon.ico') {
      res.writeHead(204)
      res.end()
      return
    }

    // Discovery for the in-page Client (and the fallback when tapIndex was
    // unavailable). Only loopback web origins may read the relay token.
    if (pathname === '/hello' && req.method === 'GET') {
      const origin = req.headers.origin || ''
      sendJson(res, 200, { ok: true, name: 'dsh-free-chatwindow', version: OVERLAY_VERSION, token, base })
      return
    }

    if (url.searchParams.get('token') !== token) {
      sendJson(res, 403, { ok: false, error: 'forbidden' })
      return
    }

    if (pathname === '/local-image' && req.method === 'GET') {
      const requestedPath = url.searchParams.get('path') || ''
      const root = url.searchParams.get('root') || ''
      try {
        if (!requestedPath || !root) {
          sendJson(res, 400, { ok: false, error: 'missing path or root' })
          return
        }
        const resolvedRoot = fs.realpathSync(path.resolve(root))
        const resolvedFile = fs.realpathSync(path.resolve(requestedPath.replace(/^file:\/\//i, '')))
        const relative = path.relative(resolvedRoot, resolvedFile)
        if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
          sendJson(res, 403, { ok: false, error: 'outside session directory' })
          return
        }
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
        if (!type) {
          sendJson(res, 403, { ok: false, error: 'unsupported image type' })
          return
        }
        const stat = fs.statSync(resolvedFile)
        if (!stat.isFile() || stat.size > 20 * 1024 * 1024) {
          sendJson(res, 413, { ok: false, error: 'image missing or too large' })
          return
        }
        const data = fs.readFileSync(resolvedFile)
        res.writeHead(200, {
          'Content-Type': type,
          'Content-Length': data.length,
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        })
        res.end(data)
      } catch (error) {
        sendJson(res, 404, { ok: false, error: 'image unavailable' })
      }
      return
    }

    if (pathname === '/events' && req.method === 'GET') {
      attachSse(req, res, () => overlayClients.delete(res))
      overlayClients.add(res)
      try {
        const livePage = latestState && latestState.connected !== false &&
          latestState.clientId && pageClients.has(latestState.clientId)
        writeSse(res, 'state', livePage ? latestState : offlineState())
      } catch (error) { /* closed */ }
      return
    }

    if (pathname === '/page-events' && req.method === 'GET') {
      const clientId = url.searchParams.get('client') || ''
      if (!clientId) {
        sendJson(res, 400, { ok: false, error: 'missing client' })
        return
      }
      const previous = pageClients.get(clientId)
      if (previous && previous !== res) {
        try { previous.end() } catch (error) { /* ignore */ }
      }
      if (offlineTimer) { clearTimeout(offlineTimer); offlineTimer = null }
      pageClients.set(clientId, res)
      attachSse(req, res, () => {
        if (pageClients.get(clientId) === res) {
          pageClients.delete(clientId)
          if (activeClient === clientId) {
            activeClient = null
            if (offlineTimer) clearTimeout(offlineTimer)
            offlineTimer = setTimeout(() => {
              offlineTimer = null
              if (disposed || activeClient !== null || pageClients.has(clientId)) return
              broadcastState(offlineState())
            }, 350)
          }
        }
      })
      try { writeSse(res, 'ready', { ok: true }) } catch (error) { /* closed */ }
      if (latestState && latestState.clientId === clientId) {
        activeClient = clientId
        broadcastState(latestState)
      }
      return
    }

    if (pathname === '/state' && req.method === 'POST') {
      let body
      try { body = await readBody(req) } catch (error) {
        sendJson(res, 400, { ok: false, error: error.message })
        return
      }
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        sendJson(res, 400, { ok: false, error: 'invalid state' })
        return
      }
      const state = Object.assign({}, body, {
        clientId: typeof body.clientId === 'string' && body.clientId ? body.clientId : (url.searchParams.get('client') || ''),
        receivedAt: Date.now(),
      })
      latestState = state
      if (state.clientId) activeClient = state.clientId
      broadcastState(state)
      res.writeHead(204)
      res.end()
      return
    }

    if (pathname === '/command' && req.method === 'POST') {
      let body
      try { body = await readBody(req) } catch (error) {
        sendJson(res, 400, { ok: false, error: error.message })
        return
      }
      const kind = body && body.kind
    if (typeof kind !== 'string' || !['send', 'stop', 'open', 'close', 'list', 'reasoning', 'history'].includes(kind)) {
        sendJson(res, 400, { ok: false, error: 'unsupported command' })
        return
      }
      const target = activeClient || (latestState && latestState.clientId)
      const page = target ? pageClients.get(target) : undefined
      if (!page) {
        sendJson(res, 503, { ok: false, error: 'DSH page is not connected' })
        return
      }
      const command = { kind, to: target, id: crypto.randomUUID() }
      if (kind === 'send') {
        command.text = typeof body.text === 'string' ? body.text.slice(0, 20000) : ''
        if (!command.text.trim()) {
          sendJson(res, 400, { ok: false, error: 'empty message' })
          return
        }
      }
      if (typeof body.sessionId === 'string' && body.sessionId) {
        command.sessionId = body.sessionId.slice(0, 200)
      }
      if (kind === 'reasoning') {
        if (typeof body.effort !== 'string' || !body.effort.trim()) {
          sendJson(res, 400, { ok: false, error: 'missing effort' })
          return
        }
        command.effort = body.effort.trim().slice(0, 80)
      }
      if ((kind === 'open' || kind === 'send' || kind === 'stop' || kind === 'reasoning') && !command.sessionId) {
        sendJson(res, 400, { ok: false, error: 'missing sessionId' })
        return
      }
      try { writeSse(page, 'command', command) } catch (error) {
        sendJson(res, 503, { ok: false, error: 'DSH page is not reachable' })
        return
      }
      sendJson(res, 200, { ok: true, id: command.id })
      return
    }

    if (pathname === '/launch' && req.method === 'POST') {
      try {
        const result = await launchCompanion()
        // If a companion is already running (possibly collapsed at an edge),
        // ask its page to expand and focus before answering the caller.
        for (const client of overlayClients) {
          try { writeSse(client, 'show', { ok: true }) } catch (error) { overlayClients.delete(client) }
        }
        sendJson(res, 200, result)
      } catch (error) {
        sendJson(res, 500, { ok: false, error: error && error.message ? error.message : String(error) })
      }
      return
    }

    sendJson(res, 404, { ok: false, error: 'not found' })
  }

  async function launchCompanion() {
    if (disposed) throw new Error('plugin disposed')
    if (companionChild && companionChild.pid && companionChild.exitCode === null) {
      return { ok: true, alreadyRunning: true, pid: companionChild.pid }
    }
    if (launching) return launching
    launching = (async () => {
      if (!port) throw new Error('local relay is not ready yet')
      const desktopExe = findDesktopExe()
      if (!desktopExe) throw new Error('未找到 DSH 桌面版，无法创建系统置顶悬浮窗')
      const runtime = ensureElectronRuntime(desktopExe)
      const url = base + '/overlay?token=' + encodeURIComponent(token)
      const env = Object.assign({}, process.env)
      delete env.ELECTRON_RUN_AS_NODE
      delete env.ELECTRON_NO_ATTACH_CONSOLE
      env.ELECTRON_DISABLE_SECURITY_WARNINGS = 'true'
      const child = spawn(runtime.exe, ['--url=' + url], {
        cwd: runtime.appRoot,
        env,
        detached: true,
        stdio: 'ignore',
        windowsHide: false,
      })
      companionChild = child
      child.on('exit', (code, signal) => {
        if (companionChild === child) companionChild = null
        log('companion exited', code, signal || '')
      })
      child.on('error', (error) => {
        if (companionChild === child) companionChild = null
        warn('companion process error:', error && error.message ? error.message : error)
      })
      child.unref()
      log('companion launched, pid', child.pid)
      return { ok: true, pid: child.pid }
    })()
    try {
      return await launching
    } finally {
      launching = null
    }
  }

  function cleanup() {
    if (disposed) return
    disposed = true
    if (offlineTimer) { clearTimeout(offlineTimer); offlineTimer = null }
    try { if (disposeTap) disposeTap() } catch (error) { /* ignore */ }
    disposeTap = null
    for (const client of pageClients.values()) { try { client.end() } catch (error) { /* ignore */ } }
    pageClients.clear()
    for (const client of overlayClients) {
      try {
        writeSse(client, 'bye', {})
        client.end()
      } catch (error) { /* ignore */ }
    }
    overlayClients.clear()
    try { server.close() } catch (error) { /* ignore */ }
    const child = companionChild
    companionChild = null
    if (child && child.pid) {
      try {
        if (process.platform === 'win32') {
          execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
            stdio: 'ignore', windowsHide: true, timeout: 4000,
          })
        } else {
          try { process.kill(child.pid) } catch (error) { /* already exited */ }
        }
      } catch (error) { /* ignore */ }
    }
  }

  const server = http.createServer((req, res) => {
    handle(req, res).catch((error) => {
      warn('relay request failed:', error && error.message ? error.message : error)
      if (!res.headersSent) sendJson(res, 500, { ok: false, error: 'internal relay error' })
      else { try { res.end() } catch (e) { /* ignore */ } }
    })
  })
  ctx.effect(() => cleanup, 'dsh-free-chatwindow: companion relay and runtime bridge')

  let listenPort = PREFERRED_PORT
  let retriedListen = false
  server.on('error', (error) => {
    if (!retriedListen && listenPort !== 0 && error && error.code === 'EADDRINUSE') {
      retriedListen = true
      listenPort = 0
      try {
        server.listen(0, '127.0.0.1')
      } catch (retryError) {
        warn('relay server retry failed:', retryError && retryError.message ? retryError.message : retryError)
      }
      return
    }
    warn('relay server error:', error && error.message ? error.message : error)
  })

  server.on('listening', () => {
    if (disposed) {
      try { server.close() } catch (error) { /* ignore */ }
      return
    }
    const address = server.address()
    if (!address || typeof address === 'string') return
    port = address.port
    base = 'http://127.0.0.1:' + port
    try {
      const webServer = typeof ctx.get === 'function' ? ctx.get('webServer') : undefined
      if (webServer && typeof webServer.tapIndex === 'function') {
        disposeTap = webServer.tapIndex((html) => injectBridgeConfig(html, base, token))
      } else {
        warn('webServer.tapIndex unavailable; the in-page bridge cannot be configured automatically')
      }
    } catch (error) {
      warn('could not tap the DSH index:', error && error.message ? error.message : error)
    }
    log('relay listening on', base)
    if (config.autoStart !== false && process.env.DSH_FREECHATWINDOW_AUTOSTART !== '0') {
      launchCompanion().catch((error) => warn('auto launch skipped:', error && error.message ? error.message : error))
    }
  })
  server.listen(listenPort, '127.0.0.1')
}
