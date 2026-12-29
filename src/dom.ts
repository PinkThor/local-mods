/**
 * Minimal DOM helpers shared by the local_mods panels.
 *
 * The extension UI is plain DOM (no React): the host mounts a real element per
 * drawer tab and these helpers only own that subtree.
 */

export type Child = Node | string | null | undefined | false

/** Tiny hyperscript. Props: class/text/title/type/value/html/on* /attrs. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Record<string, any> | null = null,
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag)
  if (props) {
    for (const [key, value] of Object.entries(props)) {
      if (value === null || value === undefined || value === false) continue
      if (key === 'class') el.className = String(value)
      else if (key === 'text') el.textContent = String(value)
      else if (key === 'html') el.innerHTML = String(value)
      else if (key.startsWith('on') && typeof value === 'function') {
        el.addEventListener(key.slice(2).toLowerCase(), value as EventListener)
      } else if (key === 'value' && (el as any).value !== undefined) {
        ;(el as any).value = value
      } else if (key === 'checked' && (el as any).checked !== undefined) {
        ;(el as any).checked = Boolean(value)
      } else {
        el.setAttribute(key, String(value))
      }
    }
  }
  append(el, children)
  return el
}

export function append(parent: Element, children: Child[]): void {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue
    parent.append(typeof child === 'string' ? document.createTextNode(child) : child)
  }
}

export function clear(el: Element): void {
  while (el.firstChild) el.removeChild(el.firstChild)
}
