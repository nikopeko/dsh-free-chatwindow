/* dsh-free-chatwindow · Client half
 *
 * Headless loopback bridge. This module renders NOTHING inside the DSH page:
 * the one and only visible surface is the always-on-top desktop companion
 * (see companion/). The bridge:
 *
 *   - publishes the visible DSH conversation catalog to the Host relay;
 *   - retains / opens whichever DSH session the desktop window asks for;
 *   - folds only answer text into phone-style messages (reasoning, tools,
 *     internal reminders and tool output stay hidden);
 *   - forwards prompts, slash commands and stop requests from the desktop
 *     window to the real Session Controller.
 *
 * The Host relay injects window.__DSH_FREECHATWINDOW__; when that is not
 * available (e.g. during local verification) the bridge probes the default
 * loopback port. Everything stays on 127.0.0.1.
 */
window.__ModuleLoader__.load({
  id: 'dsh-free-chatwindow',
  factory() {
    const BRIDGE_PROBE = 'http://127.0.0.1:17321/hello'
    // Control messages that travel as `send` on older Host builds. The page
    // bridge consumes them before any prompt is created; they are never chat.
    const REASONING_PREFIX = '\u2063fcw-reasoning\u2063'
    const LABELS = {
      image: '[图片]',
      file: '[附件]',
      replyError: (message) => '回复出错：' + message,
    }

    /* ------------------------------------------------------------------ */
    /* Pure projection helpers                                             */
    /* ------------------------------------------------------------------ */

    function errMessage(error) {
      if (!error) return ''
      if (typeof error === 'string') return error
      if (typeof error.message === 'string' && error.message) return error.message
      try { return JSON.stringify(error) } catch (e) { return String(error) }
    }

    function basename(file) {
      if (typeof file !== 'string' || !file) return ''
      const parts = file.replace(/[\\/]+$/u, '').split(/[\\/]/u).filter(Boolean)
      return parts.length ? parts[parts.length - 1] : ''
    }

    function extractBlockText(content) {
      if (!Array.isArray(content)) return ''
      const parts = []
      for (let i = 0; i < content.length; i++) {
        const block = content[i]
        if (block && block.type === 'text' && typeof block.text === 'string' && block.text.trim() !== '') {
          parts.push(block.text)
        }
      }
      return parts.join('\n\n').trim()
    }

    /* Internal harness/plugin reminders are not user speech. */
    function stripInternalReminders(text) {
      return String(text === undefined || text === null ? '' : text)
        .replace(/<system-reminder>[\s\S]*?<\/system-reminder>/gi, '')
        .trim()
    }

    function attachmentKind(content) {
      if (!Array.isArray(content)) return null
      for (let i = 0; i < content.length; i++) {
        const block = content[i]
        if (block && block.type === 'image') return 'image'
        if (block && block.type === 'file') return 'file'
      }
      return null
    }

    function nonNegativeNumber(value) {
      return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null
    }

    /**
     * Normalize one provider usage record. The display total prefers the
     * provider's `totalTokens`; old/partial providers fall back to the disjoint
     * input, cache and output buckets so a one-decimal reading still works.
     */
    function normalizeUsage(usage) {
      if (!usage || typeof usage !== 'object') return null
      const input = nonNegativeNumber(usage.inputTokens)
      const output = nonNegativeNumber(usage.outputTokens)
      const cacheRead = nonNegativeNumber(usage.cacheReadTokens)
      const cacheWrite = nonNegativeNumber(usage.cacheWriteTokens)
      const reasoning = nonNegativeNumber(usage.reasoningTokens)
      const providerTotal = nonNegativeNumber(usage.totalTokens)
      if (input === null && output === null && cacheRead === null && cacheWrite === null && providerTotal === null) {
        return null
      }
      const computed = (input || 0) + (output || 0) + (cacheRead || 0) + (cacheWrite || 0)
      const total = providerTotal !== null && providerTotal > 0 ? providerTotal : computed
      if (!(total > 0)) return null
      return { total, input, output, cacheRead, cacheWrite, reasoning }
    }

    function emptyTurnTotals() {
      return { total: 0, input: null, output: null, cacheRead: null, cacheWrite: null, reasoning: null, modelMs: 0 }
    }

    function addUsageBucket(totals, key, value) {
      if (value === null) return
      totals[key] = (totals[key] || 0) + value
    }

    function addTurnUsage(totals, usage) {
      totals.total += usage.total
      addUsageBucket(totals, 'input', usage.input)
      addUsageBucket(totals, 'output', usage.output)
      addUsageBucket(totals, 'cacheRead', usage.cacheRead)
      addUsageBucket(totals, 'cacheWrite', usage.cacheWrite)
      addUsageBucket(totals, 'reasoning', usage.reasoning)
    }

    function usageSnapshot(totals) {
      if (!totals || !(totals.total > 0)) return null
      return {
        total: totals.total,
        input: totals.input,
        output: totals.output,
        cacheRead: totals.cacheRead,
        cacheWrite: totals.cacheWrite,
        reasoning: totals.reasoning,
      }
    }

    /**
     * Fold the visible Session event window into phone-style messages.
     * Only user body text and assistant text blocks become bubbles; reasoning,
     * tool calls, tool results and internal notices are deliberately dropped.
     * Each settled assistant message reports the turn's cumulative provider
     * usage and elapsed wall time from `turn/start`, including tool-only steps.
     * When the window begins mid-turn (no `turn/start`), it degrades to that
     * message's own step usage and `step/start` duration.
     */
    function deriveChat(entries, labels) {
      const messages = []
      const live = new Map()
      const rpcIds = new Set()
      const durableTextSteps = new Set()
      const stepStarts = new Map()
      const turnStarts = new Map()
      const turnTotals = new Map()
      const countedUsageSteps = new Set()
      const countedModelSteps = new Set()
      const list = Array.isArray(entries) ? entries : []
      for (let i = 0; i < list.length; i++) {
        const entry = list[i]
        if (!entry || !entry.event) continue
        const ev = entry.event
        const data = ev.data || {}

        if (entry.type === 'transient') {
          if (ev.type !== 'assistant/live-chunk') continue
          const attemptId = data.attemptId || ('anon-' + i)
          let liveItem = live.get(attemptId)
          if (!liveItem) {
            liveItem = {
              id: 'live-' + attemptId,
              role: 'assistant',
              text: '',
              time: typeof ev.time === 'number' ? ev.time : null,
              streaming: true,
              stepKey: data.turn + ':' + data.step,
            }
            live.set(attemptId, liveItem)
          }
          const chunk = data.chunk || {}
          if (chunk.type === 'text-delta' && typeof chunk.text === 'string') {
            liveItem.text += chunk.text
          } else if (
            chunk.type === 'block-end' &&
            chunk.block && chunk.block.type === 'text' &&
            typeof chunk.block.text === 'string' && liveItem.text === ''
          ) {
            liveItem.text = chunk.block.text
          }
          continue
        }

        if (entry.type !== 'event') continue

        if (ev.type === 'turn/start') {
          if (typeof data.turn === 'number' && typeof ev.time === 'number' && Number.isFinite(ev.time)) {
            turnStarts.set(data.turn, ev.time)
            if (!turnTotals.has(data.turn)) turnTotals.set(data.turn, emptyTurnTotals())
          }
          continue
        }

        if (ev.type === 'step/start') {
          if (typeof data.turn === 'number' && typeof data.step === 'number' &&
            typeof ev.time === 'number' && Number.isFinite(ev.time)) {
            stepStarts.set(data.turn + ':' + data.step, ev.time)
          }
          continue
        }

        if (ev.type === 'user/message') {
          const source = data.source || {}
          if (source.form === 'notice' || (typeof source.kind === 'string' && source.kind !== 'user')) {
            continue
          }
          let text = stripInternalReminders(extractBlockText(data.content))
          const att = attachmentKind(data.content)
          if (!text && att) text = att === 'image' ? labels.image : labels.file
          if (text) {
            messages.push({
              id: 'u-' + ev.seq,
              role: 'user',
              text,
              time: ev.time,
              rpcId: data.source && data.source.rpcId ? data.source.rpcId : null,
            })
          }
          if (data.source && data.source.rpcId) rpcIds.add(data.source.rpcId)
          continue
        }

        if (ev.type === 'assistant/message') {
          const text = extractBlockText(data.message && data.message.content)
          const stepKey = data.turn + ':' + data.step
          const usage = normalizeUsage(data.usage)
          let totals = turnTotals.get(data.turn)
          if (!totals) {
            totals = emptyTurnTotals()
            turnTotals.set(data.turn, totals)
          }
          const stepStart = stepStarts.get(stepKey)
          const stepMs = typeof stepStart === 'number' && Number.isFinite(stepStart) &&
            typeof ev.time === 'number' && Number.isFinite(ev.time)
            ? Math.max(0, ev.time - stepStart)
            : null
          if (!countedModelSteps.has(stepKey)) {
            countedModelSteps.add(stepKey)
            if (stepMs !== null) totals.modelMs += stepMs
          }
          if (usage && !countedUsageSteps.has(stepKey)) {
            countedUsageSteps.add(stepKey)
            addTurnUsage(totals, usage)
          }
          if (text) {
            const turnStart = turnStarts.get(data.turn)
            const hasTurnStart = typeof turnStart === 'number' && Number.isFinite(turnStart) &&
              typeof ev.time === 'number' && Number.isFinite(ev.time)
            const cumulative = usageSnapshot(totals)
            const thinkMs = hasTurnStart
              ? Math.max(0, ev.time - turnStart)
              : stepMs
            let found = -1
            for (let j = messages.length - 1; j >= 0; j--) {
              if (messages[j].role === 'assistant' && messages[j].stepKey === stepKey) {
                found = j
                break
              }
            }
            const item = {
              id: 'a-' + ev.seq,
              role: 'assistant',
              text,
              time: ev.time,
              seq: ev.seq,
              stepKey,
              streaming: false,
              tokenCount: hasTurnStart
                ? (cumulative ? cumulative.total : null)
                : (usage ? usage.total : null),
              thinkMs,
              modelMs: hasTurnStart
                ? totals.modelMs
                : stepMs,
              usage: hasTurnStart ? cumulative : usage,
            }
            if (found >= 0) messages[found] = item
            else messages.push(item)
            durableTextSteps.add(stepKey)
          }
          continue
        }

        if (ev.type === 'turn/end') {
          const reason = data.reason || {}
          if (reason.kind === 'error' && reason.error && reason.error.message) {
            messages.push({
              id: 'err-' + ev.seq,
              role: 'error',
              text: labels.replyError(reason.error.message),
              time: ev.time,
            })
          }
        }
      }

      live.forEach((liveItem) => {
        if (liveItem.text.trim() !== '' && !durableTextSteps.has(liveItem.stepKey)) {
          messages.push(liveItem)
        }
      })

      return { messages, rpcIds }
    }

    /* Fires once for every new piece of answer text; history never fires. */
    function createChimeTracker(onChime) {
      let baseline = -1
      const seenAssistantSeqs = new Set()
      const chimedSteps = new Set()
      const chimedAttempts = new Set()

      function hasText(chunk) {
        return (
          chunk && (
            (chunk.type === 'text-delta' && typeof chunk.text === 'string' && chunk.text.trim() !== '') ||
            (chunk.type === 'block-end' && chunk.block && chunk.block.type === 'text' &&
              typeof chunk.block.text === 'string' && chunk.block.text.trim() !== '')
          )
        )
      }

      function observe(snapshot, initial) {
        const entries = snapshot && Array.isArray(snapshot.entries) ? snapshot.entries : []
        if (initial) {
          baseline = -1
          for (let b = 0; b < entries.length; b++) {
            const entry = entries[b]
            if (entry && entry.type === 'event' && entry.event && typeof entry.event.seq === 'number' &&
              entry.event.seq > baseline) {
              baseline = entry.event.seq
            }
          }
        }
        for (let i = 0; i < entries.length; i++) {
          const entry = entries[i]
          if (!entry || !entry.event) continue
          const ev = entry.event
          const data = ev.data || {}

          if (entry.type === 'event' && ev.type === 'assistant/message') {
            const seq = ev.seq
            const text = extractBlockText(data.message && data.message.content)
            if (!text || seenAssistantSeqs.has(seq)) continue
            seenAssistantSeqs.add(seq)
            const stepKey = data.turn + ':' + data.step
            if (initial || seq <= baseline) {
              chimedSteps.add(stepKey)
              continue
            }
            if (chimedSteps.has(stepKey)) continue
            chimedSteps.add(stepKey)
            onChime()
            continue
          }

          if (entry.type === 'transient' && ev.type === 'assistant/live-chunk') {
            if (!hasText(data.chunk)) continue
            const attemptId = data.attemptId || ''
            const stepKey = data.turn + ':' + data.step
            if (initial) {
              if (attemptId) chimedAttempts.add(attemptId)
              chimedSteps.add(stepKey)
              continue
            }
            if (chimedAttempts.has(attemptId)) continue
            chimedAttempts.add(attemptId)
            if (chimedSteps.has(stepKey)) continue
            chimedSteps.add(stepKey)
            onChime()
          }
        }
      }

      return { observe }
    }

    /* ------------------------------------------------------------------ */
    /* Headless bridge controller                                          */
    /* ------------------------------------------------------------------ */

    function startController(ctx) {
      const sessions = ctx.sessions || (typeof ctx.get === 'function' ? ctx.get('sessions') : undefined)
      const workspaces = ctx.workspaces || (typeof ctx.get === 'function' ? ctx.get('workspaces') : undefined)
      const modelDirectories = ctx.modelDirectories || (typeof ctx.get === 'function' ? ctx.get('modelDirectories') : undefined)
      if (!sessions) return () => {}

      let disposed = false
      let config = null
      let source = null
      let retryTimer = null
      let catalogTimer = null
      let workspaceTimer = null
      let pushTimer = null
      let noticeTimer = null
      let lastPushed = ''
      let pendingProbe = null
      const clientId = 'page-' + Math.random().toString(36).slice(2) + Date.now().toString(36)

      let catalog = []
      let catalogPhase = 'pending'
      let current = null
      let generation = 0
      let noticeId = 0

      function now() { return Date.now() }

      function buildCatalog() {
        let state
        try { state = sessions.list && sessions.list.getSnapshot ? sessions.list.getSnapshot() : null } catch (error) { state = null }
        const byId = state && state.byId ? state.byId : {}
        const ids = state && Array.isArray(state.ids) ? state.ids.slice() : Object.keys(byId)
        let workspaceState = null
        try {
          workspaceState = workspaces && workspaces.list && workspaces.list.getSnapshot
            ? workspaces.list.getSnapshot()
            : null
        } catch (error) { workspaceState = null }
        const archivedIds = new Set(workspaceState && Array.isArray(workspaceState.archivedSessionIds)
          ? workspaceState.archivedSessionIds
          : [])
        const membership = new Map()
        const workspaceItems = workspaceState && Array.isArray(workspaceState.items) ? workspaceState.items : []
        for (let w = 0; w < workspaceItems.length; w++) {
          const workspace = workspaceItems[w]
          if (!workspace || !workspace.workspaceId) continue
          const memberIds = Array.isArray(workspace.sessionIds) ? workspace.sessionIds : []
          const workspaceInfo = {
            workspaceId: workspace.workspaceId,
            workspaceTitle: workspace.title || basename(workspace.path) || '未命名工作区',
            workspacePath: typeof workspace.path === 'string' ? workspace.path : '',
            workspaceOrder: w,
          }
          for (let m = 0; m < memberIds.length; m++) membership.set(memberIds[m], workspaceInfo)
        }
        const rows = []
        for (let i = 0; i < ids.length; i++) {
          const row = byId[ids[i]]
          if (!row || !row.id) continue
          if (row.origin === 'subagent' || row.origin === 'side') continue
          if (row.blank === true) continue
          const cwd = typeof row.cwd === 'string' ? row.cwd : ''
          const member = membership.get(row.id) || null
          const project = basename(cwd)
          const workspaceTitle = member
            ? member.workspaceTitle
            : (project || '未归入工作区')
          const workspaceKey = member
            ? 'workspace:' + member.workspaceId
            : (cwd ? 'path:' + cwd : 'unassigned')
          const workspaceOrder = member
            ? member.workspaceOrder
            : (1000000 + rows.length)
          rows.push({
            id: row.id,
            title: row.title || row.displayTitle || basename(cwd) || '未命名对话',
            displayTitle: row.displayTitle || row.title || basename(cwd) || '未命名对话',
            cwd,
            project,
            workspaceId: member ? member.workspaceId : null,
            workspaceKey,
            workspaceTitle,
            workspacePath: member ? member.workspacePath : cwd,
            workspaceOrder,
            archived: archivedIds.has(row.id),
            updatedAt: Number.isFinite(row.updatedAt) ? row.updatedAt : 0,
            running: row.running === true,
            origin: row.origin || null,
            parentId: row.parentId || null,
          })
        }
        rows.sort((left, right) => (right.updatedAt || 0) - (left.updatedAt || 0))
        catalog = rows
        catalogPhase = state && typeof state.phase === 'string' ? state.phase : 'ready'
      }

      function catalogRow(sessionId) {
        for (let i = 0; i < catalog.length; i++) {
          if (catalog[i].id === sessionId) return catalog[i]
        }
        return null
      }

      function setNotice(cur, kind, text) {
        if (!cur || current !== cur) return
        noticeId += 1
        cur.notice = { id: 'n' + noticeId, kind, text }
        if (noticeTimer) { clearTimeout(noticeTimer); noticeTimer = null }
        if (kind !== 'error') {
          const mine = cur.notice
          noticeTimer = setTimeout(() => {
            noticeTimer = null
            if (current === cur && cur.notice === mine) {
              cur.notice = null
              schedulePush()
            }
          }, 4000)
        }
        schedulePush()
      }

      function clearNotice(cur) {
        if (!cur) return
        cur.notice = null
        if (noticeTimer) { clearTimeout(noticeTimer); noticeTimer = null }
      }

      function buildChatState(cur) {
        const snapshot = cur.sessionSnap
        const snapshotError = !!(snapshot && (snapshot.openState === 'error' || snapshot.removed))
        let openState = 'loading'
        let openError = cur.error || ''
        if (cur.error) {
          openState = 'error'
        } else if (snapshotError) {
          openState = 'error'
          openError = errMessage(snapshot.openError) || (snapshot.removed ? '会话已被删除或不再可用' : '会话打开失败')
        } else if (cur.binding && snapshot && snapshot.openState === 'open') {
          openState = 'ready'
        }
        const row = catalogRow(cur.sessionId)
        const title = row ? row.title : (cur.title || 'DSH 对话')
        const derived = deriveChat(cur.eventWindow ? cur.eventWindow.entries : [], LABELS)
        const visiblePending = cur.pending.filter((item) => !derived.rpcIds.has(item.requestId))
        const pendingRows = visiblePending.map((item) => ({
          id: 'pending-' + item.requestId,
          role: 'user',
          text: item.text,
          time: item.time,
          pending: true,
        }))
        const messages = pendingRows.length ? derived.messages.concat(pendingRows) : derived.messages
        const running = !!(snapshot && snapshot.running === true)
        const busy = running || visiblePending.length > 0
        const liveBubble = derived.messages.some((m) => m.role === 'assistant' && m.streaming)
        const thinking = busy && !liveBubble
        const canCompose = openState === 'ready' && !!cur.binding
        const reasoning = reasoningState(cur)
        return {
          sessionId: cur.sessionId,
          title,
          openState,
          openError,
          busy,
          running,
          thinking,
          streaming: liveBubble,
          canCompose,
          reasoning,
          messages,
          historyHasMore: !!(snapshot && snapshot.hasMore),
          historyLoadingOlder: !!(snapshot && snapshot.loadingOlder),
          historyLoadStatus: snapshot && typeof snapshot.historyLoadStatus === 'string'
            ? snapshot.historyLoadStatus
            : 'idle',
          historyWasPartial: !!(snapshot && snapshot.historyWasPartial),
          chimeSeq: cur.chimeSeq,
          notice: cur.notice,
        }
      }

      function modelForSelection(groups, selection) {
        if (!selection || !Array.isArray(groups)) return null
        for (let g = 0; g < groups.length; g++) {
          const group = groups[g]
          if (!group || group.id !== selection.provider || !Array.isArray(group.models)) continue
          for (let m = 0; m < group.models.length; m++) {
            const model = group.models[m]
            if (model && model.id === selection.model) return model
          }
        }
        return null
      }

      function reasoningState(cur) {
        const directory = cur && cur.modelDirectory
        if (!directory || !directory.store) {
          return { available: false, status: 'unavailable', efforts: [], error: null }
        }
        let snapshot
        try { snapshot = directory.store.getSnapshot() } catch (error) { snapshot = null }
        if (!snapshot) return { available: false, status: 'unavailable', efforts: [], error: null }
        const selection = snapshot.pending || snapshot.current || null
        const model = modelForSelection(snapshot.groups, selection)
        const reasoning = model && model.reasoning && Array.isArray(model.reasoning.efforts)
          ? model.reasoning
          : null
        const efforts = reasoning ? reasoning.efforts.map((effort) => ({
          id: effort.id,
          name: effort.name || effort.id,
          description: effort.description || '',
        })) : []
        const effort = selection && typeof selection.reasoningEffort === 'string'
          ? selection.reasoningEffort
          : (reasoning && reasoning.defaultEffort ? reasoning.defaultEffort : null)
        return {
          available: efforts.length > 0,
          status: snapshot.status,
          provider: selection ? selection.provider : null,
          model: selection ? selection.model : null,
          modelName: model ? model.name || model.id : null,
          effort,
          defaultEffort: reasoning && reasoning.defaultEffort ? reasoning.defaultEffort : null,
          pendingEffort: snapshot.pending ? (snapshot.pending.reasoningEffort || null) : null,
          selecting: snapshot.status === 'selecting',
          error: snapshot.error || null,
          efforts,
        }
      }

      function attachReasoning(cur) {
        if (!modelDirectories || typeof modelDirectories.directoryFor !== 'function') return
        let directory
        try { directory = modelDirectories.directoryFor(cur.sessionId) } catch (error) { return }
        if (!directory) return
        cur.modelDirectory = directory
        try {
          const off = directory.store.subscribe(() => {
            if (current !== cur) return
            schedulePush(30)
          })
          cur.unsubs.push(off)
        } catch (error) { /* status will still be read on push */ }
        try {
          Promise.resolve(directory.load()).then(() => {
            if (current === cur) schedulePush(0)
          }, () => {
            if (current === cur) schedulePush(0)
          })
        } catch (error) { /* ignore */ }
      }

      function selectReasoning(cur, effort) {
        const directory = cur && cur.modelDirectory
        if (!directory || !directory.store || typeof directory.select !== 'function') {
          if (cur) setNotice(cur, 'error', '当前会话无法设置思考强度。')
          return
        }
        let snapshot
        try { snapshot = directory.store.getSnapshot() } catch (error) { snapshot = null }
        const selection = snapshot && snapshot.current
        if (!selection) {
          setNotice(cur, 'error', '思考强度尚未就绪，请稍后再试。')
          return
        }
        const model = modelForSelection(snapshot.groups, selection)
        const efforts = model && model.reasoning && Array.isArray(model.reasoning.efforts)
          ? model.reasoning.efforts
          : []
        let matched = null
        for (let i = 0; i < efforts.length; i++) {
          if (efforts[i] && efforts[i].id === effort) { matched = efforts[i]; break }
        }
        if (!matched) {
          setNotice(cur, 'error', '当前模型不支持这个思考强度。')
          return
        }
        clearNotice(cur)
        schedulePush(0)
        directory.select({
          provider: selection.provider,
          model: selection.model,
          reasoningEffort: matched.id,
        }).then((result) => {
          if (current !== cur) return
          if (!result || !result.ok) {
            setNotice(cur, 'error', '思考强度设置失败：' + (errMessage(result && result.error) || '未知错误'))
          }
          schedulePush(0)
        }, (error) => {
          if (current !== cur) return
          setNotice(cur, 'error', '思考强度设置失败：' + (errMessage(error) || '未知错误'))
          schedulePush(0)
        })
      }

      function buildSnapshot() {
        return {
          v: 2,
          clientId,
          connected: true,
          catalog,
          catalogPhase,
          activeSessionId: current ? current.sessionId : null,
          state: current ? buildChatState(current) : null,
        }
      }

      function postSnapshot() {
        if (disposed || !config || !config.base || !config.token) return
        let json
        try { json = JSON.stringify(buildSnapshot()) } catch (error) { return }
        if (json === lastPushed) return
        lastPushed = json
        fetch(config.base + '/state?token=' + encodeURIComponent(config.token), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: json,
        }).then((response) => {
          if (!response || !response.ok) throw new Error('state rejected')
        }).catch(() => {
          lastPushed = ''
          schedulePush(2000)
        })
      }

      function schedulePush(delay) {
        if (disposed || !config) return
        if (pushTimer) return
        pushTimer = setTimeout(() => {
          pushTimer = null
          postSnapshot()
        }, typeof delay === 'number' ? delay : 60)
      }

      function onCatalogChange() {
        buildCatalog()
        schedulePush(30)
      }

      function unsubscribeCurrent(target) {
        const cur = target || current
        if (!cur) return
        for (let i = 0; i < cur.unsubs.length; i++) {
          try { cur.unsubs[i]() } catch (error) { /* ignore */ }
        }
        cur.unsubs = []
        if (cur.ref) {
          try { cur.ref.release() } catch (error) { /* ignore */ }
          cur.ref = null
        }
        cur.binding = null
      }

      function closeCurrent() {
        generation += 1
        if (noticeTimer) { clearTimeout(noticeTimer); noticeTimer = null }
        const cur = current
        current = null
        if (cur) unsubscribeCurrent(cur)
        schedulePush(0)
      }

      function openSession(sessionId) {
        if (typeof sessionId !== 'string' || !sessionId) return
        if (current && current.sessionId === sessionId) {
          if (current.error) {
            // Retry a previously failed manual open.
          } else {
            schedulePush(0)
            return
          }
        }
        closeCurrent()
        const gen = ++generation
        const row = catalogRow(sessionId)
        const cur = {
          sessionId,
          title: row ? row.title : 'DSH 对话',
          ref: null,
          binding: null,
          unsubs: [],
          eventWindow: null,
          sessionSnap: null,
          pending: [],
          tracker: null,
          chimeSeq: 0,
          error: '',
          notice: null,
          modelDirectory: null,
        }
        current = cur
        schedulePush(0)
        let ref
        try {
          // The default `connection: true` keeps the Session's event window
          // current; this bridge derives its own answer-only projection, so
          // no extra conversation facet is needed.
          ref = sessions.retain(sessionId, { source: 'freeChatWindow' })
        } catch (error) {
          if (current === cur) {
            cur.error = errMessage(error) || '无法打开会话'
            schedulePush(0)
          }
          return
        }
        cur.ref = ref
        ref.ready.then((binding) => {
          if (disposed || gen !== generation || current !== cur) return
          if (current !== cur) return
          cur.binding = binding
          try {
            const offEvent = binding.eventSource.subscribe(() => {
              if (current !== cur) return
              const snap = binding.eventSource.getSnapshot()
              cur.eventWindow = snap
              if (cur.tracker) {
                try { cur.tracker.observe(snap, false) } catch (error) { /* ignore */ }
              }
              schedulePush(40)
            })
            const offSnap = binding.session.subscribe(() => {
              if (current !== cur) return
              cur.sessionSnap = binding.session.getSnapshot()
              schedulePush(40)
            })
            cur.unsubs.push(offEvent, offSnap)
            cur.eventWindow = binding.eventSource.getSnapshot()
            cur.sessionSnap = binding.session.getSnapshot()
            attachReasoning(cur)
            cur.tracker = createChimeTracker(() => {
              if (current !== cur) return
              cur.chimeSeq += 1
              schedulePush(40)
            })
            cur.tracker.observe(cur.eventWindow, true)
          } catch (error) {
            cur.error = errMessage(error) || '会话订阅失败'
          }
          schedulePush(0)
        }, (error) => {
          if (disposed || gen !== generation || current !== cur) return
          cur.error = errMessage(error) || '无法打开会话'
          schedulePush(0)
        })
      }

      function submitText(rawText) {
        const cur = current
        if (!cur || !cur.binding) return
        const session = cur.binding.session
        const text = String(rawText === undefined || rawText === null ? '' : rawText).trim()
        if (!text) return
        clearNotice(cur)
        schedulePush(0)

        const fail = (message) => {
          if (current === cur) setNotice(cur, 'error', message)
        }

        if (text.charAt(0) === '/') {
          session.command(text).then((result) => {
            if (current !== cur) return
            if (!result || !result.ok) {
              fail('命令执行失败：' + (errMessage(result && result.error) || '未知错误'))
              return
            }
            if (result.value && result.value.matched) {
              setNotice(cur, 'info', '已执行命令 ' + text.split(/\s+/u)[0])
              return
            }
            sendPrompt()
          }, (error) => {
            fail('消息发送失败：' + (errMessage(error) || '未知错误'))
          })
          return
        }
        sendPrompt()

        function sendPrompt() {
          let requestId = null
          let handle = null
          try {
            handle = session.beginSubmission({
              mode: 'queue',
              text,
              attachments: [],
              onRetire: (retirement) => {
                if (current !== cur) return
                cur.pending = cur.pending.filter((item) => item.requestId !== requestId)
                schedulePush(20)
                if (retirement && retirement.reason === 'failed') {
                  setNotice(cur, 'error', '消息发送失败，请重试。')
                }
              },
            })
          } catch (error) {
            fail('消息发送失败：' + (errMessage(error) || '未知错误'))
            return
          }
          requestId = handle.requestId
          cur.pending = cur.pending.concat([{ requestId, text, time: now() }])
          schedulePush(0)
          session.prompt([{ type: 'text', text }], 'queue', undefined, requestId).then((result) => {
            if (current !== cur) return
            if (result && result.ok) return
            try { handle.abandon() } catch (error) { /* already retired */ }
            fail('消息发送失败：' + (errMessage(result && result.error) || '未知错误'))
          }, (error) => {
            if (current !== cur) return
            try { handle.abandon() } catch (e) { /* already retired */ }
            fail('消息发送失败：' + (errMessage(error) || '未知错误'))
          })
        }
      }

      function cancelCurrent() {
        const cur = current
        if (!cur || !cur.binding) return
        cur.binding.session.cancel().then((result) => {
          if (current !== cur) return
          if (result && result.ok) return
          setNotice(cur, 'error', '无法停止生成：' + (errMessage(result && result.error) || '未知错误'))
        }, (error) => {
          if (current !== cur) return
          setNotice(cur, 'error', '无法停止生成：' + (errMessage(error) || '未知错误'))
        })
      }

      function handleCommand(msg) {
        if (!msg || typeof msg !== 'object') return
        switch (msg.kind) {
          case 'open':
            // An explicit open must yield a fresh snapshot even when this is
            // already the retained session: a desktop window may have attached
            // after the last state was published and still be showing loading.
            lastPushed = ''
            openSession(msg.sessionId)
            break
          case 'close':
            closeCurrent()
            break
          case 'list':
            buildCatalog()
            schedulePush(0)
            break
          case 'send':
            if (current && msg.sessionId === current.sessionId && typeof msg.text === 'string') {
              // Compatibility path for Host builds that only forward send/open/
              // stop/close/list. A marked control payload switches reasoning and
              // never becomes a user prompt.
              if (msg.text.indexOf(REASONING_PREFIX) === 0) {
                let effort = ''
                try {
                  const payload = JSON.parse(msg.text.slice(REASONING_PREFIX.length))
                  if (payload && typeof payload.effort === 'string') effort = payload.effort
                } catch (error) { effort = '' }
                if (effort) selectReasoning(current, effort)
                else setNotice(current, 'error', '思考强度设置失败：无效的档位。')
              } else {
                submitText(msg.text)
              }
            }
            break
          case 'reasoning':
            if (current && msg.sessionId === current.sessionId && typeof msg.effort === 'string') {
              selectReasoning(current, msg.effort)
            }
            break
          case 'history': {
            if (!current || msg.sessionId !== current.sessionId || !current.binding) break
            const cur = current
            const session = cur.binding.session
            let snap = cur.sessionSnap || {}
            try { snap = session.getSnapshot() || snap } catch (error) { /* keep last snapshot */ }
            cur.sessionSnap = snap
            if (!session || typeof session.loadOlder !== 'function') {
              setNotice(cur, 'error', '当前 DSH 版本不支持加载更早历史。')
              break
            }
            if (snap.loadingOlder === true || snap.historyLoadStatus === 'loading') break
            if (!snap.hasMore) {
              schedulePush(0)
              break
            }
            let pending
            try {
              pending = session.loadOlder()
            } catch (error) {
              setNotice(cur, 'error', '无法加载更早历史：' + (errMessage(error) || '未知错误'))
              schedulePush(0)
              break
            }
            try {
              cur.sessionSnap = session.getSnapshot()
            } catch (error) { /* ignore */ }
            schedulePush(0)
            Promise.resolve(pending).then(() => {
              if (current !== cur) return
              try { cur.sessionSnap = session.getSnapshot() } catch (error) { /* ignore */ }
              schedulePush(0)
            }, (error) => {
              if (current !== cur) return
              try { cur.sessionSnap = session.getSnapshot() } catch (error) { /* ignore */ }
              setNotice(cur, 'error', '无法加载更早历史：' + (errMessage(error) || '未知错误'))
              schedulePush(0)
            })
            break
          }
          case 'stop':
            if (current && msg.sessionId === current.sessionId) cancelCurrent()
            break
          default:
            break
        }
      }

      function connect() {
        if (disposed || !config || typeof EventSource === 'undefined') return
        try { source = new EventSource(config.base + '/page-events?token=' + encodeURIComponent(config.token) + '&client=' + encodeURIComponent(clientId)) } catch (error) {
          source = null
          scheduleProbe()
          return
        }
        source.addEventListener('ready', () => {
          schedulePush(0)
        })
        source.addEventListener('command', (event) => {
          let msg
          try { msg = JSON.parse(event.data) } catch (error) { return }
          if (!msg || msg.to !== clientId) return
          handleCommand(msg)
        })
        source.onerror = () => {
          // EventSource reconnects on its own to the same relay.
        }
      }

      function configure(next) {
        if (disposed || !next || !next.base || !next.token) return
        if (config && config.base === next.base && config.token === next.token) return
        if (source) {
          try { source.close() } catch (error) { /* ignore */ }
          source = null
        }
        config = { base: next.base, token: next.token }
        lastPushed = ''
        connect()
        schedulePush(0)
      }

      function scheduleProbe() {
        if (disposed || retryTimer) return
        retryTimer = setTimeout(() => {
          retryTimer = null
          probe()
        }, 2500)
      }

      function probe() {
        if (disposed) return
        const injected = typeof window !== 'undefined' ? window.__DSH_FREECHATWINDOW__ : null
        if (injected && injected.base && injected.token) {
          configure({ base: injected.base, token: injected.token })
          return
        }
        if (pendingProbe) return
        pendingProbe = fetch(BRIDGE_PROBE, { cache: 'no-store' })
          .then((response) => (response && response.ok ? response.json() : null))
          .then((info) => {
            pendingProbe = null
            if (disposed) return
            if (info && info.ok && info.token) {
              const base = info.base || 'http://127.0.0.1:17321'
              window.__DSH_FREECHATWINDOW__ = { base, token: info.token }
              configure({ base, token: info.token })
            } else {
              scheduleProbe()
            }
          })
          .catch(() => {
            pendingProbe = null
            if (!disposed) scheduleProbe()
          })
      }

      buildCatalog()
      if (sessions.list && typeof sessions.list.subscribe === 'function') {
        try {
          const offList = sessions.list.subscribe(onCatalogChange)
          if (typeof offList === 'function') catalogTimer = offList
        } catch (error) { /* fall back to polling below */ }
      }
      if (!catalogTimer) {
        catalogTimer = setInterval(onCatalogChange, 2000)
      }
      if (workspaces && workspaces.list && typeof workspaces.list.subscribe === 'function') {
        try {
          const offWorkspaces = workspaces.list.subscribe(onCatalogChange)
          if (typeof offWorkspaces === 'function') workspaceTimer = offWorkspaces
        } catch (error) { /* fall back to polling below */ }
      }
      if (!workspaceTimer) {
        workspaceTimer = setInterval(onCatalogChange, 3000)
      }

      probe()

      return () => {
        disposed = true
        if (retryTimer) { clearTimeout(retryTimer); retryTimer = null }
        if (pushTimer) { clearTimeout(pushTimer); pushTimer = null }
        if (noticeTimer) { clearTimeout(noticeTimer); noticeTimer = null }
        if (typeof catalogTimer === 'function') {
          try { catalogTimer() } catch (error) { /* ignore */ }
        } else if (catalogTimer) {
          clearInterval(catalogTimer)
        }
        catalogTimer = null
        if (typeof workspaceTimer === 'function') {
          try { workspaceTimer() } catch (error) { /* ignore */ }
        } else if (workspaceTimer) {
          clearInterval(workspaceTimer)
        }
        workspaceTimer = null
        if (source) {
          try { source.close() } catch (error) { /* ignore */ }
          source = null
        }
        closeCurrent()
      }
    }

    return {
      name: 'dsh-free-chatwindow',
      inject: ['sessions', 'workspaces', 'modelDirectories'],
      apply(ctx) {
        ctx.effect(() => startController(ctx), 'dsh-free-chatwindow: headless desktop bridge')
      },
    }
  },
})
