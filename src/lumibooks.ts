/**
 * LumiBooks book identification.
 *
 * LumiBooks creates a summary book and a codex mirror per chat and marks them
 * with `lumibooks_*` metadata. The lorebook workspace uses the same signals
 * Proofsheet uses for its managed badge: a `lumibooks_*` metadata key, a
 * "managed by LumiBooks" description, or the LumiBooks name prefix.
 */

export interface WorldBookLike {
  name: string
  description?: string | null
  metadata?: Record<string, unknown> | null
}

const LUMIBOOKS_NAME_RE = /^LumiBooks(?:\s*-\s*|\s+Codex\b|\s*$)/i
const MANAGED_DESCRIPTION_RE = /managed by lumibooks/i

/** Same identification Proofsheet uses for the "managed" badge. */
export function isLumibooksBook(book: WorldBookLike): boolean {
  const meta = book.metadata
  if (meta && typeof meta === 'object') {
    for (const key of Object.keys(meta)) {
      if (key.startsWith('lumibooks_')) return true
    }
  }
  if (typeof book.description === 'string' && MANAGED_DESCRIPTION_RE.test(book.description)) return true
  return LUMIBOOKS_NAME_RE.test((book.name ?? '').trim())
}
