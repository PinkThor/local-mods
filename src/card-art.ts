/**
 * Card art veil — a local-mod CSS treatment for Lumiverse's character cards.
 *
 * The host renders card artwork as plain <img> elements inside the character
 * browser cards (marked by the Spindle character_browser_card_actions mount)
 * and the homepage library cards (button[aria-label^="Preview "] with
 * aria-pressed). The veil is CSS only: a blurred, slightly scaled image that
 * clears on hover or keyboard focus. No host files are patched and no image
 * bytes are requested differently.
 *
 * The mode is persisted in localStorage. Serving the bundle from `dist/` is
 * enough; this module is installed from frontend.ts at extension setup.
 */

export type CardArtMode = 'blur' | 'shown'

const STORAGE_KEY = 'local_mods.cardart'
const ROOT_ATTR = 'data-local-mods-cardart'

export const CARD_ART_STYLE = `
html[${ROOT_ATTR}="blur"] button[aria-label^="Preview "][aria-pressed] > span > img,
html[${ROOT_ATTR}="blur"] div:has(> span[data-spindle-mount="character_browser_card_actions"]) > div > img,
html[${ROOT_ATTR}="blur"] [data-spindle-mount="landing_recent_chats"] img {
  filter: blur(22px) saturate(.9) !important;
  transform: scale(1.12) !important;
  transition: filter .25s ease, transform .25s ease !important;
}
html[${ROOT_ATTR}="blur"] button[aria-label^="Preview "][aria-pressed]:hover > span > img,
html[${ROOT_ATTR}="blur"] button[aria-label^="Preview "][aria-pressed]:focus-visible > span > img,
html[${ROOT_ATTR}="blur"] div:has(> span[data-spindle-mount="character_browser_card_actions"]):hover > div > img,
html[${ROOT_ATTR}="blur"] div:has(> span[data-spindle-mount="character_browser_card_actions"]):focus-within > div > img,
html[${ROOT_ATTR}="blur"] [data-spindle-mount="landing_recent_chats"] div:has(> button > div > div > img):hover img,
html[${ROOT_ATTR}="blur"] [data-spindle-mount="landing_recent_chats"] img:hover {
  filter: blur(0) !important;
  transform: scale(1) !important;
}
@media (prefers-reduced-motion: reduce) {
  html[${ROOT_ATTR}="blur"] button[aria-label^="Preview "][aria-pressed] > span > img,
  html[${ROOT_ATTR}="blur"] div:has(> span[data-spindle-mount="character_browser_card_actions"]) > div > img,
  html[${ROOT_ATTR}="blur"] [data-spindle-mount="landing_recent_chats"] img {
    transition: none !important;
  }
}
`

export function readCardArtMode(): CardArtMode {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'shown' ? 'shown' : 'blur'
  } catch {
    return 'blur'
  }
}

export function applyCardArt(mode: CardArtMode): void {
  if (mode === 'shown') document.documentElement.removeAttribute(ROOT_ATTR)
  else document.documentElement.setAttribute(ROOT_ATTR, 'blur')
}

export function writeCardArtMode(mode: CardArtMode): void {
  try {
    localStorage.setItem(STORAGE_KEY, mode)
  } catch {
    // The veil still applies for this page even if storage is unavailable.
  }
  applyCardArt(mode)
}

export function installCardArt(ctx: any): () => void {
  const removeStyle = ctx.dom.addStyle(CARD_ART_STYLE)
  applyCardArt(readCardArtMode())
  return () => {
    removeStyle?.()
    document.documentElement.removeAttribute(ROOT_ATTR)
  }
}
