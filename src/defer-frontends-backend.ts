/**
 * Local Mods backend glue for the boot-speed core patch.
 *
 * The actual source edit and frontend rebuild happen in the managed native
 * runner (`dist/defer-frontends-runner.js`). This module exposes status /
 * apply / deactivate / converge to the Mods tab, the command palette probe
 * and the startup log, and it degrades to a clear permission message when the
 * privileged `native_execution` grant is missing.
 */
const RUNNER_ID = 'defer_frontends'
const LOG_PREFIX = '[local_mods:core-patch]'
const LOG_PATH_HINT = 'data/extensions/local_mods/storage/core-patches/defer-frontends.log'
const PERMISSION = 'native_execution'
const USER_KEY = 'core-patch-user.json'

function log(spindle: any, message: string): void {
  try {
    if (typeof spindle.log?.info === 'function') spindle.log.info(`${LOG_PREFIX} ${message}`)
    else console.log(`${LOG_PREFIX} ${message}`)
  } catch {
    try { console.log(`${LOG_PREFIX} ${message}`) } catch { /* ignore */ }
  }
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

async function hasPermission(spindle: any): Promise<boolean> {
  try {
    if (typeof spindle.permissions?.getGranted === 'function') {
      const granted = await spindle.permissions.getGranted()
      if (Array.isArray(granted)) return granted.includes(PERMISSION)
    }
  } catch { /* fall through to cache */ }
  try { return spindle.permissions?.has?.(PERMISSION) === true } catch { return false }
}

function permissionMissingState(): Record<string, any> {
  return {
    ok: false,
    converged: false,
    state: 'permission-missing',
    active: false,
    desired: null,
    sourcePatched: false,
    bundlePatched: false,
    detail: `Local Mods needs the privileged "${PERMISSION}" permission to apply/deactivate this core patch. Grant it in Extensions → Local Mods (owner/admin), then retry.`,
    logPath: LOG_PATH_HINT,
    reloadRequired: false,
  }
}

function runnerErrorState(message: string): Record<string, any> {
  return {
    ok: false,
    converged: false,
    state: 'runner-error',
    active: false,
    desired: null,
    sourcePatched: false,
    bundlePatched: false,
    detail: `Core patch runner failed: ${message} See ${LOG_PATH_HINT}`,
    logPath: LOG_PATH_HINT,
    reloadRequired: false,
  }
}

function userMissingState(): Record<string, any> {
  return {
    ok: false,
    converged: false,
    state: 'user-missing',
    active: false,
    desired: null,
    sourcePatched: false,
    bundlePatched: false,
    detail: 'The patch runner needs the signed-in account id. Open the Local Mods tab (or run the Local Mods command) once, then retry.',
    logPath: LOG_PATH_HINT,
    reloadRequired: false,
  }
}

function normalizeState(raw: any, action: string): Record<string, any> {
  const source = raw && typeof raw === 'object' ? raw : {}
  const state = typeof source.state === 'string' ? source.state : 'unknown'
  const ok = source.ok === true || source.ok === 1
  const failure = !ok && typeof source.error === 'string' && source.error ? source.error : ''
  return {
    ok,
    converged: source.converged === true,
    state,
    active: source.active === true,
    desired: source.desired === true ? true : source.desired === false ? false : null,
    sourcePatched: source.sourcePatched === true,
    bundlePatched: source.bundlePatched === true,
    detail: failure
      ? (typeof source.detail === 'string' && source.detail ? `${failure} (${source.detail})` : failure)
      : typeof source.detail === 'string' && source.detail
        ? source.detail
        : typeof source.error === 'string' && source.error
          ? source.error
          : `${action}: ${state}`,
    logPath: typeof source.logPath === 'string' ? source.logPath : LOG_PATH_HINT,
    hostRoot: typeof source.hostRoot === 'string' ? source.hostRoot : null,
    sourcePath: typeof source.sourcePath === 'string' ? source.sourcePath : null,
    lastApplyAt: source.lastApplyAt ?? null,
    lastDeactivateAt: source.lastDeactivateAt ?? null,
    lastBuildMs: typeof source.lastBuildMs === 'number' ? source.lastBuildMs : null,
    lastError: source.lastError ?? (ok ? null : source.error ?? null),
    busy: source.busy === true || state === 'busy',
    reloadRequired: !ok ? false : action === 'apply' || action === 'deactivate' || action === 'converge',
    error: typeof source.error === 'string' ? source.error : null,
  }
}

export interface DeferFrontendsBackendHandle {
  status: (userId?: string) => Promise<Record<string, any>>
  apply: (userId?: string) => Promise<Record<string, any>>
  deactivate: (userId?: string) => Promise<Record<string, any>>
  converge: (userId?: string) => Promise<Record<string, any>>
  readLog: (userId?: string) => Promise<Record<string, any>>
  setUser: (userId?: string | null) => void
  remedy: string
  dispose: () => void
}

export function installDeferFrontendsBackend(spindle: any): DeferFrontendsBackendHandle {
  let queue: Promise<unknown> = Promise.resolve()
  let currentUserId: string | null = null
  let loadedStoredUser = false
  const enqueue = <T>(task: () => Promise<T>): Promise<T> => {
    const next = queue.then(task, task)
    queue = next.catch(() => { /* keep the queue alive */ })
    return next as Promise<T>
  }

  async function loadStoredUser(): Promise<void> {
    if (loadedStoredUser) return
    loadedStoredUser = true
    try {
      const stored = await spindle.storage?.getJson?.(USER_KEY, { fallback: null })
      if (stored && typeof stored.userId === 'string' && stored.userId.trim()) currentUserId = stored.userId.trim()
    } catch { /* no stored user yet */ }
  }

  function rememberUser(userId?: string | null): void {
    if (typeof userId !== 'string' || !userId.trim()) return
    const id = userId.trim()
    if (currentUserId === id) return
    currentUserId = id
    try { void spindle.storage?.setJson?.(USER_KEY, { userId: id }, { indent: 2 }) } catch { /* best-effort */ }
  }

  async function resolveUser(explicit?: string): Promise<string | null> {
    if (typeof explicit === 'string' && explicit.trim()) { rememberUser(explicit); return explicit.trim() }
    await loadStoredUser()
    return currentUserId
  }

  async function callRunner(action: string, userId?: string): Promise<Record<string, any>> {
    if (!(await hasPermission(spindle))) {
      log(spindle, `status/action blocked: missing ${PERMISSION} permission`)
      return permissionMissingState()
    }
    if (!spindle.nativeRunners || typeof spindle.nativeRunners.start !== 'function') {
      return runnerErrorState('host exposes no native runner API (host too old or native_execution unavailable)')
    }
    const uid = await resolveUser(userId)
    if (!uid) {
      log(spindle, `runner action=${action} blocked: no signed-in userId known yet`)
      return userMissingState()
    }
    let session: any = null
    try {
      session = await spindle.nativeRunners.start({ runnerId: RUNNER_ID, userId: uid })
      const raw = await session.call({ action })
      const state = normalizeState(raw, action)
      log(spindle, `runner action=${action} ok=${state.ok} state=${state.state} desired=${state.desired} active=${state.active}${state.error ? ` error=${state.error}` : ''} log=${state.logPath}`)
      return state
    } catch (err) {
      const state = runnerErrorState(errorMessage(err))
      log(spindle, `runner action=${action} threw: ${errorMessage(err)}`)
      return state
    } finally {
      if (session && typeof session.stop === 'function') {
        try { await session.stop() } catch { /* best-effort */ }
      }
    }
  }

  const status = (userId?: string): Promise<Record<string, any>> => enqueue(() => callRunner('status', userId))
  const apply = (userId?: string): Promise<Record<string, any>> => enqueue(() => callRunner('apply', userId))
  const deactivate = (userId?: string): Promise<Record<string, any>> => enqueue(() => callRunner('deactivate', userId))
  const converge = (userId?: string): Promise<Record<string, any>> => enqueue(() => callRunner('converge', userId))

  async function readLog(userId?: string): Promise<Record<string, any>> {
    if (!(await hasPermission(spindle))) {
      return { ok: false, logPath: LOG_PATH_HINT, log: '', error: permissionMissingState().detail }
    }
    try {
      if (!spindle.nativeRunners || typeof spindle.nativeRunners.start !== 'function') {
        return { ok: false, logPath: LOG_PATH_HINT, log: '', error: 'native runner API unavailable' }
      }
      const uid = await resolveUser(userId)
      if (!uid) return { ok: false, logPath: LOG_PATH_HINT, log: '', error: userMissingState().detail }
      const session = await spindle.nativeRunners.start({ runnerId: RUNNER_ID, userId: uid })
      try {
        const raw = await session.call({ action: 'readLog' })
        return { ok: true, logPath: raw?.logPath ?? LOG_PATH_HINT, log: typeof raw?.log === 'string' ? raw.log : '' }
      } finally {
        try { await session.stop() } catch { /* ignore */ }
      }
    } catch (err) {
      return { ok: false, logPath: LOG_PATH_HINT, log: '', error: errorMessage(err) }
    }
  }

  async function respond(userId: string, action: string): Promise<void> {
    rememberUser(userId)
    let state: Record<string, any>
    if (action === 'status') state = await status(userId)
    else if (action === 'apply') state = await apply(userId)
    else if (action === 'deactivate') state = await deactivate(userId)
    else state = await converge(userId)
    try { spindle.sendToFrontend({ type: 'corePatch:state', state }, userId) } catch { /* frontend gone */ }
  }

  const off = typeof spindle.onFrontendMessage === 'function'
    ? spindle.onFrontendMessage((payload: any, userId: string) => {
      const type = typeof payload?.type === 'string' ? payload.type : ''
      if (!type.startsWith('corePatch:')) return
      const action = type.slice('corePatch:'.length)
      void (async () => {
        rememberUser(userId)
        if (action === 'log') {
          const result = await readLog(userId)
          try { spindle.sendToFrontend({ type: 'corePatch:log', ...result }, userId) } catch { /* ignore */ }
          return
        }
        if (['status', 'apply', 'deactivate', 'converge'].includes(action)) await respond(userId, action)
      })()
    })
    : () => {}

  // One read-only probe per backend start: after a staging update the source
  // patch is reset, and this records the missing state in the runner log even
  // if nobody opens the Mods tab. It never auto-applies or rebuilds.
  const startupTimer = setTimeout(() => {
    void (async () => {
      await loadStoredUser()
      if (!currentUserId) {
        log(spindle, 'startup probe skipped: no signed-in account id stored yet; open Local Mods once to enable the probe')
        return
      }
      const state = await status(currentUserId)
      log(spindle, `startup probe: state=${state.state} desired=${state.desired} active=${state.active} detail=${state.detail}`)
    })().catch((err) => log(spindle, `startup probe failed: ${errorMessage(err)}`))
  }, 10_000)
  try { (startupTimer as any)?.unref?.() } catch { /* ignore */ }

  return {
    status,
    apply,
    deactivate,
    converge,
    readLog,
    setUser: (userId?: string | null) => { rememberUser(userId) },
    remedy: `Local Mods → Mods → Deferred extension frontends (Apply/Reapply or Deactivate). Log: ${LOG_PATH_HINT}`,
    dispose: () => {
      clearTimeout(startupTimer)
      try { off?.() } catch { /* ignore */ }
    },
  }
}
