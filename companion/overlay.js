(function () {
  'use strict'

  const boot = window.__FCW_OVERLAY__ || {}
  const base = boot.base || window.location.origin
  const token = boot.token || ''
  const overlay = window.fcwOverlay || null
  const SOUND_KEY = 'dsh-free-chatwindow.overlay.prefs.v1'
  const CONTACTS_KEY = 'dsh-free-chatwindow.overlay.contacts.v1'
  const THEME_KEY = 'dsh-free-chatwindow.overlay.theme.v1'
  const TYPO_KEY = 'dsh-free-chatwindow.overlay.typography.v1'
  const AI_AVATAR_KEY = 'dsh-free-chatwindow.overlay.ai-avatar.v1'
  const MAX_AVATAR_CHARS = 200000
  const AVATAR_DATA_PREFIX = /^data:image\/(?:png|jpeg|webp|gif);base64,/i
  const AVATAR_FILE_TYPE = /^image\/(?:png|jpeg|webp|gif)$/i
  const SOUND_PRESETS = [
    { id: 'soft-chime', name: '轻铃', en: 'Soft Ding', note: '单声轻铃 · 干净手机感' },
    { id: 'tri-tone', name: '三连音', en: 'Three-Note', note: '三音上行 · 经典短信感' },
    { id: 'sms-ping', name: '短讯', en: 'SMS Ping', note: '两声轻 ping · 短促' },
    { id: 'glass', name: '玻璃', en: 'Glass', note: '单声玻璃 ting · 清透' },
    { id: 'bubble', name: '气泡', en: 'Bubble', note: '柔和气泡 pop · 低不扰人' },
    { id: 'paper-brush', name: '纸页', en: 'Paper Touch', note: '轻刷纸面 · 极简不抢戏' },
  ]
  const DEFAULT_SOUND = 'soft-chime'
  const SOUND_DEFAULT_VOLUME = 60
  const SOUND_WAVE_GLYPH = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M5 10v4"/><path d="M9.7 6.5v11"/><path d="M14.3 9v6"/><path d="M19 7v10"/></svg>'
  const FONT_MIN = 12
  const FONT_MAX = 16.5
  const FONT_DEFAULT = 13.5
  const clientId = 'ov-' + Math.random().toString(36).slice(2) + Date.now().toString(36)

  /* Colour themes, named after records and stages. Each entry carries a tiny
     preview swatch; the actual palette lives in overlay.css. */
  const THEMES = [
    {
      key: 'moon-dark', name: '月之暗面', sub: 'THE DARK SIDE',
      hint: 'Pink Floyd · The Dark Side of the Moon',
      base: '#000000', bg: '#1c1c1e', accent: '#2f5bff', border: 'rgba(255,255,255,.16)',
    },
    {
      key: 'moon-light', name: '月之亮面', sub: 'THE BRIGHT SIDE',
      hint: '月之暗面的白昼镜像',
      base: '#f5f5f7', bg: '#ffffff', accent: '#0071e3', border: 'rgba(0,0,0,.14)',
      light: true,
    },
    {
      key: 'violet-night', name: '紫雨', sub: 'PURPLE RAIN',
      hint: 'Prince · Purple Rain',
      base: '#05030a', bg: '#151221', accent: '#bf5af2', border: 'rgba(255,255,255,.16)',
    },
    {
      key: 'emerald-aurora', name: '翡翠绿洲', sub: 'EMERALD OASIS',
      hint: 'Oasis · 绿洲乐队',
      base: '#000806', bg: '#0c1512', accent: '#30d158', border: 'rgba(255,255,255,.16)',
    },
    {
      key: 'gilded-dusk', name: '加州旅馆', sub: 'HOTEL CALIFORNIA',
      hint: 'Eagles · Hotel California',
      base: '#0a0503', bg: '#1a100b', accent: '#ff9f0a', border: 'rgba(255,255,255,.16)',
    },
    {
      key: 'crimson-dawn', name: '绯红之王', sub: 'KING CRIMSON',
      hint: 'King Crimson · 前卫摇滚',
      base: '#0b0305', bg: '#1c0e13', accent: '#ff375f', border: 'rgba(255,255,255,.16)',
    },
    {
      key: 'sakura-bloom', name: '樱吹雪', sub: 'SAKURA ROCK',
      hint: 'CHERRYBLOSSOM · 桜ロック',
      base: '#f8f2ed', bg: '#fffdfb', accent: '#ad3a61', border: 'rgba(0,0,0,.14)',
      light: true,
    },
    {
      key: 'twinstar-night', name: '星之彩', sub: 'STARMAN',
      hint: 'Gemini 娘 · David Bowie · Starman',
      base: '#090b18', bg: '#10142a', accent: '#6a5de6', border: 'rgba(255,255,255,.16)',
    },
    {
      key: 'clay-folk', name: '大小姐', sub: 'MY LADY',
      hint: 'Claude · Ivory, Clay & Warm Paper',
      base: '#faf9f5', bg: '#f5f4ed', accent: '#d97757', border: 'rgba(20,20,19,.12)',
      light: true,
    },
  ]
  const LEGACY_THEME_ALIASES = { 'abyssal-echo': 'clay-folk' }

  function resolveThemeKey(key) {
    const mapped = LEGACY_THEME_ALIASES[key] || key
    return THEMES.some((theme) => theme.key === mapped) ? mapped : ''
  }

  /* Interface typefaces. The Claude serif is the default and is embedded as
     one WOFF2; the other three custom families are unicode-range chunk sets
     registered through FontFace from the bundled font manifest. */
  const FONTS = [
    {
      key: 'claude', label: 'Claude 衬线', note: 'Anthropic Serif · 离线内置',
      tag: '默认', sample: 'Aa 文', family: 'FCW Claude', featured: true,
    },
    {
      key: 'dsh', label: 'DSH 原始', note: '保留 DSH 原始系统无衬线', sample: 'Aa 文',
    },
    {
      key: 'noto-serif', label: '思源宋体', note: 'Noto Serif SC · 现代宋体', sample: 'Aa 文',
      family: 'FCW Serif',
    },
    {
      key: 'lxgw-wenkai', label: '霞鹜文楷', note: 'LXGW WenKai · 手写楷意', sample: 'Aa 文',
      family: 'FCW WenKai',
    },
    {
      key: 'noto-sans', label: '思源黑体', note: 'Noto Sans SC · 人文无衬线', sample: 'Aa 文',
      family: 'FCW Sans',
    },
  ]

  const CHAT_GLYPH_SMALL = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5.1 4.6h13.8a3.1 3.1 0 0 1 3.1 3.1v7.5a3.1 3.1 0 0 1-3.1 3.1h-4.9L9.1 21v-2.7H5.1A3.1 3.1 0 0 1 2 15.2V7.7a3.1 3.1 0 0 1 3.1-3.1Z" fill="currentColor"/><circle cx="8.3" cy="11.5" r="1.35" fill="var(--fcw-accent-deep)"/><circle cx="12" cy="11.5" r="1.35" fill="var(--fcw-accent-deep)"/><circle cx="15.7" cy="11.5" r="1.35" fill="var(--fcw-accent-deep)"/></svg>'
  const CHAT_OUTLINE = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.2 5.2h13.6a2.9 2.9 0 0 1 2.9 2.9v7a2.9 2.9 0 0 1-2.9 2.9h-5.2L9.2 21v-3H5.2a2.9 2.9 0 0 1-2.9-2.9v-7a2.9 2.9 0 0 1 2.9-2.9Z"/><circle cx="8.3" cy="11.6" r="0.9" fill="currentColor" stroke="none"/><circle cx="12" cy="11.6" r="0.9" fill="currentColor" stroke="none"/><circle cx="15.7" cy="11.6" r="0.9" fill="currentColor" stroke="none"/></svg>'
  const PIN_GLYPH = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4h6l-1 6 3 3v2H7v-2l3-3-1-6Z"/><path d="M12 15v6"/></svg>'
  const MORE_GLYPH = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5.5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="18.5" cy="12" r="1.5"/></svg>'
  /* Official DeepSeek Harness whale mark (same silhouette as DSH's FishLogo). */
  const WHALE_GLYPH_SMALL = '<svg width="20" height="14.72" viewBox="0 0 23.16 17.04" fill="none" aria-hidden="true"><path d="M22.9168 1.43018C22.6713 1.31018 22.5658 1.53918 22.4223 1.65519C22.3733 1.69269 22.3318 1.74169 22.2903 1.78669C21.9317 2.1697 21.5127 2.42121 20.9657 2.39121C20.1657 2.34621 19.4827 2.59771 18.8787 3.20973C18.7502 2.45521 18.3236 2.0047 17.6746 1.71569C17.3351 1.56568 16.9916 1.41518 16.7536 1.08867C16.5876 0.856163 16.5421 0.597155 16.4591 0.341647C16.4061 0.187643 16.3536 0.0301382 16.1761 0.00363739C15.9836 -0.0263635 15.9081 0.135141 15.8326 0.270145C15.5306 0.822162 15.4136 1.43018 15.4251 2.0462C15.4516 3.43174 16.0366 4.53527 17.1991 5.3203C17.3311 5.4103 17.3651 5.5003 17.3236 5.63181C17.2441 5.90231 17.1501 6.16482 17.0671 6.43533C17.0141 6.60784 16.9351 6.64584 16.7501 6.57033C16.1121 6.30383 15.5611 5.90931 15.074 5.4328C14.2475 4.63328 13.5 3.75075 12.568 3.05973C12.349 2.89822 12.13 2.74822 11.9034 2.60522C10.9524 1.68169 12.028 0.923165 12.277 0.833162C12.5375 0.739159 12.3675 0.41615 11.5259 0.42015C10.6844 0.42365 9.91439 0.705658 8.93286 1.08117C8.78935 1.13767 8.63835 1.17867 8.48384 1.21267C7.59332 1.04367 6.66829 1.00617 5.70226 1.11517C3.88321 1.31768 2.43016 2.1777 1.36213 3.64575C0.0790928 5.4103 -0.222916 7.41536 0.146595 9.50642C0.535106 11.7105 1.66014 13.535 3.38869 14.9616C5.18125 16.4406 7.24581 17.1657 9.60138 17.0266C11.0319 16.9441 12.6245 16.7526 14.421 15.2321C14.874 15.4576 15.3496 15.5476 16.1381 15.6151C16.7456 15.6716 17.3306 15.5851 17.7836 15.4911C18.4931 15.3411 18.4441 14.6841 18.1876 14.5636C16.1081 13.595 16.5646 13.9891 16.1496 13.67C17.2061 12.42 18.8202 10.1979 19.3182 7.17235C19.3672 6.83834 19.4297 6.36783 19.4222 6.09732C19.4182 5.93231 19.4562 5.86831 19.6447 5.84931C20.1657 5.78931 20.6712 5.64681 21.1357 5.3913C22.4833 4.65528 23.0268 3.44624 23.1548 1.9972C23.1738 1.77569 23.1508 1.54668 22.9168 1.43018ZM11.1749 14.4736C9.15936 12.889 8.18184 12.3675 7.77832 12.39C7.40081 12.4125 7.46881 12.8445 7.55182 13.126C7.63882 13.404 7.75182 13.5955 7.91033 13.8396C8.01983 14.0011 8.09533 14.2411 7.80083 14.4216C7.15181 14.8231 6.02327 14.2866 5.97027 14.2601C4.65673 13.4865 3.5587 12.4655 2.78467 11.069C2.03715 9.72493 1.60314 8.28289 1.53164 6.74384C1.51264 6.37233 1.62214 6.24082 1.99215 6.17332C2.47916 6.08332 2.98118 6.06432 3.46769 6.13582C5.52476 6.43633 7.27581 7.35586 8.74385 8.8129C9.58188 9.64243 10.2159 10.634 10.8689 11.6025C11.5634 12.631 12.3105 13.611 13.262 14.4146C13.598 14.6961 13.866 14.9101 14.1225 15.0681C13.349 15.1546 12.058 15.1731 11.1749 14.4746L11.1749 14.4736ZM12.141 8.25988C12.141 8.09488 12.273 7.96338 12.439 7.96338C12.4765 7.96338 12.5105 7.97088 12.541 7.98188C12.5825 7.99688 12.6205 8.01938 12.6505 8.05338C12.7035 8.10588 12.7335 8.18088 12.7335 8.25988C12.7335 8.42489 12.6015 8.55639 12.4355 8.55639C12.2695 8.55639 12.141 8.42489 12.141 8.25988ZM15.1415 9.79893C14.949 9.87793 14.7565 9.94544 14.5715 9.95294C14.2845 9.96794 13.9715 9.85143 13.8015 9.70893C13.5375 9.48742 13.3485 9.36342 13.2695 8.97691C13.2355 8.8119 13.2545 8.55639 13.2845 8.40989C13.3525 8.09438 13.277 7.89187 13.0545 7.70787C12.8735 7.55786 12.643 7.51636 12.39 7.51636C12.2955 7.51636 12.209 7.47486 12.1445 7.44136C12.039 7.38886 11.9519 7.25735 12.035 7.09585C12.0615 7.04335 12.19 6.91584 12.22 6.89334C12.5635 6.69784 12.9595 6.76184 13.326 6.90834C13.6655 7.04735 13.9225 7.30236 14.292 7.66287C14.6695 8.09838 14.7375 8.21838 14.9525 8.54539C15.1225 8.8009 15.277 9.06341 15.3831 9.36392C15.4471 9.55142 15.3641 9.70493 15.1415 9.79893Z" fill="currentColor"/></svg>'
  const WHALE_GLYPH_EMPTY = WHALE_GLYPH_SMALL.replace('width="20" height="14.72"', 'width="28" height="20.6"')
  const WHALE_GLYPH_LAUNCHER = WHALE_GLYPH_SMALL.replace('width="20" height="14.72"', 'width="24" height="17.66"')

  /* Preset chat icons: a self-drawn set on a 24px grid, 1.8px round strokes.
     Each glyph has a primary layer and a lighter accent layer; both inherit
     the current theme, so the same silhouette stays legible in every palette. */
  const ICON_PRESETS = [
    {
      key: 'chat', label: '聊天',
      body: '<g class="av-primary"><path d="M5 5.3h14a2.7 2.7 0 0 1 2.7 2.7v6.4a2.7 2.7 0 0 1-2.7 2.7h-4.5L9.8 20.4v-3.3H5a2.7 2.7 0 0 1-2.7-2.7V8A2.7 2.7 0 0 1 5 5.3Z"/></g><g class="av-accent"><path d="M7.2 9.9h9.6"/><path d="M7.2 13.2h5.8"/></g>',
    },
    {
      key: 'tools', label: '工具',
      body: '<g class="av-primary"><path d="M14.7 5.6a4.4 4.4 0 0 0-5.5 5.5l-4.8 4.8a2 2 0 1 0 2.8 2.8l4.8-4.8a4.4 4.4 0 0 0 5.5-5.5l-2.6 2.6-2.4-2.4 2.2-3Z"/></g><g class="av-accent"><circle cx="6.5" cy="17.5" r=".85" fill="currentColor" stroke="none"/></g>',
    },
    {
      key: 'paint', label: '绘画',
      body: '<g class="av-primary"><path d="M12 3.2c4.8 0 8.5 3.2 8.5 7.2 0 3.3-2.5 5.3-5.5 5.3h-1.3c-1.1 0-2 .9-2 2 0 .6.2 1 .5 1.4.3.4.5.8.5 1.3 0 .9-.7 1.6-1.7 1.6-4.6 0-8.4-4-8.4-9C2.6 7.2 6.5 3.2 12 3.2Z"/></g><g class="av-accent"><circle cx="7.8" cy="10.4" r=".82" fill="currentColor" stroke="none"/><circle cx="11.3" cy="7.5" r=".82" fill="currentColor" stroke="none"/><circle cx="15.6" cy="8.9" r=".82" fill="currentColor" stroke="none"/><circle cx="17" cy="12.8" r=".82" fill="currentColor" stroke="none"/></g>',
    },
    {
      key: 'code', label: '代码',
      body: '<g class="av-primary"><path d="M8.6 7.6 4.2 12l4.4 4.4"/><path d="M15.4 7.6 19.8 12l-4.4 4.4"/></g><g class="av-accent"><path d="M13.4 5.4 10.6 18.6"/></g>',
    },
    {
      key: 'write', label: '写作',
      body: '<g class="av-primary"><path d="M4.6 19.1l3.8-.9 10-10a2.1 2.1 0 0 0-3-3l-10 10-.8 3.9Z"/><path d="M13.6 6.9l3.4 3.4"/></g><g class="av-accent"><path d="M4.6 21.2h14.8"/></g>',
    },
    {
      key: 'search', label: '搜索',
      body: '<g class="av-primary"><circle cx="10.8" cy="10.8" r="6.2"/></g><g class="av-accent"><path d="M15.4 15.4 20.3 20.3"/></g>',
    },
    {
      key: 'study', label: '学习',
      body: '<g class="av-primary"><path d="M12 6.7C10.3 5.5 8.2 4.9 5 4.9v12.5c3.2 0 5.3.6 7 1.8 1.7-1.2 3.8-1.8 7-1.8V4.9c-3.2 0-5.3.6-7 1.8Z"/></g><g class="av-accent"><path d="M12 6.7v12.5"/></g>',
    },
    {
      key: 'idea', label: '灵感',
      body: '<g class="av-primary"><path d="M8.4 13.9a5.9 5.9 0 1 1 7.2 0c-.6.5-.9 1.1-.9 2H9.3c0-.9-.3-1.5-.9-2Z"/></g><g class="av-accent"><path d="M9.7 18.1h4.6"/><path d="M10.5 20.6h3"/></g>',
    },
    {
      key: 'game', label: '游戏',
      body: '<g class="av-primary"><path d="M8.1 8.5h7.8a4.3 4.3 0 0 1 4.2 3.4l.8 4a2.3 2.3 0 0 1-4.2 1.9l-1.8-2.2H9.1l-1.8 2.2a2.3 2.3 0 0 1-4.2-1.9l.8-4A4.3 4.3 0 0 1 8.1 8.5Z"/></g><g class="av-accent"><path d="M7.8 11v2.9"/><path d="M6.35 12.45h2.9"/><circle cx="16" cy="11.7" r=".78" fill="currentColor" stroke="none"/><circle cx="17.8" cy="13.4" r=".78" fill="currentColor" stroke="none"/></g>',
    },
    {
      key: 'music', label: '音乐',
      body: '<g class="av-primary"><path d="M9 17.8V6.1l9-2v11.7"/></g><g class="av-accent"><ellipse cx="6.8" cy="17.8" rx="2.2" ry="1.8" fill="currentColor" stroke="none"/><ellipse cx="15.8" cy="15.8" rx="2.2" ry="1.8" fill="currentColor" stroke="none"/></g>',
    },
  ]
  const PRESET_MAP = {}
  ICON_PRESETS.forEach((preset) => {
    PRESET_MAP[preset.key] = preset
  })
  const ICON_HINTS = [
    ['paint', /(绘画|画画|绘图|图片|图像|插画|设计|美工|海报|logo|draw|paint|image|design|illustra|art)/i],
    ['code', /(代码|编程|插件|脚本|程序|开发|调试|修复|重构|bug|code|coding|program|plugin|script|develop|typescript|javascript|python|html|css|sql)/i],
    ['tools', /(工具|终端|命令|部署|配置|安装|打包|tool|shell|terminal|deploy|config|install|build)/i],
    ['search', /(搜索|研究|调研|查找|检索|资料|search|research|find|lookup|investigate)/i],
    ['study', /(学习|论文|课程|考试|刷题|知识|复习|study|learn|paper|course|exam|homework)/i],
    ['write', /(写作|文案|文章|报告|文档|笔记|翻译|总结|write|writing|article|report|docs|readme|translate|note)/i],
    ['game', /(游戏|原神|我的世界|minecraft|steam|game|gaming)/i],
    ['music', /(音乐|歌曲|音频|语音|配音|作曲|tts|music|song|audio|voice|podcast)/i],
    ['idea', /(灵感|想法|创意|点子|头脑风暴|idea|brainstorm|inspiration)/i],
  ]

  function guessIcon(title) {
    const text = String(title || '')
    for (let i = 0; i < ICON_HINTS.length; i++) {
      if (ICON_HINTS[i][1].test(text)) return ICON_HINTS[i][0]
    }
    return 'chat'
  }

  const BY_ID = (id) => document.getElementById(id)
  const win = BY_ID('win')
  const launcher = BY_ID('launcher')
  const launcherGlyph = launcher ? launcher.querySelector('.fcw-launcher-glyph') : null
  const navBack = BY_ID('navBack')
  const contactAvatar = BY_ID('contactAvatar')
  const titleEl = BY_ID('title')
  const subtitleEl = BY_ID('subtitle')
  const addBtn = BY_ID('addBtn')
  const settingsBtn = BY_ID('settingsBtn')
  const collapseBtn = BY_ID('collapseBtn')
  const homeView = BY_ID('homeView')
  const homeList = BY_ID('homeList')
  const homeEmpty = BY_ID('homeEmpty')
  const emptyAddBtn = BY_ID('emptyAddBtn')
  const homeToast = BY_ID('homeToast')
  const addView = BY_ID('addView')
  const pickerSearch = BY_ID('pickerSearch')
  const pickerClear = BY_ID('pickerClear')
  const pickerArchiveToggle = BY_ID('pickerArchiveToggle')
  const pickerArchiveCount = BY_ID('pickerArchiveCount')
  const pickerList = BY_ID('pickerList')
  const pickerEmpty = BY_ID('pickerEmpty')
  const pickerEmptySpinner = BY_ID('pickerEmptySpinner')
  const pickerEmptyTitle = BY_ID('pickerEmptyTitle')
  const pickerEmptyHint = BY_ID('pickerEmptyHint')
  const chatView = BY_ID('chatView')
  const messagesEl = BY_ID('messages')
  const composerEl = BY_ID('composer')
  const noticeEl = BY_ID('notice')
  const noticeTextEl = BY_ID('noticeText')
  const noticeClose = BY_ID('noticeClose')
  const effortDeck = BY_ID('effortDeck')
  const effortArc = BY_ID('effortArc')
  const effortSvg = BY_ID('effortSvg')
  const effortTrack = BY_ID('effortTrack')
  const effortFill = BY_ID('effortFill')
  const effortTicks = BY_ID('effortTicks')
  const effortThumb = BY_ID('effortThumb')
  const effortSparkles = BY_ID('effortSparkles')
  const effortToggle = BY_ID('effortToggle')
  const effortOrbitFill = BY_ID('effortOrbitFill')
  const effortValue = BY_ID('effortValue')
  const effortModel = BY_ID('effortModel')
  const inputEl = BY_ID('input')
  const sendBtn = BY_ID('sendBtn')
  const settingsEl = BY_ID('settings')
  const soundSwitch = BY_ID('soundSwitch')
  const soundHint = BY_ID('soundHint')
  const soundGrid = BY_ID('soundGrid')
  const previewBtn = BY_ID('previewBtn')
  const previewLabel = BY_ID('previewLabel')
  const soundVolumeRange = BY_ID('soundVolumeRange')
  const soundVolumeValue = BY_ID('soundVolumeValue')
  const homeSearchBtn = BY_ID('homeSearchBtn')
  const homeSearchWrap = BY_ID('homeSearchWrap')
  const homeSearch = BY_ID('homeSearch')
  const homeSearchClear = BY_ID('homeSearchClear')
  const homeSearchEmpty = BY_ID('homeSearchEmpty')
  const homeSearchEmptyClear = BY_ID('homeSearchEmptyClear')
  const timelineBtn = BY_ID('timelineBtn')
  const timelineSearch = BY_ID('timelineSearch')
  const timelineList = BY_ID('timelineList')
  const timelinePreview = BY_ID('timelinePreview')
  const iconCustomBtn = BY_ID('iconCustomBtn')
  const iconCustomPreview = BY_ID('iconCustomPreview')
  const iconCustomClear = BY_ID('iconCustomClear')
  const contactAvatarFile = BY_ID('contactAvatarFile')
  const aiAvatarPreview = BY_ID('aiAvatarPreview')
  const aiAvatarUploadBtn = BY_ID('aiAvatarUploadBtn')
  const aiAvatarResetBtn = BY_ID('aiAvatarResetBtn')
  const aiAvatarFile = BY_ID('aiAvatarFile')
  const aiAvatarHint = BY_ID('aiAvatarHint')
  const themeGrid = BY_ID('themeGrid')
  const fontGrid = BY_ID('fontGrid')
  const fontSizeRange = BY_ID('fontSizeRange')
  const fontSizeValue = BY_ID('fontSizeValue')
  const fontSizeMinus = BY_ID('fontSizeMinus')
  const fontSizePlus = BY_ID('fontSizePlus')
  const typePreviewMeta = BY_ID('typePreviewMeta')
  const quitBtn = BY_ID('quitBtn')
  const ctxMenu = BY_ID('ctxMenu')
  const ctxPin = BY_ID('ctxPin')
  const ctxPinLabel = BY_ID('ctxPinLabel')
  const ctxIcon = BY_ID('ctxIcon')
  const ctxRemove = BY_ID('ctxRemove')
  const iconPicker = BY_ID('iconPicker')
  const iconGrid = BY_ID('iconGrid')
  const resizeHandle = BY_ID('resize')

  function el(tag, className, text) {
    const node = document.createElement(tag)
    if (className) node.className = className
    if (text !== undefined && text !== null) node.textContent = text
    return node
  }

  function pad2(n) {
    return n < 10 ? '0' + n : '' + n
  }

  function clampNumber(n, min, max) {
    return Math.min(Math.max(n, min), Math.max(min, max))
  }

  function compactText(text) {
    return String(text === undefined || text === null ? '' : text).replace(/\s+/g, ' ').trim()
  }

  /* ---------------------------------------------------------------- */
  /* Preferences (local to the companion window)                       */
  /* ---------------------------------------------------------------- */

  function soundPreset(id) {
    for (let i = 0; i < SOUND_PRESETS.length; i++) {
      if (SOUND_PRESETS[i].id === id) return SOUND_PRESETS[i]
    }
    return SOUND_PRESETS[0]
  }

  function loadSound() {
    try {
      const raw = window.localStorage.getItem(SOUND_KEY)
      if (!raw) return { enabled: false, sound: DEFAULT_SOUND, volume: SOUND_DEFAULT_VOLUME }
      const parsed = JSON.parse(raw)
      const volume = parsed && typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
        ? Math.max(0, Math.min(100, Math.round(parsed.volume)))
        : SOUND_DEFAULT_VOLUME
      return {
        enabled: !!(parsed && parsed.chime === true),
        sound: parsed && typeof parsed.sound === 'string' && SOUND_PRESETS.some((item) => item.id === parsed.sound)
          ? parsed.sound
          : DEFAULT_SOUND,
        volume,
      }
    } catch (error) { return { enabled: false, sound: DEFAULT_SOUND, volume: SOUND_DEFAULT_VOLUME } }
  }

  function saveSound(enabled, sound, volume) {
    try {
      window.localStorage.setItem(SOUND_KEY, JSON.stringify({
        chime: enabled === true,
        sound: soundPreset(sound).id,
        volume: Math.max(0, Math.min(100, Math.round(Number(volume) || 0))),
      }))
    } catch (error) { /* ignore */ }
  }

  /* ---------------------------------------------------------------- */
  /* Contacts (local to the companion window)                          */
  /* ---------------------------------------------------------------- */

  let contacts = []
  let contactsSaveTimer = null

  function normalizeContact(raw) {
    if (!raw || typeof raw !== 'object') return null
    const sessionId = typeof raw.sessionId === 'string' ? raw.sessionId.trim() : ''
    if (!sessionId || sessionId.length > 200) return null
    return {
      sessionId,
      icon: PRESET_MAP[raw.icon] ? raw.icon : 'chat',
      avatar: typeof raw.avatar === 'string' && AVATAR_DATA_PREFIX.test(raw.avatar) &&
        raw.avatar.length <= MAX_AVATAR_CHARS ? raw.avatar : '',
      pinned: raw.pinned === true,
      pinnedAt: Number.isFinite(raw.pinnedAt) ? raw.pinnedAt : 0,
      addedAt: Number.isFinite(raw.addedAt) ? raw.addedAt : Date.now(),
      titleFallback: typeof raw.titleFallback === 'string' ? raw.titleFallback.slice(0, 300) : '',
      lastText: typeof raw.lastText === 'string' ? raw.lastText.slice(0, 600) : '',
      lastTime: Number.isFinite(raw.lastTime) ? raw.lastTime : 0,
    }
  }

  function loadContacts() {
    try {
      const raw = window.localStorage.getItem(CONTACTS_KEY)
      if (!raw) return []
      const parsed = JSON.parse(raw)
      if (!Array.isArray(parsed)) return []
      const seen = new Set()
      const rows = []
      for (let i = 0; i < parsed.length; i++) {
        const item = normalizeContact(parsed[i])
        if (!item || seen.has(item.sessionId)) continue
        seen.add(item.sessionId)
        rows.push(item)
      }
      return rows
    } catch (error) { return [] }
  }

  function saveContacts() {
    if (contactsSaveTimer) {
      clearTimeout(contactsSaveTimer)
      contactsSaveTimer = null
    }
    try {
      window.localStorage.setItem(CONTACTS_KEY, JSON.stringify(contacts))
      return true
    } catch (error) { return false }
  }

  function saveContactsSoon() {
    if (contactsSaveTimer) return
    contactsSaveTimer = setTimeout(() => {
      contactsSaveTimer = null
      try { window.localStorage.setItem(CONTACTS_KEY, JSON.stringify(contacts)) } catch (error) { /* ignore */ }
    }, 220)
  }

  function findContact(sessionId) {
    for (let i = 0; i < contacts.length; i++) {
      if (contacts[i].sessionId === sessionId) return contacts[i]
    }
    return null
  }

  function catalogRow(sessionId) {
    for (let i = 0; i < catalog.length; i++) {
      if (catalog[i].id === sessionId) return catalog[i]
    }
    return null
  }

  function contactTime(contact) {
    if (contact.lastTime) return contact.lastTime
    const row = catalogRow(contact.sessionId)
    if (row && row.updatedAt) return row.updatedAt
    return contact.addedAt || 0
  }

  function contactTitle(contact) {
    if (activeSessionId === contact.sessionId && chatState && chatState.sessionId === contact.sessionId && chatState.title) {
      return chatState.title
    }
    const row = catalogRow(contact.sessionId)
    if (row && row.title) return row.title
    return contact.titleFallback || 'DSH 对话'
  }

  function contactMissing(contact) {
    return pageConnected && catalogPhase === 'ready' && !catalogRow(contact.sessionId)
  }

  function contactRunning(contact) {
    const row = catalogRow(contact.sessionId)
    if (row && row.running) return true
    return !!(activeSessionId === contact.sessionId && pageConnected && chatState &&
      (chatState.running === true || chatState.busy === true))
  }

  function contactPreview(contact) {
    if (contact.lastText) return compactText(mdPlain(contact.lastText))
    if (contactMissing(contact)) return '在 DSH 中不可用或已归档'
    const row = catalogRow(contact.sessionId)
    if (contactRunning(contact)) return '模型思考中…'
    if (row && row.project) return row.project
    return 'DSH 对话'
  }

  function sortedContacts() {
    return contacts.slice().sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
      if (a.pinned && b.pinned && a.pinnedAt !== b.pinnedAt) return b.pinnedAt - a.pinnedAt
      const at = contactTime(a)
      const bt = contactTime(b)
      if (at !== bt) return bt - at
      return (a.addedAt || 0) - (b.addedAt || 0)
    })
  }

  function addContactFromCatalog(row) {
    const existing = findContact(row.id)
    if (existing) return existing
    const contact = {
      sessionId: row.id,
      icon: guessIcon(row.title),
      pinned: false,
      pinnedAt: 0,
      addedAt: Date.now(),
      titleFallback: row.title || '',
      lastText: '',
      lastTime: row.updatedAt || 0,
    }
    contacts.push(contact)
    saveContacts()
    return contact
  }

  /* ---------------------------------------------------------------- */
  /* Web Audio chime bank (six original timbres; local, no network)    */
  /* ---------------------------------------------------------------- */

  function createChimeEngine() {
    let ctx = null
    let pending = false
    let pendingId = DEFAULT_SOUND
    let pendingVolume = SOUND_DEFAULT_VOLUME
    let nextAt = 0
    let noiseBuffer = null
    let reverb = null

    function getContext() {
      if (ctx) return ctx
      const Ctor = window.AudioContext || window.webkitAudioContext
      if (!Ctor) return null
      try { ctx = new Ctor() } catch (error) { ctx = null }
      return ctx
    }

    function getNoiseBuffer(c) {
      if (noiseBuffer) return noiseBuffer
      const length = Math.max(1, Math.floor(c.sampleRate * 0.35))
      noiseBuffer = c.createBuffer(1, length, c.sampleRate)
      const data = noiseBuffer.getChannelData(0)
      let seed = 0x1a2b3c4d
      for (let i = 0; i < length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        data[i] = (seed / 2147483648 - 1) * (1 - i / length)
      }
      return noiseBuffer
    }

    function getReverb(c) {
      if (reverb) return reverb
      const length = Math.max(1, Math.floor(c.sampleRate * 1.1))
      const impulse = c.createBuffer(2, length, c.sampleRate)
      for (let channel = 0; channel < 2; channel++) {
        const data = impulse.getChannelData(channel)
        let seed = channel ? 0x9e3779b9 : 0x85ebca6b
        for (let i = 0; i < length; i++) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
          const white = seed / 2147483648 - 1
          data[i] = white * Math.pow(1 - i / length, 3.4) * (channel ? 0.9 : 1)
        }
      }
      reverb = c.createConvolver()
      reverb.buffer = impulse
      reverb.connect(c.destination)
      return reverb
    }

    function envelope(c, dest, start, peak, attack, decay) {
      const g = c.createGain()
      g.gain.setValueAtTime(0.0001, start)
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak), start + attack)
      g.gain.exponentialRampToValueAtTime(0.0001, start + attack + decay)
      g.connect(dest)
      return g
    }

    function partial(c, dest, freq, start, peak, attack, decay, options) {
      const g = envelope(c, dest, start, peak, attack, decay)
      const o = c.createOscillator()
      o.type = options && options.type ? options.type : 'sine'
      o.frequency.setValueAtTime(freq, start)
      if (options && typeof options.glideTo === 'number') {
        o.frequency.exponentialRampToValueAtTime(options.glideTo, start + (options.glideTime || attack + decay * 0.6))
      }
      o.connect(g)
      o.start(start)
      o.stop(start + attack + decay + 0.06)
    }

    function noise(c, dest, start, peak, attack, decay, filterType, frequency, q) {
      const src = c.createBufferSource()
      src.buffer = getNoiseBuffer(c)
      const filter = c.createBiquadFilter()
      filter.type = filterType || 'bandpass'
      filter.frequency.setValueAtTime(frequency || 2200, start)
      if (filter.Q) filter.Q.setValueAtTime(q || 0.8, start)
      const g = envelope(c, dest, start, peak, attack, decay)
      src.connect(filter)
      filter.connect(g)
      src.start(start, 0.01)
      src.stop(start + attack + decay + 0.04)
    }

    function busFor(c, wet, volume) {
      const level = typeof volume === 'number' && Number.isFinite(volume)
        ? Math.max(0, Math.min(100, volume))
        : SOUND_DEFAULT_VOLUME
      const master = c.createGain()
      master.gain.value = 0.78 * (level / 100)
      master.connect(c.destination)
      const bus = c.createGain()
      bus.gain.value = 1
      bus.connect(master)
      if (wet > 0) {
        const send = c.createGain()
        send.gain.value = wet
        bus.connect(send)
        send.connect(getReverb(c))
      }
      return bus
    }

    function softChime(c, start, volume) {
      const bus = busFor(c, 0.035, volume)
      partial(c, bus, 1318.51, start, 0.068, 0.012, 0.34)
      partial(c, bus, 1975.53, start, 0.018, 0.01, 0.22)
      partial(c, bus, 2637.02, start, 0.007, 0.008, 0.11)
    }

    function triTone(c, start, volume) {
      const bus = busFor(c, 0.04, volume)
      const notes = [523.25, 659.25, 783.99]
      notes.forEach((freq, i) => {
        const at = start + i * 0.09
        const peak = i === 2 ? 0.069 : 0.058
        partial(c, bus, freq, at, peak, 0.012, i === 2 ? 0.27 : 0.19)
        partial(c, bus, freq * 2, at, peak * 0.1, 0.008, 0.1)
      })
    }

    function smsPing(c, start, volume) {
      const bus = busFor(c, 0.03, volume)
      partial(c, bus, 783.99, start, 0.064, 0.012, 0.21)
      partial(c, bus, 1567.98, start, 0.008, 0.008, 0.09)
      partial(c, bus, 1174.66, start + 0.105, 0.054, 0.012, 0.27)
      partial(c, bus, 2349.32, start + 0.105, 0.007, 0.008, 0.1)
    }

    function glassTone(c, start, volume) {
      const bus = busFor(c, 0.065, volume)
      partial(c, bus, 1174.66, start, 0.068, 0.007, 0.4)
      partial(c, bus, 2349.32, start, 0.014, 0.005, 0.19)
      partial(c, bus, 3523.98, start, 0.005, 0.004, 0.1)
      partial(c, bus, 4192, start, 0.003, 0.003, 0.055)
    }

    function bubble(c, start, volume) {
      const bus = busFor(c, 0.015, volume)
      partial(c, bus, 620, start, 0.072, 0.006, 0.085, { glideTo: 330, glideTime: 0.085 })
      partial(c, bus, 1240, start, 0.011, 0.004, 0.04, { glideTo: 660, glideTime: 0.05 })
      partial(c, bus, 330, start + 0.01, 0.015, 0.008, 0.11)
    }

    function paperBrush(c, start, volume) {
      const bus = busFor(c, 0.16, volume)
      noise(c, bus, start, 0.055, 0.012, 0.16, 'bandpass', 2100, 0.75)
      noise(c, bus, start + 0.032, 0.036, 0.01, 0.13, 'highpass', 2800, 0.7)
      partial(c, bus, 2800, start + 0.012, 0.022, 0.004, 0.05, { glideTo: 1800, glideTime: 0.06 })
      partial(c, bus, 1046.5, start + 0.02, 0.018, 0.006, 0.22)
    }

    function schedule(c, id, volume) {
      const start = Math.max(c.currentTime + 0.02, nextAt)
      nextAt = start + 0.28
      switch (soundPreset(id).id) {
        case 'tri-tone': triTone(c, start, volume); break
        case 'sms-ping': smsPing(c, start, volume); break
        case 'glass': glassTone(c, start, volume); break
        case 'bubble': bubble(c, start, volume); break
        case 'paper-brush': paperBrush(c, start, volume); break
        case 'soft-chime': default: softChime(c, start, volume); break
      }
    }

    function flush(c) {
      if (!pending || c.state !== 'running') return
      pending = false
      schedule(c, pendingId, pendingVolume)
    }

    function play(id, volume) {
      const chosen = soundPreset(id || pendingId).id
      const level = typeof volume === 'number' && Number.isFinite(volume)
        ? Math.max(0, Math.min(100, volume))
        : pendingVolume
      if (level <= 0) {
        pending = false
        return
      }
      const c = getContext()
      if (!c) return
      if (c.state === 'running') {
        schedule(c, chosen, level)
        return
      }
      pending = true
      pendingId = chosen
      pendingVolume = level
      try { c.resume().then(() => flush(c)).catch(() => {}) } catch (error) { /* keep pending */ }
    }

    function unlock() {
      const c = getContext()
      if (!c) return
      if (c.state === 'running') {
        flush(c)
        return
      }
      try { c.resume().then(() => flush(c)).catch(() => { /* ignore */ }) } catch (error) { /* ignore */ }
    }

    return { play, unlock }
  }

  const chime = createChimeEngine()
  const soundPrefs = loadSound()
  let soundEnabled = soundPrefs.enabled
  let soundChoice = soundPrefs.sound
  let soundVolume = soundPrefs.volume
  const soundRef = { current: soundEnabled }
  let themeKey = 'moon-dark'

  /* ---------------------------------------------------------------- */
  /* State                                                             */
  /* ---------------------------------------------------------------- */

  let view = 'home'            // home | add | chat | settings
  let homeSearchOpen = false
  let contactAvatarFileFor = null
  let avatarUploadBusy = false
  let aiAvatar = ''
  let timelineOpen = false
  let timelinePreviewId = null
  let viewMotion = null
  let viewMotionSeen = false
  let priorView = 'home'
let catalog = []
let catalogPhase = 'pending'
let pickerArchived = false
const pickerOpenGroups = new Set()
const pickerShownCounts = new Map()
let pageConnected = false
  let pageClientId = ''
  let pageActiveSessionId = null
  let pageStateCache = null
  let activeSessionId = null
  let chatState = null
  let openedKey = ''
  let lastOpenAt = 0
  let lastListAt = 0
  let chimeSessionId = null
  let lastChimeSeq = null
  let prevRunning = false
  let done = false
let collapsed = false
let modeSet = false
let draft = ''
let hideScrollIndicator = null
let reasoningEdit = null
let effortDrag = null
let effortLastRendered = null
let effortSnapTimer = null
let effortSparkleKey = ''
let effortPanelOpen = false
let effortGeometryCache = null
let effortPaintFrame = 0
let typography = { font: 'claude', size: FONT_DEFAULT }
let fontManifest = null
let fontManifestPromise = null
const loadedFonts = new Map()

  // Must match the marker understood by the headless Client bridge. It is
  // only a compatibility path for Host builds without a `reasoning` command.
  const REASONING_PREFIX = '\u2063fcw-reasoning\u2063'
  const EFFORT_LABELS = {
    none: '无',
    off: '关闭',
    minimal: '极简',
    low: '低',
    medium: '中',
    high: '高',
    xhigh: '极高',
    max: '最高',
    ultra: '极致',
  }
  const drafts = new Map()
  let localNotice = null
  let localNoticeTimer = null
  let dismissedNoticeId = ''
  let ctxFor = null
  let iconPickerFor = null
  let toastTimer = null
  let stick = true
  let renderedChatSession = null
  let renderedChatPrefix = ''
  let renderedChatLastId = null
  let renderedChatLastRole = null
  let renderedChatLastStreaming = false
  let renderedChatLastPending = false
  let renderedChatLastText = null
  let renderedChatLastStats = null
  let renderedChatThinking = null
  let renderedChatOpenState = null
  let renderedChatCount = -1
  let renderedChatActiveTask = false
  let expandedAssistantRuns = new Set()
  let expandedImageGroups = new Set()
  let transportOpen = false
  let everConnected = false
  let lastTransportAt = 0
  let focusInputOnReadyFor = null
  const startedAt = Date.now()

  /* ---------------------------------------------------------------- */
  /* Avatar builders                                                   */
  /* ---------------------------------------------------------------- */

  function loadAiAvatar() {
    try {
      const raw = window.localStorage.getItem(AI_AVATAR_KEY)
      return typeof raw === 'string' && AVATAR_DATA_PREFIX.test(raw) && raw.length <= MAX_AVATAR_CHARS ? raw : ''
    } catch (error) { return '' }
  }

  function saveAiAvatar(value) {
    try {
      if (value) window.localStorage.setItem(AI_AVATAR_KEY, value)
      else window.localStorage.removeItem(AI_AVATAR_KEY)
      return true
    } catch (error) { return false }
  }

  function readAvatarImage(file) {
    return new Promise((resolve, reject) => {
      if (!file || (file.type && !AVATAR_FILE_TYPE.test(file.type))) {
        reject(new Error('请选择图片文件。'))
        return
      }
      if (file.size > 12 * 1024 * 1024) {
        reject(new Error('图片不能超过 12MB。'))
        return
      }
      const finish = (source, width, height) => {
        try {
          if (!width || !height) throw new Error('无法读取这张图片。')
          const side = Math.min(width, height)
          const size = 160
          const canvas = document.createElement('canvas')
          canvas.width = size
          canvas.height = size
          const context = canvas.getContext('2d')
          if (!context) throw new Error('当前窗口无法处理图片。')
          context.imageSmoothingEnabled = true
          context.imageSmoothingQuality = 'high'
          context.drawImage(source, (width - side) / 2, (height - side) / 2, side, side, 0, 0, size, size)
          let data = canvas.toDataURL('image/webp', 0.86)
          if (data.indexOf('data:image/webp') !== 0) data = canvas.toDataURL('image/jpeg', 0.86)
          if (!data || data.length > MAX_AVATAR_CHARS) throw new Error('图片处理后仍然过大。')
          resolve(data)
        } catch (error) { reject(error) }
      }
      const viaImage = () => {
        const url = URL.createObjectURL(file)
        const image = new Image()
        image.onload = () => {
          URL.revokeObjectURL(url)
          finish(image, image.naturalWidth, image.naturalHeight)
        }
        image.onerror = () => {
          URL.revokeObjectURL(url)
          reject(new Error('无法读取这张图片。'))
        }
        image.src = url
      }
      if (typeof window.createImageBitmap === 'function') {
        window.createImageBitmap(file, { resizeWidth: 640, resizeQuality: 'high' }).then((bitmap) => {
          try {
            finish(bitmap, bitmap.width, bitmap.height)
          } catch (error) {
            reject(error)
          } finally {
            if (typeof bitmap.close === 'function') bitmap.close()
          }
        }, viaImage)
      } else {
        viaImage()
      }
    })
  }

  function showAvatarMessage(message, isError, atView) {
    const where = atView || view
    if (where === 'settings' && aiAvatarHint) {
      aiAvatarHint.textContent = message
      aiAvatarHint.classList.toggle('is-error', isError === true)
      return
    }
    if (isError) {
      if (where === 'chat' && activeSessionId) setLocalNotice('error', message, 4000)
      else showToast(message)
    } else if (where === 'home') {
      showToast(message)
    } else if (where === 'chat' && activeSessionId) {
      setLocalNotice('info', message, 3200)
    }
  }

  function avatarElement(key, size, custom) {
    if (typeof custom === 'string' && AVATAR_DATA_PREFIX.test(custom) && custom.length <= MAX_AVATAR_CHARS) {
      const customNode = el('span', 'fcw-preset-avatar fcw-avatar-image')
      customNode.style.width = size + 'px'
      customNode.style.height = size + 'px'
      customNode.style.borderRadius = '50%'
      const image = document.createElement('img')
      image.src = custom
      image.alt = ''
      image.draggable = false
      customNode.appendChild(image)
      customNode.setAttribute('aria-hidden', 'true')
      return customNode
    }
    const preset = PRESET_MAP[key] || PRESET_MAP.chat
    const node = el('span', 'fcw-preset-avatar')
    node.dataset.icon = preset.key
    node.style.width = size + 'px'
    node.style.height = size + 'px'
    node.style.borderRadius = '50%'
    /* Optical sizing: no resting container means the glyph itself must carry
       the avatar, so most of the 32px hit area is used; the glyph grows again
       in the 20px header so it does not thin out. */
    node.style.setProperty('--av-glyph-size', (size <= 20 ? 80 : size <= 32 ? 70 : 66) + '%')
    node.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + preset.body + '</svg>'
    node.setAttribute('aria-hidden', 'true')
    return node
  }

  /* ---------------------------------------------------------------- */
  /* Header / view switching                                           */
  /* ---------------------------------------------------------------- */

  function setSubtitle(kind, text) {
    subtitleEl.textContent = ''
    subtitleEl.dataset.kind = kind
    if (kind === 'online') {
      const dot = el('span', 'fcw-online-dot')
      dot.setAttribute('aria-hidden', 'true')
      subtitleEl.appendChild(dot)
    } else if (kind === 'busy') {
      const spinner = el('span', 'fcw-spinner fcw-spinner-xs')
      spinner.setAttribute('aria-hidden', 'true')
      subtitleEl.appendChild(spinner)
    }
    if (text) subtitleEl.appendChild(el('span', 'fcw-sub-text', text))
  }

  function updateHeader() {
    const home = view === 'home'
    const add = view === 'add'
    const chat = view === 'chat'
    const settings = view === 'settings'
    const contact = chat ? findContact(activeSessionId) : null

    navBack.hidden = home
    contactAvatar.hidden = !chat
    addBtn.hidden = !home
    if (homeSearchBtn) homeSearchBtn.hidden = !home
    const timelineReady = chat && chatState && chatState.sessionId === activeSessionId &&
      chatState.openState === 'ready'
    if (timelineBtn) timelineBtn.hidden = !timelineReady
    settingsBtn.hidden = !(home || chat)
    collapseBtn.hidden = false
    titleEl.hidden = home
    subtitleEl.hidden = add || settings
    updateHomeSearchUi()

    if (chat) {
      const iconKey = contact ? contact.icon : 'chat'
      contactAvatar.textContent = ''
      contactAvatar.appendChild(avatarElement(iconKey, 18, contact && contact.avatar))
      contactAvatar.title = '更换聊天头像'
      contactAvatar.setAttribute('aria-label', '更换聊天头像')
    }

    if (home) {
      titleEl.textContent = ''
      titleEl.title = ''
      if (!pageConnected) {
        setSubtitle('busy', '连接中…')
        subtitleEl.title = '正在连接 DSH…'
      } else {
        setSubtitle('online', '在线')
        subtitleEl.title = '已添加 ' + contacts.length + ' 个对话'
      }
      return
    }

    if (add) {
      titleEl.textContent = '添加对话'
      titleEl.title = '添加对话'
      setSubtitle('plain', '')
      subtitleEl.title = ''
      return
    }

    if (settings) {
      titleEl.textContent = '窗口设置'
      titleEl.title = '窗口设置'
      setSubtitle('plain', '')
      subtitleEl.title = ''
      return
    }

    // chat
    const title = contact ? contactTitle(contact) : 'DSH 对话'
    titleEl.textContent = title
    titleEl.title = title
    subtitleEl.title = ''
    if (!pageConnected) {
      setSubtitle('busy', '连接中…')
    } else if (!chatState || chatState.openState === 'loading') {
      setSubtitle('busy', '连接中…')
    } else if (chatState.openState === 'error') {
      setSubtitle('plain', '连接失败')
    } else {
      const busy = chatState.busy === true || chatState.running === true
      if (busy) {
        setSubtitle('busy', chatState.streaming ? '回复中' : '思考中')
      } else {
        setSubtitle('online', '在线')
      }
    }
  }

  function showToast(text) {
    if (toastTimer) {
      clearTimeout(toastTimer)
      toastTimer = null
    }
    if (view !== 'home') {
      setLocalNotice('info', text, 2600)
      return
    }
    homeToast.textContent = text
    homeToast.hidden = false
    toastTimer = setTimeout(() => {
      toastTimer = null
      homeToast.hidden = true
    }, 2400)
  }

  function setView(next, options) {
    const previousView = view
    if (next !== 'home' && next !== 'add' && next !== 'chat' && next !== 'settings') next = 'home'
    if (next === 'chat' && !findContact(activeSessionId)) next = 'home'
    if (next === 'settings' && view !== 'settings') priorView = view
    closeContextMenu(false)
    closeIconPicker(false)
    if (hideScrollIndicator) hideScrollIndicator()
    if (next === 'add' && view !== 'add') {
      pickerArchived = false
      pickerOpenGroups.clear()
      pickerShownCounts.clear()
    }
    if (next !== 'chat' || view !== 'chat') effortPanelOpen = false
    if (next !== 'chat' && timelineOpen) setTimelineOpen(false, false)
    if (next !== 'home' && homeSearchOpen) {
      homeSearchOpen = false
      if (homeSearch) homeSearch.value = ''
    }
    view = next
    homeView.hidden = view !== 'home'
    addView.hidden = view !== 'add'
    chatView.hidden = view !== 'chat'
    settingsEl.hidden = view !== 'settings'
    updateHeader()
    if (view === 'home') {
      renderHome()
    } else if (view === 'add') {
      pickerSearch.value = ''
      renderPicker()
      requestCatalog(true)
      window.requestAnimationFrame(() => {
        try { pickerSearch.focus({ preventScroll: true }) } catch (error) { /* ignore */ }
      })
    } else if (view === 'chat') {
      stick = true
      renderChat()
      updateComposer()
      window.requestAnimationFrame(() => {
        messagesEl.scrollTop = messagesEl.scrollHeight
        if (!inputEl.disabled) {
          try { inputEl.focus({ preventScroll: true }) } catch (error) { /* ignore */ }
        }
      })
    } else {
      settingsEl.scrollTop = 0
      updateAvatarUi()
      updateSoundUi()
      updateThemeUi()
    }
    updateEffortUi()
    updateLauncher()
    playViewEnter(view, previousView)
    if (options && options.focus === false) return
  }

  function prefersReducedMotion() {
    return typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  }

  function playViewEnter(next, previous) {
    const target = next === 'home' ? homeView
      : next === 'add' ? addView
      : next === 'chat' ? chatView
      : next === 'settings' ? settingsEl
      : null
    const first = !viewMotionSeen
    viewMotionSeen = true
    if (first || !target || !previous || previous === next || prefersReducedMotion()) return
    if (typeof target.animate !== 'function') return
    if (viewMotion) {
      try { viewMotion.cancel() } catch (error) { /* ignore */ }
      viewMotion = null
    }
    // Only opacity and a small vertical translate: both stay on the compositor
    // and never disturb the 384px horizontal composer geometry or the header.
    const fromY = next === 'home' ? -8 : 10
    const motion = target.animate([
      { opacity: 0, transform: 'translate3d(0,' + fromY + 'px,0)' },
      { opacity: 1, transform: 'translate3d(0,0,0)' },
    ], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' })
    viewMotion = motion
    motion.finished.then(() => {
      if (viewMotion === motion) {
        viewMotion = null
      }
    }, () => {
      if (viewMotion === motion) {
        viewMotion = null
      }
    })
  }

  function focusCurrentView() {
    if (collapsed) return
    window.requestAnimationFrame(() => {
      try {
        if (view === 'chat') {
          if (!inputEl.disabled) inputEl.focus({ preventScroll: true })
          else navBack.focus({ preventScroll: true })
        } else if (view === 'add') {
          pickerSearch.focus({ preventScroll: true })
        } else if (view === 'settings') {
          navBack.focus({ preventScroll: true })
        } else {
          const row = activeSessionId ? rowEl(activeSessionId) : null
          if (row) row.focus({ preventScroll: true })
          else addBtn.focus({ preventScroll: true })
        }
      } catch (error) { /* ignore */ }
    })
  }

  function openSettings() {
    setView('settings')
    window.requestAnimationFrame(() => {
      try { navBack.focus({ preventScroll: true }) } catch (error) { /* ignore */ }
    })
  }

  function goBack() {
    if (view === 'settings') {
      const target = priorView === 'chat' && !findContact(activeSessionId) ? 'home' : (priorView || 'home')
      setView(target)
    } else {
      setView('home')
    }
    focusCurrentView()
  }

  function activeSessionRoot() {
    const row = activeSessionId ? catalogRow(activeSessionId) : null
    return row && typeof row.cwd === 'string' ? row.cwd : ''
  }

  function openExternalTarget(url) {
    if (!url) return
    if (!overlay || typeof overlay.openExternal !== 'function') {
      setLocalNotice('error', '当前窗口无法打开外部链接。', 2600)
      return
    }
    Promise.resolve(overlay.openExternal(url)).then((result) => {
      if (!result || result.ok !== true) setLocalNotice('error', '无法打开这个链接。', 2600)
    }).catch(() => {
      setLocalNotice('error', '无法打开这个链接。', 2600)
    })
  }

  function openLocalTarget(filePath) {
    if (!filePath) return
    const root = activeSessionRoot()
    if (!root || !overlay || typeof overlay.openPath !== 'function') {
      setLocalNotice('info', '本地文件链接仅支持在当前 DSH 会话目录内打开。', 3200)
      return
    }
    Promise.resolve(overlay.openPath(filePath, root)).then((result) => {
      if (!result || result.ok !== true) {
      setLocalNotice('error', '无法打开这个路径：它不在当前会话目录内、已被移动，或是可执行文件。', 3600)
      }
    }).catch(() => {
      setLocalNotice('error', '无法打开这个路径。', 3200)
    })
  }

  /* ---------------------------------------------------------------- */
  /* Messages                                                          */
  /* ---------------------------------------------------------------- */

  function formatMsgTime(ms) {
    if (typeof ms !== 'number' || !isFinite(ms)) return ''
    try {
      const d = new Date(ms)
      return pad2(d.getHours()) + ':' + pad2(d.getMinutes())
    } catch (error) { return '' }
  }

  function nonNegativeNumber(value) {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null
  }

  function formatTokenCount(value) {
    const total = nonNegativeNumber(value)
    if (total === null) return ''
    if (total >= 999950000) return (total / 1000000000).toFixed(1) + 'B tokens'
    if (total >= 999950) return (total / 1000000).toFixed(1) + 'M tokens'
    if (total >= 999.5) return (total / 1000).toFixed(1) + 'k tokens'
    return total.toFixed(1) + ' tokens'
  }

  function formatThinkDuration(ms) {
    const value = nonNegativeNumber(ms)
    if (value === null) return ''
    const minutes = value / 60000
    if (minutes >= 59.95) return (minutes / 60).toFixed(1) + ' h'
    if (minutes < 0.05) return '<0.1 min'
    return minutes.toFixed(1) + ' min'
  }

  function formatExactCount(value) {
    const rounded = Math.max(0, Math.round(value))
    return String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  }

  function formatThinkDetail(ms) {
    if (ms >= 3600000) return (ms / 3600000).toFixed(2) + ' h'
    if (ms >= 60000) return (ms / 60000).toFixed(2) + ' min'
    return (ms / 1000).toFixed(1) + ' s'
  }

  function messageStats(msg) {
    if (!msg || msg.role !== 'assistant') return null
    const tokenCount = nonNegativeNumber(msg.tokenCount)
    const thinkMs = nonNegativeNumber(msg.thinkMs)
    const tokensText = formatTokenCount(tokenCount)
    const timeText = formatThinkDuration(thinkMs)
    if (!tokensText && !timeText) return null
    const title = []
    if (tokensText) {
      title.push('本轮 Token 消耗：' + formatExactCount(tokenCount) + ' tokens')
      const usage = msg.usage && typeof msg.usage === 'object' ? msg.usage : null
      if (usage) {
        const parts = []
        const input = nonNegativeNumber(usage.input)
        const cacheRead = nonNegativeNumber(usage.cacheRead)
        const cacheWrite = nonNegativeNumber(usage.cacheWrite)
        const output = nonNegativeNumber(usage.output)
        if (input !== null) parts.push('未缓存输入 ' + formatExactCount(input))
        if (cacheRead !== null && cacheRead > 0) parts.push('缓存读取 ' + formatExactCount(cacheRead))
        if (cacheWrite !== null && cacheWrite > 0) parts.push('缓存写入 ' + formatExactCount(cacheWrite))
        if (output !== null) parts.push('输出 ' + formatExactCount(output))
        if (parts.length) title.push(parts.join(' · '))
        const reasoning = nonNegativeNumber(usage.reasoning)
        if (reasoning !== null && reasoning > 0) title.push('其中推理 ' + formatExactCount(reasoning) + ' tokens')
      }
    }
    if (timeText) title.push('本轮耗时：' + formatThinkDetail(thinkMs) + '（' + timeText + '）')
    const modelMs = nonNegativeNumber(msg.modelMs)
    if (timeText && modelMs !== null && modelMs > 0 && Math.abs(modelMs - thinkMs) >= 1000) {
      title.push('其中模型耗时：' + formatThinkDetail(modelMs) + '（' + formatThinkDuration(modelMs) + '）')
    }
    return {
      text: [tokensText, timeText].filter(Boolean).join(' · '),
      title: title.join('\n'),
      tokenCount,
      thinkMs,
      modelMs,
    }
  }

  function chatMessageStatsKey(msg) {
    if (!msg || typeof msg !== 'object') return ''
    const usage = msg.usage && typeof msg.usage === 'object' ? msg.usage : null
    return [
      msg.tokenCount === undefined || msg.tokenCount === null ? '' : String(msg.tokenCount),
      msg.thinkMs === undefined || msg.thinkMs === null ? '' : String(msg.thinkMs),
      msg.modelMs === undefined || msg.modelMs === null ? '' : String(msg.modelMs),
      usage ? [usage.total, usage.input, usage.output, usage.cacheRead, usage.cacheWrite, usage.reasoning].join(':') : '',
    ].join('|')
  }

  function formatRowTime(ms) {
    if (typeof ms !== 'number' || !isFinite(ms) || ms <= 0) return ''
    const d = new Date(ms)
    if (isNaN(d.getTime())) return ''
    const now = new Date()
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
    const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).getTime()
    if (day === today) return pad2(d.getHours()) + ':' + pad2(d.getMinutes())
    if (day === yesterday) return '昨天'
    if (d.getFullYear() === now.getFullYear()) return (d.getMonth() + 1) + '月' + d.getDate() + '日'
    return d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate()
  }

  /* ---------------------------------------------------------------- */
  /* Markdown rendering (GFM-style, DOM-built, no raw HTML injection)  */
  /* ---------------------------------------------------------------- */

  const MD_ESCAPABLE = /[\\`*_{}\[\]()#+\-.!>~|]/
  const mdFailedLocalImages = new Set()
  const mdLocalImageCache = new Map()
  const mdLocalImageRequests = new Map()
  const MD_FILE_ICON = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z"/><path d="M14 3v5h5"/></svg>'
  const MD_TEX_SYMBOLS = {
    alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η',
    theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π',
    rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
    Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
    times: '×', cdot: '·', div: '÷', pm: '±', mp: '∓', le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠',
    approx: '≈', equiv: '≡', propto: '∝', infty: '∞', sum: '∑', prod: '∏', int: '∫', partial: '∂', nabla: '∇',
    to: '→', rightarrow: '→', leftarrow: '←', Rightarrow: '⇒', Leftarrow: '⇐', leftrightarrow: '↔', mapsto: '↦',
    in: '∈', notin: '∉', subset: '⊂', subseteq: '⊆', supset: '⊃', supseteq: '⊇', cup: '∪', cap: '∩',
    forall: '∀', exists: '∃', emptyset: '∅', varnothing: '∅', ldots: '…', dots: '…', cdots: '⋯', circ: '∘',
    degree: '°', prime: '′', hbar: 'ℏ', ell: 'ℓ', Re: 'ℜ', Im: 'ℑ', langle: '⟨', rangle: '⟩',
    lvert: '|', rvert: '|', lVert: '‖', rVert: '‖', lfloor: '⌊', rfloor: '⌋', lceil: '⌈', rceil: '⌉', qed: '∎',
  }

  function mdIsBlank(line) { return !/[^ \t]/.test(line) }
  function mdLeadingSpaces(line) { const m = /^[ \t]*/.exec(line); return m ? m[0].length : 0 }
  function mdStripIndent(line, n) {
    let i = 0
    while (i < line.length && i < n && (line[i] === ' ' || line[i] === '\t')) i++
    return line.slice(i)
  }
  function mdUnescape(text) {
    return String(text || '').replace(/\\([\\`*_{}\[\]()#+\-.!>~|])/g, '$1')
  }
  function mdBasename(value) {
    const parts = String(value || '').replace(/\\/g, '/').split('/').filter(Boolean)
    return parts.length ? parts[parts.length - 1] : ''
  }

  function mdPlain(text) {
    let value = String(text === undefined || text === null ? '' : text)
    value = value.replace(/```[^\n]*\n?/g, '').replace(/~~~[^\n]*\n?/g, '')
    value = value.replace(/!\[([^\]]*)\]\(([^)\n]*)\)/g, '$1')
    value = value.replace(/\[([^\]]*)\]\(([^)\n]*)\)/g, '$1')
    value = value.replace(/^\s{0,3}#{1,6}\s+/gm, '')
    value = value.replace(/^\s{0,3}>\s?/gm, '')
    value = value.replace(/^\s{0,3}(?:[-*+]|\d{1,9}[.)])\s+/gm, '')
    value = value.replace(/^\s*\|?\s*:?-{1,}:?\s*(?:\|\s*:?-{1,}:?\s*)+\|?\s*$/gm, '')
    value = value.replace(/\|/g, ' ')
    value = value.replace(/<((?:https?:\/\/|mailto:)[^<>\s]+)>/gi, '$1')
    value = value.replace(/<\/?[A-Za-z][^>\n]*>/g, '')
    value = value.replace(/(\*\*|__|~~|`)/g, '')
    value = value.replace(/(^|[^\w*])\*(?=\S)([^*\n]*?)(?<=\S)\*/g, '$1$2')
    value = value.replace(/\\\(|\\\)|\\\[|\\\]|\$\$?/g, '')
    value = value.replace(/\\([A-Za-z]+)\b/g, (match, name) =>
      Object.prototype.hasOwnProperty.call(MD_TEX_SYMBOLS, name) ? MD_TEX_SYMBOLS[name] : name)
    return value
  }

  function mdFenceOpen(line) {
    const m = /^ {0,3}(`{3,}|~{3,})([^\n]*)$/.exec(line)
    if (!m) return null
    if (m[1][0] === '`' && m[2].includes('`')) return null
    return { ch: m[1][0], len: m[1].length, info: m[2].trim() }
  }

  function mdFenceClose(line, ch, len) {
    const m = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(line)
    return !!m && m[1][0] === ch && m[1].length >= len
  }

  function mdAtx(line) {
    const m = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?[ \t]*$/.exec(line)
    if (!m) return null
    return { level: m[1].length, text: (m[2] || '').replace(/[ \t]+#+[ \t]*$/, '') }
  }

  function mdHr(line) {
    return /^ {0,3}(?:(?:\*[ \t]*){3,}|(?:-[ \t]*){3,}|(?:_[ \t]*){3,})$/.test(line)
  }

  function mdParseListMarker(line) {
    const m = /^( {0,3})([-+*]|\d{1,9}[.)])([ \t]+)(.*)$/.exec(line)
    if (!m) return null
    return {
      indent: m[1].length,
      marker: m[2],
      rest: m[4],
      ordered: /^\d/.test(m[2]),
      contentIndent: m[1].length + m[2].length + m[3].length,
    }
  }

  function mdSplitTableRow(line) {
    let s = String(line || '').trim()
    if (s.startsWith('|')) s = s.slice(1)
    if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1)
    const cells = []
    let cur = ''
    let inCode = false
    for (let i = 0; i < s.length; i++) {
      const ch = s[i]
      if (ch === '\\' && s[i + 1] === '|') { cur += '|'; i++; continue }
      if (ch === '`') inCode = !inCode
      if (ch === '|' && !inCode) { cells.push(cur.trim()); cur = ''; continue }
      cur += ch
    }
    cells.push(cur.trim())
    return cells
  }

  function mdTableAlign(line) {
    const cells = mdSplitTableRow(line)
    if (cells.length === 0) return null
    const out = []
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i].trim()
      if (!/^:?-{1,}:?$/.test(cell)) return null
      out.push(cell.startsWith(':') && cell.endsWith(':') ? 'center' : cell.endsWith(':') ? 'right' : cell.startsWith(':') ? 'left' : '')
    }
    return out
  }

  function mdIsTableStart(lines, i) {
    return i + 1 < lines.length && lines[i].includes('|') && mdTableAlign(lines[i + 1]) !== null
  }

  function mdReadMathBlock(lines, i) {
    const line = lines[i]
    const trimmed = line.trim()
    if (trimmed.startsWith('$$')) {
      const rest = trimmed.slice(2)
      if (rest.endsWith('$$') && rest.length >= 2) return { text: rest.slice(0, -2), next: i + 1 }
      const body = []
      let j = i + 1
      for (; j < lines.length; j++) {
        const t = lines[j].trim()
        if (t.endsWith('$$')) {
          const before = t.slice(0, -2)
          if (before) body.push(before)
          j++
          break
        }
        body.push(lines[j])
      }
      return { text: body.join('\n'), next: j }
    }
    if (trimmed.startsWith('\\[')) {
      const rest = trimmed.slice(2)
      if (rest.endsWith('\\]')) return { text: rest.slice(0, -2), next: i + 1 }
      const body = []
      let j = i + 1
      for (; j < lines.length; j++) {
        const idx = lines[j].indexOf('\\]')
        if (idx >= 0) {
          if (idx > 0) body.push(lines[j].slice(0, idx))
          j++
          break
        }
        body.push(lines[j])
      }
      return { text: body.join('\n'), next: j }
    }
    return null
  }

  function mdStartsBlock(lines, i) {
    if (i >= lines.length) return false
    const line = lines[i]
    if (mdIsBlank(line)) return true
    if (mdFenceOpen(line)) return true
    if (mdAtx(line)) return true
    if (mdHr(line)) return true
    if (/^ {0,3}>/.test(line)) return true
    if (mdParseListMarker(line)) return true
    if (mdIsTableStart(lines, i)) return true
    if (mdReadMathBlock(lines, i)) return true
    return false
  }

  function mdTexToNodes(parent, raw) {
    let s = String(raw === undefined || raw === null ? '' : raw).trim().replace(/\s+/g, ' ')
    s = s.replace(/\\(?:left|right)\s*\./g, ' ')
    for (let pass = 0; pass < 3; pass++) {
      s = s.replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '($1)/($2)')
      s = s.replace(/\\sqrt\s*\{([^{}]*)\}/g, '√($1)')
    }
    s = s.replace(/\\(?:hat|widehat)\s*\{([^{}]*)\}/g, '$1\u0302')
    s = s.replace(/\\bar\s*\{([^{}]*)\}/g, '$1\u0304')
    s = s.replace(/\\vec\s*\{([^{}]*)\}/g, '$1\u20d7')
    s = s.replace(/\\tilde\s*\{([^{}]*)\}/g, '$1\u0303')
    s = s.replace(/\\(?:text|textrm|textbf|textit|mathrm|mathbf|mathit|mathsf|mathtt|operatorname)\s*\{([^{}]*)\}/g, '$1')
    s = s.replace(/\\(?:begin|end)\s*\{[^{}]*\}/g, ' ')
    s = s.replace(/\\(?:left|right|displaystyle|textstyle|limits|nolimits)\b/g, '')
    s = s.replace(/\\[,;:!]/g, ' ')
    s = s.replace(/\\(?:quad|qquad)\b/g, '  ')
    s = s.replace(/\\\{/g, '{').replace(/\\\}/g, '}').replace(/\\%/g, '%').replace(/\\_/g, '_').replace(/\\&/g, '&')
    s = s.replace(/\\\\/g, ' ').replace(/&/g, ' ')
    s = s.replace(/\\([A-Za-z]+)\b/g, (match, name) =>
      Object.prototype.hasOwnProperty.call(MD_TEX_SYMBOLS, name) ? MD_TEX_SYMBOLS[name] : name)
    s = s.replace(/\^\{([^{}]*)\}|_\{([^{}]*)\}|\^([A-Za-z0-9+\-∞π√])|_([A-Za-z0-9+\-∞π√])/g, (match, supBraced, subBraced, sup, sub) => {
      const tag = supBraced !== undefined || sup !== undefined ? 'sup' : 'sub'
      const value = supBraced !== undefined ? supBraced : subBraced !== undefined ? subBraced : sup !== undefined ? sup : sub
      return '\u0001' + tag + '\u0002' + value + '\u0003'
    })
    const token = /\u0001(sup|sub)\u0002([\s\S]*?)\u0003/g
    let last = 0
    let match
    while ((match = token.exec(s)) !== null) {
      if (match.index > last) parent.appendChild(document.createTextNode(s.slice(last, match.index)))
      parent.appendChild(el(match[1], null, match[2]))
      last = token.lastIndex
    }
    if (last < s.length) parent.appendChild(document.createTextNode(s.slice(last)))
  }

  function mdInlineMath(raw, display) {
    const span = el('span', 'fcw-md-math' + (display ? ' fcw-md-math-display' : ''))
    span.title = raw
    mdTexToNodes(span, raw)
    return span
  }

  function mdSanitizeExternal(url) {
    const value = String(url || '').trim()
    return /^(?:https?:|mailto:)/i.test(value) ? value : ''
  }

  function mdSanitizeImage(url) {
    const value = String(url || '').trim()
    return /^https?:\/\//i.test(value) ? value : ''
  }

  function mdIsLocalPath(url) {
    const value = String(url || '').trim()
    return /^(?:[A-Za-z]:[\\/]|\\\\|\/(?!\/)|\.{1,2}[\\/]|~[\\/]|file:)/.test(value)
  }

  function mdReadLink(text, start, wantImage) {
    if (wantImage) {
      if (text[start] !== '!' || text[start + 1] !== '[') return null
      start += 1
    }
    if (text[start] !== '[') return null
    let j = start + 1
    let depth = 0
    let labelEnd = -1
    while (j < text.length) {
      const c = text[j]
      if (c === '\\') { j += 2; continue }
      if (c === '`') {
        let n = 0
        while (text[j + n] === '`') n++
        const closeTicks = text.indexOf('`'.repeat(n), j + n)
        if (closeTicks >= 0) { j = closeTicks + n; continue }
        j += n
        continue
      }
      if (c === '[') depth++
      else if (c === ']') {
        if (depth === 0) { labelEnd = j; break }
        depth--
      }
      j++
    }
    if (labelEnd < 0 || text[labelEnd + 1] !== '(') return null
    let k = labelEnd + 2
    while (k < text.length && /[ \t\n]/.test(text[k])) k++
    let dest = ''
    if (text[k] === '<') {
      const close = text.indexOf('>', k + 1)
      if (close < 0) return null
      dest = text.slice(k + 1, close)
      k = close + 1
    } else {
      const startDest = k
      let paren = 0
      while (k < text.length) {
        const c = text[k]
        if (c === '\\') { k += 2; continue }
        if (c === '(') paren++
        else if (c === ')') { if (paren === 0) break; paren-- }
        if (paren === 0 && /[ \t\n]/.test(c)) break
        k++
      }
      dest = text.slice(startDest, k)
    }
    while (k < text.length && /[ \t\n]/.test(text[k])) k++
    if (k < text.length && (text[k] === '"' || text[k] === "'" || text[k] === '(')) {
      const closer = text[k] === '(' ? ')' : text[k]
      let t = k + 1
      while (t < text.length) {
        if (text[t] === '\\') { t += 2; continue }
        if (text[t] === closer) break
        t++
      }
      if (t < text.length) {
        k = t + 1
        while (k < text.length && /[ \t\n]/.test(text[k])) k++
      }
    }
    if (text[k] !== ')') return null
    return { image: wantImage, label: text.slice(start + 1, labelEnd), dest: mdUnescape(dest.trim()), next: k + 1 }
  }

  function mdFileButton(parent, labelPath, labelText, path, extraText) {
    const btn = el('button', 'fcw-md-filelink' + (extraText ? ' fcw-md-imagefile' : ''))
    btn.type = 'button'
    btn.title = path
    btn.dataset.mdPath = path
    const icon = el('span', 'fcw-md-filelink-icon')
    icon.setAttribute('aria-hidden', 'true')
    icon.innerHTML = MD_FILE_ICON
    btn.appendChild(icon)
    if (labelPath) {
      const label = el('span', 'fcw-md-filelink-label')
      mdRenderInline(label, labelText || mdBasename(path), { inLink: true })
      btn.appendChild(label)
    } else {
      btn.appendChild(el('span', 'fcw-md-filelink-label', extraText || ('图片：' + (mdPlain(labelText) || mdBasename(path)))))
    }
    parent.appendChild(btn)
  }

  function mdAppendLink(parent, link, inLink) {
    const external = mdSanitizeExternal(link.dest)
    if (inLink) {
      mdRenderInline(parent, link.label || link.dest || '', { inLink: true })
      return
    }
    if (external) {
      const a = el('a', 'fcw-md-link')
      a.href = external
      a.title = external
      a.rel = 'noopener noreferrer'
      a.target = '_blank'
      if (link.label) mdRenderInline(a, link.label, { inLink: true })
      else a.textContent = external
      parent.appendChild(a)
      return
    }
    if (mdIsLocalPath(link.dest)) {
      mdFileButton(parent, true, link.label || mdBasename(link.dest), link.dest, '')
      return
    }
    mdRenderInline(parent, link.label || link.dest || '', { inLink: true })
  }

  function mdAppendImage(parent, link) {
    const remote = mdSanitizeImage(link.dest)
    if (remote) {
      const img = document.createElement('img')
      img.className = 'fcw-md-img'
      img.alt = mdPlain(link.label || '')
      img.title = remote
      img.loading = 'lazy'
      img.referrerPolicy = 'no-referrer'
      img.dataset.mdUrl = remote
      parent.appendChild(img)
      return
    }
    if (mdIsLocalPath(link.dest)) {
      const root = activeSessionRoot()
      const imageKey = link.dest + '|' + root
      const canRead = (overlay && typeof overlay.readImage === 'function') || (base && token)
      if (root && canRead && !mdFailedLocalImages.has(imageKey)) {
        const img = document.createElement('img')
        img.className = 'fcw-md-img'
        img.alt = mdPlain(link.label || '')
        img.title = link.dest
        img.loading = 'lazy'
        img.dataset.mdPath = link.dest
        img.dataset.mdRoot = root
        img.dataset.mdLabel = mdPlain(link.label || '')
        parent.appendChild(img)
        return
      }
      mdFileButton(parent, null, link.label || '', link.dest, '图片：' + (mdPlain(link.label) || mdBasename(link.dest)))
      return
    }
    const text = mdPlain(link.label || link.dest || '')
    if (text) parent.appendChild(document.createTextNode(text))
  }

  // Images stay as metadata-only <img> nodes until their fold is opened. This
  // keeps collapsed media from touching the IPC bridge, local image cache or
  // network at all; local data URLs are still reused once loaded.
  function loadDeferredImage(img) {
    if (!img || img.dataset.fcwLoaded === '1' || img.getAttribute('src')) return
    img.dataset.fcwLoaded = '1'
    const remote = img.dataset.mdUrl
    if (remote) { img.src = remote; return }
    const dest = img.dataset.mdPath
    if (!dest) return
    const root = img.dataset.mdRoot || activeSessionRoot()
    const imageKey = dest + '|' + root
    const label = img.dataset.mdLabel || ''
    const fallback = () => {
      if (!img.parentNode) return
      mdFailedLocalImages.add(imageKey)
      mdFileButton(img.parentNode, null, label, dest, '图片：' + (mdPlain(label) || mdBasename(dest)))
      img.remove()
    }
    img.addEventListener('error', fallback, { once: true })
    if (mdLocalImageCache.has(imageKey)) {
      img.src = mdLocalImageCache.get(imageKey)
      return
    }
    if (overlay && typeof overlay.readImage === 'function') {
      let request = mdLocalImageRequests.get(imageKey)
      if (!request) {
        request = Promise.resolve(overlay.readImage(dest, root)).then((result) => {
          if (result && result.ok === true && typeof result.dataUrl === 'string') {
            if (mdLocalImageCache.size >= 24) {
              const oldestKey = mdLocalImageCache.keys().next().value
              if (oldestKey !== undefined) mdLocalImageCache.delete(oldestKey)
            }
            mdLocalImageCache.set(imageKey, result.dataUrl)
            return result.dataUrl
          }
          return ''
        }).catch(() => '')
        mdLocalImageRequests.set(imageKey, request)
      }
      request.then((dataUrl) => {
        if (!img.isConnected) return
        if (dataUrl) img.src = dataUrl
        else fallback()
      }, fallback)
    } else {
      img.src = base + '/local-image?token=' + encodeURIComponent(token) +
        '&path=' + encodeURIComponent(dest) + '&root=' + encodeURIComponent(root)
    }
  }

  const IMAGE_FOLD_GLYPH = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="8.4" cy="9.3" r="1.4"/><path d="M4.4 16.2l4.2-4.1 3.2 3 2.4-2.3 4.7 4.3"/></svg>'
  const FOLD_CHEVRON = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>'

  /* Fold all rendered images of one message into one lightweight media chip.
     The chip is the only visible media UI while collapsed; opening it mounts
     the same <img> nodes lazily and closing keeps them for an instant reopen. */
  function foldRenderedImages(bubble, messageKey) {
    if (!bubble) return
    const images = Array.prototype.slice.call(bubble.querySelectorAll('img.fcw-md-img'))
    if (images.length === 0) return
    const key = (messageKey || 'msg') + '|imgs'
    const parents = []
    for (let i = 0; i < images.length; i++) {
      const parent = images[i].parentNode
      if (parent && parents.indexOf(parent) < 0) parents.push(parent)
    }
    const fold = el('div', 'fcw-img-fold')
    fold.dataset.foldKey = key
    const open = expandedImageGroups.has(key)
    fold.classList.toggle('is-open', open)
    const toggle = el('button', 'fcw-img-fold-toggle')
    toggle.type = 'button'
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false')
    toggle.setAttribute('aria-label', (open ? '收起' : '展开') + '图片，共 ' + images.length + ' 张')
    const icon = el('span', 'fcw-img-fold-icon')
    icon.innerHTML = IMAGE_FOLD_GLYPH
    toggle.appendChild(icon)
    const text = el('span', 'fcw-img-fold-label', (open ? '收起图片' : '图片') + ' · ' + images.length + ' 张')
    toggle.appendChild(text)
    const chevron = el('span', 'fcw-img-fold-chevron')
    chevron.innerHTML = FOLD_CHEVRON
    toggle.appendChild(chevron)
    const body = el('div', 'fcw-img-fold-body')
    const inner = el('div', 'fcw-img-fold-inner')
    for (let i = 0; i < images.length; i++) inner.appendChild(images[i])
    body.appendChild(inner)
    fold.appendChild(toggle)
    fold.appendChild(body)
    for (let i = 0; i < parents.length; i++) {
      const parent = parents[i]
      if (!parent || parent === bubble) continue
      if (parent.children.length === 0 && parent.textContent.trim() === '') {
        try { parent.remove() } catch (error) { /* ignore */ }
      }
    }
    bubble.appendChild(fold)
    if (open) for (let i = 0; i < images.length; i++) loadDeferredImage(images[i])
    toggle.addEventListener('click', () => {
      const nextOpen = !fold.classList.contains('is-open')
      fold.classList.toggle('is-open', nextOpen)
      toggle.setAttribute('aria-expanded', nextOpen ? 'true' : 'false')
      toggle.setAttribute('aria-label', (nextOpen ? '收起' : '展开') + '图片，共 ' + images.length + ' 张')
      text.textContent = (nextOpen ? '收起图片' : '图片') + ' · ' + images.length + ' 张'
      if (nextOpen) {
        expandedImageGroups.add(key)
        for (let i = 0; i < images.length; i++) loadDeferredImage(images[i])
      } else {
        expandedImageGroups.delete(key)
      }
    })
  }

  function mdTryEmphasis(parent, text, i, state) {
    const ch = text[i]
    if (ch === '~' && text[i + 1] === '~') {
      const close = text.indexOf('~~', i + 2)
      if (close > i + 2) {
        const inner = text.slice(i + 2, close)
        if (inner && !/^\s|\s$/.test(inner)) {
          const node = el('del', 'fcw-md-del')
          mdRenderInline(node, inner, state)
          parent.appendChild(node)
          return close + 2
        }
      }
      return -1
    }
    if (ch !== '*' && ch !== '_') return -1
    const double = text[i + 1] === ch
    if (ch === '_' && i > 0 && /[A-Za-z0-9]/.test(text[i - 1])) return -1
    if (double) {
      if (i + 2 >= text.length || /\s/.test(text[i + 2])) return -1
      let close = text.indexOf(ch + ch, i + 2)
      while (close >= 0) {
        const inner = text.slice(i + 2, close)
        if (inner && !/^\s|\s$/.test(inner)) {
          const node = el('strong', 'fcw-md-strong')
          mdRenderInline(node, inner, state)
          parent.appendChild(node)
          return close + 2
        }
        close = text.indexOf(ch + ch, close + 1)
      }
      return -1
    }
    if (i + 1 >= text.length || /\s/.test(text[i + 1])) return -1
    if (ch === '*' && (text[i - 1] === '*' || text[i + 1] === '*')) return -1
    let j = i + 1
    let close = -1
    while (j < text.length) {
      if (text[j] === '\\') { j += 2; continue }
      if (text[j] === ch) {
        if (ch === '*' && (text[j + 1] === '*' || text[j - 1] === '*')) { j++; continue }
        if (ch === '_' && j + 1 < text.length && /[A-Za-z0-9]/.test(text[j + 1])) { j++; continue }
        close = j
        break
      }
      j++
    }
    if (close < 0) return -1
    const inner = text.slice(i + 1, close)
    if (!inner || /^\s|\s$/.test(inner)) return -1
    const node = el('em', 'fcw-md-em')
    mdRenderInline(node, inner, state)
    parent.appendChild(node)
    return close + 1
  }

  function mdRenderInline(parent, text, state) {
    const inLink = !!(state && state.inLink)
    const source = String(text === undefined || text === null ? '' : text)
    let buffer = ''
    const flush = () => {
      if (!buffer) return
      parent.appendChild(document.createTextNode(buffer))
      buffer = ''
    }

    let i = 0
    while (i < source.length) {
      const ch = source[i]

      if (ch === '\\' && source[i + 1] === '(') {
        const end = source.indexOf('\\)', i + 2)
        if (end > i + 2) {
          flush()
          parent.appendChild(mdInlineMath(source.slice(i + 2, end), false))
          i = end + 2
          continue
        }
      }
      if (ch === '\\' && source[i + 1] === '[') {
        const end = source.indexOf('\\]', i + 2)
        if (end > i + 2) {
          flush()
          parent.appendChild(mdInlineMath(source.slice(i + 2, end), true))
          i = end + 2
          continue
        }
      }
      if (ch === '\\' && i + 1 < source.length && MD_ESCAPABLE.test(source[i + 1])) {
        buffer += source[i + 1]
        i += 2
        continue
      }

      if (ch === '`') {
        let n = 0
        while (source[i + n] === '`') n++
        const close = source.indexOf('`'.repeat(n), i + n)
        if (close >= 0) {
          flush()
          let content = source.slice(i + n, close).replace(/\n/g, ' ')
          if (content.length >= 2 && content.startsWith(' ') && content.endsWith(' ') && /[^ ]/.test(content)) {
            content = content.slice(1, -1)
          }
          parent.appendChild(el('code', 'fcw-inline-code', content))
          i = close + n
          continue
        }
        buffer += '`'.repeat(n)
        i += n
        continue
      }

      if (ch === '!' && source[i + 1] === '[') {
        const link = mdReadLink(source, i, true)
        if (link) {
          flush()
          mdAppendImage(parent, link)
          i = link.next
          continue
        }
      }
      if (ch === '[') {
        const link = mdReadLink(source, i, false)
        if (link) {
          flush()
          mdAppendLink(parent, link, inLink)
          i = link.next
          continue
        }
      }

      if (ch === '<') {
        const m = /^<((?:https?:\/\/|mailto:)[^<>\s]+)>/i.exec(source.slice(i))
        if (m && !inLink) {
          flush()
          const a = el('a', 'fcw-md-link')
          a.href = m[1]
          a.title = m[1]
          a.rel = 'noopener noreferrer'
          a.target = '_blank'
          a.textContent = m[1]
          parent.appendChild(a)
          i += m[0].length
          continue
        }
      }

      if (ch === '$') {
        if (source[i + 1] === '$') {
          const close = source.indexOf('$$', i + 2)
          if (close > i + 2) {
            flush()
            parent.appendChild(mdInlineMath(source.slice(i + 2, close), true))
            i = close + 2
            continue
          }
        } else if (i + 1 < source.length && !/\s/.test(source[i + 1])) {
          let j = i + 1
          let found = -1
          while (j < source.length) {
            if (source[j] === '\\') { j += 2; continue }
            if (source[j] === '\n') break
            if (source[j] === '$') {
              const prev = source[j - 1]
              const next = source[j + 1] || ''
              if (j > i + 1 && !/\s/.test(prev) && !/[0-9A-Za-z]/.test(next)) { found = j; break }
            }
            j++
          }
          if (found > i + 1) {
            flush()
            parent.appendChild(mdInlineMath(source.slice(i + 1, found), false))
            i = found + 1
            continue
          }
        }
      }

      if (ch === '*' || ch === '_' || (ch === '~' && source[i + 1] === '~')) {
        flush()
        const next = mdTryEmphasis(parent, source, i, { inLink })
        if (next > i) {
          i = next
          continue
        }
        buffer += ch
        i++
        continue
      }

      if (!inLink && (source.startsWith('https://', i) || source.startsWith('http://', i))) {
        const prev = i > 0 ? source[i - 1] : ''
        if (i === 0 || !/[A-Za-z0-9_/]/.test(prev)) {
          const m = /^https?:\/\/[^\s<>"'`]+/i.exec(source.slice(i))
          if (m) {
            let url = m[0]
            let trail = ''
            while (url.length > 0 && /[.,;:!?，。；：！？、）\]】}>》]$/.test(url)) {
              trail = url.slice(-1) + trail
              url = url.slice(0, -1)
            }
            if (url.length > 8) {
              flush()
              const a = el('a', 'fcw-md-link')
              a.href = url
              a.title = url
              a.rel = 'noopener noreferrer'
              a.target = '_blank'
              a.textContent = url
              parent.appendChild(a)
              buffer += trail
              i += m[0].length
              continue
            }
          }
        }
      }

      if (ch === '\n') {
        flush()
        parent.appendChild(document.createElement('br'))
        i++
        continue
      }

      buffer += ch
      i++
    }
    flush()
  }

  function mdRenderCodeBlock(parent, info, body) {
    const wrap = el('div', 'fcw-codeblock')
    const head = el('div', 'fcw-code-head')
    const lang = (info || '').trim().split(/\s+/)[0] || 'text'
    head.appendChild(el('span', 'fcw-code-lang', lang.slice(0, 24)))
    const copy = el('button', 'fcw-code-copy', '复制')
    copy.type = 'button'
    copy.title = '复制代码'
    copy.addEventListener('click', (event) => {
      event.stopPropagation()
      const done = () => {
        copy.textContent = '已复制'
        setTimeout(() => { copy.textContent = '复制' }, 1400)
      }
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(body).then(done, () => { copy.textContent = '复制失败' })
      } else {
        copy.textContent = '不可用'
      }
    })
    head.appendChild(copy)
    wrap.appendChild(head)
    const pre = el('pre', 'fcw-code')
    pre.appendChild(el('code', null, body))
    wrap.appendChild(pre)
    parent.appendChild(wrap)
  }

  function mdRenderList(parent, lines, startIndex) {
    const first = mdParseListMarker(lines[startIndex])
    if (!first) return startIndex + 1
    const ordered = first.ordered
    const indent = first.indent
    const list = ordered ? el('ol', 'fcw-md-list') : el('ul', 'fcw-md-list')
    if (ordered) {
      const startNum = parseInt(first.marker, 10)
      if (Number.isFinite(startNum) && startNum !== 1) list.setAttribute('start', String(startNum))
    }
    let i = startIndex
    while (i < lines.length) {
      if (mdIsBlank(lines[i])) {
        let k = i
        while (k < lines.length && mdIsBlank(lines[k])) k++
        const nextMarker = k < lines.length ? mdParseListMarker(lines[k]) : null
        if (nextMarker && nextMarker.ordered === ordered && nextMarker.indent === indent) { i = k; continue }
        break
      }
      const marker = mdParseListMarker(lines[i])
      if (!marker || marker.ordered !== ordered || marker.indent !== indent) break
      const itemLines = [marker.rest]
      let j = i + 1
      while (j < lines.length) {
        const line = lines[j]
        if (mdIsBlank(line)) {
          let k = j + 1
          while (k < lines.length && mdIsBlank(lines[k])) k++
          if (k >= lines.length) break
          const nextMarker = mdParseListMarker(lines[k])
          const nextLead = mdLeadingSpaces(lines[k])
          const nested = nextMarker ? nextMarker.indent > indent : nextLead > indent
          if (nested) { itemLines.push(''); j++; continue }
          break
        }
        const lead = mdLeadingSpaces(line)
        const nextMarker = mdParseListMarker(line)
        if (nextMarker && nextMarker.indent > indent) {
          itemLines.push(mdStripIndent(line, marker.contentIndent))
          j++
          continue
        }
        if (nextMarker && nextMarker.indent <= indent) break
        if (lead > indent) {
          itemLines.push(mdStripIndent(line, marker.contentIndent))
          j++
          continue
        }
        if (mdStartsBlock(lines, j)) break
        itemLines.push(line)
        j++
      }
      let task = null
      if (itemLines.length && /^\[([ xX])\]\s+/.test(itemLines[0])) {
        task = itemLines[0][1].toLowerCase() === 'x'
        itemLines[0] = itemLines[0].replace(/^\[([ xX])\]\s+/, '')
      }
      const li = el('li', task !== null ? 'fcw-md-task' : '')
      if (task !== null) {
        const cb = document.createElement('input')
        cb.type = 'checkbox'
        cb.disabled = true
        cb.checked = task
        cb.className = 'fcw-md-check'
        cb.setAttribute('aria-label', task ? '已完成' : '未完成')
        const body = el('div', 'fcw-md-task-body')
        mdRenderBlocks(body, itemLines)
        li.appendChild(cb)
        li.appendChild(body)
      } else {
        mdRenderBlocks(li, itemLines)
      }
      list.appendChild(li)
      i = j
    }
    parent.appendChild(list)
    return i
  }

  function mdRenderBlocks(parent, lines) {
    let i = 0
    while (i < lines.length) {
      if (mdIsBlank(lines[i])) { i++; continue }

      const mathBlock = mdReadMathBlock(lines, i)
      if (mathBlock) {
        const block = el('div', 'fcw-md-mathblock')
        block.title = mathBlock.text.trim()
        mdTexToNodes(block, mathBlock.text)
        parent.appendChild(block)
        i = mathBlock.next
        continue
      }

      const fence = mdFenceOpen(lines[i])
      if (fence) {
        const body = []
        let j = i + 1
        while (j < lines.length && !mdFenceClose(lines[j], fence.ch, fence.len)) {
          body.push(lines[j])
          j++
        }
        mdRenderCodeBlock(parent, fence.info, body.join('\n'))
        i = j < lines.length ? j + 1 : j
        continue
      }

      const heading = mdAtx(lines[i])
      if (heading) {
        const h = el('h' + heading.level, 'fcw-md-h' + heading.level)
        mdRenderInline(h, heading.text, {})
        parent.appendChild(h)
        i++
        continue
      }

      if (i + 1 < lines.length && /^ {0,3}(=+|-+)[ \t]*$/.test(lines[i + 1])) {
        const level = lines[i + 1].trim()[0] === '=' ? 1 : 2
        const h = el('h' + level, 'fcw-md-h' + level)
        mdRenderInline(h, lines[i].trim(), {})
        parent.appendChild(h)
        i += 2
        continue
      }

      if (mdHr(lines[i])) {
        parent.appendChild(el('hr', 'fcw-md-hr'))
        i++
        continue
      }

      if (/^ {0,3}>/.test(lines[i])) {
        const quoted = []
        while (i < lines.length) {
          if (/^ {0,3}> ?/.test(lines[i])) {
            quoted.push(lines[i].replace(/^ {0,3}> ?/, ''))
            i++
          } else if (mdIsBlank(lines[i]) && i + 1 < lines.length && /^ {0,3}>/.test(lines[i + 1])) {
            quoted.push('')
            i++
          } else {
            break
          }
        }
        const bq = el('blockquote', 'fcw-md-quote')
        mdRenderBlocks(bq, quoted)
        parent.appendChild(bq)
        continue
      }

      if (mdIsTableStart(lines, i)) {
        const aligns = mdTableAlign(lines[i + 1]) || []
        const header = mdSplitTableRow(lines[i])
        i += 2
        const rows = []
        while (i < lines.length && !mdIsBlank(lines[i]) && lines[i].includes('|')) {
          rows.push(mdSplitTableRow(lines[i]))
          i++
        }
        let cols = Math.max(aligns.length, header.length)
        for (let r = 0; r < rows.length; r++) cols = Math.max(cols, rows[r].length)
        const wrap = el('div', 'fcw-table-wrap')
        const table = el('table', 'fcw-md-table')
        const thead = el('thead')
        const headRow = el('tr')
        for (let c = 0; c < cols; c++) {
          const th = el('th')
          if (aligns[c]) th.style.textAlign = aligns[c]
          mdRenderInline(th, header[c] || '', {})
          headRow.appendChild(th)
        }
        thead.appendChild(headRow)
        table.appendChild(thead)
        const tbody = el('tbody')
        for (let r = 0; r < rows.length; r++) {
          const tr = el('tr')
          for (let c = 0; c < cols; c++) {
            const td = el('td')
            if (aligns[c]) td.style.textAlign = aligns[c]
            mdRenderInline(td, rows[r][c] || '', {})
            tr.appendChild(td)
          }
          tbody.appendChild(tr)
        }
        table.appendChild(tbody)
        wrap.appendChild(table)
        parent.appendChild(wrap)
        continue
      }

      if (mdParseListMarker(lines[i])) {
        i = mdRenderList(parent, lines, i)
        continue
      }

      const para = []
      const start = i
      while (i < lines.length && !mdIsBlank(lines[i]) && (i === start || !mdStartsBlock(lines, i))) {
        para.push(lines[i].trim())
        i++
      }
      if (para.length === 0) {
        para.push(lines[i].trim())
        i++
      }
      const p = el('p', 'fcw-md-p')
      mdRenderInline(p, para.join('\n'), {})
      parent.appendChild(p)
    }
  }

  function appendBody(parent, text) {
    const source = String(text === undefined || text === null ? '' : text).replace(/\r\n?/g, '\n')
    mdRenderBlocks(parent, source.split('\n'))
    if (!source) parent.appendChild(document.createTextNode(''))
  }

  function resetChatRenderState() {
    renderedChatSession = null
    renderedChatPrefix = ''
    renderedChatLastId = null
    renderedChatLastRole = null
    renderedChatLastStreaming = false
    renderedChatLastPending = false
    renderedChatLastText = null
    renderedChatLastText = null
    renderedChatLastStats = null
    renderedChatThinking = null
    renderedChatOpenState = null
    renderedChatCount = -1
    renderedChatActiveTask = false
  }

  function showEmpty(kind, title, hint) {
    if (timelineOpen) setTimelineOpen(false, false)
    resetChatRenderState()
    messagesEl.textContent = ''
    const wrap = el('div', 'fcw-empty')
    wrap.setAttribute('data-fcw-empty', kind)
    if (kind === 'waiting' || kind === 'loading') wrap.setAttribute('role', 'status')
    if (kind === 'error') wrap.setAttribute('role', 'alert')
    const icon = el('div', 'fcw-empty-icon' + (kind === 'error' ? ' is-error' : ''))
    icon.setAttribute('aria-hidden', 'true')
    if (kind === 'loading' || kind === 'waiting') {
      icon.appendChild(el('span', 'fcw-spinner is-large'))
    } else {
      icon.innerHTML = WHALE_GLYPH_EMPTY
    }
    wrap.appendChild(icon)
    if (title) wrap.appendChild(el('div', 'fcw-empty-title', title))
    if (hint) wrap.appendChild(el('div', 'fcw-empty-hint', hint))
    messagesEl.appendChild(wrap)
  }

  function appendAvatar(row, showAvatar) {
    const a = el('div', 'fcw-msg-avatar' + (showAvatar ? '' : ' is-ghost'))
    a.setAttribute('aria-hidden', 'true')
    if (showAvatar) {
      if (aiAvatar) {
        const image = document.createElement('img')
        image.className = 'fcw-ai-avatar-image'
        image.src = aiAvatar
        image.alt = ''
        image.draggable = false
        a.appendChild(image)
      } else {
        a.innerHTML = WHALE_GLYPH_SMALL
      }
    }
    row.appendChild(a)
  }

  function assistantRuns(msgs) {
    const runs = []
    const byIndex = new Map()
    let current = null
    for (let i = 0; i < msgs.length; i++) {
      const msg = msgs[i]
      if (!msg || msg.role !== 'assistant') {
        current = null
        continue
      }
      if (!current) {
        current = { id: 'run:' + (msg.id || ('m' + i)), firstIndex: i, lastIndex: i, count: 0 }
        runs.push(current)
      }
      current.lastIndex = i
      current.count += 1
      byIndex.set(i, current)
    }
    return { runs, byIndex }
  }

  function currentAssistantRunId(msgs, runs, activeTask) {
    if (!activeTask || runs.length === 0) return null
    const lastRun = runs[runs.length - 1]
    // A durable user message after the run starts the next task. Pending
    // echoed user bubbles are queued content and do not end the running task.
    for (let i = lastRun.lastIndex + 1; i < msgs.length; i++) {
      const msg = msgs[i]
      if (msg && msg.role === 'user' && msg.pending !== true) return null
    }
    return lastRun.id
  }

  function buildRunFoldRow(run, collapsed) {
    const hiddenCount = run.count - 1
    const row = el('div', 'fcw-fold-row')
    const button = el('button', 'fcw-fold-toggle')
    button.type = 'button'
    button.setAttribute('aria-expanded', collapsed ? 'false' : 'true')
    button.setAttribute('aria-label', (collapsed ? '展开 ' : '收起 ') + hiddenCount + ' 段过程正文')
    button.title = collapsed ? '展开过程正文，仅保留最后报告' : '收起过程正文，只看最后报告'
    const chevron = el('span', 'fcw-fold-chevron')
    chevron.innerHTML = FOLD_CHEVRON
    button.appendChild(chevron)
    button.appendChild(el('span', 'fcw-fold-label',
      (collapsed ? '已折叠 ' : '收起 ') + hiddenCount + ' 段过程正文'))
    button.addEventListener('click', () => {
      if (expandedAssistantRuns.has(run.id)) expandedAssistantRuns.delete(run.id)
      else expandedAssistantRuns.add(run.id)
      rerenderChatPreservingScroll()
    })
    row.appendChild(button)
    return row
  }

  function rerenderChatPreservingScroll() {
    const keepStick = stick
    const previousTop = messagesEl.scrollTop
    renderedChatCount = -1
    renderedChatPrefix = ''
    renderChat()
    if (!keepStick) messagesEl.scrollTop = previousTop
  }

  function buildMessageRow(msg, showAvatar, foldKey) {
    const assistant = msg.role === 'assistant'
    const row = el('div', 'fcw-msg ' + (assistant ? 'fcw-msg-assistant' : 'fcw-msg-user') +
      (msg.streaming ? ' is-streaming' : '') + (msg.pending ? ' is-pending' : ''))
    row.setAttribute('data-fcw-role', msg.role)
    row.dataset.fcwId = msg.id || foldKey || ''
    if (assistant) appendAvatar(row, showAvatar)
    const col = el('div', 'fcw-bubble-col')
    const bubble = el('div', 'fcw-bubble')
    appendBody(bubble, typeof msg.text === 'string' ? msg.text : '')
    foldRenderedImages(bubble, foldKey || msg.id || 'msg')
    if (msg.streaming) {
      const caret = el('span', 'fcw-caret')
      caret.setAttribute('aria-hidden', 'true')
      bubble.appendChild(caret)
    }
    col.appendChild(bubble)
    const time = formatMsgTime(msg.time)
    const stats = messageStats(msg)
    if (time || stats) {
      const meta = el('div', 'fcw-msg-meta')
      if (time) meta.appendChild(el('span', 'fcw-time', time))
      if (stats) {
        const statsEl = el('span', 'fcw-msg-stats', stats.text)
        if (stats.title) statsEl.title = stats.title
        if (stats.tokenCount !== null) statsEl.dataset.tokenCount = String(stats.tokenCount)
        if (stats.thinkMs !== null) statsEl.dataset.thinkMs = String(stats.thinkMs)
        if (stats.modelMs !== null) statsEl.dataset.modelMs = String(stats.modelMs)
        meta.appendChild(statsEl)
      }
      col.appendChild(meta)
    }
    row.appendChild(col)
    return row
  }

  function buildThinkingRow(showAvatar) {
    const row = el('div', 'fcw-msg fcw-msg-assistant fcw-thinking')
    row.setAttribute('role', 'status')
    row.setAttribute('aria-live', 'polite')
    appendAvatar(row, showAvatar)
    const col = el('div', 'fcw-bubble-col')
    const bubble = el('div', 'fcw-bubble')
    const spinner = el('span', 'fcw-spinner')
    spinner.setAttribute('aria-hidden', 'true')
    bubble.appendChild(spinner)
    bubble.appendChild(el('span', 'fcw-thinking-text', '模型思考中'))
    col.appendChild(bubble)
    row.appendChild(col)
    return row
  }

  function chatMessageKey(msg) {
    if (!msg || typeof msg !== 'object') return ''
    return [msg.id || '', msg.role || '', msg.streaming ? '1' : '0', msg.pending ? '1' : '0',
      typeof msg.text === 'string' ? msg.text : '', chatMessageStatsKey(msg)].join('\u0001')
  }

  function renderChat() {
    if (!pageConnected) {
      showEmpty('waiting', '正在连接 DSH…', '桌面悬浮窗正在等待 DSH 页面连接。请确认 DSH 正在运行。')
      return
    }
    if (!activeSessionId) {
      showEmpty('blank', '还没有选择对话', '返回主页，点一个已添加的对话开始聊天。')
      return
    }
    if (!chatState || chatState.sessionId !== activeSessionId || chatState.openState === 'loading') {
      showEmpty('loading', '正在打开对话…', '马上就好')
      return
    }
    if (chatState.openState === 'error') {
      showEmpty('error', '无法打开这个对话', chatState.openError || '这个对话可能在 DSH 中不可用或已归档。')
      return
    }
    const msgs = Array.isArray(chatState.messages) ? chatState.messages : []
    const thinking = chatState.thinking === true
    const activeTask = chatState.running === true || chatState.busy === true || chatState.streaming === true
    if (msgs.length === 0 && !thinking) {
      showEmpty('blank', '开始聊天吧', '正文会显示在这里，思考过程会自动隐藏。')
      return
    }
    const last = msgs[msgs.length - 1]
    const prefix = msgs.slice(0, -1).map(chatMessageKey).join('\u0002')
    const lastStats = chatMessageStatsKey(last)
    const lastRenderable = !!(last && (last.role === 'assistant' || last.role === 'user'))
    if (!thinking && lastRenderable && renderedChatSession === activeSessionId &&
      renderedChatOpenState === chatState.openState && renderedChatThinking === false &&
      renderedChatCount === msgs.length && renderedChatPrefix === prefix &&
      renderedChatLastId === last.id && renderedChatLastRole === last.role &&
      renderedChatLastStreaming === (last.streaming === true) &&
      renderedChatLastPending === (last.pending === true) &&
      renderedChatLastStats === lastStats &&
      renderedChatActiveTask === activeTask) {
      const lastText = typeof last.text === 'string' ? last.text : ''
      if (renderedChatLastText === lastText) {
        if (stick) messagesEl.scrollTop = messagesEl.scrollHeight
        return
      }
      const row = messagesEl.lastElementChild
      const bubble = row && row.classList && row.classList.contains('fcw-msg') &&
        row.getAttribute('data-fcw-role') === last.role ? row.querySelector('.fcw-bubble') : null
      if (bubble) {
        bubble.textContent = ''
        appendBody(bubble, lastText)
        foldRenderedImages(bubble, last.id || 'last')
        if (last.streaming) {
          const caret = el('span', 'fcw-caret')
          caret.setAttribute('aria-hidden', 'true')
          bubble.appendChild(caret)
        }
        renderedChatLastText = lastText
        if (stick) messagesEl.scrollTop = messagesEl.scrollHeight
        return
      }
    }
    const frag = document.createDocumentFragment()
    const previousScrollTop = messagesEl.scrollTop
    const messageAnchor = stick ? null : captureMessageAnchor()
    const runData = assistantRuns(msgs)
    const currentRunId = currentAssistantRunId(msgs, runData.runs, activeTask)
    const collapsedRuns = new Set()
    for (const run of runData.runs) {
      if (run.count > 1 && run.id !== currentRunId && !expandedAssistantRuns.has(run.id)) {
        collapsedRuns.add(run.id)
      }
    }
    let prevRole = 'none'
    for (let i = 0; i < msgs.length; i++) {
      const msg = msgs[i]
      if (!msg || typeof msg !== 'object') continue
      if (msg.role === 'error') {
        const row = el('div', 'fcw-syserr')
        row.setAttribute('role', 'status')
        row.appendChild(el('div', 'fcw-syserr-pill', typeof msg.text === 'string' ? msg.text : ''))
        frag.appendChild(row)
        prevRole = 'error'
        continue
      }
      if (msg.role !== 'assistant' && msg.role !== 'user') continue
      let showAvatar = false
      if (msg.role === 'assistant') {
        const run = runData.byIndex.get(i)
        if (run && i === run.firstIndex && run.count > 1 && run.id !== currentRunId) {
          frag.appendChild(buildRunFoldRow(run, collapsedRuns.has(run.id)))
          prevRole = 'fold'
        }
        if (run && collapsedRuns.has(run.id) && i !== run.lastIndex) continue
        showAvatar = prevRole !== 'assistant'
        prevRole = 'assistant'
      } else {
        prevRole = 'user'
      }
      frag.appendChild(buildMessageRow(msg, showAvatar, msg.id || ('m' + i)))
    }
    if (thinking) frag.appendChild(buildThinkingRow(prevRole !== 'assistant'))
    messagesEl.textContent = ''
    messagesEl.appendChild(frag)
    if (stick) messagesEl.scrollTop = messagesEl.scrollHeight
    else if (!restoreMessageAnchor(messageAnchor)) messagesEl.scrollTop = previousScrollTop
    renderedChatSession = activeSessionId
    renderedChatOpenState = chatState.openState
    renderedChatThinking = thinking
    renderedChatCount = msgs.length
    renderedChatPrefix = prefix
    renderedChatLastId = last ? (last.id || null) : null
    renderedChatLastRole = last ? (last.role || null) : null
    renderedChatLastStreaming = !!(last && last.streaming === true)
    renderedChatLastPending = !!(last && last.pending === true)
    renderedChatLastText = last && typeof last.text === 'string' ? last.text : null
    renderedChatLastStats = lastStats
    renderedChatActiveTask = activeTask
    updateTimelineAfterRender()
  }

  /* ---------------------------------------------------------------- */
  /* In-conversation timeline search                                   */
  /* ---------------------------------------------------------------- */

  let timelineSignature = ''
  let timelineHistoryError = false
  let historyRequestAt = 0
  let timelineBuildAt = 0

  function timelineItems() {
    const msgs = chatState && Array.isArray(chatState.messages) ? chatState.messages : []
    const items = []
    for (let i = 0; i < msgs.length; i++) {
      const msg = msgs[i]
      if (!msg || msg.role !== 'user') continue
      const raw = typeof msg.text === 'string' ? msg.text : ''
      let text = mdPlain(raw).replace(/\s+/g, ' ').trim()
      if (!text) {
        if (!/!\[[^\]]*\]\([^)\n]*\)/.test(raw)) continue
        text = '（图片）'
      }
      items.push({
        id: msg.id || ('m' + i),
        time: formatMsgTime(msg.time) || '--:--',
        text: text.length > 100 ? text.slice(0, 100) + '…' : text,
      })
    }
    return items
  }

  function hideTimelinePreview() {
    timelinePreviewId = null
    if (!timelinePreview) return
    timelinePreview.classList.remove('is-visible')
    timelinePreview.hidden = true
  }

  function positionTimelinePreview(mark) {
    if (!timelinePreview || !chatView || !mark) return
    const chatRect = chatView.getBoundingClientRect()
    const markRect = mark.getBoundingClientRect()
    const height = timelinePreview.offsetHeight || 56
    let top = markRect.top - chatRect.top + markRect.height / 2
    top = Math.max(height / 2 + 8, Math.min(chatRect.height - height / 2 - 8, top))
    timelinePreview.style.top = top + 'px'
  }

  function showTimelinePreview(mark) {
    if (!timelinePreview || !chatView || !mark) return
    const id = mark.dataset.messageId || ''
    if (timelinePreviewId === id && !timelinePreview.hidden) {
      positionTimelinePreview(mark)
      return
    }
    timelinePreviewId = id
    timelinePreview.textContent = ''
    const time = mark.dataset.time || ''
    if (time) timelinePreview.appendChild(el('div', 'fcw-timeline-preview-time', time))
    timelinePreview.appendChild(el('div', 'fcw-timeline-preview-text', mark.dataset.prompt || ''))
    timelinePreview.hidden = false
    timelinePreview.classList.remove('is-visible')
    positionTimelinePreview(mark)
    void timelinePreview.offsetWidth
    timelinePreview.classList.add('is-visible')
  }

  function nearestTimelineMark() {
    if (!timelineList) return null
    const marks = Array.prototype.slice.call(timelineList.querySelectorAll('.fcw-timeline-mark'))
    if (marks.length === 0) return null
    const viewTop = messagesEl.getBoundingClientRect().top
    let best = null
    let bestDistance = Infinity
    for (let i = 0; i < marks.length; i++) {
      const row = rowById(marks[i].dataset.messageId)
      if (!row) continue
      const distance = Math.abs(row.getBoundingClientRect().top - viewTop - 12)
      if (distance < bestDistance) {
        bestDistance = distance
        best = marks[i]
      }
    }
    return best || marks[0]
  }

  function rowById(messageId) {
    if (!messageId) return null
    const rows = messagesEl.children
    for (let i = 0; i < rows.length; i++) {
      if (rows[i] && rows[i].dataset && rows[i].dataset.fcwId === messageId) return rows[i]
    }
    return null
  }

  function captureMessageAnchor() {
    if (!messagesEl) return null
    const top = messagesEl.getBoundingClientRect().top
    const rows = messagesEl.children
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      const id = row && row.dataset && row.dataset.fcwId
      if (!id) continue
      const rect = row.getBoundingClientRect()
      if (rect.bottom > top + 1) return { id, delta: rect.top - top }
    }
    return null
  }

  function restoreMessageAnchor(anchor) {
    if (!anchor) return false
    const row = rowById(anchor.id)
    if (!row) return false
    const top = messagesEl.getBoundingClientRect().top
    messagesEl.scrollTop += (row.getBoundingClientRect().top - top) - anchor.delta
    return true
  }

  function timelineMarkById(messageId) {
    if (!timelineList || !messageId) return null
    const marks = timelineList.querySelectorAll('.fcw-timeline-mark')
    for (let i = 0; i < marks.length; i++) {
      if (marks[i].dataset.messageId === messageId) return marks[i]
    }
    return null
  }

  function revealTimelineMark(mark) {
    if (!timelineList || !mark) return
    const margin = 4
    const listRect = timelineList.getBoundingClientRect()
    const markRect = mark.getBoundingClientRect()
    if (markRect.top < listRect.top + margin) {
      timelineList.scrollTop -= (listRect.top + margin - markRect.top)
    } else if (markRect.bottom > listRect.bottom - margin) {
      timelineList.scrollTop += (markRect.bottom - (listRect.bottom - margin))
    }
  }

  function setTimelineCurrent(mark) {
    if (!timelineList || !mark) return
    const marks = timelineList.querySelectorAll('.fcw-timeline-mark')
    for (let i = 0; i < marks.length; i++) marks[i].removeAttribute('aria-current')
    mark.setAttribute('aria-current', 'true')
  }

  function requestOlderHistory(manual) {
    if (!timelineOpen || !chatState || !pageConnected || !activeSessionId) return
    if (chatState.sessionId !== activeSessionId || chatState.openState !== 'ready') return
    if (typeof chatState.historyHasMore !== 'boolean') return
    if (chatState.historyLoadingOlder === true || chatState.historyLoadStatus === 'loading') return
    if (chatState.historyHasMore === false) return
    if (manual !== true && chatState.busy === true) return
    const now = Date.now()
    if (now - historyRequestAt < 600) return
    historyRequestAt = now
    timelineHistoryError = false
    postCommand({ kind: 'history', sessionId: activeSessionId }, (message) => {
      historyRequestAt = 0
      if (!timelineOpen || !chatState || chatState.sessionId !== activeSessionId) return
      timelineHistoryError = true
      buildTimeline(true)
      setLocalNotice('error', '加载更早历史失败：' + (message || '请稍后重试；若刚升级请重启 DSH。'), 4600)
    })
  }

  function buildTimeline(force) {
    if (!timelineList) return
    const items = timelineItems()
    const historyKnown = !!(chatState && typeof chatState.historyHasMore === 'boolean')
    const hasMoreHistory = !!(chatState && chatState.historyHasMore)
    const historyLoading = !!(chatState && (chatState.historyLoadingOlder === true ||
      chatState.historyLoadStatus === 'loading'))
    const historyFailed = timelineHistoryError || !!(chatState && chatState.historyLoadStatus === 'error')
    const signature = items.map((item) => item.id + '|' + item.text).join('\u0001') +
      '\u0002' + (historyKnown ? 'k' : 'u') + (hasMoreHistory ? 'm' : 'n') +
      (historyLoading ? 'l' : 'i') + (historyFailed ? 'e' : 'o')
    if (!force && signature === timelineSignature && timelineList.children.length > 0) return
    let focusedId = null
    let focusedIndex = -1
    let focusedLoadControl = false
    const previousScrollTop = timelineList.scrollTop
    const focused = document.activeElement
    if (focused && focused.classList && focused.classList.contains('fcw-timeline-mark') &&
      timelineList.contains(focused)) {
      focusedId = focused.dataset.messageId || null
      focusedIndex = Array.prototype.indexOf.call(
        timelineList.querySelectorAll('.fcw-timeline-mark'), focused)
    } else if (focused && focused.classList && focused.classList.contains('fcw-timeline-load')) {
      focusedLoadControl = true
    }
    if (focusedId || timelinePreviewId) hideTimelinePreview()
    timelineSignature = signature
    timelineList.textContent = ''
    if (historyKnown && (historyLoading || hasMoreHistory || historyFailed)) {
      const load = el('button', 'fcw-timeline-load' +
        (historyLoading ? ' is-loading' : '') + (historyFailed && !historyLoading ? ' is-error' : ''))
      load.type = 'button'
      load.setAttribute('aria-disabled', historyLoading ? 'true' : 'false')
      load.title = historyFailed && !historyLoading
        ? '再次尝试从 DSH 会话历史加载更早的对话'
        : '从 DSH 会话历史加载更早的对话'
      load.textContent = historyLoading ? '正在加载…' : (historyFailed ? '加载失败 · 重试' : '加载更早')
      load.addEventListener('click', (event) => {
        event.stopPropagation()
        requestOlderHistory(true)
      })
      timelineList.appendChild(load)
    } else if (historyKnown && items.length > 0) {
      timelineList.appendChild(el('div', 'fcw-timeline-edge', '对话起点'))
    }
    if (items.length === 0 && !historyLoading && !hasMoreHistory && !historyFailed) {
      timelineList.appendChild(el('div', 'fcw-timeline-empty', '还没有可跳转的输入'))
      return
    }
    for (let i = 0; i < items.length; i++) {
      const item = items[i]
      const mark = el('button', 'fcw-timeline-mark')
      mark.type = 'button'
      mark.dataset.messageId = item.id
      mark.dataset.time = item.time
      mark.dataset.prompt = item.text
      mark.setAttribute('aria-label', (item.time ? item.time + ' ' : '') + '跳转到：' + item.text)
      mark.appendChild(el('span', 'fcw-timeline-tick'))
      if (item.time) mark.appendChild(el('span', 'fcw-timeline-time', item.time))
      mark.addEventListener('click', (event) => {
        event.stopPropagation()
        jumpToTimelineMessage(item.id)
      })
      timelineList.appendChild(mark)
    }
    if (items.length === 0) {
      timelineList.appendChild(el('div', 'fcw-timeline-empty', '当前窗口没有可跳转的输入'))
    }
    const active = nearestTimelineMark()
    if (active) active.setAttribute('aria-current', 'true')
    timelineList.scrollTop = previousScrollTop
    if (focusedIndex >= 0) {
      const marks = timelineList.querySelectorAll('.fcw-timeline-mark')
      const restore = (focusedId && timelineMarkById(focusedId)) ||
        marks[Math.min(focusedIndex, marks.length - 1)]
      if (restore) {
        setTimelineCurrent(restore)
        try { restore.focus({ preventScroll: true }) } catch (error) { /* ignore */ }
        showTimelinePreview(restore)
      }
    } else if (focusedLoadControl) {
      const nextLoad = timelineList.querySelector('.fcw-timeline-load')
      if (nextLoad) {
        try { nextLoad.focus({ preventScroll: true }) } catch (error) { /* ignore */ }
      } else {
        const firstMark = timelineList.querySelector('.fcw-timeline-mark')
        if (firstMark) {
          try { firstMark.focus({ preventScroll: true }) } catch (error) { /* ignore */ }
        }
      }
    }
    timelineBuildAt = Date.now()
  }

  function setTimelineOpen(open, returnFocus) {
    if (!timelineBtn || !timelineSearch || !chatView) return
    if (open && (view !== 'chat' || !activeSessionId || !chatState ||
      chatState.sessionId !== activeSessionId || chatState.openState !== 'ready')) return
    timelineOpen = open === true
    chatView.classList.toggle('is-timeline-open', timelineOpen)
    timelineSearch.hidden = !timelineOpen
    timelineBtn.setAttribute('aria-expanded', timelineOpen ? 'true' : 'false')
    if (timelineOpen) {
      if (effortPanelOpen) {
        effortPanelOpen = false
        updateEffortUi()
      }
      timelineHistoryError = false
      historyRequestAt = 0
      timelineSignature = ''
      if (composerEl) timelineSearch.style.bottom = composerEl.offsetHeight + 'px'
      buildTimeline(true)
      window.requestAnimationFrame(() => {
        const active = timelineList && (timelineList.querySelector('.fcw-timeline-mark[aria-current="true"]') ||
          timelineList.querySelector('.fcw-timeline-mark'))
        if (active) {
          try { active.focus({ preventScroll: true }) } catch (error) { /* ignore */ }
          revealTimelineMark(active)
        }
        if (timelineList && timelineList.scrollTop <= 4) requestOlderHistory(false)
      })
    } else {
      hideTimelinePreview()
      if (timelineList) timelineList.textContent = ''
      timelineSignature = ''
      timelineHistoryError = false
    }
    if (!timelineOpen && returnFocus && timelineBtn && view === 'chat') {
      window.requestAnimationFrame(() => {
        try { timelineBtn.focus({ preventScroll: true }) } catch (error) { /* ignore */ }
      })
    }
  }

  function jumpToTimelineMessage(messageId) {
    const target = rowById(messageId)
    setTimelineOpen(false, false)
    if (!target) return
    stick = false
    hideTimelinePreview()
    const behavior = prefersReducedMotion() ? 'auto' : 'smooth'
    window.requestAnimationFrame(() => {
      const top = target.getBoundingClientRect().top - messagesEl.getBoundingClientRect().top + messagesEl.scrollTop
      messagesEl.scrollTo({ top: Math.max(0, top - 8), behavior })
    })
    window.requestAnimationFrame(() => {
      try { timelineBtn.focus({ preventScroll: true }) } catch (error) { /* ignore */ }
    })
  }

  function updateTimelineAfterRender() {
    if (!timelineOpen) return
    if (!chatView || !chatState || !Array.isArray(chatState.messages) || chatState.messages.length === 0) {
      setTimelineOpen(false, false)
      return
    }
    if (composerEl) timelineSearch.style.bottom = composerEl.offsetHeight + 'px'
    buildTimeline(false)
  }

  /* ---------------------------------------------------------------- */
  /* Notices and composer                                              */
  /* ---------------------------------------------------------------- */

  function pageNotice() {
    if (chatState && chatState.notice && typeof chatState.notice === 'object' && chatState.notice.id !== dismissedNoticeId) {
      return chatState.notice
    }
    return null
  }

  function currentNotice() {
    if (localNotice) return localNotice
    return pageNotice()
  }

  function renderNotice() {
    const n = currentNotice()
    if (!n || !n.text) {
      noticeEl.hidden = true
      noticeTextEl.textContent = ''
      return
    }
    noticeEl.hidden = false
    noticeEl.className = 'fcw-notice' + (n.kind === 'error' ? ' is-error' : '')
    noticeEl.setAttribute('role', n.kind === 'error' ? 'alert' : 'status')
    noticeTextEl.textContent = n.text
  }

  function setLocalNotice(kind, text, ttl) {
    if (localNoticeTimer) {
      clearTimeout(localNoticeTimer)
      localNoticeTimer = null
    }
    if (!text) {
      localNotice = null
      renderNotice()
      return
    }
    localNotice = { id: 'local', kind: kind || 'info', text: String(text), local: true }
    if (typeof ttl === 'number' && ttl > 0) {
      const mine = localNotice
      localNoticeTimer = setTimeout(() => {
        localNoticeTimer = null
        if (localNotice === mine) {
          localNotice = null
          renderNotice()
        }
      }, ttl)
    }
    renderNotice()
  }

  function dismissCurrentNotice() {
    if (localNotice) {
      setLocalNotice(null)
      return
    }
    const n = pageNotice()
    if (n) {
      dismissedNoticeId = n.id
      renderNotice()
    }
  }

  function canComposeNow() {
    return !!(pageConnected && activeSessionId && chatState &&
      chatState.sessionId === activeSessionId &&
      chatState.openState === 'ready' && chatState.canCompose !== false)
  }

  function updateComposer() {
    const can = canComposeNow()
    inputEl.disabled = !can
    if (can) inputEl.placeholder = '发消息…'
    else if (!pageConnected) inputEl.placeholder = '正在连接 DSH…'
    else if (!chatState || chatState.openState === 'loading') inputEl.placeholder = '正在连接会话…'
    else if (chatState.openState === 'error') inputEl.placeholder = '请返回主页换一个对话'
    else inputEl.placeholder = '正在打开对话…'
    const running = !!(pageConnected && activeSessionId && chatState &&
      chatState.sessionId === activeSessionId && chatState.running === true)
    const stopMode = can && running
    sendBtn.classList.toggle('is-stop', stopMode)
    sendBtn.disabled = stopMode ? false : (!can || draft.trim() === '')
    sendBtn.title = stopMode ? '停止生成' : '发送消息'
    sendBtn.setAttribute('aria-label', stopMode ? '停止生成' : '发送消息')
    sendBtn.setAttribute('data-action', stopMode ? 'stop' : 'send')
    renderNotice()
    updateEffortUi()
  }

  /* ---------------------------------------------------------------- */
  /* Codex-style reasoning effort arc                                  */
  /* ---------------------------------------------------------------- */

  function effortLabel(effort) {
    if (!effort) return '思考强度'
    return EFFORT_LABELS[effort.id] || effort.name || effort.id || '思考强度'
  }

  function effortMixColor(first, second, fraction) {
    const fallbackA = [76, 141, 255]
    const fallbackB = [165, 107, 255]
    const parse = (value, fallback) => {
      const text = String(value || '').trim()
      const hex = /^#([0-9a-f]{6})$/i.exec(text)
      if (hex) return [parseInt(hex[1].slice(0, 2), 16), parseInt(hex[1].slice(2, 4), 16), parseInt(hex[1].slice(4, 6), 16)]
      const rgb = /^rgba?\(\s*([0-9.]+)[,\s]+([0-9.]+)[,\s]+([0-9.]+)/i.exec(text)
      if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])]
      return fallback
    }
    const a = parse(first, fallbackA)
    const b = parse(second, fallbackB)
    const t = Math.max(0, Math.min(1, fraction))
    const mix = (i) => Math.round(a[i] + (b[i] - a[i]) * t)
    return 'rgb(' + mix(0) + ', ' + mix(1) + ', ' + mix(2) + ')'
  }

  function effortGeometry(width) {
    const W = Math.max(140, width || 320)
    const H = 60
    const endY = H - 10
    const a = Math.max(16, (W - 36) / 2)
    const sag = Math.max(18, Math.min(36, W * 0.12))
    const radius = (a * a + sag * sag) / (2 * sag)
    const cy = endY + (radius - sag)
    const cx = W / 2
    const gammaMax = Math.atan2(a, radius - sag)
    const point = (t) => {
      const gamma = (2 * t - 1) * gammaMax
      return {
        x: cx + radius * Math.sin(gamma),
        y: cy - radius * Math.cos(gamma),
        deg: gamma * 180 / Math.PI,
      }
    }
    const left = point(0)
    const right = point(1)
    const path = 'M ' + left.x.toFixed(2) + ' ' + left.y.toFixed(2) +
      ' A ' + radius.toFixed(2) + ' ' + radius.toFixed(2) + ' 0 0 1 ' +
      right.x.toFixed(2) + ' ' + right.y.toFixed(2)
    return { W, H, radius, point, path }
  }

  function effortGeometryFor(width) {
    const W = Math.max(140, width || 320)
    if (!effortGeometryCache || effortGeometryCache.W !== W) effortGeometryCache = effortGeometry(W)
    return effortGeometryCache
  }

  function effortPointerFromEvent(event) {
    const r = chatState && chatState.sessionId === activeSessionId ? chatState.reasoning : null
    if (!r || !Array.isArray(r.efforts) || r.efforts.length === 0) return { t: 0, index: 0 }
    const rect = effortArc.getBoundingClientRect()
    if (rect.width <= 0) return { t: 0, index: 0 }
    const geometry = effortGeometryFor(rect.width)
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    let bestT = 0
    let bestDistance = Infinity
    for (let i = 0; i <= 96; i++) {
      const t = i / 96
      const p = geometry.point(t)
      const dx = p.x - x
      const dy = p.y - y
      const distance = dx * dx + dy * dy
      if (distance < bestDistance) { bestDistance = distance; bestT = t }
    }
    return {
      t: bestT,
      index: r.efforts.length > 1 ? Math.round(bestT * (r.efforts.length - 1)) : 0,
    }
  }

  // Coalesce pointer updates to one paint per frame and only write the two
  // properties that follow the finger/cursor while dragging. The geometry is
  // cached by arc width; level-dependent ticks/sparkles only rebuild when the
  // nearest stop actually changes.
  function paintEffortAt(t) {
    if (!effortDeck || !effortArc || !effortThumb || !effortFill) return
      const geometry = effortGeometryFor(effortArc.clientWidth || 320)
      const position = geometry.point(clampNumber(t, 0, 1))
      effortThumb.style.setProperty('--thumb-x', position.x + 'px')
      effortThumb.style.setProperty('--thumb-y', position.y + 'px')
      effortFill.style.strokeDashoffset = String(1 - clampNumber(t, 0, 1))
  }

  function scheduleEffortPaint() {
    if (effortPaintFrame) return
    effortPaintFrame = window.requestAnimationFrame(() => {
      effortPaintFrame = 0
      if (effortDrag) paintEffortAt(effortDrag.t)
    })
  }

  function updateEffortUi() {
    if (!effortDeck || !effortArc) return
    const r = chatState && chatState.sessionId === activeSessionId ? chatState.reasoning : null
    const available = !!(r && r.available && Array.isArray(r.efforts) && r.efforts.length > 0 &&
      canComposeNow() && view === 'chat')
    if (!available) {
      effortDeck.hidden = true
      if (effortToggle) effortToggle.hidden = true
      reasoningEdit = null
      effortPanelOpen = false
      return
    }
    if (effortToggle) effortToggle.hidden = false
    const now = Date.now()
    if (reasoningEdit) {
      const sameSession = reasoningEdit.sessionId === activeSessionId
      const settled = r.effort === reasoningEdit.effort && !r.selecting && !r.pendingEffort
      if (!sameSession || r.error || settled || now - reasoningEdit.at > 8000) reasoningEdit = null
    }
    let activeId = r.effort || r.defaultEffort || r.efforts[0].id
    if (reasoningEdit && reasoningEdit.sessionId === activeSessionId) activeId = reasoningEdit.effort
    if (effortDrag) activeId = r.efforts[effortDrag.previewIndex] ? r.efforts[effortDrag.previewIndex].id : activeId
    let index = r.efforts.findIndex((effort) => effort.id === activeId)
    if (index < 0) index = 0
    if (effortDrag) index = clampNumber(effortDrag.previewIndex, 0, r.efforts.length - 1)
    const count = r.efforts.length
    const progress = count > 1 ? index / (count - 1) : 1
    const dragT = effortDrag ? clampNumber(effortDrag.t, 0, 1) : null
    const fillProgress = dragT !== null ? dragT : progress
    const label = effortLabel(r.efforts[index])
    const disabled = !canComposeNow() || r.selecting === true
    effortValue.textContent = label
    effortModel.textContent = r.modelName || ''
    effortModel.hidden = !r.modelName
    effortDeck.classList.toggle('is-warm', progress >= 0.5)
    effortDeck.classList.toggle('is-max', progress >= 0.995)
    effortDeck.classList.toggle('is-dragging', !!effortDrag && effortDrag.moved === true)
    effortDeck.classList.toggle('is-thinking', r.selecting === true)
    effortArc.setAttribute('aria-disabled', disabled ? 'true' : 'false')
    effortArc.setAttribute('aria-valuemin', '0')
    effortArc.setAttribute('aria-valuemax', String(Math.max(0, count - 1)))
    effortArc.setAttribute('aria-valuenow', String(index))
    effortArc.setAttribute('aria-valuetext', (r.selecting ? '正在切换到 ' : '') + label)
    effortArc.setAttribute('aria-label', '思考强度：' + label + (r.modelName ? '（' + r.modelName + '）' : ''))
    effortArc.tabIndex = disabled ? -1 : 0
    if (effortToggle) {
      effortToggle.setAttribute('aria-expanded', effortPanelOpen ? 'true' : 'false')
      effortToggle.setAttribute('aria-label', '思考强度：' + label + (r.modelName ? '（' + r.modelName + '）' : ''))
      effortToggle.title = '思考强度：' + label + (r.modelName ? ' · ' + r.modelName : '') + (effortPanelOpen ? ' · 点击收起' : ' · 点击展开')
      effortToggle.classList.toggle('is-open', effortPanelOpen)
      effortToggle.classList.toggle('is-warm', progress >= 0.5)
      effortToggle.classList.toggle('is-max', progress >= 0.995)
      effortToggle.classList.toggle('is-selecting', r.selecting === true)
    }
    effortDeck.hidden = !effortPanelOpen
    const W = Math.max(140, effortArc.clientWidth || 320)
    const geometry = effortGeometryFor(W)
    effortSvg.setAttribute('viewBox', '0 0 ' + W + ' ' + geometry.H)
    const path = geometry.path
    effortTrack.setAttribute('d', path)
    effortFill.setAttribute('d', path)
    effortFill.style.strokeDashoffset = String(1 - fillProgress)
    if (effortTicks) {
      effortTicks.textContent = ''
      for (let i = 0; i < count; i++) {
        const point = geometry.point(count > 1 ? i / (count - 1) : 0.5)
        const tick = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
        tick.setAttribute('x', '-2')
        tick.setAttribute('y', '-2')
        tick.setAttribute('width', '4')
        tick.setAttribute('height', '4')
        tick.setAttribute('rx', '1')
        tick.setAttribute('transform', 'translate(' + point.x.toFixed(2) + ' ' + point.y.toFixed(2) + ') rotate(' + point.deg.toFixed(2) + ')')
        tick.setAttribute('class', 'fcw-effort-tick' + (i <= index ? ' is-lit' : ''))
        effortTicks.appendChild(tick)
      }
    }
    if (effortSparkles) {
      const sparkleCount = progress >= 0.95 ? 12 : (progress >= 0.55 ? 6 : 0)
      const sparkleKey = W + '|' + sparkleCount
      if (sparkleKey !== effortSparkleKey) {
        effortSparkleKey = sparkleKey
        effortSparkles.textContent = ''
        for (let i = 0; i < sparkleCount; i++) {
          const point = geometry.point(0.08 + ((i + 0.5) / sparkleCount) * 0.86)
          const angle = i * 2.39996
          const spread = 4 + (i % 4) * 3
          const sparkle = el('span', 'fcw-effort-sparkle')
          sparkle.style.left = (point.x + Math.cos(angle) * spread) + 'px'
          sparkle.style.top = (point.y + Math.sin(angle) * spread) + 'px'
          sparkle.style.setProperty('--sparkle-size', (1.4 + (i % 3) * 0.5).toFixed(1) + 'px')
          sparkle.style.setProperty('--sparkle-delay', (-(i % 7) * 0.37).toFixed(2) + 's')
          sparkle.style.animationDuration = (2.1 + (i % 5) * 0.22).toFixed(2) + 's'
          effortSparkles.appendChild(sparkle)
        }
      }
    }
    const position = geometry.point(dragT !== null ? dragT : (count > 1 ? progress : 0.5))
    effortThumb.style.setProperty('--thumb-x', position.x + 'px')
    effortThumb.style.setProperty('--thumb-y', position.y + 'px')
    const rootStyle = getComputedStyle(document.documentElement)
    const blue = rootStyle.getPropertyValue('--fcw-codex-blue').trim() || '#4c8dff'
    const purple = rootStyle.getPropertyValue('--fcw-codex-purple').trim() || '#a56bff'
    const isOff = r.efforts[index].id === 'off' || r.efforts[index].id === 'none'
    const glow = isOff ? 'transparent' : effortMixColor(blue, purple, progress)
    effortDeck.style.setProperty('--effort-glow', glow)
    effortThumb.style.setProperty('--effort-glow', glow)
    if (effortToggle) effortToggle.style.setProperty('--effort-glow', glow)
    if (effortOrbitFill) effortOrbitFill.style.strokeDashoffset = String(1 - fillProgress)
    const sessionKey = activeSessionId || ''
    const renderKey = sessionKey + '|' + activeId
    if (!effortDrag && effortLastRendered && effortLastRendered.sessionId === sessionKey && effortLastRendered.key !== renderKey) {
      effortThumb.classList.remove('is-snapping')
      void effortThumb.offsetWidth
      effortThumb.classList.add('is-snapping')
      if (effortSnapTimer) clearTimeout(effortSnapTimer)
      effortSnapTimer = setTimeout(() => { effortSnapTimer = null; effortThumb.classList.remove('is-snapping') }, 340)
    }
    effortLastRendered = { sessionId: sessionKey, key: renderKey }
  }

  function setReasoningEffort(index) {
    const r = chatState && chatState.sessionId === activeSessionId ? chatState.reasoning : null
    if (!r || !r.available || !Array.isArray(r.efforts) || !canComposeNow() || r.selecting === true) return
    const chosen = r.efforts[clampNumber(index, 0, r.efforts.length - 1)]
    if (!chosen) return
    const sessionId = activeSessionId
    const currentId = reasoningEdit && reasoningEdit.sessionId === sessionId
      ? reasoningEdit.effort
      : (r.effort || r.defaultEffort || r.efforts[0].id)
    if (chosen.id === currentId) { updateEffortUi(); return }
    const at = Date.now()
    reasoningEdit = { sessionId, effort: chosen.id, at }
    updateEffortUi()
    setTimeout(() => {
      if (reasoningEdit && reasoningEdit.at === at) { reasoningEdit = null; updateEffortUi() }
    }, 8000)
    postCommand({ kind: 'reasoning', sessionId, effort: chosen.id }, () => {
      // Host builds before 0.4.0 only forward send/stop/open/close/list. The
      // marked send payload is consumed by the bridge and never becomes chat.
      postCommand({
        kind: 'send',
        sessionId,
        text: REASONING_PREFIX + JSON.stringify({ effort: chosen.id }),
      }, (message) => {
        if (reasoningEdit && reasoningEdit.at === at) { reasoningEdit = null; updateEffortUi() }
        if (activeSessionId === sessionId) setLocalNotice('error', '思考强度设置失败：' + message, 0)
      })
    })
  }

  function autoGrowInput() {
    inputEl.style.height = 'auto'
    const next = Math.min(inputEl.scrollHeight || 22, 110)
    inputEl.style.height = next + 'px'
    inputEl.style.overflowY = (inputEl.scrollHeight || 0) > 110 ? 'auto' : 'hidden'
  }

  function postCommand(command, onFailure) {
    const fail = typeof onFailure === 'function' ? onFailure : () => {}
    if (!base || !token) {
      fail('本地中继未配置')
      return Promise.resolve(false)
    }
    return fetch(base + '/command?token=' + encodeURIComponent(token), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
    }).then((response) => response.json().catch(() => ({ ok: false, error: 'HTTP ' + response.status })))
      .then((result) => {
        if (!result || !result.ok) {
          fail((result && result.error) || '未知错误')
          return false
        }
        return true
      })
      .catch((error) => {
        fail(error && error.message ? error.message : '未知错误')
        return false
      })
  }

  function restoreDraft(text, message) {
    if (!draft) {
      draft = text
      inputEl.value = text
      if (activeSessionId) drafts.set(activeSessionId, text)
      autoGrowInput()
      updateComposer()
    }
    setLocalNotice('error', message, 0)
  }

  function sendDraft() {
    if (!canComposeNow()) return
    const text = draft.trim()
    if (!text) return
    const sessionId = activeSessionId
    chime.unlock()
    setLocalNotice(null)
    const n = pageNotice()
    if (n) dismissedNoticeId = n.id
    draft = ''
    inputEl.value = ''
    drafts.set(sessionId, '')
    autoGrowInput()
    stick = true
    updateComposer()
    postCommand({ kind: 'send', sessionId, text }, (message) => {
      restoreDraft(text, '消息发送失败：' + message)
    })
  }

  function stopGeneration() {
    if (!pageConnected || !activeSessionId || !chatState || chatState.running !== true) return
    postCommand({ kind: 'stop', sessionId: activeSessionId }, (message) => {
      setLocalNotice('error', '无法停止生成：' + message, 0)
    })
  }

  /* ---------------------------------------------------------------- */
  /* Home contacts                                                     */
  /* ---------------------------------------------------------------- */

  function rowEl(sessionId) {
    const rows = homeList.children
    for (let i = 0; i < rows.length; i++) {
      if (rows[i] && rows[i].dataset && rows[i].dataset.sessionId === sessionId) return rows[i]
    }
    return null
  }

  function rowControl(sessionId, selector) {
    const row = rowEl(sessionId)
    if (!row) return null
    try { return row.querySelector(selector) } catch (error) { return null }
  }

  function buildHomeRow(contact) {
    const row = el('div', 'fcw-contact')
    row.dataset.sessionId = contact.sessionId
    row.setAttribute('role', 'listitem')
    row.tabIndex = 0
    const title = contactTitle(contact)
    row.setAttribute('aria-label', '打开对话：' + title)
    if (contactMissing(contact)) row.classList.add('is-missing')
    if (contact.sessionId === activeSessionId) row.classList.add('is-active')

    const avBtn = el('button', 'fcw-contact-av-btn')
    avBtn.type = 'button'
    avBtn.title = '更换图标'
    avBtn.setAttribute('aria-label', '更换「' + title + '」的图标')
    avBtn.appendChild(avatarElement(contact.icon, 32, contact.avatar))
    avBtn.addEventListener('click', (event) => {
      event.stopPropagation()
      openIconPicker(contact.sessionId, avBtn)
    })

    const main = el('div', 'fcw-contact-main')
    const top = el('div', 'fcw-contact-top')
    const nameWrap = el('div', 'fcw-contact-name-wrap')
    nameWrap.appendChild(el('div', 'fcw-contact-title', title))
    if (contact.pinned) {
      const pin = el('span', 'fcw-pin-mark')
      pin.innerHTML = PIN_GLYPH
      pin.title = '已置顶'
      nameWrap.appendChild(pin)
    }
    top.appendChild(nameWrap)
    const side = el('div', 'fcw-contact-side')
    if (contactRunning(contact)) side.appendChild(el('span', 'fcw-row-running'))
    const time = formatRowTime(contactTime(contact))
    if (time) side.appendChild(el('span', 'fcw-contact-time', time))
    top.appendChild(side)
    main.appendChild(top)

    const bottom = el('div', 'fcw-contact-bottom')
    bottom.appendChild(el('div', 'fcw-contact-preview', contactPreview(contact)))
    const more = el('button', 'fcw-contact-more')
    more.type = 'button'
    more.title = '更多操作（置顶 / 移除）'
    more.setAttribute('aria-label', '「' + title + '」的更多操作')
    more.setAttribute('aria-haspopup', 'menu')
    more.innerHTML = MORE_GLYPH
    more.addEventListener('click', (event) => {
      event.stopPropagation()
      openContextMenu(contact.sessionId, { rect: more.getBoundingClientRect(), align: 'right' })
    })
    bottom.appendChild(more)
    main.appendChild(bottom)

    row.appendChild(avBtn)
    row.appendChild(main)
    row.addEventListener('click', () => openChat(contact.sessionId))
    row.addEventListener('contextmenu', (event) => {
      event.preventDefault()
      openContextMenu(contact.sessionId, { x: event.clientX, y: event.clientY })
    })
    row.addEventListener('keydown', (event) => {
      if (event.target !== row) return
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        openChat(contact.sessionId)
      } else if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
        event.preventDefault()
        const rect = row.getBoundingClientRect()
        openContextMenu(contact.sessionId, { rect, align: 'right' })
      }
    })
    return row
  }

  function updateHomeRow(sessionId) {
    const row = rowEl(sessionId)
    const contact = findContact(sessionId)
    if (!row || !contact) return
    row.classList.toggle('is-active', activeSessionId === sessionId)
    const preview = row.querySelector('.fcw-contact-preview')
    if (preview) preview.textContent = contactPreview(contact)
    const timeEl = row.querySelector('.fcw-contact-time')
    const timeText = formatRowTime(contactTime(contact))
    if (timeEl) {
      timeEl.textContent = timeText
      timeEl.hidden = !timeText
    } else if (timeText) {
      const side = row.querySelector('.fcw-contact-side')
      if (side) side.appendChild(el('span', 'fcw-contact-time', timeText))
    }
    const running = contactRunning(contact)
    const spinner = row.querySelector('.fcw-row-running')
    if (running && !spinner) {
      const side = row.querySelector('.fcw-contact-side')
      if (side) side.insertBefore(el('span', 'fcw-row-running'), side.firstChild)
    } else if (!running && spinner && spinner.parentNode) {
      spinner.parentNode.removeChild(spinner)
    }
  }

  function homeContactMatches(contact, query) {
    if (!contact) return false
    const row = catalogRow(contact.sessionId) || {}
    const haystack = [
      contactTitle(contact),
      contact.titleFallback,
      contact.lastText,
      contactPreview(contact),
      row.title,
      row.displayTitle,
      row.project,
      row.cwd,
      row.workspaceTitle,
      row.workspacePath,
    ].join(' ').toLowerCase()
    return haystack.indexOf(query) >= 0
  }

  function updateHomeSearchUi() {
    const active = view === 'home' && homeSearchOpen
    if (homeSearchWrap) homeSearchWrap.hidden = !active
    if (homeSearchBtn) homeSearchBtn.setAttribute('aria-expanded', active ? 'true' : 'false')
    if (homeSearchClear) homeSearchClear.hidden = !(homeSearch && homeSearch.value !== '')
  }

  function setHomeSearch(open, moveFocus) {
    homeSearchOpen = open === true
    if (!homeSearchOpen && homeSearch) homeSearch.value = ''
    updateHomeSearchUi()
    if (view === 'home') renderHome()
    if (moveFocus === false) return
    window.requestAnimationFrame(() => {
      try {
        if (homeSearchOpen && homeSearch) homeSearch.focus({ preventScroll: true })
        else if (homeSearchBtn) homeSearchBtn.focus({ preventScroll: true })
      } catch (error) { /* ignore */ }
    })
  }

  function renderHome(options) {
    const active = document.activeElement
    let focusSessionId = null
    let focusKind = null
    if (active && homeList.contains(active)) {
      const row = active.closest ? active.closest('.fcw-contact') : null
      if (row) {
        focusSessionId = row.dataset.sessionId || null
        if (active.classList.contains('fcw-contact-av-btn')) focusKind = 'avatar'
        else if (active.classList.contains('fcw-contact-more')) focusKind = 'more'
        else if (active === row) focusKind = 'row'
      }
    }
    const all = sortedContacts()
    const query = homeSearch ? homeSearch.value.trim().toLowerCase() : ''
    const list = query ? all.filter((contact) => homeContactMatches(contact, query)) : all
    const searching = homeSearchOpen && query !== ''
    homeEmpty.hidden = all.length > 0
    if (homeSearchEmpty) homeSearchEmpty.hidden = !(all.length > 0 && searching && list.length === 0)
    homeList.hidden = list.length === 0
    homeList.textContent = ''
    for (let i = 0; i < list.length; i++) homeList.appendChild(buildHomeRow(list[i]))
    if (options && options.focusSessionId) {
      focusSessionId = options.focusSessionId
      focusKind = options.focusKind || 'row'
    }
    if (focusSessionId) {
      window.requestAnimationFrame(() => {
        try {
          const row = rowEl(focusSessionId)
          if (!row) return
          if (focusKind === 'avatar') {
            const btn = row.querySelector('.fcw-contact-av-btn')
            if (btn) btn.focus({ preventScroll: true })
          } else if (focusKind === 'more') {
            const btn = row.querySelector('.fcw-contact-more')
            if (btn) btn.focus({ preventScroll: true })
          } else {
            row.focus({ preventScroll: true })
          }
        } catch (error) { /* ignore */ }
      })
    }
  }

  /* ---------------------------------------------------------------- */
  /* Add picker                                                        */
  /* ---------------------------------------------------------------- */

  function requestCatalog(force) {
    if (!pageConnected) return
    const now = Date.now()
    if (!force && now - lastListAt < 1600) return
    lastListAt = now
    postCommand({ kind: 'list' }, null)
  }

  function pickerRowText(row) {
    return [row.title, row.displayTitle, row.project, row.cwd, row.workspaceTitle, row.workspacePath]
      .join(' ').toLowerCase()
  }

  function pickerMatches(row, query) {
    return !query || pickerRowText(row).indexOf(query) >= 0
  }

  function pickerBaseRows() {
    return catalog.filter((row) => pickerArchived || !row.archived)
  }

  function pickerArchivedTotal() {
    let count = 0
    for (let i = 0; i < catalog.length; i++) if (catalog[i].archived) count += 1
    return count
  }

  /* The number of rows revealed at once adapts to the visible list height and
     is clamped to the requested 5–10 window. */
  function pickerBatchSize() {
    const rect = pickerList.getBoundingClientRect()
    const height = rect.height > 0 ? rect.height : Math.max(260, window.innerHeight - 150)
    const fit = Math.floor((height - 46) / 60)
    return Math.max(5, Math.min(10, fit > 0 ? fit : 5))
  }

  // Reveal one screenful at a time without ever leaving a tiny trailing page:
  // keep each step in 5–10 rows, and let the final step include the rest when
  // it is already no larger than one comfortable page.
  function nextPickerShown(current, total, batch) {
    if (current >= total) return total
    const remaining = total - current
    if (remaining <= 10) return total
    return Math.min(total, current + Math.max(5, Math.min(batch, remaining - 10)))
  }

  function pickerGroups(rows) {
    const byKey = new Map()
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      const key = row.workspaceKey || ('fallback:' + (row.workspacePath || row.cwd || row.project || 'ungrouped'))
      let group = byKey.get(key)
      if (!group) {
        group = {
          key,
          title: row.workspaceTitle || row.project || '未归入工作区',
          path: row.workspacePath || row.cwd || '',
          order: Number.isFinite(row.workspaceOrder) ? row.workspaceOrder : 1000000 + byKey.size,
          seq: byKey.size,
          rows: [],
          archivedCount: 0,
        }
        byKey.set(key, group)
      }
      group.rows.push(row)
      if (row.archived) group.archivedCount += 1
    }
    return Array.from(byKey.values()).sort((a, b) => (a.order - b.order) || (a.seq - b.seq))
  }

  function pickerEmptyState() {
    if (!pageConnected) return { loading: true, title: '正在连接 DSH…', hint: '桌面悬浮窗正在等待 DSH 页面连接，连上后会自动读取对话列表。' }
    if (catalog.length === 0 && catalogPhase !== 'ready') return { loading: true, title: '正在读取 DSH 对话…', hint: '首次读取可能需要几秒，请稍候。' }
    if (catalog.length === 0) return { loading: false, title: '还没有可添加的对话', hint: '先在 DSH 里新建一个对话，然后回到这里点右上角的 ＋。' }
    const query = pickerSearch.value.trim().toLowerCase()
    if (query) {
      const base = pickerBaseRows()
      if (!base.some((row) => pickerMatches(row, query)) && !pickerArchived) {
        const hidden = catalog.filter((row) => row.archived && pickerMatches(row, query)).length
        if (hidden > 0) {
          return { loading: false, title: '没有找到匹配的未归档对话', hint: '有 ' + hidden + ' 条已归档对话也匹配；打开「显示归档」查看。' }
        }
      }
      return { loading: false, title: '没有找到匹配的对话', hint: '换个关键词，或者清空搜索。' }
    }
    const archivedTotal = pickerArchivedTotal()
    if (!pickerArchived && archivedTotal > 0) {
      return { loading: false, title: '没有未归档的对话', hint: '打开上方「显示归档」，可以查看 ' + archivedTotal + ' 条已归档对话。' }
    }
    if (pickerArchived && archivedTotal === 0) {
      return { loading: false, title: '没有已归档的对话', hint: '关闭「显示归档」查看全部未归档对话。' }
    }
    return { loading: false, title: '没有可添加的对话', hint: '稍后再试一次。' }
  }

  function buildPickerRow(row, enterIndex) {
    const contact = findContact(row.id)
    const added = !!contact
    const archived = row.archived === true
    const node = el('div', 'fcw-contact' + (added ? ' is-added' : '') + (archived ? ' is-archived' : ''))
    if (typeof enterIndex === 'number') {
      node.classList.add('is-entering')
      node.style.setProperty('--enter-i', String(Math.min(10, Math.max(0, enterIndex))))
    }
    node.dataset.sessionId = row.id
    node.setAttribute('role', 'listitem')
    node.tabIndex = 0
    node.setAttribute('aria-label', (added ? '打开' : '添加') + (archived ? '已归档对话：' : '对话：') + row.title)
    node.appendChild(avatarElement(added ? contact.icon : guessIcon(row.title), 32, added ? contact.avatar : ''))

    const main = el('div', 'fcw-contact-main')
    const top = el('div', 'fcw-contact-top')
    top.appendChild(el('div', 'fcw-contact-title', row.title))
    const side = el('div', 'fcw-contact-side')
    if (archived) side.appendChild(el('span', 'fcw-archived-badge', '已归档'))
    if (row.running) side.appendChild(el('span', 'fcw-row-running'))
    const time = formatRowTime(row.updatedAt)
    if (time) side.appendChild(el('span', 'fcw-contact-time', time))
    top.appendChild(side)
    main.appendChild(top)
    const bottom = el('div', 'fcw-contact-bottom')
    bottom.appendChild(el('div', 'fcw-contact-preview', row.project || row.cwd || 'DSH 对话'))
    main.appendChild(bottom)
    node.appendChild(main)
    node.appendChild(el('span', 'fcw-add-chip' + (added ? ' is-added' : ''), added ? '已添加' : '添加'))

    const choose = () => {
      if (findContact(row.id)) {
        openChat(row.id)
        return
      }
      addContactFromCatalog(row)
      renderHome()
      renderPicker()
      openChat(row.id)
    }
    node.addEventListener('click', choose)
    node.addEventListener('keydown', (event) => {
      if (event.target !== node) return
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        choose()
      }
    })
    return node
  }

  function updatePickerToolbar() {
    if (!pickerArchiveToggle) return
    const archived = pickerArchivedTotal()
    pickerArchiveToggle.setAttribute('aria-checked', pickerArchived ? 'true' : 'false')
    pickerArchiveToggle.setAttribute('aria-label', pickerArchived ? '隐藏已归档对话' : '显示已归档对话')
    pickerArchiveToggle.classList.toggle('is-on', pickerArchived)
    if (pickerArchiveCount) {
      pickerArchiveCount.hidden = archived === 0
      pickerArchiveCount.textContent = archived > 99 ? '99+' : String(archived)
    }
  }

  function focusPickerControl(selector, key) {
    window.requestAnimationFrame(() => {
      try {
        const section = pickerList.querySelector('.fcw-workspace[data-workspace-key="' + (window.CSS && CSS.escape ? CSS.escape(key) : key) + '"]')
        const target = (section && section.querySelector(selector)) || document.getElementById('pickerArchiveToggle')
        if (target) target.focus({ preventScroll: true })
      } catch (error) { /* ignore */ }
    })
  }

  function toggleWorkspace(key) {
    if (!key) return
    if (pickerOpenGroups.has(key)) {
      pickerOpenGroups.delete(key)
      pickerShownCounts.delete(key)
      renderPicker({ focusWorkspaceKey: key })
      return
    }
    pickerOpenGroups.add(key)
    pickerShownCounts.delete(key)
    renderPicker({ focusWorkspaceKey: key, animateKey: key, animateFrom: 0 })
  }

  function renderPicker(options) {
    const opts = options || {}
    const query = pickerSearch.value.trim().toLowerCase()
    pickerClear.hidden = pickerSearch.value.length === 0
    updatePickerToolbar()
    const searching = query.length > 0
    const rows = pickerBaseRows().filter((row) => pickerMatches(row, query))
    if (rows.length === 0) {
      pickerList.hidden = true
      pickerList.textContent = ''
      pickerEmpty.hidden = false
      const state = pickerEmptyState()
      pickerEmptySpinner.hidden = !state.loading
      pickerEmptyTitle.textContent = state.title
      pickerEmptyHint.textContent = state.hint
      return
    }
    pickerEmpty.hidden = true
    pickerList.hidden = false
    pickerList.textContent = ''
    pickerList.classList.toggle('is-searching', searching)
    const groups = pickerGroups(rows)
    const batch = pickerBatchSize()
    for (let g = 0; g < groups.length; g++) {
      const group = groups[g]
      const open = searching || pickerOpenGroups.has(group.key)
      let shown = 0
      if (open) {
        if (searching) shown = group.rows.length
        else {
          if (!pickerShownCounts.has(group.key)) {
            pickerShownCounts.set(group.key, nextPickerShown(0, group.rows.length, batch))
          }
          shown = Math.min(group.rows.length, Math.max(pickerShownCounts.get(group.key) || batch, 0))
        }
      }
      const section = el('section', 'fcw-workspace' + (open ? ' is-open' : ''))
      section.dataset.workspaceKey = group.key
      const head = el('button', 'fcw-workspace-head')
      head.type = 'button'
      head.setAttribute('aria-expanded', open ? 'true' : 'false')
      head.title = group.path || group.title
      const chevron = el('span', 'fcw-workspace-chevron')
      chevron.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>'
      head.appendChild(chevron)
      const folder = el('span', 'fcw-workspace-icon')
      folder.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 7.4a2 2 0 0 1 2-2h4l2 2.2h7a2 2 0 0 1 2 2v7.9a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V7.4Z"/></svg>'
      head.appendChild(folder)
      head.appendChild(el('span', 'fcw-workspace-title', group.title))
      const meta = el('span', 'fcw-workspace-meta')
      if (group.archivedCount > 0) meta.appendChild(el('span', 'fcw-workspace-archived', '归档 ' + group.archivedCount))
      meta.appendChild(el('span', 'fcw-workspace-count', String(group.rows.length)))
      head.appendChild(meta)
      head.addEventListener('click', () => toggleWorkspace(group.key))
      section.appendChild(head)
      if (open) {
        const body = el('div', 'fcw-workspace-body')
        body.setAttribute('role', 'group')
        body.setAttribute('aria-label', group.title)
        const animate = opts.animateKey === group.key
        for (let i = 0; i < shown; i++) {
          const enterIndex = animate && i >= (opts.animateFrom || 0) ? i - (opts.animateFrom || 0) : undefined
          body.appendChild(buildPickerRow(group.rows[i], enterIndex))
        }
        if (shown < group.rows.length) {
          const more = el('button', 'fcw-workspace-more')
          more.type = 'button'
          more.dataset.workspaceMore = group.key
          more.textContent = '展开更多 · 还有 ' + (group.rows.length - shown) + ' 条'
          more.setAttribute('aria-label', '在「' + group.title + '」中再展开 ' + Math.min(batch, group.rows.length - shown) + ' 条，还有 ' + (group.rows.length - shown) + ' 条')
          more.addEventListener('click', (event) => {
            event.stopPropagation()
            const current = Math.max(shown, pickerShownCounts.get(group.key) || shown)
            pickerShownCounts.set(group.key, nextPickerShown(current, group.rows.length, pickerBatchSize()))
            renderPicker({ animateKey: group.key, animateFrom: shown, focusMoreKey: group.key })
          })
          body.appendChild(more)
        }
        section.appendChild(body)
      }
      pickerList.appendChild(section)
    }
    if (opts.focusWorkspaceKey) focusPickerControl('.fcw-workspace-head', opts.focusWorkspaceKey)
    if (opts.focusMoreKey) focusPickerControl('.fcw-workspace-more', opts.focusMoreKey)
  }

  /* ---------------------------------------------------------------- */
  /* Chat opening / session switching                                  */
  /* ---------------------------------------------------------------- */

  function requestOpen(sessionId, force) {
    if (!pageConnected || !sessionId) return
    const key = (pageClientId || 'page') + '|' + sessionId
    if (!force && openedKey === key) return
    openedKey = key
    lastOpenAt = Date.now()
    postCommand({ kind: 'open', sessionId }, () => {
      if (openedKey === key) openedKey = ''
    })
  }

  function openChat(sessionId) {
    const contact = findContact(sessionId)
    if (!contact) return
    const switched = activeSessionId !== sessionId
    if (activeSessionId && activeSessionId !== sessionId) drafts.set(activeSessionId, draft)
    if (switched) {
      activeSessionId = sessionId
      if (timelineOpen) setTimelineOpen(false, false)
      timelineHistoryError = false
      historyRequestAt = 0
      chatState = null
      expandedAssistantRuns = new Set()
      expandedImageGroups = new Set()
      chimeSessionId = null
      lastChimeSeq = null
      prevRunning = false
      done = false
      dismissedNoticeId = ''
      setLocalNotice(null)
      draft = drafts.get(sessionId) || ''
      inputEl.value = draft
      autoGrowInput()
      focusInputOnReadyFor = sessionId
    } else if (!chatState || chatState.openState !== 'ready') {
      focusInputOnReadyFor = sessionId
    }
    if (!chatState && pageActiveSessionId === sessionId && pageStateCache && pageStateCache.sessionId === sessionId) {
      applyChatState(pageStateCache)
    }
    setView('chat')
    if (pageConnected) {
      requestOpen(sessionId, pageActiveSessionId !== sessionId)
    } else if (!base || !token) {
      // no relay configuration; nothing to open
    }
    window.requestAnimationFrame(() => {
      try {
        if (!inputEl.disabled) inputEl.focus({ preventScroll: true })
        else navBack.focus({ preventScroll: true })
      } catch (error) { /* ignore */ }
    })
  }

  /* ---------------------------------------------------------------- */
  /* Context menu and icon picker                                      */
  /* ---------------------------------------------------------------- */

  function placePopup(popup, anchor, options) {
    popup.style.left = '0px'
    popup.style.top = '0px'
    popup.hidden = false
    const wr = win.getBoundingClientRect()
    const pw = popup.offsetWidth
    const ph = popup.offsetHeight
    let left = 0
    let top = 0
    if (anchor && anchor.rect) {
      const ar = anchor.rect
      left = options && options.align === 'right' ? ar.right - wr.left - pw : ar.left - wr.left
      top = ar.bottom - wr.top + 6
      if (top + ph > wr.height - 8) top = ar.top - wr.top - ph - 6
    } else if (anchor && (typeof anchor.x === 'number' || typeof anchor.y === 'number')) {
      left = (anchor.x || 0) - wr.left
      top = (anchor.y || 0) - wr.top
      if (left + pw > wr.width - 8) left = (anchor.x || 0) - wr.left - pw
      if (top + ph > wr.height - 8) top = (anchor.y || 0) - wr.top - ph
    }
    left = clampNumber(left, 8, wr.width - pw - 8)
    top = clampNumber(top, 8, wr.height - ph - 8)
    popup.style.left = Math.round(left) + 'px'
    popup.style.top = Math.round(top) + 'px'
  }

  function closeContextMenu(restoreFocus) {
    const id = ctxFor
    ctxFor = null
    ctxMenu.hidden = true
    if (restoreFocus && id && view === 'home') {
      window.requestAnimationFrame(() => {
        try {
          const row = rowEl(id)
          if (row) row.focus({ preventScroll: true })
        } catch (error) { /* ignore */ }
      })
    }
  }

  function openContextMenu(sessionId, anchor) {
    const contact = findContact(sessionId)
    if (!contact) return
    closeIconPicker(false)
    ctxFor = sessionId
    ctxPinLabel.textContent = contact.pinned ? '取消置顶' : '置顶'
    ctxPin.classList.toggle('is-pinned', contact.pinned)
    ctxPin.setAttribute('aria-checked', contact.pinned ? 'true' : 'false')
    placePopup(ctxMenu, anchor)
    window.requestAnimationFrame(() => {
      try { ctxPin.focus({ preventScroll: true }) } catch (error) { /* ignore */ }
    })
  }

  function togglePin(sessionId) {
    const contact = findContact(sessionId)
    if (!contact) return
    contact.pinned = !contact.pinned
    contact.pinnedAt = contact.pinned ? Date.now() : 0
    saveContacts()
    renderHome({ focusSessionId: sessionId, focusKind: 'row' })
    showToast(contact.pinned ? '已置顶' : '已取消置顶')
  }

  function closeIconPicker(restoreFocus) {
    const id = iconPickerFor
    iconPickerFor = null
    iconPicker.hidden = true
    if (restoreFocus && id) {
      window.requestAnimationFrame(() => {
        try {
          if (view === 'chat' && activeSessionId === id) {
            contactAvatar.focus({ preventScroll: true })
          } else if (view === 'home') {
            const btn = rowControl(id, '.fcw-contact-av-btn')
            if (btn) btn.focus({ preventScroll: true })
            else {
              const row = rowEl(id)
              if (row) row.focus({ preventScroll: true })
            }
          }
        } catch (error) { /* ignore */ }
      })
    }
  }

  function updateIconPickerCustom(contact) {
    if (!iconCustomBtn || !iconCustomPreview) return
    const custom = !!(contact && contact.avatar)
    iconCustomPreview.textContent = ''
    if (custom) {
      const image = document.createElement('img')
      image.src = contact.avatar
      image.alt = ''
      image.draggable = false
      iconCustomPreview.appendChild(image)
    } else {
      iconCustomPreview.innerHTML = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>'
    }
    iconCustomBtn.classList.toggle('is-selected', custom)
    iconCustomBtn.setAttribute('aria-pressed', custom ? 'true' : 'false')
    if (iconCustomClear) iconCustomClear.hidden = !custom
  }

  function openIconPicker(sessionId, anchorEl) {
    const contact = findContact(sessionId)
    if (!contact) return
    closeContextMenu(false)
    iconPickerFor = sessionId
    iconGrid.textContent = ''
    const usingCustom = !!contact.avatar
    for (let i = 0; i < ICON_PRESETS.length; i++) {
      const preset = ICON_PRESETS[i]
      const selected = !usingCustom && contact.icon === preset.key
      const choice = el('button', 'fcw-icon-choice' + (selected ? ' is-selected' : ''))
      choice.type = 'button'
      choice.dataset.icon = preset.key
      choice.setAttribute('role', 'option')
      choice.setAttribute('aria-selected', selected ? 'true' : 'false')
      choice.title = preset.label
      choice.appendChild(avatarElement(preset.key, 36))
      choice.appendChild(el('span', null, preset.label))
      choice.addEventListener('click', (event) => {
        event.stopPropagation()
        chooseIcon(preset.key)
      })
      iconGrid.appendChild(choice)
    }
    updateIconPickerCustom(contact)
    let anchor = null
    if (anchorEl && anchorEl.getBoundingClientRect) {
      anchor = { rect: anchorEl.getBoundingClientRect() }
    } else if (view === 'home') {
      const btn = rowControl(sessionId, '.fcw-contact-av-btn')
      if (btn) anchor = { rect: btn.getBoundingClientRect() }
    } else if (view === 'chat' && activeSessionId === sessionId) {
      anchor = { rect: contactAvatar.getBoundingClientRect() }
    }
    placePopup(iconPicker, anchor)
    window.requestAnimationFrame(() => {
      try {
        const selected = usingCustom
          ? iconCustomBtn
          : (iconGrid.querySelector('.fcw-icon-choice.is-selected') || iconGrid.querySelector('.fcw-icon-choice'))
        if (selected) selected.focus({ preventScroll: true })
      } catch (error) { /* ignore */ }
    })
  }

  function chooseIcon(key) {
    const id = iconPickerFor
    const contact = id ? findContact(id) : null
    if (!contact) {
      closeIconPicker(false)
      return
    }
    if (!PRESET_MAP[key]) return
    contact.icon = key
    contact.avatar = ''
    saveContacts()
    closeIconPicker(false)
    updateHeader()
    if (view === 'home') {
      renderHome({ focusSessionId: id, focusKind: 'avatar' })
    } else if (view === 'add') {
      renderPicker()
    } else if (view === 'chat' && activeSessionId === id) {
      window.requestAnimationFrame(() => {
        try { contactAvatar.focus({ preventScroll: true }) } catch (error) { /* ignore */ }
      })
    }
    showToast('图标已更新')
  }

  function removeContact(sessionId) {
    const contact = findContact(sessionId)
    if (!contact) return
    contacts = contacts.filter((item) => item.sessionId !== sessionId)
    drafts.delete(sessionId)
    saveContacts()
    if (activeSessionId === sessionId) {
      activeSessionId = null
      chatState = null
      openedKey = ''
      chimeSessionId = null
      lastChimeSeq = null
      prevRunning = false
      done = false
      focusInputOnReadyFor = null
      dismissedNoticeId = ''
      setLocalNotice(null)
      draft = ''
      inputEl.value = ''
      autoGrowInput()
      if (pageConnected) postCommand({ kind: 'close', sessionId }, null)
    }
    if (view === 'chat') {
      setView('home')
      focusCurrentView()
    } else if (view === 'add') {
      renderPicker()
    } else if (view === 'home') {
      renderHome()
    }
    showToast('已从悬浮窗移除（DSH 会话保留）')
    updateHeader()
    updateComposer()
    updateLauncher()
  }

  /* ---------------------------------------------------------------- */
  /* Floating bubble: states, drag, snap                               */
  /* ---------------------------------------------------------------- */

  function isChatActive() {
    return !!(pageConnected && activeSessionId && chatState &&
      (chatState.busy === true || chatState.running === true))
  }

  function updateLauncher() {
    const active = isChatActive()
    const offline = !pageConnected
    const showDone = done && !active && !offline
    launcher.classList.toggle('is-busy', active && !offline)
    launcher.classList.toggle('is-done', showDone)
    launcher.classList.toggle('is-offline', offline)
    let label = '打开悬浮聊天窗'
    if (active && !offline) label = '模型思考中 · 点击打开悬浮聊天窗'
    else if (showDone) label = '任务已完成 · 点击打开悬浮聊天窗'
    else if (offline) label = '正在连接 DSH'
    launcher.setAttribute('aria-label', label)
    launcher.title = label
  }

  function applyCollapsed(next) {
    const nextCollapsed = next === true
    const wasCollapsed = collapsed
    modeSet = true
    collapsed = nextCollapsed
    win.hidden = collapsed
    launcher.hidden = !collapsed
    if (collapsed) {
      closeContextMenu(false)
      closeIconPicker(false)
      if (timelineOpen) setTimelineOpen(false, false)
      if (homeToast) homeToast.hidden = true
      updateLauncher()
      if (!wasCollapsed) {
        window.requestAnimationFrame(() => {
          try { launcher.focus({ preventScroll: true }) } catch (error) { /* ignore */ }
        })
      }
      return
    }
    done = false
    updateHeader()
    if (view === 'home') renderHome()
    else if (view === 'add') renderPicker()
    else if (view === 'chat') {
      stick = true
      renderChat()
      updateComposer()
    } else {
      updateSoundUi()
    }
    updateLauncher()
    window.requestAnimationFrame(() => {
      if (view === 'chat') messagesEl.scrollTop = messagesEl.scrollHeight
      if (!wasCollapsed) return
      try {
        if (view === 'chat') {
          if (!inputEl.disabled) inputEl.focus({ preventScroll: true })
          else navBack.focus({ preventScroll: true })
        } else if (view === 'add') {
          pickerSearch.focus({ preventScroll: true })
        } else if (view === 'settings') {
          navBack.focus({ preventScroll: true })
        } else {
          const row = activeSessionId ? rowEl(activeSessionId) : null
          if (row) row.focus({ preventScroll: true })
          else addBtn.focus({ preventScroll: true })
        }
      } catch (error) { /* ignore */ }
    })
  }

  let bubbleDrag = null

  function endBubbleDrag(event, cancelled) {
    if (!bubbleDrag) return
    const info = bubbleDrag
    bubbleDrag = null
    try { launcher.releasePointerCapture && launcher.releasePointerCapture(event.pointerId) } catch (error) { /* ignore */ }
    if (!overlay) return
    if (cancelled) overlay.bubbleDragCancel()
    else overlay.bubbleDragEnd(info.moved)
  }

  /* ---------------------------------------------------------------- */
  /* Sound settings                                                    */
  /* ---------------------------------------------------------------- */

  function updateAvatarUi(message, isError) {
    if (!aiAvatarPreview) return
    aiAvatarPreview.textContent = ''
    if (aiAvatar) {
      const image = document.createElement('img')
      image.src = aiAvatar
      image.alt = ''
      image.draggable = false
      aiAvatarPreview.appendChild(image)
    } else {
      aiAvatarPreview.innerHTML = WHALE_GLYPH_SMALL
    }
    if (aiAvatarResetBtn) aiAvatarResetBtn.hidden = !aiAvatar
    if (aiAvatarHint) {
      if (!aiAvatarHint.dataset.default) aiAvatarHint.dataset.default = aiAvatarHint.textContent
      aiAvatarHint.textContent = message || aiAvatarHint.dataset.default || ''
      aiAvatarHint.classList.toggle('is-error', !!message && isError === true)
    }
  }

  function buildSoundGrid() {
    if (!soundGrid) return
    soundGrid.textContent = ''
    for (const preset of SOUND_PRESETS) {
      const button = el('button', 'fcw-sound-choice')
      button.type = 'button'
      button.setAttribute('role', 'radio')
      button.dataset.sound = preset.id
      button.title = preset.name + ' · ' + preset.en
      const glyph = el('span', 'fcw-sound-glyph')
      glyph.innerHTML = SOUND_WAVE_GLYPH
      glyph.setAttribute('aria-hidden', 'true')
      button.appendChild(glyph)
      const copy = el('span', 'fcw-sound-copy')
      copy.appendChild(el('span', 'fcw-sound-name', preset.name))
      copy.appendChild(el('span', 'fcw-sound-note', preset.note))
      button.appendChild(copy)
      button.addEventListener('click', () => chooseSound(preset.id, true))
      button.addEventListener('keydown', (event) => {
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].indexOf(event.key) < 0) return
        event.preventDefault()
        const buttons = Array.prototype.slice.call(soundGrid.querySelectorAll('.fcw-sound-choice'))
        let index = buttons.indexOf(button)
        if (index < 0) return
        if (event.key === 'Home') index = 0
        else if (event.key === 'End') index = buttons.length - 1
        else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') index = (index - 1 + buttons.length) % buttons.length
        else index = (index + 1) % buttons.length
        buttons[index].focus()
        chooseSound(buttons[index].dataset.sound, true)
      })
      soundGrid.appendChild(button)
    }
  }

  function chooseSound(id, withPreview) {
    const preset = soundPreset(id)
    soundChoice = preset.id
    saveSound(soundEnabled, soundChoice, soundVolume)
    updateSoundUi()
    if (withPreview !== false) {
      chime.unlock()
      chime.play(soundChoice, soundVolume)
    }
  }

  function updateSoundUi() {
    const preset = soundPreset(soundChoice)
    soundSwitch.setAttribute('aria-checked', soundEnabled ? 'true' : 'false')
    soundHint.textContent = soundEnabled
      ? '已开启：新的正文到达时播放「' + preset.name + '」。'
      : '已关闭（默认）：不会播放提示音；仍可试听。'
    if (previewLabel) previewLabel.textContent = '试听 · ' + preset.name
    if (previewBtn) previewBtn.setAttribute('aria-label', '试听提示音：' + preset.name)
    if (soundVolumeRange) {
      soundVolumeRange.value = String(soundVolume)
      soundVolumeRange.style.setProperty('--sound-fill', soundVolume + '%')
      soundVolumeRange.setAttribute('aria-valuetext', soundVolume + '%')
    }
    if (soundVolumeValue) soundVolumeValue.textContent = String(soundVolume)
    if (soundGrid) {
      const choices = soundGrid.querySelectorAll('.fcw-sound-choice')
      for (let i = 0; i < choices.length; i++) {
        const selected = choices[i].dataset.sound === preset.id
        choices[i].classList.toggle('is-selected', selected)
        choices[i].setAttribute('aria-checked', selected ? 'true' : 'false')
        choices[i].tabIndex = selected ? 0 : -1
      }
    }
  }

  function toggleSound() {
    soundEnabled = !soundRef.current
    soundRef.current = soundEnabled
    saveSound(soundEnabled, soundChoice, soundVolume)
    if (soundEnabled) chime.unlock()
    updateSoundUi()
  }

  /* ---------------------------------------------------------------- */
  /* Colour themes                                                     */
  /* ---------------------------------------------------------------- */

  function loadTheme() {
    try {
      const raw = window.localStorage.getItem(THEME_KEY)
      const mapped = resolveThemeKey(raw) || 'moon-dark'
      if (raw && mapped !== raw) {
        try { window.localStorage.setItem(THEME_KEY, mapped) } catch (error) { /* ignore */ }
      }
      return mapped
    } catch (error) {
      return 'moon-dark'
    }
  }

  function saveTheme(key) {
    try { window.localStorage.setItem(THEME_KEY, key) } catch (error) { /* ignore */ }
  }

  function updateThemeUi() {
    if (!themeGrid) return
    const choices = themeGrid.querySelectorAll('.fcw-theme-choice')
    for (let i = 0; i < choices.length; i++) {
      const choice = choices[i]
      const selected = choice.dataset.theme === themeKey
      choice.classList.toggle('is-selected', selected)
      choice.setAttribute('aria-checked', selected ? 'true' : 'false')
    }
  }

  function applyTheme(key, persist) {
    themeKey = resolveThemeKey(key) || 'moon-dark'
    document.documentElement.setAttribute('data-theme', themeKey)
    if (persist !== false) saveTheme(themeKey)
    updateThemeUi()
  }

  function buildThemeGrid() {
    if (!themeGrid) return
    themeGrid.textContent = ''
    for (let i = 0; i < THEMES.length; i++) {
      const theme = THEMES[i]
      const choice = el('button', 'fcw-theme-choice')
      choice.type = 'button'
      choice.dataset.theme = theme.key
      choice.setAttribute('role', 'radio')
      choice.setAttribute('aria-checked', theme.key === themeKey ? 'true' : 'false')
      choice.title = theme.hint || theme.name
      choice.style.setProperty('--sw-base', theme.base)
      choice.style.setProperty('--sw-bg', theme.bg)
      choice.style.setProperty('--sw-accent', theme.accent)
      choice.style.setProperty('--sw-border', theme.border)
      /* Each theme is presented as a small record cover with a black vinyl
         peeking out, tying the music-derived names to the palette. */
      const cover = el('span', 'fcw-theme-cover')
      cover.setAttribute('aria-hidden', 'true')
      cover.appendChild(el('span', 'fcw-theme-vinyl'))
      choice.appendChild(cover)
      const copy = el('span', 'fcw-theme-copy')
      copy.appendChild(el('span', 'fcw-theme-name', theme.name))
      copy.appendChild(el('span', 'fcw-theme-sub', theme.sub))
      choice.appendChild(copy)
      choice.addEventListener('click', () => applyTheme(theme.key, true))
      themeGrid.appendChild(choice)
    }
    updateThemeUi()
  }

  /* ---------------------------------------------------------------- */
  /* Typography: interface font and type scale                         */
  /* ---------------------------------------------------------------- */

  function loadTypography() {
    const fallback = { font: 'claude', size: FONT_DEFAULT }
    try {
      const raw = window.localStorage.getItem(TYPO_KEY)
      if (!raw) return fallback
      const parsed = JSON.parse(raw)
      const font = parsed && FONTS.some((entry) => entry.key === parsed.font) ? parsed.font : 'claude'
      let size = parsed && Number(parsed.size)
      if (!Number.isFinite(size)) size = FONT_DEFAULT
      size = Math.max(FONT_MIN, Math.min(FONT_MAX, Math.round(size * 2) / 2))
      return { font, size }
    } catch (error) {
      return fallback
    }
  }

  function saveTypography() {
    try { window.localStorage.setItem(TYPO_KEY, JSON.stringify(typography)) } catch (error) { /* ignore */ }
  }

  function getFontManifest() {
    if (fontManifest) return Promise.resolve(fontManifest)
    if (fontManifestPromise) return fontManifestPromise
    fontManifestPromise = (async () => {
      let manifest = null
      if (overlay && typeof overlay.readFontManifest === 'function') {
        try {
          const result = await overlay.readFontManifest()
          if (result && result.ok && result.manifest) manifest = result.manifest
        } catch (error) { /* fall back to the HTTP asset route */ }
      }
      if (!manifest) {
        try {
          const response = await fetch(base + '/fonts/manifest.json', { cache: 'no-store' })
          if (response && response.ok) manifest = await response.json()
        } catch (error) { /* leave manifest empty */ }
      }
      fontManifest = manifest && manifest.fonts ? manifest : { fonts: {} }
      return fontManifest
    })()
    return fontManifestPromise
  }

  function decodeFontBytes(data) {
    if (!data) return null
    if (data instanceof ArrayBuffer) return data
    if (ArrayBuffer.isView(data)) return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)
    if (data.type === 'Buffer' && Array.isArray(data.data)) return new Uint8Array(data.data).buffer
    if (typeof data === 'string') {
      try {
        const binary = atob(data)
        const bytes = new Uint8Array(binary.length)
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
        return bytes.buffer
      } catch (error) { return null }
    }
    return null
  }

  async function readFontFiles(files) {
    if (overlay && typeof overlay.readFonts === 'function') {
      const result = await overlay.readFonts(files.map((item) => item.file))
      if (result && result.ok && Array.isArray(result.files)) {
        return result.files.map((item) => decodeFontBytes(item && item.data))
      }
    }
    if (overlay && typeof overlay.readFont === 'function') {
      const results = await Promise.all(files.map(async (item) => {
        try {
          const result = await overlay.readFont(item.file)
          return result && result.ok ? decodeFontBytes(result.data) : null
        } catch (error) { return null }
      }))
      return results
    }
    return Promise.all(files.map(async (item) => {
      try {
        const url = base + '/fonts/' + item.file.split('/').map((part) => encodeURIComponent(part)).join('/')
        const response = await fetch(url, { cache: 'force-cache' })
        if (!response || !response.ok) return null
        return await response.arrayBuffer()
      } catch (error) { return null }
    }))
  }

  function ensureFontLoaded(key) {
    if (key === 'dsh') return Promise.resolve(true)
    const font = FONTS.find((entry) => entry.key === key)
    if (!font || !font.family) return Promise.resolve(false)
    if (loadedFonts.has(key)) return Promise.resolve(loadedFonts.get(key))
    const promise = (async () => {
      try {
        const manifest = await getFontManifest()
        const spec = manifest.fonts && manifest.fonts[key]
        if (!spec || !Array.isArray(spec.files) || spec.files.length === 0) {
          loadedFonts.set(key, false)
          return false
        }
        const buffers = await readFontFiles(spec.files)
        const faces = []
        for (let i = 0; i < spec.files.length; i++) {
          const bytes = buffers[i]
          if (!bytes) continue
          const descriptor = {
            weight: spec.files[i].weight || '400',
            style: 'normal',
            display: 'swap',
          }
          if (spec.files[i].unicodeRange) descriptor.unicodeRange = spec.files[i].unicodeRange
          try {
            const face = new FontFace(font.family, bytes, descriptor)
            faces.push(face)
          } catch (error) { /* skip a malformed subset */ }
        }
        if (faces.length === 0) {
          loadedFonts.set(key, false)
          return false
        }
        const outcomes = await Promise.allSettled(faces.map((face) => face.load()))
        let registered = 0
        for (let i = 0; i < faces.length; i++) {
          if (outcomes[i] && outcomes[i].status === 'fulfilled') {
            document.fonts.add(faces[i])
            registered += 1
          }
        }
        loadedFonts.set(key, registered > 0)
        if (typography.font === key) updateTypographyUi()
        return registered > 0
      } catch (error) {
        loadedFonts.set(key, false)
        return false
      }
    })()
    loadedFonts.set(key, promise)
    return promise
  }

  function updateTypographyUi() {
    if (fontGrid) {
      const choices = fontGrid.querySelectorAll('.fcw-font-choice')
      for (let i = 0; i < choices.length; i++) {
        const choice = choices[i]
        const selected = choice.dataset.font === typography.font
        choice.classList.toggle('is-selected', selected)
        choice.setAttribute('aria-checked', selected ? 'true' : 'false')
      }
    }
    const font = FONTS.find((entry) => entry.key === typography.font) || FONTS[0]
    const sizeText = typography.size.toFixed(1)
    if (fontSizeValue) fontSizeValue.textContent = sizeText
    if (fontSizeRange) {
      fontSizeRange.value = String(typography.size)
      const percent = ((typography.size - FONT_MIN) / (FONT_MAX - FONT_MIN)) * 100
      fontSizeRange.style.setProperty('--range-fill', Math.max(0, Math.min(100, percent)).toFixed(2) + '%')
    }
    if (fontSizeMinus) fontSizeMinus.disabled = typography.size <= FONT_MIN
    if (fontSizePlus) fontSizePlus.disabled = typography.size >= FONT_MAX
    if (typePreviewMeta) typePreviewMeta.textContent = (font.label + ' · ' + sizeText + ' PX').toUpperCase()
  }

  function applyTypography(next, persist) {
    const source = next && typeof next === 'object' ? next : typography
    const font = FONTS.some((entry) => entry.key === source.font) ? source.font : 'claude'
    let size = Number(source.size)
    if (!Number.isFinite(size)) size = FONT_DEFAULT
    size = Math.max(FONT_MIN, Math.min(FONT_MAX, Math.round(size * 2) / 2))
    typography = { font, size }
    const root = document.documentElement
    root.setAttribute('data-font', font)
    root.style.setProperty('--fcw-ui-scale', String(size / FONT_DEFAULT))
    if (persist !== false) saveTypography()
    updateTypographyUi()
    if (font !== 'dsh') ensureFontLoaded(font)
  }

  function nudgeFontSize(delta) {
    applyTypography({ font: typography.font, size: typography.size + delta }, true)
  }

  function buildFontGrid() {
    if (!fontGrid) return
    const cssVars = {
      claude: 'var(--fcw-font-claude)',
      dsh: 'var(--fcw-font-dsh)',
      'noto-serif': 'var(--fcw-font-serif)',
      'lxgw-wenkai': 'var(--fcw-font-wenkai)',
      'noto-sans': 'var(--fcw-font-sans)',
    }
    fontGrid.textContent = ''
    for (let i = 0; i < FONTS.length; i++) {
      const font = FONTS[i]
      const choice = el('button', 'fcw-font-choice' + (font.featured ? ' is-featured' : ''))
      choice.type = 'button'
      choice.dataset.font = font.key
      choice.setAttribute('role', 'radio')
      choice.setAttribute('aria-checked', font.key === typography.font ? 'true' : 'false')
      choice.title = font.label + ' · ' + font.note
      const sample = el('span', 'fcw-font-sample', font.sample || 'Aa')
      sample.style.fontFamily = cssVars[font.key] || 'inherit'
      sample.setAttribute('aria-hidden', 'true')
      choice.appendChild(sample)
      const copy = el('span', 'fcw-font-choice-copy')
      copy.appendChild(el('span', 'fcw-font-name', font.label))
      copy.appendChild(el('span', 'fcw-font-note', font.note))
      choice.appendChild(copy)
      if (font.tag) choice.appendChild(el('span', 'fcw-font-tag', font.tag))
      choice.addEventListener('click', () => applyTypography({ font: font.key, size: typography.size }, true))
      fontGrid.appendChild(choice)
    }
  }

  /* ---------------------------------------------------------------- */
  /* Page state (v2 snapshot from the DSH bridge)                      */
  /* ---------------------------------------------------------------- */

  function sanitizeCatalog(rows) {
    const out = []
    if (!Array.isArray(rows)) return out
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      if (!row || typeof row !== 'object' || typeof row.id !== 'string' || !row.id) continue
      const title = typeof row.title === 'string' && row.title
        ? row.title
        : (typeof row.displayTitle === 'string' && row.displayTitle ? row.displayTitle : '未命名对话')
      const cwd = typeof row.cwd === 'string' ? row.cwd : ''
      out.push({
        id: row.id,
        title,
        displayTitle: typeof row.displayTitle === 'string' ? row.displayTitle : title,
        cwd,
        project: typeof row.project === 'string' ? row.project : '',
        workspaceId: typeof row.workspaceId === 'string' ? row.workspaceId : null,
        workspaceKey: typeof row.workspaceKey === 'string' ? row.workspaceKey : '',
        workspaceTitle: typeof row.workspaceTitle === 'string' ? row.workspaceTitle : '',
        workspacePath: typeof row.workspacePath === 'string' ? row.workspacePath : '',
        workspaceOrder: Number.isFinite(row.workspaceOrder) ? row.workspaceOrder : 1000000,
        archived: row.archived === true,
        updatedAt: Number.isFinite(row.updatedAt) ? row.updatedAt : 0,
        running: row.running === true,
      })
    }
    return out
  }

  function sameCatalog(a, b) {
    if (a.length !== b.length) return false
    for (let i = 0; i < a.length; i++) {
      const x = a[i]
      const y = b[i]
      if (!y || x.id !== y.id || x.title !== y.title || x.displayTitle !== y.displayTitle ||
        x.cwd !== y.cwd || x.project !== y.project || x.updatedAt !== y.updatedAt || x.running !== y.running ||
        x.workspaceId !== y.workspaceId || x.workspaceKey !== y.workspaceKey ||
        x.workspaceTitle !== y.workspaceTitle || x.workspacePath !== y.workspacePath ||
        x.workspaceOrder !== y.workspaceOrder || x.archived !== y.archived) return false
    }
    return true
  }

  function applyCatalog(rows) {
    const next = sanitizeCatalog(rows)
    const changed = !sameCatalog(catalog, next)
    catalog = next
    let titlesChanged = false
    for (let i = 0; i < contacts.length; i++) {
      const contact = contacts[i]
      const row = catalogRow(contact.sessionId)
      if (row && row.title && contact.titleFallback !== row.title) {
        contact.titleFallback = row.title
        titlesChanged = true
      }
    }
    if (titlesChanged) saveContactsSoon()
    return changed || titlesChanged
  }

  function messagePreview(chat) {
    if (!chat || !Array.isArray(chat.messages)) return null
    for (let i = chat.messages.length - 1; i >= 0; i--) {
      const msg = chat.messages[i]
      if (!msg || (msg.role !== 'user' && msg.role !== 'assistant')) continue
      const text = compactText(mdPlain(msg.text))
      if (!text) continue
      return {
        text: text.slice(0, 600),
        time: Number.isFinite(msg.time) ? msg.time : Date.now(),
      }
    }
    return null
  }

  function lastMessageRole(chat) {
    if (!chat || !Array.isArray(chat.messages) || chat.messages.length === 0) return 'none'
    const last = chat.messages[chat.messages.length - 1]
    return last && last.role ? last.role : 'none'
  }

  function applyChatState(next) {
    if (!next || typeof next !== 'object') return false
    if (!activeSessionId || next.sessionId !== activeSessionId) return false
    const wasHistoryLoading = !!(chatState && chatState.historyLoadingOlder === true)
    const sameSession = chimeSessionId === next.sessionId
    const seq = Number.isFinite(next.chimeSeq) ? next.chimeSeq : 0
    if (!sameSession) {
      chimeSessionId = next.sessionId
      lastChimeSeq = seq
      prevRunning = false
    } else if (lastChimeSeq === null) {
      lastChimeSeq = seq
    } else if (seq > lastChimeSeq) {
      const delta = Math.min(seq - lastChimeSeq, 3)
      lastChimeSeq = seq
      if (soundRef.current) {
    for (let i = 0; i < delta; i++) chime.play(soundChoice, soundVolume)
      }
    } else if (seq < lastChimeSeq) {
      lastChimeSeq = seq
    }

    const running = next.running === true
    if (running) {
      prevRunning = true
      if (collapsed) done = false
    } else if (prevRunning) {
      prevRunning = false
      if (collapsed && pageConnected && next.openState === 'ready' && lastMessageRole(next) !== 'error') done = true
    }

    chatState = next
    if (wasHistoryLoading && next.historyLoadingOlder !== true) historyRequestAt = 0
    dismissedNoticeId = dismissedNoticeId || ''

    const contact = findContact(next.sessionId)
    if (contact) {
      let touched = false
      if (typeof next.title === 'string' && next.title && contact.titleFallback !== next.title) {
        contact.titleFallback = next.title
        touched = true
      }
      const preview = messagePreview(next)
      if (preview) {
        contact.lastText = preview.text
        contact.lastTime = preview.time
        touched = true
      }
      if (touched) saveContactsSoon()
    }

    updateHeader()
    if (view === 'chat') {
      renderChat()
      updateComposer()
      if (focusInputOnReadyFor === next.sessionId && next.openState === 'ready' && canComposeNow()) {
        focusInputOnReadyFor = null
        window.requestAnimationFrame(() => {
          try { inputEl.focus({ preventScroll: true }) } catch (error) { /* ignore */ }
        })
      }
    } else if (view === 'home') {
      if (homeSearchOpen && homeSearch && homeSearch.value.trim()) renderHome()
      else updateHomeRow(next.sessionId)
    }
    updateLauncher()
    return true
  }

  function applyPageSnapshot(data) {
    if (!data || typeof data !== 'object') return
    const wasConnected = pageConnected
    const wasClientId = pageClientId
    const v2 = data.v === 2 || Array.isArray(data.catalog)
    const online = data.connected !== false
    let appliedChat = false
    let catalogChanged = false
    let phaseChanged = false

    if (v2) {
      pageConnected = online
      if (online && typeof data.clientId === 'string' && data.clientId) pageClientId = data.clientId
      if (online) {
        const nextPhase = typeof data.catalogPhase === 'string' ? data.catalogPhase : 'pending'
        if (nextPhase !== catalogPhase) phaseChanged = true
        catalogPhase = nextPhase
        catalogChanged = applyCatalog(Array.isArray(data.catalog) ? data.catalog : [])
        pageActiveSessionId = typeof data.activeSessionId === 'string' ? data.activeSessionId : null
        pageStateCache = data.state && typeof data.state === 'object' ? data.state : null
        if (activeSessionId && pageActiveSessionId === activeSessionId && data.state &&
          typeof data.state === 'object' && data.state.sessionId === activeSessionId) {
          appliedChat = applyChatState(data.state)
        }
      } else {
        pageActiveSessionId = null
        pageStateCache = null
        if (catalogPhase !== 'pending') {
          catalogPhase = 'pending'
          phaseChanged = true
        }
      }
    } else {
      pageConnected = online
      if (online && typeof data.clientId === 'string' && data.clientId) pageClientId = data.clientId
      if (online && activeSessionId && data.sessionId === activeSessionId) {
        appliedChat = applyChatState(data)
      } else if (!online) {
        pageActiveSessionId = null
        pageStateCache = null
      } else if (data.sessionId) {
        pageActiveSessionId = data.sessionId
        pageStateCache = data
      }
    }

    if (online && activeSessionId && (!wasConnected || (pageClientId && pageClientId !== wasClientId))) {
      requestOpen(activeSessionId, true)
      if (view === 'add') requestCatalog(true)
    }

    updateHeader()
    updateLauncher()

    if (view === 'home') {
      if (catalogChanged || phaseChanged || wasConnected !== pageConnected || !appliedChat) renderHome()
    } else if (view === 'add') {
      if (catalogChanged || phaseChanged || wasConnected !== pageConnected) renderPicker()
    } else if (view === 'chat') {
      if (!appliedChat) {
        renderChat()
        updateComposer()
      }
    } else if (view === 'settings') {
      updateAvatarUi()
      updateSoundUi()
    }
  }

  /* ---------------------------------------------------------------- */
  /* Transport (SSE from the Host relay)                               */
  /* ---------------------------------------------------------------- */

  function connectEvents() {
    if (typeof EventSource === 'undefined') return
    let source
    try {
      source = new EventSource(base + '/events?token=' + encodeURIComponent(token) + '&client=' + encodeURIComponent(clientId))
    } catch (error) {
      return
    }
    source.onopen = () => {
      transportOpen = true
      everConnected = true
      lastTransportAt = Date.now()
    }
    source.addEventListener('state', (event) => {
      transportOpen = true
      everConnected = true
      lastTransportAt = Date.now()
      let data
      try { data = JSON.parse(event.data) } catch (error) { return }
      applyPageSnapshot(data)
    })
    source.addEventListener('show', () => {
      if (overlay && typeof overlay.expand === 'function') overlay.expand()
    })
    source.addEventListener('bye', () => {
      if (overlay && typeof overlay.quit === 'function') overlay.quit()
    })
    source.onerror = () => {
      transportOpen = false
      applyPageSnapshot({
        v: 2,
        connected: false,
        catalog: [],
        catalogPhase: 'pending',
        activeSessionId: null,
        state: null,
      })
    }
  }

  /* ---------------------------------------------------------------- */
  /* Wiring                                                            */
  /* ---------------------------------------------------------------- */

  /* Quiet overlay scrollbar: hidden at rest, revealed only while a surface
     actually moves, then faded out. It draws over the content (no gutter and
     no layout shift) and stays draggable while visible. */
  function initScrollIndicator() {
    const thumb = BY_ID('scrollThumb')
    if (!thumb) return
    const targets = [messagesEl, settingsEl, homeList, pickerList, timelineList, BY_ID('typePreview')].filter(Boolean)
    let active = null
    let hideTimer = null
    let drag = null
    thumb.hidden = false

    const canScroll = (node) => !!node && !node.hidden && node.clientHeight > 0 &&
      node.scrollHeight > node.clientHeight + 2

    const metrics = (node) => {
      const winRect = win.getBoundingClientRect()
      const rect = node.getBoundingClientRect()
      const track = Math.max(1, rect.height - 4)
      const height = Math.max(30, Math.min(track, Math.round(track * node.clientHeight / Math.max(1, node.scrollHeight))))
      const range = Math.max(1, node.scrollHeight - node.clientHeight)
      const offset = Math.max(0, Math.min(track - height, (node.scrollTop / range) * (track - height)))
      return {
        height,
        top: Math.min(Math.max(0, win.clientHeight - height), Math.max(0, rect.top - winRect.top + 2 + offset)),
        right: Math.max(2, Math.min(12, winRect.right - rect.right + 3)),
      }
    }

    const paint = () => {
      if (!active || !canScroll(active)) return
      const m = metrics(active)
      thumb.style.height = m.height + 'px'
      thumb.style.top = m.top + 'px'
      thumb.style.right = m.right + 'px'
    }

    const hide = () => {
      if (drag) return
      if (hideTimer) { clearTimeout(hideTimer); hideTimer = null }
      active = null
      thumb.classList.remove('is-visible')
    }

    const scheduleHide = () => {
      if (hideTimer) clearTimeout(hideTimer)
      hideTimer = setTimeout(() => { hideTimer = null; hide() }, 900)
    }

    const show = (node) => {
      if (!canScroll(node)) { hide(); return }
      active = node
      paint()
      thumb.classList.add('is-visible')
      if (hideTimer) { clearTimeout(hideTimer); hideTimer = null }
      scheduleHide()
    }

    for (let i = 0; i < targets.length; i++) {
      targets[i].addEventListener('scroll', () => show(targets[i]), { passive: true })
    }

    thumb.addEventListener('pointerenter', () => {
      if (hideTimer) { clearTimeout(hideTimer); hideTimer = null }
    })
    thumb.addEventListener('pointerleave', () => {
      if (thumb.classList.contains('is-visible')) scheduleHide()
    })
    thumb.addEventListener('pointerdown', (event) => {
      if (!active || (event.pointerType === 'mouse' && event.button !== 0)) return
      event.preventDefault()
      drag = { node: active, id: event.pointerId, startY: event.clientY, startTop: active.scrollTop }
      thumb.classList.add('is-dragging')
      if (hideTimer) { clearTimeout(hideTimer); hideTimer = null }
      try { thumb.setPointerCapture(event.pointerId) } catch (error) { /* ignore */ }
    })
    thumb.addEventListener('pointermove', (event) => {
      if (!drag || event.pointerId !== drag.id) return
      const node = drag.node
      const m = metrics(node)
      const track = Math.max(1, m.height > 0 ? node.getBoundingClientRect().height - 4 - m.height : 1)
      const range = Math.max(1, node.scrollHeight - node.clientHeight)
      node.scrollTop = drag.startTop + ((event.clientY - drag.startY) / track) * range
      show(node)
    })
    const endDrag = (event) => {
      if (!drag || (event && event.pointerId !== undefined && event.pointerId !== drag.id)) return
      drag = null
      thumb.classList.remove('is-dragging')
      try { thumb.releasePointerCapture && event && thumb.releasePointerCapture(event.pointerId) } catch (error) { /* ignore */ }
      scheduleHide()
    }
    thumb.addEventListener('pointerup', endDrag)
    thumb.addEventListener('pointercancel', endDrag)

    hideScrollIndicator = hide
  }

  navBack.addEventListener('click', goBack)
  contactAvatar.addEventListener('click', () => {
    if (activeSessionId && findContact(activeSessionId)) openIconPicker(activeSessionId, contactAvatar)
  })
  addBtn.addEventListener('click', () => setView('add'))
  emptyAddBtn.addEventListener('click', () => setView('add'))
  if (homeSearchBtn) homeSearchBtn.addEventListener('click', () => setHomeSearch(!homeSearchOpen, true))
  if (homeSearch) {
    homeSearch.addEventListener('input', () => {
      updateHomeSearchUi()
      if (view === 'home') renderHome()
    })
    homeSearch.addEventListener('keydown', (event) => {
      if (event.isComposing) return
      if (event.key === 'Escape') {
        event.preventDefault()
        setHomeSearch(false, true)
      }
    })
  }
  if (homeSearchClear) homeSearchClear.addEventListener('click', () => {
    if (homeSearch) homeSearch.value = ''
    updateHomeSearchUi()
    if (view === 'home') renderHome()
    if (homeSearch) homeSearch.focus({ preventScroll: true })
  })
  if (homeSearchEmptyClear) homeSearchEmptyClear.addEventListener('click', () => {
    if (homeSearch) homeSearch.value = ''
    updateHomeSearchUi()
    if (view === 'home') renderHome()
    if (homeSearch) homeSearch.focus({ preventScroll: true })
  })
  if (timelineBtn) {
    timelineBtn.addEventListener('click', () => setTimelineOpen(!timelineOpen, true))
  }
  if (timelineSearch) {
    timelineSearch.addEventListener('pointermove', (event) => {
      if (!timelineOpen) return
      const mark = event.target && event.target.closest ? event.target.closest('.fcw-timeline-mark') : null
      if (mark) showTimelinePreview(mark)
      else hideTimelinePreview()
    })
    timelineSearch.addEventListener('pointerleave', hideTimelinePreview)
    if (timelineList) {
      timelineList.addEventListener('scroll', () => {
        if (!timelineOpen) return
        if (Date.now() - timelineBuildAt < 250) return
        if (timelineList.scrollTop <= 4) requestOlderHistory(false)
      }, { passive: true })
    }
    timelineSearch.addEventListener('focusin', (event) => {
      if (!timelineOpen) return
      const mark = event.target && event.target.closest ? event.target.closest('.fcw-timeline-mark') : null
      if (mark) showTimelinePreview(mark)
    })
    timelineSearch.addEventListener('focusout', (event) => {
      if (!timelineSearch.contains(event.relatedTarget)) hideTimelinePreview()
    })
    timelineSearch.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
      const marks = Array.prototype.slice.call(timelineList.querySelectorAll('.fcw-timeline-mark'))
      const index = marks.indexOf(document.activeElement)
      if (index < 0) return
      event.preventDefault()
      const next = marks[Math.max(0, Math.min(marks.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1)))]
      if (next) {
        setTimelineCurrent(next)
        next.focus({ preventScroll: true })
        revealTimelineMark(next)
        showTimelinePreview(next)
      }
    })
  }
  if (chatView) {
    chatView.addEventListener('click', (event) => {
      if (!timelineOpen || !timelineSearch) return
      if (composerEl && composerEl.contains(event.target)) return
      if (!timelineSearch.contains(event.target)) setTimelineOpen(false, true)
    })
  }
  settingsBtn.addEventListener('click', openSettings)
  collapseBtn.addEventListener('click', () => {
    closeContextMenu(false)
    closeIconPicker(false)
    if (overlay) overlay.collapse()
  })
  pickerSearch.addEventListener('input', renderPicker)
  pickerSearch.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      if (pickerSearch.value) {
        pickerSearch.value = ''
        renderPicker()
      } else {
        goBack()
      }
      return
    }
    if (event.key === 'ArrowDown') {
      const first = pickerList.querySelector('.fcw-contact')
      const head = pickerList.querySelector('.fcw-workspace-head')
      const target = first || head
      if (target) {
        event.preventDefault()
        target.focus({ preventScroll: true })
      }
    }
  })
  pickerClear.addEventListener('click', () => {
    pickerSearch.value = ''
    renderPicker()
    try { pickerSearch.focus({ preventScroll: true }) } catch (error) { /* ignore */ }
  })
  if (pickerArchiveToggle) {
    pickerArchiveToggle.addEventListener('click', () => {
      pickerArchived = !pickerArchived
      pickerShownCounts.clear()
      pickerList.scrollTop = 0
      renderPicker()
    })
  }
  if (iconCustomBtn) {
    iconCustomBtn.addEventListener('click', (event) => {
      event.stopPropagation()
      if (!iconPickerFor) return
      contactAvatarFileFor = iconPickerFor
      if (contactAvatarFile) {
        contactAvatarFile.value = ''
        contactAvatarFile.click()
      }
    })
  }
  if (iconCustomClear) {
    iconCustomClear.addEventListener('click', (event) => {
      event.stopPropagation()
      const id = iconPickerFor
      const contact = id ? findContact(id) : null
      if (!contact) return
      contact.avatar = ''
      saveContacts()
      closeIconPicker(false)
      updateHeader()
      if (view === 'home') renderHome({ focusSessionId: id, focusKind: 'avatar' })
      else if (view === 'add') renderPicker()
      else if (view === 'chat' && activeSessionId === id) {
        window.requestAnimationFrame(() => {
          try { contactAvatar.focus({ preventScroll: true }) } catch (error) { /* ignore */ }
        })
      }
      showAvatarMessage('已恢复预设图标。', false)
    })
  }
  if (contactAvatarFile) {
    contactAvatarFile.addEventListener('change', () => {
      const file = contactAvatarFile.files && contactAvatarFile.files[0]
      const id = contactAvatarFileFor
      contactAvatarFileFor = null
      if (!file || !id) return
      if (avatarUploadBusy) {
        contactAvatarFile.value = ''
        return
      }
      avatarUploadBusy = true
      const originView = view
      readAvatarImage(file).then((data) => {
        const contact = findContact(id)
        if (!contact) return
        const previousAvatar = contact.avatar
        contact.avatar = data
        if (!saveContacts()) {
          contact.avatar = previousAvatar
          throw new Error('头像保存失败：本地存储空间不足。')
        }
        closeIconPicker(false)
        updateHeader()
        if (view === 'home') renderHome({ focusSessionId: id, focusKind: 'avatar' })
        else if (view === 'add') renderPicker()
        else if (view === 'chat' && activeSessionId === id) {
          window.requestAnimationFrame(() => {
            try { contactAvatar.focus({ preventScroll: true }) } catch (error) { /* ignore */ }
          })
        }
        showAvatarMessage('头像已更新。', false, originView)
      }).catch((error) => {
        showAvatarMessage(error && error.message ? error.message : '头像更新失败。', true, originView)
      }).finally(() => {
        avatarUploadBusy = false
        contactAvatarFile.value = ''
      })
    })
  }
  if (aiAvatarUploadBtn) {
    aiAvatarUploadBtn.addEventListener('click', () => {
      if (!aiAvatarFile) return
      aiAvatarFile.value = ''
      aiAvatarFile.click()
    })
  }
  if (aiAvatarResetBtn) {
    aiAvatarResetBtn.addEventListener('click', () => {
      aiAvatar = ''
      saveAiAvatar('')
      updateAvatarUi('已恢复官方鲸鱼头像。', false)
      if (view === 'chat' || (view === 'settings' && priorView === 'chat')) {
        resetChatRenderState()
        renderChat()
      }
    })
  }
  if (aiAvatarFile) {
    aiAvatarFile.addEventListener('change', () => {
      const file = aiAvatarFile.files && aiAvatarFile.files[0]
      if (!file) return
      if (avatarUploadBusy) {
        aiAvatarFile.value = ''
        return
      }
      avatarUploadBusy = true
      readAvatarImage(file).then((data) => {
        const previousAi = aiAvatar
        aiAvatar = data
        if (!saveAiAvatar(data)) {
          aiAvatar = previousAi
          throw new Error('AI 头像保存失败：本地存储空间不足。')
        }
        updateAvatarUi('AI 头像已更新并保存在当前窗口。', false)
        if (view === 'chat' || (view === 'settings' && priorView === 'chat')) {
          resetChatRenderState()
          renderChat()
        }
      }).catch((error) => {
        updateAvatarUi(error && error.message ? error.message : '头像更新失败。', true)
      }).finally(() => {
        avatarUploadBusy = false
        aiAvatarFile.value = ''
      })
    })
  }
  soundSwitch.addEventListener('click', toggleSound)
  previewBtn.addEventListener('click', () => { chime.unlock(); chime.play(soundChoice, soundVolume) })
  if (soundVolumeRange) {
    soundVolumeRange.addEventListener('input', () => {
      const value = Number(soundVolumeRange.value)
      if (!Number.isFinite(value)) return
      soundVolume = Math.max(0, Math.min(100, Math.round(value)))
      saveSound(soundEnabled, soundChoice, soundVolume)
      updateSoundUi()
    })
  }
  if (fontSizeRange) {
    fontSizeRange.addEventListener('input', () => {
      applyTypography({ font: typography.font, size: Number(fontSizeRange.value) }, true)
    })
  }
  if (fontSizeMinus) fontSizeMinus.addEventListener('click', () => nudgeFontSize(-0.5))
  if (fontSizePlus) fontSizePlus.addEventListener('click', () => nudgeFontSize(0.5))
  quitBtn.addEventListener('click', () => { if (overlay) overlay.quit(); else window.close() })
  noticeClose.addEventListener('click', dismissCurrentNotice)
  sendBtn.addEventListener('click', () => {
    const running = !!(pageConnected && activeSessionId && chatState &&
      chatState.sessionId === activeSessionId && chatState.running === true)
    if (running && canComposeNow()) stopGeneration()
    else sendDraft()
  })
  if (effortToggle) {
    effortToggle.addEventListener('click', (event) => {
      event.preventDefault()
      const r = chatState && chatState.sessionId === activeSessionId ? chatState.reasoning : null
      if (!r || !r.available || !canComposeNow() || view !== 'chat') return
      const wasAtBottom = (messagesEl.scrollHeight - messagesEl.scrollTop - messagesEl.clientHeight) < 48
      effortPanelOpen = !effortPanelOpen
      updateEffortUi()
      if (effortPanelOpen && wasAtBottom) {
        window.requestAnimationFrame(() => {
          try { messagesEl.scrollTop = messagesEl.scrollHeight; stick = true } catch (error) { /* ignore */ }
        })
      }
    })
  }
  if (effortArc) {
    effortArc.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return
      const r = chatState && chatState.sessionId === activeSessionId ? chatState.reasoning : null
      if (!r || !r.available || !canComposeNow() || r.selecting === true) return
      event.preventDefault()
      const pointer = effortPointerFromEvent(event)
      effortDrag = {
        pointerId: event.pointerId,
        previewIndex: pointer.index,
        t: pointer.t,
        startX: event.clientX,
        startY: event.clientY,
        moved: false,
      }
      try { effortArc.setPointerCapture(event.pointerId) } catch (error) { /* ignore */ }
      updateEffortUi()
    })
    effortArc.addEventListener('pointermove', (event) => {
      if (!effortDrag || event.pointerId !== effortDrag.pointerId) return
      if (!effortDrag.moved && Math.sqrt(
        Math.pow(event.clientX - effortDrag.startX, 2) + Math.pow(event.clientY - effortDrag.startY, 2)
      ) >= 3) {
        effortDrag.moved = true
        effortDeck.classList.add('is-dragging')
      }
      if (effortDrag.moved) {
        const pointer = effortPointerFromEvent(event)
        effortDrag.t = pointer.t
        if (pointer.index !== effortDrag.previewIndex) {
          effortDrag.previewIndex = pointer.index
          updateEffortUi()
        } else {
          scheduleEffortPaint()
        }
      }
    })
    const finishEffortDrag = (event) => {
      if (!effortDrag || (event && event.pointerId !== undefined && event.pointerId !== effortDrag.pointerId)) return
      const drag = effortDrag
      effortDrag = null
      effortDeck.classList.remove('is-dragging')
      try {
        if (event && effortArc.releasePointerCapture) effortArc.releasePointerCapture(event.pointerId)
      } catch (error) { /* ignore */ }
      if (event && event.type === 'pointercancel') {
        updateEffortUi()
        return
      }
      setReasoningEffort(drag.previewIndex)
    }
    effortArc.addEventListener('pointerup', finishEffortDrag)
    effortArc.addEventListener('pointercancel', finishEffortDrag)
    window.addEventListener('pointerup', finishEffortDrag)
    window.addEventListener('pointercancel', finishEffortDrag)
    effortArc.addEventListener('keydown', (event) => {
      const r = chatState && chatState.sessionId === activeSessionId ? chatState.reasoning : null
      if (!r || !r.available || !canComposeNow() || r.selecting === true) return
      const currentId = reasoningEdit && reasoningEdit.sessionId === activeSessionId
        ? reasoningEdit.effort
        : (r.effort || r.defaultEffort || r.efforts[0].id)
      let index = r.efforts.findIndex((effort) => effort.id === currentId)
      if (index < 0) index = 0
      let next = index
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = Math.min(r.efforts.length - 1, index + 1)
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = Math.max(0, index - 1)
      else if (event.key === 'Home') next = 0
      else if (event.key === 'End') next = r.efforts.length - 1
      else return
      event.preventDefault()
      event.stopPropagation()
      if (next !== index) setReasoningEffort(next)
    })
  }
  inputEl.addEventListener('input', () => {
    draft = inputEl.value
    if (activeSessionId) drafts.set(activeSessionId, draft)
    autoGrowInput()
    updateComposer()
  })
  inputEl.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.shiftKey) return
    if (event.isComposing || event.keyCode === 229) return
    event.preventDefault()
    sendDraft()
  })
  messagesEl.addEventListener('scroll', () => {
    stick = (messagesEl.scrollHeight - messagesEl.scrollTop - messagesEl.clientHeight) < 48
  })
  messagesEl.addEventListener('click', (event) => {
    const target = event.target
    if (!target || typeof target.closest !== 'function') return
    const fileLink = target.closest('button.fcw-md-filelink[data-md-path]')
    if (fileLink) {
      event.preventDefault()
      openLocalTarget(fileLink.dataset.mdPath)
      return
    }
    const link = target.closest('a.fcw-md-link')
    if (link) {
      event.preventDefault()
      openExternalTarget(link.getAttribute('href') || '')
      return
    }
    const localImage = target.closest('img.fcw-md-img[data-md-path]')
    if (localImage) {
      event.preventDefault()
      openLocalTarget(localImage.dataset.mdPath || '')
      return
    }
    const image = target.closest('img.fcw-md-img[data-md-url]')
    if (image) {
      event.preventDefault()
      openExternalTarget(image.dataset.mdUrl || '')
    }
  })

  ctxPin.addEventListener('click', () => {
    const id = ctxFor
    closeContextMenu(false)
    if (id) togglePin(id)
  })
  ctxIcon.addEventListener('click', () => {
    const id = ctxFor
    closeContextMenu(false)
    if (!id) return
    if (view === 'home') {
      const btn = rowControl(id, '.fcw-contact-av-btn')
      openIconPicker(id, btn)
    } else {
      openIconPicker(id, null)
    }
  })
  ctxRemove.addEventListener('click', () => {
    const id = ctxFor
    closeContextMenu(false)
    if (id) removeContact(id)
  })
  ctxMenu.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      closeContextMenu(true)
      return
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') return
    const items = Array.prototype.slice.call(ctxMenu.querySelectorAll('button')).filter((b) => !b.hidden)
    if (items.length === 0) return
    event.preventDefault()
    let index = items.indexOf(document.activeElement)
    if (event.key === 'Home') index = 0
    else if (event.key === 'End') index = items.length - 1
    else if (event.key === 'ArrowDown') index = (index + 1) % items.length
    else index = (index - 1 + items.length) % items.length
    try { items[index].focus({ preventScroll: true }) } catch (error) { /* ignore */ }
  })

  document.addEventListener('pointerdown', (event) => {
    const target = event.target
    if (!iconPicker.hidden && !iconPicker.contains(target) &&
      !(target && target.closest && (target.closest('#contactAvatar') || target.closest('.fcw-contact-av-btn') || target.closest('#ctxIcon')))) {
      closeIconPicker(false)
    }
    if (!ctxMenu.hidden && !ctxMenu.contains(target) &&
      !(target && target.closest && target.closest('.fcw-contact-more'))) {
      closeContextMenu(false)
    }
  }, true)

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return
    if (!ctxMenu.hidden) {
      event.preventDefault()
      closeContextMenu(true)
      return
    }
    if (!iconPicker.hidden) {
      event.preventDefault()
      closeIconPicker(true)
      return
    }
    if (timelineOpen && view === 'chat') {
      event.preventDefault()
      setTimelineOpen(false, true)
      return
    }
    if (effortPanelOpen && view === 'chat') {
      event.preventDefault()
      effortPanelOpen = false
      updateEffortUi()
      return
    }
    if (view !== 'home' && document.activeElement !== pickerSearch) {
      event.preventDefault()
      goBack()
    }
  })

  window.addEventListener('beforeunload', () => {
    if (contactsSaveTimer) saveContacts()
  })
  window.addEventListener('pointerdown', () => {
    if (soundRef.current) chime.unlock()
  }, true)
  window.addEventListener('keydown', () => {
    if (soundRef.current) chime.unlock()
  }, true)
  window.addEventListener('resize', () => {
    closeContextMenu(false)
    closeIconPicker(false)
    if (hideScrollIndicator) hideScrollIndicator()
    if (view === 'chat') updateEffortUi()
    if (timelineOpen && timelineSearch && composerEl) timelineSearch.style.bottom = composerEl.offsetHeight + 'px'
  })

  if (overlay) {
    launcher.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return
      bubbleDrag = { id: event.pointerId, sx: event.screenX, sy: event.screenY, moved: false }
      try { launcher.setPointerCapture(event.pointerId) } catch (error) { /* ignore */ }
      if (soundRef.current) chime.unlock()
      overlay.bubbleDragStart(event.screenX, event.screenY)
      event.preventDefault()
    })
    launcher.addEventListener('pointermove', (event) => {
      if (!bubbleDrag || event.pointerId !== bubbleDrag.id) return
      const dx = event.screenX - bubbleDrag.sx
      const dy = event.screenY - bubbleDrag.sy
      if (!bubbleDrag.moved && Math.sqrt(dx * dx + dy * dy) > 3) bubbleDrag.moved = true
      overlay.bubbleDragMove(event.screenX, event.screenY)
    })
    launcher.addEventListener('pointerup', (event) => endBubbleDrag(event, false))
    launcher.addEventListener('pointercancel', (event) => endBubbleDrag(event, true))
    // Keyboard activation produces a click with detail === 0; pointer clicks are
    // handled by the main process on bubble-drag-end (moved=false => expand).
    launcher.addEventListener('click', (event) => {
      if (event.detail === 0) overlay.expand()
    })

    let sizeDrag = null
    resizeHandle.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return
      sizeDrag = { id: event.pointerId }
      try { resizeHandle.setPointerCapture(event.pointerId) } catch (error) { /* ignore */ }
      overlay.resizeStart(event.screenX, event.screenY)
      event.preventDefault()
      event.stopPropagation()
    })
    resizeHandle.addEventListener('pointermove', (event) => {
      if (!sizeDrag || event.pointerId !== sizeDrag.id) return
      overlay.resizeMove(event.screenX, event.screenY)
    })
    const endResize = (event) => {
      if (!sizeDrag) return
      sizeDrag = null
      try { resizeHandle.releasePointerCapture && resizeHandle.releasePointerCapture(event.pointerId) } catch (error) { /* ignore */ }
      overlay.resizeEnd()
    }
    resizeHandle.addEventListener('pointerup', endResize)
    resizeHandle.addEventListener('pointercancel', endResize)

    overlay.onCollapsed((value) => applyCollapsed(value))
    if (typeof overlay.onSide === 'function') {
      overlay.onSide((value) => {
        launcher.setAttribute('data-side', value === 'left' ? 'left' : 'right')
      })
    }
  }

  contacts = loadContacts()
  aiAvatar = loadAiAvatar()
  themeKey = loadTheme()
  document.documentElement.setAttribute('data-theme', themeKey)
  buildThemeGrid()
  buildSoundGrid()
  if (launcherGlyph) launcherGlyph.innerHTML = WHALE_GLYPH_LAUNCHER
  const homeEmptyIcon = document.querySelector('#homeEmpty .fcw-empty-icon')
  if (homeEmptyIcon) homeEmptyIcon.innerHTML = WHALE_GLYPH_EMPTY
  updateAvatarUi()
  updateSoundUi()
  typography = loadTypography()
  buildFontGrid()
  applyTypography(typography, false)
  initScrollIndicator()
  setView('home', { focus: false })
  applyPageSnapshot({
    v: 2,
    connected: false,
    catalog: [],
    catalogPhase: 'pending',
    activeSessionId: null,
    state: null,
  })
  connectEvents()

  // Normally the main process immediately sends the real collapsed state on
  // did-finish-load. Fall back to the open view if that event never arrives.
  setTimeout(() => {
    if (!modeSet) applyCollapsed(false)
  }, 400)

  // Retry catalogue reads while the picker is open and keep the active chat
  // open if the page reloaded or the bridge lost the command.
  setInterval(() => {
    const now = Date.now()
    if (view === 'add' && pageConnected && catalogPhase !== 'ready' && now - lastListAt > 1600) {
      requestCatalog(true)
    }
    if (pageConnected && activeSessionId && pageActiveSessionId !== activeSessionId && now - lastOpenAt > 1600) {
      requestOpen(activeSessionId, true)
    }
  }, 1200)

  // Quit an orphaned companion when its DSH relay stays unreachable.
  const ORPHAN_GRACE_MS = 8000
  setInterval(() => {
    if (!overlay || typeof overlay.quit !== 'function') return
    if (!everConnected) {
      if (Date.now() - startedAt > ORPHAN_GRACE_MS) overlay.quit()
    } else if (!transportOpen && Date.now() - lastTransportAt > ORPHAN_GRACE_MS) {
      overlay.quit()
    }
  }, 2000)

  window.addEventListener('beforeunload', () => {
    saveContacts()
  })
})()
