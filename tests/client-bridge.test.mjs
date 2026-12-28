/*
 * Headless Client bridge verification with a fake DSH Session Controller.
 * The fake mirrors the real shapes inspected in dsh-api-session-controller:
 *   sessions.list snapshot = { ids, byId, phase, projectionsBySession }
 *   SessionSummary         = { id, title?, displayTitle, cwd?, origin?, running, blank, updatedAt }
 *   sessions.retain(...)   = { ready: Promise<SessionBinding>, release() }
 *   binding.session        = snapshot { openState, running, ... } + subscribe
 *   binding.eventSource    = event window { entries } + subscribe
 * No real DSH process or network is used.
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function waitFor(check, timeout, label) {
  const started = Date.now()
  for (;;) {
    if (await check()) return
    if (Date.now() - started > timeout) throw new Error('timed out waiting for ' + (label || 'condition'))
    await sleep(10)
  }
}

function makeEventWindow(initial) {
  let entries = initial.slice()
  const listeners = new Set()
  return {
    getSnapshot() { return { entries: entries.slice() } },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    push(entry) {
      entries = entries.concat([entry])
      for (const listener of [...listeners]) listener()
    },
    prepend(older) {
      entries = older.concat(entries)
      for (const listener of [...listeners]) listener()
    },
    notify() {
      for (const listener of [...listeners]) listener()
    },
  }
}

async function main() {
  let factory = null
  const statePosts = []
  const sources = []
  let seq = 50
  let requestCounter = 0

  globalThis.window = {
    __DSH_FREECHATWINDOW__: { base: 'http://relay.test', token: 'tok' },
    __ModuleLoader__: { load(definition) { factory = definition.factory } },
  }

  class FakeEventSource {
    constructor(url) {
      this.url = url
      this.listeners = new Map()
      this.closed = false
      const match = /[?&]client=([^&]+)/.exec(url)
      this.client = match ? decodeURIComponent(match[1]) : ''
      sources.push(this)
    }
    addEventListener(type, listener) {
      if (!this.listeners.has(type)) this.listeners.set(type, [])
      this.listeners.get(type).push(listener)
    }
    close() { this.closed = true }
    emit(type, data) {
      const event = { data: JSON.stringify(data) }
      for (const listener of this.listeners.get(type) || []) listener(event)
    }
  }

  globalThis.EventSource = FakeEventSource
  globalThis.fetch = async (url, options) => {
    const target = String(url)
    if (target.includes('/state?')) {
      statePosts.push(JSON.parse(options.body))
      return { ok: true, status: 204 }
    }
    if (target.includes('/hello')) {
      return { ok: true, json: async () => ({ ok: true, base: 'http://relay.test', token: 'tok' }) }
    }
    throw new Error('unexpected fetch ' + target)
  }

  const clientPath = fileURLToPath(new URL('../client.js', import.meta.url))
  vm.runInThisContext(fs.readFileSync(clientPath, 'utf8'), { filename: clientPath })
  assert.equal(typeof factory, 'function', 'client module factory captured')
  const plugin = factory()
  assert.equal(plugin.name, 'dsh-free-chatwindow')
  assert.deepEqual(plugin.inject, ['sessions', 'workspaces', 'modelDirectories'])

  const t0 = Date.now() - 100000
  const listSnapshot = {
    ids: ['s-blank', 's-sub', 's-side', 's1', 's2', 's3'],
    byId: {
      's-blank': { id: 's-blank', title: '空白会话', displayTitle: '空白会话', running: false, blank: true, updatedAt: t0 + 5000, retainedBy: {} },
      's-sub': { id: 's-sub', title: '子代理会话', displayTitle: '子代理会话', running: false, blank: false, origin: 'subagent', updatedAt: t0 + 4000, retainedBy: {} },
      's-side': { id: 's-side', title: '侧边会话', displayTitle: '侧边会话', running: false, blank: false, origin: 'side', updatedAt: t0 + 3500, retainedBy: {} },
      s1: { id: 's1', title: '真实会话一', displayTitle: '真实会话一', running: false, blank: false, updatedAt: t0 + 3000, cwd: 'D:/work/proj', retainedBy: {} },
      s2: { id: 's2', displayTitle: '项目二', running: true, blank: false, updatedAt: t0 + 2000, cwd: 'D:/work/project-two', retainedBy: {} },
      s3: { id: 's3', title: '没有 cwd 的对话', displayTitle: '没有 cwd 的对话', running: false, blank: false, updatedAt: t0 + 1000, retainedBy: {} },
    },
    phase: 'ready',
    projectionsBySession: {},
  }
  const listListeners = new Set()
  const sessions = {
    list: {
      getSnapshot() { return listSnapshot },
      subscribe(listener) {
        listListeners.add(listener)
        return () => listListeners.delete(listener)
      },
    },
    retainCalls: [],
    retain(sessionId, options) { return retain(sessionId, options) },
  }

  // Workspace registry shape mirrors ctx.workspaces.list: workspace rows in
  // registry order plus the registry-global archived Session id list.
  const workspaceSnapshot = {
    items: [
      { workspaceId: 'w1', title: '工作区甲', path: 'D:/work', sessionIds: ['s1', 's3'] },
      { workspaceId: 'w2', title: '项目二区', path: 'D:/work/project-two', sessionIds: ['s2'] },
    ],
    archivedSessionIds: ['s2'],
    pinnedSessionIds: [],
    state: 'ready',
    phase: 'ready',
    error: null,
  }
  const workspaceListeners = new Set()
  const workspaces = {
    list: {
      getSnapshot() { return workspaceSnapshot },
      subscribe(listener) {
        workspaceListeners.add(listener)
        return () => workspaceListeners.delete(listener)
      },
    },
  }

  // Per-session model directory shape mirrors ctx.modelDirectories.directoryFor:
  // store { current, pending, status, groups }, load(), select().
  const reasoningModel = {
    id: 'deepseek-chat',
    name: 'DeepSeek Chat',
    reasoning: {
      defaultEffort: 'high',
      efforts: [
        { id: 'off', name: 'Off' },
        { id: 'low', name: 'Low' },
        { id: 'high', name: 'High' },
        { id: 'max', name: 'Max' },
      ],
    },
  }
  const modelDirectoryState = {
    current: { provider: 'deepseek', model: 'deepseek-chat', reasoningEffort: 'high' },
    pending: null,
    status: 'ready',
    error: null,
    routable: true,
    groups: [{ id: 'deepseek', name: 'DeepSeek', models: [reasoningModel] }],
  }
  const modelDirectoryListeners = new Set()
  const modelSelectCalls = []
  const modelDirectory = {
    store: {
      getSnapshot() { return modelDirectoryState },
      subscribe(listener) {
        modelDirectoryListeners.add(listener)
        return () => modelDirectoryListeners.delete(listener)
      },
    },
    load() { return Promise.resolve(modelDirectoryState) },
    select(selection) {
      modelSelectCalls.push({ ...selection })
      modelDirectoryState.current = { ...selection }
      modelDirectoryState.pending = null
      modelDirectoryState.status = 'ready'
      for (const listener of [...modelDirectoryListeners]) listener()
      return Promise.resolve({ ok: true, value: undefined })
    },
  }
  const modelDirectories = {
    directoryFor(sessionId) {
      return sessionId === 's1' || sessionId === 's2' ? modelDirectory : null
    },
  }

  function eventEntry(type, data, extra) {
    return { type: 'event', event: { type, seq: ++seq, time: Date.now(), data, ...(extra || {}) } }
  }
  function transientEntry(type, data) {
    return { type: 'transient', event: { type, seq: ++seq, time: Date.now(), data } }
  }

  const initialEntries = [
    eventEntry('turn/start', { turn: 1 }),
    eventEntry('user/message', {
      content: [{ type: 'text', text: '你好，旧问题' }],
      source: { kind: 'user', rpcId: 'old-1' },
    }),
    eventEntry('step/start', { turn: 1, step: 1 }),
    eventEntry('assistant/message', {
      message: { content: [{ type: 'reasoning', text: '隐藏的思考链' }, { type: 'text', text: '旧回答' }] },
      turn: 1, step: 1,
      usage: { inputTokens: 200, outputTokens: 121, totalTokens: 321 },
    }),
    eventEntry('turn/end', { reason: { kind: 'completed' } }),
    eventEntry('user/message', {
      content: [{ type: 'text', text: '<system-reminder>内部系统提醒</system-reminder>' }],
      source: { kind: 'user' },
    }),
    eventEntry('user/message', {
      content: [{ type: 'text', text: '<system-reminder>notice only</system-reminder>' }],
      source: { kind: 'cua-activity', form: 'notice' },
    }),
  ]

  function makeSessionBundle(sessionId, title, entries) {
    const events = makeEventWindow(entries || [])
    const sessionListeners = new Set()
    let sessionSnap = {
      sessionId, openState: 'open', openError: null, removed: false, running: false, blank: false,
      hasMore: false, loadingOlder: false, historyLoadStatus: 'idle', historyWasPartial: false,
    }
    const control = {
      promptCalls: [], commandCalls: [], cancelCount: 0, submissions: [], released: false,
      commandResult: { ok: true, value: { matched: false } }, loadOlderCalls: 0, olderPages: [],
    }
    const notifySession = () => {
      for (const listener of [...sessionListeners]) listener()
    }
    const session = {
      getSnapshot() { return sessionSnap },
      subscribe(listener) {
        sessionListeners.add(listener)
        return () => sessionListeners.delete(listener)
      },
      beginSubmission(input) {
        const requestId = 'req-' + (++requestCounter)
        control.submissions.push({ requestId, input })
        return {
          requestId,
          abandon() { /* no-op for the fake */ },
        }
      },
      prompt(content, mode, signal, requestId) {
        control.promptCalls.push({ content, mode, requestId })
        return Promise.resolve({ ok: true })
      },
      command(line) {
        control.commandCalls.push(line)
        return Promise.resolve(control.commandResult)
      },
      cancel() {
        control.cancelCount += 1
        return Promise.resolve({ ok: true })
      },
      loadOlder() {
        control.loadOlderCalls += 1
        if (!sessionSnap.hasMore || sessionSnap.openState !== 'open') return Promise.resolve()
        sessionSnap = { ...sessionSnap, loadingOlder: true, historyLoadStatus: 'loading', historyWasPartial: true }
        notifySession()
        return Promise.resolve().then(() => {
          const page = control.olderPages.shift() || []
          if (page.length) events.prepend(page)
          sessionSnap = {
            ...sessionSnap, loadingOlder: false, historyLoadStatus: 'idle',
            hasMore: control.olderPages.length > 0,
          }
          notifySession()
        })
      },
    }
    const binding = { sessionId, session, eventSource: events }
    const ref = {
      sessionId,
      binding,
      ready: Promise.resolve(binding),
      release() { control.released = true },
    }
    return {
      binding, ref, control, events,
      setRunning(running) {
        sessionSnap = { ...sessionSnap, running }
        notifySession()
      },
      setHistory(next) {
        sessionSnap = { ...sessionSnap, ...next }
        notifySession()
      },
    }
  }

  const bundle1 = makeSessionBundle('s1', '真实会话一', initialEntries)
  const bundle2 = makeSessionBundle('s2', '项目二', [])
  const refs = { s1: bundle1.ref, s2: bundle2.ref }

  function retain(sessionId, options) {
    sessions.retainCalls.push({ sessionId, options })
    if (sessionId === 's-bad') {
      const error = new Error('boom')
      return {
        sessionId: 's-bad',
        binding: null,
        ready: Promise.reject(error),
        release() {},
      }
    }
    const existing = refs[sessionId]
    if (existing) return existing
    return {
      sessionId,
      binding: null,
      ready: Promise.resolve(null),
      release() {},
    }
  }

  let disposer = null
  const ctx = {
    sessions,
    workspaces,
    modelDirectories,
    effect(callback) {
      disposer = callback()
      return () => {}
    },
  }
  plugin.apply(ctx)
  assert.equal(typeof disposer, 'function', 'controller started')
  await waitFor(() => sources.length > 0, 1000, 'page-events EventSource')
  const source = sources[sources.length - 1]
  assert.match(source.url, /\/page-events\?token=tok&client=page-/)
  source.emit('ready', { ok: true })

  const last = () => statePosts[statePosts.length - 1]
  const emitCommand = (kind, extra) => {
    source.emit('command', { kind, to: source.client, id: 'cmd-' + ++seq, ...(extra || {}) })
  }

  await waitFor(() => statePosts.length > 0 && last().v === 2, 1500, 'initial v2 snapshot')
  let snap = last()
  assert.equal(snap.connected, true)
  assert.equal(snap.activeSessionId, null)
  assert.equal(snap.state, null)
  assert.equal(snap.catalogPhase, 'ready')
  assert.deepEqual(snap.catalog.map((r) => r.id), ['s1', 's2', 's3'], 'blank/subagent/side rows filtered, newest first')
  assert.deepEqual(snap.catalog[0], {
    id: 's1', title: '真实会话一', displayTitle: '真实会话一', cwd: 'D:/work/proj', project: 'proj',
    workspaceId: 'w1', workspaceKey: 'workspace:w1', workspaceTitle: '工作区甲',
    workspacePath: 'D:/work', workspaceOrder: 0, archived: false,
    updatedAt: t0 + 3000, running: false, origin: null, parentId: null,
  })
  assert.equal(snap.catalog[1].title, '项目二', 'missing title falls back to displayTitle')
  assert.equal(snap.catalog[1].running, true)
  assert.equal(snap.catalog[1].workspaceTitle, '项目二区')
  assert.equal(snap.catalog[1].archived, true, 'archive membership comes from the workspace registry')
  assert.equal(snap.catalog[2].workspaceKey, 'workspace:w1', 'a workspace member without cwd keeps its workspace')
  assert.equal(snap.catalog[2].workspaceTitle, '工作区甲')
  assert.equal(snap.clientId, source.client)

  // ---- open: retain, bind, derive answer-only history ----
  emitCommand('open', { sessionId: 's1' })
  await waitFor(() => sessions.retainCalls.length === 1, 1000, 'retain call')
  assert.deepEqual(sessions.retainCalls[0], { sessionId: 's1', options: { source: 'freeChatWindow' } })
  await waitFor(() => last().activeSessionId === 's1' && last().state && last().state.openState === 'ready', 1500, 'opened s1')
  snap = last()
  assert.equal(snap.state.sessionId, 's1')
  assert.equal(snap.state.title, '真实会话一')
  assert.equal(snap.state.openError, '')
  assert.equal(snap.state.busy, false)
  assert.equal(snap.state.thinking, false)
  assert.equal(snap.state.canCompose, true)
  assert.equal(snap.state.chimeSeq, 0)
  await waitFor(() => last().state && last().state.reasoning && last().state.reasoning.available, 1500, 'reasoning options loaded')
  snap = last()
  assert.equal(snap.state.reasoning.status, 'ready')
  assert.equal(snap.state.reasoning.effort, 'high', 'current session effort comes from the model-selection projection')
  assert.equal(snap.state.reasoning.defaultEffort, 'high')
  assert.deepEqual(snap.state.reasoning.efforts.map((entry) => entry.id), ['off', 'low', 'high', 'max'])
  assert.deepEqual(snap.state.messages.map((m) => [m.role, m.text]), [
    ['user', '你好，旧问题'],
    ['assistant', '旧回答'],
  ], 'reasoning dropped, system reminders and notices filtered')
  const oldReply = snap.state.messages[1]
  assert.equal(oldReply.tokenCount, 321, 'usage total survives the bridge snapshot')
  assert.equal(typeof oldReply.thinkMs, 'number', 'step/start to assistant/message time survives the bridge snapshot')
  assert.ok(oldReply.thinkMs >= 0)
  assert.equal(typeof oldReply.modelMs, 'number', 'model timing metadata survives the bridge snapshot')
  assert.deepEqual(oldReply.usage, {
    total: 321, input: 200, output: 121, cacheRead: null, cacheWrite: null, reasoning: null,
  })
  assert.equal(JSON.stringify(snap.state.messages).includes('隐藏'), false)
  assert.equal(JSON.stringify(snap.state.messages).includes('system-reminder'), false)

  // ---- reasoning effort: real per-session model selection, plus the marked
  // send compatibility payload for Host builds that only forward send/list ----
  const promptsBeforeReasoning = bundle1.control.submissions.length
  emitCommand('reasoning', { sessionId: 's1', effort: 'max' })
  await waitFor(() => modelSelectCalls.length === 1, 1000, 'reasoning selectModel call')
  assert.deepEqual(modelSelectCalls[0], {
    provider: 'deepseek', model: 'deepseek-chat', reasoningEffort: 'max',
  })
  await waitFor(() => {
    const s = last()
    return s.activeSessionId === 's1' && s.state && s.state.reasoning && s.state.reasoning.effort === 'max'
  }, 1500, 'reasoning state pushed after selection')
  emitCommand('send', {
    sessionId: 's1',
    text: '\u2063fcw-reasoning\u2063' + JSON.stringify({ effort: 'low' }),
  })
  await waitFor(() => {
    const s = last()
    return s.activeSessionId === 's1' && s.state && s.state.reasoning && s.state.reasoning.effort === 'low'
  }, 1500, 'marked reasoning payload over send')
  assert.equal(modelSelectCalls.length, 2)
  assert.deepEqual(modelSelectCalls[1], {
    provider: 'deepseek', model: 'deepseek-chat', reasoningEffort: 'low',
  })
  assert.equal(bundle1.control.submissions.length, promptsBeforeReasoning, 'control payloads never become user prompts')
  emitCommand('reasoning', { sessionId: 's1', effort: 'high' })
  await waitFor(() => last().state && last().state.reasoning && last().state.reasoning.effort === 'high', 1500, 'restore reasoning')

  // ---- send: optimistic pending bubble, then accepted prompt, thinking, streaming, final ----
  emitCommand('send', { sessionId: 's1', text: '测试一下' })
  await waitFor(() => bundle1.control.submissions.length === 1, 1000, 'beginSubmission')
  const submission = bundle1.control.submissions[0]
  assert.equal(submission.input.mode, 'queue')
  assert.equal(submission.input.text, '测试一下')
  assert.deepEqual(submission.input.attachments, [])
  assert.equal(typeof submission.input.onRetire, 'function')
  await waitFor(() => bundle1.control.promptCalls.length === 1, 1000, 'prompt call')
  assert.deepEqual(bundle1.control.promptCalls[0], {
    content: [{ type: 'text', text: '测试一下' }], mode: 'queue', requestId: submission.requestId,
  })
  await waitFor(() => {
    const s = last()
    return s.activeSessionId === 's1' && s.state && s.state.messages.some((m) => m.pending && m.text === '测试一下')
  }, 1500, 'optimistic pending bubble')
  snap = last()
  assert.equal(snap.state.busy, true)
  assert.equal(snap.state.running, false)
  assert.equal(snap.state.thinking, true)
  assert.equal(snap.state.messages[snap.state.messages.length - 1].pending, true)

  bundle1.events.push(eventEntry('user/message', {
    content: [{ type: 'text', text: '测试一下' }],
    source: { kind: 'user', rpcId: submission.requestId },
  }))
  submission.input.onRetire({ reason: 'observed' })
  bundle1.setRunning(true)
  await waitFor(() => {
    const s = last()
    return s.activeSessionId === 's1' && s.state && s.state.running === true &&
      s.state.messages.some((m) => m.role === 'user' && m.text === '测试一下' && !m.pending)
  }, 1500, 'accepted user message')
  snap = last()
  assert.equal(snap.state.messages.filter((m) => m.role === 'user' && m.text === '测试一下').length, 1, 'pending echo replaced, not duplicated')
  assert.equal(snap.state.thinking, true, 'thinking shown before answer text')
  assert.equal(snap.state.chimeSeq, 0, 'no chime while reasoning')

  bundle1.events.push(transientEntry('assistant/live-chunk', {
    attemptId: 'att-1', turn: 2, step: 1, chunk: { type: 'text-delta', text: '正在' },
  }))
  await waitFor(() => {
    const s = last()
    return s.activeSessionId === 's1' && s.state && s.state.messages.some((m) => m.role === 'assistant' && m.streaming && m.text === '正在')
  }, 1500, 'streaming text arrives')
  snap = last()
  assert.equal(snap.state.thinking, false)
  assert.equal(snap.state.streaming, true)
  assert.equal(snap.state.chimeSeq, 1, 'first answer text triggers one chime sequence')

  bundle1.events.push(transientEntry('assistant/live-chunk', {
    attemptId: 'att-1', turn: 2, step: 1, chunk: { type: 'text-delta', text: '回答' },
  }))
  await waitFor(() => {
    const s = last()
    return s.activeSessionId === 's1' && s.state && s.state.messages.some((m) => m.role === 'assistant' && m.streaming && m.text === '正在回答')
  }, 1500, 'more streaming text')
  assert.equal(last().state.chimeSeq, 1, 'more text in the same answer does not ring again')

  bundle1.events.push(eventEntry('assistant/message', {
    message: { content: [{ type: 'reasoning', text: '仍应隐藏' }, { type: 'text', text: '正在回答。' }] },
    turn: 2, step: 1,
  }))
  bundle1.events.push(eventEntry('turn/end', { reason: { kind: 'completed' } }))
  bundle1.setRunning(false)
  await waitFor(() => {
    const s = last()
    return s.activeSessionId === 's1' && s.state && s.state.busy === false &&
      s.state.messages.some((m) => m.role === 'assistant' && m.text === '正在回答。' && !m.streaming)
  }, 1500, 'final durable answer')
  snap = last()
  assert.equal(snap.state.running, false)
  assert.equal(snap.state.thinking, false)
  assert.equal(snap.state.streaming, false)
  assert.equal(snap.state.chimeSeq, 1, 'durable settlement of the same step does not ring again')
  assert.equal(snap.state.messages.filter((m) => m.role === 'assistant').length, 2, 'history plus one new final answer, no duplicate live bubble')
  assert.equal(snap.state.messages[snap.state.messages.length - 1].text, '正在回答。')
  assert.equal(JSON.stringify(snap.state.messages).includes('仍应隐藏'), false)

  // An explicit open of the already-retained session must still publish a
  // snapshot: a newly attached desktop window may have missed the previous one.
  const postsBeforeReopen = statePosts.length
  emitCommand('open', { sessionId: 's1' })
  await waitFor(() => statePosts.length > postsBeforeReopen, 1500, 'forced snapshot on repeated open')
  assert.equal(last().activeSessionId, 's1')
  assert.equal(last().state.openState, 'ready')

  // ---- slash command: matched commands run through session.command, not as a prompt ----
  bundle1.control.commandResult = { ok: true, value: { matched: true } }
  const promptsBeforeSlash = bundle1.control.promptCalls.length
  emitCommand('send', { sessionId: 's1', text: '/compact' })
  await waitFor(() => {
    const s = last()
    return s.activeSessionId === 's1' && s.state && s.state.notice && s.state.notice.text === '已执行命令 /compact'
  }, 1500, 'slash command notice')
  assert.deepEqual(bundle1.control.commandCalls, ['/compact'])
  assert.equal(bundle1.control.promptCalls.length, promptsBeforeSlash, 'matched slash command is not also sent as text')
  assert.equal(last().state.notice.kind, 'info')
  bundle1.control.commandResult = { ok: true, value: { matched: false } }

  // ---- stop ----
  emitCommand('send', { sessionId: 's1', text: '准备停止' })
  await waitFor(() => bundle1.control.submissions.length === 2, 1000, 'second submission')
  emitCommand('stop', { sessionId: 's1' })
  await waitFor(() => bundle1.control.cancelCount === 1, 1000, 'cancel call')

  // ---- close releases the reference and clears the active chat ----
  emitCommand('close', { sessionId: 's1' })
  await waitFor(() => last().activeSessionId === null && last().state === null, 1500, 'closed s1')
  assert.equal(bundle1.control.released, true, 'session reference released')

  // ---- second session + catalog live update ----
  emitCommand('open', { sessionId: 's2' })
  await waitFor(() => last().activeSessionId === 's2' && last().state && last().state.openState === 'ready', 1500, 'opened s2')
  snap = last()
  assert.equal(snap.state.title, '项目二')
  assert.deepEqual(snap.state.messages, [])
  assert.equal(sessions.retainCalls.length, 2)

  listSnapshot.byId.s2 = { ...listSnapshot.byId.s2, title: '项目二改名', updatedAt: t0 + 6000 }
  listSnapshot.byId.s4 = { id: 's4', title: '新增对话', displayTitle: '新增对话', running: false, blank: false, updatedAt: t0 + 7000, retainedBy: {} }
  listSnapshot.ids = ['s4', ...listSnapshot.ids]
  for (const listener of [...listListeners]) listener()
  await waitFor(() => {
    const s = last()
    return s.activeSessionId === 's2' && s.state && s.state.title === '项目二改名' &&
      s.catalog.some((r) => r.id === 's4') && s.catalog[0].id === 's4'
  }, 1500, 'catalog live update')

  // ---- open failure reports an error state instead of crashing ----
  emitCommand('open', { sessionId: 's-bad' })
  await waitFor(() => {
    const s = last()
    return s.activeSessionId === 's-bad' && s.state && s.state.openState === 'error'
  }, 1500, 'open error state')
  snap = last()
  assert.match(snap.state.openError, /boom/)
  assert.equal(snap.state.canCompose, false)
  assert.equal(snap.state.messages.length, 0)

  emitCommand('close', {})
  await waitFor(() => last().activeSessionId === null, 1500, 'closed error session')

  // ---- history command: one older page is loaded into the open window ----
  emitCommand('open', { sessionId: 's1' })
  await waitFor(() => {
    const s = last()
    return s.activeSessionId === 's1' && s.state && s.state.openState === 'ready'
  }, 1500, 'reopened s1 for history')
  assert.equal(last().state.historyHasMore, false)
  bundle1.control.olderPages.push([
    {
      type: 'event',
      event: { type: 'user/message', seq: 2, time: t0 - 5000,
        data: { content: [{ type: 'text', text: '更早的历史提问' }], source: { kind: 'user' } } },
    },
    {
      type: 'event',
      event: { type: 'assistant/message', seq: 3, time: t0 - 4000,
        data: { message: { content: [{ type: 'text', text: '更早的历史回答' }] }, turn: 0, step: 1 } },
    },
  ])
  bundle1.setHistory({ hasMore: true, historyWasPartial: true })
  await waitFor(() => last().state && last().state.historyHasMore === true, 1500, 'history flag reaches snapshot')
  emitCommand('history', { sessionId: 's1' })
  await waitFor(() => {
    const s = last()
    return s.state && s.state.messages[0] && s.state.messages[0].text === '更早的历史提问' &&
      s.state.historyHasMore === false && s.state.historyLoadStatus === 'idle'
  }, 1500, 'history command prepends an older page')
  snap = last()
  assert.equal(bundle1.control.loadOlderCalls, 1, 'history command called loadOlder once')
  assert.equal(snap.state.messages[1].text, '更早的历史回答')
  assert.equal(snap.state.messages[2].text, '你好，旧问题', 'new older page sits before the existing window')
  assert.equal(snap.state.historyWasPartial, true)
  emitCommand('history', { sessionId: 's1' })
  await sleep(40)
  assert.equal(bundle1.control.loadOlderCalls, 1, 'history command does not page past the start')

  disposer()
  await sleep(20)

  console.log('client bridge test passed:', {
    catalog: statePosts[0].catalog.map((r) => r.id + ':' + r.title),
    states: statePosts.length,
    retainCalls: sessions.retainCalls.map((c) => c.sessionId),
    chimeSequence: 1,
    submissions: bundle1.control.submissions.length,
  })
  process.exit(0)
}

main().catch((error) => {
  console.error('CLIENT BRIDGE TEST FAILED', error)
  process.exit(1)
})
