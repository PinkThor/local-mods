# Local Mods

A Spindle extension that lives in `data/extensions/local_mods/`, not in the
Lumiverse source tree. That location is the whole point: the Operator update
path does `git stash -u` → `git reset --hard` → rebuild, and `data/` is
gitignored, so these changes survive every update. Nothing here patches core
files.

Ecco used to live in this extension; it is now its own extension in
`data/extensions/ecco/`.

## What it does

### Lorebook workspace (takes over the built-in Lorebook tab)

The extension replaces the content of Lumiverse's built-in Lorebook drawer tab
with a management and reading surface. It is deliberately **not an editor**:
there is no create, import, export, rename, delete, reorder, activation-setting
or entry-editing control anywhere in it. The books are produced by LumiBooks,
Proofsheet and card imports; this surface only decides what is included, what
is switched on, and shows the text.

- **Included / Available.** The book list has two groups. Included derives from
  the host's own state: `globalWorldBooks` setting, the active chat's
  `chat_world_book_ids`, and character/persona attachments from
  `GET /api/v1/chats/:id/world-books`. Available hides LumiBooks-generated
  books, `auto_managed_by_character` books, and the attached card books
  Proofsheet marks hidden. A **Show managed** link reveals them so a hidden
  book can still be found again and added deliberately.
- **Always / Chat.** Each book row has two inclusion toggles. They write the
  same host state the native panel writes (`PUT /api/v1/settings/globalWorldBooks`
  and `PUT /api/v1/chats/:id/world-books/:bookId`), so nothing is duplicated.
  Chat toggles are disabled with no active chat. Character/persona inclusion is
  shown as a `Card · <name>` / `Persona · <name>` source label and is not
  removable from here.
- **Entry on/off.** Every entry has a real switch. It calls
  `POST /api/v1/world-books/:id/entries/bulk` with `action: "set_enabled"` and
  sends the entry's expected revision, so a stale click is rejected instead of
  overwriting a concurrent edit. A conflict reloads the entry list.
- **Reader.** Selecting an entry opens a read-only view with its type,
  position/depth, order, priority, probability, group, primary and secondary
  keys, and the full content rendered with preserved newlines. Entry text is
  inserted as text, never HTML.
- The list is searchable (books by name/folder/source; entries by title, keys
  and content) and refreshes when the active chat changes or the tab is opened.

The native React subtree of the built-in tab stays mounted but hidden via a
scoped attribute/style; disabling the extension removes the overlay and leaves
the native panel visible again. On a host without
`ctx.ui.getBuiltInTabRoot`, the workspace falls back to registering its own
`Lore` drawer tab. It reads the same session-authenticated REST endpoints the
native panel uses; no Lumiverse source file is patched.

### Greeting guidance (composer action)

A flag button in the composer action bar (mounted in Spindle's `chat_actions`
slot, right beside Lumiverse's own Guided generations button) manages a
per-chat pointer pair: the current greeting and a target greeting, defaulting
to the greeting after the one the chat opened with.

- **Opt-in per chat.** The popover has a **Guide each reply** switch. It is
  off by default; while off, replies are not steered and Summon still works.
  While on, a note is appended to the last user turn telling the model to
  steer the current beat toward the target's scene and mood without jumping
  ahead. The target greeting is sent whole; there is no token budget or
  trimming.
- **Target picking.** The popover lists the card's greetings. Choosing one
  stores it as the target. **Skip target** moves to the following greeting
  without inserting a message.
- **Summon.** The primary action rewrites the target greeting into the next
  assistant turn with one `generate.raw` call on the default connection, then
  appends it with `spindle.chat.appendMessage(..., { triggerGeneration:
  false })`. The pointer moves to that greeting, and the target becomes the
  following greeting. After the final greeting is summoned, guidance stops.
- **UI.** The popover is a card: an on/off switch with state, a current →
  target row, a scrollable greeting picker with previews, the selected
  target's full scene, and Summon/Skip actions.
- **State.** Per user and chat in `userStorage` at
  `guidance/chats/<chatId>.json`; never written to the character card. The
  interceptor only reads cached state and splices the prompt; the rewrite runs
  only when the user presses Summon.
- **Solo chats only.** Group chats are left untouched and the popover says so.
- **Permissions.** `chat_mutation` is required to read the transcript and
  append the rewritten greeting (non-privileged, auto-granted). The extension
  does **not** ask for the broad `characters` permission: the frontend reads
  the active character through the host's session API and pushes its greetings
  to the backend. If a host lacks `ctx.characters.get`, granting `characters`
  lets the backend load them itself.

### Mods (drawer tab, "Mods")

The original status/reapply dashboard for the hand-applied SubQ patch. Kept as
it was.

### Sidebar UI tweaks

The Mods tab also holds local presentation tweaks that never patch Lumiverse
core:

- **Card images.** Character card art on the home page and character library
  is blurred until hovered or focused.
- **Connections cleanup.** The New Roulette action is hidden from the native
  Connections panel; Speech-to-Text and Text-to-Speech are hidden by default.
  Each has its own toggle.
- **Connections layout.** Secondary connection categories become collapsible
  cards with connection counts, while the primary LLM list stays open.
  New Connection is promoted over New Folder, and expanded sections remember
  their state. Connection create/edit forms get their own card, uppercase
  field labels, unified input styling and a sticky Cancel/Save row. Toggling
  this off restores the native stacked sections.

Each control persists in localStorage. The Connections styling is scoped to
the `connections-stack` root, and the collapse behavior is re-applied when
React re-renders rows or headings.

### UI startup cost (lazy panels)

The host mounts every registered drawer tab's root at boot, so building a
panel in `setup()` pays its DOM and network cost on every page load.

- **Mods** builds its cards and runs its status check on first open.
- **Guidance** keeps the composer button mounted, but appends its popover
  card to the document only when the popover is opened.

Activation is detected from the host drawer state, a trusted click on any
`[data-tab-id]` for the tab (the Canvas sidebar's own buttons do not update
the host drawer state), and a short visibility poll for the Canvas restore
case. Canvas parks the host drawer's tabs at boot with programmatic clicks;
those untrusted activations are ignored unless the tab is still the visible
drawer tab 600ms later, and a tab that is visible on screen is built by the
poll. This is what keeps the panels lazy with Canvas enabled.

### Schedule ↔ Map bridge

When both `lumi_scribe` (standalone Schedule) and `spindle_map` are installed,
`src/schedule-map-bridge.ts` keeps them intertwined without either extension
depending on the other:

- **Prompt block dedupe.** lumi_scribe publishes its per-chat Schedule block
  through the shared RPC pool (`lumi_scribe.schedule_state`). This extension's
  interceptor runs after both extensions' interceptors (priority 950) and
  replaces every `[Schedule]` system block with lumi_scribe's single canonical
  block, so the model never sees two schedule blocks.
- **Map state sync.** spindle_map's decision pipeline reads `storyClock` and
  `agendaItems` from its own chat document. The native runner
  `schedule_map_sync` (`src/schedule-map-sync-runner.ts`) merges lumi_scribe's
  values into an existing spindle_map chat document and resolves place labels
  against the map world's names/aliases. It never creates a map document.
  Sync runs debounced after chat events and
  on chat switch; the command palette entry **Local Mods — sync Schedule to
  Map** runs it on demand.
- **Single schedule owner.** lumi_scribe is the only extension that extracts,
  auto-pulls and mutates Schedule. spindle_map has no schedule extraction,
  auto-pull, prompt block or mutation surface; its chat document only keeps a
  synced `storyClock`/`agendaItems` mirror for the decision-pipeline place pin
  and location resolution.

## Adding a new local patch

Data-side fixes belong in `MODS` in `src/backend.ts` with a `probe()` and an
`apply()`. Code-side patches cannot be applied by an extension (fs and
child_process are blocked) — give them a `remedy` string instead.

## Permissions

`presets`, `generation`, `chats`, `chat_mutation`, `ui_panels`, `interceptor`,
plus `native_execution` for the optional core patch runner. `native_execution`
is privileged and needs the explicit owner/admin acknowledgement in the
Extensions panel (the runner edits host source and rebuilds the frontend);
without it the Deferred extension frontends card reports permission-missing and
does nothing.

## Rebuilding

The host serves `dist/frontend.js` and `dist/backend.js`, not `src/`. After
editing `src/`:

```bash
cd data/extensions/local_mods/repo
bun build src/backend.ts --outfile dist/backend.js --target bun
bun build src/frontend.ts  --outfile dist/frontend.js --target browser
bun build src/defer-frontends-runner.ts --outfile dist/defer-frontends-runner.js --target bun
bun build src/schedule-map-sync-runner.ts --outfile dist/schedule-map-sync-runner.js --target bun
```

Then restart the extension (Extensions panel → restart, or restart Lumiverse).
The frontend bundle is cache-keyed on size+mtime, so a rebuild is picked up on
the next page load without a hard refresh.

Both bundles are scanned by the host before serving
(`detectDangerousFrontendCapabilities` / `detectDangerousBackendCapabilities`).
Avoid `crypto.randomUUID` in frontend code — use `ctx.uuid.v4()`.

## Tests

```bash
# from the Lumiverse root
bun test data/extensions/local_mods/repo/tests/
```

- `lorebook-workspace.test.ts` — mounts the workspace over a stand-in built-in
  tab root and covers managed-book filtering, global/chat inclusion writes,
  entry switches, the read-only reader and the standalone-tab fallback.
- `guidance.test.ts` — greeting guidance state, prompt splicing, and the
  composer action.
- `defer-frontends.test.ts` — the core boot-speed patch runner and state.
- `connections-overhaul.test.ts` — the Connections layout tweak.
- `card-art.test.ts` — the card image blur tweak.
- `ui-tweaks.test.ts` — the sidebar UI toggles.

`lorebook-workspace.test.ts` needs `jsdom`, which resolves from
`frontend/node_modules`, so run the suite through the repo's bun (it walks up
to that install).

## Core boot-speed patch (deferred extension frontends, v0.12.0)

The Mods tab now carries **Deferred extension frontends**, the one Local Mods change that touches host source. It inserts two marker-wrapped blocks into `frontend/src/store/slices/spindle.ts` (the extension frontend hydration loop) so non-shell extension frontends wait 3000ms at boot. Canvas and Local Mods (and `lumiverse_suite`) stay eager — Canvas owns the drawer shell and deferring it would swap the UI after paint. The card exposes **Apply / Reapply**, **Deactivate**, **Reload page** and **Log**; the command-palette probe (`core.defer_frontends`) reports the same state and its reapply action converges to the stored `desired` state, so a deactivated patch is not silently re-enabled by an update reapply.

`src/defer-frontends-runner.ts` is a managed native runner (`native_execution` permission, owner-acknowledged): it edits the source, runs `bun run scripts/build-frontend.ts`, verifies `[local-mods:defer-frontends]` in `frontend/dist`, and restores the original source on build or verification failure. It logs every action to `data/extensions/local_mods/storage/core-patches/defer-frontends.log` (rotating), stores `desired`/last result in `.../defer-frontends.json`, keeps source backups, and the backend mirrors results in the host log. The startup probe runs 10 seconds after Local Mods starts so a staging update (which resets the source) leaves a clear `needs-reapply` record even if nobody opens the tab.

Full runbook, state table, failure codes, recovery steps and the 2026-12-19 measurements are in [CORE-PATCH.md](CORE-PATCH.md).
