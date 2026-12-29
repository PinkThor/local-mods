// @bun
// src/defer-frontends-runner.ts
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  appendFileSync,
  writeFileSync
} from "fs";
import { dirname, join, relative, resolve } from "path";
import { spawnSync } from "child_process";

// src/defer-frontends-patch.ts
var DEFER_FRONTENDS_PATCH_VERSION = "v1";
var DEFER_FRONTENDS_LOG_PREFIX = "[local-mods:defer-frontends]";
var MODULE_START = "// [local-mods:defer-frontends:v1:start]";
var MODULE_END = "// [local-mods:defer-frontends:v1:end]";
var CALL_START = "// [local-mods:defer-frontends:v1:call:start]";
var CALL_END = "// [local-mods:defer-frontends:v1:call:end]";
var MODULE_LINES = [
  MODULE_START,
  "// Local Mods boot-speed patch: keep the shell frontends eager and hold the",
  "// other extension frontends back briefly so the first paint and first",
  "// interaction stay smooth. Canvas must stay eager (it owns the drawer shell);",
  "// Local Mods stays eager so its lazy panels and observers are active.",
  "// Deactivate from the Local Mods tab to restore stock boot order. Reapply",
  "// after a staging update resets frontend/src.",
  "const LOCAL_MODS_DEFER_FRONTEND_MS = 3000",
  "const LOCAL_MODS_EAGER_FRONTENDS = new Set(['canvas', 'local_mods', 'lumiverse_suite'])",
  "const localModsDeferBootFrontend = async (identifier: string): Promise<void> => {",
  "  if (LOCAL_MODS_EAGER_FRONTENDS.has(identifier)) return",
  '  console.info(`[local-mods:defer-frontends] deferring "${identifier}" for ${LOCAL_MODS_DEFER_FRONTEND_MS}ms during boot`)',
  "  await new Promise<void>((resolve) => setTimeout(resolve, LOCAL_MODS_DEFER_FRONTEND_MS))",
  '  console.info(`[local-mods:defer-frontends] loading deferred frontend "${identifier}"`)',
  "}",
  MODULE_END
];
function callLines(indent) {
  return [
    `${indent}${CALL_START}`,
    `${indent}if (ext.enabled && ext.has_frontend) {`,
    `${indent}  await localModsDeferBootFrontend(ext.identifier)`,
    `${indent}  if (!isCurrent()) return`,
    `${indent}}`,
    `${indent}${CALL_END}`
  ];
}

class DeferFrontendsPatchError extends Error {
  code;
  constructor(code, message) {
    super(message);
    this.code = code;
    this.name = "DeferFrontendsPatchError";
  }
}
function inspectDeferFrontendsPatch(source) {
  const moduleBlock = hasOrderedMarkers(source, MODULE_START, MODULE_END);
  const callBlock = hasOrderedMarkers(source, CALL_START, CALL_END);
  return { moduleBlock, callBlock, complete: moduleBlock && callBlock, partial: moduleBlock !== callBlock };
}
function hasOrderedMarkers(source, start, end) {
  const first = source.indexOf(start);
  if (first < 0)
    return false;
  return source.indexOf(end, first + start.length) >= 0;
}
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function removeBlock(source, start, end) {
  const startRe = new RegExp(`^[ \\t]*${escapeRegExp(start)}[^\\r\\n]*(?:\\r?\\n|$)`, "m");
  const startMatch = startRe.exec(source);
  if (!startMatch)
    return source;
  const endRe = new RegExp(`^[ \\t]*${escapeRegExp(end)}[^\\r\\n]*(?:\\r?\\n|$)`, "m");
  endRe.lastIndex = startMatch.index + startMatch[0].length;
  const endMatch = endRe.exec(source);
  if (!endMatch) {
    throw new DeferFrontendsPatchError("PATCH_BLOCK_MALFORMED", `${start} has no matching ${end} \u2014 the patch file is partially written or was edited by hand`);
  }
  return source.slice(0, startMatch.index) + source.slice(endMatch.index + endMatch[0].length);
}
function stripDeferFrontendsPatch(source) {
  const stripped = removeBlock(removeBlock(source, MODULE_START, MODULE_END), CALL_START, CALL_END);
  return { source: stripped, changed: stripped !== source };
}
function applyDeferFrontendsPatch(source) {
  const eol = source.includes(`\r
`) ? `\r
` : `
`;
  const before = inspectDeferFrontendsPatch(source);
  const { source: base } = stripDeferFrontendsPatch(source);
  const moduleAnchor = /^const FRONTEND_HYDRATION_CONCURRENCY = 4[ \t]*(?:\r?\n|$)/m;
  const moduleMatch = moduleAnchor.exec(base);
  if (!moduleMatch) {
    throw new DeferFrontendsPatchError("MODULE_ANCHOR_NOT_FOUND", "expected `const FRONTEND_HYDRATION_CONCURRENCY = 4` in frontend/src/store/slices/spindle.ts; upstream likely renamed or moved it");
  }
  const moduleBlock = MODULE_LINES.join(eol) + eol;
  let out = base.slice(0, moduleMatch.index + moduleMatch[0].length) + moduleBlock + base.slice(moduleMatch.index + moduleMatch[0].length);
  const callAnchor = /(const hydrateExtension = async \(ext: typeof extensions\[number\]\) => \{\r?\n)([ \t]+)(if \(!isCurrent\(\)\) return\r?\n)([ \t]+)(const status = get\(\)\.extensionOperationStatus)/;
  const callMatch = callAnchor.exec(out);
  if (!callMatch) {
    throw new DeferFrontendsPatchError("CALL_ANCHOR_NOT_FOUND", "expected `const hydrateExtension = async (ext: typeof extensions[number]) => {` followed by `if (!isCurrent()) return` and `const status = get().extensionOperationStatus`; upstream changed the hydration loop");
  }
  const indent = callMatch[2] ?? "            ";
  const insertion = callLines(indent).map((line) => line.endsWith(eol) ? line : line + eol).join("");
  out = out.slice(0, callMatch.index) + callMatch[1] + callMatch[2] + callMatch[3] + insertion + callMatch[4] + callMatch[5] + out.slice(callMatch.index + callMatch[0].length);
  return {
    source: out,
    changed: out !== source,
    alreadyApplied: before.complete,
    hadPartial: before.partial
  };
}

// src/defer-frontends-runner.ts
var SOURCE_REL = "frontend/src/store/slices/spindle.ts";
var BUILD_SCRIPT = "scripts/build-frontend.ts";
var BUILD_TIMEOUT_MS = 50000;
var LOCK_STALE_MS = 5 * 60000;
var LOG_ROTATE_BYTES = 2 * 1024 * 1024;
var LOG_HEADER = [
  "# Local Mods core patch: defer extension frontends (v1)",
  "# Applies only to frontend/src/store/slices/spindle.ts + frontend/dist.",
  "# Actions: apply, deactivate, converge, status, readLog.",
  "# Markers: // [local-mods:defer-frontends:v1:start/end] and ...:call:start/end.",
  "# If an action failed: read the tail below; source is restored on build failure.",
  "# After a staging update re-run apply from Local Mods -> Mods (block is reset).",
  ""
].join(`
`);
function now() {
  return new Date().toISOString();
}
function findHostRoot(workdir) {
  let dir = resolve(workdir);
  for (let i = 0;i < 10; i++) {
    if (existsSync(join(dir, SOURCE_REL)) && existsSync(join(dir, "frontend", "package.json")))
      return dir;
    const parent = dirname(dir);
    if (parent === dir)
      break;
    dir = parent;
  }
  throw new Error(`host root not found above ${workdir} (looked for ${SOURCE_REL} + frontend/package.json)`);
}
function makePaths(workdir) {
  const hostRoot = findHostRoot(workdir);
  const storageDir = resolve(workdir, "..", "storage", "core-patches");
  return {
    workdir,
    hostRoot,
    sourcePath: join(hostRoot, SOURCE_REL),
    frontendDir: join(hostRoot, "frontend"),
    storageDir,
    logPath: join(storageDir, "defer-frontends.log"),
    statePath: join(storageDir, "defer-frontends.json"),
    lockPath: join(storageDir, "defer-frontends.lock"),
    backupDir: join(storageDir, "backups")
  };
}
function ensureDirs(paths) {
  mkdirSync(paths.storageDir, { recursive: true });
  mkdirSync(paths.backupDir, { recursive: true });
  if (!existsSync(paths.logPath) || statSync(paths.logPath).size === 0) {
    writeFileSync(paths.logPath, LOG_HEADER, "utf8");
  }
}
function log(paths, message) {
  try {
    ensureDirs(paths);
    if (statSync(paths.logPath).size > LOG_ROTATE_BYTES) {
      try {
        rmSync(`${paths.logPath}.1`, { force: true });
      } catch {}
      renameSync(paths.logPath, `${paths.logPath}.1`);
    }
    appendFileSync(paths.logPath, `${now()} ${message}
`, "utf8");
  } catch {}
}
function logBlock(paths, heading, text) {
  log(paths, `${heading}: ${text.length} chars`);
  const lines = text.replace(/\r/g, "").split(`
`);
  for (const line of lines.slice(-30))
    log(paths, `  | ${line}`);
}
function readJson(path, fallback) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return fallback;
  }
}
function readState(paths) {
  const state = readJson(paths.statePath, {});
  return {
    version: typeof state.version === "number" ? state.version : 1,
    desired: state.desired === true,
    ...typeof state.lastApplyAt === "string" ? { lastApplyAt: state.lastApplyAt } : {},
    ...typeof state.lastDeactivateAt === "string" ? { lastDeactivateAt: state.lastDeactivateAt } : {},
    ...typeof state.lastBuildMs === "number" ? { lastBuildMs: state.lastBuildMs } : {},
    ...typeof state.lastResult === "string" ? { lastResult: state.lastResult } : {},
    ...typeof state.lastError === "string" ? { lastError: state.lastError } : {}
  };
}
function writeFileAtomic(path, text, mode) {
  const temp = `${path}.tmp-${process.pid}-${Date.now()}`;
  writeFileSync(temp, text, { encoding: "utf8", mode });
  renameSync(temp, path);
}
function writeState(paths, state) {
  ensureDirs(paths);
  writeFileAtomic(paths.statePath, `${JSON.stringify(state, null, 2)}
`);
}
function lockAge(paths) {
  try {
    return Date.now() - statSync(paths.lockPath).mtimeMs;
  } catch {
    return null;
  }
}
function acquireLock(paths, action) {
  ensureDirs(paths);
  const age = lockAge(paths);
  if (age !== null) {
    if (age < LOCK_STALE_MS)
      return false;
    log(paths, `WARN stale lock (${Math.round(age / 1000)}s) removed before ${action}`);
    try {
      rmSync(paths.lockPath, { force: true });
    } catch {
      return false;
    }
  }
  try {
    writeFileSync(paths.lockPath, JSON.stringify({ action, pid: process.pid, startedAt: now() }), { encoding: "utf8", flag: "wx" });
    return true;
  } catch {
    return false;
  }
}
function releaseLock(paths) {
  try {
    rmSync(paths.lockPath, { force: true });
  } catch {}
}
function backupSource(paths, text) {
  ensureDirs(paths);
  const file = join(paths.backupDir, `spindle.ts.${new Date().toISOString().replace(/[:.]/g, "-")}.bak`);
  writeFileSync(file, text, "utf8");
  return file;
}
function bundleSearch(paths) {
  const dist = join(paths.hostRoot, "frontend", "dist");
  const files = [];
  const visit = (dir) => {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const path = join(dir, entry.name);
      if (entry.isDirectory())
        visit(path);
      else if (entry.isFile() && /\.(?:m?js|cjs)$/i.test(entry.name))
        files.push(path);
    }
  };
  visit(dist);
  for (const file of files) {
    let text = "";
    try {
      text = readFileSync(file, "utf8");
    } catch {
      continue;
    }
    if (text.includes(DEFER_FRONTENDS_LOG_PREFIX))
      return { found: true, file: relative(paths.hostRoot, file), scanned: files.length };
  }
  return { found: false, scanned: files.length };
}
function buildFrontend(paths) {
  const started = Date.now();
  const bunDir = dirname(process.execPath);
  const pathEnv = `${bunDir}:${process.env.PATH ?? ""}`;
  const result = spawnSync(process.execPath, ["run", BUILD_SCRIPT], {
    cwd: paths.frontendDir,
    env: { ...process.env, PATH: pathEnv },
    encoding: "utf8",
    timeout: BUILD_TIMEOUT_MS,
    maxBuffer: 16 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"]
  });
  const ms = Date.now() - started;
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`;
  const exitCode = typeof result.status === "number" ? result.status : null;
  const signal = result.signal ?? null;
  if (result.error) {
    return { ok: false, ms, exitCode, signal, output, error: String(result.error?.message ?? result.error) };
  }
  return { ok: exitCode === 0, ms, exitCode, signal, output };
}
function describeState(paths, desired) {
  let source = "";
  let sourceError = null;
  try {
    source = readFileSync(paths.sourcePath, "utf8");
  } catch (err) {
    sourceError = String(err?.message ?? err);
  }
  const inspection = sourceError ? { moduleBlock: false, callBlock: false, complete: false, partial: false } : inspectDeferFrontendsPatch(source);
  const bundle = bundleSearch(paths);
  const active = inspection.complete && bundle.found;
  let state;
  let detail;
  if (sourceError) {
    state = "source-missing";
    detail = `Cannot read ${paths.sourcePath}: ${sourceError}`;
  } else if (active) {
    state = desired ? "active" : "deactivate-pending";
    detail = desired ? `Applied: other extension frontends wait 3000ms at boot (Canvas and Local Mods stay eager). Built bundle contains the patch. Reload the page to use it.` : `The patch is still in source/bundle while the desired state is off; press Deactivate to rebuild the stock boot order.`;
  } else if (desired) {
    if (inspection.partial) {
      state = "inconsistent";
      detail = `Patch blocks are partially present (module=${inspection.moduleBlock}, call=${inspection.callBlock}); reapply to repair.`;
    } else if (inspection.complete && !bundle.found) {
      state = "source-only";
      detail = "Source is patched but the built bundle has no patch marker (stale build). Reapply to rebuild the frontend.";
    } else if (!inspection.complete && bundle.found) {
      state = "bundle-only";
      detail = "Built bundle still has the patch while source does not (update reset the source). Reapply to rebuild clean, or Deactivate to remove the old bundle.";
    } else {
      state = "needs-reapply";
      detail = `Patch is not in source or bundle (a staging update mostly reset it). Reapply to install; Canvas/Local Mods stay eager.`;
    }
  } else {
    state = "off";
    detail = "Deactivated: stock boot order (no deferred frontends). Log kept at core-patches/defer-frontends.log.";
  }
  return {
    ok: true,
    state,
    patchVersion: DEFER_FRONTENDS_PATCH_VERSION,
    desired,
    active,
    converged: state === "active" || state === "off",
    sourcePatched: inspection.complete,
    sourcePartial: inspection.partial,
    moduleBlock: inspection.moduleBlock,
    callBlock: inspection.callBlock,
    bundlePatched: bundle.found,
    bundleFile: bundle.file ?? null,
    sourcePath: paths.sourcePath,
    hostRoot: paths.hostRoot,
    logPath: paths.logPath,
    detail,
    ...sourceError ? { error: sourceError } : {}
  };
}
async function runAction(paths, action) {
  ensureDirs(paths);
  const state = readState(paths);
  const busy = lockAge(paths) !== null;
  if (action === "status") {
    const snapshot = describeState(paths, state.desired);
    if (busy)
      snapshot.busy = true;
    log(paths, `status desired=${state.desired} state=${snapshot.state} source=${snapshot.sourcePatched} bundle=${snapshot.bundlePatched}${busy ? " busy=true" : ""}`);
    return { ...snapshot, lastApplyAt: state.lastApplyAt ?? null, lastDeactivateAt: state.lastDeactivateAt ?? null, lastBuildMs: state.lastBuildMs ?? null, lastError: state.lastError ?? null };
  }
  if (action === "readLog") {
    let text = "";
    try {
      text = readFileSync(paths.logPath, "utf8");
    } catch {}
    return { ok: true, logPath: paths.logPath, log: text.slice(-32000) };
  }
  if (!["apply", "deactivate", "converge"].includes(action))
    return { ok: false, error: `unknown action: ${action}` };
  if (!acquireLock(paths, action)) {
    log(paths, `BUSY ${action}: another apply/deactivate holds the lock`);
    return { ok: false, state: "busy", error: "another patch operation is in progress", logPath: paths.logPath };
  }
  const targetDesired = action === "apply" ? true : action === "deactivate" ? false : state.desired;
  const nextState = {
    ...state,
    desired: targetDesired,
    ...action === "apply" ? { lastApplyAt: now() } : {},
    ...action === "deactivate" ? { lastDeactivateAt: now() } : {},
    lastResult: `${action}: started`
  };
  writeState(paths, nextState);
  log(paths, `START action=${action} targetDesired=${targetDesired} hostRoot=${paths.hostRoot}`);
  try {
    const result = action === "converge" ? await (targetDesired ? applyCore(paths) : deactivateCore(paths)) : action === "apply" ? await applyCore(paths) : await deactivateCore(paths);
    const snapshot = describeState(paths, targetDesired);
    const ok = result.ok === true;
    const finalState = {
      ...nextState,
      lastBuildMs: result.buildMs ?? nextState.lastBuildMs,
      lastResult: `${action}: ${ok ? "ok" : "failed"}`,
      ...ok ? {} : { lastError: result.error ?? "unknown error" }
    };
    writeState(paths, finalState);
    log(paths, `END action=${action} ok=${ok} state=${snapshot.state}${result.error ? ` error=${result.error}` : ""}`);
    return { ...result, ...snapshot, ok, ...result.error ? { error: result.error } : {} };
  } catch (err) {
    const message = err instanceof DeferFrontendsPatchError ? `${err.code}: ${err.message}` : String(err?.message ?? err);
    const finalState = { ...nextState, lastResult: `${action}: failed`, lastError: message };
    writeState(paths, finalState);
    const snapshot = describeState(paths, targetDesired);
    log(paths, `END action=${action} ok=false state=${snapshot.state} error=${message}`);
    return { ...snapshot, ok: false, error: message };
  } finally {
    releaseLock(paths);
  }
}
async function applyCore(paths) {
  const original = readFileSync(paths.sourcePath, "utf8");
  const inspection = inspectDeferFrontendsPatch(original);
  const beforeBundle = bundleSearch(paths);
  if (inspection.complete && beforeBundle.found) {
    log(paths, "apply: already active; no rebuild needed");
    return { ok: true };
  }
  const patched = applyDeferFrontendsPatch(original);
  let wroteSource = false;
  if (patched.changed) {
    const backup = backupSource(paths, original);
    log(paths, `apply: source patched (backup=${relative(paths.storageDir, backup)}, partialRepair=${patched.hadPartial})`);
    writeFileAtomic(paths.sourcePath, patched.source);
    wroteSource = true;
  } else {
    log(paths, `apply: source already carries both blocks (partialRepair=${patched.hadPartial}); rebuilding`);
  }
  const build = buildFrontend(paths);
  log(paths, `apply: build ok=${build.ok} ms=${build.ms} exit=${build.exitCode} signal=${build.signal}${build.error ? ` error=${build.error}` : ""}`);
  if (!build.ok) {
    if (wroteSource) {
      writeFileAtomic(paths.sourcePath, original);
      log(paths, "apply: build failed; original source restored");
    }
    logBlock(paths, "apply build output (tail)", build.output);
    return { ok: false, buildMs: build.ms, error: build.error ?? `frontend build failed (exit ${build.exitCode ?? "?"} ${build.signal ?? ""})`.trim() };
  }
  const afterBundle = bundleSearch(paths);
  if (!afterBundle.found) {
    if (wroteSource) {
      writeFileAtomic(paths.sourcePath, original);
      log(paths, "apply: build succeeded but bundle lacks the patch marker; original source restored");
    }
    log(paths, `apply: verification failed; scanned=${afterBundle.scanned} bundle files`);
    return { ok: false, buildMs: build.ms, error: `bundle verification failed: ${DEFER_FRONTENDS_LOG_PREFIX} not found in frontend/dist after build` };
  }
  logBlock(paths, "apply build output (tail)", build.output);
  log(paths, `apply: verified bundle=${afterBundle.file} (scanned ${afterBundle.scanned})`);
  return { ok: true, buildMs: build.ms };
}
async function deactivateCore(paths) {
  const original = readFileSync(paths.sourcePath, "utf8");
  const stripped = stripDeferFrontendsPatch(original);
  const beforeBundle = bundleSearch(paths);
  if (!stripped.changed && !beforeBundle.found) {
    log(paths, "deactivate: already off; no rebuild needed");
    return { ok: true };
  }
  if (stripped.changed) {
    const backup = backupSource(paths, original);
    log(paths, `deactivate: removing source blocks (backup=${relative(paths.storageDir, backup)})`);
    writeFileAtomic(paths.sourcePath, stripped.source);
  } else {
    log(paths, "deactivate: source already clean; rebuilding to remove bundle marker");
  }
  const build = buildFrontend(paths);
  log(paths, `deactivate: build ok=${build.ok} ms=${build.ms} exit=${build.exitCode} signal=${build.signal}${build.error ? ` error=${build.error}` : ""}`);
  if (!build.ok) {
    if (stripped.changed) {
      writeFileAtomic(paths.sourcePath, original);
      log(paths, "deactivate: build failed; original source restored");
    }
    logBlock(paths, "deactivate build output (tail)", build.output);
    return { ok: false, buildMs: build.ms, error: build.error ?? `frontend build failed (exit ${build.exitCode ?? "?"} ${build.signal ?? ""})`.trim() };
  }
  const afterBundle = bundleSearch(paths);
  if (afterBundle.found) {
    if (stripped.changed) {
      writeFileAtomic(paths.sourcePath, original);
      log(paths, "deactivate: build succeeded but bundle still contains patch marker; original source restored");
    }
    log(paths, `deactivate: verification failed; marker still at ${afterBundle.file}`);
    return { ok: false, buildMs: build.ms, error: `bundle verification failed: ${DEFER_FRONTENDS_LOG_PREFIX} still present at ${afterBundle.file}` };
  }
  logBlock(paths, "deactivate build output (tail)", build.output);
  log(paths, `deactivate: verified bundle has no patch marker (scanned ${afterBundle.scanned})`);
  return { ok: true, buildMs: build.ms };
}
function deferFrontendsRunner(context) {
  let paths = null;
  let setupError = null;
  try {
    paths = makePaths(context?.workdir || process.cwd());
    ensureDirs(paths);
  } catch (err) {
    setupError = String(err?.message ?? err);
  }
  return {
    async call(payload) {
      const action = payload && typeof payload === "object" && typeof payload.action === "string" ? String(payload.action) : "status";
      if (setupError || !paths) {
        return { ok: false, state: "setup-failed", error: setupError ?? "no paths", logPath: null };
      }
      return runAction(paths, action);
    },
    stop() {}
  };
}
export {
  deferFrontendsRunner as default
};
