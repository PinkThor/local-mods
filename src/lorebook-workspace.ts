/**
 * Lorebook workspace — takes over the built-in Lorebook drawer tab.
 *
 * This is a read-and-toggle surface, not an editor. It deliberately has no
 * create/import/export/delete/rename/reorder controls and no entry editor: the
 * books are produced elsewhere and only need to be included or excluded, with
 * individual entries switched on or off, and read.
 *
 * The host-owned state is the only state:
 *  - inclusion is the settings `globalWorldBooks` list plus the active chat's
 *    `chat_world_book_ids` (the character/persona attachments come from the
 *    host's effective-attachments endpoint and are shown as source badges),
 *  - an entry's on/off state is the entry's own `disabled` field.
 *
 * Nothing here patches Lumiverse source. The extension obtains the built-in
 * tab root (or falls back to its own drawer tab on a host without that API) and
 * mounts a sibling overlay. The native React subtree stays mounted but hidden,
 * so the rest of the host keeps its own state.
 */

import { clear, h, type Child } from './dom'
import { isLumibooksBook } from './lumibooks'

const API = '/api/v1'

const ICONS = {
  back: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
  search: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>',
  globe: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>',
  chat: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
  chevron: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>',
  book: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>',
} as const

export const LOREBOOK_STYLE = `
/* When the built-in root carries our marker, its native React subtree is
   hidden and only our overlay is visible. The native state stays alive for
   the rest of the host, which is why this is a hide rather than an unmount. */
[data-spindle-drawer-tab="lorebook"][data-ecco-lore-host] > :not([data-ecco-lore-root]) { display: none !important; }

.ecco-lore {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  color: var(--lumiverse-text, inherit);
  font-size: calc(12.5px * var(--lumiverse-font-scale, 1));
  line-height: 1.4;
}
.ecco-lore button:focus-visible,
.ecco-lore input:focus-visible { outline: 2px solid var(--lumiverse-primary, #9370DB); outline-offset: 1px; }
.ecco-lore-top {
  flex: none;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px 9px;
  border-bottom: 1px solid rgba(127, 127, 127, .16);
}
.ecco-lore-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  padding: 10px 12px 32px;
}
.ecco-lore-ico { display: inline-flex; align-items: center; justify-content: center; flex: none; line-height: 0; }
.ecco-lore-iconbtn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  flex: none;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--lumiverse-text-muted, #9a9a9a);
  cursor: pointer;
}
.ecco-lore-iconbtn:hover:not(:disabled) { background: rgba(127, 127, 127, .14); color: var(--lumiverse-text, inherit); }
.ecco-lore-iconbtn.is-pending svg { opacity: .45; }
.ecco-lore-iconbtn:disabled { opacity: .45; cursor: default; }

.ecco-lore-search {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 5px 8px;
  border: 1px solid rgba(127, 127, 127, .22);
  border-radius: 9px;
  background: rgba(127, 127, 127, .07);
  color: var(--lumiverse-text-muted, #9a9a9a);
}
.ecco-lore-search:focus-within { border-color: var(--lumiverse-primary, #9370DB); }
.ecco-lore-search input {
  flex: 1 1 auto;
  min-width: 0;
  padding: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--lumiverse-text, inherit);
  font: inherit;
  font-size: 12px;
}
.ecco-lore-search input::placeholder { color: var(--lumiverse-text-dim, #777); }

.ecco-lore-note {
  margin: 0 0 9px;
  padding: 7px 9px;
  border: 1px solid rgba(127, 127, 127, .16);
  border-radius: 8px;
  background: rgba(127, 127, 127, .05);
  color: var(--lumiverse-text-muted, #9a9a9a);
  font-size: 10.5px;
  line-height: 1.4;
}
.ecco-lore-banner {
  margin-bottom: 8px;
  padding: 7px 9px;
  border: 1px solid rgba(239, 68, 68, .35);
  border-radius: 8px;
  background: rgba(239, 68, 68, .08);
  color: var(--lumiverse-error, #f87171);
  font-size: 10.5px;
  line-height: 1.4;
}
.ecco-lore-empty {
  padding: 18px 8px;
  color: var(--lumiverse-text-dim, #777);
  font-size: 11.5px;
  font-style: italic;
  text-align: center;
}
.ecco-lore-error { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 20px 10px; text-align: center; }
.ecco-lore-error p { margin: 0; color: var(--lumiverse-error, #f87171); font-size: 11.5px; }

.ecco-lore-groups { display: flex; flex-direction: column; gap: 14px; }
.ecco-lore-group { display: flex; flex-direction: column; }
.ecco-lore-group-head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 24px;
  margin: 0 2px 4px;
  color: var(--lumiverse-text-muted, #9a9a9a);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: .08em;
  text-transform: uppercase;
}
.ecco-lore-group-count { opacity: .65; font-weight: 500; letter-spacing: 0; }
.ecco-lore-group-action {
  margin-left: auto;
  padding: 1px 4px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0;
  text-transform: none;
  cursor: pointer;
}
.ecco-lore-group-action:hover { color: var(--lumiverse-text, inherit); background: rgba(127, 127, 127, .12); }
.ecco-lore-group-hint { padding: 5px 4px 3px; color: var(--lumiverse-text-dim, #777); font-size: 10.5px; font-style: italic; }

.ecco-lore-book {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 42px;
  padding: 3px 2px 3px 5px;
  border-radius: 9px;
}
.ecco-lore-book:hover { background: rgba(127, 127, 127, .07); }
.ecco-lore-book-main {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 4px 2px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.ecco-lore-book-text { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.ecco-lore-book-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12.5px; font-weight: 550; }
.ecco-lore-book-chevron { flex: none; color: var(--lumiverse-text-dim, #777); opacity: .55; line-height: 0; }
.ecco-lore-sub {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--lumiverse-text-muted, #9a9a9a);
  font-size: 10.5px;
}
.ecco-lore-includes { flex: none; display: flex; align-items: center; gap: 3px; }
.ecco-lore-incl {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 26px;
  padding: 0 7px;
  border: 1px solid rgba(127, 127, 127, .24);
  border-radius: 7px;
  background: rgba(127, 127, 127, .06);
  color: var(--lumiverse-text-muted, #9a9a9a);
  font: inherit;
  font-size: 10px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}
.ecco-lore-incl:hover:not(:disabled) { background: rgba(127, 127, 127, .14); color: var(--lumiverse-text, inherit); }
.ecco-lore-incl[aria-pressed="true"] {
  border-color: color-mix(in srgb, var(--lumiverse-primary, #9370DB) 60%, transparent);
  background: color-mix(in srgb, var(--lumiverse-primary, #9370DB) 17%, transparent);
  color: var(--lumiverse-text, inherit);
}
.ecco-lore-incl[data-scope="chat"][aria-pressed="true"] {
  border-color: color-mix(in srgb, var(--lumiverse-info, #42a5f5) 60%, transparent);
  background: color-mix(in srgb, var(--lumiverse-info, #42a5f5) 17%, transparent);
}
.ecco-lore-incl:disabled { cursor: default; opacity: .42; }
.ecco-lore-incl.is-pending { opacity: .6; }

.ecco-lore-heading { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.ecco-lore-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: calc(13.5px * var(--lumiverse-font-scale, 1));
  font-weight: 650;
  line-height: 1.3;
}
.ecco-lore-top .ecco-lore-includes { gap: 3px; }

.ecco-lore-listbar { display: flex; align-items: center; gap: 8px; margin-bottom: 7px; }
.ecco-lore-count { flex: none; color: var(--lumiverse-text-muted, #9a9a9a); font-size: 10.5px; font-variant-numeric: tabular-nums; }

.ecco-lore-entries { display: flex; flex-direction: column; }
.ecco-lore-entry {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 8px 4px 8px 2px;
  border-bottom: 1px solid rgba(127, 127, 127, .12);
}
.ecco-lore-entry:last-child { border-bottom: 0; }
.ecco-lore-entry:hover { background: rgba(127, 127, 127, .055); }
.ecco-lore-entry.is-off { opacity: .6; }
.ecco-lore-entry-main {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.ecco-lore-entry-title { overflow-wrap: anywhere; font-size: 12.5px; font-weight: 550; line-height: 1.35; }
.ecco-lore-entry-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  color: var(--lumiverse-text-muted, #9a9a9a);
  font-size: 10.5px;
}
.ecco-lore-type {
  display: inline-flex;
  align-items: center;
  padding: 1px 5px;
  border-radius: 4px;
  font-size: 9px;
  font-weight: 650;
  letter-spacing: .02em;
  text-transform: uppercase;
}
.ecco-lore-type-trigger { background: rgba(127, 127, 127, .20); color: var(--lumiverse-text-muted, #aaa); }
.ecco-lore-type-constant { background: rgba(245, 158, 11, .20); color: var(--lumiverse-warning, #f5a623); }
.ecco-lore-type-vector { background: rgba(52, 211, 153, .18); color: var(--lumiverse-success, #34d399); }
.ecco-lore-offtag {
  display: inline-flex;
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(127, 127, 127, .18);
  color: var(--lumiverse-text-muted, #aaa);
  font-size: 9px;
  font-weight: 650;
  letter-spacing: .02em;
  text-transform: uppercase;
}
.ecco-lore-entry:not(.is-off) .ecco-lore-offtag { display: none; }
.ecco-lore-switch {
  position: relative;
  flex: none;
  width: 30px;
  height: 17px;
  margin-top: 2px;
  padding: 0;
  border: 1px solid rgba(127, 127, 127, .35);
  border-radius: 999px;
  background: rgba(127, 127, 127, .16);
  cursor: pointer;
  transition: background .12s ease, border-color .12s ease;
}
.ecco-lore-switch::after {
  content: "";
  position: absolute;
  top: 1px;
  left: 1px;
  width: 13px;
  height: 13px;
  border-radius: 50%;
  background: var(--lumiverse-text-muted, #bbb);
  transition: transform .12s ease, background .12s ease;
}
.ecco-lore-switch[aria-checked="true"] {
  border-color: color-mix(in srgb, var(--lumiverse-success, #34d399) 65%, transparent);
  background: color-mix(in srgb, var(--lumiverse-success, #34d399) 35%, transparent);
}
.ecco-lore-switch[aria-checked="true"]::after { transform: translateX(13px); background: var(--lumiverse-text, #fff); }
.ecco-lore-switch:disabled { opacity: .5; cursor: default; }
.ecco-lore-state { flex: none; min-width: 18px; color: var(--lumiverse-text-muted, #9a9a9a); font-size: 10px; font-weight: 600; text-align: right; }

.ecco-lore-facts { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; margin-bottom: 11px; }
.ecco-lore-fact {
  display: inline-flex;
  align-items: center;
  padding: 2px 6px;
  border: 1px solid rgba(127, 127, 127, .18);
  border-radius: 5px;
  background: rgba(127, 127, 127, .045);
  color: var(--lumiverse-text-muted, #9a9a9a);
  font-size: 10px;
}
.ecco-lore-keys { display: flex; flex-direction: column; gap: 5px; margin-bottom: 10px; }
.ecco-lore-section-label {
  color: var(--lumiverse-text-muted, #9a9a9a);
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: .08em;
  text-transform: uppercase;
}
.ecco-lore-keychips { display: flex; flex-wrap: wrap; gap: 4px; }
.ecco-lore-key {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  padding: 2px 6px;
  border-radius: 5px;
  background: rgba(127, 127, 127, .11);
  color: var(--lumiverse-text, inherit);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 10.5px;
  overflow-wrap: anywhere;
}
.ecco-lore-nokeys { color: var(--lumiverse-text-dim, #777); font-size: 10.5px; font-style: italic; }
.ecco-lore-reader { display: flex; flex-direction: column; }
.ecco-lore-content {
  margin-top: 5px;
  padding: 11px 12px;
  border: 1px solid rgba(127, 127, 127, .18);
  border-radius: 10px;
  background: rgba(127, 127, 127, .045);
  color: var(--lumiverse-text, inherit);
  font-size: calc(13px * var(--lumiverse-font-scale, 1));
  line-height: 1.58;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  user-select: text;
}
.ecco-lore-content.is-empty { color: var(--lumiverse-text-dim, #777); font-style: italic; }
`

type LoreView = 'books' | 'book' | 'reader'
type EntryKind = 'constant' | 'vector' | 'trigger'

const POSITION_LABELS: Record<number, string> = {
  0: 'Before Main',
  1: 'After Main',
  2: 'Before AN',
  3: 'After AN',
  4: 'At Depth',
  7: 'At Marker',
  8: 'Outlet Only',
}

interface HiddenRequest {
  timer: ReturnType<typeof setTimeout>
  resolve: (payload: any) => void
}

function ico(name: keyof typeof ICONS): HTMLElement {
  return h('span', { class: 'ecco-lore-ico', html: ICONS[name] })
}

function iconButton(name: keyof typeof ICONS, label: string, onClick: () => void, opts: { pending?: boolean } = {}): HTMLElement {
  return h('button', {
    class: `ecco-lore-iconbtn${opts.pending ? ' is-pending' : ''}`,
    type: 'button',
    title: label,
    'aria-label': label,
    disabled: opts.pending,
    onClick,
  }, ico(name))
}

function isString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter(isString) : []
}

function primaryKeys(entry: any): string[] {
  return strings(entry?.key).map((key) => key.trim()).filter(Boolean)
}

function secondaryKeys(entry: any): string[] {
  return strings(entry?.keysecondary).map((key) => key.trim()).filter(Boolean)
}

function entryKind(entry: any): EntryKind {
  if (entry?.constant) return 'constant'
  if (entry?.vectorized) return 'vector'
  return 'trigger'
}

function entryTypeLabel(entry: any): string {
  const kind = entryKind(entry)
  return kind === 'constant' ? 'Constant' : kind === 'vector' ? 'Vector' : 'Trigger'
}

function positionLabel(entry: any): string {
  const position = Number(entry?.position)
  if (position === 4) {
    const depth = Number(entry?.depth)
    return Number.isFinite(depth) ? `At Depth ${depth}` : 'At Depth'
  }
  return POSITION_LABELS[position] ?? `Position ${Number.isFinite(position) ? position : '?'}`
}

function entryTitle(entry: any): string {
  const comment = typeof entry?.comment === 'string' ? entry.comment.trim() : ''
  if (comment) return comment
  return primaryKeys(entry)[0] ?? 'Untitled entry'
}

function keysSummary(entry: any): string {
  const keys = primaryKeys(entry)
  if (keys.length === 0) return ''
  const shown = keys.slice(0, 3).join(', ')
  return keys.length > 3 ? `${shown} +${keys.length - 3}` : shown
}

function typeBadge(entry: any): HTMLElement {
  return h('span', {
    class: `ecco-lore-type ecco-lore-type-${entryKind(entry)}`,
    text: entryTypeLabel(entry),
  })
}

function hasAutoCharacterSource(book: any): boolean {
  const metadata = book?.metadata
  if (!metadata || typeof metadata !== 'object') return false
  return metadata.auto_managed_by_character === true || metadata.source === 'character'
}

function autoSourceLabels(sources: any[] | undefined, book: any): string[] {
  const labels: string[] = []
  for (const source of sources ?? []) {
    if (source?.kind === 'character') labels.push(source.name ? `Card · ${source.name}` : 'Card')
    else if (source?.kind === 'persona') labels.push(source.name ? `Persona · ${source.name}` : 'Persona')
  }
  if (labels.length === 0 && hasAutoCharacterSource(book)) labels.push('Card')
  return [...new Set(labels)]
}

function httpError(response: Response, fallback: string): Error & { status?: number } {
  const error = new Error(fallback) as Error & { status?: number }
  error.status = response.status
  return error
}

async function readError(response: Response): Promise<Error & { status?: number }> {
  let message = `HTTP ${response.status}`
  try {
    const body = await response.json()
    if (typeof body?.error === 'string' && body.error) message = body.error
  } catch { /* body was not JSON */ }
  const error = new Error(message) as Error & { status?: number }
  error.status = response.status
  return error
}

async function api(path: string, init: RequestInit = {}): Promise<any> {
  const method = (init.method ?? 'GET').toUpperCase()
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (init.body !== undefined) headers['Content-Type'] = 'application/json'
  const response = await fetch(`${API}${path}`, {
    credentials: 'same-origin',
    cache: 'no-store',
    ...init,
    method,
    headers: { ...headers, ...(init.headers as Record<string, string> | undefined) },
  })
  if (!response.ok) throw await readError(response)
  if (response.status === 204) return null
  const text = await response.text()
  return text ? JSON.parse(text) : null
}

/**
 * Install the read/toggle workspace over the built-in Lorebook tab.
 * Returns a disposer; disabling the extension restores the native panel.
 */
export function setupLorebookWorkspace(ctx: any): { dispose: () => void } {
  try { ctx?.dom?.addStyle?.(LOREBOOK_STYLE) } catch { /* styling is best-effort */ }

  let host: HTMLElement | null = null
  let fallbackTab: any = null
  let targetTabId = 'lorebook'
  try {
    if (typeof ctx?.ui?.getBuiltInTabRoot === 'function') {
      host = ctx.ui.getBuiltInTabRoot('lorebook') ?? null
    }
  } catch { /* older host or permission not granted */ }
  if (!host) {
    try {
      fallbackTab = ctx.ui.registerDrawerTab({
        id: 'ecco_lore',
        title: 'Lore',
        shortName: 'Lore',
        iconSvg: ICONS.book,
        headerTitle: 'Lore',
        description: 'Read-only lorebook management and entry reader',
        keywords: ['lore', 'lorebook', 'world book', 'entries', 'reader'],
      })
      host = fallbackTab?.root ?? null
      targetTabId = 'ecco_lore'
    } catch { /* no usable tab surface */ }
  }
  if (!host) return { dispose: () => {} }

  const nativeHidden = !fallbackTab
  if (nativeHidden) {
    // A previous instance can leave its overlay behind after a hot reload.
    for (const child of Array.from(host.children)) {
      if (child.hasAttribute('data-ecco-lore-root')) child.remove()
    }
    host.setAttribute('data-ecco-lore-host', '')
  }

  const overlay = h('div', {
    class: 'ecco-lore',
    'data-ecco-lore-root': '',
    role: 'region',
    'aria-label': 'Lorebook workspace',
  })
  const top = h('div', { class: 'ecco-lore-top' })
  const body = h('div', { class: 'ecco-lore-body' })
  overlay.append(top, body)
  host.append(overlay)

  let disposed = false
  let dataSequence = 0
  let entriesSequence = 0
  let hiddenSequence = 0
  let overlayObserver: MutationObserver | null = null
  const pendingHidden = new Map<number, HiddenRequest>()
  const hiddenTimeouts = new Set<ReturnType<typeof setTimeout>>()

  // createRoot() clears the built-in registry root on its first commit. This
  // extension is loaded before that commit, so the overlay can be removed from
  // under us right after it is appended. Re-attach whenever the host clears
  // the root; once the native tree is stable this callback is inert.
  if (nativeHidden && typeof MutationObserver !== 'undefined') {
    overlayObserver = new MutationObserver(() => {
      if (!disposed && overlay.parentElement !== host) host.append(overlay)
    })
    overlayObserver.observe(host, { childList: true })
  }

  const state = {
    view: 'books' as LoreView,
    loading: true,
    error: '',
    books: [] as any[],
    globalIds: new Set<string>(),
    chatIds: new Set<string>(),
    chatId: null as string | null,
    sources: new Map<string, any[]>(),
    hiddenIds: new Set<string>(),
    hiddenNames: new Set<string>(),
    showHidden: false,
    selectedBookId: null as string | null,
    entries: [] as any[],
    entriesLoading: false,
    entriesError: '',
    selectedEntryId: null as string | null,
    bookQuery: '',
    entryQuery: '',
    pendingInclude: new Set<string>(),
    pendingEntries: new Set<string>(),
  }

  let bookListHost: HTMLElement | null = null
  let drawBookList: (() => void) | null = null
  let entryListHost: HTMLElement | null = null
  let drawEntryList: (() => void) | null = null
  let entryCountEl: HTMLElement | null = null

  function getSelector(id: string): any {
    try { return ctx?.state?.get?.(id) ?? null } catch { return null }
  }

  function activeChatId(): string | null {
    const active = getSelector('chat.active')
    if (isString(active?.chatId)) return active.chatId
    try {
      const alternate = ctx?.getActiveChat?.()
      if (isString(alternate?.chatId)) return alternate.chatId
    } catch { /* optional surface */ }
    return null
  }

  function toastError(message: string): void {
    try { ctx?.toast?.error?.(message, { title: 'Lorebook' }) } catch { /* toast is optional */ }
  }

  function bookById(id: string | null): any | null {
    if (!id) return null
    return state.books.find((book) => book?.id === id) ?? null
  }

  function isManaged(book: any): boolean {
    if (!book) return false
    return isLumibooksBook(book)
      || hasAutoCharacterSource(book)
      || state.hiddenIds.has(book.id)
      || state.hiddenNames.has(book.name)
  }

  function isIncluded(bookId: string): boolean {
    return state.globalIds.has(bookId) || state.chatIds.has(bookId) || state.sources.has(bookId)
  }

  function bookSubtitle(book: any): string {
    const parts: string[] = []
    if (isString(book?.folder)) parts.push(book.folder)
    parts.push(...autoSourceLabels(state.sources.get(book.id), book))
    return parts.join(' · ')
  }

  function bookMatches(book: any, needle: string): boolean {
    if (!needle) return true
    const haystack = [
      book?.name,
      book?.folder,
      book?.description,
      ...autoSourceLabels(state.sources.get(book.id), book),
      isManaged(book) ? 'managed' : '',
    ]
    return haystack.some((value) => typeof value === 'string' && value.toLowerCase().includes(needle))
  }

  function entryMatches(entry: any, needle: string): boolean {
    if (!needle) return true
    const haystack = [
      entry?.comment,
      entry?.content,
      ...primaryKeys(entry),
      ...secondaryKeys(entry),
    ]
    return haystack.some((value) => typeof value === 'string' && value.toLowerCase().includes(needle))
  }

  function visibleEntries(): any[] {
    const needle = state.entryQuery.trim().toLowerCase()
    return needle ? state.entries.filter((entry) => entryMatches(entry, needle)) : state.entries
  }

  function entryCountText(): string {
    const visible = visibleEntries()
    const on = visible.filter((entry) => !entry?.disabled).length
    const needle = state.entryQuery.trim()
    if (needle) return `${visible.length} of ${state.entries.length} · ${on} on`
    const total = state.entries.length
    return `${total} ${total === 1 ? 'entry' : 'entries'} · ${on} on`
  }

  function updateEntryCount(): void {
    if (entryCountEl) entryCountEl.textContent = entryCountText()
  }

  function empty(text: string): HTMLElement {
    return h('div', { class: 'ecco-lore-empty', text })
  }

  function errorBox(message: string, retry: () => void): HTMLElement {
    return h('div', { class: 'ecco-lore-error' },
      h('p', { text: message }),
      h('button', { class: 'ecco-lore-incl', type: 'button', text: 'Retry', onClick: retry }),
    )
  }

  function heading(name: string, sub?: string): HTMLElement {
    return h('div', { class: 'ecco-lore-heading' },
      h('div', { class: 'ecco-lore-name', title: name, text: name }),
      sub ? h('div', { class: 'ecco-lore-sub', title: sub, text: sub }) : null,
    )
  }

  // ── Inclusion controls ───────────────────────────────────────────────────
  function inclusionButton(book: any, scope: 'global' | 'chat'): HTMLElement {
    const bookName = isString(book?.name) ? book.name : 'Untitled book'
    const pressed = scope === 'global' ? state.globalIds.has(book.id) : state.chatIds.has(book.id)
    const pending = state.pendingInclude.has(`${scope}:${book.id}`)
    const chatUnavailable = scope === 'chat' && !state.chatId
    const label = scope === 'global' ? 'Always' : 'Chat'
    const title = scope === 'global'
      ? pressed ? 'Included in every chat — click to remove' : 'Include in every chat'
      : chatUnavailable
        ? 'Open a chat to use chat-scoped lorebooks'
        : pressed ? 'Included in this chat — click to remove' : 'Include in this chat'
    const aria = scope === 'global'
      ? pressed ? `Remove ${bookName} from always active` : `Add ${bookName} to always active`
      : chatUnavailable
        ? `Add ${bookName} to this chat (open a chat first)`
        : pressed ? `Remove ${bookName} from this chat` : `Add ${bookName} to this chat`
    return h('button', {
      class: `ecco-lore-incl${pending ? ' is-pending' : ''}`,
      type: 'button',
      'data-scope': scope,
      'data-book-id': book.id,
      'aria-pressed': String(pressed),
      'aria-label': aria,
      title,
      disabled: pending || chatUnavailable,
      onClick: (event: Event) => {
        event.stopPropagation()
        void setIncluded(book.id, scope, !pressed)
      },
    }, ico(scope === 'global' ? 'globe' : 'chat'), h('span', { text: label }))
  }

  function includeToggles(book: any): HTMLElement {
    return h('div', { class: 'ecco-lore-includes' },
      inclusionButton(book, 'global'),
      inclusionButton(book, 'chat'),
    )
  }

  function findInclusionControl(bookId: string, scope: string): HTMLElement | null {
    for (const element of Array.from(overlay.querySelectorAll<HTMLElement>('[data-scope]'))) {
      if (element.getAttribute('data-scope') === scope && element.getAttribute('data-book-id') === bookId) {
        return element
      }
    }
    return null
  }

  async function setIncluded(bookId: string, scope: 'global' | 'chat', next: boolean): Promise<void> {
    const key = `${scope}:${bookId}`
    if (state.pendingInclude.has(key)) return
    const set = scope === 'global' ? state.globalIds : state.chatIds
    if (set.has(bookId) === next) return
    if (scope === 'chat' && !state.chatId) return
    const previous = new Set(set)
    if (next) set.add(bookId)
    else set.delete(bookId)
    state.pendingInclude.add(key)
    render()
    focusInclusionControl(bookId, scope)
    try {
      if (scope === 'global') {
        const response = await api('/settings/globalWorldBooks', {
          method: 'PUT',
          body: JSON.stringify({ value: Array.from(state.globalIds) }),
        })
        if (Array.isArray(response?.value)) state.globalIds = new Set(strings(response.value))
      } else {
        const chatId = state.chatId
        const response = await api(`/chats/${encodeURIComponent(chatId!)}/world-books/${encodeURIComponent(bookId)}`, {
          method: 'PUT',
          body: JSON.stringify({ attached: next }),
        })
        const ids = response?.metadata?.chat_world_book_ids
        if (Array.isArray(ids)) state.chatIds = new Set(strings(ids))
      }
    } catch (error: any) {
      if (disposed) return
      if (scope === 'global') state.globalIds = previous
      else state.chatIds = previous
      toastError(`Could not update lorebook inclusion: ${error?.message ?? 'request failed'}`)
    } finally {
      state.pendingInclude.delete(key)
      if (!disposed) {
        render()
        focusInclusionControl(bookId, scope)
      }
    }
  }

  function focusInclusionControl(bookId: string, scope: string): void {
    const control = findInclusionControl(bookId, scope)
    if (!control || (control as HTMLButtonElement).disabled) return
    try { control.focus({ preventScroll: true }) } catch { /* older element */ }
  }

  // ── Entry on/off controls ────────────────────────────────────────────────
  function findEntry(entryId: string): any | null {
    return state.entries.find((entry) => entry?.id === entryId) ?? null
  }

  function entrySwitch(entry: any): HTMLElement {
    const currentlyDisabled = !!entry?.disabled
    return h('button', {
      class: 'ecco-lore-switch',
      type: 'button',
      role: 'switch',
      'aria-checked': String(!currentlyDisabled),
      'aria-label': `${currentlyDisabled ? 'Enable' : 'Disable'} entry: ${entryTitle(entry)}`,
      title: currentlyDisabled ? 'Turn this entry on' : 'Turn this entry off',
      'data-entry-switch': '',
      'data-entry-id': entry.id,
      disabled: state.pendingEntries.has(entry.id),
      onClick: (event: Event) => {
        event.stopPropagation()
        // Read the live value at click time: the node is not rebuilt after a
        // toggle, so a captured boolean would make the second click a no-op.
        void setEntryEnabled(entry, !!entry.disabled)
      },
    })
  }

  function updateEntryStateDom(entryId: string): void {
    const entry = findEntry(entryId)
    if (!entry) return
    const disabled = !!entry.disabled
    const pending = state.pendingEntries.has(entryId)
    for (const control of Array.from(overlay.querySelectorAll<HTMLElement>('[data-entry-switch]'))) {
      if (control.getAttribute('data-entry-id') !== entryId) continue
      control.setAttribute('aria-checked', String(!disabled))
      control.setAttribute('aria-label', `${disabled ? 'Enable' : 'Disable'} entry: ${entryTitle(entry)}`)
      control.setAttribute('title', disabled ? 'Turn this entry on' : 'Turn this entry off')
      ;(control as HTMLButtonElement).disabled = pending
      const row = control.closest('.ecco-lore-entry')
      if (row) row.classList.toggle('is-off', disabled)
    }
    for (const marker of Array.from(overlay.querySelectorAll<HTMLElement>('[data-lore-entry-state]'))) {
      marker.textContent = disabled ? 'Off' : 'On'
    }
    updateEntryCount()
  }

  function focusEntrySwitch(entryId: string): void {
    for (const control of Array.from(overlay.querySelectorAll<HTMLElement>('[data-entry-switch]'))) {
      if (control.getAttribute('data-entry-id') === entryId && !(control as HTMLButtonElement).disabled) {
        try { control.focus({ preventScroll: true }) } catch { /* noop */ }
        return
      }
    }
  }

  async function setEntryEnabled(entry: any, nextEnabled: boolean): Promise<void> {
    const entryId = entry?.id
    const bookId = state.selectedBookId
    if (!entryId || !bookId || state.pendingEntries.has(entryId)) return
    if (!!entry.disabled === !nextEnabled) return // already in the requested state
    const beforeDisabled = !!entry.disabled
    const beforeRevision = entry.revision
    const hadRevision = typeof beforeRevision === 'number'
    entry.disabled = !nextEnabled
    if (hadRevision) entry.revision = beforeRevision + 1
    state.pendingEntries.add(entryId)
    updateEntryStateDom(entryId)
    focusEntrySwitch(entryId)
    try {
      const payload: Record<string, unknown> = {
        action: 'set_enabled',
        entry_ids: [entryId],
        enabled: nextEnabled,
      }
      if (hadRevision) payload.expected_revisions = { [entryId]: beforeRevision }
      await api(`/world-books/${encodeURIComponent(bookId)}/entries/bulk`, {
        method: 'POST',
        body: JSON.stringify(payload),
      })
    } catch (error: any) {
      if (disposed) return
      entry.disabled = beforeDisabled
      if (hadRevision) entry.revision = beforeRevision
      toastError(`Could not switch entry: ${error?.message ?? 'request failed'}`)
      if (error?.status === 409 || error?.status === 428) {
        // Another surface edited the entry. Reload rather than retry with a
        // stale revision.
        void loadEntries(bookId)
      }
    } finally {
      state.pendingEntries.delete(entryId)
      if (!disposed) {
        updateEntryStateDom(entryId)
        focusEntrySwitch(entryId)
      }
    }
  }

  // ── Rendering ───────────────────────────────────────────────────────────
  function render(): void {
    if (disposed) return
    overlay.dataset.view = state.view
    clear(top)
    clear(body)
    bookListHost = null
    drawBookList = null
    entryListHost = null
    drawEntryList = null
    entryCountEl = null
    if (state.view === 'books') renderBooks()
    else if (state.view === 'book') renderBook()
    else renderReader()
  }

  function drawBookGroups(host: HTMLElement): void {
    const needle = state.bookQuery.trim().toLowerCase()
    const included = state.books
      .filter((book) => isIncluded(book.id) && bookMatches(book, needle))
      .sort((a, b) => String(a.name ?? '').localeCompare(String(b.name ?? ''), undefined, { sensitivity: 'base' }))
    const managedAvailable = state.books.filter((book) => !isIncluded(book.id) && isManaged(book)).length
    const available = state.books
      .filter((book) => !isIncluded(book.id) && (state.showHidden || !isManaged(book)) && bookMatches(book, needle))
      .sort((a, b) => String(a.name ?? '').localeCompare(String(b.name ?? ''), undefined, { sensitivity: 'base' }))

    const includedGroup = h('div', { class: 'ecco-lore-group', 'data-lore-group': 'included' },
      h('div', { class: 'ecco-lore-group-head' },
        h('span', { text: 'Included' }),
        h('span', { class: 'ecco-lore-group-count', text: `(${included.length})` }),
      ),
    )
    if (included.length === 0) {
      includedGroup.append(h('div', { class: 'ecco-lore-group-hint', text: needle ? 'No included lorebooks match.' : 'Nothing included here yet.' }))
    } else {
      for (const book of included) includedGroup.append(bookRow(book))
    }

    const availableGroup = h('div', { class: 'ecco-lore-group', 'data-lore-group': 'available' },
      h('div', { class: 'ecco-lore-group-head' },
        h('span', { text: 'Available' }),
        h('span', { class: 'ecco-lore-group-count', text: `(${available.length})` }),
      ),
    )
    if (managedAvailable > 0) {
      availableGroup.querySelector('.ecco-lore-group-head')?.append(h('button', {
        class: 'ecco-lore-group-action',
        type: 'button',
        title: 'LumiBooks and card-managed lorebooks are hidden from pickers by default.',
        'aria-expanded': String(state.showHidden),
        text: state.showHidden ? 'Hide managed' : `Show managed (${managedAvailable})`,
        onClick: () => {
          state.showHidden = !state.showHidden
          drawBookList?.()
        },
      }))
    }
    if (available.length === 0) {
      availableGroup.append(h('div', {
        class: 'ecco-lore-group-hint',
        text: needle
          ? 'No available lorebooks match.'
          : managedAvailable > 0 && !state.showHidden
            ? `${managedAvailable} managed lorebook${managedAvailable === 1 ? ' is' : 's are'} hidden.`
            : 'Every lorebook is already included.',
      }))
    } else {
      for (const book of available) availableGroup.append(bookRow(book))
    }

    host.append(includedGroup, availableGroup)
  }

  function bookRow(book: any): HTMLElement {
    const title = isString(book?.name) ? book.name : 'Untitled book'
    const subtitle = bookSubtitle(book)
    const main = h('button', {
      class: 'ecco-lore-book-main',
      type: 'button',
      title: `Read ${title}`,
      'aria-label': `Read ${title}`,
      onClick: () => openBook(book.id),
    },
      h('span', { class: 'ecco-lore-book-text' },
        h('span', { class: 'ecco-lore-book-name', text: title }),
        subtitle ? h('span', { class: 'ecco-lore-sub', text: subtitle }) : null,
      ),
      h('span', { class: 'ecco-lore-book-chevron', html: ICONS.chevron }),
    )
    return h('div', { class: 'ecco-lore-book', 'data-book-id': book.id }, main, includeToggles(book))
  }

  function renderBooks(): void {
    const searchInput = h('input', {
      type: 'search',
      placeholder: 'Search lorebooks…',
      'aria-label': 'Search lorebooks',
      value: state.bookQuery,
      spellcheck: 'false',
      autocomplete: 'off',
      onInput: (event: Event) => {
        state.bookQuery = (event.target as HTMLInputElement).value
        drawBookList?.()
      },
    })
    top.append(
      h('div', { class: 'ecco-lore-search' }, ico('search'), searchInput),
      iconButton('refresh', 'Refresh lorebooks', () => { void refreshData() }, { pending: state.loading }),
    )
    if (state.error) body.append(h('div', { class: 'ecco-lore-banner', text: state.error }))
    if (!state.chatId && state.books.length > 0) {
      body.append(h('div', { class: 'ecco-lore-note', text: 'No active chat. Only always-on inclusion can be changed.' }))
    }
    if (state.loading && state.books.length === 0) {
      body.append(empty('Loading lorebooks…'))
      return
    }
    if (state.error && state.books.length === 0) {
      body.append(errorBox(state.error, () => { void refreshData() }))
      return
    }
    if (state.books.length === 0) {
      body.append(empty('No lorebooks found.'))
      return
    }
    bookListHost = h('div', { class: 'ecco-lore-groups' })
    body.append(bookListHost)
    drawBookList = () => {
      if (!bookListHost) return
      clear(bookListHost)
      drawBookGroups(bookListHost)
    }
    drawBookList()
  }

  function renderBook(): void {
    const book = bookById(state.selectedBookId)
    if (!book) {
      state.view = 'books'
      state.selectedBookId = null
      state.selectedEntryId = null
      render()
      return
    }
    top.append(
      iconButton('back', 'Back to all lorebooks', goBooks),
      heading(isString(book.name) ? book.name : 'Untitled book', bookSubtitle(book)),
      includeToggles(book),
    )
    if (state.entriesError) {
      body.append(errorBox(state.entriesError, () => {
        if (state.selectedBookId) void loadEntries(state.selectedBookId)
      }))
      return
    }
    if (state.entriesLoading && state.entries.length === 0) {
      body.append(empty('Loading entries…'))
      return
    }
    if (state.entries.length === 0) {
      body.append(empty('This lorebook has no entries.'))
      return
    }
    const searchInput = h('input', {
      type: 'search',
      placeholder: 'Search titles, keys and content…',
      'aria-label': 'Search entries',
      value: state.entryQuery,
      spellcheck: 'false',
      autocomplete: 'off',
      onInput: (event: Event) => {
        state.entryQuery = (event.target as HTMLInputElement).value
        drawEntryList?.()
      },
    })
    entryCountEl = h('span', { class: 'ecco-lore-count', 'data-lore-entry-count': '', text: entryCountText() })
    body.append(h('div', { class: 'ecco-lore-listbar' },
      h('div', { class: 'ecco-lore-search' }, ico('search'), searchInput),
      entryCountEl,
    ))
    entryListHost = h('div', { class: 'ecco-lore-entries' })
    body.append(entryListHost)
    drawEntryList = () => {
      if (!entryListHost) return
      clear(entryListHost)
      const visible = visibleEntries()
      if (visible.length === 0) {
        entryListHost.append(empty(state.entryQuery.trim() ? 'No entries match.' : 'This lorebook has no entries.'))
      } else {
        for (const entry of visible) entryListHost.append(entryRow(entry))
      }
      updateEntryCount()
    }
    drawEntryList()
  }

  function entryRow(entry: any): HTMLElement {
    const title = entryTitle(entry)
    const keys = keysSummary(entry)
    const hasKeys = primaryKeys(entry).length > 0
    const main = h('button', {
      class: 'ecco-lore-entry-main',
      type: 'button',
      title: `Read ${title}`,
      'aria-label': `Read entry: ${title}`,
      onClick: () => openReader(entry.id),
    },
      h('span', { class: 'ecco-lore-entry-title', text: title }),
      h('span', { class: 'ecco-lore-entry-meta' },
        typeBadge(entry),
        h('span', { text: positionLabel(entry) }),
        keys
          ? h('span', { text: `keys: ${keys}` })
          : entryKind(entry) === 'trigger' && !hasKeys
            ? h('span', { text: 'No keywords' })
            : null,
        h('span', { class: 'ecco-lore-offtag', text: 'Off' }),
      ),
    )
    return h('div', {
      class: `ecco-lore-entry${entry.disabled ? ' is-off' : ''}`,
      'data-entry-id': entry.id,
    }, entrySwitch(entry), main)
  }

  function keySection(label: string, values: string[]): HTMLElement | null {
    if (values.length === 0) return null
    return h('div', { class: 'ecco-lore-keys' },
      h('div', { class: 'ecco-lore-section-label', text: label }),
      h('div', { class: 'ecco-lore-keychips' },
        ...values.map((value) => h('span', { class: 'ecco-lore-key', text: value })),
      ),
    )
  }

  function renderReader(): void {
    const entry = state.selectedEntryId ? findEntry(state.selectedEntryId) : null
    const book = bookById(state.selectedBookId)
    if (!entry) {
      top.append(iconButton('back', 'Back to entries', goBook))
      body.append(empty('That entry is no longer in this lorebook.'))
      return
    }
    const title = entryTitle(entry)
    top.append(
      iconButton('back', 'Back to entries', goBook),
      heading(title, isString(book?.name) ? book.name : 'Lorebook'),
      h('span', { class: 'ecco-lore-state', 'data-lore-entry-state': '', text: entry.disabled ? 'Off' : 'On' }),
      entrySwitch(entry),
    )
    const facts: Child[] = [typeBadge(entry), h('span', { class: 'ecco-lore-fact', text: positionLabel(entry) })]
    const order = Number(entry.order_value)
    if (Number.isFinite(order)) facts.push(h('span', { class: 'ecco-lore-fact', text: `Order ${order}` }))
    const priority = Number(entry.priority)
    if (Number.isFinite(priority)) facts.push(h('span', { class: 'ecco-lore-fact', text: `Priority ${priority}` }))
    const probability = Number(entry.probability)
    if (Number.isFinite(probability) && (entry.use_probability || probability !== 100)) {
      facts.push(h('span', { class: 'ecco-lore-fact', text: `Chance ${probability}%` }))
    }
    if (isString(entry.group_name)) facts.push(h('span', { class: 'ecco-lore-fact', text: `Group ${entry.group_name}` }))

    const primary = primaryKeys(entry)
    const secondary = secondaryKeys(entry)
    const content = typeof entry.content === 'string' ? entry.content : ''
    const hasContent = content.trim().length > 0
    body.append(h('div', { class: 'ecco-lore-reader' },
      h('div', { class: 'ecco-lore-facts' }, ...facts),
      keySection('Primary keys', primary) ?? (secondary.length === 0 ? h('div', { class: 'ecco-lore-nokeys', text: 'No keywords' }) : null),
      keySection('Secondary keys', secondary),
      h('div', { class: 'ecco-lore-section-label', text: 'Content' }),
      h('div', {
        class: `ecco-lore-content${hasContent ? '' : ' is-empty'}`,
        text: hasContent ? content : 'This entry has no content.',
        'aria-label': 'Entry content',
      }),
    ))
  }

  // ── Navigation ──────────────────────────────────────────────────────────
  function openBook(bookId: string): void {
    if (!state.books.some((book) => book?.id === bookId)) return
    state.selectedBookId = bookId
    state.selectedEntryId = null
    state.entryQuery = ''
    state.entries = []
    state.entriesError = ''
    state.view = 'book'
    render()
    body.scrollTop = 0
    void loadEntries(bookId)
  }

  function goBooks(): void {
    state.view = 'books'
    state.selectedBookId = null
    state.selectedEntryId = null
    state.entryQuery = ''
    state.entries = []
    state.entriesError = ''
    render()
    body.scrollTop = 0
  }

  function openReader(entryId: string): void {
    if (!findEntry(entryId)) return
    state.selectedEntryId = entryId
    state.view = 'reader'
    render()
    body.scrollTop = 0
  }

  function goBook(): void {
    state.view = 'book'
    state.selectedEntryId = null
    render()
    body.scrollTop = 0
  }

  // ── Data ────────────────────────────────────────────────────────────────
  async function fetchAllBooks(): Promise<any[]> {
    const books: any[] = []
    let offset = 0
    let total = Number.POSITIVE_INFINITY
    while (offset < total) {
      const page = await api(`/world-books?limit=200&offset=${offset}`)
      const rows = Array.isArray(page?.data) ? page.data : []
      books.push(...rows)
      if (typeof page?.total === 'number') total = page.total
      if (rows.length === 0) break
      offset += rows.length
    }
    return books
  }

  async function fetchGlobalIds(): Promise<string[]> {
    const response = await fetch(`${API}/settings/globalWorldBooks`, {
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    })
    if (response.status === 404) return []
    if (!response.ok) throw await readError(response)
    const body = await response.json().catch(() => null)
    return strings(body?.value)
  }

  async function fetchChatAttachments(chatId: string): Promise<{ ids: string[]; attachments: any[] }> {
    const chat = await api(`/chats/${encodeURIComponent(chatId)}?messages=false`)
    const attachments = await api(`/chats/${encodeURIComponent(chatId)}/world-books`)
    return {
      ids: strings(chat?.metadata?.chat_world_book_ids),
      attachments: Array.isArray(attachments) ? attachments : [],
    }
  }

  async function fetchAllEntries(bookId: string): Promise<any[]> {
    const entries: any[] = []
    let offset = 0
    let total = Number.POSITIVE_INFINITY
    while (offset < total) {
      const page = await api(
        `/world-books/${encodeURIComponent(bookId)}/entries?limit=1000&offset=${offset}&sort_by=order&sort_dir=asc`,
      )
      const rows = Array.isArray(page?.data) ? page.data : []
      entries.push(...rows)
      if (typeof page?.total === 'number') total = page.total
      if (rows.length === 0) break
      offset += rows.length
    }
    return entries
  }

  async function refreshData(): Promise<void> {
    if (disposed) return
    const sequence = ++dataSequence
    state.loading = true
    if (state.view === 'books' && state.books.length === 0) render()
    try {
      const chatId = activeChatId()
      const [books, globalIds, chatState] = await Promise.all([
        fetchAllBooks(),
        fetchGlobalIds(),
        chatId ? fetchChatAttachments(chatId) : Promise.resolve({ ids: [], attachments: [] }),
      ])
      if (disposed || sequence !== dataSequence) return
      state.books = books
      state.globalIds = new Set(globalIds)
      state.chatId = chatId
      state.chatIds = new Set(chatState.ids)
      state.sources = new Map()
      for (const attachment of chatState.attachments) {
        if (isString(attachment?.id)) {
          state.sources.set(attachment.id, Array.isArray(attachment.sources) ? attachment.sources : [])
        }
      }
      state.loading = false
      state.error = ''
      if (state.selectedBookId && !state.books.some((book) => book?.id === state.selectedBookId)) {
        state.selectedBookId = null
        state.selectedEntryId = null
        state.entries = []
        state.entriesError = ''
        state.view = 'books'
      }
      render()
      void loadHidden()
    } catch (error: any) {
      if (disposed || sequence !== dataSequence) return
      state.loading = false
      state.error = error?.message ?? 'Could not load lorebooks.'
      render()
    }
  }

  async function loadEntries(bookId: string): Promise<void> {
    const sequence = ++entriesSequence
    state.entriesLoading = true
    state.entriesError = ''
    if (state.view === 'book') render()
    try {
      const entries = await fetchAllEntries(bookId)
      if (disposed || sequence !== entriesSequence || state.selectedBookId !== bookId) return
      state.entries = entries
      state.entriesLoading = false
      if (state.selectedEntryId && !entries.some((entry) => entry?.id === state.selectedEntryId)) {
        state.selectedEntryId = null
        if (state.view === 'reader') state.view = 'book'
      }
      render()
    } catch (error: any) {
      if (disposed || sequence !== entriesSequence || state.selectedBookId !== bookId) return
      state.entriesLoading = false
      state.entriesError = error?.message ?? 'Could not load entries.'
      render()
    }
  }

  function loadHidden(): Promise<void> {
    if (disposed) return Promise.resolve()
    return new Promise((resolve) => {
      const requestId = ++hiddenSequence
      const timer = setTimeout(() => {
        const pending = pendingHidden.get(requestId)
        if (pending) {
          pendingHidden.delete(requestId)
          resolve()
        }
      }, 3000)
      hiddenTimeouts.add(timer)
      pendingHidden.set(requestId, {
        timer,
        resolve: (payload: any) => {
          const hiddenIds = strings(payload?.hiddenIds)
          const hiddenNames = strings(payload?.hidden)
          if (!disposed) {
            state.hiddenIds = new Set(hiddenIds)
            state.hiddenNames = new Set(hiddenNames)
            if (state.view === 'books') drawBookList?.()
          }
          resolve()
        },
      })
      try {
        ctx.sendToBackend({ type: 'ecco:hidden-books', requestId })
      } catch {
        const pending = pendingHidden.get(requestId)
        if (pending) {
          clearTimeout(pending.timer)
          hiddenTimeouts.delete(pending.timer)
          pendingHidden.delete(requestId)
        }
        resolve()
      }
    })
  }

  let offBackend: (() => void) | null = null
  try {
    offBackend = ctx.onBackendMessage?.((payload: any) => {
      if (payload?.type !== 'ecco:hidden-books') return
      const requestId = payload.requestId
      const pending = pendingHidden.get(requestId)
      if (!pending) return
      clearTimeout(pending.timer)
      hiddenTimeouts.delete(pending.timer)
      pendingHidden.delete(requestId)
      pending.resolve(payload)
    }) ?? null
  } catch { /* optional surface */ }

  const disposers: Array<() => void> = []
  function subscribe(id: string, handler: (value: any) => void): void {
    try {
      const off = ctx?.state?.subscribe?.(id, handler)
      if (typeof off === 'function') disposers.push(off)
    } catch { /* optional selector */ }
  }

  let refreshTimer: ReturnType<typeof setTimeout> | null = null
  function scheduleRefresh(): void {
    if (disposed || refreshTimer) return
    refreshTimer = setTimeout(() => {
      refreshTimer = null
      if (!disposed) void refreshData()
    }, 60)
  }

  let loreVisible = false
  subscribe('chat.active', () => { scheduleRefresh() })
  subscribe('ui.drawer', (value) => {
    const visible = !!(value?.open && value?.tabId === targetTabId)
    if (visible && !loreVisible) {
      void refreshData()
    }
    loreVisible = visible
  })
  try { loreVisible = !!(getSelector('ui.drawer')?.open && getSelector('ui.drawer')?.tabId === targetTabId) } catch { /* noop */ }

  // First render shows the loading state; data follows asynchronously.
  render()
  void refreshData()

  return {
    dispose: () => {
      disposed = true
      if (refreshTimer) {
        clearTimeout(refreshTimer)
        refreshTimer = null
      }
      for (const off of disposers.splice(0)) {
        try { off() } catch { /* best effort */ }
      }
      try { offBackend?.() } catch { /* best effort */ }
      for (const pending of pendingHidden.values()) {
        clearTimeout(pending.timer)
        hiddenTimeouts.delete(pending.timer)
      }
      pendingHidden.clear()
      for (const timer of hiddenTimeouts) clearTimeout(timer)
      hiddenTimeouts.clear()
      overlayObserver?.disconnect()
      overlayObserver = null
      overlay.remove()
      if (nativeHidden) host.removeAttribute('data-ecco-lore-host')
      try { fallbackTab?.destroy?.() } catch { /* best effort */ }
    },
  }
}
