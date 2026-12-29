import { describe, expect, test } from 'bun:test'
import {
  CALL_END,
  CALL_START,
  DeferFrontendsPatchError,
  MODULE_END,
  MODULE_START,
  applyDeferFrontendsPatch,
  inspectDeferFrontendsPatch,
  stripDeferFrontendsPatch,
} from '../src/defer-frontends-patch'

const FIXTURE = [
  "import { compareFrontendHydrationPriority } from '@/lib/spindle/frontend-startup-priority'",
  '',
  'const FRONTEND_HYDRATION_CONCURRENCY = 4',
  'const SPINDLE_LIST_RETRY_ATTEMPTS = 5',
  '',
  'async function loadExtensions() {',
  '  await new Promise<void>((resolveHydration) => {',
  '    const hydrateExtension = async (ext: typeof extensions[number]) => {',
  '      if (!isCurrent()) return',
  '      const status = get().extensionOperationStatus',
  '      if (ext.enabled && ext.has_frontend) {',
  '        await spindleApi.getManifest(ext.id)',
  '      }',
  '    }',
  '    void hydrateExtension',
  '  })',
  '}',
  '',
].join('\n')

describe('defer-frontends patch text', () => {
  test('apply inserts both marker blocks and strip restores the file byte-for-byte', () => {
    const result = applyDeferFrontendsPatch(FIXTURE)
    expect(result.changed).toBe(true)
    expect(result.source).toContain(MODULE_START)
    expect(result.source).toContain(MODULE_END)
    expect(result.source).toContain(CALL_START)
    expect(result.source).toContain(CALL_END)
    expect(result.source).toContain('const LOCAL_MODS_DEFER_FRONTEND_MS = 3000')
    expect(result.source).toContain("new Set(['canvas', 'local_mods', 'lumiverse_suite'])")
    expect(result.source).toContain('if (ext.enabled && ext.has_frontend) {')
    expect(result.source).toContain("console.info(`[local-mods:defer-frontends] deferring \"${identifier}\"")
    expect(inspectDeferFrontendsPatch(result.source)).toEqual({
      moduleBlock: true, callBlock: true, complete: true, partial: false,
    })
    expect(stripDeferFrontendsPatch(result.source).source).toBe(FIXTURE)
  })

  test('is idempotent and repairs a partially-written patch', () => {
    const once = applyDeferFrontendsPatch(FIXTURE)
    const twice = applyDeferFrontendsPatch(once.source)
    expect(twice.changed).toBe(false)
    expect(twice.alreadyApplied).toBe(true)
    expect(twice.source).toBe(once.source)

    const partial = once.source.replace(new RegExp(`^[ \\t]*${CALL_START.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^\\n]*\\n[\\s\\S]*?^[ \\t]*${CALL_END.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^\\n]*\\n`, 'm'), '')
    expect(inspectDeferFrontendsPatch(partial).partial).toBe(true)
    const repaired = applyDeferFrontendsPatch(partial)
    expect(repaired.hadPartial).toBe(true)
    expect(inspectDeferFrontendsPatch(repaired.source).complete).toBe(true)
    expect(stripDeferFrontendsPatch(repaired.source).source).toBe(FIXTURE)
  })

  test('keeps CRLF files CRLF', () => {
    const crlf = FIXTURE.replace(/\n/g, '\r\n')
    const result = applyDeferFrontendsPatch(crlf)
    expect(result.source).toContain(`${MODULE_START}\r\n`)
    expect(result.source).not.toContain(`${MODULE_START}\n//`)
    expect(stripDeferFrontendsPatch(result.source).source).toBe(crlf)
  })

  test('fails with an actionable code when an upstream anchor moved', () => {
    let err: unknown
    try {
      applyDeferFrontendsPatch(FIXTURE.replace('const FRONTEND_HYDRATION_CONCURRENCY = 4', 'const FRONTEND_HYDRATION_CONCURRENCY = 8'))
    } catch (caught) { err = caught }
    expect(err).toBeInstanceOf(DeferFrontendsPatchError)
    expect((err as DeferFrontendsPatchError).code).toBe('MODULE_ANCHOR_NOT_FOUND')

    let callErr: unknown
    try {
      applyDeferFrontendsPatch(FIXTURE.replace('const hydrateExtension = async (ext: typeof extensions[number]) => {', 'const hydrateExtension = async (ext: ExtensionInfo) => {'))
    } catch (caught) { callErr = caught }
    expect(callErr).toBeInstanceOf(DeferFrontendsPatchError)
    expect((callErr as DeferFrontendsPatchError).code).toBe('CALL_ANCHOR_NOT_FOUND')
  })

  test('refuses a half-written patch block instead of guessing', () => {
    const half = FIXTURE.replace('const FRONTEND_HYDRATION_CONCURRENCY = 4', `const FRONTEND_HYDRATION_CONCURRENCY = 4\n${MODULE_START}\nconst x = 1`)
    expect(() => stripDeferFrontendsPatch(half)).toThrow('has no matching')
  })
})
