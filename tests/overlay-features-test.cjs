/*
 * Browser-level verification of the desktop companion page and relay.
 * Not shipped in the plugin bundle. Requires the local relay harness
 * (`node tests/relay-dev.mjs`, with autostart disabled) to be running and the
 * Playwright package / Chromium available in this development workspace.
 *
 * The mock DSH page speaks the v2 snapshot/command protocol and behaves like
 * the real headless bridge closely enough to verify:
 *   - default home view, add picker, search, add contacts, switch chats
 *   - right-click pin/unpin, remove only from the overlay (never DSH)
 *   - small avatar icon picker with persistence
 *   - send / thinking / streaming / final / stop and the default-off chime
 *   - collapse thinking ring, completion badge placement, expand, drag, resize
 *   - reload persistence for contacts, icons and the sound preference
 */
const assert = require('node:assert/strict')
const http = require('node:http')
const { createRequire } = require('node:module')
const pw = createRequire('D:/Deepseek harness work---/sunshower-harbor/package.json')
const { chromium } = pw('playwright')

const BASE = process.env.FCW_TEST_BASE || 'http://127.0.0.1:17321'
const WORKSPACE_ROOT = 'D:/Deepseek harness work---'
const PLUGIN_ROOT = WORKSPACE_ROOT + '/dsh-free-chatwindow'
const THEME_CASES = [
  { key: 'moon-dark', name: '月之暗面', sub: 'THE DARK SIDE', base: '#000000', bg: '#1c1c1e', accent: '#2f5bff' },
  { key: 'moon-light', name: '月之亮面', sub: 'THE BRIGHT SIDE', base: '#f5f5f7', bg: '#ffffff', accent: '#0071e3', light: true },
  { key: 'violet-night', name: '紫雨', sub: 'PURPLE RAIN', base: '#05030a', bg: '#151221', accent: '#bf5af2' },
  { key: 'emerald-aurora', name: '翡翠绿洲', sub: 'EMERALD OASIS', base: '#000806', bg: '#0c1512', accent: '#30d158' },
  { key: 'gilded-dusk', name: '加州旅馆', sub: 'HOTEL CALIFORNIA', base: '#0a0503', bg: '#1a100b', accent: '#ff9f0a' },
  { key: 'crimson-dawn', name: '绯红之王', sub: 'KING CRIMSON', base: '#0b0305', bg: '#1c0e13', accent: '#ff375f' },
  { key: 'sakura-bloom', name: '樱吹雪', sub: 'SAKURA ROCK', base: '#f8f2ed', bg: '#fffdfb', accent: '#ad3a61', light: true },
  { key: 'twinstar-night', name: '星之彩', sub: 'STARMAN', base: '#090b18', bg: '#10142a', accent: '#6a5de6' },
  { key: 'clay-folk', name: '大小姐', sub: 'MY LADY', base: '#faf9f5', bg: '#f5f4ed', accent: '#d97757', light: true },
]
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function waitFor(check, timeout, label) {
  const started = Date.now()
  for (;;) {
    if (await check()) return
    if (Date.now() - started > timeout) throw new Error('timed out waiting for ' + label)
    await sleep(40)
  }
}

async function effortPointAt(page, t) {
  return page.evaluate((ratio) => {
    const arc = document.getElementById('effortArc')
    const rect = arc.getBoundingClientRect()
    const W = rect.width
    const H = 60
    const endY = H - 10
    const a = Math.max(16, (W - 36) / 2)
    const sag = Math.max(18, Math.min(36, W * 0.12))
    const radius = (a * a + sag * sag) / (2 * sag)
    const cy = endY + (radius - sag)
    const gammaMax = Math.atan2(a, radius - sag)
    const gamma = (2 * ratio - 1) * gammaMax
    return {
      x: rect.left + W / 2 + radius * Math.sin(gamma),
      y: rect.top + cy - radius * Math.cos(gamma),
    }
  }, t)
}

async function expandAllPickerWorkspaces(page) {
  for (let guard = 0; guard < 12; guard++) {
    const collapsed = page.locator('#pickerList .fcw-workspace-head[aria-expanded="false"]')
    if (await collapsed.count() === 0) return
    await collapsed.first().click()
    await sleep(90)
  }
  throw new Error('picker workspaces did not all expand')
}

async function fontLoaded(page, family, timeout = 15000) {
  await waitFor(async () => await page.evaluate((name) => Array.from(document.fonts).some((face) =>
    face.family.replace(/^["']|["']$/g, '') === name && face.status === 'loaded'), family), timeout, 'font loaded: ' + family)
}

async function main() {
  const hello = await (await fetch(BASE + '/hello')).json()
  assert.equal(hello.ok, true)
  const token = hello.token
  const pageClient = 'overlay-test-page-' + Date.now()
  const baseNow = Date.now()

  const sessions = new Map()
  const catalog = [
    {
      id: 's-chat', title: '悬浮窗夜间聊天', displayTitle: '悬浮窗夜间聊天',
      project: 'Deepseek harness work---', cwd: WORKSPACE_ROOT,
      workspaceId: 'w-main', workspaceKey: 'workspace:w-main', workspaceTitle: 'dsh-free-chatwindow',
      workspacePath: PLUGIN_ROOT, workspaceOrder: 0, archived: false,
      updatedAt: baseNow - 500000, running: false,
    },
    {
      id: 's-code', title: '插件代码重构', displayTitle: '插件代码重构',
      project: 'dsh-free-chatwindow', cwd: 'D:/work/dsh-free-chatwindow',
      workspaceId: 'w-main', workspaceKey: 'workspace:w-main', workspaceTitle: 'dsh-free-chatwindow',
      workspacePath: PLUGIN_ROOT, workspaceOrder: 0, archived: false,
      updatedAt: baseNow - 100000, running: false,
    },
    {
      id: 's-paint', title: '绘画创意草图', displayTitle: '绘画创意草图',
      project: 'art-studio', cwd: 'D:/work/art-studio',
      workspaceId: 'w-art', workspaceKey: 'workspace:w-art', workspaceTitle: 'art-studio',
      workspacePath: 'D:/work/art-studio', workspaceOrder: 1, archived: false,
      updatedAt: baseNow - 300000, running: false,
    },
  ]
  sessions.set('s-chat', {
    messages: [
      { id: 'u-hist-chat', role: 'user', text: '先问一句：悬浮窗现在是什么颜色？', time: baseNow - 500000 },
      {
        id: 'a-hist-chat', role: 'assistant', text: '现在是深夜蓝，不刺眼。\n\n```\nwindow is always on top\n```', time: baseNow - 495000,
        tokenCount: 12500000, thinkMs: 120000, modelMs: 90000,
        usage: { total: 12500000, input: 203000, output: 500000, cacheRead: 11797000, cacheWrite: null, reasoning: 120000 },
      },
      {
        id: 'a-markdown', role: 'assistant', time: baseNow - 490000,
        tokenCount: 71873473, thinkMs: 1873000, modelMs: 1363000,
        usage: { total: 71873473, input: 1203000, output: 3370473, cacheRead: 67300000, cacheWrite: null, reasoning: 500000 },
        text: [
          '### 渲染检查',
          '这是**加粗**、*斜体*、~~删除线~~、`行内代码` 和 [外部链接](https://example.com/docs)。',
          '',
          '- 第一项',
          '- 第二项',
          '  - 嵌套项',
          '- [x] 已完成',
          '- [ ] 未完成',
          '',
          '> 引用块',
          '',
          '| 列 | 值 |',
          '| --- | --- |',
          '| A | 1 |',
          '',
          '$$',
          'E = mc^2',
          '$$',
          '',
          '本地链接 [README](<' + PLUGIN_ROOT + '/README.md>)，本地图片 ![主页预览](<' + PLUGIN_ROOT + '/docs/screenshots/preview-home.webp>) 与 ![添加预览](<' + PLUGIN_ROOT + '/docs/screenshots/preview-add.webp>)。',
        ].join('\n'),
      },
    ],
  })
  sessions.set('s-code', {
    messages: [
      { id: 'u-hist-code', role: 'user', text: '把桌宠窗的置顶逻辑检查一下', time: baseNow - 100000 },
    {
      id: 'a-hist-code', role: 'assistant', text: '已确认：窗口使用系统级置顶，并会在 DSH 启动时展开显示。', time: baseNow - 95000,
      tokenCount: 1234567, thinkMs: 3723000, modelMs: 1200000,
      usage: { total: 1234567, input: 500000, output: 734567, cacheRead: 0, cacheWrite: 0, reasoning: 12345 },
    },
    ],
  })
  sessions.set('s-paint', {
    messages: [
      { id: 'u-hist-paint', role: 'user', text: '帮我画一个安静的夜间头像风格', time: baseNow - 300000 },
      { id: 'a-hist-paint', role: 'assistant', text: '好的，先给你一版深蓝底、低饱和的草图。', time: baseNow - 295000 },
    ],
  })

  // The real DSH page usually already has a current session before the desktop
  // window attaches. Start that way so opening the same session exercises the
  // overlay's cached snapshot path.
  let activeSessionId = 's-chat'
  let activeState = {
    sessionId: 's-chat', title: '悬浮窗夜间聊天', openState: 'ready', openError: '',
    busy: false, running: false, thinking: false, streaming: false, canCompose: true,
    messages: sessions.get('s-chat').messages.slice(), chimeSeq: 0, notice: null,
  }
  let openToken = 0
  let turnSeq = 0
  let messageSeq = 0
  const EFFORTS = [
    { id: 'off', name: 'Off', description: 'Use for simple tasks that do not need reasoning.' },
    { id: 'low', name: 'Low', description: 'Prefer for routine or latency-sensitive tasks.' },
    { id: 'high', name: 'High', description: 'The default balance for most tasks.' },
    { id: 'max', name: 'Max', description: 'Reserve for the hardest quality-first tasks.' },
  ]
  const effortBySession = new Map()
  function reasoningFor(sessionId) {
    return {
      available: true,
      status: 'ready',
      provider: 'deepseek',
      model: 'deepseek-chat',
      modelName: 'DeepSeek Chat',
      effort: effortBySession.get(sessionId) || 'high',
      defaultEffort: 'high',
      pendingEffort: null,
      selecting: false,
      error: null,
      efforts: EFFORTS.map((entry) => ({ ...entry })),
    }
  }

  function snapshot() {
    const state = activeSessionId && activeState && activeState.sessionId === activeSessionId
      ? { ...activeState, reasoning: reasoningFor(activeSessionId) }
      : null
    return {
      v: 2,
      clientId: pageClient,
      connected: true,
      catalog,
      catalogPhase: 'ready',
      activeSessionId,
      state,
    }
  }

  async function push() {
    const response = await fetch(BASE + '/state?token=' + encodeURIComponent(token), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(snapshot()),
    })
    assert.equal(response.status, 204, 'state post accepted')
  }

  function syncSession(sessionId, messages) {
    const session = sessions.get(sessionId)
    if (session && Array.isArray(messages)) session.messages = messages
  }

  const commands = []
  const historyPages = []
  let buffer = ''

  async function handleCommand(command) {
    commands.push(command)
    if (command.kind === 'list') {
      await push()
      return
    }
    if (command.kind === 'close') {
      openToken += 1
      activeSessionId = null
      activeState = null
      await push()
      return
    }
    if (command.kind === 'reasoning') {
      if (command.sessionId && EFFORTS.some((entry) => entry.id === command.effort)) {
        effortBySession.set(command.sessionId, command.effort)
        await push()
      }
      return
    }
    if (command.kind === 'history') {
      if (!activeState || activeSessionId !== command.sessionId || activeState.openState !== 'ready') return
      const page = historyPages.shift()
      if (!page) {
        activeState = Object.assign({}, activeState, {
          historyHasMore: false, historyLoadingOlder: false, historyLoadStatus: 'idle',
        })
        await push()
        return
      }
      activeState = Object.assign({}, activeState, {
        historyLoadingOlder: true, historyLoadStatus: 'loading',
      })
      await push()
      await sleep(60)
      if (!activeState || activeSessionId !== command.sessionId) return
      activeState = Object.assign({}, activeState, {
        messages: page.concat(activeState.messages),
        historyHasMore: historyPages.length > 0,
        historyLoadingOlder: false,
        historyLoadStatus: 'idle',
      })
      syncSession(command.sessionId, activeState.messages)
      await push()
      return
    }
    if (command.kind === 'open') {
      const row = catalog.find((item) => item.id === command.sessionId)
      if (!row) {
        activeSessionId = command.sessionId
        activeState = {
          sessionId: command.sessionId, title: '不可用', openState: 'error', openError: '会话不存在',
          busy: false, running: false, thinking: false, streaming: false, canCompose: false,
          messages: [], chimeSeq: 0, notice: null,
        }
        await push()
        return
      }
      if (activeSessionId === row.id && activeState && activeState.sessionId === row.id) {
        // The unchanged snapshot would be deduplicated, exactly like the real
        // bridge; the overlay must already hold this state from /events.
        return
      }
      const tokenForOpen = ++openToken
      activeSessionId = row.id
      activeState = {
        sessionId: row.id, title: row.title, openState: 'loading', openError: '',
        busy: false, running: false, thinking: false, streaming: false, canCompose: false,
        messages: [], chimeSeq: 0, notice: null,
      }
      await push()
      setTimeout(() => {
        if (tokenForOpen !== openToken || activeSessionId !== row.id) return
        const history = sessions.get(row.id)
        activeState = {
          sessionId: row.id, title: row.title, openState: 'ready', openError: '',
          busy: false, running: false, thinking: false, streaming: false, canCompose: true,
          messages: history ? history.messages.slice() : [], chimeSeq: 0, notice: null,
        }
        push().catch(() => {})
      }, 140)
      return
    }
    if (command.kind === 'send') {
      const sessionId = command.sessionId
      if (!activeState || activeSessionId !== sessionId || activeState.openState !== 'ready') return
      const text = typeof command.text === 'string' ? command.text : ''
      if (!text) return
      if (text.indexOf('\u2063fcw-reasoning\u2063') === 0) {
        try {
          const payload = JSON.parse(text.slice('\u2063fcw-reasoning\u2063'.length))
          if (payload && EFFORTS.some((entry) => entry.id === payload.effort)) {
            effortBySession.set(sessionId, payload.effort)
            await push()
          }
        } catch (error) { /* ignore malformed control payload */ }
        return
      }
      if (text.indexOf('多步过程') >= 0) {
        const myTurn = ++turnSeq
        const processId = 'a-' + myTurn + '-process'
        const reportId = 'a-' + myTurn + '-report'
        const userMessage = { id: 'u-' + (++messageSeq), role: 'user', text, time: Date.now() }
        activeState = Object.assign({}, activeState, {
          busy: true, running: true, thinking: true, streaming: false, notice: null,
          messages: activeState.messages.concat([userMessage]),
        })
        syncSession(sessionId, activeState.messages)
        await push()
        const alive = () => myTurn === turnSeq && activeSessionId === sessionId && activeState
        setTimeout(() => {
          if (!alive()) return
          activeState = Object.assign({}, activeState, {
            thinking: false, streaming: true, chimeSeq: activeState.chimeSeq + 1,
            messages: activeState.messages.concat([{
              id: processId, role: 'assistant', text: '过程正文一：正在检查项目结构。', time: Date.now(), streaming: true,
            }]),
          })
          syncSession(sessionId, activeState.messages)
          push().catch(() => {})
        }, 420)
        setTimeout(() => {
          if (!alive()) return
          activeState = Object.assign({}, activeState, {
            thinking: true, streaming: false,
            messages: activeState.messages.map((m) => m.id === processId
              ? Object.assign({}, m, { text: '过程正文一：检查完成。', streaming: false }) : m),
          })
          syncSession(sessionId, activeState.messages)
          push().catch(() => {})
        }, 1000)
        setTimeout(() => {
          if (!alive()) return
          activeState = Object.assign({}, activeState, {
            thinking: false, streaming: true, chimeSeq: activeState.chimeSeq + 1,
            messages: activeState.messages.concat([{
              id: reportId, role: 'assistant', text: '最终报告：正在整理结论…', time: Date.now(), streaming: true,
            }]),
          })
          syncSession(sessionId, activeState.messages)
          push().catch(() => {})
        }, 1450)
        setTimeout(() => {
          if (!alive()) return
          activeState = Object.assign({}, activeState, {
            busy: false, running: false, thinking: false, streaming: false,
            chimeSeq: activeState.chimeSeq + 1,
            messages: activeState.messages.map((m) => m.id === reportId
              ? Object.assign({}, m, { text: '最终报告：全部完成。', streaming: false }) : m),
          })
          syncSession(sessionId, activeState.messages)
          push().catch(() => {})
        }, 2000)
        return
      }
      const myTurn = ++turnSeq
      const userMessage = { id: 'u-' + (++messageSeq), role: 'user', text, time: Date.now() }
      activeState = Object.assign({}, activeState, {
        busy: true, running: true, thinking: true, streaming: false, notice: null,
        messages: activeState.messages.concat([userMessage]),
      })
      syncSession(sessionId, activeState.messages)
      await push()
      setTimeout(() => {
        if (myTurn !== turnSeq || activeSessionId !== sessionId || !activeState) return
        const answer = { id: 'a-' + myTurn, role: 'assistant', text: '收到：' + text, time: Date.now(), streaming: true }
        activeState = Object.assign({}, activeState, {
          thinking: false, streaming: true, chimeSeq: activeState.chimeSeq + 1,
          messages: activeState.messages.concat([answer]),
        })
        syncSession(sessionId, activeState.messages)
        push().catch(() => {})
      }, 950)
      setTimeout(() => {
        if (myTurn !== turnSeq || activeSessionId !== sessionId || !activeState) return
        const messages = activeState.messages.map((m) => m.id === 'a-' + myTurn
          ? Object.assign({}, m, { text: '收到：' + text + '\n\n已完成。', time: Date.now(), streaming: false })
          : m)
        activeState = Object.assign({}, activeState, {
          busy: false, running: false, thinking: false, streaming: false,
          chimeSeq: activeState.chimeSeq + 1, messages,
        })
        syncSession(sessionId, activeState.messages)
        push().catch(() => {})
      }, 2100)
      return
    }
    if (command.kind === 'stop') {
      const sessionId = command.sessionId
      if (!activeState || activeSessionId !== sessionId) return
      turnSeq += 1
      const messages = activeState.messages
        .map((m) => (m.streaming ? Object.assign({}, m, { streaming: false }) : m))
        .concat([{ id: 'stop-' + (++messageSeq), role: 'assistant', text: '已停止。', time: Date.now() }])
      activeState = Object.assign({}, activeState, {
        busy: false, running: false, thinking: false, streaming: false, messages,
      })
      syncSession(sessionId, activeState.messages)
      await push()
    }
  }

  const pageEvents = http.get(BASE + '/page-events?token=' + encodeURIComponent(token) + '&client=' + encodeURIComponent(pageClient), (res) => {
    res.setEncoding('utf8')
    res.on('data', (data) => {
      buffer += data
      let index
      while ((index = buffer.indexOf('\n\n')) >= 0) {
        const frame = buffer.slice(0, index)
        buffer = buffer.slice(index + 2)
        let event = ''
        let payload = ''
        for (const line of frame.split('\n')) {
          if (line.startsWith('event:')) event = line.slice(6).trim()
          else if (line.startsWith('data:')) payload += line.slice(5).trim()
        }
        if (event === 'command') {
          try { handleCommand(JSON.parse(payload)).catch(() => {}) } catch (error) { /* ignore */ }
        }
      }
    })
  })
  pageEvents.on('error', () => {})
  await sleep(350)
  await push()

  const browser = await chromium.launch({
    headless: true,
    executablePath: 'C:/Users/dengc/AppData/Local/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  })
  const context = await browser.newContext({ viewport: { width: 402, height: 720 }, deviceScaleFactor: 1 })
  await context.addInitScript(() => {
    window.__ov = {
      calls: [],
      collapsedCb: null,
      sideCb: null,
      audioStarts: 0,
      gainValues: [],
      setSide(value) { if (window.__ov.sideCb) window.__ov.sideCb(value) },
    }
    window.fcwOverlay = {
      onCollapsed(cb) { window.__ov.collapsedCb = cb; return () => {} },
      onSide(cb) { window.__ov.sideCb = cb; return () => {} },
      collapse() {
        window.__ov.calls.push(['collapse'])
        if (window.__ov.collapsedCb) window.__ov.collapsedCb(true)
      },
      expand() {
        window.__ov.calls.push(['expand'])
        if (window.__ov.collapsedCb) window.__ov.collapsedCb(false)
      },
      quit() { window.__ov.calls.push(['quit']) },
      bubbleDragStart(x, y) { window.__ov.calls.push(['bubbleStart', x, y]) },
      bubbleDragMove(x, y) { window.__ov.calls.push(['bubbleMove', x, y]) },
      bubbleDragEnd(moved) {
        window.__ov.calls.push(['bubbleEnd', !!moved])
        if (!moved && window.__ov.collapsedCb) window.__ov.collapsedCb(false)
      },
      bubbleDragCancel() { window.__ov.calls.push(['bubbleCancel']) },
      resizeStart(x, y) { window.__ov.calls.push(['resizeStart', x, y]) },
      resizeMove(x, y) { window.__ov.calls.push(['resizeMove', x, y]) },
      resizeEnd() { window.__ov.calls.push(['resizeEnd']) },
      openExternal(url) { window.__ov.calls.push(['openExternal', url]); return Promise.resolve({ ok: true }) },
      openPath(filePath, root) { window.__ov.calls.push(['openPath', filePath, root]); return Promise.resolve({ ok: true }) },
      getBounds() { return Promise.resolve({ x: 0, y: 0, width: 392, height: 664 }) },
    }
    class FakeAudioContext {
      constructor() {
        this.state = 'running'
        this.currentTime = 0
        this.destination = {}
        this.sampleRate = 48000
      }
      createGain() {
        let value = 1
        return {
          gain: {
            get value() { return value },
            set value(next) {
              value = Number(next)
              window.__ov.gainValues.push(value)
            },
            setValueAtTime() {},
            exponentialRampToValueAtTime() {},
            linearRampToValueAtTime() {},
          },
          connect() {},
        }
      }
      createOscillator() {
        return {
          type: '',
          frequency: {
            setValueAtTime() {},
            exponentialRampToValueAtTime() {},
          },
          connect() {},
          start() { window.__ov.audioStarts += 1 },
          stop() {},
        }
      }
      createBuffer(channels, length, sampleRate) {
        const data = Array.from({ length: channels }, () => new Float32Array(length))
        return {
          numberOfChannels: channels,
          length,
          sampleRate,
          getChannelData(channel) { return data[channel] },
        }
      }
      createBufferSource() {
        return {
          buffer: null,
          connect() {},
          start() {},
          stop() {},
        }
      }
      createBiquadFilter() {
        return {
          type: 'lowpass',
          frequency: {
            setValueAtTime() {},
            exponentialRampToValueAtTime() {},
          },
          Q: { setValueAtTime() {} },
          connect() {},
        }
      }
      createConvolver() {
        return {
          buffer: null,
          normalize: true,
          connect() {},
        }
      }
      resume() { this.state = 'running'; return Promise.resolve() }
    }
    window.AudioContext = FakeAudioContext
    window.webkitAudioContext = FakeAudioContext
  })
  const page = await context.newPage()
  const pageErrors = []
  const consoleErrors = []
  page.on('pageerror', (error) => pageErrors.push(String(error && error.stack || error)))
  page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()) })
  const chooseFile = async (buttonSelector, files) => {
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser', { timeout: 3000 }),
      page.click(buttonSelector),
    ])
    await chooser.setFiles(files)
  }

  // Add more turns so the in-conversation timeline has real entries and the
  // message list is tall enough to exercise scrolling/jump behavior.
  const extra = []
  for (let i = 0; i < 20; i++) {
    const prompt = i === 1
      ? '把时间线搜索做成毛玻璃效果，并显示提示词'
      : '测试提示词 ' + (i + 1) + '：请检查当前这一轮对话的显示效果'
    extra.push({ id: 'u-extra-' + i, role: 'user', text: prompt, time: baseNow - 250000 + i * 8000 })
    extra.push({
      id: 'a-extra-' + i, role: 'assistant', time: baseNow - 245000 + i * 8000,
      text: '回复 ' + (i + 1) + '：' + '用于撑开消息滚动高度的长文本，确保时间线跳转能真正滚动到较早的提问。'.repeat(7),
    })
  }
  activeState.messages.push(...extra)
  syncSession('s-chat', activeState.messages)
  await push()

  await page.goto(BASE + '/overlay?token=' + encodeURIComponent(token), { waitUntil: 'load' })
  await page.waitForSelector('#homeView:not([hidden])', { timeout: 4000 })
  await page.waitForSelector('#homeEmpty:not([hidden])', { timeout: 4000 })

  const contactsSeed = [
    {
      sessionId: 's-chat', icon: 'chat', pinned: true, pinnedAt: baseNow - 1000, addedAt: baseNow - 500000,
      titleFallback: '悬浮窗夜间聊天', lastText: '把时间线搜索做成毛玻璃效果，并显示提示词', lastTime: baseNow - 200000,
    },
    {
      sessionId: 's-code', icon: 'code', pinned: false, pinnedAt: 0, addedAt: baseNow - 400000,
      titleFallback: '插件代码重构', lastText: '已确认：窗口使用系统级置顶', lastTime: baseNow - 95000,
    },
    {
      sessionId: 's-paint', icon: 'paint', pinned: false, pinnedAt: 0, addedAt: baseNow - 300000,
      titleFallback: '绘画创意草图', lastText: '好的，先给你一版深蓝底、低饱和的草图。', lastTime: baseNow - 295000,
    },
  ]
  await context.addInitScript((seed) => {
    if (sessionStorage.getItem('__fcwSeeded')) return
    sessionStorage.setItem('__fcwSeeded', '1')
    localStorage.setItem('dsh-free-chatwindow.overlay.contacts.v1', JSON.stringify(seed))
  }, contactsSeed)
  await page.reload({ waitUntil: 'load' })
  await page.waitForSelector('#homeView:not([hidden])', { timeout: 4000 })
  await waitFor(async () => (await page.locator('#homeList .fcw-contact').count()) === 3, 4000, 'three seeded contacts')

  // ---- new header actions: magnifier right of +, clock left of settings ----
  assert.equal(await page.isVisible('#addBtn'), true)
  assert.equal(await page.isVisible('#homeSearchBtn'), true)
  assert.equal(await page.isHidden('#timelineBtn'), true, 'timeline clock only lives in a conversation')
  const homeBarOrder = await page.evaluate(() => {
    const rect = (id) => {
      const box = document.getElementById(id).getBoundingClientRect()
      return { left: box.left, right: box.right, top: box.top, width: box.width }
    }
    return { add: rect('addBtn'), search: rect('homeSearchBtn'), settings: rect('settingsBtn') }
  })
  assert.ok(homeBarOrder.add.right <= homeBarOrder.search.left + 0.5, 'magnifier sits to the right of +')
  assert.ok(homeBarOrder.search.right <= homeBarOrder.settings.left + 0.5, 'magnifier sits left of settings')
  assert.ok(Math.abs(homeBarOrder.search.top - homeBarOrder.add.top) < 2, 'magnifier aligns with the + control')

  // ---- home search: open, filter, empty state, clear, Escape ----
  await page.click('#homeSearchBtn')
  await page.waitForSelector('#homeSearchWrap:not([hidden])')
  await waitFor(async () => await page.evaluate(() => document.activeElement && document.activeElement.id === 'homeSearch'), 1500, 'home search focused')
  assert.equal(await page.getAttribute('#homeSearchBtn', 'aria-expanded'), 'true')
  assert.equal(await page.locator('#homeList .fcw-contact').count(), 3)
  await page.fill('#homeSearch', '绘画')
  await waitFor(async () => (await page.locator('#homeList .fcw-contact').count()) === 1, 1500, 'home search filters by title')
  assert.equal(await page.getAttribute('#homeList .fcw-contact', 'data-session-id'), 's-paint')
  assert.equal(await page.isHidden('#homeSearchEmpty'), true)
  assert.equal(await page.isHidden('#homeSearchClear'), false, 'clear button appears while typing')
  await page.fill('#homeSearch', '绝对不存在的关键词xyz')
  await page.waitForSelector('#homeSearchEmpty:not([hidden])')
  assert.equal(await page.isHidden('#homeList'), true, 'empty search hides the contact list')
  assert.match(await page.textContent('#homeSearchEmpty'), /没有找到匹配的对话/)
  await page.click('#homeSearchEmptyClear')
  await waitFor(async () => (await page.locator('#homeList .fcw-contact').count()) === 3, 1500, 'empty-state clear restores all contacts')
  assert.equal(await page.isHidden('#homeSearchEmpty'), true)
  assert.equal(await page.inputValue('#homeSearch'), '')
  await waitFor(async () => await page.evaluate(() => document.activeElement && document.activeElement.id === 'homeSearch'), 1500, 'home search focused after clear')
  await page.fill('#homeSearch', '插件')
  await waitFor(async () => (await page.locator('#homeList .fcw-contact').count()) === 1, 1500, 'home search filters across title/workspace')
  assert.equal(await page.getAttribute('#homeList .fcw-contact', 'data-session-id'), 's-code')
  await page.press('#homeSearch', 'Escape')
  await waitFor(async () => await page.isHidden('#homeSearchWrap'), 1500, 'Escape closes home search')
  assert.equal(await page.inputValue('#homeSearch'), '')
  assert.equal(await page.getAttribute('#homeSearchBtn', 'aria-expanded'), 'false')
  await waitFor(async () => await page.evaluate(() => document.activeElement && document.activeElement.id === 'homeSearchBtn'), 1500, 'Escape returns focus to magnifier')
  assert.equal(await page.locator('#homeList .fcw-contact').count(), 3)
  await page.click('#homeSearchBtn')
  await page.waitForSelector('#homeSearchWrap:not([hidden])')
  await page.click('#homeSearchBtn')
  await waitFor(async () => await page.isHidden('#homeSearchWrap'), 1500, 'magnifier toggles home search closed')
  assert.equal(await page.locator('#homeList .fcw-contact').count(), 3)

  // ---- contact custom avatars: upload, render, picker state, persistence ----
  const avatarFile = PLUGIN_ROOT + '/docs/screenshots/preview-home.webp'
  const rowCode = '#homeList .fcw-contact[data-session-id="s-code"]'
  const readContacts = () => page.evaluate(() => JSON.parse(localStorage.getItem('dsh-free-chatwindow.overlay.contacts.v1') || '[]'))
  await page.click(rowCode + ' .fcw-contact-av-btn')
  await page.waitForSelector('#iconPicker:not([hidden])')
  assert.equal(await page.locator('#iconCustomBtn.is-selected').count(), 0, 'preset contact starts without a custom image')
  assert.equal(await page.isHidden('#iconCustomClear'), true)
  await chooseFile('#iconCustomBtn', avatarFile)
  await waitFor(async () => await page.isHidden('#iconPicker'), 5000, 'custom avatar upload closes the picker')
  await waitFor(async () => await page.isVisible(rowCode + ' .fcw-avatar-image img'), 5000, 'home row renders the custom avatar')
  let saved = (await readContacts()).find((item) => item.sessionId === 's-code')
  assert.ok(saved.avatar.startsWith('data:image/webp;') || saved.avatar.startsWith('data:image/jpeg;'), 'avatar is compressed as webp/jpeg')
  assert.ok(saved.avatar.length <= 600000, 'stored custom avatar stays inside the size cap')
  assert.equal(saved.icon, 'code', 'preset choice remains stored beneath the custom image')
  assert.equal(await page.getAttribute(rowCode + ' .fcw-avatar-image img', 'src'), saved.avatar)
  await waitFor(async () => /头像已更新/.test(await page.textContent('#homeToast')), 2000, 'custom avatar toast')
  assert.equal(await page.locator(rowCode + ' .fcw-avatar-image').count(), 1)

  // The same image follows the conversation into the chat header and add picker.
  await page.click(rowCode + ' .fcw-contact-main')
  await page.waitForSelector('#chatView:not([hidden])', { timeout: 4000 })
  await waitFor(async () => await page.isVisible('#contactAvatar .fcw-avatar-image img'), 3000, 'chat header renders custom avatar')
  assert.equal(await page.getAttribute('#contactAvatar .fcw-avatar-image img', 'src'), saved.avatar)
  await page.click('#navBack')
  await page.waitForSelector('#homeView:not([hidden])')
  await page.click('#addBtn')
  await page.waitForSelector('#addView:not([hidden])')
  await expandAllPickerWorkspaces(page)
  await waitFor(async () => await page.isVisible('#pickerList .fcw-contact[data-session-id="s-code"] .fcw-avatar-image img'), 3000, 'add picker renders custom avatar for added contact')
  await page.click('#navBack')
  await page.waitForSelector('#homeView:not([hidden])')

  await page.reload({ waitUntil: 'load' })
  await page.waitForSelector('#homeView:not([hidden])', { timeout: 4000 })
  await waitFor(async () => (await page.locator('#homeList .fcw-contact').count()) === 3, 4000, 'home after avatar reload')
  assert.equal(await page.locator(rowCode + ' .fcw-avatar-image').count(), 1, 'custom avatar persists after reload')
  assert.equal(await page.getAttribute(rowCode + ' .fcw-avatar-image img', 'src'), saved.avatar)
  assert.equal((await readContacts()).find((item) => item.sessionId === 's-code').avatar, saved.avatar)

  // Invalid type and oversized files are rejected without destroying the saved image.
  await page.click(rowCode + ' .fcw-contact-av-btn')
  await page.waitForSelector('#iconPicker:not([hidden])')
  assert.equal(await page.locator('#iconCustomPreview img').count(), 1, 'picker previews the saved custom avatar')
  assert.equal(await page.locator('#iconCustomBtn.is-selected').count(), 1)
  assert.equal(await page.isHidden('#iconCustomClear'), false)
  assert.equal(await page.locator('#iconGrid .fcw-icon-choice.is-selected').count(), 0, 'preset is not marked selected while custom image is active')
  await chooseFile('#iconCustomBtn', PLUGIN_ROOT + '/README.md')
  await waitFor(async () => /请选择图片文件/.test(await page.textContent('#homeToast')), 2500, 'non-image upload rejected')
  assert.equal(await page.isVisible('#iconPicker'), true, 'rejected upload keeps the picker open')
  assert.equal((await readContacts()).find((item) => item.sessionId === 's-code').avatar, saved.avatar, 'rejected file leaves saved avatar untouched')
  await chooseFile('#iconCustomBtn', { name: 'too-large.png', mimeType: 'image/png', buffer: Buffer.alloc(13 * 1024 * 1024, 0) })
  await waitFor(async () => /不能超过 12MB/.test(await page.textContent('#homeToast')), 4000, 'oversized upload rejected')
  assert.equal((await readContacts()).find((item) => item.sessionId === 's-code').avatar, saved.avatar)

  await page.click('#iconCustomClear')
  await waitFor(async () => await page.isHidden('#iconPicker'), 2000, 'restore preset closes picker')
  await waitFor(async () => (await page.locator(rowCode + ' .fcw-avatar-image').count()) === 0, 2500, 'restore preset removes custom image')
  assert.equal(await page.locator(rowCode + ' .fcw-preset-avatar[data-icon="code"]').count(), 1, 'restore preset falls back to the saved preset')
  assert.equal((await readContacts()).find((item) => item.sessionId === 's-code').avatar, '')
  await waitFor(async () => /已恢复预设图标/.test(await page.textContent('#homeToast')), 2000, 'restore preset toast')

  // Upload again, then choosing a preset clears the custom override.
  await page.click(rowCode + ' .fcw-contact-av-btn')
  await page.waitForSelector('#iconPicker:not([hidden])')
  await chooseFile('#iconCustomBtn', avatarFile)
  await waitFor(async () => await page.isVisible(rowCode + ' .fcw-avatar-image img'), 5000, 'second custom avatar upload')
  await page.click(rowCode + ' .fcw-contact-av-btn')
  await page.waitForSelector('#iconPicker:not([hidden])')
  await page.click('#iconGrid .fcw-icon-choice[data-icon="music"]')
  await waitFor(async () => await page.isHidden('#iconPicker'), 2000, 'preset choice closes picker')
  await waitFor(async () => (await page.locator(rowCode + ' .fcw-avatar-image').count()) === 0, 2500, 'preset choice clears custom avatar')
  assert.equal(await page.locator(rowCode + ' .fcw-preset-avatar[data-icon="music"]').count(), 1)
  saved = (await readContacts()).find((item) => item.sessionId === 's-code')
  assert.equal(saved.avatar, '')
  assert.equal(saved.icon, 'music')

  // ---- AI avatar settings, validation, persistence, reset ----
  await page.click('#settingsBtn')
  await page.waitForSelector('#settings:not([hidden])')
  assert.equal(await page.locator('#aiAvatarPreview svg').count(), 1, 'default AI avatar is the DSH whale')
  assert.equal(await page.isHidden('#aiAvatarResetBtn'), true, 'reset hidden while using the whale')
  assert.equal(await page.locator('#aiAvatarPreview img').count(), 0)

  // Typography preview: the headline stays; one 14-line Sonnet 116 plus a prose translation.
  await page.locator('#typePreview').evaluate((node) => node.scrollIntoView({ block: 'start', behavior: 'instant' }))
  await sleep(120)
  const poemPreview = await page.evaluate(() => {
    const preview = document.getElementById('typePreview')
    const poem = preview.querySelector('.fcw-type-preview-poem')
    const translation = preview.querySelector('.fcw-type-preview-translation')
    const scaleCard = document.querySelector('#settings .fcw-card--size')
    const previewBox = preview.getBoundingClientRect()
    const scaleBox = scaleCard.getBoundingClientRect()
    return {
      title: preview.querySelector('.fcw-type-preview-title').textContent,
      poemCount: preview.querySelectorAll('.fcw-type-preview-poem').length,
      translationCount: preview.querySelectorAll('.fcw-type-preview-translation').length,
      lines: poem.querySelectorAll('br').length + 1,
      translationBreaks: translation.querySelectorAll('br').length,
      english: poem.textContent,
      chinese: translation.textContent,
      credit: preview.querySelector('.fcw-type-preview-credit').textContent,
      height: previewBox.height,
      scrollHeight: preview.scrollHeight,
      clientHeight: preview.clientHeight,
      controlVisible: previewBox.top >= 0 && scaleBox.bottom <= window.innerHeight + 1,
    }
  })
  assert.equal(poemPreview.title, '山高月小，水落石出。', 'headline remains untouched')
  assert.equal(poemPreview.poemCount, 1, 'there is exactly one poem')
  assert.equal(poemPreview.translationCount, 1, 'the Chinese translation is a separate prose block')
  assert.equal(poemPreview.lines, 14, 'the poem is exactly fourteen lines')
  assert.equal(poemPreview.translationBreaks, 0, 'the translation is one paragraph, not a second 14-line poem')
  assert.match(poemPreview.english, /Let me not to the marriage of true minds/)
  assert.match(poemPreview.english, /I never writ, nor no man ever loved\./)
  assert.match(poemPreview.english, /Love's not Time's fool/)
  assert.match(poemPreview.chinese, /两颗真心的结合/)
  assert.match(poemPreview.chinese, /世上也从未有人真正爱过/)
  assert.match(poemPreview.credit, /William Shakespeare, Sonnet 116/)
  assert.ok(poemPreview.height <= 360.5, 'preview is capped so the size controls stay in view')
  assert.equal(poemPreview.controlVisible, true, 'font size controls are visible together with the live preview')
  assert.ok(poemPreview.scrollHeight > poemPreview.clientHeight + 2, 'full sonnet is reachable by scrolling inside the preview')
  const previewScroll = await page.evaluate(() => {
    const preview = document.getElementById('typePreview')
    preview.scrollTop = preview.scrollHeight
    const credit = preview.querySelector('.fcw-type-preview-credit')
    return {
      scrolled: preview.scrollTop > 0,
      creditVisible: credit.getBoundingClientRect().bottom <= preview.getBoundingClientRect().bottom + 1,
    }
  })
  assert.equal(previewScroll.scrolled, true, 'preview scrolls to the translation and credit')
  assert.equal(previewScroll.creditVisible, true, 'the trailing credit becomes visible at the end of the preview')

  await chooseFile('#aiAvatarUploadBtn', PLUGIN_ROOT + '/README.md')
  await waitFor(async () => /请选择图片文件/.test(await page.textContent('#aiAvatarHint')), 2500, 'AI avatar rejects non-image')
  assert.equal(await page.locator('#aiAvatarHint.is-error').count(), 1, 'AI avatar error styled inline')
  assert.equal(await page.locator('#aiAvatarPreview svg').count(), 1, 'failed AI upload keeps the whale')
  assert.equal(await page.evaluate(() => localStorage.getItem('dsh-free-chatwindow.overlay.ai-avatar.v1')), null)

  await chooseFile('#aiAvatarUploadBtn', PLUGIN_ROOT + '/docs/screenshots/preview-add.webp')
  await waitFor(async () => await page.isVisible('#aiAvatarPreview img'), 5000, 'AI avatar preview updates')
  await waitFor(async () => await page.isHidden('#aiAvatarResetBtn') === false, 1500, 'AI avatar reset appears')
  assert.match(await page.textContent('#aiAvatarHint'), /AI 头像已更新/)
  assert.equal(await page.locator('#aiAvatarHint.is-error').count(), 0)
  const savedAi = await page.evaluate(() => localStorage.getItem('dsh-free-chatwindow.overlay.ai-avatar.v1'))
  assert.ok(savedAi && (savedAi.startsWith('data:image/webp;') || savedAi.startsWith('data:image/jpeg;')))
  assert.ok(savedAi.length <= 600000)
  assert.equal(await page.getAttribute('#aiAvatarPreview img', 'src'), savedAi)

  await page.click('#navBack')
  await page.waitForSelector('#homeView:not([hidden])')
  await page.click(rowCode + ' .fcw-contact-main')
  await page.waitForSelector('#chatView:not([hidden])', { timeout: 4000 })
  await waitFor(async () => await page.isVisible('#messages .fcw-msg-assistant .fcw-ai-avatar-image'), 4000, 'AI avatar renders on assistant rows')
  assert.equal(await page.getAttribute('#messages .fcw-msg-assistant .fcw-ai-avatar-image', 'src'), savedAi)
  const aiAvatarCount = await page.locator('#messages .fcw-msg-assistant .fcw-ai-avatar-image').count()
  const assistantCount = await page.locator('#messages .fcw-msg-assistant').count()
  assert.equal(aiAvatarCount, assistantCount, 'all assistant rows use the custom avatar')

  await page.reload({ waitUntil: 'load' })
  await page.waitForSelector('#homeView:not([hidden])', { timeout: 4000 })
  await waitFor(async () => (await page.locator('#homeList .fcw-contact').count()) === 3, 4000, 'home after AI avatar reload')
  await page.click(rowCode + ' .fcw-contact-main')
  await page.waitForSelector('#chatView:not([hidden])', { timeout: 4000 })
  await waitFor(async () => await page.isVisible('#messages .fcw-msg-assistant .fcw-ai-avatar-image'), 4000, 'AI avatar persists after reload')
  assert.equal(await page.getAttribute('#messages .fcw-msg-assistant .fcw-ai-avatar-image', 'src'), savedAi)

  await page.click('#settingsBtn')
  await page.waitForSelector('#settings:not([hidden])')
  await waitFor(async () => await page.isVisible('#aiAvatarPreview img'), 2500, 'settings restores uploaded AI avatar')
  await page.click('#aiAvatarResetBtn')
  await waitFor(async () => (await page.locator('#aiAvatarPreview img').count()) === 0, 2500, 'reset removes custom AI avatar preview')
  assert.equal(await page.locator('#aiAvatarPreview svg').count(), 1, 'reset restores the official whale')
  assert.equal(await page.isHidden('#aiAvatarResetBtn'), true)
  assert.equal(await page.evaluate(() => localStorage.getItem('dsh-free-chatwindow.overlay.ai-avatar.v1')), null)
  await waitFor(async () => /已恢复官方鲸鱼头像/.test(await page.textContent('#aiAvatarHint')), 1500, 'AI avatar reset message')
  await page.click('#navBack')
  await page.waitForSelector('#chatView:not([hidden])', { timeout: 4000 })
  await waitFor(async () => (await page.locator('#messages .fcw-msg-assistant').count()) >= 1, 4000, 'assistant rows after AI reset')
  assert.equal(await page.locator('#messages .fcw-ai-avatar-image').count(), 0, 'reset returns assistant rows to the whale glyph')
  assert.ok((await page.locator('#messages .fcw-msg-assistant .fcw-msg-avatar svg').count()) >= 1)

  // ---- in-conversation timeline search: toggle, blur, hover, keyboard, jump, themes ----
  await page.click('#navBack')
  await page.waitForSelector('#homeView:not([hidden])')
  await page.click('#homeList .fcw-contact[data-session-id="s-chat"] .fcw-contact-main')
  await page.waitForSelector('#chatView:not([hidden])', { timeout: 4000 })
  await waitFor(async () => (await page.locator('#messages .fcw-msg-user').count()) === 21, 4000, 'full seeded conversation renders')
  await waitFor(async () => await page.isVisible('#timelineBtn'), 2000, 'clock visible in chat header')
  const chatBarOrder = await page.evaluate(() => {
    const rect = (id) => {
      const box = document.getElementById(id).getBoundingClientRect()
      return { left: box.left, right: box.right, top: box.top }
    }
    return { clock: rect('timelineBtn'), settings: rect('settingsBtn') }
  })
  assert.ok(chatBarOrder.clock.right <= chatBarOrder.settings.left + 0.5, 'clock sits to the left of settings')
  assert.ok(Math.abs(chatBarOrder.clock.top - chatBarOrder.settings.top) < 2, 'clock aligns with the header controls')
  assert.equal(await page.isHidden('#timelineSearch'), true, 'timeline panel starts hidden')
  const closedBlur = await page.evaluate(() => getComputedStyle(document.getElementById('messages')).filter)
  assert.equal(closedBlur, 'none', 'messages are crisp before opening the timeline')

  await waitFor(async () => (await page.evaluate(() => document.getElementById('messages').scrollTop)) > 100, 3000, 'conversation is scrolled at the bottom')
  const scrollBefore = await page.evaluate(() => document.getElementById('messages').scrollTop)
  await page.click('#timelineBtn')
  await page.waitForSelector('#timelineSearch:not([hidden])')
  await waitFor(async () => await page.evaluate(() => document.getElementById('chatView').classList.contains('is-timeline-open')), 1500, 'timeline open class')
  await waitFor(async () => await page.evaluate(() => getComputedStyle(document.getElementById('messages')).filter.includes('blur(7px)')), 2000, 'blur transition reaches full strength')
  await waitFor(async () => await page.evaluate(() => {
    const active = document.activeElement
    return !!(active && active.classList.contains('fcw-timeline-mark'))
  }), 2000, 'timeline open focuses the current prompt')
  assert.equal(await page.getAttribute('#timelineBtn', 'aria-expanded'), 'true')
  const timelineState = await page.evaluate(() => {
    const messages = document.getElementById('messages')
    const panel = document.getElementById('timelineSearch')
    const marks = Array.from(panel.querySelectorAll('.fcw-timeline-mark'))
    const first = marks[0]
    const tick = first.querySelector('.fcw-timeline-tick')
    const panelBox = panel.getBoundingClientRect()
    const list = document.getElementById('timelineList')
    const listBox = list.getBoundingClientRect()
    const active = document.activeElement
    const activeBox = active && active.classList.contains('fcw-timeline-mark') ? active.getBoundingClientRect() : null
    const messagesStyle = getComputedStyle(messages)
    const firstStyle = getComputedStyle(first)
    const tickStyle = getComputedStyle(tick)
    const tickBox = tick.getBoundingClientRect()
    return {
      marks: marks.length,
      times: marks.map((mark) => mark.dataset.time),
      prompts: marks.map((mark) => mark.dataset.prompt),
      ticks: panel.querySelectorAll('.fcw-timeline-tick').length,
      railScrollable: list.scrollHeight > list.clientHeight + 2,
      railScrollTop: list.scrollTop,
      focusedMarkId: active && active.dataset ? active.dataset.messageId : null,
      focusedInRail: !!activeBox && activeBox.top >= listBox.top - 1 && activeBox.bottom <= listBox.bottom + 1,
      messagesFilter: messagesStyle.filter,
      messagesOpacity: messagesStyle.opacity,
      messagesPointer: messagesStyle.pointerEvents,
      listInView: listBox.left >= panelBox.left - 1 && listBox.right <= panelBox.right + 1 && listBox.top >= panelBox.top - 1 && listBox.bottom <= panelBox.bottom + 1,
      listLeftAligned: listBox.left - panelBox.left < 30,
      markBg: firstStyle.backgroundColor,
      tickBg: tickStyle.backgroundColor,
      tickWidth: tickBox.width,
      tickHeight: tickBox.height,
      panelBottomGap: panelBox.bottom - document.getElementById('composer').getBoundingClientRect().top,
    }
  })
  assert.equal(timelineState.marks, 21, 'one timeline bar per user prompt')
  assert.equal(timelineState.ticks, 21, 'each bar carries its own tick mark')
  assert.equal(timelineState.times.length, 21)
  assert.equal(timelineState.railScrollable, true, '21 prompts overflow the fixed-height rail')
  assert.ok(timelineState.railScrollTop > 0, 'the rail auto-scrolls down to the current prompt when opened')
  assert.equal(timelineState.focusedInRail, true, 'the auto-focused current prompt is visible inside the rail')
  assert.ok(timelineState.focusedMarkId && timelineState.focusedMarkId.indexOf('u-') === 0)
  for (const time of timelineState.times) assert.match(time, /^\d{2}:\d{2}$/, 'every timeline entry shows a timestamp')
  assert.ok(timelineState.prompts[2].includes('把时间线搜索做成毛玻璃效果'), 'timeline carries prompt text')
  assert.match(timelineState.messagesFilter, /blur\(7px\)/, 'conversation content gets frosted blur')
  assert.ok(Number(timelineState.messagesOpacity) < 0.6, 'blurred conversation dims')
  assert.equal(timelineState.messagesPointer, 'none', 'blurred conversation cannot be clicked through the timeline')
  assert.equal(timelineState.listInView, true, 'timeline list stays inside the conversation viewport')
  assert.equal(timelineState.listLeftAligned, true, 'timeline list sits along the left edge like a DSH rail')
  assert.ok(timelineState.panelBottomGap >= -1, 'timeline overlay stops above the composer')
  assert.ok(timelineState.panelBottomGap < 3, 'timeline overlay uses the composer as its lower bound')

  const thirdMark = page.locator('#timelineList .fcw-timeline-mark').nth(2)
  const thirdBox = await thirdMark.boundingBox()
  assert.ok(thirdBox && thirdBox.y > 0)
  const baseTick = await page.evaluate(() => {
    const mark = document.querySelectorAll('#timelineList .fcw-timeline-mark')[2]
    const tick = mark.querySelector('.fcw-timeline-tick')
    const markStyle = getComputedStyle(mark)
    const tickStyle = getComputedStyle(tick)
    const box = tick.getBoundingClientRect()
    return { markBg: markStyle.backgroundColor, markColor: markStyle.color, tickBg: tickStyle.backgroundColor, tickWidth: box.width, tickHeight: box.height }
  })
  await thirdMark.hover()
  await waitFor(async () => await page.evaluate(() => {
    const preview = document.getElementById('timelinePreview')
    return !preview.hidden && preview.classList.contains('is-visible')
  }), 1500, 'timeline hover preview appears')
  await sleep(260)
  const hoverState = await page.evaluate(() => {
    const preview = document.getElementById('timelinePreview')
    const mark = document.querySelectorAll('#timelineList .fcw-timeline-mark')[2]
    const tick = mark.querySelector('.fcw-timeline-tick')
    const markStyle = getComputedStyle(mark)
    const tickStyle = getComputedStyle(tick)
    const box = tick.getBoundingClientRect()
    const previewBox = preview.getBoundingClientRect()
    const chatBox = document.getElementById('chatView').getBoundingClientRect()
    const markBox = mark.getBoundingClientRect()
    return {
      time: preview.querySelector('.fcw-timeline-preview-time').textContent,
      text: preview.querySelector('.fcw-timeline-preview-text').textContent,
      markBg: markStyle.backgroundColor,
      markColor: markStyle.color,
      tickBg: tickStyle.backgroundColor,
      tickWidth: box.width,
      tickHeight: box.height,
      opacity: getComputedStyle(preview).opacity,
      previewInside: previewBox.left >= chatBox.left - 1 && previewBox.right <= chatBox.right + 1 && previewBox.top >= chatBox.top - 1 && previewBox.bottom <= chatBox.bottom + 1,
      previewRightOfMark: previewBox.left >= markBox.right - 1,
    }
  })
  assert.equal(hoverState.time, timelineState.times[2], 'preview repeats the hovered timestamp')
  assert.ok(hoverState.text.includes('把时间线搜索做成毛玻璃效果'), 'preview shows the original prompt excerpt')
  assert.ok(hoverState.tickWidth > baseTick.tickWidth * 1.35, 'hovered tick gets noticeably longer')
  assert.ok(hoverState.tickHeight > baseTick.tickHeight * 1.25, 'hovered tick gets visibly thicker')
  assert.notEqual(hoverState.tickBg, baseTick.tickBg, 'hovered tick brightens')
  assert.notEqual(hoverState.markBg, baseTick.markBg, 'hovered timeline row gets a lit background')
  assert.notEqual(hoverState.markColor, baseTick.markColor, 'hovered timeline row text brightens')
  assert.ok(Number(hoverState.opacity) > 0.9, 'preview is fully visible after its fade-in')
  assert.equal(hoverState.previewInside, true, 'preview stays inside the conversation viewport')
  assert.equal(hoverState.previewRightOfMark, true, 'preview opens beside the bar, not over it')

  // Keyboard preview + arrow navigation.
  await thirdMark.focus()
  await sleep(80)
  await page.keyboard.press('ArrowUp')
  await waitFor(async () => await page.evaluate(() => {
    const active = document.activeElement
    return !!(active && active.classList.contains('fcw-timeline-mark') && active.dataset.messageId === 'u-extra-0')
  }), 1500, 'ArrowUp moves focus to the previous timeline entry')
  await waitFor(async () => (await page.textContent('#timelinePreview')).includes('测试提示词 1：请检查'), 1500, 'focus preview follows keyboard navigation')
  await page.keyboard.press('ArrowDown')
  await waitFor(async () => await page.evaluate(() => {
    const active = document.activeElement
    return !!(active && active.classList.contains('fcw-timeline-mark') && active.dataset.messageId === 'u-extra-1')
  }), 1500, 'ArrowDown moves focus back down')

  // Clicking the first bar closes the timeline and jumps to the first prompt.
  await page.click('#timelineList .fcw-timeline-mark >> nth=0')
  await waitFor(async () => await page.isHidden('#timelineSearch'), 2000, 'clicking a bar closes timeline')
  assert.equal(await page.evaluate(() => document.getElementById('chatView').classList.contains('is-timeline-open')), false, 'blur class removed after jump')
  await waitFor(async () => await page.evaluate(() => getComputedStyle(document.getElementById('messages')).filter === 'none'), 2000, 'messages return crisp after jump')
  await waitFor(async () => await page.evaluate(() => document.getElementById('messages').scrollTop) < 100, 3000, 'jump scrolls to earliest prompt')
  await waitFor(async () => await page.evaluate(() => {
    const messages = document.getElementById('messages')
    const row = messages.querySelector('[data-fcw-id="u-hist-chat"]')
    if (!row) return false
    const diff = row.getBoundingClientRect().top - messages.getBoundingClientRect().top
    return diff >= -4 && diff <= 36
  }), 3000, 'jumped prompt sits near the top of the message viewport')
  assert.ok(scrollBefore > 100)
  assert.ok((await page.evaluate(() => document.getElementById('messages').scrollTop)) < scrollBefore - 100, 'jump actually scrolls up')
  await waitFor(async () => await page.evaluate(() => document.activeElement && document.activeElement.id === 'timelineBtn'), 1500, 'focus returns to the clock after jump')

  await page.click('#timelineBtn')
  await page.waitForSelector('#timelineSearch:not([hidden])')
  await page.keyboard.press('Escape')
  await waitFor(async () => await page.isHidden('#timelineSearch'), 2000, 'Escape closes timeline')
  await waitFor(async () => await page.evaluate(() => getComputedStyle(document.getElementById('messages')).filter === 'none'), 2000, 'messages crisp after Escape')
  await waitFor(async () => await page.evaluate(() => document.activeElement && document.activeElement.id === 'timelineBtn'), 1500, 'Escape returns focus to clock')

  await page.click('#timelineBtn')
  await page.waitForSelector('#timelineSearch:not([hidden])')
  const viewBox = await page.locator('#chatView').boundingBox()
  assert.ok(viewBox && viewBox.width > 200 && viewBox.height > 200)
  await page.mouse.click(Math.round(viewBox.x + viewBox.width - 36), Math.round(viewBox.y + 120))
  await waitFor(async () => await page.isHidden('#timelineSearch'), 2000, 'clicking outside the timeline closes it')
  await waitFor(async () => await page.evaluate(() => document.activeElement && document.activeElement.id === 'timelineBtn'), 1500, 'outside close returns focus to clock')
  await waitFor(async () => await page.evaluate(() => getComputedStyle(document.getElementById('messages')).filter === 'none'), 2000, 'messages crisp after outside close')

  await page.click('#timelineBtn')
  await page.waitForSelector('#timelineSearch:not([hidden])')
  await page.click('#timelineBtn')
  await waitFor(async () => await page.isHidden('#timelineSearch'), 2000, 'clock toggles timeline closed')
  await page.click('#timelineBtn')
  await page.waitForSelector('#timelineSearch:not([hidden])')
  // The frosted panel reads its colors from theme variables on every palette.
  const timelineLooks = []
  for (const key of ['sakura-bloom', 'twinstar-night', 'clay-folk']) {
    await sleep(220)
    const look = await page.evaluate((themeKey) => {
      document.documentElement.dataset.theme = themeKey
      const tick = document.querySelector('#timelineList .fcw-timeline-tick')
      const list = document.getElementById('timelineList')
      const preview = document.getElementById('timelinePreview')
      const time = document.querySelector('#timelineList .fcw-timeline-time')
      return {
        key: themeKey,
        tickBg: getComputedStyle(tick).backgroundColor,
        tickGlow: getComputedStyle(tick).boxShadow,
        listBg: getComputedStyle(list).backgroundColor,
        previewBg: getComputedStyle(preview).backgroundColor,
        previewBorder: getComputedStyle(preview).borderTopColor,
        timeColor: getComputedStyle(time).color,
        listBackdrop: getComputedStyle(list).backdropFilter,
        colorScheme: getComputedStyle(document.documentElement).colorScheme,
      }
    }, key)
    timelineLooks.push(look)
  }
  await page.evaluate(() => { document.documentElement.dataset.theme = 'moon-dark' })
  assert.equal(timelineLooks.length, 3)
  assert.equal(new Set(timelineLooks.map((item) => item.tickBg)).size, 3, 'timeline ticks take a distinct color in each new theme')
  assert.equal(new Set(timelineLooks.map((item) => item.previewBg)).size, 3, 'timeline previews inherit each theme surface')
  assert.equal(new Set(timelineLooks.map((item) => item.listBg)).size, 3, 'timeline rail inherits each theme surface')
  for (const look of timelineLooks) {
    assert.notEqual(look.tickBg, 'rgba(0, 0, 0, 0)', look.key + ' tick is painted')
    assert.notEqual(look.previewBg, 'rgba(0, 0, 0, 0)', look.key + ' preview is opaque enough to read')
    assert.equal(look.listBackdrop, 'blur(10px) saturate(1.08)', look.key + ' rail keeps the frosted theme surface')
    if (look.key === 'sakura-bloom' || look.key === 'clay-folk') assert.match(look.colorScheme, /light/, look.key + ' uses native light controls')
    else assert.match(look.colorScheme, /dark/, look.key + ' keeps native dark controls')
  }
  await page.keyboard.press('Escape')
  await waitFor(async () => await page.isHidden('#timelineSearch'), 2000, 'timeline closed after theme pass')

  // Claude-flavoured clay-folk details: parchment user bubble with ink text,
  // ink primary action and a clay send button.
  const clayLook = await page.evaluate(() => {
    document.documentElement.dataset.theme = 'clay-folk'
    const bubble = document.querySelector('#messages .fcw-msg-user .fcw-bubble')
    const primary = document.querySelector('#homeEmpty .fcw-primary-btn')
    const bubbleStyle = getComputedStyle(bubble)
    return {
      userBubbleColor: bubbleStyle.color,
      userBubbleBg: bubbleStyle.backgroundImage,
      primaryBg: getComputedStyle(primary).backgroundColor,
      primaryColor: getComputedStyle(primary).color,
    }
  })
  assert.equal(clayLook.userBubbleColor, 'rgb(20, 20, 19)', 'clay-folk user bubble uses Claude ink text')
  assert.match(clayLook.userBubbleBg, /rgb\(240, 238, 230\)/, 'clay-folk user bubble sits on Claude parchment')
  assert.equal(clayLook.primaryBg, 'rgb(20, 20, 19)', 'clay-folk primary action is Claude ink')
  assert.equal(clayLook.primaryColor, 'rgb(250, 249, 245)', 'clay-folk primary action text is ivory')
  await page.fill('#input', 'clay send check')
  await waitFor(async () => await page.evaluate(() => !document.getElementById('sendBtn').disabled), 1500, 'send button enables for draft')
  await waitFor(async () => await page.evaluate(() => getComputedStyle(document.getElementById('sendBtn')).backgroundColor === 'rgb(217, 119, 87)'), 2500, 'clay-folk send button settles to clay')
  const claySend = await page.evaluate(() => {
    const send = document.getElementById('sendBtn')
    return { bg: getComputedStyle(send).backgroundColor, color: getComputedStyle(send).color }
  })
  assert.equal(claySend.bg, 'rgb(217, 119, 87)', 'clay-folk enabled send button uses Claude clay')
  assert.equal(claySend.color, 'rgb(250, 249, 245)', 'clay-folk send icon uses ivory')
  await page.fill('#input', '')
  await page.evaluate(() => { document.documentElement.dataset.theme = 'moon-dark' })

  // Reduced motion: blur still works, transitions are disabled.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.click('#timelineBtn')
  await page.waitForSelector('#timelineSearch:not([hidden])')
  const reduced = await page.evaluate(() => ({
    messages: getComputedStyle(document.getElementById('messages')).transitionDuration,
    tick: getComputedStyle(document.querySelector('#timelineList .fcw-timeline-tick')).transitionDuration,
    blur: getComputedStyle(document.getElementById('messages')).filter,
  }))
  assert.match(reduced.blur, /blur\(7px\)/, 'reduced motion keeps the frosted timeline state')
  assert.ok(reduced.messages === '0s' || reduced.messages === '0s, 0s', 'reduced motion removes the blur fade')
  assert.equal(reduced.tick, '0s', 'reduced motion removes tick transitions')
  await page.keyboard.press('Escape')
  await waitFor(async () => await page.isHidden('#timelineSearch'), 2000, 'timeline closed after reduced-motion pass')
  await page.emulateMedia({ reducedMotion: 'no-preference' })

  // A timeline rebuild while open (e.g. optimistic id becomes the persisted id)
  // must keep keyboard focus in the rail and refresh the preview.
  await page.click('#timelineBtn')
  await page.waitForSelector('#timelineSearch:not([hidden])')
  await page.locator('#timelineList .fcw-timeline-mark').nth(2).focus()
  await sleep(120)
  const focusedBefore = await page.evaluate(() => ({
    id: document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.messageId : null,
    index: Array.prototype.indexOf.call(document.querySelectorAll('#timelineList .fcw-timeline-mark'), document.activeElement),
  }))
  assert.equal(focusedBefore.id, 'u-extra-1')
  assert.equal(focusedBefore.index, 2)
  const renamedId = 'u-extra-1-ack'
  activeState.messages = activeState.messages.map((message) => (
    message.id === 'u-extra-1' ? { ...message, id: renamedId } : message
  ))
  syncSession('s-chat', activeState.messages)
  await push()
  await waitFor(async () => await page.evaluate((id) => {
    const active = document.activeElement
    return !!(active && active.classList.contains('fcw-timeline-mark') && active.dataset.messageId === id)
  }, renamedId), 4000, 'timeline rebuild keeps focus at the same index')
  await waitFor(async () => (await page.textContent('#timelinePreview')).includes('把时间线搜索做成毛玻璃效果'), 2000, 'timeline rebuild refreshes the focused preview')
  assert.equal(await page.locator('#timelineList .fcw-timeline-mark').count(), 21, 'timeline rebuild preserves all entries')
  await page.keyboard.press('Escape')
  await waitFor(async () => await page.isHidden('#timelineSearch'), 2000, 'timeline closed after rebuild test')

  // Lazy history: the timeline loads older pages from DSH on demand instead of
  // holding the whole conversation. Opening at the rail's top pulls one page;
  // the edge control pulls the next and finally shows the conversation start.
  activeState.historyHasMore = true
  activeState.historyLoadingOlder = false
  activeState.historyLoadStatus = 'idle'
  historyPages.push(
    [
      { id: 'u-old-near', role: 'user', text: '更早的提问（近）：帮我检查上一版配色', time: baseNow - 380000 },
      { id: 'a-old-near', role: 'assistant', text: '上一版配色检查完成。', time: baseNow - 370000 },
    ],
    [
      { id: 'u-old-far', role: 'user', text: '更早的提问（远）：从这里开始的第一轮对话', time: baseNow - 460000 },
      { id: 'a-old-far', role: 'assistant', text: '这是更早的回答。', time: baseNow - 450000 },
    ],
  )
  await push()
  await page.click('#timelineBtn')
  await page.waitForSelector('#timelineSearch:not([hidden])')
  await waitFor(async () => (await page.locator('#timelineList .fcw-timeline-mark').count()) === 22, 5000, 'opening timeline auto-loads one older history page')
  await waitFor(async () => await page.isVisible('#timelineList .fcw-timeline-load'), 2000, 'load control remains while older history exists')
  const afterFirstHistory = await page.$$eval('#timelineList .fcw-timeline-mark', (nodes) => nodes.map((node) => node.dataset.prompt))
  assert.match(afterFirstHistory[0], /更早的提问（近）/, 'the first older page is prepended into the timeline')
  assert.match(await page.textContent('#timelineList .fcw-timeline-load'), /加载更早/)
  await page.click('#timelineList .fcw-timeline-load')
  await waitFor(async () => (await page.locator('#timelineList .fcw-timeline-mark').count()) === 23, 5000, 'load control fetches the next older page')
  await waitFor(async () => (await page.locator('#timelineList .fcw-timeline-edge').count()) === 1, 2000, 'conversation start edge appears when history is exhausted')
  assert.equal(await page.locator('#timelineList .fcw-timeline-load').count(), 0, 'load control disappears at the start of history')
  assert.equal(await page.textContent('#timelineList .fcw-timeline-edge'), '对话起点')
  const afterSecondHistory = await page.$$eval('#timelineList .fcw-timeline-mark', (nodes) => nodes.map((node) => node.dataset.prompt))
  assert.match(afterSecondHistory[0], /更早的提问（远）/, 'the farther page ends up before the nearer page')
  assert.match(afterSecondHistory[1], /更早的提问（近）/, 'already loaded history keeps its order')
  await page.locator('#timelineList .fcw-timeline-mark').nth(0).click()
  await waitFor(async () => await page.isHidden('#timelineSearch'), 2500, 'jumping to an older loaded prompt closes the timeline')
  await waitFor(async () => await page.evaluate(() => {
    const messages = document.getElementById('messages')
    const row = messages.querySelector('[data-fcw-id="u-old-far"]')
    if (!row) return false
    const diff = row.getBoundingClientRect().top - messages.getBoundingClientRect().top
    return diff >= -4 && diff <= 40
  }), 4000, 'the freshly loaded old prompt sits near the top after jumping')

  // The removed abyssal theme migrates to its Claude-inspired replacement
  // before paint and the legacy key is rewritten once.
  await page.evaluate(() => localStorage.setItem('dsh-free-chatwindow.overlay.theme.v1', 'abyssal-echo'))
  await page.reload({ waitUntil: 'load' })
  await page.waitForSelector('#homeView:not([hidden])', { timeout: 4000 })
  const migratedTheme = await page.evaluate(() => ({
    attr: document.documentElement.dataset.theme,
    stored: localStorage.getItem('dsh-free-chatwindow.overlay.theme.v1'),
  }))
  assert.equal(migratedTheme.attr, 'clay-folk', 'legacy abyssal theme boots as clay-folk')
  assert.equal(migratedTheme.stored, 'clay-folk', 'legacy theme key migrates to clay-folk')

  if (pageErrors.length) throw new Error('page errors:\n' + pageErrors.join('\n'))
  if (consoleErrors.length) console.log('console errors (non-fatal):\n' + consoleErrors.join('\n'))
  console.log('overlay feature test passed:', {
    homeSearch: true,
    customContactAvatars: true,
    customAiAvatar: true,
    timelineEntries: timelineState.marks,
    timelineThemes: timelineLooks.map((item) => item.key),
    poemLines: poemPreview.lines,
    pageErrors: pageErrors.length,
  })

  await browser.close()
  try { pageEvents.destroy() } catch (error) { /* ignore */ }
  process.exit(0)
}

main().catch((error) => {
  console.error('OVERLAY FEATURE TEST FAILED', error)
  process.exit(1)
})
