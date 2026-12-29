/**
 * Native runner for the Local Mods boot-speed core patch.
 *
 * Extensions cannot touch fs/child_process; the host runs this entry as a
 * managed native runner inside the extension's dist/. It edits exactly one
 * host file (`frontend/src/store/slices/spindle.ts`) by inserting the marker
 * blocks from defer-frontends-patch.ts, rebuilds only the frontend bundle,
 * verifies the log marker is in the built assets, and restores the original
 * source if anything fails.
 *
 * All operations are logged to the extension's storage so a later session
 * (which may start after a frequent staging update reset the host source) can
 * read exactly what was applied, what failed, and why.
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  appendFileSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import {
  DEFER_FRONTENDS_LOG_PREFIX,
  DEFER_FRONTENDS_PATCH_VERSION,
  DeferFrontendsPatchError,
  applyDeferFrontendsPatch,
  inspectDeferFrontendsPatch,
  stripDeferFrontendsPatch,
} from './defer-frontends-patch'

const SOURCE_REL = 'frontend/src/store/slices/spindle.ts'
const BUILD_SCRIPT = 'scripts/build-frontend.ts'
const BUILD_TIMEOUT_MS = 50_000
const LOCK_STALE_MS = 5 * 60_000
const LOG_ROTATE_BYTES = 2 * 1024 * 1024
const LOG_HEADER = [
  '# Local Mods core patch: defer extension frontends (v1)',
  '# Applies only to frontend/src/store/slices/spindle.ts + frontend/dist.',
  '# Actions: apply, deactivate, converge, status, readLog.',
  '# Markers: // [local-mods:defer-frontends:v1:start/end] and ...:call:start/end.',
  '# If an action failed: read the tail below; source is restored on build failure.',
  '# After a staging update re-run apply from Local Mods -> Mods (block is reset).',
  '',
].join('\n')

interface RunnerState {
  version: number
  desired: boolean
  lastApplyAt?: string
  lastDeactivateAt?: string
  lastBuildMs?: number
  lastResult?: string
  lastError?: string
}

interface Paths {
  workdir: string
  hostRoot: string
  sourcePath: string
  frontendDir: string
  storageDir: string
  logPath: string
  statePath: string
  lockPath: string
  backupDir: string
}

function now(): string {
  return new Date().toISOString()
}

function findHostRoot(workdir: string): string {
  let dir = resolve(workdir)
  for (let i = 0; i < 10; i++) {
    if (existsSync(join(dir, SOURCE_REL)) && existsSync(join(dir, 'frontend', 'package.json'))) return dir
    const parent = dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  throw new Error(`host root not found above ${workdir} (looked for ${SOURCE_REL} + frontend/package.json)`)
}

function makePaths(workdir: string): Paths {
  const hostRoot = findHostRoot(workdir)
  const storageDir = resolve(workdir, '..', 'storage', 'core-patches')
  return {
    workdir,
    hostRoot,
    sourcePath: join(hostRoot, SOURCE_REL),
    frontendDir: join(hostRoot, 'frontend'),
    storageDir,
    logPath: join(storageDir, 'defer-frontends.log'),
    statePath: join(storageDir, 'defer-frontends.json'),
    lockPath: join(storageDir, 'defer-frontends.lock'),
    backupDir: join(storageDir, 'backups'),
  }
}

function ensureDirs(paths: Paths): void {
  mkdirSync(paths.storageDir, { recursive: true })
  mkdirSync(paths.backupDir, { recursive: true })
  if (!existsSync(paths.logPath) || statSync(paths.logPath).size === 0) {
    writeFileSync(paths.logPath, LOG_HEADER, 'utf8')
  }
}

function log(paths: Paths, message: string): void {
  try {
    ensureDirs(paths)
    if (statSync(paths.logPath).size > LOG_ROTATE_BYTES) {
      try { rmSync(`${paths.logPath}.1`, { force: true }) } catch { /* ignore */ }
      renameSync(paths.logPath, `${paths.logPath}.1`)
    }
    appendFileSync(paths.logPath, `${now()} ${message}\n`, 'utf8')
  } catch { /* logging must never break the operation */ }
}

function logBlock(paths: Paths, heading: string, text: string): void {
  log(paths, `${heading}: ${text.length} chars`)
  const lines = text.replace(/\r/g, '').split('\n')
  for (const line of lines.slice(-30)) log(paths, `  | ${line}`)
}

function readJson<T>(path: string, fallback: T): T {
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as T
  } catch {
    return fallback
  }
}

function readState(paths: Paths): RunnerState {
  const state = readJson<Partial<RunnerState>>(paths.statePath, {})
  return {
    version: typeof state.version === 'number' ? state.version : 1,
    desired: state.desired === true,
    ...(typeof state.lastApplyAt === 'string' ? { lastApplyAt: state.lastApplyAt } : {}),
    ...(typeof state.lastDeactivateAt === 'string' ? { lastDeactivateAt: state.lastDeactivateAt } : {}),
    ...(typeof state.lastBuildMs === 'number' ? { lastBuildMs: state.lastBuildMs } : {}),
    ...(typeof state.lastResult === 'string' ? { lastResult: state.lastResult } : {}),
    ...(typeof state.lastError === 'string' ? { lastError: state.lastError } : {}),
  }
}

function writeFileAtomic(path: string, text: string, mode?: number): void {
  const temp = `${path}.tmp-${process.pid}-${Date.now()}`
  writeFileSync(temp, text, { encoding: 'utf8', mode })
  renameSync(temp, path)
}

function writeState(paths: Paths, state: RunnerState): void {
  ensureDirs(paths)
  writeFileAtomic(paths.statePath, `${JSON.stringify(state, null, 2)}\n`)
}

function lockAge(paths: Paths): number | null {
  try { return Date.now() - statSync(paths.lockPath).mtimeMs } catch { return null }
}

function acquireLock(paths: Paths, action: string): boolean {
  ensureDirs(paths)
  const age = lockAge(paths)
  if (age !== null) {
    if (age < LOCK_STALE_MS) return false
    log(paths, `WARN stale lock (${Math.round(age / 1000)}s) removed before ${action}`)
    try { rmSync(paths.lockPath, { force: true }) } catch { return false }
  }
  try {
    writeFileSync(paths.lockPath, JSON.stringify({ action, pid: process.pid, startedAt: now() }), { encoding: 'utf8', flag: 'wx' })
    return true
  } catch {
    return false
  }
}

function releaseLock(paths: Paths): void {
  try { rmSync(paths.lockPath, { force: true }) } catch { /* ignore */ }
}

function backupSource(paths: Paths, text: string): string {
  ensureDirs(paths)
  const file = join(paths.backupDir, `spindle.ts.${new Date().toISOString().replace(/[:.]/g, '-')}.bak`)
  writeFileSync(file, text, 'utf8')
  return file
}

function bundleSearch(paths: Paths): { found: boolean; file?: string; scanned: number } {
  const dist = join(paths.hostRoot, 'frontend', 'dist')
  const files: string[] = []
  const visit = (dir: string): void => {
    let entries: ReturnType<typeof readdirSync>
    try { entries = readdirSync(dir, { withFileTypes: true }) } catch { return }
    for (const entry of entries) {
      const path = join(dir, entry.name)
      if (entry.isDirectory()) visit(path)
      else if (entry.isFile() && /\.(?:m?js|cjs)$/i.test(entry.name)) files.push(path)
    }
  }
  visit(dist)
  for (const file of files) {
    let text = ''
    try { text = readFileSync(file, 'utf8') } catch { continue }
    if (text.includes(DEFER_FRONTENDS_LOG_PREFIX)) return { found: true, file: relative(paths.hostRoot, file), scanned: files.length }
  }
  return { found: false, scanned: files.length }
}

function buildFrontend(paths: Paths): { ok: boolean; ms: number; exitCode: number | null; signal: string | null; output: string; error?: string } {
  const started = Date.now()
  const bunDir = dirname(process.execPath)
  const pathEnv = `${bunDir}:${process.env.PATH ?? ''}`
  const result = spawnSync(process.execPath, ['run', BUILD_SCRIPT], {
    cwd: paths.frontendDir,
    env: { ...process.env, PATH: pathEnv },
    encoding: 'utf8',
    timeout: BUILD_TIMEOUT_MS,
    maxBuffer: 16 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const ms = Date.now() - started
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`
  const exitCode = typeof result.status === 'number' ? result.status : null
  const signal = result.signal ?? null
  if (result.error) {
    return { ok: false, ms, exitCode, signal, output, error: String((result.error as any)?.message ?? result.error) }
  }
  return { ok: exitCode === 0, ms, exitCode, signal, output }
}

function describeState(paths: Paths, desired: boolean): Record<string, unknown> {
  let source = ''
  let sourceError: string | null = null
  try { source = readFileSync(paths.sourcePath, 'utf8') } catch (err: any) { sourceError = String(err?.message ?? err) }
  const inspection = sourceError ? { moduleBlock: false, callBlock: false, complete: false, partial: false } : inspectDeferFrontendsPatch(source)
  const bundle = bundleSearch(paths)
  const active = inspection.complete && bundle.found
  let state: string
  let detail: string
  if (sourceError) {
    state = 'source-missing'
    detail = `Cannot read ${paths.sourcePath}: ${sourceError}`
  } else if (active) {
    state = desired ? 'active' : 'deactivate-pending'
    detail = desired
      ? `Applied: other extension frontends wait 3000ms at boot (Canvas and Local Mods stay eager). Built bundle contains the patch. Reload the page to use it.`
      : `The patch is still in source/bundle while the desired state is off; press Deactivate to rebuild the stock boot order.`
  } else if (desired) {
    if (inspection.partial) {
      state = 'inconsistent'
      detail = `Patch blocks are partially present (module=${inspection.moduleBlock}, call=${inspection.callBlock}); reapply to repair.`
    } else if (inspection.complete && !bundle.found) {
      state = 'source-only'
      detail = 'Source is patched but the built bundle has no patch marker (stale build). Reapply to rebuild the frontend.'
    } else if (!inspection.complete && bundle.found) {
      state = 'bundle-only'
      detail = 'Built bundle still has the patch while source does not (update reset the source). Reapply to rebuild clean, or Deactivate to remove the old bundle.'
    } else {
      state = 'needs-reapply'
      detail = `Patch is not in source or bundle (a staging update mostly reset it). Reapply to install; Canvas/Local Mods stay eager.`
    }
  } else {
    state = 'off'
    detail = 'Deactivated: stock boot order (no deferred frontends). Log kept at core-patches/defer-frontends.log.'
  }
  return {
    ok: true,
    state,
    patchVersion: DEFER_FRONTENDS_PATCH_VERSION,
    desired,
    active,
    converged: state === 'active' || state === 'off',
    sourcePatched: inspection.complete,
    sourcePartial: inspection.partial,
    moduleBlock: inspection.moduleBlock,
    callBlock: inspection.callBlock,
    bundlePatched: bundle.found,
    bundleFile: bundle.file ?? null,
    sourcePath: paths.sourcePath,
    hostRoot: paths.hostRoot,
    logPath: paths.logPath,
    detail,
    ...(sourceError ? { error: sourceError } : {}),
  }
}

async function runAction(paths: Paths, action: string): Promise<Record<string, unknown>> {
  ensureDirs(paths)
  const state = readState(paths)
  const busy = lockAge(paths) !== null
  if (action === 'status') {
    const snapshot = describeState(paths, state.desired)
    if (busy) snapshot.busy = true
    log(paths, `status desired=${state.desired} state=${snapshot.state} source=${snapshot.sourcePatched} bundle=${snapshot.bundlePatched}${busy ? ' busy=true' : ''}`)
    return { ...snapshot, lastApplyAt: state.lastApplyAt ?? null, lastDeactivateAt: state.lastDeactivateAt ?? null, lastBuildMs: state.lastBuildMs ?? null, lastError: state.lastError ?? null }
  }
  if (action === 'readLog') {
    let text = ''
    try { text = readFileSync(paths.logPath, 'utf8') } catch { /* no log yet */ }
    return { ok: true, logPath: paths.logPath, log: text.slice(-32_000) }
  }
  if (!['apply', 'deactivate', 'converge'].includes(action)) return { ok: false, error: `unknown action: ${action}` }
  if (!acquireLock(paths, action)) {
    log(paths, `BUSY ${action}: another apply/deactivate holds the lock`)
    return { ok: false, state: 'busy', error: 'another patch operation is in progress', logPath: paths.logPath }
  }
  const targetDesired = action === 'apply' ? true : action === 'deactivate' ? false : state.desired
  const nextState: RunnerState = {
    ...state,
    desired: targetDesired,
    ...(action === 'apply' ? { lastApplyAt: now() } : {}),
    ...(action === 'deactivate' ? { lastDeactivateAt: now() } : {}),
    lastResult: `${action}: started`,
  }
  writeState(paths, nextState)
  log(paths, `START action=${action} targetDesired=${targetDesired} hostRoot=${paths.hostRoot}`)
  try {
    const result = action === 'converge' ? await (targetDesired ? applyCore(paths) : deactivateCore(paths)) : action === 'apply' ? await applyCore(paths) : await deactivateCore(paths)
    const snapshot = describeState(paths, targetDesired)
    const ok = result.ok === true
    const finalState: RunnerState = {
      ...nextState,
      lastBuildMs: result.buildMs ?? nextState.lastBuildMs,
      lastResult: `${action}: ${ok ? 'ok' : 'failed'}`,
      ...(ok ? {} : { lastError: result.error ?? 'unknown error' }),
    }
    writeState(paths, finalState)
    log(paths, `END action=${action} ok=${ok} state=${snapshot.state}${result.error ? ` error=${result.error}` : ''}`)
    return { ...result, ...snapshot, ok, ...(result.error ? { error: result.error } : {}) }
  } catch (err: any) {
    const message = err instanceof DeferFrontendsPatchError ? `${err.code}: ${err.message}` : String(err?.message ?? err)
    const finalState: RunnerState = { ...nextState, lastResult: `${action}: failed`, lastError: message }
    writeState(paths, finalState)
    const snapshot = describeState(paths, targetDesired)
    log(paths, `END action=${action} ok=false state=${snapshot.state} error=${message}`)
    return { ...snapshot, ok: false, error: message }
  } finally {
    releaseLock(paths)
  }
}

interface CoreResult {
  ok: boolean
  buildMs?: number
  error?: string
}

async function applyCore(paths: Paths): Promise<CoreResult> {
  const original = readFileSync(paths.sourcePath, 'utf8')
  const inspection = inspectDeferFrontendsPatch(original)
  const beforeBundle = bundleSearch(paths)
  if (inspection.complete && beforeBundle.found) {
    log(paths, 'apply: already active; no rebuild needed')
    return { ok: true }
  }
  const patched = applyDeferFrontendsPatch(original)
  let wroteSource = false
  if (patched.changed) {
    const backup = backupSource(paths, original)
    log(paths, `apply: source patched (backup=${relative(paths.storageDir, backup)}, partialRepair=${patched.hadPartial})`)
    writeFileAtomic(paths.sourcePath, patched.source)
    wroteSource = true
  } else {
    log(paths, `apply: source already carries both blocks (partialRepair=${patched.hadPartial}); rebuilding`)
  }
  const build = buildFrontend(paths)
  log(paths, `apply: build ok=${build.ok} ms=${build.ms} exit=${build.exitCode} signal=${build.signal}${build.error ? ` error=${build.error}` : ''}`)
  if (!build.ok) {
    if (wroteSource) {
      writeFileAtomic(paths.sourcePath, original)
      log(paths, 'apply: build failed; original source restored')
    }
    logBlock(paths, 'apply build output (tail)', build.output)
    return { ok: false, buildMs: build.ms, error: build.error ?? `frontend build failed (exit ${build.exitCode ?? '?'} ${build.signal ?? ''})`.trim() }
  }
  const afterBundle = bundleSearch(paths)
  if (!afterBundle.found) {
    if (wroteSource) {
      writeFileAtomic(paths.sourcePath, original)
      log(paths, 'apply: build succeeded but bundle lacks the patch marker; original source restored')
    }
    log(paths, `apply: verification failed; scanned=${afterBundle.scanned} bundle files`)
    return { ok: false, buildMs: build.ms, error: `bundle verification failed: ${DEFER_FRONTENDS_LOG_PREFIX} not found in frontend/dist after build` }
  }
  logBlock(paths, 'apply build output (tail)', build.output)
  log(paths, `apply: verified bundle=${afterBundle.file} (scanned ${afterBundle.scanned})`)
  return { ok: true, buildMs: build.ms }
}

async function deactivateCore(paths: Paths): Promise<CoreResult> {
  const original = readFileSync(paths.sourcePath, 'utf8')
  const stripped = stripDeferFrontendsPatch(original)
  const beforeBundle = bundleSearch(paths)
  if (!stripped.changed && !beforeBundle.found) {
    log(paths, 'deactivate: already off; no rebuild needed')
    return { ok: true }
  }
  if (stripped.changed) {
    const backup = backupSource(paths, original)
    log(paths, `deactivate: removing source blocks (backup=${relative(paths.storageDir, backup)})`)
    writeFileAtomic(paths.sourcePath, stripped.source)
  } else {
    log(paths, 'deactivate: source already clean; rebuilding to remove bundle marker')
  }
  const build = buildFrontend(paths)
  log(paths, `deactivate: build ok=${build.ok} ms=${build.ms} exit=${build.exitCode} signal=${build.signal}${build.error ? ` error=${build.error}` : ''}`)
  if (!build.ok) {
    if (stripped.changed) {
      writeFileAtomic(paths.sourcePath, original)
      log(paths, 'deactivate: build failed; original source restored')
    }
    logBlock(paths, 'deactivate build output (tail)', build.output)
    return { ok: false, buildMs: build.ms, error: build.error ?? `frontend build failed (exit ${build.exitCode ?? '?'} ${build.signal ?? ''})`.trim() }
  }
  const afterBundle = bundleSearch(paths)
  if (afterBundle.found) {
    if (stripped.changed) {
      writeFileAtomic(paths.sourcePath, original)
      log(paths, 'deactivate: build succeeded but bundle still contains patch marker; original source restored')
    }
    log(paths, `deactivate: verification failed; marker still at ${afterBundle.file}`)
    return { ok: false, buildMs: build.ms, error: `bundle verification failed: ${DEFER_FRONTENDS_LOG_PREFIX} still present at ${afterBundle.file}` }
  }
  logBlock(paths, 'deactivate build output (tail)', build.output)
  log(paths, `deactivate: verified bundle has no patch marker (scanned ${afterBundle.scanned})`)
  return { ok: true, buildMs: build.ms }
}

export default function deferFrontendsRunner(context: { workdir?: string; sessionId?: string; userId?: string }): { call(payload: unknown): Promise<Record<string, unknown>>; stop(): void } {
  let paths: Paths | null = null
  let setupError: string | null = null
  try {
    paths = makePaths(context?.workdir || process.cwd())
    ensureDirs(paths)
  } catch (err: any) {
    setupError = String(err?.message ?? err)
  }
  return {
    async call(payload: unknown) {
      const action = payload && typeof payload === 'object' && typeof (payload as any).action === 'string'
        ? String((payload as any).action)
        : 'status'
      if (setupError || !paths) {
        return { ok: false, state: 'setup-failed', error: setupError ?? 'no paths', logPath: null }
      }
      return runAction(paths, action)
    },
    stop() { /* nothing long-lived */ },
  }
}
