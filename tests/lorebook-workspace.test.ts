/**
 * Lorebook workspace tests.
 *
 * These mount the real overlay over a stand-in built-in tab root and drive the
 * management and reader flows. They also pin the "no editor" contract: only
 * search boxes exist as inputs, and the inclusion/entry switches are the only
 * mutations the surface performs.
 */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import { setupLorebookWorkspace, LOREBOOK_STYLE } from '../src/lorebook-workspace'

const globalKeys = ['window', 'document', 'HTMLElement', 'Element', 'Node', 'Event', 'MouseEvent', 'KeyboardEvent', 'MutationObserver'] as const
const previous: Record<string, unknown> = {}
let win: JSDOM['window']

function installDom() {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost:7860/' })
  win = dom.window
  for (const key of globalKeys) {
    previous[key] = (globalThis as any)[key]
    ;(globalThis as any)[key] = (win as any)[key]
  }
  return win
}

function restoreDom() {
  for (const key of globalKeys) {
    ;(globalThis as any)[key] = previous[key]
  }
}

const previousFetch = globalThis.fetch
const tick = () => new Promise((resolve) => setTimeout(resolve, 0))
const flush = async (rounds = 10) => { for (let i = 0; i < rounds; i++) await tick() }

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

const BOOKS = [
  { id: 'b-core', name: 'Core — Voice & Frame', folder: 'Core', description: 'Always-on voice', metadata: {} },
  { id: 'b-lumi', name: 'LumiBooks - Akari', folder: '', description: "Memoria's shelf", metadata: { lumibooks_chat_id: 'chat-1' } },
  { id: 'b-lumi2', name: 'LumiBooks - Unattached', folder: '', description: '', metadata: { lumibooks_chat_id: 'chat-2' } },
  { id: 'b-card', name: 'EnsembleCodex', folder: '', description: 'Card book', metadata: { source: 'character', auto_managed_by_character: true } },
  { id: 'b-hidden', name: 'Amelia Berkeley — The Ashgrove Case', folder: '', description: '', metadata: {} },
  { id: 'b-eldoria', name: 'Eldoria', folder: '', description: '', metadata: {} },
  { id: 'b-peck', name: 'Peck — Depth', folder: 'Peck', description: '', metadata: {} },
  { id: 'b-oureia', name: 'Oureia Old Stories — World Info', folder: '', description: '', metadata: {} },
]

const ATTACHMENTS = [
  { id: 'b-core', name: 'Core — Voice & Frame', folder: 'Core', sources: [{ kind: 'global' }] },
  { id: 'b-lumi', name: 'LumiBooks - Akari', folder: '', sources: [{ kind: 'chat' }] },
  { id: 'b-card', name: 'EnsembleCodex', folder: '', sources: [{ kind: 'character', id: 'char-1', name: 'Akari' }] },
]

const HIDDEN = {
  hidden: ['Amelia Berkeley — The Ashgrove Case', 'Oureia Old Stories — World Info'],
  hiddenIds: ['b-hidden', 'b-oureia'],
}

const CORE_ENTRIES = [
  {
    id: 'e1', world_book_id: 'b-core', comment: "Bruno's Bath", content: 'The bath is warm and the water steams.',
    key: ['bruno', 'bath'], keysecondary: [], constant: true, vectorized: false, disabled: false,
    position: 0, depth: 4, order_value: 100, priority: 10, probability: 100, revision: 3, group_name: '', use_probability: false,
  },
  {
    id: 'e2', world_book_id: 'b-core', comment: 'Morning Grooming Secrets', content: 'The morning routine starts with a brush.',
    key: ['grooming'], keysecondary: ['morning'], constant: false, vectorized: false, disabled: true,
    position: 4, depth: 2, order_value: 24, priority: 5, probability: 60, revision: 7, group_name: '', use_probability: true,
  },
]

interface Call { path: string; method: string; body: any }

function makeFetchWorld() {
  const calls: Call[] = []
  let globalIds = ['b-core']
  const chatIds = ['b-lumi']
  const entriesByBook: Record<string, any[]> = { 'b-core': CORE_ENTRIES.map((entry) => ({ ...entry })) }

  globalThis.fetch = (async (input: any, init?: RequestInit) => {
    const raw = String(input)
    const url = new URL(raw, 'http://localhost')
    const method = (init?.method ?? 'GET').toUpperCase()
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : null
    calls.push({ path: url.pathname + url.search, method, body })

    if (url.pathname === '/api/v1/world-books' && method === 'GET') {
      return jsonResponse({ data: BOOKS, total: BOOKS.length })
    }
    if (url.pathname === '/api/v1/settings/globalWorldBooks' && method === 'GET') {
      return jsonResponse({ key: 'globalWorldBooks', value: globalIds })
    }
    if (url.pathname === '/api/v1/settings/globalWorldBooks' && method === 'PUT') {
      globalIds = body.value
      return jsonResponse({ key: 'globalWorldBooks', value: globalIds })
    }
    if (url.pathname === '/api/v1/chats/chat-1' && method === 'GET') {
      return jsonResponse({ id: 'chat-1', metadata: { chat_world_book_ids: chatIds } })
    }
    if (url.pathname === '/api/v1/chats/chat-1/world-books' && method === 'GET') {
      return jsonResponse(ATTACHMENTS)
    }
    const chatBook = url.pathname.match(/^\/api\/v1\/chats\/chat-1\/world-books\/([^/]+)$/)
    if (chatBook && method === 'PUT') {
      const id = decodeURIComponent(chatBook[1])
      if (body?.attached) {
        if (!chatIds.includes(id)) chatIds.push(id)
      } else {
        const index = chatIds.indexOf(id)
        if (index !== -1) chatIds.splice(index, 1)
      }
      return jsonResponse({ id: 'chat-1', metadata: { chat_world_book_ids: chatIds } })
    }
    const listEntries = url.pathname.match(/^\/api\/v1\/world-books\/([^/]+)\/entries$/)
    if (listEntries && method === 'GET') {
      const entries = entriesByBook[decodeURIComponent(listEntries[1])] ?? []
      return jsonResponse({ data: entries, total: entries.length })
    }
    const bulk = url.pathname.match(/^\/api\/v1\/world-books\/([^/]+)\/entries\/bulk$/)
    if (bulk && method === 'POST') {
      const bookId = decodeURIComponent(bulk[1])
      const entries = entriesByBook[bookId] ?? []
      for (const id of body.entry_ids ?? []) {
        const entry = entries.find((candidate) => candidate.id === id)
        if (entry) {
          entry.disabled = !body.enabled
          entry.revision = (entry.revision ?? 0) + 1
        }
      }
      return jsonResponse({ action: 'set_enabled', affected: (body.entry_ids ?? []).length })
    }
    return jsonResponse({ error: 'unexpected request' }, 404)
  }) as typeof fetch

  return { calls, getGlobalIds: () => globalIds, getChatIds: () => chatIds, entriesByBook }
}

interface HarnessOptions {
  chatId?: string | null
  builtIn?: boolean
}

function makeHarness(options: HarnessOptions = {}) {
  const styles: string[] = []
  const tabs: any[] = []
  const toasts: Array<{ message: string; opts?: any }> = []
  const backendHandlers: Array<(payload: any) => void> = []
  const subscriptions = new Map<string, Set<(value: any) => void>>()
  const chatState = { chatId: options.chatId === undefined ? 'chat-1' : options.chatId, characterId: options.chatId === null ? null : 'char-1' }
  const drawerState = { open: true, tabId: 'lorebook' }

  const native = document.createElement('div')
  native.className = 'native-worldbook'
  native.textContent = 'native editor'
  const root = document.createElement('div')
  root.setAttribute('data-spindle-drawer-tab', 'lorebook')
  root.append(native)

  const ctx = {
    dom: { addStyle: (css: string) => { styles.push(css) } },
    ui: {
      ...(options.builtIn === false ? {} : { getBuiltInTabRoot: (tabId: string) => tabId === 'lorebook' ? root : undefined }),
      registerDrawerTab: (opts: any) => {
        const tab = {
          options: opts,
          root: document.createElement('div'),
          activate: () => {},
          destroy: () => { tab.destroyed = true },
          destroyed: false,
        }
        tabs.push(tab)
        return tab
      },
    },
    state: {
      get: (id: string) => id === 'chat.active' ? chatState : id === 'ui.drawer' ? drawerState : null,
      subscribe: (id: string, handler: (value: any) => void) => {
        let set = subscriptions.get(id)
        if (!set) subscriptions.set(id, set = new Set())
        set.add(handler)
        return () => set!.delete(handler)
      },
    },
    onBackendMessage: (handler: (payload: any) => void) => {
      backendHandlers.push(handler)
      return () => {
        const index = backendHandlers.indexOf(handler)
        if (index !== -1) backendHandlers.splice(index, 1)
      }
    },
    sendToBackend: (payload: any) => {
      if (payload?.type !== 'ecco:hidden-books') return
      setTimeout(() => {
        for (const handler of [...backendHandlers]) {
          handler({ type: 'ecco:hidden-books', requestId: payload.requestId, ...HIDDEN })
        }
      }, 0)
    },
    toast: { error: (message: string, opts?: any) => toasts.push({ message, opts }) },
  }

  return { ctx, root, native, styles, tabs, toasts, chatState, drawerState, subscriptions }
}

let handle: { dispose: () => void } | null = null

beforeEach(() => {
  installDom()
  const style = document.createElement('style')
  style.textContent = LOREBOOK_STYLE
  document.head.append(style)
})

afterEach(() => {
  handle?.dispose()
  handle = null
  restoreDom()
  globalThis.fetch = previousFetch
})

async function boot(options: HarnessOptions = {}) {
  const world = makeFetchWorld()
  const harness = makeHarness(options)
  handle = setupLorebookWorkspace(harness.ctx)
  await flush()
  return { ...harness, world, overlay: harness.root.querySelector('[data-ecco-lore-root]') as HTMLElement }
}

function bookNames(overlay: HTMLElement, group: 'included' | 'available'): string[] {
  return Array.from(overlay.querySelectorAll<HTMLElement>(`[data-lore-group="${group}"] .ecco-lore-book-name`))
    .map((node) => node.textContent ?? '')
}

function click(element: Element | null): void {
  expect(element).not.toBeNull()
  ;(element as HTMLElement).click()
}

describe('Lorebook workspace mount', () => {
  test('replaces the built-in panel content with the read/toggle workspace', async () => {
    const { overlay, root, native, styles, tabs } = await boot()
    expect(root.hasAttribute('data-ecco-lore-host')).toBe(true)
    expect(root.contains(native)).toBe(true)
    expect(tabs.length).toBe(0)
    expect(styles[0]).toContain('.ecco-lore')
    expect(overlay).not.toBeNull()
    expect(overlay.dataset.view).toBe('books')
    expect(bookNames(overlay, 'included')).toEqual(['Core — Voice & Frame', 'EnsembleCodex', 'LumiBooks - Akari'])
    expect(bookNames(overlay, 'available')).toEqual(['Eldoria', 'Peck — Depth'])
  })

  test('falls back to a standalone tab when the host exposes no built-in root API', async () => {
    const { root, tabs, world } = await boot({ builtIn: false })
    const fallbackRoot = tabs[0]?.root as HTMLElement
    expect(tabs.length).toBe(1)
    expect(tabs[0].options.id).toBe('ecco_lore')
    expect(root.hasAttribute('data-ecco-lore-host')).toBe(false)
    expect(fallbackRoot.querySelector('[data-ecco-lore-root]')).not.toBeNull()
    expect(bookNames(fallbackRoot, 'included')).toContain('Core — Voice & Frame')
    expect(world.calls.some((call) => call.path.startsWith('/api/v1/world-books'))).toBe(true)
  })

  test('re-attaches the overlay when the host clears its built-in root on first commit', async () => {
    const { root, overlay } = await boot()
    // createRoot() clears the container when its first render commits; that
    // removed this overlay in the real host.
    overlay.remove()
    await flush(2)
    expect(root.querySelector('[data-ecco-lore-root]')).toBe(overlay)
  })
})

describe('Lorebook book inclusion', () => {
  test('managed and Proofsheet-hidden books stay out of Available until revealed', async () => {
    const { overlay } = await boot()
    let available = bookNames(overlay, 'available')
    expect(available).not.toContain('LumiBooks - Unattached')
    expect(available).not.toContain('Amelia Berkeley — The Ashgrove Case')
    expect(available).not.toContain('Oureia Old Stories — World Info')
    expect(available).not.toContain('EnsembleCodex')

    const reveal = Array.from(overlay.querySelectorAll<HTMLButtonElement>('.ecco-lore-group-action'))
      .find((button) => button.textContent?.includes('Show managed'))
    expect(reveal).toBeDefined()
    reveal!.click()
    await flush(2)

    available = bookNames(overlay, 'available')
    expect(available).toContain('LumiBooks - Unattached')
    expect(available).toContain('Amelia Berkeley — The Ashgrove Case')
    expect(available).toContain('Oureia Old Stories — World Info')
  })

  test('Always writes the globalWorldBooks setting and moves the book into Included', async () => {
    const { overlay, world } = await boot()
    click(overlay.querySelector('.ecco-lore-book[data-book-id="b-eldoria"] [data-scope="global"]'))
    await flush()

    const put = world.calls.find((call) => call.method === 'PUT' && call.path === '/api/v1/settings/globalWorldBooks')
    expect(put?.body).toEqual({ value: ['b-core', 'b-eldoria'] })
    expect(bookNames(overlay, 'included')).toContain('Eldoria')
    expect(bookNames(overlay, 'available')).not.toContain('Eldoria')
    expect(overlay.querySelector('.ecco-lore-book[data-book-id="b-eldoria"] [data-scope="global"]')?.getAttribute('aria-pressed')).toBe('true')
  })

  test('Chat writes the chat attachment and moves the book into Included', async () => {
    const { overlay, world } = await boot()
    click(overlay.querySelector('.ecco-lore-book[data-book-id="b-peck"] [data-scope="chat"]'))
    await flush()

    const put = world.calls.find((call) => call.method === 'PUT' && call.path === '/api/v1/chats/chat-1/world-books/b-peck')
    expect(put?.body).toEqual({ attached: true })
    expect(world.getChatIds()).toContain('b-peck')
    expect(bookNames(overlay, 'included')).toContain('Peck — Depth')
    expect(bookNames(overlay, 'available')).not.toContain('Peck — Depth')
  })

  test('with no active chat, chat-scoped controls are disabled and no chat endpoints are called', async () => {
    const { overlay, world } = await boot({ chatId: null })
    expect(bookNames(overlay, 'included')).toEqual(['Core — Voice & Frame'])
    const chatButtons = Array.from(overlay.querySelectorAll<HTMLButtonElement>('[data-scope="chat"]'))
    expect(chatButtons.length).toBeGreaterThan(0)
    expect(chatButtons.every((button) => button.disabled)).toBe(true)
    expect(overlay.textContent).toContain('No active chat.')
    expect(world.calls.some((call) => call.path.startsWith('/api/v1/chats/'))).toBe(false)
  })
})

describe('Lorebook entry reader and switches', () => {
  async function openCore() {
    const result = await boot()
    click(result.overlay.querySelector('.ecco-lore-book[data-book-id="b-core"] .ecco-lore-book-main'))
    await flush()
    return result
  }

  test('entry switches call the bulk endpoint and update the count, including a second toggle', async () => {
    const { overlay, world } = await openCore()
    expect(overlay.querySelector('[data-lore-entry-count]')?.textContent).toBe('2 entries · 1 on')

    click(overlay.querySelector('[data-entry-switch][data-entry-id="e1"]'))
    await flush()
    let posts = world.calls.filter((call) => call.method === 'POST' && call.path === '/api/v1/world-books/b-core/entries/bulk')
    expect(posts.at(-1)?.body).toEqual({
      action: 'set_enabled',
      entry_ids: ['e1'],
      enabled: false,
      expected_revisions: { e1: 3 },
    })
    expect(overlay.querySelector('[data-entry-switch][data-entry-id="e1"]')?.getAttribute('aria-checked')).toBe('false')
    expect(overlay.querySelector('[data-lore-entry-count]')?.textContent).toBe('2 entries · 0 on')

    click(overlay.querySelector('[data-entry-switch][data-entry-id="e1"]'))
    await flush()
    posts = world.calls.filter((call) => call.method === 'POST' && call.path === '/api/v1/world-books/b-core/entries/bulk')
    expect(posts.length).toBe(2)
    expect(posts.at(-1)?.body).toEqual({
      action: 'set_enabled',
      entry_ids: ['e1'],
      enabled: true,
      expected_revisions: { e1: 4 },
    })
    expect(overlay.querySelector('[data-entry-switch][data-entry-id="e1"]')?.getAttribute('aria-checked')).toBe('true')
    expect(overlay.querySelector('[data-lore-entry-count]')?.textContent).toBe('2 entries · 1 on')
  })

  test('the reader shows content, keys and switch state with no editing controls', async () => {
    const { overlay, world } = await openCore()
    click(overlay.querySelector('.ecco-lore-entry[data-entry-id="e2"] .ecco-lore-entry-main'))
    await flush()
    expect(overlay.dataset.view).toBe('reader')
    const content = overlay.querySelector('.ecco-lore-content')
    expect(content?.textContent).toBe('The morning routine starts with a brush.')
    expect(overlay.textContent).toContain('Primary keys')
    expect(overlay.textContent).toContain('grooming')
    expect(overlay.textContent).toContain('Secondary keys')
    expect(overlay.textContent).toContain('morning')
    expect(overlay.textContent).toContain('Chance 60%')
    expect(overlay.querySelectorAll('input, textarea, select').length).toBe(0)
    const labels = Array.from(overlay.querySelectorAll('button')).map((button) => button.textContent?.trim() ?? '')
    for (const forbidden of ['New Entry', 'New Book', 'Delete', 'Import', 'Export', 'Save', 'Edit']) {
      expect(labels).not.toContain(forbidden)
    }

    click(overlay.querySelector('[data-entry-switch][data-entry-id="e2"]'))
    await flush()
    const post = world.calls.find((call) => call.method === 'POST' && call.path === '/api/v1/world-books/b-core/entries/bulk')
    expect(post?.body).toEqual({
      action: 'set_enabled',
      entry_ids: ['e2'],
      enabled: true,
      expected_revisions: { e2: 7 },
    })
    expect(overlay.querySelector('[data-entry-switch][data-entry-id="e2"]')?.getAttribute('aria-checked')).toBe('true')
    expect(overlay.querySelector('[data-lore-entry-state]')?.textContent).toBe('On')

    click(overlay.querySelector('button[aria-label="Back to entries"]'))
    await flush(2)
    expect(overlay.dataset.view).toBe('book')
    click(overlay.querySelector('button[aria-label="Back to all lorebooks"]'))
    await flush(2)
    expect(overlay.dataset.view).toBe('books')
  })

  test('search filters the entry list without replacing the search input', async () => {
    const { overlay } = await openCore()
    const input = overlay.querySelector('input[aria-label="Search entries"]') as HTMLInputElement
    input.value = 'grooming'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush(2)
    expect(overlay.querySelectorAll('.ecco-lore-entry').length).toBe(1)
    expect(overlay.textContent).toContain('Morning Grooming Secrets')
    expect(overlay.querySelector('input[aria-label="Search entries"]')).toBe(input)
    expect(overlay.querySelector('[data-lore-entry-count]')?.textContent).toBe('1 of 2 · 0 on')
  })
})
