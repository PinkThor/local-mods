/**
 * Text-level definition of the host boot-speed patch.
 *
 * The extension backend cannot edit host source (fs is blocked); the native
 * runner applies these exact marker blocks to `frontend/src/store/slices/spindle.ts`
 * and rebuilds the frontend. Keeping the patch text here (and pure, with no
 * Node imports) lets both the runner and the tests agree on one definition.
 *
 * The patch only INSERTS lines. Every inserted block is wrapped in stable
 * `// [local-mods:defer-frontends:v1:...]` markers, so deactivation removes the
 * blocks without touching upstream code and re-application after an update can
 * locate the same insertion points by context instead of line numbers.
 */
export const DEFER_FRONTENDS_PATCH_VERSION = 'v1'
export const DEFER_FRONTENDS_LOG_PREFIX = '[local-mods:defer-frontends]'
export const MODULE_START = '// [local-mods:defer-frontends:v1:start]'
export const MODULE_END = '// [local-mods:defer-frontends:v1:end]'
export const CALL_START = '// [local-mods:defer-frontends:v1:call:start]'
export const CALL_END = '// [local-mods:defer-frontends:v1:call:end]'

const MODULE_LINES = [
  MODULE_START,
  '// Local Mods boot-speed patch: keep the shell frontends eager and hold the',
  '// other extension frontends back briefly so the first paint and first',
  '// interaction stay smooth. Canvas must stay eager (it owns the drawer shell);',
  '// Local Mods stays eager so its lazy panels and observers are active.',
  '// Deactivate from the Local Mods tab to restore stock boot order. Reapply',
  '// after a staging update resets frontend/src.',
  'const LOCAL_MODS_DEFER_FRONTEND_MS = 3000',
  "const LOCAL_MODS_EAGER_FRONTENDS = new Set(['canvas', 'local_mods', 'lumiverse_suite'])",
  'const localModsDeferBootFrontend = async (identifier: string): Promise<void> => {',
  '  if (LOCAL_MODS_EAGER_FRONTENDS.has(identifier)) return',
  '  console.info(`[local-mods:defer-frontends] deferring "${identifier}" for ${LOCAL_MODS_DEFER_FRONTEND_MS}ms during boot`)',
  '  await new Promise<void>((resolve) => setTimeout(resolve, LOCAL_MODS_DEFER_FRONTEND_MS))',
  '  console.info(`[local-mods:defer-frontends] loading deferred frontend "${identifier}"`)',
  '}',
  MODULE_END,
]

function callLines(indent: string): string[] {
  return [
    `${indent}${CALL_START}`,
    `${indent}if (ext.enabled && ext.has_frontend) {`,
    `${indent}  await localModsDeferBootFrontend(ext.identifier)`,
    `${indent}  if (!isCurrent()) return`,
    `${indent}}`,
    `${indent}${CALL_END}`,
  ]
}

export class DeferFrontendsPatchError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message)
    this.name = 'DeferFrontendsPatchError'
  }
}

export interface PatchInspection {
  moduleBlock: boolean
  callBlock: boolean
  complete: boolean
  partial: boolean
}

export function inspectDeferFrontendsPatch(source: string): PatchInspection {
  const moduleBlock = hasOrderedMarkers(source, MODULE_START, MODULE_END)
  const callBlock = hasOrderedMarkers(source, CALL_START, CALL_END)
  return { moduleBlock, callBlock, complete: moduleBlock && callBlock, partial: moduleBlock !== callBlock }
}

function hasOrderedMarkers(source: string, start: string, end: string): boolean {
  const first = source.indexOf(start)
  if (first < 0) return false
  return source.indexOf(end, first + start.length) >= 0
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function removeBlock(source: string, start: string, end: string): string {
  const startRe = new RegExp(`^[ \\t]*${escapeRegExp(start)}[^\\r\\n]*(?:\\r?\\n|$)`, 'm')
  const startMatch = startRe.exec(source)
  if (!startMatch) return source
  const endRe = new RegExp(`^[ \\t]*${escapeRegExp(end)}[^\\r\\n]*(?:\\r?\\n|$)`, 'm')
  endRe.lastIndex = startMatch.index + startMatch[0].length
  const endMatch = endRe.exec(source)
  if (!endMatch) {
    throw new DeferFrontendsPatchError(
      'PATCH_BLOCK_MALFORMED',
      `${start} has no matching ${end} — the patch file is partially written or was edited by hand`,
    )
  }
  return source.slice(0, startMatch.index) + source.slice(endMatch.index + endMatch[0].length)
}

/** Remove both inserted blocks; returns the source exactly as upstream writes it. */
export function stripDeferFrontendsPatch(source: string): { source: string; changed: boolean } {
  const stripped = removeBlock(removeBlock(source, MODULE_START, MODULE_END), CALL_START, CALL_END)
  return { source: stripped, changed: stripped !== source }
}

export interface PatchResult {
  source: string
  changed: boolean
  alreadyApplied: boolean
  hadPartial: boolean
}

/**
 * Insert the two blocks. Upstream code is only used as an anchor; if either
 * anchor is missing we throw with the exact expectation so the running agent
 * (or Local Mods' log) can see what a staging update changed.
 */
export function applyDeferFrontendsPatch(source: string): PatchResult {
  const eol = source.includes('\r\n') ? '\r\n' : '\n'
  const before = inspectDeferFrontendsPatch(source)
  const { source: base } = stripDeferFrontendsPatch(source)

  const moduleAnchor = /^const FRONTEND_HYDRATION_CONCURRENCY = 4[ \t]*(?:\r?\n|$)/m
  const moduleMatch = moduleAnchor.exec(base)
  if (!moduleMatch) {
    throw new DeferFrontendsPatchError(
      'MODULE_ANCHOR_NOT_FOUND',
      'expected `const FRONTEND_HYDRATION_CONCURRENCY = 4` in frontend/src/store/slices/spindle.ts; upstream likely renamed or moved it',
    )
  }
  const moduleBlock = MODULE_LINES.join(eol) + eol
  let out = base.slice(0, moduleMatch.index + moduleMatch[0].length) + moduleBlock + base.slice(moduleMatch.index + moduleMatch[0].length)

  const callAnchor = /(const hydrateExtension = async \(ext: typeof extensions\[number\]\) => \{\r?\n)([ \t]+)(if \(!isCurrent\(\)\) return\r?\n)([ \t]+)(const status = get\(\)\.extensionOperationStatus)/
  const callMatch = callAnchor.exec(out)
  if (!callMatch) {
    throw new DeferFrontendsPatchError(
      'CALL_ANCHOR_NOT_FOUND',
      'expected `const hydrateExtension = async (ext: typeof extensions[number]) => {` followed by `if (!isCurrent()) return` and `const status = get().extensionOperationStatus`; upstream changed the hydration loop',
    )
  }
  const indent = callMatch[2] ?? '            '
  const insertion = callLines(indent).map((line) => (line.endsWith(eol) ? line : line + eol)).join('')
  out = out.slice(0, callMatch.index)
    + callMatch[1]
    + callMatch[2]
    + callMatch[3]
    + insertion
    + callMatch[4]
    + callMatch[5]
    + out.slice(callMatch.index + callMatch[0].length)

  return {
    source: out,
    changed: out !== source,
    alreadyApplied: before.complete,
    hadPartial: before.partial,
  }
}
