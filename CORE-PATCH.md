# Core patch: defer heavy extension frontends at boot

This is the one Local Mods change that touches the host source. It is owned here so it survives updates through Local Mods' probe/reapply and can be deactivated without editing any extension (Canvas, LumiAgent, Lumi Flair, LumiBooks, Prism stay enabled and untouched).

## What it does

`frontend/src/store/slices/spindle.ts` is the host extension-hydration loop. The patch inserts two marker-wrapped blocks:

- A small helper at module scope:
  `const LOCAL_MODS_DEFER_FRONTEND_MS = 3000`,
  `LOCAL_MODS_EAGER_FRONTENDS = new Set(['canvas', 'local_mods', 'lumiverse_suite'])`,
  and `localModsDeferBootFrontend(identifier)`.
- A call in `hydrateExtension` (only for `ext.enabled && ext.has_frontend`) that waits 3 seconds before requesting the frontend. A second `isCurrent()` check runs after the wait.

Result: the host shell extensions (**Canvas**, **Local Mods**, and `lumiverse_suite` if installed) load exactly as before; every other enabled extension frontend waits ~3 seconds (LumiAgent ~6MB JS, Lumi Flair effects, LumiBooks, Prism here). The browser console logs `[local-mods:defer-frontends] deferring "<id>"` and `loading deferred frontend "<id>"` so the order is visible.

**Canvas is deliberately eager.** Canvas owns the drawer shell and relocates the host tabs with programmatic clicks; deferring it would show the native UI and then swap it for Canvas after the delay. Its ~950ms script / ~4,000-node cost is therefore not removed by this patch. The only ways to reduce that are a Canvas feature/change or accepting the late shell swap.

## Files

- `src/defer-frontends-patch.ts` — pure text patch, marker definitions, anchor errors. This is the file to update if an upstream update moves/changes the hydration loop.
- `src/defer-frontends-runner.ts` — native runner (`dist/defer-frontends-runner.js`); edits the host source, runs the host frontend build, verifies the built bundle, logs, and restores source on failure.
- `src/defer-frontends-backend.ts` — Local Mods backend glue and status/apply/deactivate/converge messages.
- `spindle.json` — requests `native_execution` and declares `"native_runners": {"defer_frontends": "dist/defer-frontends-runner.js"}`. Version 0.12.0.
- `src/frontend.ts` — the "Deferred extension frontends" card in the Mods tab (Apply/Reapply, Deactivate, Reload page, Log).

## User controls

Local Mods → **Mods** → card **Deferred extension frontends**:

- **Apply** (desired off, not built) / **Reapply** (desired on, source or bundle missing) — writes the source blocks if needed, rebuilds `frontend/dist` with `bun run scripts/build-frontend.ts`, verifies the bundle contains `[local-mods:defer-frontends]`.
- **Deactivate** — removes the marker blocks, rebuilds, verifies the marker is gone. This restores stock boot order.
- **Reload page** — shown after a successful apply/deactivate. The current browser tab keeps the old bundle until reloaded.
- **Log** — shows the runner log tail in the card.
- The command-palette entries **Local Mods — status** and **Local Mods — reapply** include the probe (`core.defer_frontends`). Reapply only **converges** to the stored `desired` state: after a staging update it re-applies if the requested mode was on; it does not re-enable a mode you deactivated.

Requires the privileged **`native_execution`** grant on Local Mods (owner/admin; granted with explicit acknowledgement). Without it the card says permission-missing; grant it in Extensions → Local Mods and retry.

## State and logs (where to look after an update)

Everything durable lives under `data/extensions/local_mods/storage/` (the update path does not delete data):

| Path | Contents |
|---|---|
| `core-patches/defer-frontends.log` | Append-only, timestamped runner log: START/END action, source patched/restored, build exit/ms, build output tail, verification result, and the error code. Rotates at 2MB to `.log.1`. The header lists the marker and recovery hints. |
| `core-patches/defer-frontends.json` | `desired` (the user's requested state) and last apply/deactivate/build/result/error. `desired: true` + missing source is the normal post-update state. |
| `core-patches/defer-frontends.lock` | Held during build; stale after 5 minutes (a dead build is treated as stale and removed). |
| `core-patches/backups/spindle.ts.<timestamp>.bak` | Pre-edit source snapshots. |
| `core-patch-user.json` | Last signed-in account id, used by the startup probe and command-palette path (operator-installed extensions need an explicit `userId` for native runners). |

Backend stdout also mirrors each runner result as `[local_mods:core-patch] ...` under `[Spindle:local_mods]`, and the startup probe runs 10 seconds after the extension starts (so a fresh post-update boot records the missing state without applying anything).

### State values seen in the card / runner log

- `active` — source blocks present and bundle marker found. `desired` is true. Working.
- `off` — source and bundle both clean, desired false. Stock boot order.
- `needs-reapply` — desired true but neither source nor bundle has the patch. This is the normal state after a staging update resets `frontend/src` and rebuilds. Press **Reapply**.
- `source-only` — source patched, bundle lacks the marker (stale build). Press **Reapply**.
- `bundle-only` — an old bundle still has the marker while source does not. Reapply to rebuild clean, or Deactivate.
- `inconsistent` — only half the marker pair is present. Reapply repairs by stripping and reinserting both.
- `deactivate-pending` — bundle/source still patched while desired is false. Press **Deactivate** (or the reapply command) to converge.
- `permission-missing` / `user-missing` — grant `native_execution`, or open Local Mods once so the account id is persisted.
- `busy` — another apply/deactivate is running or its lock is fresh.
- `source-missing` / `setup-failed` — the runner could not find `frontend/src/store/slices/spindle.ts`; check the host root and the log.

### Failure handling

- `MODULE_ANCHOR_NOT_FOUND` — upstream no longer has `const FRONTEND_HYDRATION_CONCURRENCY = 4` in `frontend/src/store/slices/spindle.ts`.
- `CALL_ANCHOR_NOT_FOUND` — upstream changed the `hydrateExtension` shape; expected `const hydrateExtension = async (ext: typeof extensions[number]) => {` followed by `if (!isCurrent()) return` and `const status = get().extensionOperationStatus`.
- `PATCH_BLOCK_MALFORMED` — a marker pair is incomplete; apply refuses to guess.
- Build failure or missing/remaining marker after build — the runner restores the pre-edit source, logs the build output tail and the exact verification result, and leaves the error in the card/log. Source is never left patched without the matching built bundle (and vice versa on deactivate).

If an anchor changed: edit `src/defer-frontends-patch.ts` (the two regexes and the inserted block), run `bun test tests/defer-frontends.test.ts`, rebuild the extension bundles (backend, frontend, runner), restart Local Mods, then press Reapply in the Mods tab. Test the simulated-update flow: reset the host source, rebuild frontend clean, confirm the card says `needs-reapply`, press Reapply, confirm `active`.

## Measured effect (2026-12-19, dry run 14s, all six enabled extensions, chat page)

- Long-animation frames: first 3s **2008ms / 714ms blocking → 1535ms / 546ms**; 14s total **3231ms → 2803ms**. `from3to6` dropped 1223ms → 585ms; the deferred frontends' work moves to ~3.5–3.8s (logs confirm `lumi_flair`/`lumiagent` requested at ~3.5s, `lumi_books`/`prism` at ~3.7–3.8s).
- One measurement, not a synthetic benchmark; Canvas dominates the remaining first-3s cost (≈800–1000ms script in these runs), so expect roughly 0.4–0.5s initial blocking relief rather than a dramatic change.
- All six extensions stay enabled; their bundle requests still happen, just after the first interaction window.

## Changing the delay or the eager list

Edit `MODULE_LINES` / `LOCAL_MODS_EAGER_FRONTENDS` in `src/defer-frontends-patch.ts`, rebuild the runner bundle, then **Reapply**. The runner normalizes a previously applied block: `stripDeferFrontendsPatch` removes the old marker blocks and inserts the new definition. Do not hand-edit the host source while the patch is active; use Deactivate.
