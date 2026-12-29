/**
 * Local Mods — status + reapply for local patches.
 *
 * The registry below is the extension point: add entries to MODS and they show
 * up in the status command automatically. Two kinds exist:
 *   - "data": writable through the spindle API (presets here). `apply()` repairs.
 *   - "code": source patches the extension CANNOT touch (fs/child_process are
 *     hard-blocked for extensions). `probe()` reports whether the patch is live
 *     and `remedy` says what to run.
 */

import { installGuidanceBackend } from "./guidance-backend";
import { installDeferFrontendsBackend } from "./defer-frontends-backend";
import { installProseEditorBackend } from "./prose-editor-backend";
import { installScheduleMapBridge } from "./schedule-map-bridge";

declare const spindle: any;

// The greeting-guidance feature lives in this extension on purpose: data/ is
// update-proof, and the interceptor + composer action are part of the same
// local mods surface.
let guidanceHandle: { dispose: () => void } | null = null;
try {
  guidanceHandle = installGuidanceBackend(spindle);
} catch (err: any) {
  log(`guidance failed to install: ${err?.message ?? err}`);
}

// Core boot-speed patch: edits only the host frontend loader source and
// rebuilds the frontend through a managed native runner. The Mods tab owns
// Apply/Reapply and Deactivate; this handle also feeds the status/reapply
// command palette entry.
const deferFrontends = installDeferFrontendsBackend(spindle);

// Schedule ↔ Map bridge: active only when lumi_scribe publishes its schedule
// state; the runner merges into an existing spindle_map chat document.
const scheduleMapBridge = installScheduleMapBridge(spindle);

type ProbeResult = { ok: boolean; detail: string };

interface ModEntry {
  id: string;
  label: string;
  kind: "data" | "code";
  probe: () => Promise<ProbeResult>;
  apply?: () => Promise<string>;
  remedy?: string;
}

const PRESET_NAME = "SubQ Story - Re SLAVE 1";
const BASE_PRESET_NAME = "Re SLAVE 1";

function log(message: string): void {
  try {
    console.log(`[local_mods] ${message}`);
  } catch {
    /* ignore */
  }
}

async function findPresetByName(name: string): Promise<any | null> {
  const page = await spindle.presets.list({ limit: 200 });
  const presets = page?.data ?? [];
  return presets.find((p: any) => p.name === name) ?? null;
}

async function subqConnections(): Promise<any[]> {
  const list = await spindle.connections.list();
  return (list ?? []).filter((c: any) => String(c.provider).toLowerCase() === "subq");
}

const MODS: ModEntry[] = [
  {
    id: "guidance.composer",
    label: "Greeting guidance (composer action)",
    kind: "code",
    async probe() {
      return guidanceHandle
        ? { ok: true, detail: "interceptor + composer action registered" }
        : { ok: false, detail: "failed to install" };
    },
    remedy: "restart the Local Mods extension",
  },
  {
    id: "subq.connection",
    label: 'Connection profile "subq"',
    kind: "data",
    async probe() {
      const conns = await subqConnections();
      if (conns.length === 0) return { ok: false, detail: "no connection with provider=subq" };
      const c = conns[0];
      return { ok: true, detail: `${c.name ?? c.id} · model ${c.model ?? "?"}` };
    },
  },
  {
    id: "core.defer_frontends",
    label: "Deferred extension frontends (core patch)",
    kind: "code",
    async probe() {
      const state = await deferFrontends.status();
      return { ok: state.converged === true, detail: state.detail };
    },
    async apply() {
      const state = await deferFrontends.converge();
      if (!state.ok) throw new Error(state.detail);
      return state.detail;
    },
    remedy: deferFrontends.remedy,
  },
  {
    id: "schedule.map_bridge",
    label: "Schedule ↔ Map bridge",
    kind: "code",
    async probe() {
      const state = await scheduleMapBridge.status();
      if (state.error) return { ok: false, detail: state.error };
      if (!state.lumiScribe) return { ok: true, detail: "lumi_scribe not installed (bridge idle)" };
      if (!state.spindleMap) return { ok: true, detail: "spindle_map not installed (bridge idle)" };
      return { ok: true, detail: "both installed; schedule sync active" };
    },
    remedy: "open Local Mods once so the signed-in account id is known",
  },
  {
    id: "subq.provider",
    label: "SubQ provider (code patch)",
    kind: "code",
    async probe() {
      const conns = await subqConnections();
      if (conns.length === 0) return { ok: false, detail: "no subq connection to probe" };
      try {
        const models = await spindle.connections.getModels(conns[0].id);
        return { ok: true, detail: `provider answers (${(models ?? []).length} models)` };
      } catch (err: any) {
        return { ok: false, detail: `provider unreachable: ${err?.message ?? err}` };
      }
    },
    remedy: "~/.local/share/lumiverse-subq/reapply.sh (extensions cannot touch fs)",
  },
  {
    id: "preset.subq_story",
    label: `Preset "${PRESET_NAME}"`,
    kind: "data",
    async probe() {
      const preset = await findPresetByName(PRESET_NAME);
      if (!preset) return { ok: false, detail: "missing" };
      const so = preset.parameters?.samplerOverrides ?? {};
      const problems: string[] = [];
      if (so.temperature !== 1) problems.push(`temperature=${so.temperature ?? "unset"}`);
      if (!(so.maxTokens >= 16000)) problems.push(`maxTokens=${so.maxTokens ?? "unset"}`);
      if (preset.name !== PRESET_NAME) problems.push("renamed");
      return problems.length
        ? { ok: false, detail: `drifted: ${problems.join(", ")}` }
        : { ok: true, detail: `${preset.prompt_order?.length ?? 0} blocks · temp 1 · max 20000` };
    },
    async apply() {
      const existing = await findPresetByName(PRESET_NAME);
      const sampler = {
        enabled: true,
        maxTokens: 20000,
        contextSize: null,
        temperature: 1,
        topP: null,
        minP: null,
        topK: null,
        frequencyPenalty: null,
        presencePenalty: null,
        repetitionPenalty: null,
        streaming: true,
      };
      if (existing) {
        await spindle.presets.update(existing.id, {
          name: PRESET_NAME,
          parameters: { ...(existing.parameters ?? {}), samplerOverrides: sampler },
          expected_cache_revision: existing.cache_revision ?? existing.parameters_cache_revision ?? 0,
        });
        return "preset repaired";
      }
      const base = await findPresetByName(BASE_PRESET_NAME);
      if (!base) throw new Error(`base preset "${BASE_PRESET_NAME}" not found`);
      await spindle.presets.create({
        name: PRESET_NAME,
        provider: base.provider ?? "loom",
        engine: base.engine ?? "classic",
        parameters: { ...(base.parameters ?? {}), samplerOverrides: sampler },
        prompt_order: base.prompt_order ?? [],
        prompts: base.prompts ?? {},
        metadata: base.metadata ?? {},
      });
      return "preset recreated from base";
    },
    remedy: "command: Local Mods — reapply",
  },
];

async function runStatus(): Promise<{ lines: string[]; okCount: number; total: number }> {
  const lines: string[] = [];
  let okCount = 0;
  for (const mod of MODS) {
    let result: ProbeResult;
    try {
      result = await mod.probe();
    } catch (err: any) {
      result = { ok: false, detail: `probe failed: ${err?.message ?? err}` };
    }
    if (result.ok) okCount++;
    const mark = result.ok ? "OK  " : "MISS";
    const hint = !result.ok && mod.remedy ? ` → ${mod.remedy}` : "";
    lines.push(`${mark} ${mod.label}: ${result.detail}${hint}`);
  }
  return { lines, okCount, total: MODS.length };
}

async function runReapply(): Promise<string[]> {
  const applied: string[] = [];
  for (const mod of MODS) {
    let state: ProbeResult;
    try {
      state = await mod.probe();
    } catch {
      state = { ok: false, detail: "probe failed" };
    }
    if (state.ok || !mod.apply) continue;
    try {
      applied.push(`${mod.id}: ${await mod.apply()}`);
    } catch (err: any) {
      applied.push(`${mod.id}: FAILED ${err?.message ?? err}`);
    }
  }
  return applied;
}

let proseEditor: ReturnType<typeof installProseEditorBackend> | null = null;
try {
  proseEditor = installProseEditorBackend(spindle);
} catch (err: any) {
  log(`prose editor failed to install: ${err?.message ?? err}`);
}

spindle.commands.register([
  { id: "local_mods.status", name: "Local Mods — status", description: "Check which local patches are live" },
  { id: "local_mods.reapply", name: "Local Mods — reapply", description: "Repair data-side local patches" },
  { id: "local_mods.sync_schedule_map", name: "Local Mods — sync Schedule to Map", description: "Merge lumi_scribe's story clock and agenda into spindle_map chat documents" },
  ...(proseEditor?.commands ?? []).map((entry) => ({ id: entry.id, name: entry.label, description: entry.description })),
]);

spindle.commands.onInvoked(async (commandId: string, _context?: any, origin?: any) => {
  // The native patch runner is account-scoped (operator install); commands
  // must pass the invoking account instead of relying on a previous tab.
  try { deferFrontends.setUser(origin?.userId ?? null) } catch { /* optional host surface */ }
  if (proseEditor && (await proseEditor.invoke(commandId, spindle))) return;
  if (commandId === "local_mods.status") {
    const { lines, okCount, total } = await runStatus();
    spindle.toast.info(lines.join("\n"), { title: `Local Mods ${okCount}/${total} ok`, duration: 12000 });
    return;
  }
  if (commandId === "local_mods.reapply") {
    const applied = await runReapply();
    if (applied.length === 0) {
      spindle.toast.success("Nothing to repair", { title: "Local Mods" });
    } else {
      spindle.toast.warning(applied.join("\n"), { title: "Local Mods — reapplied", duration: 12000 });
    }
    return;
  }
  if (commandId === "local_mods.sync_schedule_map") {
    const result = await scheduleMapBridge.syncNow(origin?.userId ?? null);
    if (result.ok === false) {
      spindle.toast.warning(String(result.error ?? "Schedule sync failed"), { title: "Local Mods" });
    } else if (result.skipped) {
      spindle.toast.info(`Skipped: ${result.skipped}`, { title: "Local Mods" });
    } else {
      const synced = Number(result.synced ?? (result.changed ? 1 : 0));
      spindle.toast.success(`Synced ${synced} chat${synced === 1 ? "" : "s"}`, { title: "Local Mods" });
    }
  }
});

log(`loaded ${MODS.length} mods`);
