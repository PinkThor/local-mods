/**
 * Native runner: one-way mirror from lumi_scribe's Schedule state into
 * spindle_map's chat document when both extensions are installed.
 *
 * lumi_scribe is the sole Schedule owner. This runner (with the privileged
 * native_execution grant) reads lumi_scribe's chat schedule files and writes
 * only the spindle_map mirror document; it never writes lumi_scribe data.
 * It resolves location labels against the map world's names/aliases and keeps
 * a per-chat snapshot sidecar of the mirrored state.
 */
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, resolve } from 'node:path'

const LOG_PREFIX = '[local-mods:schedule-map]'
const LOG_ROTATE_BYTES = 1024 * 1024
const SAFE_SEGMENT = /^[A-Za-z0-9_.-]+$/
const SNAPSHOT_VERSION = 1

interface Paths {
  hostRoot: string
  storageDir: string
  logPath: string
}

function now(): string {
  return new Date().toISOString()
}

function findHostRoot(workdir: string): string {
  let dir = resolve(workdir)
  for (let i = 0; i < 10; i++) {
    if (existsSync(join(dir, 'data', 'extensions')) && existsSync(join(dir, 'package.json'))) return dir
    const parent = dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  throw new Error(`host root not found above ${workdir} (looked for data/extensions + package.json)`)
}

function makePaths(workdir: string): Paths {
  const hostRoot = findHostRoot(workdir)
  const storageDir = resolve(workdir, '..', 'storage', 'core-patches')
  return {
    hostRoot,
    storageDir,
    logPath: join(storageDir, 'schedule-map-sync.log'),
  }
}

function log(paths: Paths, message: string): void {
  try {
    mkdirSync(paths.storageDir, { recursive: true })
    if (existsSync(paths.logPath) && statSync(paths.logPath).size > LOG_ROTATE_BYTES) {
      try { renameSync(paths.logPath, `${paths.logPath}.1`) } catch { /* ignore */ }
    }
    appendFileSync(paths.logPath, `${now()} ${LOG_PREFIX} ${message}\n`, 'utf8')
  } catch { /* logging must never break the operation */ }
}

function safeSegment(value: string): string {
  return SAFE_SEGMENT.test(value) && value !== '.' && value !== '..' ? value : encodeURIComponent(value)
}

function readJson(path: string): any | null {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return null
  }
}

function writeFileAtomic(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true })
  const temp = `${path}.tmp-${process.pid}-${Date.now()}`
  writeFileSync(temp, text, 'utf8')
  renameSync(temp, path)
}

function userExtensionDir(hostRoot: string, userId: string, identifier: string): string {
  return join(hostRoot, 'data', 'users', safeSegment(userId), 'extensions', identifier)
}

function lumiChatPath(hostRoot: string, userId: string, chatId: string): string {
  return join(
    userExtensionDir(hostRoot, userId, 'lumi_scribe'),
    'schedule',
    'chats',
    `${encodeURIComponent(chatId)}.json`,
  )
}

function mapChatPath(hostRoot: string, userId: string, chatId: string): string {
  return join(userExtensionDir(hostRoot, userId, 'spindle_map'), 'chats', `${safeSegment(chatId)}.json`)
}

function mapWorldPath(hostRoot: string, userId: string, worldId: string): string {
  return join(
    userExtensionDir(hostRoot, userId, 'spindle_map'),
    'worlds',
    safeSegment(worldId),
    'world.json',
  )
}

function syncSnapshotPath(hostRoot: string, userId: string, chatId: string): string {
  return join(
    userExtensionDir(hostRoot, userId, 'local_mods'),
    'schedule-sync',
    `${safeSegment(chatId)}.json`,
  )
}

function resolveLocation(item: any, world: any): any {
  if (!world || !Array.isArray(world.locations)) return item
  if (item.locationId && world.locations.some((location: any) => location?.id === item.locationId)) {
    return item
  }
  const label = typeof item.locationLabel === 'string' ? item.locationLabel.trim().toLowerCase() : ''
  if (label) {
    const match = world.locations.find((location: any) => {
      if (!location) return false
      const names = [location.name, ...(Array.isArray(location.aliases) ? location.aliases : [])]
        .filter((name: unknown) => typeof name === 'string')
        .map((name: string) => name.trim().toLowerCase())
      return names.includes(label)
    })
    if (match) return { ...item, locationId: match.id }
  }
  if (item.locationId) {
    const { locationId: _drop, ...rest } = item
    return rest
  }
  return item
}

function hashValue(value: unknown): string {
  const text = JSON.stringify(value ?? null)
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

function itemKey(item: any, index: number): string {
  if (item && typeof item.id === 'string' && item.id) return `id:${item.id}`
  return `anon:${hashValue(item)}:${index}`
}

function syncChat(paths: Paths, userId: string, chatId: string): Record<string, unknown> {
  const lumiPath = lumiChatPath(paths.hostRoot, userId, chatId)
  const mapPath = mapChatPath(paths.hostRoot, userId, chatId)
  if (!existsSync(mapPath)) return { ok: true, skipped: 'no-map-doc', chatId }
  const map = readJson(mapPath)
  if (!map) return { ok: false, error: 'invalid map chat document', chatId }
  const lumiExists = existsSync(lumiPath)
  const lumi = lumiExists ? readJson(lumiPath) : null
  if (lumiExists && !lumi) return { ok: false, error: 'invalid lumi_scribe chat document', chatId }

  const world = map.worldId ? readJson(mapWorldPath(paths.hostRoot, userId, String(map.worldId))) : null
  const snapshotPath = syncSnapshotPath(paths.hostRoot, userId, chatId)
  const prev = readJson(snapshotPath)

  // Lumi Scribe is the sole schedule owner. Read its state (empty when the
  // chat has no Lumi schedule document) and write only the spindle_map mirror.
  // lumiPath is never written.
  const lumiItems: any[] = lumi && Array.isArray(lumi.agendaItems)
    ? lumi.agendaItems.map((item: any) => resolveLocation(item, world))
    : []
  const itemsOut = lumiItems.length > 0 ? lumiItems : undefined
  const nextClock = lumi?.storyClock ?? null

  const mapNeedsWrite =
    JSON.stringify(map.storyClock ?? null) !== JSON.stringify(nextClock ?? null) ||
    JSON.stringify(map.agendaItems ?? null) !== JSON.stringify(itemsOut ?? null)
  if (mapNeedsWrite) {
    const nextMap: any = {
      ...map,
      revision: (typeof map.revision === 'number' ? map.revision : 0) + 1,
    }
    if (nextClock) nextMap.storyClock = nextClock
    else delete nextMap.storyClock
    if (itemsOut) nextMap.agendaItems = itemsOut
    else delete nextMap.agendaItems
    writeFileAtomic(mapPath, `${JSON.stringify(nextMap, null, 2)}\n`)
  }

  const itemHashes: Record<string, string> = {}
  lumiItems.forEach((item, index) => {
    itemHashes[itemKey(item, index)] = hashValue(item)
  })
  const snapshot = {
    version: SNAPSHOT_VERSION,
    updatedAt: Date.now(),
    lumiClock: nextClock,
    mapClock: nextClock,
    lumiItems: itemHashes,
    mapItems: itemHashes,
  }
  if (JSON.stringify(prev ?? null) !== JSON.stringify(snapshot)) {
    writeFileAtomic(snapshotPath, `${JSON.stringify(snapshot, null, 2)}\n`)
  }

  if (mapNeedsWrite) {
    log(
      paths,
      `mirrored chat=${chatId} map=${mapNeedsWrite} items=${itemsOut?.length ?? 0}${lumiExists ? '' : ' lumi-missing'}`,
    )
  }
  return {
    ok: true,
    changed: mapNeedsWrite,
    chatId,
    items: itemsOut?.length ?? 0,
  }
}

function syncAll(paths: Paths, userId: string): Record<string, unknown> {
  const chatIds = new Set<string>()
  const lumiDir = join(userExtensionDir(paths.hostRoot, userId, 'lumi_scribe'), 'schedule', 'chats')
  if (existsSync(lumiDir)) {
    for (const file of readdirSync(lumiDir)) {
      if (!file.endsWith('.json')) continue
      chatIds.add(decodeURIComponent(file.slice(0, -5)))
    }
  }
  const mapDir = join(userExtensionDir(paths.hostRoot, userId, 'spindle_map'), 'chats')
  if (existsSync(mapDir)) {
    for (const file of readdirSync(mapDir)) {
      if (!file.endsWith('.json')) continue
      chatIds.add(file.slice(0, -5))
    }
  }
  const results: Array<Record<string, unknown>> = []
  for (const chatId of chatIds) results.push(syncChat(paths, userId, chatId))
  return { ok: true, synced: results.filter((entry) => entry.changed === true).length, results }
}

function status(paths: Paths): Record<string, unknown> {
  const lumiInstalled = existsSync(join(paths.hostRoot, 'data', 'extensions', 'lumi_scribe', 'repo', 'spindle.json'))
  const mapInstalled = existsSync(join(paths.hostRoot, 'data', 'extensions', 'spindle_map', 'repo', 'spindle.json'))
  return {
    ok: true,
    lumiScribe: lumiInstalled,
    spindleMap: mapInstalled,
    bothInstalled: lumiInstalled && mapInstalled,
    logPath: paths.logPath,
  }
}

export default function scheduleMapSyncRunner(context: {
  workdir?: string
  sessionId?: string
  userId?: string
}): { call(payload: unknown): Promise<Record<string, unknown>>; stop(): void } {
  let paths: Paths | null = null
  let setupError: string | null = null
  try {
    paths = makePaths(context?.workdir || process.cwd())
    mkdirSync(paths.storageDir, { recursive: true })
  } catch (err: any) {
    setupError = String(err?.message ?? err)
  }
  return {
    async call(payload: unknown) {
      if (setupError || !paths) {
        return { ok: false, error: setupError ?? 'no paths' }
      }
      const data = payload && typeof payload === 'object' ? (payload as any) : {}
      const action = typeof data.action === 'string' ? data.action : 'status'
      const userId = typeof data.userId === 'string' && data.userId.trim()
        ? data.userId.trim()
        : typeof context?.userId === 'string'
          ? context.userId
          : ''
      if (action === 'status') return status(paths)
      if (!userId) return { ok: false, error: 'userId required' }
      if (action === 'sync') {
        const chatId = typeof data.chatId === 'string' ? data.chatId : ''
        if (!chatId) return { ok: false, error: 'chatId required' }
        return syncChat(paths, userId, chatId)
      }
      if (action === 'syncAll') return syncAll(paths, userId)
      return { ok: false, error: `unknown action: ${action}` }
    },
    stop() { /* nothing long-lived */ },
  }
}
