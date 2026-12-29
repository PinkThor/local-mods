/**
 * Connections panel overhaul — local-mod presentation for the native
 * Connections drawer.
 *
 * The native panel stacks every connection category as a full section, which
 * makes a 430px drawer mostly empty placeholders and repeated action rows.
 * This enhancement keeps the primary LLM connection list open and turns the
 * secondary categories into compact, collapsible cards with counts. It also
 * promotes New Connection over New Folder and pulls the search field and rows
 * into the drawer's own visual language.
 *
 * Core files are not modified. All selectors are scoped under the root
 * attribute or the Connections panel, and the mode can be switched off from
 * the Local Mods tab.
 */

export type ConnectionsMode = 'overhaul' | 'default'

const STORAGE_KEY = 'local_mods.connections'
const OPEN_STORAGE_KEY = 'local_mods.connections.open'
const ROOT_ATTR = 'data-local-mods-connections'
const ROOT_SELECTOR = '.connections-stack'

export const CONNECTIONS_OVERHAUL_STYLE = `
html[${ROOT_ATTR}="overhaul"] .connections-stack {
  gap: 12px !important;
  padding-bottom: 24px !important;
}

html[${ROOT_ATTR}="overhaul"] .connections-stack > [data-lm-conn-search="true"] {
  min-height: 42px;
  padding: 0 12px !important;
  border: 1px solid var(--lumiverse-border) !important;
  border-radius: 12px !important;
  background: color-mix(in srgb, var(--lumiverse-bg-elevated, var(--lumiverse-bg)) 76%, transparent) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, .035);
  transition: border-color .18s ease, background .18s ease, box-shadow .18s ease;
}
html[${ROOT_ATTR}="overhaul"] .connections-stack > [data-lm-conn-search="true"]:focus-within {
  border-color: var(--lumiverse-primary-050, var(--lumiverse-primary)) !important;
  background: var(--lumiverse-bg-elevated, var(--lumiverse-bg)) !important;
  box-shadow: 0 0 0 3px var(--lumiverse-primary-010, rgba(147, 112, 219, .14));
}
html[${ROOT_ATTR}="overhaul"] .connections-stack > [data-lm-conn-search="true"] input[type="search"] {
  height: 40px;
  font-size: calc(12.5px * var(--lumiverse-font-scale, 1)) !important;
}

html[${ROOT_ATTR}="overhaul"] .connections-stack > [data-lm-conn-primary="true"] {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px !important;
  border: 1px solid var(--lumiverse-border) !important;
  border-radius: 16px !important;
  background: color-mix(in srgb, var(--lumiverse-bg-elevated, var(--lumiverse-bg)) 88%, transparent) !important;
  box-shadow: 0 10px 28px rgba(0, 0, 0, .14);
}

html[${ROOT_ATTR}="overhaul"] .connections-stack section[data-lm-conn-section] {
  margin: 0 !important;
  padding: 0 !important;
  border: 1px solid var(--lumiverse-border) !important;
  border-radius: 14px !important;
  background: color-mix(in srgb, var(--lumiverse-bg-elevated, var(--lumiverse-bg)) 80%, transparent) !important;
  overflow: hidden;
  transition: border-color .18s ease;
}
html[${ROOT_ATTR}="overhaul"] .connections-stack section[data-lm-conn-section]:has([class*="_form_"]) {
  overflow: visible !important;
}
html[${ROOT_ATTR}="overhaul"] .connections-stack section[data-lm-conn-section]:has([class*="_form_"]) > h3[data-lm-conn-heading] {
  border-radius: 13px 13px 0 0;
}
html[${ROOT_ATTR}="overhaul"] .connections-stack section[data-lm-conn-section][data-lm-collapsed="true"]:has([class*="_form_"]) > h3[data-lm-conn-heading] {
  border-radius: 13px;
}
html[${ROOT_ATTR}="overhaul"] .connections-stack section[data-lm-conn-section]:hover {
  border-color: var(--lumiverse-border-hover, var(--lumiverse-border)) !important;
}

html[${ROOT_ATTR}="overhaul"] .connections-stack section[data-lm-conn-section] > h3[data-lm-conn-heading] {
  display: flex !important;
  align-items: center;
  gap: 9px !important;
  min-height: 44px;
  box-sizing: border-box;
  margin: 0 !important;
  padding: 10px 14px !important;
  color: var(--lumiverse-text) !important;
  font-size: calc(12.5px * var(--lumiverse-font-scale, 1)) !important;
  font-weight: 650 !important;
  letter-spacing: .01em;
  cursor: pointer;
  user-select: none;
  transition: background .15s ease, color .15s ease;
}
html[${ROOT_ATTR}="overhaul"] .connections-stack section[data-lm-conn-section] > h3[data-lm-conn-heading]:hover {
  background: var(--lumiverse-fill-subtle) !important;
}
html[${ROOT_ATTR}="overhaul"] .connections-stack section[data-lm-conn-section] > h3[data-lm-conn-heading]:focus-visible {
  outline: 2px solid var(--lumiverse-primary);
  outline-offset: -2px;
}
html[${ROOT_ATTR}="overhaul"] .connections-stack section[data-lm-conn-section] > h3[data-lm-conn-heading]::before {
  content: '';
  flex: none;
  width: 0;
  height: 0;
  border-left: 5px solid var(--lumiverse-text-muted);
  border-top: 4px solid transparent;
  border-bottom: 4px solid transparent;
  transition: transform .18s ease;
}
html[${ROOT_ATTR}="overhaul"] .connections-stack section[data-lm-conn-section][data-lm-collapsed="false"] > h3[data-lm-conn-heading]::before {
  transform: rotate(90deg);
}
html[${ROOT_ATTR}="overhaul"] .connections-stack section[data-lm-conn-section] > h3[data-lm-conn-heading]::after {
  content: attr(data-lm-conn-count);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  min-width: 20px;
  height: 20px;
  margin-left: auto;
  padding: 0 7px;
  border: 1px solid var(--lumiverse-primary-020, rgba(147, 112, 219, .2));
  border-radius: 999px;
  background: var(--lumiverse-primary-015, rgba(147, 112, 219, .15));
  color: var(--lumiverse-primary);
  font-size: calc(10.5px * var(--lumiverse-font-scale, 1));
  font-weight: 650;
  line-height: 1;
}
html[${ROOT_ATTR}="overhaul"] .connections-stack section[data-lm-conn-section][data-lm-empty="true"] > h3[data-lm-conn-heading]::after {
  border-color: transparent;
  background: var(--lumiverse-fill-subtle);
  color: var(--lumiverse-text-dim);
}

html[${ROOT_ATTR}="overhaul"] .connections-stack section[data-lm-conn-section] > :not(h3) {
  padding: 0 12px 14px !important;
}
html[${ROOT_ATTR}="overhaul"] .connections-stack section[data-lm-conn-section][data-lm-collapsed="true"] > :not(h3) {
  display: none !important;
}
html[${ROOT_ATTR}="overhaul"] .connections-stack section[data-lm-conn-section][data-lm-collapsed="false"] > :not(h3) {
  animation: lm-conn-reveal .18s ease both;
}
@keyframes lm-conn-reveal {
  from { opacity: 0; transform: translateY(-2px); }
  to { opacity: 1; transform: none; }
}

html[${ROOT_ATTR}="overhaul"] .connections-stack button:has(> svg.lucide-plus):has(> span),
html[${ROOT_ATTR}="overhaul"] .connections-stack button:has(> svg.lucide-folder-plus):has(> span) {
  display: inline-flex;
  align-items: center;
  gap: 7px !important;
  min-height: 34px;
  padding: 0 12px !important;
  border-radius: 10px !important;
  font-size: calc(12px * var(--lumiverse-font-scale, 1)) !important;
  font-weight: 600 !important;
  transition: background .15s ease, border-color .15s ease, color .15s ease, filter .15s ease, transform .15s ease;
}
html[${ROOT_ATTR}="overhaul"] .connections-stack [class*="_createActions_"] {
  gap: 8px !important;
}
html[${ROOT_ATTR}="overhaul"] .connections-stack [class*="_toolbar_"]:has(> [class*="_createActions_"]) > [class*="_createActions_"] {
  flex: 1 1 auto;
}
html[${ROOT_ATTR}="overhaul"] .connections-stack [class*="_createActions_"] > button:has(> svg.lucide-plus):has(> span) {
  flex: 1 1 120px;
  justify-content: center;
}
html[${ROOT_ATTR}="overhaul"] .connections-stack button:has(> svg.lucide-plus):has(> span) {
  border-color: var(--lumiverse-primary) !important;
  background: var(--lumiverse-primary) !important;
  color: var(--lumiverse-primary-contrast, #fff) !important;
  box-shadow: 0 6px 16px color-mix(in srgb, var(--lumiverse-primary) 25%, transparent);
}
html[${ROOT_ATTR}="overhaul"] .connections-stack button:has(> svg.lucide-plus):has(> span):hover {
  filter: brightness(1.07);
  transform: translateY(-1px);
}
html[${ROOT_ATTR}="overhaul"] .connections-stack button:has(> svg.lucide-folder-plus):has(> span) {
  border-color: var(--lumiverse-border) !important;
  background: transparent !important;
  color: var(--lumiverse-text-muted) !important;
}
html[${ROOT_ATTR}="overhaul"] .connections-stack button:has(> svg.lucide-folder-plus):has(> span):hover {
  border-color: var(--lumiverse-border-hover, var(--lumiverse-border)) !important;
  background: var(--lumiverse-fill-subtle) !important;
  color: var(--lumiverse-text) !important;
}

html[${ROOT_ATTR}="overhaul"] .connections-stack [data-component="ConnectionItem"] {
  border: 1px solid transparent;
  border-radius: 12px;
  transition: background .15s ease, border-color .15s ease;
}
html[${ROOT_ATTR}="overhaul"] .connections-stack [data-component="ConnectionItem"]:hover {
  border-color: var(--lumiverse-border-subtle, var(--lumiverse-border));
  background: color-mix(in srgb, var(--lumiverse-primary) 5%, transparent);
}

html[${ROOT_ATTR}="overhaul"] .connections-stack [class*="_folderHeader_"],
html[${ROOT_ATTR}="overhaul"] .connections-stack [class*="_recentHeader_"] {
  border-radius: 10px;
  transition: background .15s ease;
}
html[${ROOT_ATTR}="overhaul"] .connections-stack [class*="_folderHeader_"]:hover,
html[${ROOT_ATTR}="overhaul"] .connections-stack [class*="_recentHeader_"]:hover {
  background: var(--lumiverse-fill-subtle);
}

/* Per-connection edit / create form. The native form has no heading of its
   own and inherits the generic shared field chrome; this gives it a card
   boundary, a consistent field rhythm and a full-width action row. */
html[${ROOT_ATTR}="overhaul"] .connections-stack [class*="_form_"] {
  gap: 12px !important;
  padding: 14px !important;
  border: 1px solid var(--lumiverse-primary-020, var(--lumiverse-border)) !important;
  border-radius: 12px !important;
  background: color-mix(in srgb, var(--lumiverse-bg) 68%, var(--lumiverse-bg-elevated, var(--lumiverse-bg))) !important;
  box-shadow: 0 10px 26px rgba(0, 0, 0, .16), inset 0 1px 0 rgba(255, 255, 255, .03);
}
html[${ROOT_ATTR}="overhaul"] .connections-stack [class*="_form_"]::before {
  content: 'Connection settings';
  display: block;
  margin: 0 0 2px;
  color: var(--lumiverse-primary);
  font-size: calc(10.5px * var(--lumiverse-font-scale, 1));
  font-weight: 700;
  letter-spacing: .09em;
  text-transform: uppercase;
}
html[${ROOT_ATTR}="overhaul"] .connections-stack [class*="_form_"] [class*="_formField_"] {
  margin-bottom: 12px !important;
}
html[${ROOT_ATTR}="overhaul"] .connections-stack [class*="_form_"] [class*="_formLabel_"] {
  margin-bottom: 6px !important;
  color: var(--lumiverse-text-muted) !important;
  font-size: calc(11px * var(--lumiverse-font-scale, 1)) !important;
  font-weight: 650 !important;
  letter-spacing: .055em;
  text-transform: uppercase;
}
html[${ROOT_ATTR}="overhaul"] .connections-stack [class*="_form_"] [class*="_formHint_"] {
  margin-top: 5px !important;
  font-size: calc(10.5px * var(--lumiverse-font-scale, 1)) !important;
  line-height: 1.45;
  color: var(--lumiverse-text-dim) !important;
}
html[${ROOT_ATTR}="overhaul"] .connections-stack [class*="_form_"] [class*="_input_"],
html[${ROOT_ATTR}="overhaul"] .connections-stack [class*="_form_"] [class*="_textarea_"] {
  padding: 9px 11px !important;
  border-color: var(--lumiverse-border) !important;
  border-radius: 9px !important;
  background: var(--lumiverse-bg, rgba(0, 0, 0, .25)) !important;
  color: var(--lumiverse-text) !important;
  font-size: calc(12.5px * var(--lumiverse-font-scale, 1)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, .025);
}
html[${ROOT_ATTR}="overhaul"] .connections-stack [class*="_form_"] [class*="_select_"] {
  padding: 9px 34px 9px 11px !important;
  border-color: var(--lumiverse-border) !important;
  border-radius: 9px !important;
  background: var(--lumiverse-bg, rgba(0, 0, 0, .25)) !important;
  color: var(--lumiverse-text) !important;
  font-size: calc(12.5px * var(--lumiverse-font-scale, 1)) !important;
}
html[${ROOT_ATTR}="overhaul"] .connections-stack [class*="_form_"] [class*="_input_"]:focus,
html[${ROOT_ATTR}="overhaul"] .connections-stack [class*="_form_"] [class*="_textarea_"]:focus,
html[${ROOT_ATTR}="overhaul"] .connections-stack [class*="_form_"] [class*="_select_"]:focus {
  border-color: var(--lumiverse-primary) !important;
  box-shadow: 0 0 0 3px var(--lumiverse-primary-010, rgba(147, 112, 219, .14)) !important;
  outline: none !important;
}
html[${ROOT_ATTR}="overhaul"] .connections-stack [class*="_form_"] [class*="_formActions_"] {
  position: sticky;
  bottom: 0;
  z-index: 3;
  gap: 8px !important;
  margin: 6px -14px -14px !important;
  padding: 10px 14px 12px !important;
  border-top: 1px solid var(--lumiverse-border-subtle, var(--lumiverse-border));
  border-radius: 0 0 11px 11px;
  background: var(--lumiverse-bg-elevated, var(--lumiverse-bg)) !important;
  box-shadow: 0 -8px 20px rgba(0, 0, 0, .12);
}
html[${ROOT_ATTR}="overhaul"] .connections-stack [class*="_form_"] [class*="_formActions_"] > button {
  flex: 1 1 0;
  min-height: 36px;
  border-radius: 10px !important;
  font-size: calc(12.5px * var(--lumiverse-font-scale, 1)) !important;
  font-weight: 600 !important;
}

.sidebar-ux-panel:has([data-spindle-drawer-tab="connections"][data-canvas-active]) .sidebar-ux-panel-header {
  background: linear-gradient(180deg, color-mix(in srgb, var(--lumiverse-primary) 7%, var(--lumiverse-bg-elevated, var(--lumiverse-bg))) 0%, var(--lumiverse-bg) 100%) !important;
  border-bottom-color: var(--lumiverse-border) !important;
}
.sidebar-ux-panel:has([data-spindle-drawer-tab="connections"][data-canvas-active]) .sidebar-ux-panel-title {
  font-size: calc(17px * var(--lumiverse-font-scale, 1)) !important;
  letter-spacing: -.015em;
}
.sidebar-ux-panel:has([data-spindle-drawer-tab="connections"][data-canvas-active]) .sidebar-ux-panel-content {
  scrollbar-width: thin;
  scrollbar-color: var(--lumiverse-border) transparent;
}
.sidebar-ux-panel:has([data-spindle-drawer-tab="connections"][data-canvas-active]) .sidebar-ux-panel-content::-webkit-scrollbar {
  width: 8px;
}
.sidebar-ux-panel:has([data-spindle-drawer-tab="connections"][data-canvas-active]) .sidebar-ux-panel-content::-webkit-scrollbar-thumb {
  border: 2px solid transparent;
  border-radius: 999px;
  background: var(--lumiverse-border);
  background-clip: padding-box;
}

@media (prefers-reduced-motion: reduce) {
  html[${ROOT_ATTR}="overhaul"] .connections-stack section[data-lm-conn-section],
  html[${ROOT_ATTR}="overhaul"] .connections-stack section[data-lm-conn-section] > h3[data-lm-conn-heading],
  html[${ROOT_ATTR}="overhaul"] .connections-stack button:has(> svg.lucide-plus):has(> span),
  html[${ROOT_ATTR}="overhaul"] .connections-stack button:has(> svg.lucide-folder-plus):has(> span),
  html[${ROOT_ATTR}="overhaul"] .connections-stack [data-component="ConnectionItem"],
  html[${ROOT_ATTR}="overhaul"] .connections-stack [class*="_folderHeader_"],
  html[${ROOT_ATTR}="overhaul"] .connections-stack [class*="_recentHeader_"] {
    transition: none !important;
  }
  html[${ROOT_ATTR}="overhaul"] .connections-stack section[data-lm-conn-section][data-lm-collapsed="false"] > :not(h3) {
    animation: none !important;
  }
  html[${ROOT_ATTR}="overhaul"] .connections-stack button:has(> svg.lucide-plus):has(> span):hover {
    transform: none !important;
  }
}
`

function readOpenMap(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(OPEN_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed as Record<string, boolean> : {}
  } catch {
    return {}
  }
}

function writeOpenMap(map: Record<string, boolean>): void {
  try {
    localStorage.setItem(OPEN_STORAGE_KEY, JSON.stringify(map))
  } catch {
    // The section still expands for this page if storage is unavailable.
  }
}

function sectionKey(text: string, index: number): string {
  const lower = text.toLowerCase()
  if (/speech\s*-?\s*to\s*-?\s*text/.test(lower)) return 'speech-to-text'
  if (/text\s*-?\s*to\s*-?\s*speech/.test(lower)) return 'text-to-speech'
  if (lower.includes('decision')) return 'decision'
  if (lower.includes('embedding')) return 'embeddings'
  if (lower.includes('image')) return 'image'
  return `section-${index}`
}

export function readConnectionsMode(): ConnectionsMode {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'default' ? 'default' : 'overhaul'
  } catch {
    return 'overhaul'
  }
}

export function applyConnectionsMode(mode: ConnectionsMode): void {
  if (mode === 'overhaul') document.documentElement.setAttribute(ROOT_ATTR, 'overhaul')
  else document.documentElement.removeAttribute(ROOT_ATTR)
}

let currentRoot: HTMLElement | null = null
let rootObserver: MutationObserver | null = null
let documentObserver: MutationObserver | null = null
let pendingFrame: number | null = null

function scheduleEnhance(): void {
  if (pendingFrame !== null) return
  const raf = typeof requestAnimationFrame === 'function'
    ? requestAnimationFrame
    : (cb: FrameRequestCallback) => setTimeout(cb, 0) as unknown as number
  pendingFrame = raf(() => {
    pendingFrame = null
    enhanceConnections()
  })
}

function topLevelSections(root: Element): Element[] {
  return Array.from(root.querySelectorAll('section')).filter((section) => {
    if (section.parentElement?.closest('section')) return false
    return Array.from(section.children).some((child) => child.tagName === 'H3')
  })
}

function tagPrimaryAndSearch(root: Element): void {
  const directDivs = Array.from(root.children).filter((child): child is HTMLElement => child.tagName === 'DIV')
  const search = directDivs.find((child) => child.querySelector(':scope > input[type="search"]'))
  if (search) {
    search.setAttribute('data-lm-conn-search', 'true')
  } else {
    directDivs.forEach((child) => child.removeAttribute('data-lm-conn-search'))
  }
  const primary = directDivs.find((child) => child.matches('[class*="manager"]'))
    ?? directDivs.find((child) => child.querySelector('[data-component="ConnectionItem"], button > svg.lucide-plus'))
  if (primary) primary.setAttribute('data-lm-conn-primary', 'true')
}

function enhanceConnections(): void {
  const root = currentRoot
  if (!root || !root.isConnected) return
  const active = readConnectionsMode() === 'overhaul'
  tagPrimaryAndSearch(root)
  const openMap = readOpenMap()

  const sections = topLevelSections(root)
  for (let index = 0; index < sections.length; index += 1) {
    const section = sections[index]
    const heading = Array.from(section.children).find((child): child is HTMLElement => child.tagName === 'H3')
    if (!heading) continue
    const key = sectionKey(heading.textContent ?? '', index)
    // ConnectionItem is marked with data-component only in the primary LLM
    // manager; the secondary managers reuse the same ConnectionRow classes
    // without that attribute. The row class is the one shared marker.
    const count = section.querySelectorAll('[class*="_itemRow_"]').length
    const collapsed = openMap[key] !== true
    section.setAttribute('data-lm-conn-section', key)
    section.setAttribute('data-lm-collapsed', String(collapsed))
    section.setAttribute('data-lm-empty', String(count === 0))
    heading.setAttribute('data-lm-conn-heading', key)
    heading.setAttribute('data-lm-conn-count', String(count))
    if (active) {
      heading.setAttribute('role', 'button')
      heading.setAttribute('tabindex', '0')
      heading.setAttribute('aria-expanded', String(!collapsed))
    } else {
      heading.removeAttribute('role')
      heading.removeAttribute('tabindex')
      heading.removeAttribute('aria-expanded')
    }
  }
}

function toggleSection(section: Element, heading: Element): void {
  if (readConnectionsMode() !== 'overhaul') return
  const key = section.getAttribute('data-lm-conn-section')
  if (!key) return
  const nextOpen = section.getAttribute('data-lm-collapsed') === 'true'
  section.setAttribute('data-lm-collapsed', String(!nextOpen))
  heading.setAttribute('aria-expanded', String(nextOpen))
  const openMap = readOpenMap()
  if (nextOpen) openMap[key] = true
  else delete openMap[key]
  writeOpenMap(openMap)
}

function handleClick(event: Event): void {
  const target = event.target as Element | null
  const heading = target?.closest('h3[data-lm-conn-heading]')
  if (!heading) return
  const section = heading.closest('section[data-lm-conn-section]')
  if (section) toggleSection(section, heading)
}

function handleKeydown(event: Event): void {
  const key = (event as KeyboardEvent).key
  if (key !== 'Enter' && key !== ' ') return
  const target = event.target as Element | null
  const heading = target?.closest('h3[data-lm-conn-heading]')
  if (!heading) return
  event.preventDefault()
  const section = heading.closest('section[data-lm-conn-section]')
  if (section) toggleSection(section, heading)
}

function untag(root: Element): void {
  root.querySelectorAll('[data-lm-conn-search], [data-lm-conn-primary], [data-lm-conn-section], [data-lm-conn-heading]').forEach((element) => {
    element.removeAttribute('data-lm-conn-search')
    element.removeAttribute('data-lm-conn-primary')
    element.removeAttribute('data-lm-conn-section')
    element.removeAttribute('data-lm-collapsed')
    element.removeAttribute('data-lm-empty')
    element.removeAttribute('data-lm-conn-heading')
    element.removeAttribute('data-lm-conn-count')
    element.removeAttribute('role')
    element.removeAttribute('tabindex')
    element.removeAttribute('aria-expanded')
  })
}

function attach(root: HTMLElement): void {
  currentRoot = root
  root.addEventListener('click', handleClick)
  root.addEventListener('keydown', handleKeydown)
  rootObserver = new MutationObserver(scheduleEnhance)
  rootObserver.observe(root, { childList: true, subtree: true })
  enhanceConnections()
}

export function refreshConnectionsOverhaul(): void {
  enhanceConnections()
}

export function writeConnectionsMode(mode: ConnectionsMode): void {
  try {
    localStorage.setItem(STORAGE_KEY, mode)
  } catch {
    // The mode still applies for this page if storage is unavailable.
  }
  applyConnectionsMode(mode)
  refreshConnectionsOverhaul()
}

export function installConnectionsOverhaul(ctx: any): () => void {
  const removeStyle = ctx.dom.addStyle(CONNECTIONS_OVERHAUL_STYLE)
  applyConnectionsMode(readConnectionsMode())
  const found = document.querySelector(ROOT_SELECTOR)
  if (found instanceof HTMLElement) {
    attach(found)
  } else {
    documentObserver = new MutationObserver(() => {
      const root = document.querySelector(ROOT_SELECTOR)
      if (!(root instanceof HTMLElement)) return
      documentObserver?.disconnect()
      documentObserver = null
      attach(root)
    })
    documentObserver.observe(document.documentElement, { childList: true, subtree: true })
  }
  return () => {
    if (pendingFrame !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(pendingFrame)
      pendingFrame = null
    }
    documentObserver?.disconnect()
    documentObserver = null
    rootObserver?.disconnect()
    rootObserver = null
    if (currentRoot) {
      currentRoot.removeEventListener('click', handleClick)
      currentRoot.removeEventListener('keydown', handleKeydown)
      untag(currentRoot)
      currentRoot = null
    }
    document.documentElement.removeAttribute(ROOT_ATTR)
    removeStyle?.()
  }
}
