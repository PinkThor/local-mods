/**
 * Local Mods — Prose Editor backend.
 *
 * A finished roleplay reply still carries the model's essay-brain tics
 * ("significance" glosses, explanatory similes, negation-first reveals, object
 * agency, speech-reporting tags). Prompt-side bans only reduce them: the same
 * model that writes the tic may write it again on the next turn.
 *
 * This runs a second, short OpenKodo call over one finished reply as a line
 * editor. The editor sees only the reply (not the whole chat), so the call is
 * cheap, and the rewrite is written back to the same message. The main
 * generation still owns scene, dialogue, markup and Story Data.
 *
 * It also repairs OpenKodo's tag-splitting quirk (`<\nfont`, `</\ndetails`) —
 * the model there occasionally emits a newline right after `<`; the regex
 * only joins a `<` to a known tag name, so ordinary `<` prose is untouched.
 *
 * The editor connection is a separate OpenKodo connection named
 * "... Line Editor" whose Ecco prompts and samplers are left empty: the
 * Ecco interceptor must not add the roleplay prompt deltas to the editor's
 * two-message request. Config lives in `prose-editor.json` next to this
 * extension's other storage.
 */
import { extractGeneratedText } from './guidance-core'

const CONFIG_PATH = 'prose-editor.json'
const STATUS_PATH = 'prose-editor-status.json'
const USER_PATH = 'core-patch-user.json'

type Effort = 'off' | 'low' | 'medium' | 'high'

interface ProseEditorConfig {
  enabled: boolean
  models: string[]
  editorConnectionId: string
  effort: Effort
  temperature: number
  maxTokens: number
  minRatio: number
  maxRatio: number
  timeoutMs: number
  skipGenerationTypes: string[]
}

const DEFAULT_CONFIG: ProseEditorConfig = {
  enabled: true,
  models: ['deepseek-v4.1-flash-1017'],
  editorConnectionId: '',
  effort: 'low',
  temperature: 0.35,
  maxTokens: 8000,
  minRatio: 0.55,
  maxRatio: 1.7,
  timeoutMs: 180000,
  skipGenerationTypes: ['impersonate', 'quiet'],
}

interface Job {
  generationId: string
  chatId: string
  messageId: string
  raw: string
  source: string
  userId: string
  model: string
  generationType: string
  queuedAt: number
}

interface LastRun {
  at: number
  chatId: string
  messageId: string
  model: string
  generationType: string
  beforeChars: number
  afterChars: number
  beforeWords: number
  afterWords: number
  durationMs: number
  ok: boolean
  edited: boolean
  error?: string
}

const EDITOR_SYSTEM = `You are the line editor for one reply in a long-running interactive roleplay. You receive an assistant reply: prose, markup, and a Story Data block. Rewrite it to remove the AI-writing tics below while preserving every story fact, every action in order, every line of dialogue, every HTML tag and its colour, and the complete Story Data block.

Remove these tics:
1. Narrator commentary: cut any clause or sentence that explains what a detail, gesture, object, or line of dialogue means, shows, reveals, or signifies. Delete the gloss. Do not replace it with a new gloss.
2. Explanatory comparisons: cut every "as if", "as though", "like a ...", "the way ...", and every simile or metaphor that describes or elevates. Plain sensory detail only. At most one plain comparison in the whole reply.
3. Negation-first reveals: no "It is not X. It is Y.", "not X but Y", "isn't X, it's Y", "less like X, more like Y". State the condition directly.
4. Object agency: a room, light, mirror, book, arithmetic, silence, or a feeling must not read, wait, explain, hold its breath, hide, show, answer, or give. People and animals act; objects are acted on or simply are.
5. Label-first or deferred nouns: cut "the kind of", "the sort of", "the one who", "what mattered was", "one thing", "the truth is", "the real reason". Name the thing outright. Also rewrite "the X is the one that..." as a direct action.
6. Fragment cadence and aphoristic closers: no runs of short punchy fragments, no one-line paragraphs, no closing sentence that summarizes or balances the scene. End on a plain action or an unanswered spoken line.
7. Speech reporting: remove every "she said", "he asks", "she murmurs", "she says it plainly", and every clause that reports how a line was delivered. Dialogue stays beside a concrete action or stands alone. Do not replace a removed reporting clause with a new one.
8. Asterisk narration: narration is plain text. Remove asterisks around narration; italics are for a thought only.
9. Coy or thesis-shaped headers: no bold or italic topic labels, no "The one X that..." heading, no "What X really means". Begin inside the scene.
10. Straw-man knockdowns: never set up an obvious claim to knock it down ("the obvious reading is...", "one might think...", "of course..."). State what is true and move on.

Rules of the edit:
- If a sentence is already plain, leave it alone. Do not make the prose more flowery, clever, or literary.
- Keep the same tense, POV, character voices, and dialogue wording (you may trim a spoken line only if it is itself a narration-style gloss, never change its meaning).
- Keep the reply approximately its original length (within ten percent). Do not cut whole beats, plot, or physical description; replace a removed gloss with a plain physical fact only when a sentence would otherwise dangle.
- Preserve paragraph structure and line breaks. A <font> line starts on its own line; do not join dialogue onto the end of a preceding sentence, and do not merge paragraphs. If the reply has bare quoted dialogue that should be coloured, leave the wording and structure alone; do not invent tags or colours.
- Preserve all markup exactly: <font color="#RRGGBB">"spoken words"</font>, <span data-lf="...">...</span>, <flair ...>, and the <details><summary>Story Data</summary> ... </details> block. Never split a tag across lines. Do not change the Story Data block's fields or facts.
- The reply must still end with the complete Story Data block.
- Return only the edited reply. No preamble, notes, or explanation.

Examples of the edit:
- "The smile that follows says she doesn't mind the second answer." -> "She smiles." (or cut the sentence if an action follows)
- "She says it plainly, the way she'd mention the weather." -> cut the whole sentence; the dialogue stands alone.
- "Momo-chan is a dark comma on the windowsill." -> "Momo-chan lies on the windowsill, tail curled around her nose." (plain fact, no metaphor)
- "as though the arithmetic explains itself" -> cut the clause.
- "It is not fear. It is the old habit of checking the lock." -> "She checks the lock."
- "The white line is the one the designer pressed on her yesterday." -> "The designer pressed the white blouse yesterday."

Before you output, scan your edit once for these strings: says, said, the way, as if, as though, like a, the kind of, the sort of, one thing, not ... but, one might think, the obvious, the real. If any such construction remains in the narration, fix that sentence or cut it. Do not output until the narration is clean of them.`

const HAIKU_EDITOR_SYSTEM = `You are the line editor for one reply in a long-running interactive roleplay. You receive an assistant reply: prose, markup, and a Story Data block. Rewrite it to remove the AI-writing tics below while preserving every story fact, every action in order, every line of dialogue, every HTML tag and its colour, and the complete Story Data block.

Remove these tics:
1. Narrator commentary: cut any clause or sentence that explains what a detail, gesture, object, or line of dialogue means, shows, reveals, or signifies. Delete the gloss. Do not replace it with a new gloss.
2. Explanatory comparisons: cut every "as if", "as though", "like a ...", "the way ...", and every simile or metaphor that describes or elevates. Plain sensory detail only. At most one plain comparison in the whole reply.
3. Negation-first reveals: no "It is not X. It is Y.", "not X but Y", "isn't X, it's Y", "less like X, more like Y". State the condition directly.
4. Object agency: a room, light, mirror, book, arithmetic, silence, or a feeling must not read, wait, explain, hold its breath, hide, show, answer, or give. People and animals act; objects are acted on or simply are.
5. Label-first or deferred nouns: cut "the kind of", "the sort of", "the one who", "what mattered was", "one thing", "the truth is", "the real reason". Name the thing outright. Also rewrite "the X is the one that..." as a direct action.
6. Fragment cadence and aphoristic closers: no runs of short punchy fragments, no one-line paragraphs, no closing sentence that summarizes or balances the scene. End on a plain action or an unanswered spoken line.
7. Speech reporting: remove every "she said", "he asks", "she murmurs", "she says it plainly", and every clause that reports how a line was delivered. Dialogue stays beside a concrete action or stands alone. Do not replace a removed reporting clause with a new one.
8. Asterisk narration: narration is plain text. Remove asterisks around narration; italics are for a thought only.
9. Coy or thesis-shaped headers: no bold or italic topic labels, no "The one X that..." heading, no "What X really means". Begin inside the scene.
10. Straw-man knockdowns: never set up an obvious claim to knock it down ("the obvious reading is...", "one might think...", "of course..."). State what is true and move on.

Rules of the edit:
- If a sentence is already plain, leave it alone. Do not make the prose more flowery, clever, or literary.
- Keep the same tense, POV, character voices, and dialogue wording (you may trim a spoken line only if it is itself a narration-style gloss, never change its meaning).
- Keep the reply approximately its original length (within ten percent). Do not cut whole beats, plot, or physical description; replace a removed gloss with a plain physical fact only when a sentence would otherwise dangle.
- Preserve paragraph structure and line breaks. A <font> line starts on its own line; do not join dialogue onto the end of a preceding sentence, and do not merge paragraphs. If the reply has bare quoted dialogue that should be coloured, leave the wording and structure alone; do not invent tags or colours.
- Preserve all markup exactly: <font color="#RRGGBB">"spoken words"</font>, <span data-lf="...">...</span>, <flair ...>, and the <details><summary>Story Data</summary> ... </details> block. Never split a tag across lines. Do not change the Story Data block's fields or facts.
- The reply must still end with the complete Story Data block.
- Return only the edited reply. No preamble, notes, or explanation.

Examples of the edit:
- "The smile that follows says she doesn't mind the second answer." -> "She smiles." (or cut the sentence if an action follows)
- "She says it plainly, the way she'd mention the weather." -> cut the whole sentence; the dialogue stands alone.
- "Momo-chan is a dark comma on the windowsill." -> "Momo-chan lies on the windowsill, tail curled around her nose." (plain fact, no metaphor)
- "as though the arithmetic explains itself" -> cut the clause.
- "It is not fear. It is the old habit of checking the lock." -> "She checks the lock."
- "The white line is the one the designer pressed on her yesterday." -> "The designer pressed the white blouse yesterday."


Additional rules for this Haiku parity pass:
- Keep the source's narration/dialogue balance and sentence breath. Do not add dialogue; do not convert dialogue to narration or narration to dialogue. When a tic clause is cut, replace it with a plain physical fact of similar length; do not simply shorten the narration. Keep the reply within ten percent of its source length.
- In narration the user is "you". If the source calls the user he/him/his or "the man", rewrite those references to you/your/the user. Leave pronouns for other characters alone. Do not add the user's clothes, posture, or actions.
- If the source has a Story Data block, preserve it. If the source has none, append one at the end using exactly this standard shape, wrapped as <details><summary>Story Data</summary> ... </details>, with any <flair> line before it:
[ 🕰️ HH:MM AM/PM | CanonDay# - DayOfWeek | 📍 Location - Area | [emoji] Weather ]
TEMPO: SUSTAIN/DEVELOP/TURN - one line
Lead: names
WARDROBE: one line per lead
BODY: one line per lead
Fill the fields from the scene's own facts. If an exact hour or calendar day is not visible, use the plain time of day the scene states (for example "Evening") and leave out a field rather than inventing one. Never replace these fields with arbitrary keys. Use only facts visible in the reply. Do not cut prose to make room.
- Keep the same paragraph breaks. Do not merge paragraphs or join a <font> line to the previous sentence.

Before you output, scan your edit once for these strings: says, said, the way, as if, as though, like a, the kind of, the sort of, one thing, not ... but, one might think, the obvious, the real. If any such construction remains in the narration, fix that sentence or cut it. Do not output until the narration is clean of them.`

const TAG_NAMES = 'details|summary|font|flair|span'
const REPAIR_CLOSE_A = new RegExp('<\\s*/\\s*\\n+\\s*(' + TAG_NAMES + ')\\b', 'gi')
const REPAIR_CLOSE_B = new RegExp('<\\s*\\n+\\s*/\\s*(' + TAG_NAMES + ')\\b', 'gi')
const REPAIR_OPEN = new RegExp('<\\s*\\n+\\s*(' + TAG_NAMES + ')\\b', 'gi')

/** Join a `<` that OpenKodo split from a known tag name across a newline. */
export function repairTags(text: string): string {
  return String(text)
    .replace(REPAIR_CLOSE_A, (_m, name: string) => '</' + name)
    .replace(REPAIR_CLOSE_B, (_m, name: string) => '</' + name)
    .replace(REPAIR_OPEN, (_m, name: string) => '<' + name)
}

function wordCount(text: string): number {
  return (String(text).match(/\S+/g) || []).length
}

function hasStoryData(text: string): boolean {
  return /<details[^>]*>\s*<summary>\s*Story Data\s*<\/summary>/i.test(text)
    && /<\/details\s*>/i.test(text)
}

function normalizeConfig(raw: unknown): ProseEditorConfig {
  const base: ProseEditorConfig = { ...DEFAULT_CONFIG, models: [...DEFAULT_CONFIG.models], skipGenerationTypes: [...DEFAULT_CONFIG.skipGenerationTypes] }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base
  const r = raw as Record<string, any>
  if (typeof r.enabled === 'boolean') base.enabled = r.enabled
  if (Array.isArray(r.models)) base.models = r.models.filter((x: unknown) => typeof x === 'string' && x.trim()).map((x: string) => x.trim())
  if (typeof r.editorConnectionId === 'string') base.editorConnectionId = r.editorConnectionId
  if (r.effort === 'off' || r.effort === 'low' || r.effort === 'medium' || r.effort === 'high') base.effort = r.effort
  const num = (v: unknown, fb: number, min: number, max: number): number => {
    const n = Number(v)
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fb
  }
  base.temperature = num(r.temperature, base.temperature, 0, 2)
  base.maxTokens = Math.round(num(r.maxTokens, base.maxTokens, 256, 100000))
  base.minRatio = num(r.minRatio, base.minRatio, 0.2, 1)
  base.maxRatio = num(r.maxRatio, base.maxRatio, 1, 5)
  base.timeoutMs = Math.round(num(r.timeoutMs, base.timeoutMs, 10000, 600000))
  if (Array.isArray(r.skipGenerationTypes)) base.skipGenerationTypes = r.skipGenerationTypes.filter((x: unknown) => typeof x === 'string')
  return base
}

function modelMatches(model: unknown, patterns: string[]): boolean {
  if (typeof model !== 'string' || !model) return false
  const short = model.includes('/') ? model.slice(model.lastIndexOf('/') + 1) : model
  return patterns.some((p) => model === p || short === p)
}

function log(spindle: any, level: 'info' | 'warn', message: string): void {
  try {
    spindle.log?.[level]?.(`[prose-editor] ${message}`)
  } catch {
    try { console.log(`[local_mods:prose-editor] ${message}`) } catch { /* ignore */ }
  }
}

export interface ProseEditorBackendHandle {
  commands: Array<{ id: string; label: string; description?: string }>
  invoke: (commandId: string, spindle: any) => Promise<boolean>
  dispose: () => void
}

export function installProseEditorBackend(spindle: any): ProseEditorBackendHandle {
  let disposed = false
  const disposers: Array<() => void> = []
  const started = new Map<string, { model: string; chatId: string; userId: string; generationType: string; backgroundSwipe: boolean }>()
  const done = new Set<string>()
  const DONE_LIMIT = 200
  const queue: Job[] = []
  let working = false
  let lastRuns: LastRun[] = []
  let lastRun: LastRun | null = null
  let stats = { attempted: 0, edited: 0, failed: 0 }

  async function readConfig(): Promise<ProseEditorConfig> {
    try {
      const raw = await spindle.storage.getJson(CONFIG_PATH, { fallback: null })
      return normalizeConfig(raw)
    } catch (err: any) {
      log(spindle, 'warn', `config read failed: ${err?.message ?? err}`)
      return normalizeConfig(null)
    }
  }

  async function writeStatus(): Promise<void> {
    try {
      await spindle.storage.setJson(STATUS_PATH, { stats, last: lastRuns.slice(0, 20) }, { indent: 2 })
    } catch {
      /* status is diagnostic only */
    }
  }

  async function record(run: LastRun): Promise<void> {
    lastRun = run
    lastRuns = [run, ...lastRuns].slice(0, 20)
    await writeStatus()
  }

  async function fallbackUserId(): Promise<string> {
    try {
      const data = await spindle.storage.getJson(USER_PATH, { fallback: null })
      if (data && typeof data.userId === 'string') return data.userId
    } catch {
      /* ignore */
    }
    return ''
  }

  async function connectionsFor(userId: string): Promise<any[]> {
    const list = await spindle.connections.list(userId)
    return Array.isArray(list) ? list : []
  }

  async function editorConnection(userId: string, cfg: ProseEditorConfig): Promise<any | null> {
    const list = await connectionsFor(userId)
    if (cfg.editorConnectionId) {
      const exact = list.find((c) => c && c.id === cfg.editorConnectionId)
      if (exact) return exact
    }
    const byName = list.find((c) => c && /line editor/i.test(String(c.name || '')))
    return byName || null
  }

  async function editorMessages(source: string, systemText = EDITOR_SYSTEM): Promise<any[]> {
    return [
      { role: 'system', content: systemText },
      { role: 'user', content: 'Reply to edit:\n\n' + source },
    ]
  }

  async function callEditor(
    source: string,
    conn: any,
    cfg: ProseEditorConfig,
    userId: string,
    systemText: string,
    retryOf?: { previous: string; why: string },
  ): Promise<string> {
    const messages = await editorMessages(source, systemText)
    if (retryOf) {
      messages.push({ role: 'assistant', content: retryOf.previous })
      messages.push({
        role: 'user',
        content: `That edited draft failed validation: ${retryOf.why}. Return the complete edited reply again, same length as the original, preserving every beat and ending with the complete Story Data block.`,
      })
    }
    const request: Record<string, unknown> = {
      type: 'raw',
      messages,
      connection_id: conn.id,
      parameters: {
        temperature: cfg.temperature,
        top_p: 0.95,
        max_tokens: cfg.maxTokens,
      },
      reasoning: cfg.effort === 'off' ? { source: 'off' } : { source: 'custom', effort: cfg.effort },
      userId,
      signal: AbortSignal.timeout(cfg.timeoutMs),
    }
    if (typeof conn.model === 'string' && conn.model) {
      request.model = conn.model
      ;(request.parameters as Record<string, unknown>).model = conn.model
    }
    const result = await spindle.generate.raw(request)
    return extractGeneratedText(result)
  }

  function validateEdit(source: string, out: string, cfg: ProseEditorConfig): string | null {
    if (!out.trim()) return 'the reply was empty'
    if (hasStoryData(source) && !hasStoryData(out)) return 'the Story Data block is missing'
    const sw = wordCount(source)
    const ow = wordCount(out)
    if (sw > 0 && ow < sw * cfg.minRatio) return `the reply shrank from ${sw} to ${ow} words`
    if (sw > 0 && ow > sw * cfg.maxRatio) return `the reply grew from ${sw} to ${ow} words`
    return null
  }

  async function currentContent(chatId: string, messageId: string): Promise<string | null> {
    try {
      const list = await spindle.chat.getMessages(chatId, { tail: 20, light: true })
      const arr = Array.isArray(list) ? list : []
      const hit = arr.find((m: any) => m && m.id === messageId)
      return hit && typeof hit.content === 'string' ? hit.content : null
    } catch {
      return null
    }
  }

  async function processJob(job: Job): Promise<void> {
    const t0 = Date.now()
    const cfg = await readConfig()
    if (!cfg.enabled) return
    const source = repairTags(job.raw)
    const base: LastRun = {
      at: Date.now(), chatId: job.chatId, messageId: job.messageId, model: job.model,
      generationType: job.generationType, beforeChars: job.raw.length, afterChars: job.raw.length,
      beforeWords: wordCount(source), afterWords: wordCount(source), durationMs: 0,
      ok: false, edited: false,
    }
    stats.attempted += 1
    try {
      const conn = await editorConnection(job.userId, cfg)
      if (!conn) throw new Error('no OpenKodo line-editor connection found')
      const editorSystem = job.model === 'claude-haiku-5-5' ? HAIKU_EDITOR_SYSTEM : EDITOR_SYSTEM
      let out = await callEditor(source, conn, cfg, job.userId, editorSystem)
      out = repairTags(out)
      let problem = validateEdit(source, out, cfg)
      if (problem) {
        const retry = await callEditor(source, conn, cfg, job.userId, editorSystem, { previous: out, why: problem })
        out = repairTags(retry)
        problem = validateEdit(source, out, cfg)
      }
      if (problem) throw new Error(problem)
      const edited = out.trim()
      if (edited === job.raw.trim()) {
        base.ok = true
        base.durationMs = Date.now() - t0
        base.afterChars = edited.length
        base.afterWords = wordCount(edited)
        stats.edited += 1
        await record({ ...base, edited: false })
        log(spindle, 'info', `${job.messageId} unchanged (${base.durationMs}ms)`)
        return
      }
      const cur = await currentContent(job.chatId, job.messageId)
      if (cur !== null && cur.trim() !== job.raw.trim()) {
        throw new Error('message changed while the edit was in flight; left it alone')
      }
      await spindle.chat.updateMessage(job.chatId, job.messageId, { content: edited })
      base.ok = true
      base.edited = true
      base.durationMs = Date.now() - t0
      base.afterChars = edited.length
      base.afterWords = wordCount(edited)
      stats.edited += 1
      await record(base)
      log(spindle, 'info', `${job.messageId} edited ${base.beforeWords}->${base.afterWords} words in ${base.durationMs}ms`)
    } catch (err: any) {
      const message = err?.message ?? String(err)
      base.error = message
      base.durationMs = Date.now() - t0
      stats.failed += 1
      // If the editor failed but the raw reply had split tags, at least make
      // the markup renderable. Never replace anything else.
      if (source !== job.raw) {
        try {
          const cur = await currentContent(job.chatId, job.messageId)
          if (cur === null || cur.trim() === job.raw.trim()) {
            await spindle.chat.updateMessage(job.chatId, job.messageId, { content: source })
            base.edited = true
          }
        } catch {
          /* leave the original */
        }
      }
      await record(base)
      log(spindle, 'warn', `${job.messageId} not edited: ${message}`)
    }
  }

  async function pump(): Promise<void> {
    if (working || disposed) return
    working = true
    try {
      while (queue.length && !disposed) {
        const job = queue.shift() as Job
        await processJob(job)
      }
    } finally {
      working = false
    }
  }

  try {
    disposers.push(spindle.on('GENERATION_STARTED', (payload: any, userId?: string) => {
      try {
        if (!payload || !payload.generationId) return
        const backgroundSwipe = payload.backgroundSwipe === true
        started.set(String(payload.generationId), {
          model: String(payload.model || ''),
          chatId: String(payload.chatId || ''),
          userId: typeof userId === 'string' ? userId : '',
          generationType: String(payload.generationType || 'normal'),
          backgroundSwipe,
        })
      } catch {
        /* event handlers must never throw */
      }
    }))
  } catch (err: any) {
    log(spindle, 'warn', `GENERATION_STARTED subscription failed: ${err?.message ?? err}`)
  }

  try {
    disposers.push(spindle.on('GENERATION_STOPPED', (payload: any) => {
      try {
        if (payload && payload.generationId) started.delete(String(payload.generationId))
      } catch {
        /* ignore */
      }
    }))
  } catch (err: any) {
    log(spindle, 'warn', `GENERATION_STOPPED subscription failed: ${err?.message ?? err}`)
  }

  try {
    disposers.push(spindle.on('GENERATION_ENDED', (payload: any, userId?: string) => {
      void (async () => {
        try {
          if (!payload || payload.error || !payload.messageId || !payload.chatId) return
          const generatedId = String(payload.generationId || '')
          if (!generatedId || done.has(generatedId)) return
          const info = started.get(generatedId)
          started.delete(generatedId)
          if (!info) return
          const cfg = await readConfig()
          if (!cfg.enabled) return
          if (info.backgroundSwipe) return
          if (cfg.skipGenerationTypes.includes(info.generationType)) return
          if (!modelMatches(info.model, cfg.models)) return
          if (done.has(generatedId)) return
          done.add(generatedId)
          if (done.size > DONE_LIMIT) {
            const oldest = done.values().next().value
            if (typeof oldest === 'string') done.delete(oldest)
          }
          const raw = typeof payload.content === 'string' ? payload.content : ''
          if (!raw || raw.length < 200) return
          const job: Job = {
            generationId: generatedId,
            chatId: String(payload.chatId),
            messageId: String(payload.messageId),
            raw,
            source: repairTags(raw),
            userId: typeof userId === 'string' && userId ? userId : info.userId,
            model: info.model,
            generationType: info.generationType,
            queuedAt: Date.now(),
          }
          if (!job.userId) {
            const fallback = await fallbackUserId()
            if (fallback) job.userId = fallback
          }
          queue.push(job)
          if (queue.length > 8) queue.splice(0, queue.length - 8)
          void pump()
        } catch (err: any) {
          log(spindle, 'warn', `generation-end handler failed: ${err?.message ?? err}`)
        }
      })()
    }))
  } catch (err: any) {
    log(spindle, 'warn', `GENERATION_ENDED subscription failed: ${err?.message ?? err}`)
  }

  const commands = [
    {
      id: 'local_mods.prose_editor_status',
      label: 'Prose editor — status',
      description: 'Show the silent OpenKodo line editor state and last run',
    },
    {
      id: 'local_mods.prose_editor_toggle',
      label: 'Prose editor — toggle',
      description: 'Turn the silent OpenKodo line editor on or off',
    },
  ]

  async function invoke(commandId: string, api: any): Promise<boolean> {
    if (commandId !== 'local_mods.prose_editor_status' && commandId !== 'local_mods.prose_editor_toggle') return false
    const cfg = await readConfig()
    if (commandId === 'local_mods.prose_editor_toggle') {
      cfg.enabled = !cfg.enabled
      await api.storage.setJson(CONFIG_PATH, cfg, { indent: 2 })
      api.toast?.info?.(`Prose editor is now ${cfg.enabled ? 'on' : 'off'}.`, { title: 'Prose editor', duration: 9000 })
      return true
    }
    const conn = cfg.editorConnectionId ? cfg.editorConnectionId : 'auto'
    const last = lastRun
    const running = working ? 'busy' : 'idle'
    const detail = last
      ? `${last.ok ? (last.edited ? 'last edit ok' : 'last edit unchanged') : 'last edit failed'} · ${last.durationMs}ms${last.error ? ' · ' + last.error : ''}`
      : 'no run yet'
    api.toast?.info?.(
      [
        `state: ${cfg.enabled ? 'on' : 'off'} (${running})`,
        `watch models: ${cfg.models.join(', ') || '(none)'}`,
        `editor connection: ${conn}`,
        `effort: ${cfg.effort}; temperature: ${cfg.temperature}`,
        `runs: ${stats.attempted} attempted, ${stats.edited} edited, ${stats.failed} failed`,
        detail,
      ].join('\n'),
      { title: 'Prose editor', duration: 12000 },
    )
    return true
  }

  return {
    commands,
    invoke: async (commandId: string, api: any) => {
      try {
        return await invoke(commandId, api)
      } catch (err: any) {
        log(spindle, 'warn', `command failed: ${err?.message ?? err}`)
        return false
      }
    },
    dispose: () => {
      disposed = true
      for (const off of disposers.splice(0)) {
        try { off?.() } catch { /* ignore */ }
      }
      started.clear()
      queue.length = 0
    },
  }
}
