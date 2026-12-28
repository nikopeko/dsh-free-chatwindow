import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'

const sourcePath = path.join(import.meta.dirname, '..', 'client.js')
let source = fs.readFileSync(sourcePath, 'utf8')
const anchor = "return {\n      name: 'dsh-free-chatwindow',"
assert.ok(source.includes(anchor), 'factory return anchor found')
source = source.replace(anchor, "return { __test: { deriveChat, createChimeTracker, extractBlockText, stripInternalReminders }, name: 'dsh-free-chatwindow',")
let plugin
const sandbox = {
  window: { __ModuleLoader__: { load(def) { plugin = def.factory((name) => name === 'react' ? { createElement() {}, memo: (component) => component } : (() => { throw new Error('unexpected require ' + name) })()) } } },
  console,
  setTimeout,
  clearTimeout,
}
new Function('window', source)(sandbox.window)
const { deriveChat, createChimeTracker, extractBlockText, stripInternalReminders } = plugin.__test

const labels = { image: '[图片]', file: '[附件]', replyError: (m) => 'ERROR:' + m }
let seq = 1
const ev = (type, data) => ({ type: 'event', event: { type, seq: seq++, time: 1000 + seq, data } })
const tr = (attemptId, turn, step, chunk) => ({ type: 'transient', event: { type: 'assistant/live-chunk', seq: seq - 0.5, time: 1000 + seq, data: { attemptId, turn, step, chunk } } })
const textDelta = (t) => ({ type: 'text-delta', index: 0, text: t })
const reasoningDelta = (t) => ({ type: 'reasoning-delta', index: 0, text: t })

// 1. streaming: reasoning is hidden, live text is shown as one growing bubble
const entries = [
  ev('user/message', { content: [{ type: 'text', text: '你好' }], source: { kind: 'user', rpcId: 'r1' }, role: 'user' }),
  ev('step/start', { turn: 1, step: 1 }),
  tr('att1', 1, 1, { type: 'block-start', index: 0, blockType: 'reasoning' }),
  tr('att1', 1, 1, reasoningDelta('secret chain of thought')),
  tr('att1', 1, 1, { type: 'block-start', index: 1, blockType: 'text' }),
]
let d = deriveChat(entries, labels)
assert.deepEqual(d.messages.map(m => [m.role, m.text]), [['user', '你好']])
assert.ok(d.rpcIds.has('r1'))
assert.equal(d.messages.length, 1)
entries.push(tr('att1', 1, 1, textDelta('你')))
entries.push(tr('att1', 1, 1, textDelta('好！')))
d = deriveChat(entries, labels)
assert.deepEqual(d.messages.map(m => [m.role, m.text]), [['user', '你好'], ['assistant', '你好！']])
assert.equal(d.messages[1].streaming, true)
// 2. durable settlement replaces the transient bubble, hiding reasoning + tool calls
entries.push(ev('assistant/message', { turn: 1, step: 1, message: { role: 'assistant', content: [
  { type: 'reasoning', text: 'secret chain of thought' },
  { type: 'text', text: '你好！' },
  { type: 'tool-call', id: 'c1', name: 'bash', arguments: '{"command":"ls"}' },
] }, stream: [] }))
entries.push(ev('tool/call', { turn: 1, step: 1, callId: 'c1', name: 'bash', arguments: '{}' }))
entries.push(ev('tool/result', { turn: 1, step: 2, message: { role: 'tool', content: [{ type: 'text', text: 'TOP SECRET TOOL OUTPUT' }] } }))
d = deriveChat(entries, labels)
assert.deepEqual(d.messages.map(m => [m.role, m.text, !!m.streaming]), [['user', '你好', false], ['assistant', '你好！', false]])
assert.ok(!JSON.stringify(d.messages).includes('secret'))
assert.ok(!JSON.stringify(d.messages).includes('TOP SECRET'))
// 3. a second body segment in step 2 gets its own bubble; a tool-only step adds none
entries.push(tr('att2', 1, 2, textDelta('处理中')))
entries.push(tr('att2', 1, 2, { type: 'block-start', index: 1, blockType: 'tool-call' }))
entries.push(tr('att2', 1, 2, { type: 'tool-call-delta', id: 'c2', argumentsDelta: '{"x":1}' }))
d = deriveChat(entries, labels)
assert.deepEqual(d.messages.map(m => [m.role, m.text]), [['user', '你好'], ['assistant', '你好！'], ['assistant', '处理中']])
// 4. durable settlement replaces the live bubble without duplication; image-only user input
entries.push(ev('assistant/message', { turn: 1, step: 2, message: { role: 'assistant', content: [{ type: 'reasoning', text: 'only thought' }, { type: 'text', text: '处理中' }, { type: 'tool-call', id: 'c2', name: 'x', arguments: '{}' }] }, stream: [] }))
entries.push(ev('user/message', { content: [{ type: 'image', attachment: {} }], source: { kind: 'user' }, role: 'user' }))
d = deriveChat(entries, labels)
assert.deepEqual(d.messages.map(m => [m.role, m.text]), [['user', '你好'], ['assistant', '你好！'], ['assistant', '处理中'], ['user', '[图片]']])
// 5. error turn end is shown as an error row
entries.push(ev('turn/end', { turn: 2, reason: { kind: 'error', error: { message: 'rate limited' } } }))
d = deriveChat(entries, labels)
assert.equal(d.messages.at(-1).role, 'error')
assert.equal(d.messages.at(-1).text, 'ERROR:rate limited')
// 6. helper extraction
assert.equal(extractBlockText([{ type: 'reasoning', text: 'no' }, { type: 'text', text: ' yes ' }]), 'yes')
assert.equal(extractBlockText(null), '')

// ---- per-turn cumulative usage and elapsed time ----
let tseq = 1
const timed = (type, data, time) => ({ type: 'event', event: { type, seq: tseq++, time, data } })
const statsEntries = [
  timed('turn/start', { turn: 7 }, 1000000),
  timed('step/start', { turn: 7, step: 1 }, 1002000),
  timed('assistant/message', {
    turn: 7, step: 1, message: { content: [{ type: 'text', text: '带 total 的回复' }] }, stream: [],
    usage: { inputTokens: 100, outputTokens: 50, totalTokens: 1234, cacheReadTokens: 1084, reasoningTokens: 12 },
  }, 1062000),
  // Tool-only step: its usage and model time must still count toward the turn.
  timed('step/start', { turn: 7, step: 2 }, 1063000),
  timed('assistant/message', {
    turn: 7, step: 2, message: { content: [{ type: 'reasoning', text: 'tool step' }, { type: 'tool-call', id: 'c1' }] }, stream: [],
    usage: { inputTokens: 50, outputTokens: 10, totalTokens: 60 },
  }, 1093000),
  timed('step/start', { turn: 7, step: 3 }, 1094000),
  timed('assistant/message', {
    turn: 7, step: 3, message: { content: [{ type: 'text', text: '没有 total 的回复' }] }, stream: [],
    usage: { inputTokens: 10, outputTokens: 5, cacheReadTokens: 3, cacheWriteTokens: 2 },
  }, 1214000),
  timed('step/start', { turn: 7, step: 4 }, 1215000),
  timed('assistant/message', {
    turn: 7, step: 4, message: { content: [{ type: 'text', text: '没有 usage 的回复' }] }, stream: [],
  }, 1219000),
  // A window that starts mid-turn has no turn/start: fall back to the message's own step.
  timed('step/start', { turn: 8, step: 1 }, 1999500),
  timed('assistant/message', {
    turn: 8, step: 1, message: { content: [{ type: 'text', text: '缺少 turn/start 的回复' }] }, stream: [],
    usage: { inputTokens: 40, outputTokens: 37 },
  }, 2000000),
]
const statsMessages = deriveChat(statsEntries, labels).messages
const withTotal = statsMessages.find((m) => m.text === '带 total 的回复')
assert.equal(withTotal.tokenCount, 1234, 'first message shows the turn usage accumulated so far')
assert.equal(withTotal.thinkMs, 62000, 'elapsed time is assistant/message time minus turn/start')
assert.equal(withTotal.modelMs, 60000, 'model time is the step/start to assistant/message duration')
assert.deepEqual(withTotal.usage, {
  total: 1234, input: 100, output: 50, cacheRead: 1084, cacheWrite: null, reasoning: 12,
})
const withoutTotal = statsMessages.find((m) => m.text === '没有 total 的回复')
assert.equal(withoutTotal.tokenCount, 1314, 'tool-only step usage plus the fallback-summed step counts toward the turn')
assert.equal(withoutTotal.thinkMs, 214000)
assert.equal(withoutTotal.modelMs, 210000, 'tool-only model time also counts')
assert.deepEqual(withoutTotal.usage, {
  total: 1314, input: 160, output: 65, cacheRead: 1087, cacheWrite: 2, reasoning: 12,
})
const withoutUsage = statsMessages.find((m) => m.text === '没有 usage 的回复')
assert.equal(withoutUsage.tokenCount, 1314, 'a step without usage keeps the turn total already reported')
assert.equal(withoutUsage.thinkMs, 219000)
assert.equal(withoutUsage.modelMs, 214000)
assert.deepEqual(withoutUsage.usage, {
  total: 1314, input: 160, output: 65, cacheRead: 1087, cacheWrite: 2, reasoning: 12,
})
const withoutTurnStart = statsMessages.find((m) => m.text === '缺少 turn/start 的回复')
assert.equal(withoutTurnStart.tokenCount, 77, 'missing turn/start falls back to that message step usage')
assert.equal(withoutTurnStart.thinkMs, 500)
assert.equal(withoutTurnStart.modelMs, 500)
assert.deepEqual(withoutTurnStart.usage, {
  total: 77, input: 40, output: 37, cacheRead: null, cacheWrite: null, reasoning: null,
})

// ---- chime tracker ----
let chimes = 0
const tracker = createChimeTracker(() => { chimes += 1 })
seq = 1
const hist = [ev('user/message', { content: [{ type: 'text', text: 'old' }], source: { kind: 'user' } }),
  ev('assistant/message', { turn: 0, step: 1, message: { content: [{ type: 'text', text: 'old reply' }] } }),
  tr('old-att', 1, 1, textDelta('existing streaming'))]
tracker.observe({ entries: hist }, true)
assert.equal(chimes, 0, 'history never chimes')
// existing attempt continues streaming: no chime
hist.push(tr('old-att', 1, 1, textDelta(' more')))
tracker.observe({ entries: hist }, false)
assert.equal(chimes, 0)
// new live body text in a new attempt rings exactly once at its first visible text
hist.push(tr('new-att', 2, 1, reasoningDelta('thinking only')))
tracker.observe({ entries: hist }, false)
assert.equal(chimes, 0, 'reasoning does not ring')
hist.push(tr('new-att', 2, 1, textDelta('正文')))
tracker.observe({ entries: hist }, false)
assert.equal(chimes, 1)
hist.push(tr('new-att', 2, 1, textDelta('继续')))
tracker.observe({ entries: hist }, false)
assert.equal(chimes, 1)
// durable settlement of the same step must not ring twice
hist.push(ev('assistant/message', { turn: 2, step: 1, message: { content: [{ type: 'text', text: '正文继续' }] } }))
tracker.observe({ entries: hist }, false)
assert.equal(chimes, 1)
// next step text rings again
hist.push(tr('next-att', 2, 2, textDelta('第二段')))
tracker.observe({ entries: hist }, false)
assert.equal(chimes, 2)
// durable-only message (no stream observed) rings, then is not repeated
hist.push(ev('assistant/message', { turn: 3, step: 1, message: { content: [{ type: 'text', text: '整段到达' }] } }))
tracker.observe({ entries: hist }, false)
assert.equal(chimes, 3)
tracker.observe({ entries: hist }, false)
assert.equal(chimes, 3)
// a durable message without body text does not ring
hist.push(ev('assistant/message', { turn: 4, step: 1, message: { content: [{ type: 'reasoning', text: 'x' }, { type: 'tool-call', id: 'c', name: 'x', arguments: '{}' }] } }))
tracker.observe({ entries: hist }, false)
assert.equal(chimes, 3)
// fresh tracker on a snapshot containing the old messages never rings
const late = createChimeTracker(() => { chimes += 1 })
late.observe({ entries: hist }, true)
late.observe({ entries: hist }, false)
assert.equal(chimes, 3)

// ---- internal reminders / notices must not appear as user speech ----
const reminderEntries = [
  ev('user/message', {
    content: [{ type: 'text', text: '<system-reminder>\ninternal activity notice\n</system-reminder>' }],
    source: { kind: 'cua-activity', form: 'notice' },
    role: 'user',
  }),
  ev('user/message', {
    content: [{ type: 'text', text: '<system-reminder>only a reminder</system-reminder>' }],
    source: { kind: 'user' },
    role: 'user',
  }),
  ev('user/message', {
    content: [{ type: 'text', text: '真实用户正文\n<system-reminder>metadata block</system-reminder>' }],
    source: { kind: 'user', rpcId: 'r-real' },
    role: 'user',
  }),
]
const reminded = deriveChat(reminderEntries, labels)
assert.deepEqual(reminded.messages.map(m => [m.role, m.text]), [['user', '真实用户正文']])
assert.ok(reminded.rpcIds.has('r-real'))
assert.ok(!JSON.stringify(reminded.messages).includes('reminder'))

assert.equal(stripInternalReminders('正文<system-reminder>x</system-reminder>尾巴'), '正文尾巴')
console.log('logic tests passed:', { chimes })
