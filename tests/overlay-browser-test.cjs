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

  await page.goto(BASE + '/overlay?token=' + encodeURIComponent(token), { waitUntil: 'load' })
  await page.waitForSelector('#win:not([hidden])', { timeout: 4000 })
  await page.waitForSelector('#homeView:not([hidden])', { timeout: 4000 })
  await page.waitForSelector('#homeEmpty:not([hidden])', { timeout: 4000 })
  assert.equal(await page.isHidden('#title'), true, 'home has no title text')
  assert.equal(await page.$('#homeAvatar'), null, 'home has no big chat-bubble avatar')
  const homeHeader = await page.evaluate(() => ({
    height: document.getElementById('head').getBoundingClientRect().height,
    dots: document.querySelectorAll('#subtitle .fcw-online-dot').length,
    text: document.getElementById('subtitle').textContent.trim(),
    title: document.getElementById('subtitle').getAttribute('title') || '',
    weight: getComputedStyle(document.getElementById('subtitle')).fontWeight,
    size: getComputedStyle(document.getElementById('subtitle')).fontSize,
  }))
  assert.ok(homeHeader.height >= 28 && homeHeader.height <= 34, 'macOS-style compact home control bar')
  assert.equal(homeHeader.dots, 1, 'compact home bar keeps the status dot')
  assert.equal(homeHeader.text, '在线', 'home bar is simplified to the green dot and 在线, without the added-count sentence')
  assert.equal(homeHeader.weight, '600', 'header status uses a real semibold weight, not the thin serif caption')
  assert.equal(homeHeader.size, '10px')
  assert.match(homeHeader.title, /已添加 0 个对话/)
  const brandGlyphs = await page.evaluate(() => {
    const empty = document.querySelector('#homeEmpty .fcw-empty-icon svg')
    const launcher = document.querySelector('#launcher .fcw-launcher-glyph svg')
    return {
      emptyViewBox: empty && empty.getAttribute('viewBox'),
      launcherViewBox: launcher && launcher.getAttribute('viewBox'),
      emptyFill: empty && empty.querySelector('path') && empty.querySelector('path').getAttribute('fill'),
    }
  })
  assert.equal(brandGlyphs.emptyViewBox, '0 0 23.16 17.04', 'empty state uses the official DSH whale')
  assert.equal(brandGlyphs.launcherViewBox, '0 0 23.16 17.04', 'floating ball also uses the official whale')
  assert.equal(brandGlyphs.emptyFill, 'currentColor')
  const initialPalette = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement)
    return {
      theme: document.documentElement.dataset.theme,
      base: root.getPropertyValue('--fcw-base').trim(),
      bg: root.getPropertyValue('--fcw-bg').trim(),
      text: root.getPropertyValue('--fcw-text').trim(),
      muted: root.getPropertyValue('--fcw-muted').trim(),
      accent: root.getPropertyValue('--fcw-accent').trim(),
      accentDeep: root.getPropertyValue('--fcw-accent-deep').trim(),
      accentInk: root.getPropertyValue('--fcw-accent-ink').trim(),
      accentFine: root.getPropertyValue('--fcw-accent-fine').trim(),
      avatarBase: root.getPropertyValue('--fcw-av-base').trim(),
      raised: root.getPropertyValue('--fcw-raised').trim(),
      bubbleUser: root.getPropertyValue('--fcw-bubble-user').trim(),
      winBg: getComputedStyle(document.getElementById('win')).backgroundColor,
      winBorder: getComputedStyle(document.getElementById('win')).borderTopColor,
      headBg: getComputedStyle(document.getElementById('head')).backgroundColor,
      headBorderStyle: getComputedStyle(document.getElementById('head')).borderBottomStyle,
    }
  })
  assert.equal(initialPalette.theme, 'moon-dark')
  assert.equal(initialPalette.base, '#000000', '月之暗面 uses a pure black content surface')
  assert.equal(initialPalette.bg, '#1c1c1e', 'graphite surfaces')
  assert.equal(initialPalette.text, '#ffffff', 'pure white primary text')
  assert.equal(initialPalette.muted, '#b8b8bf')
  assert.equal(initialPalette.accent, '#2f5bff', 'high-saturation lifted Klein-blue accent')
  assert.equal(initialPalette.accentDeep, '#002fa7', 'true International Klein Blue anchors deep fills')
  assert.equal(initialPalette.accentInk, '#98aff5', 'light ultramarine for text and icon accents on black')
  assert.equal(initialPalette.accentFine, '#4563ff', 'saturated, brighter Klein blue for thin lines')
  assert.equal(initialPalette.avatarBase, '#1f1f21', 'deep graphite disc anchors the icons')
  assert.equal(initialPalette.raised, '#0e0e10', 'AI bubble is neutral near-black')
  assert.match(initialPalette.bubbleUser, /#242426/, 'user bubble is neutral graphite black')
  assert.match(initialPalette.bubbleUser, /#19191b/)
  assert.ok(!/#0a84ff|#0066cc|#3e63d6|#002fa7|#98aff5|#1d2634|#111720/.test(initialPalette.bubbleUser), 'moon-dark bubbles carry no blue')
  assert.equal(initialPalette.winBg, 'rgb(0, 0, 0)')
  assert.match(initialPalette.winBorder, /rgba\(255, 255, 255/)
  assert.equal(initialPalette.headBg, 'rgba(0, 0, 0, 0)', 'title bar blends into the content instead of a grey band')
  assert.equal(initialPalette.headBorderStyle, 'none', 'no jarring separator line under the title bar')
  assert.equal(await page.isHidden('#homeList'), true, 'home list hidden while empty')
  assert.equal(await page.isVisible('#addBtn'), true, 'top + is available on home')
  assert.equal(await page.isVisible('#contactAvatar'), false, 'chat avatar hidden on home')
  const defaultFont = await page.evaluate(() => ({
    attr: document.documentElement.dataset.font,
    stack: getComputedStyle(document.documentElement).getPropertyValue('--fcw-font-ui').trim(),
    body: getComputedStyle(document.body).fontFamily,
    stored: localStorage.getItem('dsh-free-chatwindow.overlay.typography.v1'),
    scale: getComputedStyle(document.documentElement).getPropertyValue('--fcw-ui-scale').trim(),
  }))
  assert.equal(defaultFont.attr, 'claude', 'Claude serif is the default interface font')
  assert.match(defaultFont.stack, /FCW Claude/)
  assert.match(defaultFont.body, /FCW Claude/)
  assert.equal(defaultFont.stored, null, 'default typography is not written until changed')
  assert.equal(defaultFont.scale, '1')
  await fontLoaded(page, 'FCW Claude', 8000)

  // ---- add picker: search, clear, empty match, already-added chip ----
  await page.click('#addBtn')
  await page.waitForSelector('#addView:not([hidden])')
  await expandAllPickerWorkspaces(page)
  await waitFor(async () => (await page.locator('#pickerList .fcw-contact').count()) === 3, 4000, 'catalog rows')
  assert.equal(await page.textContent('#title'), '添加对话')
  await page.fill('#pickerSearch', '绘画')
  await waitFor(async () => (await page.locator('#pickerList .fcw-contact').count()) === 1, 2000, 'filtered picker row')
  assert.equal(await page.textContent('#pickerList .fcw-contact-title'), '绘画创意草图')
  assert.equal(await page.isVisible('#pickerClear'), true)
  await page.fill('#pickerSearch', '不存在的关键词')
  await page.waitForSelector('#pickerEmpty:not([hidden])')
  assert.equal(await page.textContent('#pickerEmptyTitle'), '没有找到匹配的对话')
  await page.click('#pickerClear')
  await waitFor(async () => (await page.locator('#pickerList .fcw-contact').count()) === 3, 2000, 'cleared picker rows')

  // Add the first chat; adding immediately opens it.
  await page.click('#pickerList .fcw-contact[data-session-id="s-chat"]')
  await page.waitForSelector('#chatView:not([hidden])')
  await waitFor(async () => (await page.textContent('#title')) === '悬浮窗夜间聊天', 3000, 'chat title')
  await waitFor(async () => (await page.locator('#messages .fcw-msg').count()) >= 2, 3000, 'history messages')
  assert.equal(await page.isVisible('#contactAvatar'), true, 'small chat avatar in header')
  const contactAvatarLook = await page.evaluate(() => {
    const node = document.querySelector('#contactAvatar .fcw-preset-avatar')
    const style = getComputedStyle(node)
    const accent = node.querySelector('.av-accent')
    return {
      icon: node.dataset.icon,
      image: style.backgroundImage,
      background: style.backgroundColor,
      shadow: style.boxShadow,
      radius: style.borderRadius,
      color: style.color,
      accentStroke: accent ? getComputedStyle(accent).stroke : '',
      groups: node.querySelectorAll('svg g').length,
      inline: node.getAttribute('style') || '',
    }
  })
  assert.equal(contactAvatarLook.icon, 'chat')
  assert.equal(contactAvatarLook.image, 'none', 'contact glyph has no gradient background')
  assert.equal(contactAvatarLook.shadow, 'none', 'no glossy highlight or drop shadow on avatars')
  assert.equal(contactAvatarLook.radius, '50%', 'contact avatar is a circular badge')
  assert.equal(contactAvatarLook.background, 'rgb(31, 31, 33)', 'resting glyphs sit on a deep graphite disc, not a mid-grey plate')
  assert.equal(contactAvatarLook.color, 'rgb(243, 243, 245)', 'primary glyph is a soft bright off-white, not pure white')
  assert.equal(contactAvatarLook.accentStroke, 'rgb(69, 99, 255)', 'secondary glyph layer uses the saturated, brighter Klein blue')
  assert.equal(contactAvatarLook.groups, 2, 'glyph has primary and accent layers')
  assert.ok(!/--av-bg|--av-fg/.test(contactAvatarLook.inline), 'no fixed preset colours remain')
  // ---- 0.5.0 view motion: short compositor-only enter, skipped for reduced motion ----
  await sleep(280)
  await page.evaluate(() => document.getElementById('navBack').click())
  await page.waitForSelector('#homeView:not([hidden])')
  const homeMotion = await page.evaluate(() => {
    const view = document.getElementById('homeView')
    const anim = view.getAnimations().find((a) => a.effect && a.effect.target === view)
    if (!anim) return null
    const frames = anim.effect.getKeyframes()
    return {
      duration: anim.effect.getTiming().duration,
      easing: anim.effect.getTiming().easing,
      transform: frames[0].transform,
      opacity: frames[0].opacity,
    }
  })
  assert.ok(homeMotion, 'returning home plays a view enter transition')
  assert.equal(homeMotion.duration, 220)
  assert.match(homeMotion.easing, /cubic-bezier\(0\.2, 0\.8, 0\.2, 1\)/, 'view motion uses a soft ease-out curve')
  assert.match(homeMotion.transform, /translate3d\(0(?:px)?, -8px, 0(?:px)?\)/, 'home enters from a slight upward offset')
  assert.equal(Number(homeMotion.opacity), 0)
  await waitFor(async () => (await page.evaluate(() => document.getElementById('homeView').getAnimations().length)) === 0, 1500, 'home enter transition settles')
  await page.evaluate(() => document.querySelector('#homeList .fcw-contact[data-session-id="s-chat"]').click())
  await page.waitForSelector('#chatView:not([hidden])')
  const chatMotion = await page.evaluate(() => {
    const view = document.getElementById('chatView')
    const anim = view.getAnimations().find((a) => a.effect && a.effect.target === view)
    if (!anim) return null
    const frames = anim.effect.getKeyframes()
    return {
      duration: anim.effect.getTiming().duration,
      transform: frames[0].transform,
      opacity: frames[0].opacity,
      properties: frames.map((frame) => Object.keys(frame).filter((key) => !['offset', 'computedOffset', 'easing', 'composite'].includes(key)).sort().join(',')),
    }
  })
  assert.ok(chatMotion, 'opening a chat plays a view enter transition')
  assert.equal(chatMotion.duration, 220)
  assert.match(chatMotion.transform, /translate3d\(0(?:px)?, 10px, 0(?:px)?\)/, 'chat view rises slightly from below')
  assert.equal(Number(chatMotion.opacity), 0)
  assert.ok(chatMotion.properties.every((keys) => keys === 'opacity,transform'), 'view transitions touch only opacity and transform')
  await sleep(280)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.evaluate(() => document.getElementById('navBack').click())
  await page.waitForSelector('#homeView:not([hidden])')
  assert.equal(await page.evaluate(() => document.getElementById('homeView').getAnimations().length), 0, 'reduced motion skips the view enter transition')
  await page.evaluate(() => document.querySelector('#homeList .fcw-contact[data-session-id="s-chat"]').click())
  await page.waitForSelector('#chatView:not([hidden])')
  assert.equal(await page.evaluate(() => document.getElementById('chatView').getAnimations().length), 0, 'reduced motion skips chat enter animation')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await waitFor(async () => (await page.locator('#messages .fcw-msg').count()) >= 2, 3000, 'history messages after motion checks')
  await sleep(80)

  // Completed assistant runs fold their older process body; the last report stays visible.
  assert.equal(await page.locator('#messages .fcw-fold-toggle').count(), 1, 'completed process run shows one fold chip')
  assert.equal(await page.locator('#messages .fcw-code').count(), 0, 'earlier process body is hidden while folded')
  const foldedRun = await page.evaluate(() => {
    const toggle = document.querySelector('#messages .fcw-fold-toggle')
    return {
      text: toggle.textContent.trim(),
      expanded: toggle.getAttribute('aria-expanded'),
      bubbles: document.querySelectorAll('#messages .fcw-bubble').length,
      report: document.querySelector('#messages .fcw-msg:last-child .fcw-bubble').innerText,
    }
  })
  assert.match(foldedRun.text, /已折叠 1 段过程正文/, 'fold chip says how many process segments were folded')
  assert.equal(foldedRun.expanded, 'false')
  assert.equal(foldedRun.bubbles, 2, 'one user bubble plus only the final assistant report')
  assert.ok(foldedRun.report.includes('渲染检查'), 'the final report stays visible without expanding')
  const visibleStats = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('#messages .fcw-msg-assistant'))
    const row = rows[rows.length - 1]
    const meta = row.querySelector('.fcw-msg-meta')
    const time = meta && meta.querySelector('.fcw-time')
    const stats = meta && meta.querySelector('.fcw-msg-stats')
    const bubble = row.querySelector('.fcw-bubble')
    const timeRect = time.getBoundingClientRect()
    const statsRect = stats.getBoundingClientRect()
    return {
      text: stats.textContent,
      title: stats.title,
      token: stats.dataset.tokenCount,
      think: stats.dataset.thinkMs,
      model: stats.dataset.modelMs,
      timeText: time.textContent.trim(),
      timeBeforeStats: !!(time.compareDocumentPosition(stats) & Node.DOCUMENT_POSITION_FOLLOWING),
      sameLine: Math.abs((timeRect.top + timeRect.height / 2) - (statsRect.top + statsRect.height / 2)) < 2,
      rightOfTime: statsRect.left >= timeRect.right + 2,
      metaDisplay: getComputedStyle(meta).display,
      statsFontSize: getComputedStyle(stats).fontSize,
      statsInBubble: !!bubble.querySelector('.fcw-msg-stats'),
      userStats: document.querySelectorAll('#messages .fcw-msg-user .fcw-msg-stats').length,
      visibleStats: document.querySelectorAll('#messages .fcw-msg-stats').length,
    }
  })
  assert.equal(visibleStats.text, '71.9M tokens · 31.2 min', 'cumulative token amount and task elapsed time sit in one compact reading')
  assert.match(visibleStats.timeText, /^\d{2}:\d{2}$/, 'the original end time is unchanged')
  assert.equal(visibleStats.token, '71873473')
  assert.equal(visibleStats.think, '1873000')
  assert.equal(visibleStats.model, '1363000')
  assert.equal(visibleStats.timeBeforeStats, true, 'stats follow the message end time')
  assert.equal(visibleStats.sameLine, true, 'stats share the meta baseline with the end time')
  assert.equal(visibleStats.rightOfTime, true, 'stats sit to the right of the end time')
  assert.equal(visibleStats.metaDisplay, 'flex')
  assert.equal(visibleStats.statsFontSize, '10px')
  assert.equal(visibleStats.statsInBubble, false, 'stats live in the time row, not inside the bubble')
  assert.equal(visibleStats.userStats, 0, 'user messages do not show assistant usage')
  assert.equal(visibleStats.visibleStats, 1, 'the folded process body hides its stats with its text')
  assert.match(visibleStats.title, /本轮 Token 消耗：71,873,473 tokens/, 'tooltip carries the exact cumulative token total')
  assert.match(visibleStats.title, /未缓存输入 1,203,000 · 缓存读取 67,300,000 · 输出 3,370,473/)
  assert.match(visibleStats.title, /其中推理 500,000 tokens/)
  assert.match(visibleStats.title, /本轮耗时：31\.22 min（31\.2 min）/)
  assert.match(visibleStats.title, /其中模型耗时：22\.72 min（22\.7 min）/)
  await page.click('#messages .fcw-fold-toggle')
  await page.waitForSelector('#messages .fcw-code', { timeout: 2000 })
  assert.equal(await page.locator('#messages .fcw-code').count(), 1, 'history code block renders after expanding the run')
  assert.equal(await page.getAttribute('#messages .fcw-fold-toggle', 'aria-expanded'), 'true')
  assert.match(await page.textContent('#messages .fcw-fold-toggle'), /收起 1 段过程正文/)
  const expandedStats = await page.evaluate(() => Array.from(document.querySelectorAll('#messages .fcw-msg-stats')).map((node) => node.textContent))
  assert.deepEqual(expandedStats, ['12.5M tokens · 2.0 min', '71.9M tokens · 31.2 min'], 'expanding the run reveals cumulative stats for each assistant message')
  const foldedImages = await page.evaluate(() => {
    const fold = document.querySelector('#messages .fcw-img-fold')
    const toggle = fold && fold.querySelector('.fcw-img-fold-toggle')
    const imgs = fold ? Array.from(fold.querySelectorAll('img.fcw-md-img[data-md-path]')) : []
    return {
      label: toggle && toggle.textContent.trim(),
      expanded: toggle && toggle.getAttribute('aria-expanded'),
      open: !!(fold && fold.classList.contains('is-open')),
      srcs: imgs.map((img) => img.getAttribute('src')),
      loaded: imgs.filter((img) => img.dataset.fcwLoaded === '1').length,
      images: imgs.length,
    }
  })
  assert.ok(foldedImages.label && /图片 · 2 张/.test(foldedImages.label), 'two images fold behind one media chip')
  assert.equal(foldedImages.expanded, 'false')
  assert.equal(foldedImages.open, false)
  assert.deepEqual(foldedImages.srcs, [null, null], 'folded images have no src and start no requests')
  assert.equal(foldedImages.loaded, 0, 'folded image loader has not been invoked')
  assert.equal(foldedImages.images, 2)
  await page.click('#messages .fcw-img-fold-toggle')
  await waitFor(async () => await page.evaluate(() => {
    const toggle = document.querySelector('#messages .fcw-img-fold-toggle')
    return toggle && toggle.getAttribute('aria-expanded') === 'true' && /收起图片 · 2 张/.test(toggle.textContent)
  }), 1500, 'image fold opens')
  await page.waitForFunction((imagePath) => {
    const img = Array.from(document.querySelectorAll('#messages img.fcw-md-img[data-md-path]'))
      .find((node) => node.dataset.mdPath === imagePath)
    return !!(img && img.complete && img.naturalWidth > 0)
  }, PLUGIN_ROOT + '/docs/screenshots/preview-home.webp', { timeout: 5000 })
  await page.waitForFunction((imagePath) => {
    const img = Array.from(document.querySelectorAll('#messages img.fcw-md-img[data-md-path]'))
      .find((node) => node.dataset.mdPath === imagePath)
    return !!(img && img.complete && img.naturalWidth > 0)
  }, PLUGIN_ROOT + '/docs/screenshots/preview-add.webp', { timeout: 5000 })
  await page.click('#messages .fcw-img-fold-toggle')
  const imageGroupClosed = await page.evaluate(() => {
    const fold = document.querySelector('#messages .fcw-img-fold')
    const toggle = fold.querySelector('.fcw-img-fold-toggle')
    const imgs = Array.from(fold.querySelectorAll('img.fcw-md-img'))
    return {
      open: fold.classList.contains('is-open'),
      expanded: toggle.getAttribute('aria-expanded'),
      label: toggle.textContent.trim(),
      stillLoaded: imgs.every((img) => img.complete && img.naturalWidth > 0),
      srcs: imgs.map((img) => img.getAttribute('src') !== null),
    }
  })
  assert.equal(imageGroupClosed.open, false)
  assert.equal(imageGroupClosed.expanded, 'false')
  assert.match(imageGroupClosed.label, /图片 · 2 张/)
  assert.equal(imageGroupClosed.stillLoaded, true, 'closing the media group keeps the already-loaded images for an instant reopen')
  await page.click('#messages .fcw-img-fold-toggle')
  await waitFor(async () => await page.evaluate(() => {
    const fold = document.querySelector('#messages .fcw-img-fold')
    return fold && fold.classList.contains('is-open')
  }), 1000, 'image fold reopened')
  const chatHeaderHeight = await page.evaluate(() => document.getElementById('head').getBoundingClientRect().height)
  assert.ok(chatHeaderHeight >= 28 && chatHeaderHeight <= 34, 'chat header is also a compact bar')
  const composerLayout = await page.evaluate(() => {
    const composer = document.getElementById('composer')
    const row = composer.querySelector('.fcw-input-row')
    const win = document.getElementById('win').getBoundingClientRect()
    const rect = row.getBoundingClientRect()
    const style = getComputedStyle(composer)
    return {
      width: rect.width,
      maxWidth: getComputedStyle(row).maxWidth,
      leftGap: rect.left - win.left,
      rightGap: win.right - rect.right,
      background: style.backgroundColor,
      borderTop: style.borderTopStyle,
    }
  })
  assert.ok(composerLayout.width >= 300 && composerLayout.width <= 360, 'message input row is narrower than the chat canvas')
  assert.equal(composerLayout.maxWidth, '384px', 'wide windows cap the input row')
  assert.ok(Math.abs(composerLayout.leftGap - composerLayout.rightGap) <= 1, 'message input row is horizontally centered')
  assert.equal(composerLayout.background, 'rgba(0, 0, 0, 0)', 'composer has no full-width grey band')
  assert.equal(composerLayout.borderTop, 'none', 'composer has no heavy top divider')

  // ---- header: status follows the title, title yields first; 18/14/10 proportions ----
  const chatHeader = await page.evaluate(() => {
    const head = document.getElementById('head')
    const title = document.getElementById('title')
    const subtitle = document.getElementById('subtitle')
    const avatar = document.querySelector('#contactAvatar .fcw-preset-avatar')
    const titleRect = title.getBoundingClientRect()
    const subRect = subtitle.getBoundingClientRect()
    const avatarRect = avatar.getBoundingClientRect()
    return {
      headHeight: head.getBoundingClientRect().height,
      title: title.textContent.trim(),
      titleSize: getComputedStyle(title).fontSize,
      titleWeight: getComputedStyle(title).fontWeight,
      titleShrink: getComputedStyle(title).flexShrink,
      sub: subtitle.textContent.trim(),
      subSize: getComputedStyle(subtitle).fontSize,
      subWeight: getComputedStyle(subtitle).fontWeight,
      subShrink: getComputedStyle(subtitle).flexShrink,
      subKind: subtitle.dataset.kind,
      avatarSize: avatarRect.width,
      sameLine: Math.abs((titleRect.top + titleRect.height / 2) - (subRect.top + subRect.height / 2)) < 3,
      statusAfterTitle: subRect.left >= titleRect.right - 1,
      subDots: subtitle.querySelectorAll('.fcw-online-dot').length,
    }
  })
  assert.equal(chatHeader.headHeight, 32, 'chat header keeps the compact 32px height')
  assert.equal(chatHeader.title, '悬浮窗夜间聊天')
  assert.equal(chatHeader.titleSize, '14px', 'larger title balances the 18px avatar')
  assert.equal(chatHeader.avatarSize, 18, 'smaller header avatar improves the icon/title ratio')
  assert.equal(chatHeader.titleWeight, '600')
  assert.equal(chatHeader.sub, '在线', 'chat status is the simplified 在线 text')
  assert.equal(chatHeader.subSize, '10px')
  assert.equal(chatHeader.subWeight, '600', 'status is semibold instead of a thin serif caption')
  assert.equal(chatHeader.subKind, 'online')
  assert.equal(chatHeader.subDots, 1, 'online status keeps the green dot')
  assert.equal(chatHeader.sameLine, true, 'status sits on the same line as the title')
  assert.equal(chatHeader.statusAfterTitle, true, 'status follows the title instead of a second header line')
  assert.equal(chatHeader.titleShrink, '1', 'title can shrink')
  assert.equal(chatHeader.subShrink, '0', 'status never shrinks')
  assert.equal(chatHeader.sub.includes('DSH 助手'), false, 'no DSH 助手 prefix remains')
  assert.equal(chatHeader.sub.includes('已添加'), false, 'no added-count sentence remains in the header')

  await page.setViewportSize({ width: 330, height: 720 })
  await page.evaluate(() => {
    const title = document.getElementById('title')
    title.dataset.original = title.textContent
    title.textContent = '这是一个非常非常长的聊天标题用来验证状态优先保留与标题先行省略'
  })
  await sleep(120)
  const narrowHeader = await page.evaluate(() => {
    const title = document.getElementById('title')
    const subtitle = document.getElementById('subtitle')
    const actions = document.querySelector('.fcw-head-actions')
    const titleRect = title.getBoundingClientRect()
    const subRect = subtitle.getBoundingClientRect()
    return {
      titleOverflow: title.scrollWidth > title.clientWidth,
      titleWidth: title.clientWidth,
      sub: subtitle.textContent.trim(),
      subOverflow: subtitle.scrollWidth > subtitle.clientWidth + 1,
      subWidth: subRect.width,
      sameLine: Math.abs((titleRect.top + titleRect.height / 2) - (subRect.top + subRect.height / 2)) < 3,
      subRight: subRect.right,
      actionsLeft: actions.getBoundingClientRect().left,
    }
  })
  assert.equal(narrowHeader.titleOverflow, true, 'at 330px the long title ellipsizes first')
  assert.equal(narrowHeader.sub, '在线')
  assert.equal(narrowHeader.subOverflow, false, 'the online status is preserved and not ellipsized')
  assert.ok(narrowHeader.subWidth > 20 && narrowHeader.subWidth < 80, 'status keeps its natural width')
  assert.equal(narrowHeader.sameLine, true)
  assert.ok(narrowHeader.subRight <= narrowHeader.actionsLeft + 1, 'status stays clear of the header actions')
  await page.evaluate(() => {
    const title = document.getElementById('title')
    if (title.dataset.original) title.textContent = title.dataset.original
    delete title.dataset.original
  })
  await page.setViewportSize({ width: 402, height: 720 })
  await sleep(150)

  // ---- reasoning effort: fan arc in the composer, Codex colours/motion ----
  await page.waitForSelector('#effortToggle:not([hidden])', { timeout: 4000 })
  assert.equal(await page.isHidden('#effortDeck'), true, 'the arc is folded away at rest')
  const toggleClosed = await page.evaluate(() => {
    const toggle = document.getElementById('effortToggle')
    const ring = document.getElementById('effortOrbitFill')
    const style = getComputedStyle(toggle)
    return {
      tag: toggle.tagName,
      expanded: toggle.getAttribute('aria-expanded'),
      controls: toggle.getAttribute('aria-controls'),
      title: toggle.getAttribute('title'),
      size: toggle.getBoundingClientRect().width,
      glow: toggle.style.getPropertyValue('--effort-glow'),
      ringOffset: Number(ring.style.strokeDashoffset),
      ringStroke: getComputedStyle(ring).stroke,
      orbitWidth: toggle.querySelector('.fcw-effort-orbit').getBoundingClientRect().width,
      boxShadow: style.boxShadow,
      glyph: !!toggle.querySelector('.fcw-effort-glyph path'),
      warm: toggle.classList.contains('is-warm'),
      max: toggle.classList.contains('is-max'),
    }
  })
  assert.equal(toggleClosed.tag, 'BUTTON')
  assert.equal(toggleClosed.expanded, 'false')
  assert.equal(toggleClosed.controls, 'effortDeck')
  assert.match(toggleClosed.title, /思考强度：高 · DeepSeek Chat · 点击展开/)
  assert.ok(toggleClosed.size >= 27 && toggleClosed.size <= 29, 'toggle is a compact 28px icon button')
  assert.match(toggleClosed.glow, /^rgb\(/, 'resting icon carries the effort-specific glow colour')
  assert.ok(toggleClosed.ringOffset > 0.3 && toggleClosed.ringOffset < 0.37, 'orbit ring shows the current effort share')
  assert.match(toggleClosed.ringStroke, /^rgb\(/, 'orbit ring uses the same blue-to-purple light')
  assert.ok(toggleClosed.orbitWidth >= 33 && toggleClosed.orbitWidth <= 35, 'glow ring orbits the icon')
  assert.notEqual(toggleClosed.boxShadow, 'none', 'a halo surrounds the icon even while the arc is closed')
  assert.equal(toggleClosed.glyph, true)
  assert.equal(toggleClosed.warm, true, 'High is already on the purple side of the Codex gradient')
  assert.equal(toggleClosed.max, false)
  await page.click('#effortToggle')
  await page.waitForSelector('#effortDeck:not([hidden])', { timeout: 2000 })
  assert.equal(await page.getAttribute('#effortToggle', 'aria-expanded'), 'true')
  const effortLook = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement)
    const arc = document.getElementById('effortArc')
    const deck = document.getElementById('effortDeck')
    const svg = document.getElementById('effortSvg')
    const fill = document.getElementById('effortFill')
    const thumb = document.getElementById('effortThumb')
    const endpoints = document.querySelector('.fcw-effort-endpoints')
    return {
      role: arc.getAttribute('role'),
      min: arc.getAttribute('aria-valuemin'),
      max: arc.getAttribute('aria-valuemax'),
      now: arc.getAttribute('aria-valuenow'),
      value: document.getElementById('effortValue').textContent,
      ticks: document.querySelectorAll('#effortTicks .fcw-effort-tick').length,
      lit: document.querySelectorAll('#effortTicks .fcw-effort-tick.is-lit').length,
      deckHidden: deck.hidden,
      deckWidth: deck.getBoundingClientRect().width,
      viewBox: svg.getAttribute('viewBox'),
      path: document.getElementById('effortTrack').getAttribute('d'),
      trackWidth: document.getElementById('effortTrack').getAttribute('stroke-width'),
      fillStroke: fill.getAttribute('stroke'),
      dashoffset: Number(fill.style.strokeDashoffset),
      fillTransition: getComputedStyle(fill).transitionDuration,
      thumbWidth: parseFloat(getComputedStyle(thumb).width),
      thumbHeight: parseFloat(getComputedStyle(thumb).height),
      thumbRadius: getComputedStyle(thumb).borderRadius,
      thumbBackground: getComputedStyle(thumb).backgroundColor,
      thumbTransition: getComputedStyle(thumb).transitionDuration,
      endpoints: endpoints ? endpoints.textContent : '',
      endpointsTransition: endpoints ? getComputedStyle(endpoints).transitionDuration : '',
      blue: root.getPropertyValue('--fcw-codex-blue').trim(),
      purple: root.getPropertyValue('--fcw-codex-purple').trim(),
      stopA: getComputedStyle(document.querySelector('.fcw-effort-stop-a')).stopColor,
      stopB: getComputedStyle(document.querySelector('.fcw-effort-stop-b')).stopColor,
    }
  })
  assert.equal(effortLook.role, 'slider')
  assert.equal(effortLook.min, '0')
  assert.equal(effortLook.max, '3', 'four DSH effort levels fill the arc')
  assert.equal(effortLook.now, '2', 'default High starts in the middle of the arc')
  assert.equal(effortLook.value, '高')
  assert.equal(effortLook.ticks, 4)
  assert.equal(effortLook.lit, 3, 'ticks up to the current effort are lit')
  assert.equal(effortLook.deckHidden, false)
  assert.ok(effortLook.deckWidth <= 384.5, 'effort arc stays aligned with the narrow composer')
  assert.match(effortLook.viewBox, /^0 0 \d+(\.\d+)? 60$/, 'arc geometry is measured to the actual panel width')
  assert.match(effortLook.path, /^M /, 'track is an SVG arc, not a straight/capsule slider')
  assert.equal(effortLook.trackWidth, '8')
  assert.equal(effortLook.fillStroke, 'url(#effortGradient)', 'fill uses the Codex blue-to-purple gradient')
  assert.ok(effortLook.dashoffset > 0.3 && effortLook.dashoffset < 0.37, 'two thirds of the arc is filled at High')
  assert.equal(effortLook.fillTransition, '0.3s', 'fill eases over the Codex 300ms')
  assert.equal(effortLook.thumbWidth, 20)
  assert.equal(effortLook.thumbHeight, 20)
  assert.equal(effortLook.thumbRadius, '50%')
  assert.equal(effortLook.thumbBackground, 'rgb(248, 248, 250)', 'Codex-style white circular knob')
  assert.match(effortLook.thumbTransition, /^0\.3s, 0\.3s$/, 'thumb position now animates transform and glow over the Codex 300ms')
  assert.match(effortLook.endpoints, /Faster.*更快/, 'Codex Faster/Smarter labels are kept')
  assert.match(effortLook.endpoints, /Smarter.*更聪明/)
  assert.equal(effortLook.endpointsTransition, '0.16s', 'labels fade over the Codex 160ms while dragging')
  assert.equal(effortLook.blue, '#339cff')
  assert.equal(effortLook.purple, '#ad7bf9', 'dark themes use the Codex chart purple')
  assert.equal(effortLook.stopA, 'rgb(51, 156, 255)')
  assert.equal(effortLook.stopB, 'rgb(173, 123, 249)')

  await page.focus('#effortArc')
  await page.keyboard.press('ArrowRight')
  await waitFor(async () => commands.some((c) => c.kind === 'reasoning' && c.sessionId === 's-chat' && c.effort === 'max'), 3000, 'reasoning command from keyboard')
  await waitFor(async () => (await page.getAttribute('#effortArc', 'aria-valuenow')) === '3', 2500, 'max effort reflected in the arc')
  assert.equal(await page.textContent('#effortValue'), '最高')
  assert.equal(await page.evaluate(() => document.getElementById('effortDeck').classList.contains('is-max')), true, 'top level gets the Codex purple label gesture')
  assert.equal(await page.locator('#effortSparkles .fcw-effort-sparkle').count(), 12, 'max effort gets the Power sparkle flourish')
  const toggleMax = await page.evaluate(() => {
    const toggle = document.getElementById('effortToggle')
    return {
      glow: toggle.style.getPropertyValue('--effort-glow'),
      max: toggle.classList.contains('is-max'),
      expanded: toggle.getAttribute('aria-expanded'),
      title: toggle.getAttribute('title'),
      sparks: toggle.querySelectorAll('.fcw-effort-toggle-sparks span').length,
    }
  })
  assert.equal(toggleMax.glow, 'rgb(173, 123, 249)', 'resting icon light reaches Codex purple at Max')
  assert.equal(toggleMax.max, true)
  assert.equal(toggleMax.expanded, 'true')
  assert.match(toggleMax.title, /思考强度：最高/)
  assert.equal(toggleMax.sparks, 3, 'max effort keeps orbiting sparkles around the closed icon too')
  const arcBox = await page.locator('#effortArc').boundingBox()
  await page.mouse.click(arcBox.x + 20, arcBox.y + arcBox.height - 12)
  await waitFor(async () => commands.some((c) => c.kind === 'reasoning' && c.sessionId === 's-chat' && c.effort === 'off'), 3000, 'reasoning command from arc click')
  await waitFor(async () => (await page.getAttribute('#effortArc', 'aria-valuenow')) === '0', 2500, 'arc click selects the lowest level')
  assert.equal(await page.textContent('#effortValue'), '关闭')
  await page.focus('#effortArc')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await waitFor(async () => commands.some((c) => c.kind === 'reasoning' && c.sessionId === 's-chat' && c.effort === 'high'), 3000, 'restore high effort')
  await waitFor(async () => (await page.getAttribute('#effortArc', 'aria-valuenow')) === '2', 2500, 'high effort restored')
  // ---- dragging follows the pointer continuously instead of waiting for a tier ----
  await waitFor(async () => !(await page.evaluate(() => document.getElementById('effortToggle').classList.contains('is-selecting'))), 2500, 'effort control idle before drag')
  const thumbBeforeDrag = await page.evaluate(() => {
    const thumb = document.getElementById('effortThumb')
    return { x: thumb.style.getPropertyValue('--thumb-x'), y: thumb.style.getPropertyValue('--thumb-y') }
  })
  const dragStart = await effortPointAt(page, 0.70)
  await page.mouse.move(dragStart.x, dragStart.y)
  await page.mouse.down()
  const dragNear = await effortPointAt(page, 0.77)
  await page.mouse.move(dragNear.x, dragNear.y, { steps: 5 })
  await sleep(90)
  const dragContinuous = await page.evaluate(() => {
    const thumb = document.getElementById('effortThumb')
    const style = getComputedStyle(thumb)
    return {
      dragging: document.getElementById('effortDeck').classList.contains('is-dragging'),
      x: thumb.style.getPropertyValue('--thumb-x'),
      y: thumb.style.getPropertyValue('--thumb-y'),
      aria: document.getElementById('effortArc').getAttribute('aria-valuenow'),
      fillTransition: getComputedStyle(document.getElementById('effortFill')).transitionDuration,
      thumbTransitionProperty: style.transitionProperty,
      thumbTransitionDuration: style.transitionDuration,
      transform: style.transform,
      usesLeftPositioning: thumb.style.left !== '' || thumb.style.top !== '',
    }
  })
  assert.equal(dragContinuous.dragging, true, 'pointer drag marks the effort arc as dragging')
  assert.notEqual(dragContinuous.x, thumbBeforeDrag.x, 'thumb moves smoothly between tiers while the tier is unchanged')
  assert.equal(dragContinuous.aria, '2', 'tier stays High while dragging inside the High band')
  assert.equal(dragContinuous.fillTransition, '0s', 'fill does not lag behind the pointer during drag')
  assert.equal(dragContinuous.thumbTransitionProperty, 'box-shadow', 'thumb position has no transition during drag, only its glow eases')
  assert.equal(dragContinuous.usesLeftPositioning, false, 'thumb is positioned by compositor-friendly transform variables')
  await page.mouse.move(...Object.values(await effortPointAt(page, 0.30)), { steps: 8 })
  await sleep(110)
  const dragLow = await page.evaluate(() => ({
    dragging: document.getElementById('effortDeck').classList.contains('is-dragging'),
    aria: document.getElementById('effortArc').getAttribute('aria-valuenow'),
    x: document.getElementById('effortThumb').style.getPropertyValue('--thumb-x'),
    value: document.getElementById('effortValue').textContent,
  }))
  assert.equal(dragLow.dragging, true, 'still dragging before release')
  assert.equal(dragLow.aria, '1', 'crossing the midpoint previews Low while still held')
  assert.equal(dragLow.value, '低')
  assert.notEqual(dragLow.x, dragContinuous.x, 'thumb continues following across tiers')
  await page.mouse.up()
  await waitFor(async () => commands.some((c) => c.kind === 'reasoning' && c.sessionId === 's-chat' && c.effort === 'low'), 3000, 'reasoning command from drag release')
  await waitFor(async () => (await page.getAttribute('#effortArc', 'aria-valuenow')) === '1', 2500, 'released tier applied')
  assert.equal(await page.evaluate(() => document.getElementById('effortDeck').classList.contains('is-dragging')), false, 'release ends dragging')
  await page.focus('#effortArc')
  await page.keyboard.press('ArrowRight')
  await waitFor(async () => commands.filter((c) => c.kind === 'reasoning' && c.sessionId === 's-chat' && c.effort === 'high').length >= 2, 3000, 'restore high after drag')
  await waitFor(async () => (await page.getAttribute('#effortArc', 'aria-valuenow')) === '2', 2500, 'high effort restored after drag')
  const toggleBeforeClose = await page.evaluate(() => {
    const toggle = document.getElementById('effortToggle')
    return { glow: toggle.style.getPropertyValue('--effort-glow'), max: toggle.classList.contains('is-max') }
  })
  assert.notEqual(toggleBeforeClose.glow, 'rgb(173, 123, 249)')
  assert.equal(toggleBeforeClose.max, false)
  await page.click('#effortToggle')
  await page.waitForFunction(() => document.getElementById('effortDeck').hidden === true)
  assert.equal(await page.getAttribute('#effortToggle', 'aria-expanded'), 'false')
  const toggleClosedAgain = await page.evaluate(() => {
    const toggle = document.getElementById('effortToggle')
    const ring = document.getElementById('effortOrbitFill')
    return {
      glow: toggle.style.getPropertyValue('--effort-glow'),
      ringOffset: Number(ring.style.strokeDashoffset),
      deckHidden: document.getElementById('effortDeck').hidden,
      title: toggle.getAttribute('title'),
    }
  })
  assert.match(toggleClosedAgain.glow, /^rgb\(/)
  assert.ok(toggleClosedAgain.ringOffset > 0.3 && toggleClosedAgain.ringOffset < 0.37)
  assert.equal(toggleClosedAgain.deckHidden, true, 'toggling the icon again folds the fan arc')
  assert.match(toggleClosedAgain.title, /点击展开/)

  // ---- premium overlay scrollbar: hidden at rest, appears on scroll, fades ----
  await waitFor(async () => await page.evaluate(() => !document.getElementById('scrollThumb').classList.contains('is-visible')), 2500, 'initial chat jump fades before rest check')
  await waitFor(async () => Number(await page.evaluate(() => getComputedStyle(document.getElementById('scrollThumb')).opacity)) < 0.05, 1500, 'indicator idle before rest check')
  const scrollLook = await page.evaluate(() => {
    const ids = ['messages', 'settings', 'homeList', 'pickerList']
    const hiddenNative = ids.map((id) => getComputedStyle(document.getElementById(id)).scrollbarWidth)
    const messages = document.getElementById('messages')
    const thumb = document.getElementById('scrollThumb')
    return {
      hiddenNative,
      overflow: messages.scrollHeight - messages.clientHeight,
      restingOpacity: getComputedStyle(thumb).opacity,
      restingPointer: getComputedStyle(thumb).pointerEvents,
      thumbWidth: getComputedStyle(thumb).width,
      thumbRadius: getComputedStyle(thumb).borderRadius,
      thumbBackground: getComputedStyle(thumb).backgroundColor,
      thumbCount: document.querySelectorAll('.fcw-scroll-thumb').length,
    }
  })
  assert.deepEqual(scrollLook.hiddenNative, ['none', 'none', 'none', 'none'], 'no native Windows scrollbar/gutter remains on any surface')
  assert.ok(scrollLook.overflow > 50, 'chat transcript is tall enough for the scroll test')
  assert.ok(Number(scrollLook.restingOpacity) < 0.05, 'scroll indicator is hidden at rest')
  assert.equal(scrollLook.restingPointer, 'none')
  assert.equal(scrollLook.thumbWidth, '4px')
  assert.equal(scrollLook.thumbRadius, '999px', 'indicator is a rounded pill with no track or arrows')
  assert.equal(scrollLook.thumbBackground, 'rgba(255, 255, 255, 0.28)')
  assert.equal(scrollLook.thumbCount, 1, 'one shared overlay indicator, no extra rail markup')
  await page.evaluate(() => {
    const messages = document.getElementById('messages')
    messages.scrollTop = 0
    messages.dispatchEvent(new Event('scroll'))
  })
  await waitFor(async () => await page.evaluate(() => document.getElementById('scrollThumb').classList.contains('is-visible')), 1500, 'scroll indicator visible while scrolling')
  await waitFor(async () => Number(await page.evaluate(() => getComputedStyle(document.getElementById('scrollThumb')).opacity)) > 0.75, 1500, 'scroll indicator faded in')
  const scrollShown = await page.evaluate(() => {
    const thumb = document.getElementById('scrollThumb').getBoundingClientRect()
    const messages = document.getElementById('messages').getBoundingClientRect()
    return {
      height: thumb.height,
      inside: thumb.top >= messages.top - 1 && thumb.bottom <= messages.bottom + 1,
      width: thumb.width,
      pointer: getComputedStyle(document.getElementById('scrollThumb')).pointerEvents,
    }
  })
  assert.ok(scrollShown.height >= 30, 'indicator will not shrink to an unreadable sliver')
  assert.equal(scrollShown.inside, true, 'indicator overlays the transcript rather than changing layout')
  assert.equal(scrollShown.width, 4)
  assert.equal(scrollShown.pointer, 'auto', 'visible indicator can be dragged')
  await sleep(1350)
  await waitFor(async () => await page.evaluate(() => !document.getElementById('scrollThumb').classList.contains('is-visible')), 1500, 'scroll indicator faded out after idle')
  await waitFor(async () => Number(await page.evaluate(() => getComputedStyle(document.getElementById('scrollThumb')).opacity)) < 0.05, 1500, 'scroll indicator opacity returned to zero')

  const whaleAvatar = await page.evaluate(() => {
    const avatar = document.querySelector('#messages .fcw-msg-assistant .fcw-msg-avatar')
    const svg = avatar && avatar.querySelector('svg')
    return {
      viewBox: svg && svg.getAttribute('viewBox'),
      background: avatar && getComputedStyle(avatar).backgroundImage,
      color: avatar && getComputedStyle(avatar).color,
      paths: svg ? svg.querySelectorAll('path').length : 0,
    }
  })
  assert.equal(whaleAvatar.viewBox, '0 0 23.16 17.04', 'assistant avatar uses the official DSH whale mark')
  assert.equal(whaleAvatar.background, 'none', 'whale avatar has no tacky circle/gradient background')
  assert.equal(whaleAvatar.color, 'rgb(255, 255, 255)')
  assert.equal(whaleAvatar.paths, 1)
  const bubbleTones = await page.evaluate(() => {
    const user = getComputedStyle(document.querySelector('#messages .fcw-msg-user .fcw-bubble'))
    const ai = getComputedStyle(document.querySelector('#messages .fcw-msg-assistant .fcw-bubble'))
    return {
      userBackground: user.backgroundImage,
      userBorder: user.borderTopColor,
      userShadow: user.boxShadow,
      aiBackground: ai.backgroundColor,
      aiBorder: ai.borderTopColor,
      aiShadow: ai.boxShadow,
    }
  })
  assert.match(bubbleTones.userBackground, /rgb\(36, 36, 38\)/, 'moon-dark user bubble is graphite black')
  assert.ok(!/rgb\(62, 99, 214\)|rgb\(0, 47, 167\)|rgb\(152, 175, 245\)/.test(bubbleTones.userBackground), 'moon-dark user bubble is not blue')
  assert.equal(bubbleTones.aiBackground, 'rgb(14, 14, 16)', 'moon-dark AI bubble is near-black')
  assert.notEqual(bubbleTones.userBorder, bubbleTones.aiBorder, 'black bubbles are still distinguishable by border/lightness')
  assert.match(bubbleTones.userShadow, /inset/, 'user bubble has only an inset top highlight, no outer shadow')
  assert.match(bubbleTones.aiShadow, /inset/, 'AI bubble has only an inset top highlight, no outer shadow')
  const mdState = await page.evaluate(() => {
    const root = document.querySelector('#messages')
    const fileBtn = root.querySelector('button.fcw-md-filelink')
    const localImage = root.querySelector('img.fcw-md-img[data-md-path]')
    return {
      h3: root.querySelector('.fcw-md-h3') && root.querySelector('.fcw-md-h3').textContent,
      strong: root.querySelector('.fcw-md-strong') && root.querySelector('.fcw-md-strong').textContent,
      em: root.querySelector('.fcw-md-em') && root.querySelector('.fcw-md-em').textContent,
      del: root.querySelector('.fcw-md-del') && root.querySelector('.fcw-md-del').textContent,
      inlineCodes: root.querySelectorAll('.fcw-inline-code').length,
      linkText: root.querySelector('a.fcw-md-link') && root.querySelector('a.fcw-md-link').textContent,
      linkHref: root.querySelector('a.fcw-md-link') && root.querySelector('a.fcw-md-link').getAttribute('href'),
      fileLabel: fileBtn && fileBtn.textContent,
      filePath: fileBtn && fileBtn.dataset.mdPath,
      imagePath: localImage && localImage.dataset.mdPath,
      imageWidth: localImage && localImage.naturalWidth,
      imageHeight: localImage && localImage.naturalHeight,
      lists: root.querySelectorAll('.fcw-md-list').length,
      tasks: root.querySelectorAll('.fcw-md-task').length,
      checks: Array.from(root.querySelectorAll('.fcw-md-check')).map((c) => c.checked),
      quote: root.querySelector('.fcw-md-quote') && root.querySelector('.fcw-md-quote').textContent,
      tableHeaders: Array.from(root.querySelectorAll('.fcw-md-table th')).map((n) => n.textContent),
      tableCells: Array.from(root.querySelectorAll('.fcw-md-table td')).map((n) => n.textContent),
      mathSup: root.querySelector('.fcw-md-mathblock sup') && root.querySelector('.fcw-md-mathblock sup').textContent,
      codeLang: root.querySelector('.fcw-code-lang') && root.querySelector('.fcw-code-lang').textContent,
      codeBlocks: root.querySelectorAll('.fcw-codeblock').length,
      bubbleText: Array.from(root.querySelectorAll('.fcw-bubble')).map((n) => n.innerText).join('\n'),
    }
  })
  assert.equal(mdState.h3, '渲染检查')
  assert.equal(mdState.strong, '加粗')
  assert.equal(mdState.em, '斜体')
  assert.equal(mdState.del, '删除线')
  assert.ok(mdState.inlineCodes >= 1, 'inline code span rendered')
  assert.equal(mdState.linkText, '外部链接')
  assert.equal(mdState.linkHref, 'https://example.com/docs')
  assert.match(mdState.fileLabel, /README/)
  assert.equal(mdState.filePath, PLUGIN_ROOT + '/README.md')
  assert.equal(mdState.imagePath, PLUGIN_ROOT + '/docs/screenshots/preview-home.webp')
  assert.ok(mdState.imageWidth > 0 && mdState.imageHeight > 0, 'local session image rendered through the relay')
  assert.equal(mdState.lists, 2, 'outer list plus nested list')
  assert.equal(mdState.tasks, 2)
  assert.deepEqual(mdState.checks, [true, false])
  assert.equal(mdState.quote, '引用块')
  assert.deepEqual(mdState.tableHeaders, ['列', '值'])
  assert.deepEqual(mdState.tableCells, ['A', '1'])
  assert.equal(mdState.mathSup, '2')
  assert.equal(mdState.codeLang, 'text')
  assert.equal(mdState.codeBlocks, 1)
  assert.ok(!mdState.bubbleText.includes('###'))
  assert.ok(!mdState.bubbleText.includes('**'))
  assert.ok(!mdState.bubbleText.includes('~~'))
  assert.ok(!mdState.bubbleText.includes('](https'))
  assert.ok(!mdState.bubbleText.includes('| ---'))
  assert.ok(!mdState.bubbleText.includes('$$'))
  await page.locator('#messages a.fcw-md-link').first().click()
  await waitFor(async () => await page.evaluate(() => window.__ov.calls.some((c) => c[0] === 'openExternal' && c[1] === 'https://example.com/docs')), 1500, 'external markdown link')
  await page.locator('#messages button.fcw-md-filelink').first().click()
  await waitFor(async () => await page.evaluate(({ file, root }) => window.__ov.calls.some((c) => c[0] === 'openPath' && c[1] === file && c[2] === root), { file: PLUGIN_ROOT + '/README.md', root: WORKSPACE_ROOT }), 1500, 'local markdown file link')
  assert.equal(await page.isVisible('#launcher'), false, 'floating ball hidden while expanded')
  const storedAfterFirstAdd = await page.evaluate(() => JSON.parse(localStorage.getItem('dsh-free-chatwindow.overlay.contacts.v1') || '[]'))
  assert.equal(storedAfterFirstAdd.length, 1)
  assert.equal(storedAfterFirstAdd[0].sessionId, 's-chat')
  assert.equal(storedAfterFirstAdd[0].icon, 'chat', 'keyword guess falls back to chat')

  // Back to home; preview and title come from the DSH session.
  await page.click('#navBack')
  await page.waitForSelector('#homeView:not([hidden])')
  await waitFor(async () => (await page.locator('#homeList .fcw-contact').count()) === 1, 2000, 'home contact row')
  const homePreview = await page.textContent('#homeList .fcw-contact-preview')
  assert.match(homePreview, /渲染检查/)
  assert.match(homePreview, /外部链接/)
  assert.ok(!homePreview.includes('###'))
  assert.ok(!homePreview.includes('**'))
  assert.ok(!homePreview.includes(']('))
  assert.equal(await page.isVisible('#addBtn'), true)

  // Add two more chats; the already-added chip must be visible for s-chat.
  await page.click('#addBtn')
  await page.waitForSelector('#addView:not([hidden])')
  await expandAllPickerWorkspaces(page)
  await waitFor(async () => (await page.locator('#pickerList .fcw-contact').count()) === 3, 3000, 'picker rows again')
  assert.equal(await page.textContent('#pickerList .fcw-contact[data-session-id="s-chat"] .fcw-add-chip'), '已添加')
  assert.equal(await page.locator('#pickerList .fcw-contact[data-session-id="s-chat"] .fcw-add-chip.is-added').count(), 1)
  await page.click('#pickerList .fcw-contact[data-session-id="s-code"]')
  await page.waitForSelector('#chatView:not([hidden])')
  await waitFor(async () => (await page.textContent('#title')) === '插件代码重构', 3000, 'code chat title')
  await waitFor(async () => (await page.locator('#messages .fcw-msg').count()) >= 2, 3000, 'code history')
  assert.equal(await page.textContent('#messages .fcw-msg-stats'), '1.2M tokens · 1.0 h', 'hour and million-token formatting uses min/h endings and one decimal')
  await page.click('#navBack')
  await page.waitForSelector('#homeView:not([hidden])')
  await page.click('#addBtn')
  await page.waitForSelector('#addView:not([hidden])')
  await expandAllPickerWorkspaces(page)
  await waitFor(async () => (await page.locator('#pickerList .fcw-contact').count()) === 3, 3000, 'picker rows third')
  await page.click('#pickerList .fcw-contact[data-session-id="s-paint"]')
  await page.waitForSelector('#chatView:not([hidden])')
  await waitFor(async () => (await page.textContent('#title')) === '绘画创意草图', 3000, 'paint chat title')
  await waitFor(async () => (await page.locator('#messages .fcw-msg').count()) >= 2, 3000, 'paint history')
  await page.click('#navBack')
  await page.waitForSelector('#homeView:not([hidden])')
  await waitFor(async () => (await page.locator('#homeList .fcw-contact').count()) === 3, 2000, 'three home rows')
  const storedAfterThree = await page.evaluate(() => JSON.parse(localStorage.getItem('dsh-free-chatwindow.overlay.contacts.v1') || '[]'))
  assert.equal(storedAfterThree.length, 3)
  assert.equal(storedAfterThree.find((c) => c.sessionId === 's-code').icon, 'code', 'title keywords pick the code icon')
  assert.equal(storedAfterThree.find((c) => c.sessionId === 's-paint').icon, 'paint', 'title keywords pick the paint icon')

  // ---- add picker: workspace folders, archive switch, 5–10 paged reveal ----
  const archivedExtras = Array.from({ length: 3 }, (_, i) => ({
    id: 's-arch-' + (i + 1), title: '归档·旧计划 ' + (i + 1), displayTitle: '归档·旧计划 ' + (i + 1),
    project: 'dsh-free-chatwindow', cwd: PLUGIN_ROOT,
    workspaceId: 'w-main', workspaceKey: 'workspace:w-main', workspaceTitle: 'dsh-free-chatwindow',
    workspacePath: PLUGIN_ROOT, workspaceOrder: 0, archived: true,
    updatedAt: baseNow - 610000 - i * 1000, running: false,
  }))
  const batchExtras = Array.from({ length: 20 }, (_, i) => ({
    id: 's-extra-' + (i + 1), title: '批量会话 ' + (i + 1), displayTitle: '批量会话 ' + (i + 1),
    project: 'dsh-free-chatwindow', cwd: PLUGIN_ROOT,
    workspaceId: 'w-main', workspaceKey: 'workspace:w-main', workspaceTitle: 'dsh-free-chatwindow',
    workspacePath: PLUGIN_ROOT, workspaceOrder: 0, archived: false,
    updatedAt: baseNow - 620000 - i * 1000, running: false,
  }))
  catalog.push(...archivedExtras, ...batchExtras)
  await push()
  await page.click('#addBtn')
  await page.waitForSelector('#addView:not([hidden])')
  await waitFor(async () => (await page.locator('#pickerList .fcw-workspace').count()) === 2, 3000, 'two workspace groups')
  const workspaceStarts = await page.evaluate(() => ({
    expanded: document.querySelectorAll('#pickerList .fcw-workspace-head[aria-expanded="true"]').length,
    rows: document.querySelectorAll('#pickerList .fcw-contact').length,
    titles: Array.from(document.querySelectorAll('#pickerList .fcw-workspace-title')).map((node) => node.textContent),
    counts: Array.from(document.querySelectorAll('#pickerList .fcw-workspace-count')).map((node) => node.textContent),
    archivedToggle: document.getElementById('pickerArchiveToggle').getAttribute('aria-checked'),
    archivedCount: document.getElementById('pickerArchiveCount').textContent,
    archivedVisible: document.querySelectorAll('#pickerList .fcw-contact.is-archived').length,
  }))
  assert.equal(workspaceStarts.expanded, 0, 'workspaces are folded by default, like DSH')
  assert.equal(workspaceStarts.rows, 0, 'no rows leak before a workspace is opened')
  assert.deepEqual(workspaceStarts.titles, ['dsh-free-chatwindow', 'art-studio'], 'first layer groups by DSH workspace registry order')
  assert.deepEqual(workspaceStarts.counts, ['22', '1'], 'archived sessions are counted out by default')
  assert.equal(workspaceStarts.archivedToggle, 'false', 'show-archived defaults off')
  assert.equal(workspaceStarts.archivedCount, '3')
  assert.equal(workspaceStarts.archivedVisible, 0, 'archived sessions are hidden by default')

  await page.locator('#pickerList .fcw-workspace-head').first().click()
  await waitFor(async () => (await page.locator('#pickerList .fcw-contact').count()) >= 5, 3000, 'first workspace page')
  const firstShown = await page.locator('#pickerList .fcw-contact').count()
  assert.ok(firstShown >= 5 && firstShown <= 10, 'first reveal is a 5–10 row page')
  assert.equal(firstShown, 9, '402×720 fits nine 60px rows')
  const pickerOverflow = await page.evaluate(() => {
    const list = document.getElementById('pickerList')
    const overflow = list.scrollHeight - list.clientHeight
    list.scrollTop = 0
    list.dispatchEvent(new Event('scroll'))
    return overflow
  })
  assert.ok(pickerOverflow > 40, 'the picker workspace list is scrollable at this window height')
  await waitFor(async () => await page.evaluate(() => document.getElementById('scrollThumb').classList.contains('is-visible')), 1500, 'scroll indicator on the picker workspace list')
  await waitFor(async () => (await page.locator('#pickerList .fcw-contact.is-entering').count()) === firstShown, 2000, 'all revealed rows animate in')
  const enterLook = await page.$eval('#pickerList .fcw-contact.is-entering', (node) => {
    const style = getComputedStyle(node)
    return { name: style.animationName, duration: style.animationDuration, delay: style.animationDelay }
  })
  assert.equal(enterLook.name, 'fcw-row-swoop', 'workspace rows cascade with the swoosh animation')
  assert.equal(enterLook.duration, '0.42s')
  assert.equal(enterLook.delay, '0s')
  const steps = [firstShown]
  let previousShown = firstShown
  for (let guard = 0; guard < 6; guard++) {
    const more = page.locator('#pickerList .fcw-workspace-more')
    if (await more.count() === 0) break
    const moreText = await more.first().textContent()
    assert.match(moreText, /^展开更多 · 还有 \d+ 条$/)
    await more.first().click()
    await waitFor(async () => (await page.locator('#pickerList .fcw-contact').count()) > previousShown, 2500, 'next workspace page')
    const nowShown = await page.locator('#pickerList .fcw-contact').count()
    steps.push(nowShown - previousShown)
    assert.equal(await page.locator('#pickerList .fcw-contact.is-entering').count(), nowShown - previousShown, 'only the new page swoops in')
    previousShown = nowShown
  }
  assert.equal(previousShown, 22, 'every unarchived row in the workspace is eventually revealed')
  assert.ok(steps.every((count) => count >= 5 && count <= 10), 'every reveal stays between 5 and 10 rows: ' + steps.join(','))
  assert.equal(await page.locator('#pickerList .fcw-workspace-more').count(), 0, 'the load-more button disappears at the end')
  assert.equal(await page.locator('#pickerList .fcw-workspace-count').first().textContent(), '22')

  await page.click('#navBack')
  await page.waitForSelector('#homeView:not([hidden])')
  await page.setViewportSize({ width: 402, height: 1000 })
  await page.click('#addBtn')
  await page.waitForSelector('#addView:not([hidden])')
  await waitFor(async () => (await page.locator('#pickerList .fcw-workspace').count()) === 2, 3000, 'tall workspace groups')
  await page.locator('#pickerList .fcw-workspace-head').first().click()
  await waitFor(async () => (await page.locator('#pickerList .fcw-contact').count()) > 0, 3000, 'tall first page')
  const tallBatch = await page.locator('#pickerList .fcw-contact').count()
  assert.equal(tallBatch, 10, 'a taller window reveals ten rows at once, capped by the 5–10 rule')
  await page.click('#navBack')
  await page.waitForSelector('#homeView:not([hidden])')
  await page.setViewportSize({ width: 402, height: 500 })
  await page.click('#addBtn')
  await page.waitForSelector('#addView:not([hidden])')
  await waitFor(async () => (await page.locator('#pickerList .fcw-workspace').count()) === 2, 3000, 'short workspace groups')
  await page.locator('#pickerList .fcw-workspace-head').first().click()
  await waitFor(async () => (await page.locator('#pickerList .fcw-contact').count()) > 0, 3000, 'short first page')
  const shortBatch = await page.locator('#pickerList .fcw-contact').count()
  assert.equal(shortBatch, 5, 'a shorter window shrinks the reveal to the five-row floor')
  assert.ok(tallBatch > firstShown && firstShown > shortBatch, 'reveal size follows the current window height')

  // Archive switch + search: default hides archived; the switch mixes them in,
  // and searching while hidden explains where matching archived rows live.
  await page.fill('#pickerSearch', '归档')
  await page.waitForSelector('#pickerEmpty:not([hidden])')
  assert.equal(await page.textContent('#pickerEmptyTitle'), '没有找到匹配的未归档对话')
  assert.match(await page.textContent('#pickerEmptyHint'), /3 条已归档对话也匹配/)
  await page.click('#pickerArchiveToggle')
  await waitFor(async () => (await page.locator('#pickerList .fcw-contact').count()) === 3, 2500, 'archived search results')
  assert.equal(await page.getAttribute('#pickerArchiveToggle', 'aria-checked'), 'true')
  assert.equal(await page.locator('#pickerList .fcw-contact.is-archived').count(), 3, 'archived rows are mixed in and marked')
  assert.equal(await page.locator('#pickerList .fcw-archived-badge').count(), 3)
  assert.equal(await page.locator('#pickerList .fcw-workspace-body .fcw-contact').count(), 3, 'archived rows remain under their workspace')
  await page.click('#pickerArchiveToggle')
  await page.waitForSelector('#pickerEmpty:not([hidden])')
  assert.equal(await page.locator('#pickerList .fcw-contact').count(), 0)
  await page.click('#pickerClear')
  await page.click('#navBack')
  await page.waitForSelector('#homeView:not([hidden])')
  await page.setViewportSize({ width: 402, height: 720 })
  for (let i = catalog.length - 1; i >= 0; i--) {
    if (/^s-(extra|arch)-/.test(catalog[i].id)) catalog.splice(i, 1)
  }
  await push()
  assert.equal(catalog.length, 3)
  await sleep(120)

  // ---- right-click context menu: pin/unpin ordering ----
  const secondRow = page.locator('#homeList .fcw-contact').nth(1)
  const secondId = await secondRow.getAttribute('data-session-id')
  await secondRow.click({ button: 'right' })
  await page.waitForSelector('#ctxMenu:not([hidden])')
  assert.equal(await page.textContent('#ctxPinLabel'), '置顶')
  await page.click('#ctxPin')
  await waitFor(async () => (await page.getAttribute('#homeList .fcw-contact:first-child', 'data-session-id')) === secondId, 2000, 'pinned row moved first')
  assert.equal(await page.locator('#homeList .fcw-contact:first-child .fcw-pin-mark').count(), 1)
  assert.match(await page.textContent('#homeToast'), /已置顶/)
  await page.locator('#homeList .fcw-contact:first-child').click({ button: 'right' })
  await page.waitForSelector('#ctxMenu:not([hidden])')
  assert.equal(await page.textContent('#ctxPinLabel'), '取消置顶')
  await page.click('#ctxPin')
  await waitFor(async () => (await page.locator('#homeList .fcw-contact .fcw-pin-mark').count()) === 0, 2000, 'pin removed')
  assert.match(await page.textContent('#homeToast'), /已取消置顶/)

  // ---- small avatar click opens the preset icon picker ----
  await page.click('#homeList .fcw-contact[data-session-id="s-code"] .fcw-contact-av-btn')
  await page.waitForSelector('#iconPicker:not([hidden])')
  assert.equal(await page.locator('#iconGrid .fcw-icon-choice').count(), 10, 'ten preset icons')
  assert.equal(await page.getAttribute('#iconGrid .fcw-icon-choice.is-selected', 'data-icon'), 'code')
  const pickerLook = await page.evaluate(() => {
    const picker = document.getElementById('iconPicker')
    const selected = picker.querySelector('.fcw-icon-choice.is-selected')
    const avatar = selected.querySelector('.fcw-preset-avatar')
    const svg = avatar.querySelector('svg')
    const style = getComputedStyle(avatar)
    const selectedAccent = avatar.querySelector('.av-accent')
    const unselectedAvatar = picker.querySelector('.fcw-icon-choice[data-icon="chat"] .fcw-preset-avatar')
    const unselectedStyle = getComputedStyle(unselectedAvatar)
    const unselectedAccent = unselectedAvatar.querySelector('.av-accent')
    return {
      overline: picker.querySelector('.fcw-iconpicker-en').textContent,
      title: picker.querySelector('.fcw-iconpicker-title span').textContent,
      tileSize: avatar.getBoundingClientRect().width,
      selectedIcon: selected.dataset.icon,
      selectedBg: style.backgroundColor,
      selectedColor: style.color,
      selectedImage: style.backgroundImage,
      selectedShadow: style.boxShadow,
      selectedRadius: style.borderRadius,
      selectedAccentStroke: selectedAccent ? getComputedStyle(selectedAccent).stroke : '',
      unselectedBg: unselectedStyle.backgroundColor,
      unselectedColor: unselectedStyle.color,
      unselectedImage: unselectedStyle.backgroundImage,
      unselectedShadow: unselectedStyle.boxShadow,
      unselectedRadius: unselectedStyle.borderRadius,
      unselectedAccentStroke: unselectedAccent ? getComputedStyle(unselectedAccent).stroke : '',
      svgStroke: svg.getAttribute('stroke'),
      strokeWidth: svg.getAttribute('stroke-width'),
      gradientDefs: svg.querySelectorAll('linearGradient, radialGradient').length,
      primaryGroups: svg.querySelectorAll('.av-primary').length,
      accentGroups: svg.querySelectorAll('.av-accent').length,
      inline: Array.from(picker.querySelectorAll('.fcw-preset-avatar')).map((node) => node.getAttribute('style') || ''),
      labels: Array.from(picker.querySelectorAll('.fcw-icon-choice')).map((node) => node.textContent.trim()),
    }
  })
  assert.equal(pickerLook.overline, 'PRESET EMBLEMS', 'icon picker gets an editorial overline')
  assert.equal(pickerLook.title, '选择聊天图标')
  assert.equal(pickerLook.tileSize, 36, 'picker displays larger 36px circular badges')
  assert.equal(pickerLook.selectedIcon, 'code')
  assert.equal(pickerLook.selectedBg, 'rgb(0, 47, 167)', 'selected badge fills with true International Klein Blue')
  assert.equal(pickerLook.selectedColor, 'rgb(244, 246, 248)', 'selected glyph flips to ivory for strong contrast on IKB')
  assert.equal(pickerLook.selectedImage, 'none', 'selected state is a solid fill, not a gradient or glow')
  assert.equal(pickerLook.selectedShadow, 'none')
  assert.equal(pickerLook.selectedRadius, '50%')
  assert.match(pickerLook.selectedAccentStroke, /0\.82/, 'secondary layer stays bright on the selected IKB disc')
  assert.equal(pickerLook.unselectedBg, 'rgb(31, 31, 33)', 'resting picker glyphs sit on the deep graphite disc')
  assert.equal(pickerLook.unselectedImage, 'none', 'resting badges are flat, no sheen or glow')
  assert.equal(pickerLook.unselectedShadow, 'none')
  assert.equal(pickerLook.unselectedRadius, '50%')
  assert.equal(pickerLook.unselectedColor, 'rgb(243, 243, 245)', 'resting primary glyph is a soft bright off-white')
  assert.equal(pickerLook.unselectedAccentStroke, 'rgb(69, 99, 255)', 'resting secondary layer is the saturated, brighter Klein blue')
  assert.equal(pickerLook.svgStroke, 'currentColor')
  assert.equal(pickerLook.strokeWidth, '1.8', 'consistent 1.8px monoline weight')
  assert.equal(pickerLook.gradientDefs, 0, 'no SVG gradients in the new icons')
  assert.equal(pickerLook.primaryGroups, 1)
  assert.equal(pickerLook.accentGroups, 1)
  assert.ok(pickerLook.inline.every((value) => /--av-glyph-size:\s*66%/.test(value)), 'picker glyphs use the 66% optical size')
  assert.ok(pickerLook.inline.every((value) => !/--av-bg|--av-fg/.test(value)), 'no fixed preset colours remain')
  assert.deepEqual(pickerLook.labels, ['聊天', '工具', '绘画', '代码', '写作', '搜索', '学习', '灵感', '游戏', '音乐'])
  await page.click('#iconGrid .fcw-icon-choice[data-icon="music"]')
  await page.waitForFunction(() => document.getElementById('iconPicker').hidden === true)
  let storedIcons = await page.evaluate(() => JSON.parse(localStorage.getItem('dsh-free-chatwindow.overlay.contacts.v1') || '[]'))
  assert.equal(storedIcons.find((c) => c.sessionId === 's-code').icon, 'music')
  assert.match(await page.textContent('#homeToast'), /图标已更新/)
  const musicPreset = await page.evaluate(() => {
    const node = document.querySelector('#homeList .fcw-contact[data-session-id="s-code"] .fcw-contact-av-btn .fcw-preset-avatar')
    const style = getComputedStyle(node)
    const accent = node.querySelector('.av-accent')
    return { icon: node.dataset.icon, image: style.backgroundImage, radius: style.borderRadius, accent: accent ? getComputedStyle(accent).stroke : '' }
  })
  assert.equal(musicPreset.icon, 'music', 'music preset applied')
  assert.equal(musicPreset.image, 'none')
  assert.equal(musicPreset.radius, '50%')
  assert.ok(musicPreset.accent.length > 0, 'music glyph keeps its theme accent layer')
  await page.click('#homeList .fcw-contact[data-session-id="s-code"] .fcw-contact-av-btn')
  await page.waitForSelector('#iconPicker:not([hidden])')
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => document.getElementById('iconPicker').hidden === true)

  // ---- remove only from the overlay: active chat is closed, DSH is untouched ----
  await page.click('#homeList .fcw-contact[data-session-id="s-paint"] .fcw-contact-more')
  await page.waitForSelector('#ctxMenu:not([hidden])')
  assert.match(await page.textContent('#ctxMenu .fcw-menu-note'), /不会删除 DSH 里的会话/)
  await page.click('#ctxRemove')
  await waitFor(async () => (await page.locator('#homeList .fcw-contact').count()) === 2, 2000, 'row removed from overlay')
  assert.equal(await page.locator('#homeList .fcw-contact[data-session-id="s-paint"]').count(), 0)
  assert.match(await page.textContent('#homeToast'), /DSH 会话保留/)
  const storedAfterRemove = await page.evaluate(() => JSON.parse(localStorage.getItem('dsh-free-chatwindow.overlay.contacts.v1') || '[]'))
  assert.equal(storedAfterRemove.length, 2)
  assert.equal(catalog.length, 3, 'mock DSH catalog still has all sessions after overlay removal')
  await waitFor(async () => commands.some((c) => c.kind === 'close' && c.sessionId === 's-paint'), 3000, 'close command for active removed chat')
  assert.equal(commands.some((c) => c.kind === 'delete' || c.kind === 'remove'), false)

  // ---- chat: header avatar picker, send, thinking, streaming, final ----
  await page.click('#homeList .fcw-contact[data-session-id="s-chat"]')
  await page.waitForSelector('#chatView:not([hidden])')
  await waitFor(async () => (await page.textContent('#title')) === '悬浮窗夜间聊天', 3000, 'chat title reopened')
  await waitFor(async () => (await page.locator('#messages .fcw-msg').count()) >= 2, 3000, 'history after reopen')
  await page.click('#contactAvatar')
  await page.waitForSelector('#iconPicker:not([hidden])')
  await page.click('#iconGrid .fcw-icon-choice[data-icon="idea"]')
  await page.waitForFunction(() => document.getElementById('iconPicker').hidden === true)
  storedIcons = await page.evaluate(() => JSON.parse(localStorage.getItem('dsh-free-chatwindow.overlay.contacts.v1') || '[]'))
  assert.equal(storedIcons.find((c) => c.sessionId === 's-chat').icon, 'idea', 'chat header avatar changes icon')

  assert.equal(await page.getAttribute('#soundSwitch', 'aria-checked'), 'false', 'chime defaults to off')
  const actionStructure = await page.evaluate(() => {
    const button = document.getElementById('sendBtn')
    const wrap = document.querySelector('.fcw-input-wrap')
    const style = getComputedStyle(button)
    const rect = button.getBoundingClientRect()
    return {
      insideInput: wrap.contains(button),
      separateStopExists: !!document.getElementById('stopBtn'),
      width: rect.width,
      height: rect.height,
      radius: style.borderRadius,
      backgroundImage: style.backgroundImage,
      disabled: button.disabled,
      label: button.getAttribute('aria-label'),
      title: button.title,
      action: button.dataset.action,
      sendOpacity: getComputedStyle(button.querySelector('.fcw-action-send')).opacity,
      stopOpacity: getComputedStyle(button.querySelector('.fcw-action-stop')).opacity,
      wrapHeight: wrap.getBoundingClientRect().height,
    }
  })
  assert.equal(actionStructure.insideInput, true, 'send action sits inside the composer field instead of a separate outside button')
  assert.equal(actionStructure.separateStopExists, false, 'there is no separate grey stop button')
  assert.equal(actionStructure.width, 32, 'the unified action button is 32px wide')
  assert.equal(actionStructure.height, 32, 'the unified action button is 32px high')
  assert.equal(actionStructure.radius, '50%')
  assert.equal(actionStructure.backgroundImage, 'none', 'action uses a flat fill, not the old blue gradient')
  assert.equal(actionStructure.disabled, true, 'send is disabled while the draft is empty')
  assert.equal(actionStructure.label, '发送消息')
  assert.equal(actionStructure.title, '发送消息')
  assert.equal(actionStructure.action, 'send')
  assert.ok(Number(actionStructure.sendOpacity) > 0.9)
  assert.ok(Number(actionStructure.stopOpacity) < 0.1)
  assert.ok(actionStructure.wrapHeight >= 44, 'input capsule grows to hold the 32px in-field action')
  const messageCountBefore = await page.locator('#messages .fcw-msg').count()
  await page.fill('#input', '悬浮窗联动测试')
  await waitFor(async () => !(await page.isDisabled('#sendBtn')), 1500, 'send enabled by draft')
  await waitFor(async () => (await page.evaluate(() => getComputedStyle(document.getElementById('sendBtn')).backgroundColor)) === 'rgb(255, 255, 255)', 1200, 'active send background transition')
  const activeSendLook = await page.evaluate(() => {
    const button = document.getElementById('sendBtn')
    const style = getComputedStyle(button)
    return { background: style.backgroundColor, color: style.color, image: style.backgroundImage, label: button.getAttribute('aria-label') }
  })
  assert.equal(activeSendLook.background, 'rgb(255, 255, 255)', 'dark theme active send is the ChatGPT-style white circle')
  assert.equal(activeSendLook.color, 'rgb(0, 0, 0)', 'arrow flips to ink for contrast')
  assert.equal(activeSendLook.image, 'none')
  assert.equal(activeSendLook.label, '发送消息')
  await page.click('#sendBtn')
  await waitFor(async () => commands.some((c) => c.kind === 'send' && c.sessionId === 's-chat' && c.text === '悬浮窗联动测试'), 3000, 'send command')
  await page.waitForSelector('.fcw-thinking', { timeout: 2500 })
  assert.equal(await page.textContent('.fcw-thinking-text'), '模型思考中')
  assert.ok(await page.$('.fcw-thinking .fcw-spinner'), 'thinking spinner present')
  await waitFor(async () => Number(await page.evaluate(() => getComputedStyle(document.querySelector('#sendBtn .fcw-action-stop')).opacity)) > 0.9, 1000, 'stop icon morphs in')
  const stopAction = await page.evaluate(() => {
    const button = document.getElementById('sendBtn')
    const stop = button.querySelector('.fcw-action-stop')
    const send = button.querySelector('.fcw-action-send')
    return {
      stopMode: button.classList.contains('is-stop'),
      disabled: button.disabled,
      label: button.getAttribute('aria-label'),
      title: button.title,
      action: button.dataset.action,
      stopOpacity: getComputedStyle(stop).opacity,
      sendOpacity: getComputedStyle(send).opacity,
      stopWidth: stop.getBoundingClientRect().width,
      sameButton: button === document.getElementById('sendBtn'),
    }
  })
  assert.equal(stopAction.stopMode, true, 'the same in-field button becomes the stop control')
  assert.equal(stopAction.disabled, false, 'stop stays available while generating even with an empty draft')
  assert.equal(stopAction.label, '停止生成')
  assert.equal(stopAction.title, '停止生成')
  assert.equal(stopAction.action, 'stop')
  assert.ok(Number(stopAction.stopOpacity) > 0.9)
  assert.ok(Number(stopAction.sendOpacity) < 0.1)
  assert.ok(stopAction.stopWidth >= 12 && stopAction.stopWidth <= 20, 'stop square is proportionate to the 32px circle')
  assert.equal(stopAction.sameButton, true, 'send and stop are one element, not two buttons')
  const thinkingHeader = await page.evaluate(() => ({
    text: document.getElementById('subtitle').textContent.trim(),
    kind: document.getElementById('subtitle').dataset.kind,
    spinner: document.querySelectorAll('#subtitle .fcw-spinner').length,
    title: document.getElementById('title').textContent.trim(),
  }))
  assert.equal(thinkingHeader.text, '思考中', 'header status becomes the simplified 思考中 while thinking')
  assert.equal(thinkingHeader.kind, 'busy')
  assert.equal(thinkingHeader.spinner, 1, 'thinking status keeps the spinner ring')
  assert.equal(thinkingHeader.title, '悬浮窗夜间聊天', 'status never replaces the title')
  const spinnerLook = await page.evaluate(() => {
    const style = getComputedStyle(document.querySelector('.fcw-thinking .fcw-spinner'))
    return { active: style.borderTopColor, track: style.borderRightColor }
  })
  assert.equal(spinnerLook.active, 'rgb(69, 99, 255)', 'thinking ring active arc uses the saturated, brighter Klein blue')
  assert.match(spinnerLook.track, /rgba\(255, 255, 255/, 'thinking ring track stays a quiet neutral')
  await page.waitForSelector('.fcw-msg-assistant.is-streaming', { timeout: 3000 })
  await waitFor(async () => (await page.textContent('#subtitle')).trim() === '回复中', 2000, 'streaming header status')
  const streamingHeader = await page.evaluate(() => ({
    kind: document.getElementById('subtitle').dataset.kind,
    spinner: document.querySelectorAll('#subtitle .fcw-spinner').length,
  }))
  assert.equal(streamingHeader.kind, 'busy')
  assert.equal(streamingHeader.spinner, 1)
  await page.waitForFunction(() => !document.querySelector('.fcw-thinking') && document.body.innerText.includes('已完成。'), null, { timeout: 5000 })
  await waitFor(async () => (await page.textContent('#subtitle')).trim() === '在线', 2000, 'online header status restored')
  assert.equal(await page.locator('#subtitle .fcw-online-dot').count(), 1)
  const transcript = await page.evaluate(() => Array.from(document.querySelectorAll('#messages .fcw-msg')).map((n) => n.querySelector('.fcw-bubble').textContent))
  assert.ok(transcript.some((t) => t.includes('收到：悬浮窗联动测试') && t.includes('已完成。')))
  assert.ok((await page.locator('#messages .fcw-msg').count()) >= messageCountBefore + 2)
  assert.equal(await page.evaluate(() => window.__ov.audioStarts), 0, 'no chime while the switch is off')

  // ---- live multi-step run: keep process text while running, fold it when the final report lands ----
  const foldChipsBeforeLiveRun = await page.locator('#messages .fcw-fold-toggle').count()
  await page.fill('#input', '多步过程：请生成最终报告')
  await page.click('#sendBtn')
  await page.waitForFunction(() => document.body.innerText.includes('过程正文一：正在检查项目结构。'), null, { timeout: 4000 })
  const liveProcess = await page.evaluate(() => ({
    processVisible: document.body.innerText.includes('过程正文一：正在检查项目结构。'),
    reportVisible: document.body.innerText.includes('最终报告：正在整理结论') || document.body.innerText.includes('最终报告：全部完成。'),
    foldChips: document.querySelectorAll('#messages .fcw-fold-toggle').length,
    status: document.getElementById('subtitle').textContent.trim(),
  }))
  assert.equal(liveProcess.processVisible, true, 'process body stays visible while the task is running')
  assert.equal(liveProcess.reportVisible, false, 'no final report yet')
  assert.equal(liveProcess.foldChips, foldChipsBeforeLiveRun, 'the current running run is never folded')
  await page.waitForFunction(() => document.body.innerText.includes('过程正文一：检查完成。'), null, { timeout: 4000 })
  await sleep(120)
  const liveThinking = await page.evaluate(() => ({
    processVisible: document.body.innerText.includes('过程正文一：检查完成。'),
    foldChips: document.querySelectorAll('#messages .fcw-fold-toggle').length,
    thinking: !!document.querySelector('.fcw-thinking'),
  }))
  assert.equal(liveThinking.processVisible, true, 'durable process body remains visible while the task keeps thinking')
  assert.equal(liveThinking.foldChips, foldChipsBeforeLiveRun, 'still no fold chip during the running task')
  assert.equal(liveThinking.thinking, true)
  await page.waitForFunction(() => document.body.innerText.includes('最终报告：正在整理结论…'), null, { timeout: 4000 })
  const liveReport = await page.evaluate(() => ({
    processVisible: document.body.innerText.includes('过程正文一：检查完成。'),
    reportStreaming: !!document.querySelector('.fcw-msg-assistant.is-streaming'),
    foldChips: document.querySelectorAll('#messages .fcw-fold-toggle').length,
  }))
  assert.equal(liveReport.processVisible, true, 'previous process body is still readable while the report streams')
  assert.equal(liveReport.reportStreaming, true)
  assert.equal(liveReport.foldChips, foldChipsBeforeLiveRun, 'the run only folds once the task finishes')
  await page.waitForFunction(() => document.body.innerText.includes('最终报告：全部完成。'), null, { timeout: 4500 })
  await waitFor(async () => (await page.textContent('#subtitle')).trim() === '在线', 3000, 'online after multi-step report')
  const liveFolded = await page.evaluate(() => {
    const toggles = Array.from(document.querySelectorAll('#messages .fcw-fold-toggle'))
    const last = toggles[toggles.length - 1]
    return {
      processVisible: document.body.innerText.includes('过程正文一：'),
      reportVisible: document.body.innerText.includes('最终报告：全部完成。'),
      foldChips: toggles.length,
      lastText: last ? last.textContent.trim() : '',
      lastExpanded: last ? last.getAttribute('aria-expanded') : '',
      lastLabel: last ? last.getAttribute('aria-label') : '',
    }
  })
  assert.equal(liveFolded.processVisible, false, 'after the final report the previous process body auto-folds away')
  assert.equal(liveFolded.reportVisible, true, 'the final report stays as the one visible answer')
  assert.equal(liveFolded.foldChips, foldChipsBeforeLiveRun + 1, 'one new fold chip appears for the completed process run')
  assert.match(liveFolded.lastText, /已折叠 1 段过程正文/)
  assert.equal(liveFolded.lastExpanded, 'false')
  assert.match(liveFolded.lastLabel, /展开 1 段过程正文/)
  await page.locator('#messages .fcw-fold-toggle').last().click()
  await waitFor(async () => (await page.locator('#messages .fcw-fold-toggle').last().getAttribute('aria-expanded')) === 'true', 2000, 'live process run expanded')
  assert.equal(await page.evaluate(() => document.body.innerText.includes('过程正文一：检查完成。')), true, 'expanding reveals the folded process body')
  assert.match(await page.locator('#messages .fcw-fold-toggle').last().textContent(), /收起 1 段过程正文/)
  await page.locator('#messages .fcw-fold-toggle').last().click()
  await waitFor(async () => (await page.locator('#messages .fcw-fold-toggle').last().getAttribute('aria-expanded')) === 'false', 2000, 'live process run folded again')
  assert.equal(await page.evaluate(() => document.body.innerText.includes('过程正文一：')), false, 'manual collapse hides the process body again')
  assert.equal(await page.evaluate(() => document.body.innerText.includes('最终报告：全部完成。')), true, 'final report remains after collapsing the process')

  // ---- settings: enable sound, preview, return to the chat ----
  await page.click('#settingsBtn')
  await page.waitForSelector('#settings:not([hidden])')
  assert.equal(await page.textContent('#title'), '窗口设置')
  assert.equal(await page.locator('#themeGrid .fcw-theme-choice').count(), 9, 'nine music-inspired theme presets')
  const themeLabels = await page.$$eval('#themeGrid .fcw-theme-choice', (nodes) => nodes.map((node) => ({
    key: node.dataset.theme,
    name: node.querySelector('.fcw-theme-name').textContent,
    sub: node.querySelector('.fcw-theme-sub').textContent,
  })))
  assert.deepEqual(themeLabels.map((item) => item.name), THEME_CASES.map((item) => item.name))
  assert.deepEqual(themeLabels.map((item) => item.sub), THEME_CASES.map((item) => item.sub))
  assert.equal(await page.getAttribute('#themeGrid .fcw-theme-choice.is-selected', 'data-theme'), 'moon-dark')
  assert.equal(await page.locator('#themeGrid .fcw-theme-cover').count(), 9, 'each theme is a record sleeve')
  assert.equal(await page.locator('#themeGrid .fcw-theme-vinyl').count(), 9, 'each sleeve carries a vinyl record')
  const recordShelf = await page.evaluate(() => {
    const card = getComputedStyle(document.querySelector('#settings .fcw-card'))
    const cover = getComputedStyle(document.querySelector('#themeGrid .fcw-theme-cover'))
    const selectedCover = getComputedStyle(document.querySelector('#themeGrid .fcw-theme-choice.is-selected .fcw-theme-cover'))
    const win = getComputedStyle(document.getElementById('win'))
    const messages = getComputedStyle(document.getElementById('messages'))
    return {
      gridColumns: getComputedStyle(document.getElementById('themeGrid')).gridTemplateColumns.split(' ').length,
      cardColor: card.backgroundColor,
      cardImage: card.backgroundImage,
      cardShadow: card.boxShadow,
      cardBackdrop: card.backdropFilter,
      winBackdrop: win.backdropFilter,
      coverImage: cover.backgroundImage,
      coverOutlineStyle: selectedCover.outlineStyle,
      coverOutlineColor: selectedCover.outlineColor,
      messagesImage: messages.backgroundImage,
      eyebrows: Array.from(document.querySelectorAll('#settings .fcw-eyebrow')).map((node) => node.textContent),
    }
  })
  assert.equal(recordShelf.gridColumns, 3, 'record sleeves sit on a three-column shelf')
  assert.equal(recordShelf.cardColor, 'rgb(28, 28, 30)', 'cards stay opaque graphite, never transparent glass')
  assert.match(recordShelf.cardImage, /linear-gradient/, 'solid cards gain a subtle top sheen')
  assert.match(recordShelf.cardShadow, /inset/, 'card depth comes from an inset light edge')
  assert.equal(recordShelf.cardBackdrop, 'none', 'no backdrop blur or liquid glass on cards')
  assert.equal(recordShelf.winBackdrop, 'none', 'the window is not a glass sheet')
  assert.match(recordShelf.coverImage, /radial-gradient/, 'album sleeves use a spotlight wash')
  assert.equal(recordShelf.coverOutlineStyle, 'solid')
  assert.equal(recordShelf.coverOutlineColor, 'rgb(47, 91, 255)', 'selected sleeve gets one crisp lifted-Klein-blue ring')
  assert.match(recordShelf.messagesImage, /radial-gradient/, 'ambient light is part of the scene')
  assert.deepEqual(recordShelf.eyebrows, ['THE RECORD SHELF', 'SOUND', 'AVATARS', 'TYPOGRAPHY', 'TYPE SCALE', 'HOME', 'DESKTOP', 'WINDOW'], 'settings use editorial overlines')
  const settingsOverflow = await page.evaluate(() => {
    const settings = document.getElementById('settings')
    const overflow = settings.scrollHeight - settings.clientHeight
    settings.scrollTop = 0
    settings.dispatchEvent(new Event('scroll'))
    return overflow
  })
  assert.ok(settingsOverflow > 40, 'settings pane scrolls with the new typography cards')
  await waitFor(async () => await page.evaluate(() => document.getElementById('scrollThumb').classList.contains('is-visible')), 1500, 'scroll indicator on the settings pane')
  const themeLinkedLooks = new Map()
  for (const theme of THEME_CASES) {
    await page.click(`#themeGrid .fcw-theme-choice[data-theme="${theme.key}"]`)
    await page.waitForFunction((key) => document.documentElement.dataset.theme === key, theme.key)
    const styles = await page.evaluate(() => {
      const root = getComputedStyle(document.documentElement)
      const avatar = document.querySelector('.fcw-preset-avatar')
      const avatarAccent = avatar.querySelector('.av-accent')
      const launcher = document.querySelector('#launcher .fcw-launcher-glyph')
      return {
        theme: document.documentElement.dataset.theme,
        base: root.getPropertyValue('--fcw-base').trim(),
        bg: root.getPropertyValue('--fcw-bg').trim(),
        accent: root.getPropertyValue('--fcw-accent').trim(),
        colorScheme: getComputedStyle(document.documentElement).colorScheme,
        selected: document.querySelector('#themeGrid .fcw-theme-choice.is-selected').dataset.theme,
        stored: localStorage.getItem('dsh-free-chatwindow.overlay.theme.v1'),
        winBg: getComputedStyle(document.getElementById('win')).backgroundColor,
        winBorder: getComputedStyle(document.getElementById('win')).borderTopColor,
        headBg: getComputedStyle(document.getElementById('head')).backgroundColor,
        avatarBg: getComputedStyle(avatar).backgroundColor,
        avatarAccent: avatarAccent ? getComputedStyle(avatarAccent).stroke : '',
        avatarInk: getComputedStyle(avatar).color,
        launcherImage: getComputedStyle(launcher).backgroundImage,
        launcherBg: getComputedStyle(launcher).backgroundColor,
        launcherInk: getComputedStyle(launcher).color,
      }
    })
    assert.equal(styles.theme, theme.key)
    assert.equal(styles.base, theme.base, theme.key + ' content surface')
    assert.equal(styles.bg, theme.bg, theme.key + ' surface colour')
    assert.equal(styles.accent, theme.accent, theme.key + ' accent colour')
    if (theme.light) assert.match(styles.colorScheme, /light/, theme.key + ' uses light native controls')
    else assert.match(styles.colorScheme, /dark/, theme.key + ' keeps dark native controls')
    assert.equal(styles.selected, theme.key, 'selected theme marked in the grid')
    assert.equal(styles.stored, theme.key, 'theme persisted in localStorage')
    if (!theme.light) assert.equal(styles.avatarBg, 'rgb(31, 31, 33)', theme.key + ' resting glyphs sit on the deep graphite disc')
    assert.equal(styles.launcherImage, 'none', theme.key + ' floating ball uses a flat surface, not a gradient')
    if (theme.key === 'moon-dark') {
      assert.equal(styles.launcherBg, 'rgb(0, 0, 0)', '月之暗面 floating ball is black')
      assert.equal(styles.launcherInk, 'rgb(255, 255, 255)', '月之暗面 floating whale is white')
    }
    themeLinkedLooks.set(theme.key, { avatarAccent: styles.avatarAccent, launcherBg: styles.launcherBg, launcherImage: styles.launcherImage, launcherInk: styles.launcherInk })
    if (theme.key === 'moon-light') {
      assert.equal(styles.winBg, 'rgb(245, 245, 247)', 'light theme changes the whole window, not just the chat area')
      assert.match(styles.winBorder, /rgba\(0, 0, 0/, 'window border follows the theme')
      assert.equal(styles.headBg, 'rgba(0, 0, 0, 0)', 'borderless title bar stays blended in the light theme')
      assert.equal(styles.avatarInk, 'rgb(29, 29, 31)', 'light theme primary glyph flips to ink')
      assert.equal(styles.avatarBg, 'rgb(242, 242, 244)', 'light theme glyphs sit on the pearl-grey disc')
      assert.notEqual(styles.avatarAccent, themeLinkedLooks.get('moon-dark').avatarAccent, 'light theme derives its own blue accent layer')
      assert.equal(styles.launcherBg, 'rgb(255, 255, 255)', '月之亮面 floating ball is white')
      assert.equal(styles.launcherInk, 'rgb(29, 29, 31)', '月之亮面 floating whale is ink black')
    }
  }
  assert.equal(themeLinkedLooks.size, 9)
  assert.equal(new Set(Array.from(themeLinkedLooks.values()).map((item) => item.avatarAccent)).size, 9, 'every theme gives the secondary glyph layer its own accent')
  for (const theme of THEME_CASES) {
    const look = themeLinkedLooks.get(theme.key)
    if (theme.light) {
      assert.equal(look.launcherBg, 'rgb(255, 255, 255)', theme.key + ' light theme keeps the white floating ball')
    } else {
      assert.notEqual(look.launcherBg, 'rgb(255, 255, 255)', theme.key + ' dark themes keep a dark floating ball')
    }
    const ink = look.launcherInk.match(/\d+/g).map(Number)
    if (theme.light) assert.ok(Math.max(...ink) < 120, theme.key + ' light theme whale uses dark ink')
    else assert.ok(Math.min(...ink) > 180, theme.key + ' dark theme whale stays light')
  }
  await page.click('#themeGrid .fcw-theme-choice[data-theme="moon-light"]')
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'moon-light')
  // ---- sound bank: six original timbres, auditioning never enables notifications by itself ----
  const soundChoices = await page.$$eval('#soundGrid .fcw-sound-choice', (nodes) => nodes.map((node) => ({
    id: node.dataset.sound,
    role: node.getAttribute('role'),
    checked: node.getAttribute('aria-checked'),
    name: node.querySelector('.fcw-sound-name').textContent,
    note: node.querySelector('.fcw-sound-note').textContent,
    selected: node.classList.contains('is-selected'),
    tabIndex: node.tabIndex,
    glyph: !!node.querySelector('.fcw-sound-glyph svg'),
  })))
  assert.deepEqual(soundChoices.map((item) => item.id), ['soft-chime', 'tri-tone', 'sms-ping', 'glass', 'bubble', 'paper-brush'])
  assert.deepEqual(soundChoices.map((item) => item.name), ['轻铃', '三连音', '短讯', '玻璃', '气泡', '纸页'])
  assert.ok(soundChoices.every((item) => item.role === 'radio' && item.glyph && item.note.length > 4), 'every tone has a radio role, glyph and description')
  assert.equal(soundChoices.filter((item) => item.selected).length, 1)
  assert.equal(soundChoices[0].selected, true, 'default tone is 轻铃')
  assert.equal(soundChoices[0].checked, 'true')
  assert.equal(soundChoices[0].tabIndex, 0)
  assert.ok(soundChoices.slice(1).every((item) => item.tabIndex === -1), 'radio group uses a roving tab stop')
  assert.equal(await page.getAttribute('#soundSwitch', 'aria-checked'), 'false', 'auditioning does not enable notifications')
  assert.equal(await page.textContent('#previewLabel'), '试听 · 轻铃')
  assert.match(await page.textContent('#soundHint'), /已关闭/)
  const soundGridLook = await page.evaluate(() => {
    const grid = document.getElementById('soundGrid')
    const selected = grid.querySelector('.is-selected')
    const unselected = grid.querySelector('.fcw-sound-choice:not(.is-selected)')
    return {
      columns: getComputedStyle(grid).gridTemplateColumns.split(' ').length,
      selectedImage: getComputedStyle(selected).backgroundImage,
      selectedBorder: getComputedStyle(selected).borderTopColor,
      selectedGlyphBg: getComputedStyle(selected.querySelector('.fcw-sound-glyph')).backgroundColor,
      otherGlyphBg: getComputedStyle(unselected.querySelector('.fcw-sound-glyph')).backgroundColor,
    }
  })
  assert.equal(soundGridLook.columns, 2, 'six tones sit in a compact two-column grid')
  assert.notEqual(soundGridLook.selectedBorder, 'rgba(0, 0, 0, 0)')
  assert.notEqual(soundGridLook.selectedGlyphBg, soundGridLook.otherGlyphBg, 'selected tone gets a distinct glyph treatment')
  for (const choice of soundChoices) {
    const before = await page.evaluate(() => window.__ov.audioStarts)
    await page.click(`#soundGrid .fcw-sound-choice[data-sound="${choice.id}"]`)
    await waitFor(async () => (await page.evaluate(() => window.__ov.audioStarts)) > before, 1500, 'audition ' + choice.id)
    const active = await page.evaluate(() => ({
      selected: document.querySelector('#soundGrid .fcw-sound-choice.is-selected').dataset.sound,
      checked: document.querySelector('#soundGrid .fcw-sound-choice.is-selected').getAttribute('aria-checked'),
      tab: document.querySelector('#soundGrid .fcw-sound-choice.is-selected').tabIndex,
      label: document.getElementById('previewLabel').textContent,
    }))
    assert.equal(active.selected, choice.id)
    assert.equal(active.checked, 'true')
    assert.equal(active.tab, 0)
    assert.equal(active.label, '试听 · ' + choice.name)
  }
  await page.click('#soundGrid .fcw-sound-choice[data-sound="tri-tone"]')
  await waitFor(async () => (await page.textContent('#previewLabel')) === '试听 · 三连音', 1500, '三连音 selected')
  await page.focus('#soundGrid .fcw-sound-choice[data-sound="tri-tone"]')
  const beforeArrow = await page.evaluate(() => window.__ov.audioStarts)
  await page.keyboard.press('ArrowRight')
  await waitFor(async () => (await page.getAttribute('#soundGrid .is-selected', 'data-sound')) === 'sms-ping', 1500, 'arrow key audition')
  await waitFor(async () => (await page.evaluate(() => window.__ov.audioStarts)) > beforeArrow, 1500, 'arrow audition schedules audio')
  await page.keyboard.press('ArrowLeft')
  await waitFor(async () => (await page.getAttribute('#soundGrid .is-selected', 'data-sound')) === 'tri-tone', 1500, 'arrow key returns to 三连音')
  assert.equal(await page.getAttribute('#soundSwitch', 'aria-checked'), 'false', 'selection and audition keep the chime switch off')
  const prefsBeforeEnable = await page.evaluate(() => JSON.parse(localStorage.getItem('dsh-free-chatwindow.overlay.prefs.v1') || '{}'))
  assert.equal(prefsBeforeEnable.chime, false, 'auditioning does not persist enabled state')
  assert.equal(prefsBeforeEnable.sound, 'tri-tone', 'selected tone persists while the chime is off')
  // ---- volume: 0-100 continuous, saved separately, and applied to the real master gain ----
  const volumeInitial = await page.evaluate(() => {
    const range = document.getElementById('soundVolumeRange')
    return {
      min: range.min,
      max: range.max,
      step: range.step,
      value: range.value,
      readout: document.getElementById('soundVolumeValue').textContent,
      fill: range.style.getPropertyValue('--sound-fill'),
    }
  })
  assert.equal(volumeInitial.min, '0')
  assert.equal(volumeInitial.max, '100', 'volume range is 0-100')
  assert.equal(volumeInitial.step, '1', 'volume range steps by one unit, effectively continuous')
  assert.equal(volumeInitial.value, '60', 'new listener starts at the gentle 60 default')
  assert.equal(volumeInitial.readout, '60')
  assert.equal(volumeInitial.fill, '60%')
  await page.evaluate(() => {
    const range = document.getElementById('soundVolumeRange')
    range.value = '42'
    range.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await waitFor(async () => (await page.textContent('#soundVolumeValue')) === '42', 1500, 'volume readout 42')
  const volumeChanged = await page.evaluate(() => {
    const range = document.getElementById('soundVolumeRange')
    const prefs = JSON.parse(localStorage.getItem('dsh-free-chatwindow.overlay.prefs.v1') || '{}')
    return {
      value: range.value,
      readout: document.getElementById('soundVolumeValue').textContent,
      fill: range.style.getPropertyValue('--sound-fill'),
      aria: range.getAttribute('aria-valuetext'),
      prefs,
    }
  })
  assert.equal(volumeChanged.value, '42')
  assert.equal(volumeChanged.fill, '42%', 'slider fill tracks the chosen volume')
  assert.equal(volumeChanged.aria, '42%')
  assert.equal(volumeChanged.prefs.chime, false)
  assert.equal(volumeChanged.prefs.sound, 'tri-tone')
  assert.equal(volumeChanged.prefs.volume, 42, 'volume persists while the chime is still off')
  const gainsBeforeVolumePreview = await page.evaluate(() => window.__ov.gainValues.length)
  const startsBeforeVolumePreview = await page.evaluate(() => window.__ov.audioStarts)
  await page.click('#previewBtn')
  await waitFor(async () => (await page.evaluate(() => window.__ov.audioStarts)) > startsBeforeVolumePreview, 1500, 'preview at chosen volume')
  const previewGains = await page.evaluate((from) => window.__ov.gainValues.slice(from), gainsBeforeVolumePreview)
  assert.ok(previewGains.some((value) => Math.abs(value - 0.78 * 0.42) < 1e-9), 'master gain scales with the 42 volume setting')
  await page.evaluate(() => {
    const range = document.getElementById('soundVolumeRange')
    range.value = '0'
    range.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await waitFor(async () => (await page.textContent('#soundVolumeValue')) === '0', 1500, 'volume readout 0')
  const startsAtZero = await page.evaluate(() => window.__ov.audioStarts)
  await page.click('#previewBtn')
  await sleep(180)
  assert.equal(await page.evaluate(() => window.__ov.audioStarts), startsAtZero, 'zero volume suppresses the preview')
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('dsh-free-chatwindow.overlay.prefs.v1') || '{}').volume), 0, 'zero volume persists')
  await page.evaluate(() => {
    const range = document.getElementById('soundVolumeRange')
    range.value = '42'
    range.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await waitFor(async () => (await page.textContent('#soundVolumeValue')) === '42', 1500, 'volume restored to 42')
  await page.click('#soundSwitch')
  assert.equal(await page.getAttribute('#soundSwitch', 'aria-checked'), 'true')
  const storedSound = await page.evaluate(() => JSON.parse(localStorage.getItem('dsh-free-chatwindow.overlay.prefs.v1') || '{}').chime)
  assert.equal(storedSound, true, 'sound switch persists')
  const storedTone = await page.evaluate(() => JSON.parse(localStorage.getItem('dsh-free-chatwindow.overlay.prefs.v1') || '{}').sound)
  assert.equal(storedTone, 'tri-tone', 'enabled chime keeps the chosen tone')
  const storedVolume = await page.evaluate(() => JSON.parse(localStorage.getItem('dsh-free-chatwindow.overlay.prefs.v1') || '{}').volume)
  assert.equal(storedVolume, 42, 'enabled chime keeps the chosen volume')
  assert.match(await page.textContent('#soundHint'), /三连音/, 'hint names the chosen tone once sound is enabled')
  assert.equal(await page.textContent('#previewLabel'), '试听 · 三连音')
  const startsBeforePreview = await page.evaluate(() => window.__ov.audioStarts)
  await page.click('#previewBtn')
  await waitFor(async () => (await page.evaluate(() => window.__ov.audioStarts)) > startsBeforePreview, 1500, 'preview audio scheduled')
  await page.click('#navBack')
  await page.waitForSelector('#chatView:not([hidden])')

  // ---- light theme: the same action button flips to an ink circle with a light glyph ----
  await page.fill('#input', '浅色按钮检查')
  await waitFor(async () => (await page.evaluate(() => getComputedStyle(document.getElementById('sendBtn')).backgroundColor)) === 'rgb(29, 29, 31)', 1500, 'light theme active action background')
  const lightAction = await page.evaluate(() => {
    const button = document.getElementById('sendBtn')
    const style = getComputedStyle(button)
    return {
      background: style.backgroundColor,
      color: style.color,
      image: style.backgroundImage,
      width: button.getBoundingClientRect().width,
      height: button.getBoundingClientRect().height,
    }
  })
  assert.equal(lightAction.background, 'rgb(29, 29, 31)', '月之亮面 active action is an ink circle')
  assert.equal(lightAction.color, 'rgb(245, 245, 247)', 'light theme arrow flips to a near-white glyph')
  assert.equal(lightAction.image, 'none')
  assert.equal(lightAction.width, 32)
  assert.equal(lightAction.height, 32)
  await page.fill('#input', '')

  // ---- second reply: the chime actually fires when a new body arrives ----
  const startsBeforeReply = await page.evaluate(() => window.__ov.audioStarts)
  await page.fill('#input', '再测一次收纳动效')
  await page.click('#sendBtn')
  await page.waitForSelector('.fcw-thinking', { timeout: 2500 })
  await page.waitForFunction(() => document.body.innerText.includes('收到：再测一次收纳动效') && document.body.innerText.includes('已完成。'), null, { timeout: 5000 })
  await waitFor(async () => (await page.textContent('#subtitle')).trim() === '在线', 4000, 'second reply finished before stopping')
  await waitFor(async () => (await page.evaluate(() => window.__ov.audioStarts)) > startsBeforeReply, 2000, 'reply chime fired')

  // ---- stop generation ----
  await page.fill('#input', '测试停止生成')
  await page.click('#sendBtn')
  await page.waitForSelector('.fcw-thinking', { timeout: 2500 })
  await waitFor(async () => await page.evaluate(() => document.getElementById('sendBtn').classList.contains('is-stop')), 1500, 'action button in stop mode')
  await page.click('#sendBtn')
  await waitFor(async () => commands.some((c) => c.kind === 'stop' && c.sessionId === 's-chat'), 2000, 'stop command')
  await page.waitForFunction(() => !document.querySelector('.fcw-thinking') && document.body.innerText.includes('已停止。'), null, { timeout: 3000 })
  await waitFor(async () => await page.evaluate(() => !document.getElementById('sendBtn').classList.contains('is-stop')), 1500, 'action button back in send mode')
  const afterStop = await page.evaluate(() => {
    const button = document.getElementById('sendBtn')
    return {
      stopMode: button.classList.contains('is-stop'),
      action: button.dataset.action,
      label: button.getAttribute('aria-label'),
      disabled: button.disabled,
      separateStopExists: !!document.getElementById('stopBtn'),
    }
  })
  assert.equal(afterStop.stopMode, false)
  assert.equal(afterStop.action, 'send')
  assert.equal(afterStop.label, '发送消息')
  assert.equal(afterStop.disabled, true, 'empty draft disables send after stop')
  assert.equal(afterStop.separateStopExists, false)

  // ---- collapse while thinking: spinning ring, completion badge, expand clears ----
  await page.fill('#input', '收纳动效复测')
  await page.click('#sendBtn')
  await page.waitForSelector('.fcw-thinking', { timeout: 2500 })
  await page.click('#collapseBtn')
  await page.waitForSelector('#launcher:not([hidden])')
  await waitFor(async () => await page.evaluate(() => document.getElementById('launcher').classList.contains('is-busy')), 2000, 'launcher busy')
  const busyStyle = await page.evaluate(() => {
    const ring = document.querySelector('.fcw-launcher-ring')
    const style = getComputedStyle(ring)
    return { opacity: style.opacity, animation: style.animationName }
  })
  assert.equal(busyStyle.opacity, '1')
  assert.equal(busyStyle.animation, 'fcw-spin')
  await page.waitForFunction(() => document.getElementById('launcher').classList.contains('is-done'), null, { timeout: 6000 })
  await sleep(650)
  const doneStyle = await page.evaluate(() => {
    const badge = document.querySelector('.fcw-launcher-badge')
    const burst = document.querySelector('.fcw-launcher-burst')
    return {
      badgeOpacity: getComputedStyle(badge).opacity,
      badgeAnimation: getComputedStyle(badge).animationName,
      burstAnimation: getComputedStyle(burst).animationName,
      label: document.getElementById('launcher').getAttribute('aria-label'),
    }
  })
  assert.equal(doneStyle.badgeOpacity, '1')
  assert.equal(doneStyle.badgeAnimation, 'fcw-badge-pop')
  assert.equal(doneStyle.burstAnimation, 'fcw-burst')
  assert.match(doneStyle.label, /任务已完成/)

  // Status markers stay on the inward-facing half while peeking off an edge.
  const sideGeometry = await page.evaluate(() => {
    const launcherEl = document.getElementById('launcher')
    const badge = document.querySelector('.fcw-launcher-badge')
    const originalSide = launcherEl.getAttribute('data-side')
    launcherEl.style.cssText = 'position:fixed;left:0;top:0;right:auto;bottom:auto;width:56px;height:56px;'
    const geometry = {}
    for (const sideName of ['right', 'left']) {
      launcherEl.setAttribute('data-side', sideName)
      const lb = launcherEl.getBoundingClientRect()
      const bb = badge.getBoundingClientRect()
      geometry[sideName] = { left: bb.left - lb.left, right: bb.right - lb.left, width: lb.width }
    }
    launcherEl.style.cssText = ''
    launcherEl.setAttribute('data-side', originalSide || 'right')
    return geometry
  })
  assert.ok(sideGeometry.right.left >= 0 && sideGeometry.right.right <= 30, 'badge visible on the right docked bubble')
  assert.ok(sideGeometry.left.left >= 26 && sideGeometry.left.right <= 56, 'badge visible on the left docked bubble')
  await page.evaluate(() => window.__ov.setSide('left'))
  assert.equal(await page.getAttribute('#launcher', 'data-side'), 'left', 'docking side reaches the renderer')
  await page.evaluate(() => window.__ov.setSide('right'))

  // Clicking the bubble expands the chat and clears the completion badge.
  await page.click('#launcher')
  await page.waitForSelector('#win:not([hidden])')
  const afterExpand = await page.evaluate(() => ({
    calls: window.__ov.calls.filter((c) => c[0] === 'bubbleEnd' || c[0] === 'expand' || c[0] === 'collapse'),
    done: document.getElementById('launcher').classList.contains('is-done'),
  }))
  assert.ok(afterExpand.calls.some((c) => c[0] === 'bubbleEnd' && c[1] === false))
  assert.equal(afterExpand.done, false)
  await page.waitForSelector('#chatView:not([hidden])')
  await page.waitForFunction(() => document.body.innerText.includes('收到：收纳动效复测') && document.body.innerText.includes('已完成。'), null, { timeout: 4000 })

  // Collapse again and drag the bubble; drag must not expand.
  await page.click('#collapseBtn')
  await page.waitForSelector('#launcher:not([hidden])')
  const box = await page.locator('#launcher').boundingBox()
  const cx = box.x + box.width / 2
  const cy = box.y + box.height / 2
  await page.mouse.move(cx, cy)
  await page.mouse.down()
  await page.mouse.move(cx + 40, cy - 20, { steps: 6 })
  await page.mouse.up()
  await sleep(150)
  const dragCalls = await page.evaluate(() => window.__ov.calls.filter((c) => c[0].startsWith('bubble')))
  assert.ok(dragCalls.some((c) => c[0] === 'bubbleStart'))
  assert.ok(dragCalls.some((c) => c[0] === 'bubbleMove'))
  assert.ok(dragCalls.some((c) => c[0] === 'bubbleEnd' && c[1] === true), 'a dragged bubble does not count as a click')
  assert.equal(await page.isVisible('#launcher'), true, 'dragging keeps the bubble collapsed')

  // Resize handle forwards native resize messages.
  await page.evaluate(() => window.fcwOverlay.expand())
  await page.waitForSelector('#win:not([hidden])')
  const resizeBox = await page.locator('#resize').boundingBox()
  await page.mouse.move(resizeBox.x + resizeBox.width / 2, resizeBox.y + resizeBox.height / 2)
  await page.mouse.down()
  await page.mouse.move(resizeBox.x + 30, resizeBox.y + 20, { steps: 4 })
  await page.mouse.up()
  const resizeCalls = await page.evaluate(() => window.__ov.calls.filter((c) => c[0].startsWith('resize')))
  assert.ok(resizeCalls.some((c) => c[0] === 'resizeStart'))
  assert.ok(resizeCalls.some((c) => c[0] === 'resizeMove'))
  assert.ok(resizeCalls.some((c) => c[0] === 'resizeEnd'))
  const audioStartsBeforeReload = await page.evaluate(() => window.__ov.audioStarts)
  assert.ok(audioStartsBeforeReload > 0, 'reply/preview chimes were scheduled')

  // ---- reload: contacts, icons and the sound switch persist ----
  await page.reload({ waitUntil: 'load' })
  await page.waitForSelector('#win:not([hidden])', { timeout: 4000 })
  await page.waitForSelector('#homeView:not([hidden])', { timeout: 4000 })
  await waitFor(async () => (await page.locator('#homeList .fcw-contact').count()) === 2, 4000, 'home rows after reload')
  const persistedTheme = await page.evaluate(() => ({
    attr: document.documentElement.dataset.theme,
    stored: localStorage.getItem('dsh-free-chatwindow.overlay.theme.v1'),
    base: getComputedStyle(document.documentElement).getPropertyValue('--fcw-base').trim(),
  }))
  assert.equal(persistedTheme.attr, 'moon-light', 'selected theme survives reload')
  assert.equal(persistedTheme.stored, 'moon-light')
  assert.equal(persistedTheme.base, '#f5f5f7', 'light palette applied before first paint after reload')
  const persisted = await page.evaluate(() => JSON.parse(localStorage.getItem('dsh-free-chatwindow.overlay.contacts.v1') || '[]'))
  assert.equal(persisted.length, 2)
  assert.equal(persisted.find((c) => c.sessionId === 's-chat').icon, 'idea')
  assert.equal(persisted.find((c) => c.sessionId === 's-code').icon, 'music')
  const persistedAvatar = await page.evaluate(() => {
    const node = document.querySelector('#homeList .fcw-contact[data-session-id="s-chat"] .fcw-contact-av-btn .fcw-preset-avatar')
    const style = getComputedStyle(node)
    const accent = node.querySelector('.av-accent')
    return {
      icon: node.dataset.icon,
      color: style.color,
      background: style.backgroundColor,
      image: style.backgroundImage,
      accent: accent ? getComputedStyle(accent).stroke : '',
    }
  })
  assert.equal(persistedAvatar.icon, 'idea', 'idea preset restored after reload')
  assert.equal(persistedAvatar.color, 'rgb(29, 29, 31)', 'light theme ink restored for badges')
  assert.equal(persistedAvatar.background, 'rgb(242, 242, 244)', 'light theme graphite-equivalent pearl disc restored')
  assert.ok(persistedAvatar.accent.length > 0)
  assert.notEqual(persistedAvatar.accent, persistedAvatar.color, 'light theme accent layer restored')
  assert.equal(persistedAvatar.image, 'none', 'restored badge stays flat')
  await page.click('#settingsBtn')
  await page.waitForSelector('#settings:not([hidden])')
  assert.equal(await page.getAttribute('#soundSwitch', 'aria-checked'), 'true', 'sound setting restored after reload')
  assert.equal(await page.getAttribute('#soundGrid .fcw-sound-choice.is-selected', 'data-sound'), 'tri-tone', 'chosen tone restored after reload')
  assert.equal(await page.textContent('#previewLabel'), '试听 · 三连音')
  assert.equal(await page.inputValue('#soundVolumeRange'), '42', 'chosen volume restored after reload')
  assert.equal(await page.textContent('#soundVolumeValue'), '42')
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('dsh-free-chatwindow.overlay.prefs.v1') || '{}').volume), 42)
  assert.equal(await page.getAttribute('#themeGrid .fcw-theme-choice.is-selected', 'data-theme'), 'moon-light', 'theme choice restored after reload')

  // ---- typography: default Claude, DSH original, premium CJK choices, scale ----
  const defaultType = await page.evaluate(() => ({
    choices: Array.from(document.querySelectorAll('#fontGrid .fcw-font-choice')).map((node) => ({
      key: node.dataset.font,
      name: node.querySelector('.fcw-font-name').textContent,
      selected: node.classList.contains('is-selected'),
      checked: node.getAttribute('aria-checked'),
    })),
    slider: document.getElementById('fontSizeRange').value,
    label: document.getElementById('fontSizeValue').textContent,
    meta: document.getElementById('typePreviewMeta').textContent,
    scale: getComputedStyle(document.documentElement).getPropertyValue('--fcw-ui-scale').trim(),
    header: {
      height: document.getElementById('head').getBoundingClientRect().height,
      titleSize: getComputedStyle(document.getElementById('title')).fontSize,
    },
  }))
  assert.deepEqual(defaultType.choices.map((item) => item.key), ['claude', 'dsh', 'noto-serif', 'lxgw-wenkai', 'noto-sans'])
  assert.ok(defaultType.choices.find((item) => item.key === 'dsh').name.includes('DSH 原始'), 'DSH original font remains selectable')
  assert.equal(defaultType.choices.find((item) => item.key === 'claude').selected, true, 'Claude is selected by default')
  assert.equal(defaultType.slider, '13.5')
  assert.equal(defaultType.label, '13.5')
  assert.match(defaultType.meta, /13\.5 PX/)
  assert.equal(defaultType.scale, '1')
  assert.ok(defaultType.header.height >= 28 && defaultType.header.height <= 34)

  await page.click('#fontGrid .fcw-font-choice[data-font="dsh"]')
  await page.waitForFunction(() => document.documentElement.dataset.font === 'dsh')
  const dshFont = await page.evaluate(() => ({
    dataFont: document.documentElement.dataset.font,
    stack: getComputedStyle(document.documentElement).getPropertyValue('--fcw-font-ui').trim(),
    stored: JSON.parse(localStorage.getItem('dsh-free-chatwindow.overlay.typography.v1') || '{}'),
  }))
  assert.equal(dshFont.dataFont, 'dsh')
  assert.match(dshFont.stack, /Segoe UI/, 'DSH original keeps the exact system sans-serif stack')
  assert.equal(dshFont.stored.font, 'dsh')
  await page.click('#fontGrid .fcw-font-choice[data-font="noto-serif"]')
  await page.waitForFunction(() => document.documentElement.dataset.font === 'noto-serif')
  await fontLoaded(page, 'FCW Serif', 20000)
  const serifFont = await page.evaluate(() => ({
    dataFont: document.documentElement.dataset.font,
    stack: getComputedStyle(document.documentElement).getPropertyValue('--fcw-font-ui').trim(),
    preview: getComputedStyle(document.querySelector('.fcw-type-preview-body')).fontFamily,
    stored: JSON.parse(localStorage.getItem('dsh-free-chatwindow.overlay.typography.v1') || '{}'),
  }))
  assert.equal(serifFont.dataFont, 'noto-serif')
  assert.match(serifFont.stack, /FCW Serif/)
  assert.match(serifFont.preview, /FCW Serif/)
  assert.equal(serifFont.stored.font, 'noto-serif')

  const beforeScale = await page.evaluate(() => ({
    desc: getComputedStyle(document.querySelector('#settings .fcw-setting-desc')).fontSize,
    title: getComputedStyle(document.getElementById('title')).fontSize,
    headerHeight: document.getElementById('head').getBoundingClientRect().height,
  }))
  await page.locator('#fontSizeRange').evaluate((input) => {
    input.value = '15.5'
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await waitFor(async () => await page.textContent('#fontSizeValue') === '15.5', 2000, 'font size readout 15.5')
  const scaled = await page.evaluate(() => ({
    stored: JSON.parse(localStorage.getItem('dsh-free-chatwindow.overlay.typography.v1') || '{}'),
    scale: Number(getComputedStyle(document.documentElement).getPropertyValue('--fcw-ui-scale')),
    desc: getComputedStyle(document.querySelector('#settings .fcw-setting-desc')).fontSize,
    title: getComputedStyle(document.getElementById('title')).fontSize,
    headerHeight: document.getElementById('head').getBoundingClientRect().height,
    slider: document.getElementById('fontSizeRange').value,
    meta: document.getElementById('typePreviewMeta').textContent,
    previewMetaText: document.querySelector('.fcw-type-preview-body').textContent,
    readout: document.getElementById('fontSizeValue').textContent,
  }))
  assert.equal(scaled.stored.size, 15.5)
  assert.equal(scaled.stored.font, 'noto-serif')
  assert.ok(scaled.scale > 1.14 && scaled.scale < 1.16, 'scale is relative to the 13.5px baseline')
  assert.ok(parseFloat(scaled.desc) > parseFloat(beforeScale.desc) + 0.5, 'settings copy scales with the chosen size')
  assert.match(scaled.meta, /15\.5 PX/)
  assert.ok(scaled.previewMetaText.includes('Let me not to the marriage of true minds'), 'English sonnet remains in the live preview')
  assert.equal(scaled.slider, '15.5')
  assert.equal(scaled.readout, '15.5')
  assert.equal(scaled.title, beforeScale.title, 'the compact 32px chrome title stays fixed')
  assert.ok(scaled.headerHeight >= 28 && scaled.headerHeight <= 34, 'font scaling never breaks the 32px header')
  await page.click('#fontSizeMinus')
  await page.waitForFunction(() => document.getElementById('fontSizeValue').textContent === '15.0')
  await page.click('#fontSizePlus')
  await page.waitForFunction(() => document.getElementById('fontSizeValue').textContent === '15.5')
  await page.locator('#fontSizeRange').evaluate((input) => {
    input.value = '18'
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await waitFor(async () => await page.textContent('#fontSizeValue') === '16.5', 2000, 'font size clamps to 16.5')
  await page.locator('#fontSizeRange').evaluate((input) => {
    input.value = '15.5'
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await waitFor(async () => await page.textContent('#fontSizeValue') === '15.5', 2000, 'font size restored to 15.5')

  // Second reload: typography choices survive and are applied before first paint.
  await page.reload({ waitUntil: 'load' })
  await page.waitForSelector('#win:not([hidden])', { timeout: 4000 })
  await page.waitForSelector('#homeView:not([hidden])', { timeout: 4000 })
  await waitFor(async () => (await page.locator('#homeList .fcw-contact').count()) === 2, 4000, 'home rows after typography reload')
  const persistedType = await page.evaluate(() => ({
    attr: document.documentElement.dataset.font,
    scale: Number(getComputedStyle(document.documentElement).getPropertyValue('--fcw-ui-scale')),
    stored: JSON.parse(localStorage.getItem('dsh-free-chatwindow.overlay.typography.v1') || '{}'),
    stack: getComputedStyle(document.body).fontFamily,
    headerHeight: document.getElementById('head').getBoundingClientRect().height,
  }))
  assert.equal(persistedType.attr, 'noto-serif', 'chosen font survives reload')
  assert.ok(persistedType.scale > 1.14 && persistedType.scale < 1.16, 'chosen size survives reload')
  assert.equal(persistedType.stored.font, 'noto-serif')
  assert.equal(persistedType.stored.size, 15.5)
  assert.match(persistedType.stack, /FCW Serif/)
  assert.ok(persistedType.headerHeight >= 28 && persistedType.headerHeight <= 34)
  await fontLoaded(page, 'FCW Serif', 20000)
  await page.click('#settingsBtn')
  await page.waitForSelector('#settings:not([hidden])')
  assert.equal(await page.locator('#fontGrid .fcw-font-choice.is-selected').getAttribute('data-font'), 'noto-serif', 'font choice restored in settings')
  assert.equal(await page.inputValue('#fontSizeRange'), '15.5')
  assert.equal(await page.textContent('#fontSizeValue'), '15.5')
  await page.click('#quitBtn')
  assert.equal(await page.evaluate(() => window.__ov.calls.some((c) => c[0] === 'quit')), true)

  if (pageErrors.length) throw new Error('page errors:\n' + pageErrors.join('\n'))
  if (consoleErrors.length) console.log('console errors (non-fatal):\n' + consoleErrors.join('\n'))
  console.log('overlay browser test passed:', {
    contacts: persisted.length,
    commands: commands.map((c) => c.kind + (c.text ? ':' + c.text : '')).slice(0, 20),
    soundDefault: false,
    audioStarts: audioStartsBeforeReload,
    busyStyle,
    doneLabel: doneStyle.label,
    badgeVisibility: sideGeometry,
    dragCalls: dragCalls.length,
    resizeCalls: resizeCalls.length,
  })

  await browser.close()
  try { pageEvents.destroy() } catch (error) { /* ignore */ }
  process.exit(0)
}

main().catch((error) => {
  console.error('OVERLAY BROWSER TEST FAILED', error)
  process.exit(1)
})
