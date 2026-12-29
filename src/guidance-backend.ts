/**
 * Guidance backend — steer the current story beat toward one greeting, then
 * rewrite that greeting into the next assistant turn on Summon.
 *
 * State is per user + chat in userStorage (`guidance/chats/<chatId>.json`),
 * never on the character card. The interceptor only reads and splices; it
 * never writes state or calls a model. The rewrite call happens only from the
 * explicit Summon message.
 */

import {
  buildGuidanceNote,
  buildRewriteMessages,
  extractGeneratedText,
  greetingAt,
  greetingsFromCharacter,
  injectGuidance,
  isGroupChat,
  nextGreetingAfter,
  openingGreetingIndex,
  resolveGuidanceRoute,
  type GuidanceCharacter,
  type GuidanceGreeting,
  type StoredGuidanceRoute,
  type TranscriptTurn,
} from './guidance-core'

declare const spindle: any

const STORAGE_PREFIX = 'guidance/chats/'
const INTERCEPTOR_PRIORITY = 350
const TRANSCRIPT_TAIL = 120

function log(message: string): void {
  try { spindle.log?.info?.(`[guidance] ${message}`) } catch { /* ignore */ }
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

/** Tiny string hash, just for cache keys. */
function hashText(text: string): string {
  let h = 5381
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0
  return (h >>> 0).toString(36) + ':' + text.length
}

interface Resolved {
  chat: any | null
  characterId: string
  character: GuidanceCharacter | null
  greetings: GuidanceGreeting[]
  group: boolean
  currentIndex: number | null
  targetIndex: number | null
  enabled: boolean
  target: GuidanceGreeting | null
  error?: string
  disabledReason?: string
}

export function installGuidanceBackend(api: any = spindle): { dispose: () => void } {
  const routeCache = new Map<string, unknown>()
  const chatCache = new Map<string, any>()
  const characterCache = new Map<string, GuidanceCharacter | null>()
  const greetingCache = new Map<string, GuidanceGreeting[]>()
  const macroCache = new Map<string, string>()
  const busy = new Set<string>()
  const disposers: Array<() => void> = []

  const keyOf = (userId: string, chatId: string): string => `${userId}:${chatId}`
  const storagePath = (chatId: string): string => `${STORAGE_PREFIX}${encodeURIComponent(chatId)}.json`

  async function readStored(chatId: string, userId: string): Promise<unknown> {
    const key = keyOf(userId, chatId)
    if (routeCache.has(key)) return routeCache.get(key)
    let raw: unknown = null
    try {
      raw = await api.userStorage.getJson(storagePath(chatId), { fallback: null, userId })
    } catch (err) {
      log(`could not read route for chat ${chatId}: ${errorMessage(err)}`)
    }
    routeCache.set(key, raw ?? null)
    return raw ?? null
  }

  async function writeStored(route: StoredGuidanceRoute, userId: string): Promise<void> {
    routeCache.set(keyOf(userId, route.chatId), route)
    await api.userStorage.setJson(storagePath(route.chatId), route, { userId, indent: 2 })
  }

  async function loadChat(chatId: string, userId: string): Promise<any | null> {
    const key = keyOf(userId, chatId)
    if (chatCache.has(key)) return chatCache.get(key) ?? null
    let chat: any = null
    try {
      chat = await api.chats.get(chatId, userId)
    } catch (err) {
      log(`could not load chat ${chatId}: ${errorMessage(err)}`)
    }
    chatCache.set(key, chat ?? null)
    return chat ?? null
  }

  async function loadCharacter(characterId: string, userId: string): Promise<GuidanceCharacter | null> {
    const key = `${userId}:${characterId}`
    if (characterCache.has(key)) return characterCache.get(key) ?? null
    let character: GuidanceCharacter | null = null
    // The frontend pushes greetings through `guidance:character` (it can read
    // the active character without a backend `characters` grant). Only fall
    // back to the backend API when that permission happens to be granted.
    let permitted = false
    try { permitted = api.permissions?.has?.('characters') === true } catch { permitted = false }
    if (permitted) {
      try {
        character = await api.characters.get(characterId, userId)
      } catch (err) {
        log(`could not load character ${characterId}: ${errorMessage(err)}`)
      }
    }
    characterCache.set(key, character ?? null)
    return character ?? null
  }

  function rememberCharacter(characterId: string, userId: string, raw: any): void {
    if (!characterId || !raw || typeof raw !== 'object') return
    const character: GuidanceCharacter = {
      id: characterId,
      name: typeof raw.name === 'string' ? raw.name : undefined,
      first_mes: typeof raw.first_mes === 'string' ? raw.first_mes : '',
      alternate_greetings: Array.isArray(raw.alternate_greetings)
        ? raw.alternate_greetings.filter((g: unknown): g is string => typeof g === 'string')
        : [],
    }
    characterCache.set(`${userId}:${characterId}`, character)
    greetingCache.delete(`${userId}:${characterId}`)
  }

  async function loadGreetings(characterId: string, userId: string): Promise<GuidanceGreeting[]> {
    const key = `${userId}:${characterId}`
    const cached = greetingCache.get(key)
    if (cached) return cached
    const character = await loadCharacter(characterId, userId)
    const greetings = greetingsFromCharacter(character)
    greetingCache.set(key, greetings)
    return greetings
  }

  async function resolveGreetingText(
    greeting: GuidanceGreeting,
    chatId: string,
    characterId: string,
    userId: string,
  ): Promise<string> {
    const raw = greeting.text
    if (!api.macros?.resolve) return raw
    const key = `${userId}:${chatId}:${greeting.index}:${hashText(raw)}`
    const cached = macroCache.get(key)
    if (cached !== undefined) return cached
    let resolved = raw
    try {
      const result = await api.macros.resolve(raw, {
        chatId,
        characterId: characterId ?? undefined,
        userId,
        commit: false,
      })
      if (result && typeof result.text === 'string' && result.text.trim()) resolved = result.text
    } catch {
      /* Macro resolution is best-effort; the raw greeting is still usable. */
    }
    if (macroCache.size > 500) macroCache.clear()
    macroCache.set(key, resolved)
    return resolved
  }

  async function resolveGuidance(chatId: string, userId: string, characterHint?: string | null): Promise<Resolved> {
    const chat = await loadChat(chatId, userId)
    const characterId = typeof characterHint === 'string' && characterHint
      ? characterHint
      : typeof chat?.character_id === 'string' ? chat.character_id : ''
    if (!characterId) {
      return {
        chat, characterId, character: null, greetings: [], group: false,
        currentIndex: null, targetIndex: null, enabled: false, target: null,
        error: 'Could not determine the character for this chat.',
      }
    }
    const character = await loadCharacter(characterId, userId)
    if (!character) {
      return {
        chat, characterId, character, greetings: [], group: false,
        currentIndex: null, targetIndex: null, enabled: false, target: null,
        error: 'Could not load the character for this chat.',
      }
    }
    const greetings = await loadGreetings(characterId, userId)
    if (greetings.length === 0) {
      return {
        chat, characterId, character, greetings, group: false,
        currentIndex: null, targetIndex: null, enabled: false, target: null,
        error: 'This character has no greetings to guide toward.',
      }
    }
    if (isGroupChat(chat)) {
      return {
        chat, characterId, character, greetings, group: true,
        currentIndex: null, targetIndex: null, enabled: false, target: null,
        disabledReason: 'Guidance works in solo chats only.',
      }
    }
    const opening = openingGreetingIndex(chat, greetings)
    const stored = await readStored(chatId, userId)
    const pointer = resolveGuidanceRoute(stored, chatId, characterId, greetings, opening)
    const target = greetingAt(greetings, pointer.targetIndex)
    return {
      chat, characterId, character, greetings, group: false,
      currentIndex: pointer.currentIndex,
      targetIndex: pointer.targetIndex,
      enabled: pointer.enabled,
      target,
    }
  }

  async function stateFor(chatId: string, userId: string): Promise<any> {
    const resolved = await resolveGuidance(chatId, userId)
    return {
      type: 'guidance:state',
      chatId,
      characterId: resolved.characterId || null,
      characterName: typeof resolved.character?.name === 'string' ? resolved.character.name : null,
      group: resolved.group,
      greetings: resolved.greetings.map((g) => ({ index: g.index, text: g.text })),
      currentIndex: resolved.currentIndex,
      targetIndex: resolved.targetIndex,
      enabled: resolved.enabled,
      busy: busy.has(keyOf(userId, chatId)),
      error: resolved.error ?? null,
      disabledReason: resolved.disabledReason ?? null,
    }
  }

  async function sendState(chatId: string, userId: string): Promise<void> {
    try {
      api.sendToFrontend(await stateFor(chatId, userId), userId)
    } catch (err) {
      log(`could not send state for chat ${chatId}: ${errorMessage(err)}`)
    }
  }

  function sendError(chatId: string, userId: string, message: string): void {
    try {
      api.sendToFrontend({ type: 'guidance:error', chatId, message }, userId)
    } catch { /* frontend may have gone away */ }
    try {
      api.toast?.error?.(message, { title: 'Guidance' })
    } catch { /* optional */ }
  }

  // -------------------------------------------------------------------------
  // Interceptor: every generation gets the guidance note toward the target.
  // -------------------------------------------------------------------------
  let interceptorOff: (() => void) | null = null
  try {
    if (typeof api.registerInterceptor === 'function') {
      interceptorOff = api.registerInterceptor(async (messages: any[], context: any) => {
        try {
          if (!context || context.generationType === 'impersonate' || context.generationType === 'quiet') return messages
          const chatId = typeof context.chatId === 'string' ? context.chatId : ''
          const userId = typeof context.userId === 'string' ? context.userId : ''
          if (!chatId || !userId) return messages
          const resolved = await resolveGuidance(chatId, userId, typeof context.characterId === 'string' ? context.characterId : null)
          if (!resolved.enabled || resolved.group || !resolved.target) return messages
          const targetText = await resolveGreetingText(resolved.target, chatId, resolved.characterId, userId)
          const note = buildGuidanceNote(targetText)
          if (!note) return messages
          const injected = injectGuidance(messages, note)
          if (!injected) return messages
          log(`chat ${chatId}: guidance toward greeting ${resolved.target.index + 1} (${resolved.characterId})`)
          if (injected.injectedIndex === null) return { messages: injected.messages }
          return {
            messages: injected.messages,
            breakdown: [{ messageIndex: injected.injectedIndex, name: 'Guidance' }],
          }
        } catch (err) {
          log(`interceptor degraded safely: ${errorMessage(err)}`)
          return messages
        }
      }, INTERCEPTOR_PRIORITY)
    }
  } catch (err) {
    log(`interceptor registration failed: ${errorMessage(err)}`)
  }

  // -------------------------------------------------------------------------
  // Frontend messages
  // -------------------------------------------------------------------------
  async function setTarget(chatId: string, userId: string, targetIndex: number): Promise<void> {
    const resolved = await resolveGuidance(chatId, userId)
    if (resolved.error || resolved.group) {
      sendError(chatId, userId, resolved.error ?? resolved.disabledReason ?? 'Guidance is unavailable here.')
      await sendState(chatId, userId)
      return
    }
    const target = greetingAt(resolved.greetings, targetIndex)
    if (!target) {
      sendError(chatId, userId, 'That greeting no longer exists on this character.')
      await sendState(chatId, userId)
      return
    }
    if (resolved.currentIndex === target.index) {
      sendError(chatId, userId, 'That is the greeting the story is already in.')
      await sendState(chatId, userId)
      return
    }
    const route: StoredGuidanceRoute = {
      chatId,
      characterId: resolved.characterId,
      currentIndex: resolved.currentIndex ?? target.index,
      targetIndex: target.index,
      enabled: resolved.enabled,
      updatedAt: Date.now(),
    }
    try {
      await writeStored(route, userId)
    } catch (err) {
      sendError(chatId, userId, `Could not save the guidance target: ${errorMessage(err)}`)
    }
    await sendState(chatId, userId)
  }

  async function skipTarget(chatId: string, userId: string): Promise<void> {
    const resolved = await resolveGuidance(chatId, userId)
    if (resolved.error || resolved.group) {
      sendError(chatId, userId, resolved.error ?? resolved.disabledReason ?? 'Guidance is unavailable here.')
      await sendState(chatId, userId)
      return
    }
    if (!resolved.target) {
      await sendState(chatId, userId)
      return
    }
    const next = nextGreetingAfter(resolved.greetings, resolved.target.index)
    const route: StoredGuidanceRoute = {
      chatId,
      characterId: resolved.characterId,
      currentIndex: resolved.currentIndex ?? resolved.target.index,
      targetIndex: next,
      enabled: resolved.enabled,
      updatedAt: Date.now(),
    }
    try {
      await writeStored(route, userId)
    } catch (err) {
      sendError(chatId, userId, `Could not save the guidance target: ${errorMessage(err)}`)
    }
    await sendState(chatId, userId)
  }

  async function setEnabled(chatId: string, userId: string, enabled: boolean): Promise<void> {
    const resolved = await resolveGuidance(chatId, userId)
    if (resolved.error || resolved.group) {
      sendError(chatId, userId, resolved.error ?? resolved.disabledReason ?? 'Guidance is unavailable here.')
      await sendState(chatId, userId)
      return
    }
    const route: StoredGuidanceRoute = {
      chatId,
      characterId: resolved.characterId,
      currentIndex: resolved.currentIndex ?? 0,
      targetIndex: resolved.targetIndex,
      enabled,
      updatedAt: Date.now(),
    }
    try {
      await writeStored(route, userId)
    } catch (err) {
      sendError(chatId, userId, `Could not save the guidance switch: ${errorMessage(err)}`)
    }
    await sendState(chatId, userId)
  }

  async function readTranscript(chatId: string, userId: string): Promise<TranscriptTurn[]> {
    if (!api.chat || typeof api.chat.getMessages !== 'function') {
      throw new Error('This host does not expose chat messages to the extension.')
    }
    let rows: any[] = []
    try {
      rows = await api.chat.getMessages(chatId, {
        tail: TRANSCRIPT_TAIL,
        includeExtra: false,
        light: true,
      })
    } catch {
      // Older hosts accept no options object.
      try {
        rows = await api.chat.getMessages(chatId)
      } catch {
        rows = []
      }
    }
    if (!Array.isArray(rows)) return []
    const turns: TranscriptTurn[] = []
    for (const row of rows) {
      if (!row || typeof row !== 'object') continue
      if (row.hidden === true) continue
      const role = row.role === 'user' || row.role === 'assistant'
        ? row.role
        : row.is_user === true ? 'user' : row.is_user === false ? 'assistant' : null
      if (!role) continue
      const content = typeof row.content === 'string' ? row.content.trim() : ''
      if (!content) continue
      turns.push({
        role,
        speaker: typeof row.name === 'string' && row.name.trim() ? row.name.trim() : undefined,
        content,
      })
    }
    return turns
  }

  async function pickConnection(userId: string): Promise<any> {
    if (!api.connections || typeof api.connections.list !== 'function') {
      throw new Error('This host does not expose connection profiles.')
    }
    const list = await api.connections.list(userId)
    const connections = Array.isArray(list) ? list : []
    const connection = connections.find((c: any) => c && c.is_default === true) ?? connections[0]
    if (!connection) throw new Error('No connection profile is configured. Add one under Connections first.')
    return connection
  }

  async function summon(chatId: string, userId: string): Promise<void> {
    const cacheKey = keyOf(userId, chatId)
    if (busy.has(cacheKey)) return
    const resolved = await resolveGuidance(chatId, userId)
    if (resolved.error || resolved.group || !resolved.target) {
      sendError(chatId, userId, resolved.error ?? resolved.disabledReason ?? 'There is no later greeting to summon.')
      await sendState(chatId, userId)
      return
    }

    busy.add(cacheKey)
    try {
      await sendState(chatId, userId)

      const transcript = await readTranscript(chatId, userId)
      const greetingText = await resolveGreetingText(resolved.target, chatId, resolved.characterId, userId)
      const connection = await pickConnection(userId)
      const request: Record<string, unknown> = {
        type: 'raw',
        messages: buildRewriteMessages({
          transcript,
          greeting: greetingText,
          characterName: typeof resolved.character?.name === 'string' ? resolved.character.name : null,
        }),
        connection_id: connection.id,
        userId,
        signal: AbortSignal.timeout(120_000),
      }
      if (typeof connection.model === 'string' && connection.model) {
        request.model = connection.model
        request.parameters = { model: connection.model }
      }
      const result = await api.generate.raw(request)
      const rewritten = extractGeneratedText(result)
      if (!rewritten) throw new Error('The model returned an empty rewrite.')

      if (!api.chat || typeof api.chat.appendMessage !== 'function') {
        throw new Error('This host does not let the extension append chat messages.')
      }
      await api.chat.appendMessage(chatId, { role: 'assistant', content: rewritten }, { triggerGeneration: false })

      const nextTarget = nextGreetingAfter(resolved.greetings, resolved.target.index)
      const route: StoredGuidanceRoute = {
        chatId,
        characterId: resolved.characterId,
        currentIndex: resolved.target.index,
        targetIndex: nextTarget,
        enabled: resolved.enabled,
        updatedAt: Date.now(),
      }
      await writeStored(route, userId)

      const position = resolved.greetings.findIndex((g) => g.index === resolved.target!.index) + 1
      try {
        api.toast?.success?.(`Summoned greeting ${position} into the next turn.`, { title: 'Guidance' })
      } catch { /* optional */ }
    } catch (err) {
      sendError(chatId, userId, `Could not summon the greeting: ${errorMessage(err)}`)
    } finally {
      busy.delete(cacheKey)
      await sendState(chatId, userId)
    }
  }

  async function handleMessage(payload: any, userId: string): Promise<void> {
    if (!payload || typeof payload !== 'object') return
    const type = typeof payload.type === 'string' ? payload.type : ''
    if (!type.startsWith('guidance:')) return
    const chatId = typeof payload.chatId === 'string' ? payload.chatId : ''
    if (!chatId || !userId) return
    switch (type) {
      case 'guidance:character': {
        const characterId = typeof payload.characterId === 'string' ? payload.characterId : ''
        rememberCharacter(characterId, userId, payload.character)
        return
      }
      case 'guidance:get':
        await sendState(chatId, userId)
        return
      case 'guidance:set-target':
        await setTarget(chatId, userId, Number(payload.targetIndex))
        return
      case 'guidance:set-enabled':
        await setEnabled(chatId, userId, payload.enabled === true)
        return
      case 'guidance:skip':
        await skipTarget(chatId, userId)
        return
      case 'guidance:summon':
        await summon(chatId, userId)
        return
      default:
        return
    }
  }

  let frontendOff: (() => void) | null = null
  try {
    if (typeof api.onFrontendMessage === 'function') {
      frontendOff = api.onFrontendMessage((payload: any, userId: string) => {
        return handleMessage(payload, userId)
      })
      disposers.push(() => { try { frontendOff?.() } catch { /* ignore */ } })
      if (interceptorOff) disposers.push(() => { try { interceptorOff?.() } catch { /* ignore */ } })
    } else if (interceptorOff) {
      disposers.push(() => { try { interceptorOff?.() } catch { /* ignore */ } })
    }
  } catch (err) {
    log(`frontend message binding failed: ${errorMessage(err)}`)
  }

  // -------------------------------------------------------------------------
  // Cache invalidation. Clearing too much only costs a re-read.
  // -------------------------------------------------------------------------
  const clearCharacters = (): void => {
    characterCache.clear()
    greetingCache.clear()
    macroCache.clear()
  }
  const clearMacros = (): void => { macroCache.clear() }
  const clearChats = (): void => { chatCache.clear(); macroCache.clear() }
  try {
    if (typeof api.on === 'function') {
      for (const [event, handler] of [
        ['CHARACTER_EDITED', clearCharacters],
        ['CHARACTER_DELETED', clearCharacters],
        ['PERSONA_CHANGED', clearMacros],
        ['CHAT_CHANGED', clearChats],
      ] as const) {
        const off = api.on(event, handler)
        if (typeof off === 'function') disposers.push(off)
      }
    }
  } catch (err) {
    log(`event binding failed: ${errorMessage(err)}`)
  }

  log('backend loaded')

  return {
    dispose(): void {
      for (const off of disposers.splice(0)) {
        try { off() } catch { /* ignore */ }
      }
    },
  }
}
