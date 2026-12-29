/**
 * Small sidebar tweaks that do not warrant touching Lumiverse core.
 *
 * The Connections manager has a second creation action, "New Roulette", next
 * to "New Connection". It is a separate feature the user does not use. The
 * button is the only button in the connections drawer whose direct child is
 * the lucide shuffle icon; roulette profile rows keep the same icon nested
 * inside a span, so this selector does not hide those rows.
 */

export type RouletteMode = 'hidden' | 'shown'
export type AudioMode = 'hidden' | 'shown'

const STORAGE_KEY = 'local_mods.roulette'
const ROOT_ATTR = 'data-local-mods-roulette'
const AUDIO_STORAGE_KEY = 'local_mods.audio'
const AUDIO_ROOT_ATTR = 'data-local-mods-audio'

export const UI_TWEAKS_STYLE = `
html[${ROOT_ATTR}="hidden"] .connections-stack button:has(> svg.lucide-shuffle),
html[${ROOT_ATTR}="hidden"] [data-spindle-drawer-tab="connections"] button:has(> svg.lucide-shuffle) {
  display: none !important;
}
/* ConnectionsPanel renders Speech-to-Text and Text-to-Speech as the last two
   direct section children of .connections-stack (SECTIONS map in
   ConnectionsPanel.tsx). Position keeps this locale-independent. */
html[${AUDIO_ROOT_ATTR}="hidden"] .connections-stack > section:nth-last-of-type(-n+2) {
  display: none !important;
}
`

export function readRouletteMode(): RouletteMode {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'shown' ? 'shown' : 'hidden'
  } catch {
    return 'hidden'
  }
}

export function applyRouletteMode(mode: RouletteMode): void {
  if (mode === 'shown') document.documentElement.removeAttribute(ROOT_ATTR)
  else document.documentElement.setAttribute(ROOT_ATTR, 'hidden')
}

export function writeRouletteMode(mode: RouletteMode): void {
  try {
    localStorage.setItem(STORAGE_KEY, mode)
  } catch {
    // The visibility still applies for this page if storage is unavailable.
  }
  applyRouletteMode(mode)
}

export function readAudioMode(): AudioMode {
  try {
    return localStorage.getItem(AUDIO_STORAGE_KEY) === 'shown' ? 'shown' : 'hidden'
  } catch {
    return 'hidden'
  }
}

export function applyAudioMode(mode: AudioMode): void {
  if (mode === 'shown') document.documentElement.removeAttribute(AUDIO_ROOT_ATTR)
  else document.documentElement.setAttribute(AUDIO_ROOT_ATTR, 'hidden')
}

export function writeAudioMode(mode: AudioMode): void {
  try {
    localStorage.setItem(AUDIO_STORAGE_KEY, mode)
  } catch {
    // The visibility still applies for this page if storage is unavailable.
  }
  applyAudioMode(mode)
}

export function installUiTweaks(ctx: any): () => void {
  const removeStyle = ctx.dom.addStyle(UI_TWEAKS_STYLE)
  applyRouletteMode(readRouletteMode())
  applyAudioMode(readAudioMode())
  return () => {
    removeStyle?.()
    document.documentElement.removeAttribute(ROOT_ATTR)
    document.documentElement.removeAttribute(AUDIO_ROOT_ATTR)
  }
}
