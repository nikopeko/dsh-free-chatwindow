/**
 * Local verification harness (not used at runtime).
 *
 * Mounts the Host half with a stub Cordis context so the loopback relay and
 * the desktop companion launcher can be exercised before the plugin is
 * activated by a DSH restart. The in-page Client falls back to discovering
 * this relay on http://127.0.0.1:17321.
 */
import { apply } from '../index.js'

const disposers = []
const ctx = {
  effect(callback) {
    const dispose = callback()
    if (typeof dispose === 'function') disposers.push(dispose)
    return () => {}
  },
  get(name) {
    if (name === 'webServer') {
      return {
        tapIndex(transform) {
          void transform
          return () => {}
        },
      }
    }
    return undefined
  },
}

apply(ctx, { autoStart: true })

function shutdown() {
  while (disposers.length) {
    try { disposers.pop()() } catch (error) { console.error(error) }
  }
  setTimeout(() => process.exit(0), 1200)
}
process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)

console.log('[relay-dev] mounted; pid', process.pid)
setInterval(() => {}, 60_000)
