/**
 * Schedule ↔ Map bridge (local_mods).
 *
 * lumi_scribe owns the standalone Schedule (story clock + agenda). When
 * spindle_map is installed alongside it, this module keeps the two
 * intertwined without either extension depending on the other:
 *
 *  - Prompt injection: lumi_scribe publishes its per-chat Schedule block via
 *    the shared RPC pool (`lumi_scribe.schedule_state`). The interceptor here
 *    runs after both extensions' interceptors and replaces every `[Schedule]`
 *    system block with lumi_scribe's single canonical block, so the model
 *    never sees two schedule blocks.
 *  - Map state: spindle_map's decision pipeline reads `storyClock` and
 *    `agendaItems` from its own chat document. The native runner
 *    (`schedule_map_sync`) merges lumi_scribe's values into an existing map
 *    document and resolves location labels against the map world's names.
 */

const RUNNER_ID = 'schedule_map_sync'
const LOG_PREFIX = '[local_mods:schedule-map]'
const INTERCEPTOR_PRIORITY = 950
const SYNC_DEBOUNCE_MS = 2000
const LUMI_ENDPOINT = 'lumi_scribe.schedule_state'

function log(spindle: any, message: string): void {
  try {
    if (typeof spindle.log?.info === 'function') spindle.log.info(`${LOG_PREFIX} ${message}`)
    else console.log(`${LOG_PREFIX} ${message}`)
  } catch {
    try { console.log(`${LOG_PREFIX} ${message}`) } catch { /* ignore */ }
  }
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

function isScheduleBlock(message: any): boolean {
  return Boolean(
    message &&
      message.role === 'system' &&
      typeof message.content === 'string' &&
      message.content.trimStart().startsWith('[Schedule]'),
  )
}

function lumiScribePhaseOf(message: any): string | undefined {
  const meta =
    message?.metadata?.lumi_scribe ?? message?.extra?.spindle_metadata?.lumi_scribe
  return typeof meta?.phase === 'string' ? meta.phase : undefined
}

function isNonFinalLumiScribeMessage(message: any): boolean {
  const phase = lumiScribePhaseOf(message)
  return phase !== undefined && phase !== 'final'
}

export interface ScheduleMapBridge {
  dispose(): void
  syncNow(userId?: string, chatId?: string): Promise<Record<string, any>>
  status(userId?: string): Promise<Record<string, any>>
}

export function installScheduleMapBridge(spindle: any): ScheduleMapBridge {
  const disposers: Array<() => void> = []
  const timers = new Map<string, ReturnType<typeof setTimeout>>()
  let lastUserId: string | null = null
  const lastLumiRevisions = new Map<string, number>()
  let pollInitialized = false

  async function readLumiState(): Promise<Record<string, any> | null> {
    try {
      const value = await spindle.rpcPool?.read?.(LUMI_ENDPOINT)
      return value && typeof value === 'object' ? (value as Record<string, any>) : null
    } catch {
      return null
    }
  }

  async function callRunner(
    userId: string,
    payload: Record<string, unknown>,
  ): Promise<Record<string, any>> {
    if (!spindle.nativeRunners || typeof spindle.nativeRunners.start !== 'function') {
      return { ok: false, error: 'native runner API unavailable' }
    }
    let session: any = null
    try {
      session = await spindle.nativeRunners.start({ runnerId: RUNNER_ID, userId })
      const result = await session.call(payload)
      return result && typeof result === 'object' ? result : { ok: false, error: 'empty runner result' }
    } catch (err) {
      return { ok: false, error: errorMessage(err) }
    } finally {
      if (session && typeof session.stop === 'function') {
        try { await session.stop() } catch { /* best-effort */ }
      }
    }
  }

  async function syncNow(userId?: string, chatId?: string): Promise<Record<string, any>> {
    const uid = typeof userId === 'string' && userId.trim() ? userId.trim() : lastUserId
    if (!uid) return { ok: false, error: 'no signed-in userId known yet' }
    lastUserId = uid
    const lumi = await readLumiState()
    if (!lumi) return { ok: true, skipped: 'lumi_scribe-not-installed' }
    if (chatId) return callRunner(uid, { action: 'sync', userId: uid, chatId })
    return callRunner(uid, { action: 'syncAll', userId: uid })
  }

  async function status(userId?: string): Promise<Record<string, any>> {
    const uid = typeof userId === 'string' && userId.trim() ? userId.trim() : lastUserId
    if (!uid) return { ok: false, error: 'no signed-in userId known yet' }
    lastUserId = uid
    const lumi = await readLumiState()
    const runner = await callRunner(uid, { action: 'status', userId: uid })
    return {
      ok: runner.ok !== false,
      lumiScribe: Boolean(lumi),
      spindleMap: runner.spindleMap === true,
      bothInstalled: Boolean(lumi) && runner.spindleMap === true,
      logPath: runner.logPath,
      ...(runner.error ? { error: runner.error } : {}),
    }
  }

  function scheduleSync(userId: string | undefined, chatId: string | undefined, delayMs: number): void {
    if (!userId || !chatId) return
    lastUserId = userId
    const key = `${userId}:${chatId}`
    const existing = timers.get(key)
    if (existing) clearTimeout(existing)
    const timer = setTimeout(() => {
      timers.delete(key)
      void syncNow(userId, chatId).catch((err) =>
        log(spindle, `sync failed: ${errorMessage(err)}`),
      )
    }, delayMs)
    try { (timer as any).unref?.() } catch { /* ignore */ }
    timers.set(key, timer)
  }

  // Prompt injection dedupe: keep exactly one [Schedule] block, sourced from
  // lumi_scribe's published state.
  try {
    if (typeof spindle.registerInterceptor === 'function') {
      const dispose = spindle.registerInterceptor(
        async (messages: any[], context: any) => {
          const userId = context?.userId
          const chatId = context?.chatId
          if (!userId || !chatId || !Array.isArray(messages)) return messages
          const state = await readLumiState()
          if (!state) return messages
          const chats = state.chats && typeof state.chats === 'object' ? state.chats : {}
          const entry = chats[chatId]
          if (entry && entry.userId && entry.userId !== userId) return messages
          const block = typeof entry?.block === 'string' && entry.block.trim() ? entry.block : null
          // If Lumi Scribe has no block for this chat, leave any existing
          // [Schedule] block untouched instead of stripping it.
          if (!block) return messages
          const scheduleIndexes: number[] = []
          messages.forEach((message, index) => {
            if (isScheduleBlock(message)) scheduleIndexes.push(index)
          })
          if (scheduleIndexes.length === 1) {
            const only = messages[scheduleIndexes[0]!]
            if (typeof only?.content === 'string' && only.content.trim() === block.trim()) {
              // Already the canonical block: no new message, no extra breakdown.
              return messages
            }
          }
          if (scheduleIndexes.length > 0) {
            const first = scheduleIndexes[0]!
            const next = messages
              .map((message, index) =>
                index === first ? { role: 'system', content: block } : message,
              )
              .filter((_, index) => !scheduleIndexes.includes(index) || index === first)
            return { messages: next, breakdown: [] }
          }
          const next = [...messages, { role: 'system', content: block }]
          return {
            messages: next,
            breakdown: [{ messageIndex: next.length - 1, name: 'Schedule' }],
          }
        },
        { priority: INTERCEPTOR_PRIORITY, required: false },
      )
      if (typeof dispose === 'function') disposers.push(dispose)
    }
  } catch (err) {
    log(spindle, `interceptor registration failed: ${errorMessage(err)}`)
  }

  function on(event: string, handler: (payload: any, userId?: string) => void): void {
    try {
      if (typeof spindle.on !== 'function') return
      const dispose = spindle.on(event, handler)
      if (typeof dispose === 'function') disposers.push(dispose)
    } catch (err) {
      log(spindle, `event ${event} subscription failed: ${errorMessage(err)}`)
    }
  }

  on('MESSAGE_SENT', (payload, userId) => {
    scheduleSync(userId, payload?.chatId, SYNC_DEBOUNCE_MS)
  })
  on('MESSAGE_EDITED', (payload, userId) => {
    if (isNonFinalLumiScribeMessage(payload?.message)) return
    scheduleSync(userId, payload?.chatId, SYNC_DEBOUNCE_MS)
  })
  on('MESSAGE_SWIPED', (payload, userId) => {
    if (isNonFinalLumiScribeMessage(payload?.message)) return
    scheduleSync(userId, payload?.chatId, SYNC_DEBOUNCE_MS)
  })
  on('SWIPE_EDITED', (payload, userId) => {
    if (isNonFinalLumiScribeMessage(payload?.message)) return
    scheduleSync(userId, payload?.chatId, SYNC_DEBOUNCE_MS)
  })
  on('CHAT_SWITCHED', (payload, userId) => {
    scheduleSync(userId, payload?.chatId, 500)
  })

  // Lumi Scribe manual clock/agenda edits and auto-pull updates only publish
  // RPC state; poll revisions so the map doc catches up without a chat event.
  let pollTicks = 0
  const poll = setInterval(() => {
    void (async () => {
      const state = await readLumiState()
      if (!state) return
      const chats = state.chats && typeof state.chats === 'object' ? state.chats : {}
      const userIds = new Set<string>()
      for (const [chatId, rawEntry] of Object.entries(chats)) {
        const entry = rawEntry as any
        const revision = typeof entry?.revision === 'number' ? entry.revision : 0
        const userId = typeof entry?.userId === 'string' ? entry.userId : ''
        if (userId) userIds.add(userId)
        const previous = lastLumiRevisions.get(chatId)
        lastLumiRevisions.set(chatId, revision)
        if (!pollInitialized || previous === undefined || previous === revision) continue
        if (!userId) continue
        scheduleSync(userId, chatId, 300)
      }
      pollInitialized = true
      pollTicks += 1
      // Periodic full sync is a safety net for map-side mirror documents.
      if (pollTicks % 5 === 0) {
        for (const userId of userIds) {
          void callRunner(userId, { action: 'syncAll', userId }).catch(() => undefined)
        }
      }
    })().catch(() => undefined)
  }, 3000)
  try { (poll as any).unref?.() } catch { /* ignore */ }
  disposers.push(() => clearInterval(poll))

  return {
    dispose() {
      for (const dispose of disposers) {
        try { dispose() } catch { /* ignore */ }
      }
      for (const timer of timers.values()) clearTimeout(timer)
      timers.clear()
    },
    syncNow,
    status,
  }
}
