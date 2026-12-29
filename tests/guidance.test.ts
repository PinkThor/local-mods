import { describe, expect, test } from 'bun:test'
import {
  buildGuidanceNote,
  buildRewriteMessages,
  extractGeneratedText,
  greetingsFromCharacter,
  injectGuidance,
  nextGreetingAfter,
  openingGreetingIndex,
  resolveGuidanceRoute,
} from '../src/guidance-core'
import { installGuidanceBackend } from '../src/guidance-backend'

const GREETINGS = [
  'A quiet ranch at dusk.',
  'Two weeks later, the fences are repaired and the evening fire is lit.',
  'One more week on, the storm has passed and the road is clear.',
  'The last morning before the stagecoach leaves.',
]

function character(first = GREETINGS[0], alternates = GREETINGS.slice(1)) {
  return { id: 'charA', name: 'Wade', first_mes: first, alternate_greetings: alternates }
}

function history() {
  return [
    { role: 'system', content: 'preset' },
    { role: 'user', content: 'I step off the coach.', __isChatHistory: true, sourceIndexInChat: 0 },
    { role: 'assistant', content: 'The dust settles.', __isChatHistory: true, sourceIndexInChat: 1 },
    { role: 'user', content: 'I look around.', __isChatHistory: true, sourceIndexInChat: 2 },
  ]
}

interface Harness {
  api: any
  storage: Map<string, unknown>
  sends: Array<{ payload: any; userId: string }>
  generated: any[]
  appended: Array<{ chatId: string; message: any }>
  messages: any[]
  handler: ((payload: any, userId: string) => any) | null
  interceptor: ((messages: any[], context: any) => any) | null
  setMessages: (messages: any[]) => void
}

function makeHarness(options: { chats?: Record<string, any>; characters?: Record<string, any>; messages?: any[]; connections?: any[]; allowCharacters?: boolean } = {}): Harness {
  const storage = new Map<string, unknown>()
  const harness: Harness = {
    storage,
    sends: [],
    generated: [],
    appended: [],
    messages: options.messages ?? history(),
    handler: null,
    interceptor: null,
    setMessages(next) { harness.messages = next },
    api: null,
  }
  const chats = options.chats ?? {
    chatA: { id: 'chatA', character_id: 'charA', metadata: { activeGreetingIndex: 0 } },
    groupA: { id: 'groupA', character_id: 'charA', metadata: { group: true, activeGreetingIndex: 0 } },
  }
  const characters = options.characters ?? { charA: character() }
  const connections = options.connections ?? [{ id: 'connA', model: 'model-x', is_default: true }]
  harness.api = {
    log: { info() {}, warn() {}, error() {} },
    permissions: { has: (permission: string) => permission === 'characters' && options.allowCharacters !== false },
    userStorage: {
      getJson: async (path: string, opts: { fallback?: unknown; userId?: string }) => {
        const key = `${opts?.userId ?? ''}:${path}`
        return storage.has(key) ? storage.get(key) : opts?.fallback
      },
      setJson: async (path: string, value: unknown, opts: { userId?: string }) => {
        storage.set(`${opts?.userId ?? ''}:${path}`, value)
      },
    },
    chats: { get: async (id: string) => chats[id] ?? null },
    characters: { get: async (id: string) => characters[id] ?? null },
    macros: { resolve: async (text: string) => ({ text: text.replace(/\{\{char\}\}/g, 'Wade').replace(/\{\{user\}\}/g, 'Cherlene') }) },
    registerInterceptor: (fn: any) => { harness.interceptor = fn; return () => { harness.interceptor = null } },
    onFrontendMessage: (fn: any) => { harness.handler = fn; return () => { harness.handler = null } },
    sendToFrontend: (payload: any, userId: string) => { harness.sends.push({ payload, userId }) },
    toast: { error() {}, success() {}, info() {} },
    connections: { list: async () => connections },
    generate: {
      raw: async (request: any) => {
        harness.generated.push(request)
        return { content: 'Wade sets down his tools and looks up.' }
      },
    },
    chat: {
      getMessages: async () => harness.messages,
      appendMessage: async (chatId: string, message: any) => {
        harness.appended.push({ chatId, message })
        harness.messages = [...harness.messages, { role: message.role, content: message.content, name: 'Wade' }]
        return { id: 'new-message' }
      },
    },
    on: () => () => {},
  }
  installGuidanceBackend(harness.api)
  return harness
}

const context = {
  chatId: 'chatA',
  userId: 'userA',
  characterId: 'charA',
  generationType: 'normal',
}

describe('guidance core', () => {
  test('greetings are indexed like the host: first_mes 0, alternates 1..', () => {
    const list = greetingsFromCharacter(character('Opening', ['', 'Second', 'Third']))
    expect(list.map((g) => [g.index, g.text])).toEqual([[0, 'Opening'], [2, 'Second'], [3, 'Third']])
  })

  test('the opening greeting comes from chat metadata, then the earliest greeting', () => {
    const list = greetingsFromCharacter(character())
    expect(openingGreetingIndex({ metadata: { activeGreetingIndex: 2 } }, list)).toBe(2)
    expect(openingGreetingIndex({ metadata: { activeGreetingIndex: 99 } }, list)).toBe(0)
    expect(openingGreetingIndex({ metadata: {} }, list)).toBe(0)
  })

  test('the default target is the next greeting after the current one', () => {
    const list = greetingsFromCharacter(character())
    const route = resolveGuidanceRoute(null, 'chatA', 'charA', list, 0)
    expect(route.currentIndex).toBe(0)
    expect(route.targetIndex).toBe(1)
    expect(route.enabled).toBe(false)
    expect(nextGreetingAfter(list, 0)).toBe(1)
    expect(nextGreetingAfter(list, 3)).toBeNull()
  })

  test('a saved route keeps its target, including the explicit final null', () => {
    const list = greetingsFromCharacter(character())
    expect(resolveGuidanceRoute({ chatId: 'c', characterId: 'charA', currentIndex: 1, targetIndex: 3 }, 'c', 'charA', list, 0).targetIndex).toBe(3)
    expect(resolveGuidanceRoute({ chatId: 'c', characterId: 'charA', currentIndex: 3, targetIndex: null }, 'c', 'charA', list, 0).targetIndex).toBeNull()
    expect(resolveGuidanceRoute({ chatId: 'c', characterId: 'charA', currentIndex: 1, targetIndex: 2, enabled: true }, 'c', 'charA', list, 0).enabled).toBe(true)
  })

  test('a route from another character or with a vanished target falls back to the next greeting', () => {
    const list = greetingsFromCharacter(character())
    const other = resolveGuidanceRoute({ chatId: 'c', characterId: 'other', currentIndex: 2, targetIndex: 3 }, 'c', 'charA', list, 0)
    expect(other.currentIndex).toBe(0)
    expect(other.targetIndex).toBe(1)
    const gone = resolveGuidanceRoute({ chatId: 'c', characterId: 'charA', currentIndex: 1, targetIndex: 99 }, 'c', 'charA', list, 0)
    expect(gone.targetIndex).toBe(2)
  })

  test('the guidance note carries the whole target and says not to start it yet', () => {
    const note = buildGuidanceNote(GREETINGS[1]!)
    expect(note).toContain(GREETINGS[1]!)
    expect(note).toContain('Do not skip ahead')
    expect(note).not.toContain('Upcoming scene:\n\n')
  })

  test('injection appends to the last user history turn, not the system prompt or an assistant turn', () => {
    const messages = history()
    const injected = injectGuidance(messages, 'A note.')
    expect(injected).not.toBeNull()
    expect(injected!.appendedTo).toBe('user')
    expect(injected!.messages[3]!.content).toContain('A note.')
    expect(injected!.messages[1]!.content).not.toContain('A note.')
    expect(messages[3]!.content).toBe('I look around.')
  })

  test('injection handles a multipart user turn and falls back to a trailing system message', () => {
    const multipart = [
      { role: 'user', content: [{ type: 'text', text: 'Hello' }], __isChatHistory: true },
    ]
    const injected = injectGuidance(multipart, 'A note.')
    expect(injected!.appendedTo).toBe('user')
    expect((injected!.messages[0]!.content as any[]).at(-1).text).toContain('A note.')

    const lastIsAssistant = [
      { role: 'user', content: 'Hello', __isChatHistory: true },
      { role: 'assistant', content: 'Hi', __isChatHistory: true },
    ]
    const fallback = injectGuidance(lastIsAssistant, 'A note.')
    expect(fallback!.appendedTo).toBe('system')
    expect(fallback!.injectedIndex).toBe(2)
    expect(fallback!.messages[2]!.role).toBe('system')
  })

  test('the rewrite request contains the transcript and the whole greeting', () => {
    const prompts = buildRewriteMessages({
      transcript: [
        { role: 'user', speaker: 'Cherlene', content: 'I look around.' },
        { role: 'assistant', speaker: 'Wade', content: 'Dust settles.' },
      ],
      greeting: GREETINGS[2]!,
      characterName: 'Wade',
    })
    expect(prompts[0]!.role).toBe('system')
    expect(prompts[1]!.content).toContain('Cherlene: I look around.')
    expect(prompts[1]!.content).toContain('Wade: Dust settles.')
    expect(prompts[1]!.content).toContain(GREETINGS[2]!)
    expect(prompts[0]!.content).toContain('Output only the rewritten message.')
  })

  test('generated text is extracted from the common raw-call shapes', () => {
    expect(extractGeneratedText('  hello  ')).toBe('hello')
    expect(extractGeneratedText({ content: 'hi' })).toBe('hi')
    expect(extractGeneratedText({ content: [{ type: 'text', text: 'a' }, { type: 'text', text: 'b' }] })).toBe('ab')
    expect(extractGeneratedText({ choices: [{ message: { content: 'choice' } }] })).toBe('choice')
    expect(extractGeneratedText({ choices: [{ text: 'legacy' }] })).toBe('legacy')
    expect(extractGeneratedText({})).toBe('')
  })
})

describe('guidance backend', () => {
  async function enable(h: Harness): Promise<void> {
    await h.handler!({ type: 'guidance:set-enabled', chatId: 'chatA', enabled: true }, 'userA')
  }

  test('guidance is off by default, and the switch turns it on and off', async () => {
    const h = makeHarness()
    const before = history()
    expect(await h.interceptor!(before, context)).toBe(before)
    await enable(h)
    const on = await h.interceptor!(history(), context)
    expect(on.messages[3].content).toContain(GREETINGS[1]!)
    await h.handler!({ type: 'guidance:set-enabled', chatId: 'chatA', enabled: false }, 'userA')
    const off = history()
    expect(await h.interceptor!(off, context)).toBe(off)
  })

  test('every generation gets guidance toward the target greeting', async () => {
    const h = makeHarness()
    await enable(h)
    const result = await h.interceptor!(history(), context)
    expect(result.messages[3].content).toContain(GREETINGS[1]!)
    expect(result.messages[3].content).toContain('(OOC: Guidance for the current beat')
    expect(result.messages[3].content).toContain('Do not reply to this note.')
  })

  test('the target can be picked, and guidance follows it', async () => {
    const h = makeHarness()
    await enable(h)
    await h.handler!({ type: 'guidance:set-target', chatId: 'chatA', targetIndex: 3 }, 'userA')
    const result = await h.interceptor!(history(), context)
    expect(result.messages[3].content).toContain(GREETINGS[3]!)
    expect(h.sends.at(-1)!.payload).toMatchObject({ type: 'guidance:state', chatId: 'chatA', targetIndex: 3 })
  })

  test('Summon rewrites the target greeting into the next assistant turn and advances the target', async () => {
    const h = makeHarness()
    await enable(h)
    await h.handler!({ type: 'guidance:summon', chatId: 'chatA' }, 'userA')

    expect(h.generated).toHaveLength(1)
    const request = h.generated[0]
    expect(request.messages[1].content).toContain('Chat so far:')
    expect(request.messages[1].content).toContain('Upcoming greeting to rewrite:')
    expect(request.messages[1].content).toContain(GREETINGS[1]!)
    expect(request.connection_id).toBe('connA')
    expect(request.model).toBe('model-x')
    expect(request.parameters).toEqual({ model: 'model-x' })

    expect(h.appended).toHaveLength(1)
    expect(h.appended[0]!.message).toEqual({ role: 'assistant', content: 'Wade sets down his tools and looks up.' })

    const saved = h.storage.get('userA:guidance/chats/chatA.json') as any
    expect(saved.currentIndex).toBe(1)
    expect(saved.targetIndex).toBe(2)

    const next = await h.interceptor!(history(), context)
    expect(next.messages[3].content).toContain(GREETINGS[2]!)
    expect(next.messages[3].content).not.toContain(GREETINGS[1]!)
  })

  test('after the final greeting is summoned, guidance stops', async () => {
    const h = makeHarness()
    await enable(h)
    await h.handler!({ type: 'guidance:set-target', chatId: 'chatA', targetIndex: 3 }, 'userA')
    await h.handler!({ type: 'guidance:summon', chatId: 'chatA' }, 'userA')
    const saved = h.storage.get('userA:guidance/chats/chatA.json') as any
    expect(saved.currentIndex).toBe(3)
    expect(saved.targetIndex).toBeNull()
    const result = await h.interceptor!(history(), context)
    expect(result).toEqual(history())
  })

  test('quiet, impersonate, and group generations are left untouched', async () => {
    const h = makeHarness()
    const quiet = history()
    expect(await h.interceptor!(quiet, { ...context, generationType: 'quiet' })).toBe(quiet)
    expect(await h.interceptor!(quiet, { ...context, generationType: 'impersonate' })).toBe(quiet)
    const grouped = await h.interceptor!(quiet, { ...context, chatId: 'groupA' })
    expect(grouped).toBe(quiet)
  })

  test('Skip moves the target on without appending a message', async () => {
    const h = makeHarness()
    await enable(h)
    await h.handler!({ type: 'guidance:skip', chatId: 'chatA' }, 'userA')
    const saved = h.storage.get('userA:guidance/chats/chatA.json') as any
    expect(saved.currentIndex).toBe(0)
    expect(saved.targetIndex).toBe(2)
    expect(h.appended).toHaveLength(0)
    const result = await h.interceptor!(history(), context)
    expect(result.messages[3].content).toContain(GREETINGS[2]!)
  })

  test('a failed summon reports an error and changes nothing', async () => {
    const h = makeHarness({ connections: [] })
    await h.handler!({ type: 'guidance:summon', chatId: 'chatA' }, 'userA')
    expect(h.appended).toHaveLength(0)
    expect(h.generated).toHaveLength(0)
    expect(h.storage.has('userA:guidance/chats/chatA.json')).toBe(false)
    expect(h.sends.some((entry) => entry.payload.type === 'guidance:error')).toBe(true)
  })

  test('greetings pushed by the frontend work without a backend characters grant', async () => {
    const h = makeHarness({ allowCharacters: false })
    await h.handler!({
      type: 'guidance:character',
      chatId: 'chatA',
      characterId: 'charA',
      character: { name: 'Wade', first_mes: GREETINGS[0], alternate_greetings: GREETINGS.slice(1) },
    }, 'userA')
    await enable(h)
    const result = await h.interceptor!(history(), context)
    expect(result.messages[3].content).toContain(GREETINGS[1]!)
    await h.handler!({ type: 'guidance:summon', chatId: 'chatA' }, 'userA')
    expect(h.appended).toHaveLength(1)
  })
})
