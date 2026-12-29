import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import {
  CARD_ART_STYLE,
  applyCardArt,
  installCardArt,
  readCardArtMode,
  writeCardArtMode,
} from '../src/card-art'

let dom: JSDOM

beforeEach(() => {
  dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'http://localhost:7860/',
  })
  ;(globalThis as any).document = dom.window.document
  ;(globalThis as any).localStorage = dom.window.localStorage
})

afterEach(() => {
  dom.window.close()
  delete (globalThis as any).document
  delete (globalThis as any).localStorage
})

describe('card art veil', () => {
  test('installs the CSS and defaults to blurred', () => {
    const styles: string[] = []
    const dispose = installCardArt({ dom: { addStyle: (css: string) => { styles.push(css); return () => {} } } })
    expect(styles).toEqual([CARD_ART_STYLE])
    expect(CARD_ART_STYLE).toContain('[data-spindle-mount="landing_recent_chats"] img')
    expect(document.documentElement.getAttribute('data-local-mods-cardart')).toBe('blur')
    expect(readCardArtMode()).toBe('blur')
    dispose()
    expect(document.documentElement.hasAttribute('data-local-mods-cardart')).toBe(false)
  })

  test('persists shown and restores it on the next install', () => {
    writeCardArtMode('shown')
    expect(localStorage.getItem('local_mods.cardart')).toBe('shown')
    expect(document.documentElement.hasAttribute('data-local-mods-cardart')).toBe(false)

    installCardArt({ dom: { addStyle: () => () => {} } })
    expect(document.documentElement.hasAttribute('data-local-mods-cardart')).toBe(false)
    expect(readCardArtMode()).toBe('shown')
  })

  test('applyCardArt toggles only the root attribute', () => {
    applyCardArt('blur')
    expect(document.documentElement.getAttribute('data-local-mods-cardart')).toBe('blur')
    applyCardArt('shown')
    expect(document.documentElement.hasAttribute('data-local-mods-cardart')).toBe(false)
  })
})
