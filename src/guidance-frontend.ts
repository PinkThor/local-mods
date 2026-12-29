/**
 * Guidance frontend — a composer action-bar button (mounted in Spindle's
 * `chat_actions` slot, next to Lumiverse's own Guided generations button) and
 * its popover.
 *
 * Guidance is opt-in per chat. The switch controls the per-reply steering
 * note; the target picker and Summon stay available either way.
 */

const FLAG_ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"></path><line x1="4" y1="22" x2="4" y2="15"></line></svg>`

const STYLE = `
.lg-action {
  display: inline-flex; align-items: center; justify-content: center;
  width: 30px; height: 26px; padding: 0; flex: 0 0 auto;
  border: none; border-radius: 6px; background: transparent; cursor: pointer;
  color: var(--lumiverse-text-dim, rgba(230, 230, 240, 0.4));
  position: relative;
  transition: color 120ms ease, background 120ms ease;
}
.lg-action:hover {
  color: var(--lumiverse-text, rgba(230, 230, 240, 0.92));
  background: var(--lumiverse-fill, rgba(255, 255, 255, 0.06));
}
.lg-action[aria-expanded="true"] {
  color: var(--lumiverse-text, rgba(230, 230, 240, 0.92));
  background: var(--lumiverse-fill, rgba(255, 255, 255, 0.08));
}
.lg-action[data-enabled="true"] {
  color: var(--lumiverse-primary-text, var(--lumiverse-primary, #8c82ff));
}
.lg-action[data-enabled="true"]:hover {
  color: var(--lumiverse-primary-text, var(--lumiverse-primary, #8c82ff));
  background: color-mix(in srgb, var(--lumiverse-primary, #8c82ff) 12%, transparent);
}
.lg-action:focus-visible { outline: 2px solid var(--lumiverse-primary, #8c82ff); outline-offset: 1px; }
.lg-action svg { display: block; }
.lg-badge {
  position: absolute; top: -4px; right: -5px; min-width: 13px; height: 13px;
  padding: 0 3px; border-radius: 999px; box-sizing: border-box;
  background: var(--lumiverse-primary, rgba(140, 130, 255, 0.9));
  color: var(--lumiverse-primary-contrast, #fff);
  font-size: 9px; font-weight: 700; line-height: 13px; text-align: center;
  pointer-events: none;
}
.lg-badge[hidden] { display: none; }

.lg-pop {
  position: fixed; z-index: 10000; box-sizing: border-box;
  display: flex; flex-direction: column; gap: 12px; padding: 14px;
  border: 1px solid var(--lumiverse-border, rgba(255, 255, 255, 0.1));
  border-radius: 14px;
  background:
    linear-gradient(180deg, color-mix(in srgb, var(--lumiverse-bg-elevated) 92%, white 8%), var(--lumiverse-bg-elevated));
  background-color: var(--lumiverse-bg-elevated, rgba(35, 30, 48, 0.97));
  color: var(--lumiverse-text, rgba(230, 230, 240, 0.92));
  box-shadow: 0 18px 44px rgba(0, 0, 0, 0.42), 0 2px 8px rgba(0, 0, 0, 0.2);
  font-size: 12px; line-height: 1.45; overflow-y: auto;
  -webkit-backdrop-filter: blur(16px); backdrop-filter: blur(16px);
  animation: lg-pop-in 140ms ease-out;
}
.lg-pop[hidden] { display: none; }
@keyframes lg-pop-in {
  from { opacity: 0; transform: translateY(4px) scale(0.985); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

.lg-pop-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.lg-pop-heading { display: flex; align-items: flex-start; gap: 10px; min-width: 0; }
.lg-pop-icon {
  display: inline-flex; align-items: center; justify-content: center;
  width: 30px; height: 30px; flex: none; border-radius: 9px;
  color: var(--lumiverse-primary-text, var(--lumiverse-primary, #8c82ff));
  background: color-mix(in srgb, var(--lumiverse-primary, #8c82ff) 14%, transparent);
  border: 1px solid color-mix(in srgb, var(--lumiverse-primary, #8c82ff) 20%, transparent);
}
.lg-pop-icon svg { width: 15px; height: 15px; display: block; }
.lg-pop-title { font-weight: 700; font-size: 14px; letter-spacing: 0.01em; line-height: 1.25; }
.lg-pop-sub { margin-top: 2px; color: var(--lumiverse-text-dim, rgba(230, 230, 240, 0.6)); font-size: 11px; line-height: 1.35; }
.lg-close {
  display: inline-flex; align-items: center; justify-content: center;
  width: 24px; height: 24px; flex: none; padding: 0; border: none; border-radius: 7px;
  background: transparent; color: var(--lumiverse-text-dim, rgba(230, 230, 240, 0.5));
  font-size: 17px; line-height: 1; cursor: pointer;
}
.lg-close:hover { color: var(--lumiverse-text, rgba(230, 230, 240, 0.92)); background: var(--lumiverse-fill, rgba(255, 255, 255, 0.06)); }
.lg-close:focus-visible { outline: 2px solid var(--lumiverse-primary, #8c82ff); outline-offset: 1px; }

.lg-switch-row {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 10px 12px; border-radius: 11px;
  border: 1px solid var(--lumiverse-border, rgba(255, 255, 255, 0.1));
  background: var(--lumiverse-fill-subtle, rgba(255, 255, 255, 0.035));
  transition: border-color 120ms ease, background 120ms ease;
}
.lg-switch-row[data-on="true"] {
  border-color: color-mix(in srgb, var(--lumiverse-primary, #8c82ff) 42%, transparent);
  background: color-mix(in srgb, var(--lumiverse-primary, #8c82ff) 8%, transparent);
}
.lg-switch-row[hidden] { display: none; }
.lg-switch-copy { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.lg-switch-title { font-size: 12.5px; font-weight: 650; }
.lg-switch-sub { color: var(--lumiverse-text-dim, rgba(230, 230, 240, 0.58)); font-size: 10.5px; line-height: 1.35; }
.lg-switch { position: relative; display: inline-flex; width: 38px; height: 22px; flex: none; cursor: pointer; }
.lg-switch-input {
  position: absolute; inset: 0; z-index: 1; width: 100%; height: 100%;
  margin: 0; opacity: 0; cursor: pointer;
}
.lg-switch-input:disabled { cursor: default; }
.lg-switch-track {
  position: absolute; inset: 0; display: block; border-radius: 999px;
  border: 1px solid var(--lumiverse-border, rgba(255, 255, 255, 0.16));
  background: var(--lumiverse-fill-heavy, rgba(255, 255, 255, 0.1));
  transition: background 130ms ease, border-color 130ms ease;
}
.lg-switch-thumb {
  position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%;
  background: var(--lumiverse-text-dim, rgba(230, 230, 240, 0.65));
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
  transition: transform 140ms ease, background 130ms ease;
}
.lg-switch-input:checked + .lg-switch-track {
  background: var(--lumiverse-primary, #8c82ff);
  border-color: transparent;
}
.lg-switch-input:checked + .lg-switch-track .lg-switch-thumb {
  transform: translateX(16px);
  background: var(--lumiverse-primary-contrast, #fff);
}
.lg-switch-input:focus-visible + .lg-switch-track { outline: 2px solid var(--lumiverse-primary, #8c82ff); outline-offset: 2px; }
.lg-switch-input:disabled + .lg-switch-track { opacity: 0.55; }

.lg-route { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.lg-route[hidden] { display: none; }
.lg-pill {
  display: inline-flex; align-items: center; white-space: nowrap;
  padding: 2px 8px; border-radius: 999px; font-size: 10.5px; font-weight: 600;
  border: 1px solid var(--lumiverse-border, rgba(255, 255, 255, 0.1));
  color: var(--lumiverse-text-dim, rgba(230, 230, 240, 0.65));
  background: var(--lumiverse-fill-subtle, rgba(255, 255, 255, 0.035));
}
.lg-pill-target {
  color: var(--lumiverse-primary-contrast, #fff);
  background: var(--lumiverse-primary, #8c82ff);
  border-color: transparent;
}
.lg-arrow { color: var(--lumiverse-text-dim, rgba(230, 230, 240, 0.45)); font-size: 12px; }
.lg-status { color: var(--lumiverse-text-dim, rgba(230, 230, 240, 0.65)); font-size: 11.5px; line-height: 1.4; }
.lg-pop-error {
  padding: 8px 10px; border-radius: 9px; font-size: 11.5px;
  color: var(--lumiverse-danger, #f87171);
  background: color-mix(in srgb, var(--lumiverse-danger, #f87171) 10%, transparent);
  border: 1px solid color-mix(in srgb, var(--lumiverse-danger, #f87171) 24%, transparent);
}
.lg-pop-error[hidden] { display: none; }

.lg-field { display: flex; flex-direction: column; gap: 6px; }
.lg-field[hidden] { display: none; }
.lg-field-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
.lg-field-label {
  color: var(--lumiverse-text-dim, rgba(230, 230, 240, 0.55));
  font-size: 10px; font-weight: 700; letter-spacing: 0.055em; text-transform: uppercase;
}
.lg-field-meta { color: var(--lumiverse-text-dim, rgba(230, 230, 240, 0.5)); font-size: 10.5px; }
.lg-greetings {
  display: flex; flex-direction: column; gap: 6px;
  max-height: 208px; overflow-y: auto; padding-right: 2px;
}
.lg-greeting {
  display: flex; align-items: flex-start; gap: 10px; width: 100%; box-sizing: border-box;
  padding: 8px 10px; border-radius: 10px; border: 1px solid var(--lumiverse-border, rgba(255, 255, 255, 0.1));
  background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer;
  transition: border-color 120ms ease, background 120ms ease;
}
.lg-greeting:hover:not(:disabled) {
  border-color: var(--lumiverse-border-hover, rgba(255, 255, 255, 0.22));
  background: var(--lumiverse-fill, rgba(255, 255, 255, 0.05));
}
.lg-greeting[aria-pressed="true"] {
  border-color: var(--lumiverse-primary, #8c82ff);
  background: color-mix(in srgb, var(--lumiverse-primary, #8c82ff) 8%, transparent);
}
.lg-greeting:disabled { cursor: default; opacity: 0.62; }
.lg-greeting:focus-visible { outline: 2px solid var(--lumiverse-primary, #8c82ff); outline-offset: 1px; }
.lg-num {
  display: inline-flex; align-items: center; justify-content: center; flex: none;
  width: 22px; height: 22px; margin-top: 1px; border-radius: 7px;
  background: var(--lumiverse-fill, rgba(255, 255, 255, 0.06));
  color: var(--lumiverse-text-dim, rgba(230, 230, 240, 0.65));
  font-size: 10.5px; font-weight: 700;
}
.lg-greeting[aria-pressed="true"] .lg-num {
  background: var(--lumiverse-primary, #8c82ff);
  color: var(--lumiverse-primary-contrast, #fff);
}
.lg-greeting-main { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1; }
.lg-greeting-name { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; font-size: 11.5px; font-weight: 650; }
.lg-tag {
  display: inline-flex; align-items: center; padding: 1px 5px; border-radius: 4px;
  font-size: 9px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase;
  background: var(--lumiverse-fill, rgba(255, 255, 255, 0.07));
  color: var(--lumiverse-text-dim, rgba(230, 230, 240, 0.62));
}
.lg-tag-target {
  background: color-mix(in srgb, var(--lumiverse-primary, #8c82ff) 18%, transparent);
  color: var(--lumiverse-primary-text, var(--lumiverse-primary, #8c82ff));
}
.lg-greeting-preview {
  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2;
  overflow: hidden;
  color: var(--lumiverse-text-secondary, var(--lumiverse-text-dim, rgba(230, 230, 240, 0.72)));
  font-size: 10.5px; line-height: 1.35;
}

.lg-preview-wrap { display: flex; flex-direction: column; gap: 5px; }
.lg-preview-wrap[hidden] { display: none; }
.lg-preview-label {
  color: var(--lumiverse-text-dim, rgba(230, 230, 240, 0.55));
  font-size: 10px; font-weight: 700; letter-spacing: 0.055em; text-transform: uppercase;
}
.lg-preview {
  max-height: 150px; overflow: auto; padding: 9px 10px; border-radius: 10px;
  border: 1px solid var(--lumiverse-border, rgba(255, 255, 255, 0.09));
  background: var(--lumiverse-fill-subtle, rgba(255, 255, 255, 0.035));
  color: var(--lumiverse-text-secondary, var(--lumiverse-text-dim, rgba(230, 230, 240, 0.78)));
  font-size: 11.5px; line-height: 1.5; white-space: pre-wrap; word-break: break-word;
}
.lg-preview[hidden] { display: none; }

.lg-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.lg-actions[hidden] { display: none; }
.lg-footer {
  position: sticky; bottom: -14px; z-index: 2;
  display: flex; flex-direction: column; gap: 8px;
  margin: 0 -14px -14px; padding: 10px 14px 14px;
  border-radius: 0 0 14px 14px;
  border-top: 1px solid var(--lumiverse-border, rgba(255, 255, 255, 0.08));
  background: var(--lumiverse-bg-elevated, rgba(35, 30, 48, 0.97));
}
.lg-footer[hidden] { display: none; }
.lg-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  height: 32px; padding: 0 12px; border-radius: 9px; box-sizing: border-box;
  border: 1px solid transparent; font: inherit; font-size: 12px; font-weight: 600;
  cursor: pointer; white-space: nowrap;
  transition: background 120ms ease, border-color 120ms ease, opacity 120ms ease;
}
.lg-btn:disabled { opacity: 0.42; cursor: default; }
.lg-primary {
  flex: 1 1 auto;
  background: var(--lumiverse-primary, #8c82ff);
  color: var(--lumiverse-primary-contrast, #fff);
}
.lg-primary:hover:not(:disabled) { background: var(--lumiverse-primary-hover, #9b91ff); }
.lg-secondary {
  background: transparent; color: var(--lumiverse-text, rgba(230, 230, 240, 0.92));
  border-color: var(--lumiverse-border, rgba(255, 255, 255, 0.15));
}
.lg-secondary:hover:not(:disabled) { background: var(--lumiverse-fill, rgba(255, 255, 255, 0.06)); }
.lg-btn:focus-visible { outline: 2px solid var(--lumiverse-primary, #8c82ff); outline-offset: 1px; }
.lg-hint { color: var(--lumiverse-text-dim, rgba(230, 230, 240, 0.52)); font-size: 10.5px; line-height: 1.4; }
.lg-hint[hidden] { display: none; }

@media (max-width: 600px) {
  .lg-action { width: 28px; }
  .lg-pop { padding: 12px; gap: 10px; }
}
@media (prefers-reduced-motion: reduce) {
  .lg-pop { animation: none; }
  .lg-switch-track, .lg-switch-thumb, .lg-greeting, .lg-btn { transition: none; }
}
`

function excerpt(text: string, length: number): string {
  const flat = String(text ?? '').replace(/\s+/g, ' ').trim()
  return flat.length > length ? `${flat.slice(0, Math.max(0, length - 1))}…` : flat
}

function greetingName(index: number): string {
  return `Greeting ${index + 1}`
}

interface GuidanceState {
  chatId: string
  characterId: string | null
  characterName: string | null
  group: boolean
  greetings: Array<{ index: number; text: string }>
  currentIndex: number | null
  targetIndex: number | null
  enabled: boolean
  busy: boolean
  error: string | null
  disabledReason: string | null
}

export function setupGuidance(ctx: any): { dispose: () => void } {
  const noop = { dispose: (): void => {} }
  if (!ctx || typeof document === 'undefined') return noop

  const removeStyle = typeof ctx.dom?.addStyle === 'function' ? ctx.dom.addStyle(STYLE) : null

  let root: Element | null = null
  try {
    root = ctx.ui.mount('chat_actions')
  } catch (err) {
    try { console.warn('[guidance] could not mount the composer action:', err) } catch { /* ignore */ }
  }
  if (!root) {
    try { removeStyle?.() } catch { /* ignore */ }
    return noop
  }

  // The host slot is display:contents; do the same so the button is a direct
  // flex item in the native action bar.
  try { (root as HTMLElement).style.display = 'contents' } catch { /* ignore */ }

  function span(className: string, text?: string): HTMLSpanElement {
    const el = document.createElement('span')
    el.className = className
    if (text !== undefined) el.textContent = text
    return el
  }
  function div(className: string, text?: string): HTMLDivElement {
    const el = document.createElement('div')
    el.className = className
    if (text !== undefined) el.textContent = text
    return el
  }

  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'lg-action'
  button.title = 'Guidance'
  button.setAttribute('aria-label', 'Guidance')
  button.setAttribute('aria-haspopup', 'dialog')
  button.setAttribute('aria-expanded', 'false')
  button.innerHTML = `${FLAG_ICON}<span class="lg-badge" hidden></span>`
  const badge = button.querySelector('.lg-badge') as HTMLElement
  root.appendChild(button)

  const pop = document.createElement('div')
  pop.className = 'lg-pop'
  pop.hidden = true
  pop.setAttribute('role', 'dialog')
  pop.setAttribute('aria-label', 'Guidance')

  // ── Header ────────────────────────────────────────────────────────────────
  const head = div('lg-pop-head')
  const heading = div('lg-pop-heading')
  const iconBox = span('lg-pop-icon')
  iconBox.innerHTML = FLAG_ICON
  const headingCopy = div('lg-pop-heading-copy')
  const titleEl = div('lg-pop-title', 'Guidance')
  const subtitleEl = div('lg-pop-sub', 'Steer the current beat toward a future greeting.')
  headingCopy.append(titleEl, subtitleEl)
  heading.append(iconBox, headingCopy)
  const closeButton = document.createElement('button')
  closeButton.type = 'button'
  closeButton.className = 'lg-close'
  closeButton.setAttribute('aria-label', 'Close Guidance')
  closeButton.title = 'Close'
  closeButton.textContent = '\u00d7'
  head.append(heading, closeButton)

  // ── Opt-in switch ────────────────────────────────────────────────────────
  const switchRow = div('lg-switch-row')
  const switchCopy = div('lg-switch-copy')
  const switchTitle = span('lg-switch-title', 'Guide each reply')
  const switchSub = span('lg-switch-sub', 'Steers every reply toward the target until you Summon.')
  switchCopy.append(switchTitle, switchSub)
  const switchLabel = document.createElement('label')
  switchLabel.className = 'lg-switch'
  const switchInput = document.createElement('input')
  switchInput.type = 'checkbox'
  switchInput.className = 'lg-switch-input'
  switchInput.setAttribute('aria-label', 'Guide each reply')
  const switchTrack = span('lg-switch-track')
  switchTrack.appendChild(span('lg-switch-thumb'))
  switchLabel.append(switchInput, switchTrack)
  switchRow.append(switchCopy, switchLabel)

  // ── Route + status ────────────────────────────────────────────────────────
  const routeLine = div('lg-route')
  const status = div('lg-status')
  const errorLine = div('lg-pop-error')
  errorLine.hidden = true

  // ── Target list ───────────────────────────────────────────────────────────
  const field = div('lg-field')
  const fieldHead = div('lg-field-head')
  const fieldLabel = span('lg-field-label', 'Target greeting')
  const fieldMeta = span('lg-field-meta')
  fieldHead.append(fieldLabel, fieldMeta)
  const greetingList = div('lg-greetings')
  field.append(fieldHead, greetingList)

  // ── Preview ───────────────────────────────────────────────────────────────
  const previewWrap = div('lg-preview-wrap')
  const previewLabel = div('lg-preview-label', 'Upcoming scene')
  const preview = div('lg-preview')
  previewWrap.append(previewLabel, preview)

  // ── Actions ───────────────────────────────────────────────────────────────
  const actions = div('lg-actions')
  const summonButton = document.createElement('button')
  summonButton.type = 'button'
  summonButton.className = 'lg-btn lg-primary'
  summonButton.textContent = 'Summon next turn'
  const skipButton = document.createElement('button')
  skipButton.type = 'button'
  skipButton.className = 'lg-btn lg-secondary'
  skipButton.textContent = 'Skip target'
  actions.append(summonButton, skipButton)

  const hint = div('lg-hint', 'Summon rewrites the target greeting into the next assistant turn. Skip moves the target without adding a message.')

  const footer = div('lg-footer')
  footer.append(actions, hint)

  pop.append(head, switchRow, routeLine, status, errorLine, field, previewWrap, footer)

  let open = false
  let chatId: string | null = null
  let characterId: string | null = null
  let state: GuidanceState | null = null
  let loading = false
  let actionError = ''
  let disposed = false

  function activeInfo(): { chatId: string | null; characterId: string | null } {
    try {
      const active = ctx.state?.get?.('chat.active')
      if (active && typeof active.chatId === 'string' && active.chatId) {
        return {
          chatId: active.chatId,
          characterId: typeof active.characterId === 'string' && active.characterId ? active.characterId : null,
        }
      }
    } catch { /* optional selector */ }
    try {
      const chat = typeof ctx.getActiveChat === 'function' ? ctx.getActiveChat() : null
      if (chat && typeof chat.chatId === 'string' && chat.chatId) {
        return {
          chatId: chat.chatId,
          characterId: typeof chat.characterId === 'string' && chat.characterId ? chat.characterId : null,
        }
      }
    } catch { /* optional helper */ }
    return { chatId: null, characterId: null }
  }

  function currentState(): GuidanceState | null {
    return state && chatId && state.chatId === chatId ? state : null
  }

  function targetGreeting(): { index: number; text: string } | null {
    const current = currentState()
    if (!current || current.targetIndex == null) return null
    return current.greetings.find((g) => g.index === current.targetIndex) ?? null
  }

  function targetPosition(): number {
    const current = currentState()
    if (!current || current.targetIndex == null) return 0
    const at = current.greetings.findIndex((g) => g.index === current.targetIndex)
    return at >= 0 ? at + 1 : 0
  }

  function placePopover(): void {
    if (!open) return
    const rect = button.getBoundingClientRect()
    const width = Math.max(260, Math.min(410, window.innerWidth - 16))
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))
    const spaceAbove = rect.top - 12
    pop.style.width = `${width}px`
    pop.style.left = `${left}px`
    pop.style.bottom = `${Math.max(8, window.innerHeight - rect.top + 8)}px`
    pop.style.maxHeight = `${Math.max(200, Math.min(720, spaceAbove))}px`
  }

  function renderRoute(current: GuidanceState | null, target: { index: number } | null): void {
    routeLine.replaceChildren()
    if (!current || current.currentIndex == null) {
      routeLine.hidden = true
      return
    }
    routeLine.hidden = false
    const from = span('lg-pill', `Current · ${greetingName(current.currentIndex)}`)
    const arrow = span('lg-arrow', '\u2192')
    const to = target
      ? span('lg-pill lg-pill-target', `Target · ${greetingName(target.index)}`)
      : span('lg-pill', 'Final greeting')
    routeLine.append(from, arrow, to)
  }

  function renderPopover(): void {
    if (!open) return
    const current = currentState()
    const target = current ? targetGreeting() : null
    const blocked = !current || current.busy || !!current.error || !!current.disabledReason || current.group
    const canEdit = !!current && !blocked

    switchRow.hidden = !current || current.group || !!current.error
    switchRow.dataset.on = current?.enabled ? 'true' : 'false'
    switchInput.checked = current?.enabled === true
    switchInput.disabled = !current || current.busy || !!current.error || !!current.disabledReason || current.group

    renderRoute(current, target)

    if (!chatId) {
      status.textContent = 'No chat is open.'
    } else if (!current) {
      status.textContent = loading ? 'Loading…' : 'No guidance state yet.'
    } else if (current.group) {
      status.textContent = current.disabledReason || 'Guidance works in solo chats only.'
    } else if (current.error) {
      status.textContent = current.error
    } else if (current.busy) {
      status.textContent = 'Rewriting the target greeting into the next turn…'
    } else if (!current.enabled) {
      status.textContent = target
        ? 'Guidance is off. Replies are not steered; Summon still works.'
        : 'Guidance is off. There is no upcoming greeting to steer toward.'
    } else if (!target) {
      status.textContent = 'No upcoming greeting. The story is on its own from here.'
    } else {
      status.textContent = `Heading toward ${greetingName(target.index)} (${targetPosition()} of ${current.greetings.length}).`
      if (current.characterName) status.textContent += ` Character: ${current.characterName}.`
    }

    actionError = actionError || ''
    errorLine.hidden = !actionError
    errorLine.textContent = actionError

    const showField = !!current && !current.group && !current.error
    field.hidden = !showField
    previewWrap.hidden = !showField || !target
    footer.hidden = !showField

    // Target list. Rebuilt only from state; clicks are delegated below.
    greetingList.replaceChildren()
    if (showField && current) {
      for (const greeting of current.greetings) {
        const isCurrent = greeting.index === current.currentIndex
        const isTarget = greeting.index === current.targetIndex
        const row = document.createElement('button')
        row.type = 'button'
        row.className = 'lg-greeting'
        row.dataset.index = String(greeting.index)
        row.setAttribute('aria-pressed', isTarget ? 'true' : 'false')
        row.disabled = !canEdit || isCurrent || isTarget
        row.title = isCurrent
          ? 'The greeting the story is already in'
          : isTarget ? 'Aim here' : 'Aim the next guidance at this greeting'
        row.append(
          span('lg-num', String(greeting.index + 1)),
          (() => {
            const main = div('lg-greeting-main')
            const name = div('lg-greeting-name')
            name.append(span('', greetingName(greeting.index)))
            if (isCurrent) name.appendChild(span('lg-tag', 'Current'))
            if (isTarget) name.appendChild(span('lg-tag lg-tag-target', 'Target'))
            main.append(name, span('lg-greeting-preview', excerpt(greeting.text, 150)))
            return main
          })(),
        )
        greetingList.appendChild(row)
      }
    }

    fieldMeta.textContent = current?.characterName
      ? current.characterName
      : current && current.greetings.length > 0
        ? `${current.greetings.length} greeting${current.greetings.length === 1 ? '' : 's'}`
        : ''

    preview.hidden = !target
    preview.textContent = target ? target.text : ''

    const busy = !!current?.busy
    summonButton.disabled = !canEdit || !target
    skipButton.disabled = !canEdit || !target
    summonButton.textContent = busy ? 'Summoning…' : 'Summon next turn'
  }

  function renderButton(): void {
    const current = currentState()
    const enabled = current?.enabled === true
    const position = current && current.targetIndex != null ? targetPosition() : 0
    button.dataset.enabled = enabled ? 'true' : 'false'
    if (current?.busy) {
      badge.hidden = false
      badge.textContent = '…'
    } else if (enabled && position > 0 && !current?.group && !current?.error) {
      badge.hidden = false
      badge.textContent = String(position)
    } else {
      badge.hidden = true
      badge.textContent = ''
    }
    if (current?.busy) {
      button.title = 'Guidance — summoning a greeting…'
    } else if (current && !enabled) {
      button.title = 'Guidance (off) — open to turn guidance on or summon a greeting'
    } else if (current && position > 0) {
      button.title = `Guidance (on) — heading toward ${greetingName(current.targetIndex)}`
    } else {
      button.title = 'Guidance — steer toward a greeting'
    }
    button.setAttribute('aria-label', button.title)
    button.hidden = !chatId
  }

  function send(message: Record<string, unknown>): void {
    try { ctx.sendToBackend(message) } catch { /* host may be gone */ }
  }

  function requestState(): void {
    if (!chatId) return
    loading = !state || state.chatId !== chatId
    renderPopover()
    send({ type: 'guidance:get', chatId })
  }

  /**
   * Hand the backend the active character's greetings. The frontend can read
   * the character through the host's session API, so the extension does not
   * need the broad backend `characters` permission for ordinary use.
   */
  async function pushCharacter(info: { chatId: string | null; characterId: string | null }): Promise<void> {
    if (!info.chatId || !info.characterId) return
    if (typeof ctx.characters?.get !== 'function') return
    try {
      const character: any = await ctx.characters.get(info.characterId)
      if (disposed || chatId !== info.chatId || characterId !== info.characterId) return
      if (!character || typeof character !== 'object') return
      send({
        type: 'guidance:character',
        chatId: info.chatId,
        characterId: info.characterId,
        character: {
          name: character.name,
          first_mes: character.first_mes,
          alternate_greetings: character.alternate_greetings,
        },
      })
    } catch { /* backend may still hold a characters grant as a fallback */ }
  }

  function openPopover(): void {
    if (!chatId || open) return
    // Keep the popover out of the document until it is opened: the composer
    // action is always mounted, but this card's 35 nodes are dead weight on
    // every page until someone asks for it.
    if (!pop.isConnected) document.body.appendChild(pop)
    open = true
    pop.hidden = false
    button.setAttribute('aria-expanded', 'true')
    placePopover()
    loading = !state || state.chatId !== chatId
    renderPopover()
    const info = { chatId, characterId }
    void (async () => {
      await pushCharacter(info)
      if (disposed || !open || chatId !== info.chatId) return
      requestState()
    })()
  }

  function closePopover(): void {
    if (!open) return
    open = false
    pop.hidden = true
    button.setAttribute('aria-expanded', 'false')
  }

  function syncActive(info: { chatId: string | null; characterId: string | null }): void {
    if (info.chatId === chatId && info.characterId === characterId) return
    const chatChanged = info.chatId !== chatId
    chatId = info.chatId
    characterId = info.characterId
    state = null
    actionError = ''
    loading = false
    if (chatChanged) closePopover()
    renderButton()
    if (!chatId) return
    void (async () => {
      await pushCharacter(info)
      if (disposed || chatId !== info.chatId) return
      requestState()
    })()
  }

  function refreshActive(): void {
    syncActive(activeInfo())
  }

  function onDocumentPointerDown(event: Event): void {
    if (!open) return
    const node = event.target as Node | null
    if (node && (pop.contains(node) || button.contains(node))) return
    closePopover()
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && open) {
      closePopover()
      try { button.focus() } catch { /* ignore */ }
    }
  }

  function onResize(): void { placePopover() }

  button.addEventListener('click', () => {
    if (open) closePopover()
    else openPopover()
  })

  closeButton.addEventListener('click', () => {
    closePopover()
    try { button.focus() } catch { /* ignore */ }
  })

  switchInput.addEventListener('change', () => {
    const current = currentState()
    if (!chatId || !current || current.busy) return
    const enabled = switchInput.checked
    actionError = ''
    state = { ...current, enabled }
    renderButton()
    renderPopover()
    placePopover()
    send({ type: 'guidance:set-enabled', chatId, enabled })
  })

  greetingList.addEventListener('click', (event) => {
    const row = (event.target as Element | null)?.closest?.('button.lg-greeting') as HTMLButtonElement | null
    const current = currentState()
    if (!row || row.disabled || !current || !chatId || current.busy) return
    const targetIndex = Number(row.dataset.index)
    if (!Number.isFinite(targetIndex)) return
    actionError = ''
    state = { ...current, targetIndex }
    renderButton()
    renderPopover()
    placePopover()
    send({ type: 'guidance:set-target', chatId, targetIndex })
  })

  summonButton.addEventListener('click', () => {
    const current = currentState()
    if (!chatId || !current || current.targetIndex == null || current.busy) return
    actionError = ''
    renderPopover()
    send({ type: 'guidance:summon', chatId })
  })

  skipButton.addEventListener('click', () => {
    const current = currentState()
    if (!chatId || !current || current.targetIndex == null || current.busy) return
    actionError = ''
    renderPopover()
    send({ type: 'guidance:skip', chatId })
  })

  document.addEventListener('pointerdown', onDocumentPointerDown, true)
  document.addEventListener('keydown', onKeyDown, true)
  window.addEventListener('resize', onResize)

  const unsubscribeBackend = typeof ctx.onBackendMessage === 'function'
    ? ctx.onBackendMessage((payload: any) => {
      if (!payload || typeof payload !== 'object' || disposed) return
      if (payload.type === 'guidance:state') {
        if (typeof payload.chatId !== 'string' || payload.chatId !== chatId || !chatId) return
        state = payload as GuidanceState
        loading = false
        renderButton()
        renderPopover()
        placePopover()
        return
      }
      if (payload.type === 'guidance:error') {
        if (typeof payload.chatId === 'string' && payload.chatId !== chatId) return
        actionError = typeof payload.message === 'string' ? payload.message : 'Guidance failed.'
        renderPopover()
        placePopover()
      }
    })
    : null

  let unsubscribeChat: (() => void) | null = null
  try {
    if (typeof ctx.state?.subscribe === 'function') {
      unsubscribeChat = ctx.state.subscribe('chat.active', () => { refreshActive() })
    }
  } catch { /* optional surface */ }

  refreshActive()

  return {
    dispose(): void {
      disposed = true
      try { unsubscribeBackend?.() } catch { /* ignore */ }
      try { unsubscribeChat?.() } catch { /* ignore */ }
      document.removeEventListener('pointerdown', onDocumentPointerDown, true)
      document.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('resize', onResize)
      try { button.remove() } catch { /* ignore */ }
      try { pop.remove() } catch { /* ignore */ }
      try { removeStyle?.() } catch { /* ignore */ }
    },
  }
}
