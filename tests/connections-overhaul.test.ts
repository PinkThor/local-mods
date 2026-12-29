import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import {
  CONNECTIONS_OVERHAUL_STYLE,
  installConnectionsOverhaul,
  readConnectionsMode,
  writeConnectionsMode,
} from '../src/connections-overhaul'

let dom: JSDOM

const markup = `
<div class="connections-stack">
  <div class="_searchField_x"><input type="search" aria-label="Search connections"></div>
  <div class="_manager_x">
    <div data-component="ConnectionItem"><div class="_itemRow_x">Main connection</div></div>
  </div>
  <section><h3>Decision models</h3><div class="_manager_y"><div role="status">No Decision connections yet.</div></div></section>
  <section><h3>Embedding Models</h3><div class="_manager_y"><div class="_itemRow_x">Embedding</div></div></section>
  <section><h3>Image Generation</h3><div class="_manager_y"><div class="_itemRow_x">Image</div></div></section>
  <section><h3>Speech-to-Text</h3><div class="_manager_y"></div></section>
  <section><h3>Text-to-Speech</h3><div class="_manager_y"></div></section>
</div>
`

beforeEach(() => {
  dom = new JSDOM(`<!doctype html><html><head></head><body>${markup}</body></html>`, {
    url: 'http://localhost:7860/',
  })
  ;(globalThis as any).window = dom.window
  ;(globalThis as any).document = dom.window.document
  ;(globalThis as any).HTMLElement = dom.window.HTMLElement
  ;(globalThis as any).Element = dom.window.Element
  ;(globalThis as any).MutationObserver = dom.window.MutationObserver
  ;(globalThis as any).localStorage = dom.window.localStorage
})

afterEach(() => {
  dom.window.close()
  for (const key of ['window', 'document', 'HTMLElement', 'Element', 'MutationObserver', 'localStorage']) {
    delete (globalThis as any)[key]
  }
})

describe('connections overhaul', () => {
  test('tags the panel and collapses secondary sections', () => {
    const root = document.querySelector('.connections-stack') as HTMLElement
    const styles: string[] = []
    const dispose = installConnectionsOverhaul({
      dom: { addStyle: (css: string) => { styles.push(css); return () => {} } },
    })
    expect(styles).toEqual([CONNECTIONS_OVERHAUL_STYLE])
    expect(CONNECTIONS_OVERHAUL_STYLE).toContain('[class*="_form_"] [class*="_formActions_"]')
    expect(CONNECTIONS_OVERHAUL_STYLE).toContain('position: sticky')
    expect(document.documentElement.getAttribute('data-local-mods-connections')).toBe('overhaul')
    expect(root.querySelector('[data-lm-conn-search="true"]')).not.toBeNull()
    expect(root.querySelector('[data-lm-conn-primary="true"]')).not.toBeNull()

    const sections = Array.from(root.querySelectorAll('section'))
    expect(sections.map((s) => s.getAttribute('data-lm-conn-section'))).toEqual([
      'decision', 'embeddings', 'image', 'speech-to-text', 'text-to-speech',
    ])
    expect(sections[0].getAttribute('data-lm-empty')).toBe('true')
    expect(sections[1].getAttribute('data-lm-empty')).toBe('false')
    expect(sections[1].getAttribute('data-lm-collapsed')).toBe('true')
    const heading = sections[1].querySelector('h3') as HTMLElement
    expect(heading.getAttribute('role')).toBe('button')
    expect(heading.getAttribute('aria-expanded')).toBe('false')
    expect(heading.getAttribute('data-lm-conn-count')).toBe('1')
    dispose()
  })

  test('clicking a section heading toggles it and remembers the choice', () => {
    const dispose = installConnectionsOverhaul({ dom: { addStyle: () => () => {} } })
    const section = document.querySelectorAll('section')[1]
    const heading = section.querySelector('h3') as HTMLElement
    heading.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    expect(section.getAttribute('data-lm-collapsed')).toBe('false')
    expect(heading.getAttribute('aria-expanded')).toBe('true')
    expect(JSON.parse(localStorage.getItem('local_mods.connections.open') || '{}')).toEqual({ embeddings: true })

    heading.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    expect(section.getAttribute('data-lm-collapsed')).toBe('true')
    expect(heading.getAttribute('aria-expanded')).toBe('false')
    dispose()
  })

  test('default mode removes the override and the interactive heading semantics', () => {
    writeConnectionsMode('default')
    expect(readConnectionsMode()).toBe('default')
    const dispose = installConnectionsOverhaul({ dom: { addStyle: () => () => {} } })
    expect(document.documentElement.hasAttribute('data-local-mods-connections')).toBe(false)
    const heading = document.querySelector('section h3') as HTMLElement
    expect(heading.hasAttribute('role')).toBe(false)
    expect(heading.hasAttribute('tabindex')).toBe(false)
    dispose()
  })
})
