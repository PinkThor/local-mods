/**
 * Local Mods — drawer tab UI.
 *
 * The `local_mods` ("Mods") tab shows the status of the hand-applied local
 * patches. The built-in Lorebook drawer tab is taken over by
 * `lorebook-workspace.ts`, which replaces its editor with a read/toggle
 * workspace and entry reader.
 *
 * Reads live state from the host REST API (same origin, session cookie) so the
 * panel always reflects reality rather than a cached guess. Registry mirrors
 * backend.ts; keep both lists in sync when adding a mod.
 */

import { setupGuidance } from './guidance-frontend'
import { setupLorebookWorkspace } from './lorebook-workspace'
import { installCardArt, readCardArtMode, writeCardArtMode } from './card-art'
import {
  installUiTweaks,
  readAudioMode,
  readRouletteMode,
  writeAudioMode,
  writeRouletteMode,
} from './ui-tweaks'
import {
  installConnectionsOverhaul,
  readConnectionsMode,
  writeConnectionsMode,
} from './connections-overhaul'

const style = `
.lm-root { display:flex; flex-direction:column; gap:10px; padding:14px; height:100%; overflow:auto; font-size:13px; }
.lm-head { display:flex; align-items:center; justify-content:space-between; gap:8px; }
.lm-title { font-weight:600; letter-spacing:.01em; }
.lm-sub { opacity:.6; font-size:11px; }
.lm-list { display:flex; flex-direction:column; gap:8px; }
.lm-card { border:1px solid rgba(255,255,255,.09); border-radius:10px; padding:10px 12px; display:flex; gap:10px; align-items:flex-start; background:rgba(255,255,255,.02); }
.lm-dot { width:8px; height:8px; border-radius:50%; margin-top:5px; flex:none; }
.lm-ok .lm-dot { background:#34d399; box-shadow:0 0 6px rgba(52,211,153,.7); }
.lm-miss .lm-dot { background:#ef4444; box-shadow:0 0 6px rgba(239,68,68,.7); }
.lm-off .lm-dot { background:#94a3b8; }
.lm-busy .lm-dot { background:#f59e0b; animation:lm-b 1s ease-in-out infinite; }
.lm-body { flex:1; min-width:0; }
.lm-name { font-weight:500; }
.lm-detail { opacity:.65; font-size:11.5px; margin-top:2px; word-break:break-word; }
.lm-kind { font-size:10px; text-transform:uppercase; letter-spacing:.06em; opacity:.45; margin-left:6px; }
.lm-actions { display:flex; gap:8px; align-items:center; }
.lm-actions-col { flex-direction:column; align-items:stretch; }
.lm-btn { border:1px solid rgba(255,255,255,.15); background:rgba(255,255,255,.06); color:inherit; border-radius:8px; padding:6px 12px; font:inherit; font-size:12px; cursor:pointer; }
.lm-btn:hover { background:rgba(255,255,255,.12); }
.lm-btn:disabled { opacity:.5; cursor:default; }
.lm-pre { margin:6px 0 0; padding:8px; max-height:220px; overflow:auto; border-radius:8px; border:1px solid rgba(255,255,255,.08); background:rgba(0,0,0,.25); color:inherit; font-family:ui-monospace,monospace; font-size:10.5px; line-height:1.45; white-space:pre-wrap; word-break:break-word; }
.lm-err { color:#fca5a5; font-size:11.5px; }
@keyframes lm-b { 0%,100%{opacity:.35} 50%{opacity:1} }
`

const ICON = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>`

const PRESET_NAME = 'SubQ Story - Re SLAVE 1'

interface ModView {
  id: string
  label: string
  kind: 'data' | 'code'
  ok: boolean
  detail: string
  fixable: boolean
}

async function jget(path: string): Promise<any> {
  const res = await fetch(path, { credentials: 'same-origin' })
  if (!res.ok) throw new Error(`${path} → HTTP ${res.status}`)
  return res.json()
}

async function collect(): Promise<ModView[]> {
  const [presets, conns] = await Promise.all([
    jget('/api/v1/presets?limit=200'),
    jget('/api/v1/connections'),
  ])
  const preset = (presets.data ?? []).find((p: any) => p.name === PRESET_NAME)
  const subq = (conns.data ?? []).filter((c: any) => String(c.provider).toLowerCase() === 'subq')

  const views: ModView[] = []

  views.push({
    id: 'guidance.composer',
    label: 'Greeting guidance (composer action)',
    kind: 'code',
    ok: true,
    detail: 'interceptor + composer action registered; per-chat switch lives in the composer',
    fixable: false,
  })

  views.push({
    id: 'subq.connection',
    label: 'Connection profile "subq"',
    kind: 'data',
    ok: subq.length > 0,
    detail: subq.length ? `${subq[0].name} · ${subq[0].model ?? '?'}` : 'no connection with provider=subq',
    fixable: false,
  })

  views.push({
    id: 'subq.provider',
    label: 'SubQ provider (code patch)',
    kind: 'code',
    ok: subq.length > 0,
    detail: subq.length ? 'registered (a request would fail with "Unknown provider" if wiped)' : 'no subq connection to check',
    fixable: false,
  })

  if (!preset) {
    views.push({ id: 'preset.subq_story', label: `Preset "${PRESET_NAME}"`, kind: 'data', ok: false, detail: 'missing — reapply recreates it', fixable: true })
  } else {
    const so = preset.parameters?.samplerOverrides ?? {}
    const bad: string[] = []
    if (so.temperature !== 1) bad.push(`temperature=${so.temperature ?? 'unset'}`)
    if (!(so.maxTokens >= 16000)) bad.push(`maxTokens=${so.maxTokens ?? 'unset'}`)
    views.push({
      id: 'preset.subq_story',
      label: `Preset "${PRESET_NAME}"`,
      kind: 'data',
      ok: bad.length === 0,
      detail: bad.length ? `drifted: ${bad.join(', ')}` : `${preset.prompt_order?.length ?? 0} blocks · temp 1 · max 20000`,
      fixable: true,
    })
  }

  return views
}

async function reapplyPreset(): Promise<string> {
  const presets = await jget('/api/v1/presets?limit=200')
  const existing = (presets.data ?? []).find((p: any) => p.name === PRESET_NAME)
  const sampler = {
    enabled: true, maxTokens: 20000, contextSize: null, temperature: 1,
    topP: null, minP: null, topK: null, frequencyPenalty: null,
    presencePenalty: null, repetitionPenalty: null, streaming: true,
  }
  if (existing) {
    const res = await fetch(`/api/v1/presets/${encodeURIComponent(existing.id)}`, {
      method: 'PATCH',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ parameters: { ...(existing.parameters ?? {}), samplerOverrides: sampler } }),
    })
    if (!res.ok) throw new Error(`PATCH failed: HTTP ${res.status}`)
    return 'preset repaired'
  }
  const base = (presets.data ?? []).find((p: any) => p.name === 'Re SLAVE 1')
  if (!base) throw new Error('base preset "Re SLAVE 1" not found')
  const res = await fetch('/api/v1/presets', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: PRESET_NAME,
      provider: base.provider ?? 'loom',
      engine: base.engine ?? 'classic',
      parameters: { ...(base.parameters ?? {}), samplerOverrides: sampler },
      prompt_order: base.prompt_order ?? [],
      prompts: base.prompts ?? {},
      metadata: base.metadata ?? {},
    }),
  })
  if (!res.ok) throw new Error(`POST failed: HTTP ${res.status}`)
  return 'preset recreated from base'
}

function setupModsTab(ctx: any): () => void {
  ctx.dom.addStyle(style)

  const tab = ctx.ui.registerDrawerTab({
    id: 'local_mods',
    title: 'Local Mods',
    shortName: 'Mods',
    iconSvg: ICON,
    description: 'Status of locally patched mods and one-click repair',
    keywords: ['mods', 'patches', 'subq', 'status', 'reapply'],
  })

  const root = document.createElement('div')
  root.className = 'lm-root'

  const head = document.createElement('div')
  head.className = 'lm-head'
  const title = document.createElement('div')
  title.innerHTML = `<div class="lm-title">Local Mods</div><div class="lm-sub"></div>`
  const refresh = document.createElement('button')
  refresh.className = 'lm-btn'
  refresh.textContent = 'Refresh'
  head.append(title, refresh)

  const list = document.createElement('div')
  list.className = 'lm-list'

  const actions = document.createElement('div')
  actions.className = 'lm-actions'
  const reapply = document.createElement('button')
  reapply.className = 'lm-btn'
  reapply.textContent = 'Reapply data-side mods'
  actions.append(reapply)

  const art = document.createElement('div')
  art.className = 'lm-card lm-ok'
  const artBody = document.createElement('div')
  artBody.className = 'lm-body'
  const artName = document.createElement('div')
  artName.className = 'lm-name'
  artName.textContent = 'Card images'
  const artKind = document.createElement('span')
  artKind.className = 'lm-kind'
  artKind.textContent = 'ui'
  artName.append(artKind)
  const artDetail = document.createElement('div')
  artDetail.className = 'lm-detail'
  artBody.append(artName, artDetail)
  const artButton = document.createElement('button')
  artButton.className = 'lm-btn'
  artButton.type = 'button'
  artButton.title = 'blur all character card art; hover or focus a card to reveal it'
  art.append(artBody, artButton)
  function paintArt(): void {
    const mode = readCardArtMode()
    artButton.textContent = mode === 'blur' ? 'Blur all' : 'Shown'
    artDetail.textContent = mode === 'blur'
      ? 'Character card art is blurred until hovered or focused.'
      : 'Character card art is shown.'
  }
  artButton.addEventListener('click', () => {
    writeCardArtMode(readCardArtMode() === 'blur' ? 'shown' : 'blur')
    paintArt()
  })
  paintArt()

  const roulette = document.createElement('div')
  roulette.className = 'lm-card lm-ok'
  const rouletteBody = document.createElement('div')
  rouletteBody.className = 'lm-body'
  const rouletteName = document.createElement('div')
  rouletteName.className = 'lm-name'
  rouletteName.textContent = 'New Roulette button'
  const rouletteKind = document.createElement('span')
  rouletteKind.className = 'lm-kind'
  rouletteKind.textContent = 'ui'
  rouletteName.append(rouletteKind)
  const rouletteDetail = document.createElement('div')
  rouletteDetail.className = 'lm-detail'
  rouletteBody.append(rouletteName, rouletteDetail)
  const rouletteButton = document.createElement('button')
  rouletteButton.className = 'lm-btn'
  rouletteButton.type = 'button'
  rouletteButton.title = 'hide the New Roulette action in Connections'
  roulette.append(rouletteBody, rouletteButton)
  function paintRoulette(): void {
    const mode = readRouletteMode()
    rouletteButton.textContent = mode === 'hidden' ? 'Hidden' : 'Shown'
    rouletteDetail.textContent = mode === 'hidden'
      ? 'The New Roulette action is hidden from Connections.'
      : 'The New Roulette action is shown in Connections.'
  }
  rouletteButton.addEventListener('click', () => {
    writeRouletteMode(readRouletteMode() === 'hidden' ? 'shown' : 'hidden')
    paintRoulette()
  })
  paintRoulette()

  const audio = document.createElement('div')
  audio.className = 'lm-card lm-ok'
  const audioBody = document.createElement('div')
  audioBody.className = 'lm-body'
  const audioName = document.createElement('div')
  audioName.className = 'lm-name'
  audioName.textContent = 'Speech sections'
  const audioKind = document.createElement('span')
  audioKind.className = 'lm-kind'
  audioKind.textContent = 'ui'
  audioName.append(audioKind)
  const audioDetail = document.createElement('div')
  audioDetail.className = 'lm-detail'
  audioBody.append(audioName, audioDetail)
  const audioButton = document.createElement('button')
  audioButton.className = 'lm-btn'
  audioButton.type = 'button'
  audioButton.title = 'hide Speech-to-Text and Text-to-Speech in Connections'
  audio.append(audioBody, audioButton)
  function paintAudio(): void {
    const mode = readAudioMode()
    audioButton.textContent = mode === 'hidden' ? 'Hidden' : 'Shown'
    audioDetail.textContent = mode === 'hidden'
      ? 'Speech-to-Text and Text-to-Speech are hidden from Connections.'
      : 'Speech-to-Text and Text-to-Speech are shown in Connections.'
  }
  audioButton.addEventListener('click', () => {
    writeAudioMode(readAudioMode() === 'hidden' ? 'shown' : 'hidden')
    paintAudio()
  })
  paintAudio()

  const connections = document.createElement('div')
  connections.className = 'lm-card lm-ok'
  const connectionsBody = document.createElement('div')
  connectionsBody.className = 'lm-body'
  const connectionsName = document.createElement('div')
  connectionsName.className = 'lm-name'
  connectionsName.textContent = 'Connections layout'
  const connectionsKind = document.createElement('span')
  connectionsKind.className = 'lm-kind'
  connectionsKind.textContent = 'ui'
  connectionsName.append(connectionsKind)
  const connectionsDetail = document.createElement('div')
  connectionsDetail.className = 'lm-detail'
  connectionsBody.append(connectionsName, connectionsDetail)
  const connectionsButton = document.createElement('button')
  connectionsButton.className = 'lm-btn'
  connectionsButton.type = 'button'
  connectionsButton.title = 'toggle the collapsible category cards in Connections'
  connections.append(connectionsBody, connectionsButton)
  function paintConnections(): void {
    const mode = readConnectionsMode()
    connectionsButton.textContent = mode === 'overhaul' ? 'Overhaul' : 'Default'
    connectionsDetail.textContent = mode === 'overhaul'
      ? 'Category cards, counts and collapsible sections are on.'
      : 'Native stacked sections are shown.'
  }
  connectionsButton.addEventListener('click', () => {
    writeConnectionsMode(readConnectionsMode() === 'overhaul' ? 'default' : 'overhaul')
    paintConnections()
  })
  paintConnections()

  root.append(head, list, art, roulette, audio, connections, actions)
  tab.root.append(root)

  let views: ModView[] = []

  function render(): void {
    list.replaceChildren()
    for (const v of views) {
      const card = document.createElement('div')
      card.className = `lm-card ${v.ok ? 'lm-ok' : 'lm-miss'}`
      const dot = document.createElement('div')
      dot.className = 'lm-dot'
      const body = document.createElement('div')
      body.className = 'lm-body'
      const name = document.createElement('div')
      name.className = 'lm-name'
      name.textContent = v.label
      const kind = document.createElement('span')
      kind.className = 'lm-kind'
      kind.textContent = v.kind
      name.append(kind)
      const detail = document.createElement('div')
      detail.className = 'lm-detail'
      detail.textContent = v.detail
      body.append(name, detail)
      card.append(dot, body)
      list.append(card)
    }
    const okCount = views.filter((v) => v.ok).length
    title.querySelector('.lm-sub')!.textContent = `${okCount}/${views.length} applied`
    reapply.disabled = !views.some((v) => !v.ok && v.fixable)
  }

  async function load(): Promise<void> {
    title.querySelector('.lm-sub')!.textContent = 'checking…'
    try {
      views = await collect()
    } catch (err: any) {
      views = [{ id: 'error', label: 'Status check failed', kind: 'data', ok: false, detail: String(err?.message ?? err), fixable: false }]
    }
    render()
  }

  refresh.addEventListener('click', () => { void load() })

  reapply.addEventListener('click', async () => {
    reapply.disabled = true
    reapply.textContent = 'Repairing…'
    try {
      const message = await reapplyPreset()
      await load()
      reapply.textContent = message
      setTimeout(() => { reapply.textContent = 'Reapply data-side mods' }, 1800)
    } catch (err: any) {
      reapply.textContent = `Failed: ${err?.message ?? err}`
      setTimeout(() => { reapply.textContent = 'Reapply data-side mods' }, 2600)
    }
  })

  void load()
  return () => { tab.destroy?.() }
}

export function setup(ctx: any): () => void {
  const cardArt = installCardArt(ctx)
  const uiTweaks = installUiTweaks(ctx)
  const connections = installConnectionsOverhaul(ctx)
  const disposeMods = setupModsTab(ctx)
  const guidance = setupGuidance(ctx)
  const lorebook = setupLorebookWorkspace(ctx)

  return () => {
    cardArt()
    uiTweaks()
    connections()
    guidance.dispose()
    lorebook.dispose()
    disposeMods()
  }
}
