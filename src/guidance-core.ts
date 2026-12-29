// =============================================================================
// Guidance — pure helpers shared by the backend and the tests.
//
// A character's greetings are an ordered run of chapters: first_mes is the
// opening, alternate_greetings are the later ones. Guidance keeps a pointer
// pair (current chapter, target chapter). Every reply is steered toward the
// target; Summon rewrites the target greeting into the next assistant turn and
// moves the target to the following greeting.
//
// No token budget is applied here on purpose: the target greeting is sent
// whole so the model can see its actual scene and mood.
// =============================================================================

export interface GuidanceGreeting {
  /** Original greeting index: 0 = first_mes, n = alternate_greetings[n - 1]. */
  index: number
  /** Raw greeting text, macros unresolved. */
  text: string
}

export interface GuidanceChat {
  id?: string
  character_id?: string
  metadata?: Record<string, unknown> | null
}

export interface GuidanceCharacter {
  id?: string
  name?: string
  first_mes?: string
  alternate_greetings?: string[]
}

export interface StoredGuidanceRoute {
  chatId: string
  characterId: string
  currentIndex: number
  targetIndex: number | null
  /** Whether every reply is steered toward the target. Off by default. */
  enabled?: boolean
  updatedAt?: number
}

export interface ResolvedGuidanceRoute {
  currentIndex: number
  targetIndex: number | null
  /** Guidance is opt-in per chat. */
  enabled: boolean
  /** False when the stored route belonged to another character (or was malformed). */
  characterMatches: boolean
}

/** [first_mes, ...alternate_greetings] with original indices; blank entries skipped. */
export function greetingsFromCharacter(character: GuidanceCharacter | null | undefined): GuidanceGreeting[] {
  const out: GuidanceGreeting[] = []
  if (typeof character?.first_mes === 'string' && character.first_mes.trim()) {
    out.push({ index: 0, text: character.first_mes })
  }
  const alts = Array.isArray(character?.alternate_greetings) ? character.alternate_greetings : []
  alts.forEach((text, i) => {
    if (typeof text === 'string' && text.trim()) out.push({ index: i + 1, text })
  })
  return out
}

/** Which greeting the chat opened with. Host metadata first, otherwise the earliest greeting. */
export function openingGreetingIndex(chat: GuidanceChat | null | undefined, greetings: readonly GuidanceGreeting[]): number {
  const meta = chat && chat.metadata && typeof chat.metadata === 'object' ? chat.metadata : null
  const raw = meta ? (meta as Record<string, unknown>).activeGreetingIndex : undefined
  if (typeof raw === 'number' && Number.isInteger(raw) && greetings.some((g) => g.index === raw)) return raw
  return greetings[0]?.index ?? 0
}

export function isGroupChat(chat: GuidanceChat | null | undefined): boolean {
  const meta = chat && chat.metadata && typeof chat.metadata === 'object' ? chat.metadata : null
  return !!meta && (meta as Record<string, unknown>).group === true
}

/** The next greeting in text order after `index`, or null when this was the last one. */
export function nextGreetingAfter(greetings: readonly GuidanceGreeting[], index: number): number | null {
  let next: number | null = null
  for (const g of greetings) {
    if (g.index <= index) continue
    if (next === null || g.index < next) next = g.index
  }
  return next
}

export function greetingAt(greetings: readonly GuidanceGreeting[], index: number | null | undefined): GuidanceGreeting | null {
  if (typeof index !== 'number') return null
  return greetings.find((g) => g.index === index) ?? null
}

/**
 * Work out the live pointer pair. A route saved for another character, or
 * pointing at a greeting that no longer exists, falls back to the opening
 * greeting and its next chapter. A stored null target is honoured: a final
 * greeting has no next chapter, so an explicit "done" must not be revived.
 */
export function resolveGuidanceRoute(
  raw: unknown,
  chatId: string,
  characterId: string,
  greetings: readonly GuidanceGreeting[],
  openingIndex: number,
): ResolvedGuidanceRoute {
  const exists = (value: unknown): value is number =>
    typeof value === 'number' && Number.isInteger(value) && greetings.some((g) => g.index === value)
  const r = raw && typeof raw === 'object' ? raw as Record<string, unknown> : null
  const sameCharacter = !!r && r.characterId === characterId
  const currentIndex = sameCharacter && exists(r!.currentIndex) ? r!.currentIndex as number : openingIndex
  let targetIndex: number | null
  if (sameCharacter && Object.prototype.hasOwnProperty.call(r, 'targetIndex')) {
    if (r!.targetIndex === null) targetIndex = null
    else if (exists(r!.targetIndex) && r!.targetIndex !== currentIndex) targetIndex = r!.targetIndex as number
    else targetIndex = nextGreetingAfter(greetings, currentIndex)
  } else {
    targetIndex = nextGreetingAfter(greetings, currentIndex)
  }
  return {
    currentIndex,
    targetIndex,
    enabled: sameCharacter && r!.enabled === true,
    characterMatches: sameCharacter && typeof r!.chatId === 'string' && r!.chatId === chatId,
  }
}

/**
 * The steering note. It carries the target greeting whole so its setting and
 * mood reach the model, and says plainly that this is a destination, not a
 * scene to open yet. No trimming: the user asked for the full content.
 */
export function buildGuidanceNote(targetText: string): string {
  const text = typeof targetText === 'string' ? targetText.trim() : ''
  if (!text) return ''
  return [
    'Guidance for the current beat: steer the story toward the upcoming scene below.',
    'Move toward its setting, situation, and mood through natural developments in the current scene.',
    'Do not skip ahead or begin that scene in this reply. Treat the upcoming scene as the destination only; do not quote or reproduce it now.',
    'Keep the existing narrative tense and voice.',
    '',
    'Upcoming scene:',
    text,
  ].join('\n')
}

/**
 * Appended text rides inside the user turn. Parentheses, not square brackets:
 * the host uses `[OOC: ...]` on the last user message for its own regen
 * feedback, and that shape is labelled as regen feedback in Prompt Breakdown.
 */
export function wrapGuidance(note: string): string {
  return `(OOC: ${note}\nDo not reply to this note.)`
}

export interface GuidanceMessageLike {
  role?: string
  content?: unknown
  __isChatHistory?: boolean
}

function hasText(content: unknown): boolean {
  if (typeof content === 'string') return content.trim().length > 0
  if (Array.isArray(content)) {
    return content.some((part) => !!part && typeof part === 'object' && typeof (part as { text?: unknown }).text === 'string' && (part as { text: string }).text.trim().length > 0)
  }
  return false
}

function appendText(content: unknown, suffix: string): unknown {
  if (typeof content === 'string') return content.length > 0 ? content + suffix : suffix.trimStart()
  if (Array.isArray(content)) return [...content, { type: 'text', text: suffix }]
  return suffix.trimStart()
}

export interface GuidanceInjection<M extends GuidanceMessageLike> {
  messages: M[]
  /** How the note reached the prompt. */
  appendedTo: 'user' | 'system'
  /** Index of an inserted system message, or null when appended to a user turn. */
  injectedIndex: number | null
}

/**
 * Splice the guidance into an assembled prompt. Prefer the latest user history
 * turn, which steers reliably and survives strict-alternation templates. If
 * the latest history turn belongs to the character (Continue, a group
 * member), fall back to a trailing system message instead of burying the note
 * mid-history. Pure: the input array is not touched.
 */
export function injectGuidance<M extends GuidanceMessageLike>(messages: readonly M[], note: string): GuidanceInjection<M> | null {
  if (!note.trim()) return null
  const history = messages
    .map((message, index) => ({ message, index }))
    .filter((entry) => entry.message.__isChatHistory === true && hasText(entry.message.content))
  let lastIndex = history.length > 0 ? history[history.length - 1]!.index : -1
  if (lastIndex === -1) {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i]!.role === 'user' && hasText(messages[i]!.content)) { lastIndex = i; break }
    }
  }
  if (lastIndex >= 0 && messages[lastIndex]!.role === 'user') {
    const out = [...messages]
    out[lastIndex] = { ...messages[lastIndex]!, content: appendText(messages[lastIndex]!.content, `\n\n${wrapGuidance(note)}`) } as M
    return { messages: out, appendedTo: 'user', injectedIndex: null }
  }
  const insertAt = history.length > 0 ? history[history.length - 1]!.index + 1 : messages.length
  const injected = { role: 'system', content: note } as unknown as M
  const out = [...messages]
  out.splice(insertAt, 0, injected)
  return { messages: out, appendedTo: 'system', injectedIndex: insertAt }
}

// ---------------------------------------------------------------------------
// Summon: rewrite one greeting into the next assistant turn.
// ---------------------------------------------------------------------------

export interface TranscriptTurn {
  role: string
  speaker?: string
  content: string
}

export function formatTranscript(turns: readonly TranscriptTurn[]): string {
  return turns
    .filter((turn) => typeof turn.content === 'string' && turn.content.trim().length > 0)
    .map((turn) => {
      const speaker = turn.speaker && turn.speaker.trim()
        ? turn.speaker.trim()
        : turn.role === 'assistant' ? 'Character' : turn.role === 'user' ? 'User' : turn.role
      return `${speaker}: ${turn.content.trim()}`
    })
    .join('\n\n')
}

const REWRITE_SYSTEM = [
  'You rewrite a roleplay character\'s upcoming greeting into the next in-character message of an ongoing chat.',
  'You receive the chat so far and the greeting for the upcoming scene.',
  'Write the next assistant message so that it:',
  '- continues directly from the last message in the chat, with no recap or meta commentary,',
  '- opens the upcoming scene and carries its setting, actions, important details, and its mood and tone,',
  '- fits what has already happened instead of contradicting or repeating it,',
  '- matches the chat\'s established narrative voice, tense, point of view, and formatting,',
  '- ends in a way that leaves room for the user to respond,',
  '- never mentions that it is a greeting, a rewrite, or an instruction.',
  'The greeting is source material to adapt, not a script to paste: rewrite it so it reads as the natural next turn.',
  'Output only the rewritten message.',
].join('\n')

/** Messages for the summon call. The greeting is included whole; no trimming. */
export function buildRewriteMessages(input: {
  transcript: readonly TranscriptTurn[]
  greeting: string
  characterName?: string | null
}): Array<{ role: 'system' | 'user'; content: string }> {
  const transcript = formatTranscript(input.transcript)
  const user = [
    'Chat so far:',
    transcript || '(The chat has just opened; there is no earlier exchange.)',
    '',
    'Upcoming greeting to rewrite:',
    input.greeting.trim(),
  ].join('\n')
  return [
    { role: 'system', content: REWRITE_SYSTEM },
    { role: 'user', content: user },
  ]
}

/** Pull the text out of the shapes `spindle.generate.raw` can return. */
export function extractGeneratedText(result: unknown): string {
  if (typeof result === 'string') return result.trim()
  if (!result || typeof result !== 'object') return ''
  const r = result as Record<string, unknown>
  if (typeof r.content === 'string') return r.content.trim()
  if (Array.isArray(r.content)) {
    const text = r.content
      .map((part) => part && typeof part === 'object' && typeof (part as { text?: unknown }).text === 'string' ? (part as { text: string }).text : '')
      .join('')
    if (text.trim()) return text.trim()
  }
  if (typeof r.text === 'string') return r.text.trim()
  const choices = r.choices
  if (Array.isArray(choices) && choices.length > 0) {
    const choice = choices[0] as { message?: { content?: unknown }; text?: unknown }
    if (typeof choice?.message?.content === 'string') return choice.message.content.trim()
    if (typeof choice?.text === 'string') return choice.text.trim()
  }
  return ''
}
