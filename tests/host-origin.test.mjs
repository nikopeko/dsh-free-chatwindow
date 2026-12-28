/*
 * Host-origin regression test. The loopback relay issues the page token from
 * /hello, so only loopback web origins, the packaged DSH desktop origin
 * (dsh-app://app) and local no-Origin clients may talk to it. In particular
 * an opaque Origin: null (sandboxed iframe / file:// page) must be rejected.
 */
import assert from 'node:assert/strict'

const port = 18000 + Math.floor(Math.random() * 1000)
process.env.DSH_FREECHATWINDOW_PORT = String(port)
process.env.DSH_FREECHATWINDOW_AUTOSTART = '0'
const { apply } = await import('../index.js')

const disposers = []
const ctx = {
  effect(callback) {
    const dispose = callback()
    if (typeof dispose === 'function') disposers.push(dispose)
    return () => {}
  },
  get(name) {
    if (name === 'webServer') {
      return { tapIndex() { return () => {} } }
    }
    return undefined
  },
}
apply(ctx, { autoStart: false })
const base = `http://127.0.0.1:${port}`

async function waitForHello() {
  const started = Date.now()
  for (;;) {
    try {
      const response = await fetch(base + '/hello')
      if (response.ok) return await response.json()
    } catch (error) { /* not listening yet */ }
    if (Date.now() - started > 5000) throw new Error('relay did not start')
    await new Promise((resolve) => setTimeout(resolve, 60))
  }
}

async function request(path, origin, options = {}) {
  const headers = Object.assign({}, options.headers || {})
  if (origin !== undefined) headers.Origin = origin
  const response = await fetch(base + path, { ...options, headers })
  let body = null
  try { body = await response.json() } catch (error) { /* non-JSON or empty */ }
  return { status: response.status, body, allowOrigin: response.headers.get('access-control-allow-origin') }
}

try {
  const hello = await waitForHello()
  assert.equal(hello.ok, true)
  assert.match(hello.token, /^[0-9a-f]{48}$/)
  const token = hello.token

  const local = await request('/hello', undefined)
  assert.equal(local.status, 200, 'local clients without Origin may discover the token')
  const opaque = await request('/hello', 'null')
  assert.equal(opaque.status, 403, 'Origin: null must not receive the token')
  assert.equal(opaque.allowOrigin, null, 'Origin: null must not receive CORS permission')
  assert.equal(opaque.body && opaque.body.token, undefined)
  const evil = await request('/hello', 'http://evil.example')
  assert.equal(evil.status, 403, 'ordinary external websites must not receive the token')
  assert.equal(evil.allowOrigin, null)
  const lookalike = await request('/hello', 'http://127.0.0.1.evil.example')
  assert.equal(lookalike.status, 403, 'loopback lookalike domains must be rejected')
  const filePage = await request('/hello', 'file://')
  assert.equal(filePage.status, 403, 'file:// origins must not receive the token')

  const desktop = await request('/hello', 'dsh-app://app')
  assert.equal(desktop.status, 200, 'the packaged DSH desktop origin may discover the token')
  assert.equal(desktop.allowOrigin, 'dsh-app://app')
  assert.equal(desktop.body && desktop.body.token, token)
  const loopback = await request('/hello', 'http://127.0.0.1:5421')
  assert.equal(loopback.status, 200, 'loopback web development origins may discover the token')
  assert.equal(loopback.allowOrigin, 'http://127.0.0.1:5421')
  assert.equal(loopback.body && loopback.body.token, token)
  const localhostTls = await request('/hello', 'https://localhost:5421')
  assert.equal(localhostTls.status, 200)
  assert.equal(localhostTls.allowOrigin, 'https://localhost:5421')

  const forgedState = await request('/state?token=' + encodeURIComponent(token), 'null', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ v: 2, catalog: [] }),
  })
  assert.equal(forgedState.status, 403, 'even with a leaked/known token an opaque origin cannot post state')
  assert.equal(forgedState.allowOrigin, null)
  const forgedCommand = await request('/command?token=' + encodeURIComponent(token) + '&client=x', 'null', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'list' }),
  })
  assert.equal(forgedCommand.status, 403, 'an opaque origin cannot submit commands')
  const forgedPreflight = await request('/state?token=' + encodeURIComponent(token), 'null', {
    method: 'OPTIONS', headers: { 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' },
  })
  assert.equal(forgedPreflight.status, 403, 'opaque origins do not get a successful preflight')
  assert.equal(forgedPreflight.allowOrigin, null)
  const allowedPreflight = await request('/state?token=' + encodeURIComponent(token), 'dsh-app://app', {
    method: 'OPTIONS', headers: { 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' },
  })
  assert.equal(allowedPreflight.status, 204, 'the DSH desktop origin gets a preflight')
  assert.equal(allowedPreflight.allowOrigin, 'dsh-app://app')

  console.log('host origin test passed:', {
    port,
    opaqueRejected: true,
    lookalikeRejected: true,
    desktopAllowed: true,
    loopbackAllowed: true,
    stateAndCommandRejectedForOpaque: true,
  })
} finally {
  while (disposers.length) {
    try { disposers.pop()() } catch (error) { /* ignore */ }
  }
}
