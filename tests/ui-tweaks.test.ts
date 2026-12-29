import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import {
  UI_TWEAKS_STYLE,
  applyAudioMode,
  applyRouletteMode,
  installUiTweaks,
  readAudioMode,
  readRouletteMode,
  writeAudioMode,
  writeRouletteMode,
} from '../src/ui-tweaks'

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

describe('ui tweaks', () => {
  test('hides the roulette button by default and injects the scoped selector', () => {
    const styles: string[] = []
    const dispose = installUiTweaks({ dom: { addStyle: (css: string) => { styles.push(css); return () => {} } } })
    expect(styles).toEqual([UI_TWEAKS_STYLE])
    expect(UI_TWEAKS_STYLE).toContain('.connections-stack button:has(> svg.lucide-shuffle)')
    expect(UI_TWEAKS_STYLE).toContain('.connections-stack > section:nth-last-of-type(-n+2)')
    expect(document.documentElement.getAttribute('data-local-mods-roulette')).toBe('hidden')
    expect(document.documentElement.getAttribute('data-local-mods-audio')).toBe('hidden')
    expect(readRouletteMode()).toBe('hidden')
    expect(readAudioMode()).toBe('hidden')
    dispose()
    expect(document.documentElement.hasAttribute('data-local-mods-roulette')).toBe(false)
    expect(document.documentElement.hasAttribute('data-local-mods-audio')).toBe(false)
  })

  test('persists shown and restores it on the next install', () => {
    writeRouletteMode('shown')
    expect(localStorage.getItem('local_mods.roulette')).toBe('shown')
    expect(document.documentElement.hasAttribute('data-local-mods-roulette')).toBe(false)

    installUiTweaks({ dom: { addStyle: () => () => {} } })
    expect(document.documentElement.hasAttribute('data-local-mods-roulette')).toBe(false)
    expect(readRouletteMode()).toBe('shown')
  })

  test('applyRouletteMode toggles only the root attribute', () => {
    applyRouletteMode('hidden')
    expect(document.documentElement.getAttribute('data-local-mods-roulette')).toBe('hidden')
    applyRouletteMode('shown')
    expect(document.documentElement.hasAttribute('data-local-mods-roulette')).toBe(false)
  })

  test('persists the speech sections toggle independently', () => {
    writeAudioMode('shown')
    expect(localStorage.getItem('local_mods.audio')).toBe('shown')
    expect(readAudioMode()).toBe('shown')
    expect(document.documentElement.hasAttribute('data-local-mods-audio')).toBe(false)

    applyAudioMode('hidden')
    expect(document.documentElement.getAttribute('data-local-mods-audio')).toBe('hidden')
    writeAudioMode('hidden')
    expect(readAudioMode()).toBe('hidden')
  })
})
