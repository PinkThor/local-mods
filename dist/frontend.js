// src/guidance-frontend.ts
var FLAG_ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"></path><line x1="4" y1="22" x2="4" y2="15"></line></svg>`;
var STYLE = `
.lg-action {
  display: inline-flex; align-items: center; justify-content: center;
  width: 30px; height: 26px; padding: 0; flex: 0 0 auto;
  border: none; border-radius: 6px; background: transparent; cursor: pointer;
  color: var(--lumiverse-text-dim, rgba(230, 230, 240, 0.4));
  position: relative;
  transition: color 120ms ease, background 120ms ease;
}
.lg-action:hover {
  color: var(--lumiverse-text, rgba(230, 230, 240, 0.92));
  background: var(--lumiverse-fill, rgba(255, 255, 255, 0.06));
}
.lg-action[aria-expanded="true"] {
  color: var(--lumiverse-text, rgba(230, 230, 240, 0.92));
  background: var(--lumiverse-fill, rgba(255, 255, 255, 0.08));
}
.lg-action[data-enabled="true"] {
  color: var(--lumiverse-primary-text, var(--lumiverse-primary, #8c82ff));
}
.lg-action[data-enabled="true"]:hover {
  color: var(--lumiverse-primary-text, var(--lumiverse-primary, #8c82ff));
  background: color-mix(in srgb, var(--lumiverse-primary, #8c82ff) 12%, transparent);
}
.lg-action:focus-visible { outline: 2px solid var(--lumiverse-primary, #8c82ff); outline-offset: 1px; }
.lg-action svg { display: block; }
.lg-badge {
  position: absolute; top: -4px; right: -5px; min-width: 13px; height: 13px;
  padding: 0 3px; border-radius: 999px; box-sizing: border-box;
  background: var(--lumiverse-primary, rgba(140, 130, 255, 0.9));
  color: var(--lumiverse-primary-contrast, #fff);
  font-size: 9px; font-weight: 700; line-height: 13px; text-align: center;
  pointer-events: none;
}
.lg-badge[hidden] { display: none; }

.lg-pop {
  position: fixed; z-index: 10000; box-sizing: border-box;
  display: flex; flex-direction: column; gap: 12px; padding: 14px;
  border: 1px solid var(--lumiverse-border, rgba(255, 255, 255, 0.1));
  border-radius: 14px;
  background:
    linear-gradient(180deg, color-mix(in srgb, var(--lumiverse-bg-elevated) 92%, white 8%), var(--lumiverse-bg-elevated));
  background-color: var(--lumiverse-bg-elevated, rgba(35, 30, 48, 0.97));
  color: var(--lumiverse-text, rgba(230, 230, 240, 0.92));
  box-shadow: 0 18px 44px rgba(0, 0, 0, 0.42), 0 2px 8px rgba(0, 0, 0, 0.2);
  font-size: 12px; line-height: 1.45; overflow-y: auto;
  -webkit-backdrop-filter: blur(16px); backdrop-filter: blur(16px);
  animation: lg-pop-in 140ms ease-out;
}
.lg-pop[hidden] { display: none; }
@keyframes lg-pop-in {
  from { opacity: 0; transform: translateY(4px) scale(0.985); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

.lg-pop-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.lg-pop-heading { display: flex; align-items: flex-start; gap: 10px; min-width: 0; }
.lg-pop-icon {
  display: inline-flex; align-items: center; justify-content: center;
  width: 30px; height: 30px; flex: none; border-radius: 9px;
  color: var(--lumiverse-primary-text, var(--lumiverse-primary, #8c82ff));
  background: color-mix(in srgb, var(--lumiverse-primary, #8c82ff) 14%, transparent);
  border: 1px solid color-mix(in srgb, var(--lumiverse-primary, #8c82ff) 20%, transparent);
}
.lg-pop-icon svg { width: 15px; height: 15px; display: block; }
.lg-pop-title { font-weight: 700; font-size: 14px; letter-spacing: 0.01em; line-height: 1.25; }
.lg-pop-sub { margin-top: 2px; color: var(--lumiverse-text-dim, rgba(230, 230, 240, 0.6)); font-size: 11px; line-height: 1.35; }
.lg-close {
  display: inline-flex; align-items: center; justify-content: center;
  width: 24px; height: 24px; flex: none; padding: 0; border: none; border-radius: 7px;
  background: transparent; color: var(--lumiverse-text-dim, rgba(230, 230, 240, 0.5));
  font-size: 17px; line-height: 1; cursor: pointer;
}
.lg-close:hover { color: var(--lumiverse-text, rgba(230, 230, 240, 0.92)); background: var(--lumiverse-fill, rgba(255, 255, 255, 0.06)); }
.lg-close:focus-visible { outline: 2px solid var(--lumiverse-primary, #8c82ff); outline-offset: 1px; }

.lg-switch-row {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 10px 12px; border-radius: 11px;
  border: 1px solid var(--lumiverse-border, rgba(255, 255, 255, 0.1));
  background: var(--lumiverse-fill-subtle, rgba(255, 255, 255, 0.035));
  transition: border-color 120ms ease, background 120ms ease;
}
.lg-switch-row[data-on="true"] {
  border-color: color-mix(in srgb, var(--lumiverse-primary, #8c82ff) 42%, transparent);
  background: color-mix(in srgb, var(--lumiverse-primary, #8c82ff) 8%, transparent);
}
.lg-switch-row[hidden] { display: none; }
.lg-switch-copy { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.lg-switch-title { font-size: 12.5px; font-weight: 650; }
.lg-switch-sub { color: var(--lumiverse-text-dim, rgba(230, 230, 240, 0.58)); font-size: 10.5px; line-height: 1.35; }
.lg-switch { position: relative; display: inline-flex; width: 38px; height: 22px; flex: none; cursor: pointer; }
.lg-switch-input {
  position: absolute; inset: 0; z-index: 1; width: 100%; height: 100%;
  margin: 0; opacity: 0; cursor: pointer;
}
.lg-switch-input:disabled { cursor: default; }
.lg-switch-track {
  position: absolute; inset: 0; display: block; border-radius: 999px;
  border: 1px solid var(--lumiverse-border, rgba(255, 255, 255, 0.16));
  background: var(--lumiverse-fill-heavy, rgba(255, 255, 255, 0.1));
  transition: background 130ms ease, border-color 130ms ease;
}
.lg-switch-thumb {
  position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%;
  background: var(--lumiverse-text-dim, rgba(230, 230, 240, 0.65));
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
  transition: transform 140ms ease, background 130ms ease;
}
.lg-switch-input:checked + .lg-switch-track {
  background: var(--lumiverse-primary, #8c82ff);
  border-color: transparent;
}
.lg-switch-input:checked + .lg-switch-track .lg-switch-thumb {
  transform: translateX(16px);
  background: var(--lumiverse-primary-contrast, #fff);
}
.lg-switch-input:focus-visible + .lg-switch-track { outline: 2px solid var(--lumiverse-primary, #8c82ff); outline-offset: 2px; }
.lg-switch-input:disabled + .lg-switch-track { opacity: 0.55; }

.lg-route { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.lg-route[hidden] { display: none; }
.lg-pill {
  display: inline-flex; align-items: center; white-space: nowrap;
  padding: 2px 8px; border-radius: 999px; font-size: 10.5px; font-weight: 600;
  border: 1px solid var(--lumiverse-border, rgba(255, 255, 255, 0.1));
  color: var(--lumiverse-text-dim, rgba(230, 230, 240, 0.65));
  background: var(--lumiverse-fill-subtle, rgba(255, 255, 255, 0.035));
}
.lg-pill-target {
  color: var(--lumiverse-primary-contrast, #fff);
  background: var(--lumiverse-primary, #8c82ff);
  border-color: transparent;
}
.lg-arrow { color: var(--lumiverse-text-dim, rgba(230, 230, 240, 0.45)); font-size: 12px; }
.lg-status { color: var(--lumiverse-text-dim, rgba(230, 230, 240, 0.65)); font-size: 11.5px; line-height: 1.4; }
.lg-pop-error {
  padding: 8px 10px; border-radius: 9px; font-size: 11.5px;
  color: var(--lumiverse-danger, #f87171);
  background: color-mix(in srgb, var(--lumiverse-danger, #f87171) 10%, transparent);
  border: 1px solid color-mix(in srgb, var(--lumiverse-danger, #f87171) 24%, transparent);
}
.lg-pop-error[hidden] { display: none; }

.lg-field { display: flex; flex-direction: column; gap: 6px; }
.lg-field[hidden] { display: none; }
.lg-field-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
.lg-field-label {
  color: var(--lumiverse-text-dim, rgba(230, 230, 240, 0.55));
  font-size: 10px; font-weight: 700; letter-spacing: 0.055em; text-transform: uppercase;
}
.lg-field-meta { color: var(--lumiverse-text-dim, rgba(230, 230, 240, 0.5)); font-size: 10.5px; }
.lg-greetings {
  display: flex; flex-direction: column; gap: 6px;
  max-height: 208px; overflow-y: auto; padding-right: 2px;
}
.lg-greeting {
  display: flex; align-items: flex-start; gap: 10px; width: 100%; box-sizing: border-box;
  padding: 8px 10px; border-radius: 10px; border: 1px solid var(--lumiverse-border, rgba(255, 255, 255, 0.1));
  background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer;
  transition: border-color 120ms ease, background 120ms ease;
}
.lg-greeting:hover:not(:disabled) {
  border-color: var(--lumiverse-border-hover, rgba(255, 255, 255, 0.22));
  background: var(--lumiverse-fill, rgba(255, 255, 255, 0.05));
}
.lg-greeting[aria-pressed="true"] {
  border-color: var(--lumiverse-primary, #8c82ff);
  background: color-mix(in srgb, var(--lumiverse-primary, #8c82ff) 8%, transparent);
}
.lg-greeting:disabled { cursor: default; opacity: 0.62; }
.lg-greeting:focus-visible { outline: 2px solid var(--lumiverse-primary, #8c82ff); outline-offset: 1px; }
.lg-num {
  display: inline-flex; align-items: center; justify-content: center; flex: none;
  width: 22px; height: 22px; margin-top: 1px; border-radius: 7px;
  background: var(--lumiverse-fill, rgba(255, 255, 255, 0.06));
  color: var(--lumiverse-text-dim, rgba(230, 230, 240, 0.65));
  font-size: 10.5px; font-weight: 700;
}
.lg-greeting[aria-pressed="true"] .lg-num {
  background: var(--lumiverse-primary, #8c82ff);
  color: var(--lumiverse-primary-contrast, #fff);
}
.lg-greeting-main { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1; }
.lg-greeting-name { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; font-size: 11.5px; font-weight: 650; }
.lg-tag {
  display: inline-flex; align-items: center; padding: 1px 5px; border-radius: 4px;
  font-size: 9px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase;
  background: var(--lumiverse-fill, rgba(255, 255, 255, 0.07));
  color: var(--lumiverse-text-dim, rgba(230, 230, 240, 0.62));
}
.lg-tag-target {
  background: color-mix(in srgb, var(--lumiverse-primary, #8c82ff) 18%, transparent);
  color: var(--lumiverse-primary-text, var(--lumiverse-primary, #8c82ff));
}
.lg-greeting-preview {
  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2;
  overflow: hidden;
  color: var(--lumiverse-text-secondary, var(--lumiverse-text-dim, rgba(230, 230, 240, 0.72)));
  font-size: 10.5px; line-height: 1.35;
}

.lg-preview-wrap { display: flex; flex-direction: column; gap: 5px; }
.lg-preview-wrap[hidden] { display: none; }
.lg-preview-label {
  color: var(--lumiverse-text-dim, rgba(230, 230, 240, 0.55));
  font-size: 10px; font-weight: 700; letter-spacing: 0.055em; text-transform: uppercase;
}
.lg-preview {
  max-height: 150px; overflow: auto; padding: 9px 10px; border-radius: 10px;
  border: 1px solid var(--lumiverse-border, rgba(255, 255, 255, 0.09));
  background: var(--lumiverse-fill-subtle, rgba(255, 255, 255, 0.035));
  color: var(--lumiverse-text-secondary, var(--lumiverse-text-dim, rgba(230, 230, 240, 0.78)));
  font-size: 11.5px; line-height: 1.5; white-space: pre-wrap; word-break: break-word;
}
.lg-preview[hidden] { display: none; }

.lg-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.lg-actions[hidden] { display: none; }
.lg-footer {
  position: sticky; bottom: -14px; z-index: 2;
  display: flex; flex-direction: column; gap: 8px;
  margin: 0 -14px -14px; padding: 10px 14px 14px;
  border-radius: 0 0 14px 14px;
  border-top: 1px solid var(--lumiverse-border, rgba(255, 255, 255, 0.08));
  background: var(--lumiverse-bg-elevated, rgba(35, 30, 48, 0.97));
}
.lg-footer[hidden] { display: none; }
.lg-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  height: 32px; padding: 0 12px; border-radius: 9px; box-sizing: border-box;
  border: 1px solid transparent; font: inherit; font-size: 12px; font-weight: 600;
  cursor: pointer; white-space: nowrap;
  transition: background 120ms ease, border-color 120ms ease, opacity 120ms ease;
}
.lg-btn:disabled { opacity: 0.42; cursor: default; }
.lg-primary {
  flex: 1 1 auto;
  background: var(--lumiverse-primary, #8c82ff);
  color: var(--lumiverse-primary-contrast, #fff);
}
.lg-primary:hover:not(:disabled) { background: var(--lumiverse-primary-hover, #9b91ff); }
.lg-secondary {
  background: transparent; color: var(--lumiverse-text, rgba(230, 230, 240, 0.92));
  border-color: var(--lumiverse-border, rgba(255, 255, 255, 0.15));
}
.lg-secondary:hover:not(:disabled) { background: var(--lumiverse-fill, rgba(255, 255, 255, 0.06)); }
.lg-btn:focus-visible { outline: 2px solid var(--lumiverse-primary, #8c82ff); outline-offset: 1px; }
.lg-hint { color: var(--lumiverse-text-dim, rgba(230, 230, 240, 0.52)); font-size: 10.5px; line-height: 1.4; }
.lg-hint[hidden] { display: none; }

@media (max-width: 600px) {
  .lg-action { width: 28px; }
  .lg-pop { padding: 12px; gap: 10px; }
}
@media (prefers-reduced-motion: reduce) {
  .lg-pop { animation: none; }
  .lg-switch-track, .lg-switch-thumb, .lg-greeting, .lg-btn { transition: none; }
}
`;
function excerpt(text, length) {
  const flat = String(text ?? "").replace(/\s+/g, " ").trim();
  return flat.length > length ? `${flat.slice(0, Math.max(0, length - 1))}…` : flat;
}
function greetingName(index) {
  return `Greeting ${index + 1}`;
}
function setupGuidance(ctx) {
  const noop = { dispose: () => {} };
  if (!ctx || typeof document === "undefined")
    return noop;
  const removeStyle = typeof ctx.dom?.addStyle === "function" ? ctx.dom.addStyle(STYLE) : null;
  let root = null;
  try {
    root = ctx.ui.mount("chat_actions");
  } catch (err) {
    try {
      console.warn("[guidance] could not mount the composer action:", err);
    } catch {}
  }
  if (!root) {
    try {
      removeStyle?.();
    } catch {}
    return noop;
  }
  try {
    root.style.display = "contents";
  } catch {}
  function span(className, text) {
    const el = document.createElement("span");
    el.className = className;
    if (text !== undefined)
      el.textContent = text;
    return el;
  }
  function div(className, text) {
    const el = document.createElement("div");
    el.className = className;
    if (text !== undefined)
      el.textContent = text;
    return el;
  }
  const button = document.createElement("button");
  button.type = "button";
  button.className = "lg-action";
  button.title = "Guidance";
  button.setAttribute("aria-label", "Guidance");
  button.setAttribute("aria-haspopup", "dialog");
  button.setAttribute("aria-expanded", "false");
  button.innerHTML = `${FLAG_ICON}<span class="lg-badge" hidden></span>`;
  const badge = button.querySelector(".lg-badge");
  root.appendChild(button);
  const pop = document.createElement("div");
  pop.className = "lg-pop";
  pop.hidden = true;
  pop.setAttribute("role", "dialog");
  pop.setAttribute("aria-label", "Guidance");
  const head = div("lg-pop-head");
  const heading = div("lg-pop-heading");
  const iconBox = span("lg-pop-icon");
  iconBox.innerHTML = FLAG_ICON;
  const headingCopy = div("lg-pop-heading-copy");
  const titleEl = div("lg-pop-title", "Guidance");
  const subtitleEl = div("lg-pop-sub", "Steer the current beat toward a future greeting.");
  headingCopy.append(titleEl, subtitleEl);
  heading.append(iconBox, headingCopy);
  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.className = "lg-close";
  closeButton.setAttribute("aria-label", "Close Guidance");
  closeButton.title = "Close";
  closeButton.textContent = "×";
  head.append(heading, closeButton);
  const switchRow = div("lg-switch-row");
  const switchCopy = div("lg-switch-copy");
  const switchTitle = span("lg-switch-title", "Guide each reply");
  const switchSub = span("lg-switch-sub", "Steers every reply toward the target until you Summon.");
  switchCopy.append(switchTitle, switchSub);
  const switchLabel = document.createElement("label");
  switchLabel.className = "lg-switch";
  const switchInput = document.createElement("input");
  switchInput.type = "checkbox";
  switchInput.className = "lg-switch-input";
  switchInput.setAttribute("aria-label", "Guide each reply");
  const switchTrack = span("lg-switch-track");
  switchTrack.appendChild(span("lg-switch-thumb"));
  switchLabel.append(switchInput, switchTrack);
  switchRow.append(switchCopy, switchLabel);
  const routeLine = div("lg-route");
  const status = div("lg-status");
  const errorLine = div("lg-pop-error");
  errorLine.hidden = true;
  const field = div("lg-field");
  const fieldHead = div("lg-field-head");
  const fieldLabel = span("lg-field-label", "Target greeting");
  const fieldMeta = span("lg-field-meta");
  fieldHead.append(fieldLabel, fieldMeta);
  const greetingList = div("lg-greetings");
  field.append(fieldHead, greetingList);
  const previewWrap = div("lg-preview-wrap");
  const previewLabel = div("lg-preview-label", "Upcoming scene");
  const preview = div("lg-preview");
  previewWrap.append(previewLabel, preview);
  const actions = div("lg-actions");
  const summonButton = document.createElement("button");
  summonButton.type = "button";
  summonButton.className = "lg-btn lg-primary";
  summonButton.textContent = "Summon next turn";
  const skipButton = document.createElement("button");
  skipButton.type = "button";
  skipButton.className = "lg-btn lg-secondary";
  skipButton.textContent = "Skip target";
  actions.append(summonButton, skipButton);
  const hint = div("lg-hint", "Summon rewrites the target greeting into the next assistant turn. Skip moves the target without adding a message.");
  const footer = div("lg-footer");
  footer.append(actions, hint);
  pop.append(head, switchRow, routeLine, status, errorLine, field, previewWrap, footer);
  let open = false;
  let chatId = null;
  let characterId = null;
  let state = null;
  let loading = false;
  let actionError = "";
  let disposed = false;
  function activeInfo() {
    try {
      const active = ctx.state?.get?.("chat.active");
      if (active && typeof active.chatId === "string" && active.chatId) {
        return {
          chatId: active.chatId,
          characterId: typeof active.characterId === "string" && active.characterId ? active.characterId : null
        };
      }
    } catch {}
    try {
      const chat = typeof ctx.getActiveChat === "function" ? ctx.getActiveChat() : null;
      if (chat && typeof chat.chatId === "string" && chat.chatId) {
        return {
          chatId: chat.chatId,
          characterId: typeof chat.characterId === "string" && chat.characterId ? chat.characterId : null
        };
      }
    } catch {}
    return { chatId: null, characterId: null };
  }
  function currentState() {
    return state && chatId && state.chatId === chatId ? state : null;
  }
  function targetGreeting() {
    const current = currentState();
    if (!current || current.targetIndex == null)
      return null;
    return current.greetings.find((g) => g.index === current.targetIndex) ?? null;
  }
  function targetPosition() {
    const current = currentState();
    if (!current || current.targetIndex == null)
      return 0;
    const at = current.greetings.findIndex((g) => g.index === current.targetIndex);
    return at >= 0 ? at + 1 : 0;
  }
  function placePopover() {
    if (!open)
      return;
    const rect = button.getBoundingClientRect();
    const width = Math.max(260, Math.min(410, window.innerWidth - 16));
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    const spaceAbove = rect.top - 12;
    pop.style.width = `${width}px`;
    pop.style.left = `${left}px`;
    pop.style.bottom = `${Math.max(8, window.innerHeight - rect.top + 8)}px`;
    pop.style.maxHeight = `${Math.max(200, Math.min(720, spaceAbove))}px`;
  }
  function renderRoute(current, target) {
    routeLine.replaceChildren();
    if (!current || current.currentIndex == null) {
      routeLine.hidden = true;
      return;
    }
    routeLine.hidden = false;
    const from = span("lg-pill", `Current · ${greetingName(current.currentIndex)}`);
    const arrow = span("lg-arrow", "→");
    const to = target ? span("lg-pill lg-pill-target", `Target · ${greetingName(target.index)}`) : span("lg-pill", "Final greeting");
    routeLine.append(from, arrow, to);
  }
  function renderPopover() {
    if (!open)
      return;
    const current = currentState();
    const target = current ? targetGreeting() : null;
    const blocked = !current || current.busy || !!current.error || !!current.disabledReason || current.group;
    const canEdit = !!current && !blocked;
    switchRow.hidden = !current || current.group || !!current.error;
    switchRow.dataset.on = current?.enabled ? "true" : "false";
    switchInput.checked = current?.enabled === true;
    switchInput.disabled = !current || current.busy || !!current.error || !!current.disabledReason || current.group;
    renderRoute(current, target);
    if (!chatId) {
      status.textContent = "No chat is open.";
    } else if (!current) {
      status.textContent = loading ? "Loading…" : "No guidance state yet.";
    } else if (current.group) {
      status.textContent = current.disabledReason || "Guidance works in solo chats only.";
    } else if (current.error) {
      status.textContent = current.error;
    } else if (current.busy) {
      status.textContent = "Rewriting the target greeting into the next turn…";
    } else if (!current.enabled) {
      status.textContent = target ? "Guidance is off. Replies are not steered; Summon still works." : "Guidance is off. There is no upcoming greeting to steer toward.";
    } else if (!target) {
      status.textContent = "No upcoming greeting. The story is on its own from here.";
    } else {
      status.textContent = `Heading toward ${greetingName(target.index)} (${targetPosition()} of ${current.greetings.length}).`;
      if (current.characterName)
        status.textContent += ` Character: ${current.characterName}.`;
    }
    actionError = actionError || "";
    errorLine.hidden = !actionError;
    errorLine.textContent = actionError;
    const showField = !!current && !current.group && !current.error;
    field.hidden = !showField;
    previewWrap.hidden = !showField || !target;
    footer.hidden = !showField;
    greetingList.replaceChildren();
    if (showField && current) {
      for (const greeting of current.greetings) {
        const isCurrent = greeting.index === current.currentIndex;
        const isTarget = greeting.index === current.targetIndex;
        const row = document.createElement("button");
        row.type = "button";
        row.className = "lg-greeting";
        row.dataset.index = String(greeting.index);
        row.setAttribute("aria-pressed", isTarget ? "true" : "false");
        row.disabled = !canEdit || isCurrent || isTarget;
        row.title = isCurrent ? "The greeting the story is already in" : isTarget ? "Aim here" : "Aim the next guidance at this greeting";
        row.append(span("lg-num", String(greeting.index + 1)), (() => {
          const main = div("lg-greeting-main");
          const name = div("lg-greeting-name");
          name.append(span("", greetingName(greeting.index)));
          if (isCurrent)
            name.appendChild(span("lg-tag", "Current"));
          if (isTarget)
            name.appendChild(span("lg-tag lg-tag-target", "Target"));
          main.append(name, span("lg-greeting-preview", excerpt(greeting.text, 150)));
          return main;
        })());
        greetingList.appendChild(row);
      }
    }
    fieldMeta.textContent = current?.characterName ? current.characterName : current && current.greetings.length > 0 ? `${current.greetings.length} greeting${current.greetings.length === 1 ? "" : "s"}` : "";
    preview.hidden = !target;
    preview.textContent = target ? target.text : "";
    const busy = !!current?.busy;
    summonButton.disabled = !canEdit || !target;
    skipButton.disabled = !canEdit || !target;
    summonButton.textContent = busy ? "Summoning…" : "Summon next turn";
  }
  function renderButton() {
    const current = currentState();
    const enabled = current?.enabled === true;
    const position = current && current.targetIndex != null ? targetPosition() : 0;
    button.dataset.enabled = enabled ? "true" : "false";
    if (current?.busy) {
      badge.hidden = false;
      badge.textContent = "…";
    } else if (enabled && position > 0 && !current?.group && !current?.error) {
      badge.hidden = false;
      badge.textContent = String(position);
    } else {
      badge.hidden = true;
      badge.textContent = "";
    }
    if (current?.busy) {
      button.title = "Guidance — summoning a greeting…";
    } else if (current && !enabled) {
      button.title = "Guidance (off) — open to turn guidance on or summon a greeting";
    } else if (current && position > 0) {
      button.title = `Guidance (on) — heading toward ${greetingName(current.targetIndex)}`;
    } else {
      button.title = "Guidance — steer toward a greeting";
    }
    button.setAttribute("aria-label", button.title);
    button.hidden = !chatId;
  }
  function send(message) {
    try {
      ctx.sendToBackend(message);
    } catch {}
  }
  function requestState() {
    if (!chatId)
      return;
    loading = !state || state.chatId !== chatId;
    renderPopover();
    send({ type: "guidance:get", chatId });
  }
  async function pushCharacter(info) {
    if (!info.chatId || !info.characterId)
      return;
    if (typeof ctx.characters?.get !== "function")
      return;
    try {
      const character = await ctx.characters.get(info.characterId);
      if (disposed || chatId !== info.chatId || characterId !== info.characterId)
        return;
      if (!character || typeof character !== "object")
        return;
      send({
        type: "guidance:character",
        chatId: info.chatId,
        characterId: info.characterId,
        character: {
          name: character.name,
          first_mes: character.first_mes,
          alternate_greetings: character.alternate_greetings
        }
      });
    } catch {}
  }
  function openPopover() {
    if (!chatId || open)
      return;
    if (!pop.isConnected)
      document.body.appendChild(pop);
    open = true;
    pop.hidden = false;
    button.setAttribute("aria-expanded", "true");
    placePopover();
    loading = !state || state.chatId !== chatId;
    renderPopover();
    const info = { chatId, characterId };
    (async () => {
      await pushCharacter(info);
      if (disposed || !open || chatId !== info.chatId)
        return;
      requestState();
    })();
  }
  function closePopover() {
    if (!open)
      return;
    open = false;
    pop.hidden = true;
    button.setAttribute("aria-expanded", "false");
  }
  function syncActive(info) {
    if (info.chatId === chatId && info.characterId === characterId)
      return;
    const chatChanged = info.chatId !== chatId;
    chatId = info.chatId;
    characterId = info.characterId;
    state = null;
    actionError = "";
    loading = false;
    if (chatChanged)
      closePopover();
    renderButton();
    if (!chatId)
      return;
    (async () => {
      await pushCharacter(info);
      if (disposed || chatId !== info.chatId)
        return;
      requestState();
    })();
  }
  function refreshActive() {
    syncActive(activeInfo());
  }
  function onDocumentPointerDown(event) {
    if (!open)
      return;
    const node = event.target;
    if (node && (pop.contains(node) || button.contains(node)))
      return;
    closePopover();
  }
  function onKeyDown(event) {
    if (event.key === "Escape" && open) {
      closePopover();
      try {
        button.focus();
      } catch {}
    }
  }
  function onResize() {
    placePopover();
  }
  button.addEventListener("click", () => {
    if (open)
      closePopover();
    else
      openPopover();
  });
  closeButton.addEventListener("click", () => {
    closePopover();
    try {
      button.focus();
    } catch {}
  });
  switchInput.addEventListener("change", () => {
    const current = currentState();
    if (!chatId || !current || current.busy)
      return;
    const enabled = switchInput.checked;
    actionError = "";
    state = { ...current, enabled };
    renderButton();
    renderPopover();
    placePopover();
    send({ type: "guidance:set-enabled", chatId, enabled });
  });
  greetingList.addEventListener("click", (event) => {
    const row = event.target?.closest?.("button.lg-greeting");
    const current = currentState();
    if (!row || row.disabled || !current || !chatId || current.busy)
      return;
    const targetIndex = Number(row.dataset.index);
    if (!Number.isFinite(targetIndex))
      return;
    actionError = "";
    state = { ...current, targetIndex };
    renderButton();
    renderPopover();
    placePopover();
    send({ type: "guidance:set-target", chatId, targetIndex });
  });
  summonButton.addEventListener("click", () => {
    const current = currentState();
    if (!chatId || !current || current.targetIndex == null || current.busy)
      return;
    actionError = "";
    renderPopover();
    send({ type: "guidance:summon", chatId });
  });
  skipButton.addEventListener("click", () => {
    const current = currentState();
    if (!chatId || !current || current.targetIndex == null || current.busy)
      return;
    actionError = "";
    renderPopover();
    send({ type: "guidance:skip", chatId });
  });
  document.addEventListener("pointerdown", onDocumentPointerDown, true);
  document.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("resize", onResize);
  const unsubscribeBackend = typeof ctx.onBackendMessage === "function" ? ctx.onBackendMessage((payload) => {
    if (!payload || typeof payload !== "object" || disposed)
      return;
    if (payload.type === "guidance:state") {
      if (typeof payload.chatId !== "string" || payload.chatId !== chatId || !chatId)
        return;
      state = payload;
      loading = false;
      renderButton();
      renderPopover();
      placePopover();
      return;
    }
    if (payload.type === "guidance:error") {
      if (typeof payload.chatId === "string" && payload.chatId !== chatId)
        return;
      actionError = typeof payload.message === "string" ? payload.message : "Guidance failed.";
      renderPopover();
      placePopover();
    }
  }) : null;
  let unsubscribeChat = null;
  try {
    if (typeof ctx.state?.subscribe === "function") {
      unsubscribeChat = ctx.state.subscribe("chat.active", () => {
        refreshActive();
      });
    }
  } catch {}
  refreshActive();
  return {
    dispose() {
      disposed = true;
      try {
        unsubscribeBackend?.();
      } catch {}
      try {
        unsubscribeChat?.();
      } catch {}
      document.removeEventListener("pointerdown", onDocumentPointerDown, true);
      document.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("resize", onResize);
      try {
        button.remove();
      } catch {}
      try {
        pop.remove();
      } catch {}
      try {
        removeStyle?.();
      } catch {}
    }
  };
}

// src/dom.ts
function h(tag, props = null, ...children) {
  const el = document.createElement(tag);
  if (props) {
    for (const [key, value] of Object.entries(props)) {
      if (value === null || value === undefined || value === false)
        continue;
      if (key === "class")
        el.className = String(value);
      else if (key === "text")
        el.textContent = String(value);
      else if (key === "html")
        el.innerHTML = String(value);
      else if (key.startsWith("on") && typeof value === "function") {
        el.addEventListener(key.slice(2).toLowerCase(), value);
      } else if (key === "value" && el.value !== undefined) {
        el.value = value;
      } else if (key === "checked" && el.checked !== undefined) {
        el.checked = Boolean(value);
      } else {
        el.setAttribute(key, String(value));
      }
    }
  }
  append(el, children);
  return el;
}
function append(parent, children) {
  for (const child of children) {
    if (child === null || child === undefined || child === false)
      continue;
    parent.append(typeof child === "string" ? document.createTextNode(child) : child);
  }
}
function clear(el) {
  while (el.firstChild)
    el.removeChild(el.firstChild);
}

// src/lumibooks.ts
var LUMIBOOKS_NAME_RE = /^LumiBooks(?:\s*-\s*|\s+Codex\b|\s*$)/i;
var MANAGED_DESCRIPTION_RE = /managed by lumibooks/i;
function isLumibooksBook(book) {
  const meta = book.metadata;
  if (meta && typeof meta === "object") {
    for (const key of Object.keys(meta)) {
      if (key.startsWith("lumibooks_"))
        return true;
    }
  }
  if (typeof book.description === "string" && MANAGED_DESCRIPTION_RE.test(book.description))
    return true;
  return LUMIBOOKS_NAME_RE.test((book.name ?? "").trim());
}

// src/lorebook-workspace.ts
var API = "/api/v1";
var ICONS = {
  back: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
  search: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>',
  globe: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>',
  chat: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
  chevron: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>',
  book: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>'
};
var LOREBOOK_STYLE = `
/* When the built-in root carries our marker, its native React subtree is
   hidden and only our overlay is visible. The native state stays alive for
   the rest of the host, which is why this is a hide rather than an unmount. */
[data-spindle-drawer-tab="lorebook"][data-ecco-lore-host] > :not([data-ecco-lore-root]) { display: none !important; }

.ecco-lore {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  color: var(--lumiverse-text, inherit);
  font-size: calc(12.5px * var(--lumiverse-font-scale, 1));
  line-height: 1.4;
}
.ecco-lore button:focus-visible,
.ecco-lore input:focus-visible { outline: 2px solid var(--lumiverse-primary, #9370DB); outline-offset: 1px; }
.ecco-lore-top {
  flex: none;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px 9px;
  border-bottom: 1px solid rgba(127, 127, 127, .16);
}
.ecco-lore-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  padding: 10px 12px 32px;
}
.ecco-lore-ico { display: inline-flex; align-items: center; justify-content: center; flex: none; line-height: 0; }
.ecco-lore-iconbtn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  flex: none;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--lumiverse-text-muted, #9a9a9a);
  cursor: pointer;
}
.ecco-lore-iconbtn:hover:not(:disabled) { background: rgba(127, 127, 127, .14); color: var(--lumiverse-text, inherit); }
.ecco-lore-iconbtn.is-pending svg { opacity: .45; }
.ecco-lore-iconbtn:disabled { opacity: .45; cursor: default; }

.ecco-lore-search {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 5px 8px;
  border: 1px solid rgba(127, 127, 127, .22);
  border-radius: 9px;
  background: rgba(127, 127, 127, .07);
  color: var(--lumiverse-text-muted, #9a9a9a);
}
.ecco-lore-search:focus-within { border-color: var(--lumiverse-primary, #9370DB); }
.ecco-lore-search input {
  flex: 1 1 auto;
  min-width: 0;
  padding: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--lumiverse-text, inherit);
  font: inherit;
  font-size: 12px;
}
.ecco-lore-search input::placeholder { color: var(--lumiverse-text-dim, #777); }

.ecco-lore-note {
  margin: 0 0 9px;
  padding: 7px 9px;
  border: 1px solid rgba(127, 127, 127, .16);
  border-radius: 8px;
  background: rgba(127, 127, 127, .05);
  color: var(--lumiverse-text-muted, #9a9a9a);
  font-size: 10.5px;
  line-height: 1.4;
}
.ecco-lore-banner {
  margin-bottom: 8px;
  padding: 7px 9px;
  border: 1px solid rgba(239, 68, 68, .35);
  border-radius: 8px;
  background: rgba(239, 68, 68, .08);
  color: var(--lumiverse-error, #f87171);
  font-size: 10.5px;
  line-height: 1.4;
}
.ecco-lore-empty {
  padding: 18px 8px;
  color: var(--lumiverse-text-dim, #777);
  font-size: 11.5px;
  font-style: italic;
  text-align: center;
}
.ecco-lore-error { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 20px 10px; text-align: center; }
.ecco-lore-error p { margin: 0; color: var(--lumiverse-error, #f87171); font-size: 11.5px; }

.ecco-lore-groups { display: flex; flex-direction: column; gap: 14px; }
.ecco-lore-group { display: flex; flex-direction: column; }
.ecco-lore-group-head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 24px;
  margin: 0 2px 4px;
  color: var(--lumiverse-text-muted, #9a9a9a);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: .08em;
  text-transform: uppercase;
}
.ecco-lore-group-count { opacity: .65; font-weight: 500; letter-spacing: 0; }
.ecco-lore-group-action {
  margin-left: auto;
  padding: 1px 4px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0;
  text-transform: none;
  cursor: pointer;
}
.ecco-lore-group-action:hover { color: var(--lumiverse-text, inherit); background: rgba(127, 127, 127, .12); }
.ecco-lore-group-hint { padding: 5px 4px 3px; color: var(--lumiverse-text-dim, #777); font-size: 10.5px; font-style: italic; }

.ecco-lore-book {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 42px;
  padding: 3px 2px 3px 5px;
  border-radius: 9px;
}
.ecco-lore-book:hover { background: rgba(127, 127, 127, .07); }
.ecco-lore-book-main {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 4px 2px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.ecco-lore-book-text { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.ecco-lore-book-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12.5px; font-weight: 550; }
.ecco-lore-book-chevron { flex: none; color: var(--lumiverse-text-dim, #777); opacity: .55; line-height: 0; }
.ecco-lore-sub {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--lumiverse-text-muted, #9a9a9a);
  font-size: 10.5px;
}
.ecco-lore-includes { flex: none; display: flex; align-items: center; gap: 3px; }
.ecco-lore-incl {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 26px;
  padding: 0 7px;
  border: 1px solid rgba(127, 127, 127, .24);
  border-radius: 7px;
  background: rgba(127, 127, 127, .06);
  color: var(--lumiverse-text-muted, #9a9a9a);
  font: inherit;
  font-size: 10px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}
.ecco-lore-incl:hover:not(:disabled) { background: rgba(127, 127, 127, .14); color: var(--lumiverse-text, inherit); }
.ecco-lore-incl[aria-pressed="true"] {
  border-color: color-mix(in srgb, var(--lumiverse-primary, #9370DB) 60%, transparent);
  background: color-mix(in srgb, var(--lumiverse-primary, #9370DB) 17%, transparent);
  color: var(--lumiverse-text, inherit);
}
.ecco-lore-incl[data-scope="chat"][aria-pressed="true"] {
  border-color: color-mix(in srgb, var(--lumiverse-info, #42a5f5) 60%, transparent);
  background: color-mix(in srgb, var(--lumiverse-info, #42a5f5) 17%, transparent);
}
.ecco-lore-incl:disabled { cursor: default; opacity: .42; }
.ecco-lore-incl.is-pending { opacity: .6; }

.ecco-lore-heading { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.ecco-lore-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: calc(13.5px * var(--lumiverse-font-scale, 1));
  font-weight: 650;
  line-height: 1.3;
}
.ecco-lore-top .ecco-lore-includes { gap: 3px; }

.ecco-lore-listbar { display: flex; align-items: center; gap: 8px; margin-bottom: 7px; }
.ecco-lore-count { flex: none; color: var(--lumiverse-text-muted, #9a9a9a); font-size: 10.5px; font-variant-numeric: tabular-nums; }

.ecco-lore-entries { display: flex; flex-direction: column; }
.ecco-lore-entry {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 8px 4px 8px 2px;
  border-bottom: 1px solid rgba(127, 127, 127, .12);
}
.ecco-lore-entry:last-child { border-bottom: 0; }
.ecco-lore-entry:hover { background: rgba(127, 127, 127, .055); }
.ecco-lore-entry.is-off { opacity: .6; }
.ecco-lore-entry-main {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.ecco-lore-entry-title { overflow-wrap: anywhere; font-size: 12.5px; font-weight: 550; line-height: 1.35; }
.ecco-lore-entry-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  color: var(--lumiverse-text-muted, #9a9a9a);
  font-size: 10.5px;
}
.ecco-lore-type {
  display: inline-flex;
  align-items: center;
  padding: 1px 5px;
  border-radius: 4px;
  font-size: 9px;
  font-weight: 650;
  letter-spacing: .02em;
  text-transform: uppercase;
}
.ecco-lore-type-trigger { background: rgba(127, 127, 127, .20); color: var(--lumiverse-text-muted, #aaa); }
.ecco-lore-type-constant { background: rgba(245, 158, 11, .20); color: var(--lumiverse-warning, #f5a623); }
.ecco-lore-type-vector { background: rgba(52, 211, 153, .18); color: var(--lumiverse-success, #34d399); }
.ecco-lore-offtag {
  display: inline-flex;
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(127, 127, 127, .18);
  color: var(--lumiverse-text-muted, #aaa);
  font-size: 9px;
  font-weight: 650;
  letter-spacing: .02em;
  text-transform: uppercase;
}
.ecco-lore-entry:not(.is-off) .ecco-lore-offtag { display: none; }
.ecco-lore-switch {
  position: relative;
  flex: none;
  width: 30px;
  height: 17px;
  margin-top: 2px;
  padding: 0;
  border: 1px solid rgba(127, 127, 127, .35);
  border-radius: 999px;
  background: rgba(127, 127, 127, .16);
  cursor: pointer;
  transition: background .12s ease, border-color .12s ease;
}
.ecco-lore-switch::after {
  content: "";
  position: absolute;
  top: 1px;
  left: 1px;
  width: 13px;
  height: 13px;
  border-radius: 50%;
  background: var(--lumiverse-text-muted, #bbb);
  transition: transform .12s ease, background .12s ease;
}
.ecco-lore-switch[aria-checked="true"] {
  border-color: color-mix(in srgb, var(--lumiverse-success, #34d399) 65%, transparent);
  background: color-mix(in srgb, var(--lumiverse-success, #34d399) 35%, transparent);
}
.ecco-lore-switch[aria-checked="true"]::after { transform: translateX(13px); background: var(--lumiverse-text, #fff); }
.ecco-lore-switch:disabled { opacity: .5; cursor: default; }
.ecco-lore-state { flex: none; min-width: 18px; color: var(--lumiverse-text-muted, #9a9a9a); font-size: 10px; font-weight: 600; text-align: right; }

.ecco-lore-facts { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; margin-bottom: 11px; }
.ecco-lore-fact {
  display: inline-flex;
  align-items: center;
  padding: 2px 6px;
  border: 1px solid rgba(127, 127, 127, .18);
  border-radius: 5px;
  background: rgba(127, 127, 127, .045);
  color: var(--lumiverse-text-muted, #9a9a9a);
  font-size: 10px;
}
.ecco-lore-keys { display: flex; flex-direction: column; gap: 5px; margin-bottom: 10px; }
.ecco-lore-section-label {
  color: var(--lumiverse-text-muted, #9a9a9a);
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: .08em;
  text-transform: uppercase;
}
.ecco-lore-keychips { display: flex; flex-wrap: wrap; gap: 4px; }
.ecco-lore-key {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  padding: 2px 6px;
  border-radius: 5px;
  background: rgba(127, 127, 127, .11);
  color: var(--lumiverse-text, inherit);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 10.5px;
  overflow-wrap: anywhere;
}
.ecco-lore-nokeys { color: var(--lumiverse-text-dim, #777); font-size: 10.5px; font-style: italic; }
.ecco-lore-reader { display: flex; flex-direction: column; }
.ecco-lore-content {
  margin-top: 5px;
  padding: 11px 12px;
  border: 1px solid rgba(127, 127, 127, .18);
  border-radius: 10px;
  background: rgba(127, 127, 127, .045);
  color: var(--lumiverse-text, inherit);
  font-size: calc(13px * var(--lumiverse-font-scale, 1));
  line-height: 1.58;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  user-select: text;
}
.ecco-lore-content.is-empty { color: var(--lumiverse-text-dim, #777); font-style: italic; }
`;
var POSITION_LABELS = {
  0: "Before Main",
  1: "After Main",
  2: "Before AN",
  3: "After AN",
  4: "At Depth",
  7: "At Marker",
  8: "Outlet Only"
};
function ico(name) {
  return h("span", { class: "ecco-lore-ico", html: ICONS[name] });
}
function iconButton(name, label, onClick, opts = {}) {
  return h("button", {
    class: `ecco-lore-iconbtn${opts.pending ? " is-pending" : ""}`,
    type: "button",
    title: label,
    "aria-label": label,
    disabled: opts.pending,
    onClick
  }, ico(name));
}
function isString(value) {
  return typeof value === "string" && value.length > 0;
}
function strings(value) {
  return Array.isArray(value) ? value.filter(isString) : [];
}
function primaryKeys(entry) {
  return strings(entry?.key).map((key) => key.trim()).filter(Boolean);
}
function secondaryKeys(entry) {
  return strings(entry?.keysecondary).map((key) => key.trim()).filter(Boolean);
}
function entryKind(entry) {
  if (entry?.constant)
    return "constant";
  if (entry?.vectorized)
    return "vector";
  return "trigger";
}
function entryTypeLabel(entry) {
  const kind = entryKind(entry);
  return kind === "constant" ? "Constant" : kind === "vector" ? "Vector" : "Trigger";
}
function positionLabel(entry) {
  const position = Number(entry?.position);
  if (position === 4) {
    const depth = Number(entry?.depth);
    return Number.isFinite(depth) ? `At Depth ${depth}` : "At Depth";
  }
  return POSITION_LABELS[position] ?? `Position ${Number.isFinite(position) ? position : "?"}`;
}
function entryTitle(entry) {
  const comment = typeof entry?.comment === "string" ? entry.comment.trim() : "";
  if (comment)
    return comment;
  return primaryKeys(entry)[0] ?? "Untitled entry";
}
function keysSummary(entry) {
  const keys = primaryKeys(entry);
  if (keys.length === 0)
    return "";
  const shown = keys.slice(0, 3).join(", ");
  return keys.length > 3 ? `${shown} +${keys.length - 3}` : shown;
}
function typeBadge(entry) {
  return h("span", {
    class: `ecco-lore-type ecco-lore-type-${entryKind(entry)}`,
    text: entryTypeLabel(entry)
  });
}
function hasAutoCharacterSource(book) {
  const metadata = book?.metadata;
  if (!metadata || typeof metadata !== "object")
    return false;
  return metadata.auto_managed_by_character === true || metadata.source === "character";
}
function autoSourceLabels(sources, book) {
  const labels = [];
  for (const source of sources ?? []) {
    if (source?.kind === "character")
      labels.push(source.name ? `Card · ${source.name}` : "Card");
    else if (source?.kind === "persona")
      labels.push(source.name ? `Persona · ${source.name}` : "Persona");
  }
  if (labels.length === 0 && hasAutoCharacterSource(book))
    labels.push("Card");
  return [...new Set(labels)];
}
async function readError(response) {
  let message = `HTTP ${response.status}`;
  try {
    const body = await response.json();
    if (typeof body?.error === "string" && body.error)
      message = body.error;
  } catch {}
  const error = new Error(message);
  error.status = response.status;
  return error;
}
async function api(path, init = {}) {
  const method = (init.method ?? "GET").toUpperCase();
  const headers = { Accept: "application/json" };
  if (init.body !== undefined)
    headers["Content-Type"] = "application/json";
  const response = await fetch(`${API}${path}`, {
    credentials: "same-origin",
    cache: "no-store",
    ...init,
    method,
    headers: { ...headers, ...init.headers }
  });
  if (!response.ok)
    throw await readError(response);
  if (response.status === 204)
    return null;
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}
function setupLorebookWorkspace(ctx) {
  try {
    ctx?.dom?.addStyle?.(LOREBOOK_STYLE);
  } catch {}
  let host = null;
  let fallbackTab = null;
  let targetTabId = "lorebook";
  try {
    if (typeof ctx?.ui?.getBuiltInTabRoot === "function") {
      host = ctx.ui.getBuiltInTabRoot("lorebook") ?? null;
    }
  } catch {}
  if (!host) {
    try {
      fallbackTab = ctx.ui.registerDrawerTab({
        id: "ecco_lore",
        title: "Lore",
        shortName: "Lore",
        iconSvg: ICONS.book,
        headerTitle: "Lore",
        description: "Read-only lorebook management and entry reader",
        keywords: ["lore", "lorebook", "world book", "entries", "reader"]
      });
      host = fallbackTab?.root ?? null;
      targetTabId = "ecco_lore";
    } catch {}
  }
  if (!host)
    return { dispose: () => {} };
  const nativeHidden = !fallbackTab;
  if (nativeHidden) {
    for (const child of Array.from(host.children)) {
      if (child.hasAttribute("data-ecco-lore-root"))
        child.remove();
    }
    host.setAttribute("data-ecco-lore-host", "");
  }
  const overlay = h("div", {
    class: "ecco-lore",
    "data-ecco-lore-root": "",
    role: "region",
    "aria-label": "Lorebook workspace"
  });
  const top = h("div", { class: "ecco-lore-top" });
  const body = h("div", { class: "ecco-lore-body" });
  overlay.append(top, body);
  host.append(overlay);
  let disposed = false;
  let dataSequence = 0;
  let entriesSequence = 0;
  let hiddenSequence = 0;
  let overlayObserver = null;
  const pendingHidden = new Map;
  const hiddenTimeouts = new Set;
  if (nativeHidden && typeof MutationObserver !== "undefined") {
    overlayObserver = new MutationObserver(() => {
      if (!disposed && overlay.parentElement !== host)
        host.append(overlay);
    });
    overlayObserver.observe(host, { childList: true });
  }
  const state = {
    view: "books",
    loading: true,
    error: "",
    books: [],
    globalIds: new Set,
    chatIds: new Set,
    chatId: null,
    sources: new Map,
    hiddenIds: new Set,
    hiddenNames: new Set,
    showHidden: false,
    selectedBookId: null,
    entries: [],
    entriesLoading: false,
    entriesError: "",
    selectedEntryId: null,
    bookQuery: "",
    entryQuery: "",
    pendingInclude: new Set,
    pendingEntries: new Set
  };
  let bookListHost = null;
  let drawBookList = null;
  let entryListHost = null;
  let drawEntryList = null;
  let entryCountEl = null;
  function getSelector(id) {
    try {
      return ctx?.state?.get?.(id) ?? null;
    } catch {
      return null;
    }
  }
  function activeChatId() {
    const active = getSelector("chat.active");
    if (isString(active?.chatId))
      return active.chatId;
    try {
      const alternate = ctx?.getActiveChat?.();
      if (isString(alternate?.chatId))
        return alternate.chatId;
    } catch {}
    return null;
  }
  function toastError(message) {
    try {
      ctx?.toast?.error?.(message, { title: "Lorebook" });
    } catch {}
  }
  function bookById(id) {
    if (!id)
      return null;
    return state.books.find((book) => book?.id === id) ?? null;
  }
  function isManaged(book) {
    if (!book)
      return false;
    return isLumibooksBook(book) || hasAutoCharacterSource(book) || state.hiddenIds.has(book.id) || state.hiddenNames.has(book.name);
  }
  function isIncluded(bookId) {
    return state.globalIds.has(bookId) || state.chatIds.has(bookId) || state.sources.has(bookId);
  }
  function bookSubtitle(book) {
    const parts = [];
    if (isString(book?.folder))
      parts.push(book.folder);
    parts.push(...autoSourceLabels(state.sources.get(book.id), book));
    return parts.join(" · ");
  }
  function bookMatches(book, needle) {
    if (!needle)
      return true;
    const haystack = [
      book?.name,
      book?.folder,
      book?.description,
      ...autoSourceLabels(state.sources.get(book.id), book),
      isManaged(book) ? "managed" : ""
    ];
    return haystack.some((value) => typeof value === "string" && value.toLowerCase().includes(needle));
  }
  function entryMatches(entry, needle) {
    if (!needle)
      return true;
    const haystack = [
      entry?.comment,
      entry?.content,
      ...primaryKeys(entry),
      ...secondaryKeys(entry)
    ];
    return haystack.some((value) => typeof value === "string" && value.toLowerCase().includes(needle));
  }
  function visibleEntries() {
    const needle = state.entryQuery.trim().toLowerCase();
    return needle ? state.entries.filter((entry) => entryMatches(entry, needle)) : state.entries;
  }
  function entryCountText() {
    const visible = visibleEntries();
    const on = visible.filter((entry) => !entry?.disabled).length;
    const needle = state.entryQuery.trim();
    if (needle)
      return `${visible.length} of ${state.entries.length} · ${on} on`;
    const total = state.entries.length;
    return `${total} ${total === 1 ? "entry" : "entries"} · ${on} on`;
  }
  function updateEntryCount() {
    if (entryCountEl)
      entryCountEl.textContent = entryCountText();
  }
  function empty(text) {
    return h("div", { class: "ecco-lore-empty", text });
  }
  function errorBox(message, retry) {
    return h("div", { class: "ecco-lore-error" }, h("p", { text: message }), h("button", { class: "ecco-lore-incl", type: "button", text: "Retry", onClick: retry }));
  }
  function heading(name, sub) {
    return h("div", { class: "ecco-lore-heading" }, h("div", { class: "ecco-lore-name", title: name, text: name }), sub ? h("div", { class: "ecco-lore-sub", title: sub, text: sub }) : null);
  }
  function inclusionButton(book, scope) {
    const bookName = isString(book?.name) ? book.name : "Untitled book";
    const pressed = scope === "global" ? state.globalIds.has(book.id) : state.chatIds.has(book.id);
    const pending = state.pendingInclude.has(`${scope}:${book.id}`);
    const chatUnavailable = scope === "chat" && !state.chatId;
    const label = scope === "global" ? "Always" : "Chat";
    const title = scope === "global" ? pressed ? "Included in every chat — click to remove" : "Include in every chat" : chatUnavailable ? "Open a chat to use chat-scoped lorebooks" : pressed ? "Included in this chat — click to remove" : "Include in this chat";
    const aria = scope === "global" ? pressed ? `Remove ${bookName} from always active` : `Add ${bookName} to always active` : chatUnavailable ? `Add ${bookName} to this chat (open a chat first)` : pressed ? `Remove ${bookName} from this chat` : `Add ${bookName} to this chat`;
    return h("button", {
      class: `ecco-lore-incl${pending ? " is-pending" : ""}`,
      type: "button",
      "data-scope": scope,
      "data-book-id": book.id,
      "aria-pressed": String(pressed),
      "aria-label": aria,
      title,
      disabled: pending || chatUnavailable,
      onClick: (event) => {
        event.stopPropagation();
        setIncluded(book.id, scope, !pressed);
      }
    }, ico(scope === "global" ? "globe" : "chat"), h("span", { text: label }));
  }
  function includeToggles(book) {
    return h("div", { class: "ecco-lore-includes" }, inclusionButton(book, "global"), inclusionButton(book, "chat"));
  }
  function findInclusionControl(bookId, scope) {
    for (const element of Array.from(overlay.querySelectorAll("[data-scope]"))) {
      if (element.getAttribute("data-scope") === scope && element.getAttribute("data-book-id") === bookId) {
        return element;
      }
    }
    return null;
  }
  async function setIncluded(bookId, scope, next) {
    const key = `${scope}:${bookId}`;
    if (state.pendingInclude.has(key))
      return;
    const set = scope === "global" ? state.globalIds : state.chatIds;
    if (set.has(bookId) === next)
      return;
    if (scope === "chat" && !state.chatId)
      return;
    const previous = new Set(set);
    if (next)
      set.add(bookId);
    else
      set.delete(bookId);
    state.pendingInclude.add(key);
    render();
    focusInclusionControl(bookId, scope);
    try {
      if (scope === "global") {
        const response = await api("/settings/globalWorldBooks", {
          method: "PUT",
          body: JSON.stringify({ value: Array.from(state.globalIds) })
        });
        if (Array.isArray(response?.value))
          state.globalIds = new Set(strings(response.value));
      } else {
        const chatId = state.chatId;
        const response = await api(`/chats/${encodeURIComponent(chatId)}/world-books/${encodeURIComponent(bookId)}`, {
          method: "PUT",
          body: JSON.stringify({ attached: next })
        });
        const ids = response?.metadata?.chat_world_book_ids;
        if (Array.isArray(ids))
          state.chatIds = new Set(strings(ids));
      }
    } catch (error) {
      if (disposed)
        return;
      if (scope === "global")
        state.globalIds = previous;
      else
        state.chatIds = previous;
      toastError(`Could not update lorebook inclusion: ${error?.message ?? "request failed"}`);
    } finally {
      state.pendingInclude.delete(key);
      if (!disposed) {
        render();
        focusInclusionControl(bookId, scope);
      }
    }
  }
  function focusInclusionControl(bookId, scope) {
    const control = findInclusionControl(bookId, scope);
    if (!control || control.disabled)
      return;
    try {
      control.focus({ preventScroll: true });
    } catch {}
  }
  function findEntry(entryId) {
    return state.entries.find((entry) => entry?.id === entryId) ?? null;
  }
  function entrySwitch(entry) {
    const currentlyDisabled = !!entry?.disabled;
    return h("button", {
      class: "ecco-lore-switch",
      type: "button",
      role: "switch",
      "aria-checked": String(!currentlyDisabled),
      "aria-label": `${currentlyDisabled ? "Enable" : "Disable"} entry: ${entryTitle(entry)}`,
      title: currentlyDisabled ? "Turn this entry on" : "Turn this entry off",
      "data-entry-switch": "",
      "data-entry-id": entry.id,
      disabled: state.pendingEntries.has(entry.id),
      onClick: (event) => {
        event.stopPropagation();
        setEntryEnabled(entry, !!entry.disabled);
      }
    });
  }
  function updateEntryStateDom(entryId) {
    const entry = findEntry(entryId);
    if (!entry)
      return;
    const disabled = !!entry.disabled;
    const pending = state.pendingEntries.has(entryId);
    for (const control of Array.from(overlay.querySelectorAll("[data-entry-switch]"))) {
      if (control.getAttribute("data-entry-id") !== entryId)
        continue;
      control.setAttribute("aria-checked", String(!disabled));
      control.setAttribute("aria-label", `${disabled ? "Enable" : "Disable"} entry: ${entryTitle(entry)}`);
      control.setAttribute("title", disabled ? "Turn this entry on" : "Turn this entry off");
      control.disabled = pending;
      const row = control.closest(".ecco-lore-entry");
      if (row)
        row.classList.toggle("is-off", disabled);
    }
    for (const marker of Array.from(overlay.querySelectorAll("[data-lore-entry-state]"))) {
      marker.textContent = disabled ? "Off" : "On";
    }
    updateEntryCount();
  }
  function focusEntrySwitch(entryId) {
    for (const control of Array.from(overlay.querySelectorAll("[data-entry-switch]"))) {
      if (control.getAttribute("data-entry-id") === entryId && !control.disabled) {
        try {
          control.focus({ preventScroll: true });
        } catch {}
        return;
      }
    }
  }
  async function setEntryEnabled(entry, nextEnabled) {
    const entryId = entry?.id;
    const bookId = state.selectedBookId;
    if (!entryId || !bookId || state.pendingEntries.has(entryId))
      return;
    if (!!entry.disabled === !nextEnabled)
      return;
    const beforeDisabled = !!entry.disabled;
    const beforeRevision = entry.revision;
    const hadRevision = typeof beforeRevision === "number";
    entry.disabled = !nextEnabled;
    if (hadRevision)
      entry.revision = beforeRevision + 1;
    state.pendingEntries.add(entryId);
    updateEntryStateDom(entryId);
    focusEntrySwitch(entryId);
    try {
      const payload = {
        action: "set_enabled",
        entry_ids: [entryId],
        enabled: nextEnabled
      };
      if (hadRevision)
        payload.expected_revisions = { [entryId]: beforeRevision };
      await api(`/world-books/${encodeURIComponent(bookId)}/entries/bulk`, {
        method: "POST",
        body: JSON.stringify(payload)
      });
    } catch (error) {
      if (disposed)
        return;
      entry.disabled = beforeDisabled;
      if (hadRevision)
        entry.revision = beforeRevision;
      toastError(`Could not switch entry: ${error?.message ?? "request failed"}`);
      if (error?.status === 409 || error?.status === 428) {
        loadEntries(bookId);
      }
    } finally {
      state.pendingEntries.delete(entryId);
      if (!disposed) {
        updateEntryStateDom(entryId);
        focusEntrySwitch(entryId);
      }
    }
  }
  function render() {
    if (disposed)
      return;
    overlay.dataset.view = state.view;
    clear(top);
    clear(body);
    bookListHost = null;
    drawBookList = null;
    entryListHost = null;
    drawEntryList = null;
    entryCountEl = null;
    if (state.view === "books")
      renderBooks();
    else if (state.view === "book")
      renderBook();
    else
      renderReader();
  }
  function drawBookGroups(host) {
    const needle = state.bookQuery.trim().toLowerCase();
    const included = state.books.filter((book) => isIncluded(book.id) && bookMatches(book, needle)).sort((a, b) => String(a.name ?? "").localeCompare(String(b.name ?? ""), undefined, { sensitivity: "base" }));
    const managedAvailable = state.books.filter((book) => !isIncluded(book.id) && isManaged(book)).length;
    const available = state.books.filter((book) => !isIncluded(book.id) && (state.showHidden || !isManaged(book)) && bookMatches(book, needle)).sort((a, b) => String(a.name ?? "").localeCompare(String(b.name ?? ""), undefined, { sensitivity: "base" }));
    const includedGroup = h("div", { class: "ecco-lore-group", "data-lore-group": "included" }, h("div", { class: "ecco-lore-group-head" }, h("span", { text: "Included" }), h("span", { class: "ecco-lore-group-count", text: `(${included.length})` })));
    if (included.length === 0) {
      includedGroup.append(h("div", { class: "ecco-lore-group-hint", text: needle ? "No included lorebooks match." : "Nothing included here yet." }));
    } else {
      for (const book of included)
        includedGroup.append(bookRow(book));
    }
    const availableGroup = h("div", { class: "ecco-lore-group", "data-lore-group": "available" }, h("div", { class: "ecco-lore-group-head" }, h("span", { text: "Available" }), h("span", { class: "ecco-lore-group-count", text: `(${available.length})` })));
    if (managedAvailable > 0) {
      availableGroup.querySelector(".ecco-lore-group-head")?.append(h("button", {
        class: "ecco-lore-group-action",
        type: "button",
        title: "LumiBooks and card-managed lorebooks are hidden from pickers by default.",
        "aria-expanded": String(state.showHidden),
        text: state.showHidden ? "Hide managed" : `Show managed (${managedAvailable})`,
        onClick: () => {
          state.showHidden = !state.showHidden;
          drawBookList?.();
        }
      }));
    }
    if (available.length === 0) {
      availableGroup.append(h("div", {
        class: "ecco-lore-group-hint",
        text: needle ? "No available lorebooks match." : managedAvailable > 0 && !state.showHidden ? `${managedAvailable} managed lorebook${managedAvailable === 1 ? " is" : "s are"} hidden.` : "Every lorebook is already included."
      }));
    } else {
      for (const book of available)
        availableGroup.append(bookRow(book));
    }
    host.append(includedGroup, availableGroup);
  }
  function bookRow(book) {
    const title = isString(book?.name) ? book.name : "Untitled book";
    const subtitle = bookSubtitle(book);
    const main = h("button", {
      class: "ecco-lore-book-main",
      type: "button",
      title: `Read ${title}`,
      "aria-label": `Read ${title}`,
      onClick: () => openBook(book.id)
    }, h("span", { class: "ecco-lore-book-text" }, h("span", { class: "ecco-lore-book-name", text: title }), subtitle ? h("span", { class: "ecco-lore-sub", text: subtitle }) : null), h("span", { class: "ecco-lore-book-chevron", html: ICONS.chevron }));
    return h("div", { class: "ecco-lore-book", "data-book-id": book.id }, main, includeToggles(book));
  }
  function renderBooks() {
    const searchInput = h("input", {
      type: "search",
      placeholder: "Search lorebooks…",
      "aria-label": "Search lorebooks",
      value: state.bookQuery,
      spellcheck: "false",
      autocomplete: "off",
      onInput: (event) => {
        state.bookQuery = event.target.value;
        drawBookList?.();
      }
    });
    top.append(h("div", { class: "ecco-lore-search" }, ico("search"), searchInput), iconButton("refresh", "Refresh lorebooks", () => {
      refreshData();
    }, { pending: state.loading }));
    if (state.error)
      body.append(h("div", { class: "ecco-lore-banner", text: state.error }));
    if (!state.chatId && state.books.length > 0) {
      body.append(h("div", { class: "ecco-lore-note", text: "No active chat. Only always-on inclusion can be changed." }));
    }
    if (state.loading && state.books.length === 0) {
      body.append(empty("Loading lorebooks…"));
      return;
    }
    if (state.error && state.books.length === 0) {
      body.append(errorBox(state.error, () => {
        refreshData();
      }));
      return;
    }
    if (state.books.length === 0) {
      body.append(empty("No lorebooks found."));
      return;
    }
    bookListHost = h("div", { class: "ecco-lore-groups" });
    body.append(bookListHost);
    drawBookList = () => {
      if (!bookListHost)
        return;
      clear(bookListHost);
      drawBookGroups(bookListHost);
    };
    drawBookList();
  }
  function renderBook() {
    const book = bookById(state.selectedBookId);
    if (!book) {
      state.view = "books";
      state.selectedBookId = null;
      state.selectedEntryId = null;
      render();
      return;
    }
    top.append(iconButton("back", "Back to all lorebooks", goBooks), heading(isString(book.name) ? book.name : "Untitled book", bookSubtitle(book)), includeToggles(book));
    if (state.entriesError) {
      body.append(errorBox(state.entriesError, () => {
        if (state.selectedBookId)
          loadEntries(state.selectedBookId);
      }));
      return;
    }
    if (state.entriesLoading && state.entries.length === 0) {
      body.append(empty("Loading entries…"));
      return;
    }
    if (state.entries.length === 0) {
      body.append(empty("This lorebook has no entries."));
      return;
    }
    const searchInput = h("input", {
      type: "search",
      placeholder: "Search titles, keys and content…",
      "aria-label": "Search entries",
      value: state.entryQuery,
      spellcheck: "false",
      autocomplete: "off",
      onInput: (event) => {
        state.entryQuery = event.target.value;
        drawEntryList?.();
      }
    });
    entryCountEl = h("span", { class: "ecco-lore-count", "data-lore-entry-count": "", text: entryCountText() });
    body.append(h("div", { class: "ecco-lore-listbar" }, h("div", { class: "ecco-lore-search" }, ico("search"), searchInput), entryCountEl));
    entryListHost = h("div", { class: "ecco-lore-entries" });
    body.append(entryListHost);
    drawEntryList = () => {
      if (!entryListHost)
        return;
      clear(entryListHost);
      const visible = visibleEntries();
      if (visible.length === 0) {
        entryListHost.append(empty(state.entryQuery.trim() ? "No entries match." : "This lorebook has no entries."));
      } else {
        for (const entry of visible)
          entryListHost.append(entryRow(entry));
      }
      updateEntryCount();
    };
    drawEntryList();
  }
  function entryRow(entry) {
    const title = entryTitle(entry);
    const keys = keysSummary(entry);
    const hasKeys = primaryKeys(entry).length > 0;
    const main = h("button", {
      class: "ecco-lore-entry-main",
      type: "button",
      title: `Read ${title}`,
      "aria-label": `Read entry: ${title}`,
      onClick: () => openReader(entry.id)
    }, h("span", { class: "ecco-lore-entry-title", text: title }), h("span", { class: "ecco-lore-entry-meta" }, typeBadge(entry), h("span", { text: positionLabel(entry) }), keys ? h("span", { text: `keys: ${keys}` }) : entryKind(entry) === "trigger" && !hasKeys ? h("span", { text: "No keywords" }) : null, h("span", { class: "ecco-lore-offtag", text: "Off" })));
    return h("div", {
      class: `ecco-lore-entry${entry.disabled ? " is-off" : ""}`,
      "data-entry-id": entry.id
    }, entrySwitch(entry), main);
  }
  function keySection(label, values) {
    if (values.length === 0)
      return null;
    return h("div", { class: "ecco-lore-keys" }, h("div", { class: "ecco-lore-section-label", text: label }), h("div", { class: "ecco-lore-keychips" }, ...values.map((value) => h("span", { class: "ecco-lore-key", text: value }))));
  }
  function renderReader() {
    const entry = state.selectedEntryId ? findEntry(state.selectedEntryId) : null;
    const book = bookById(state.selectedBookId);
    if (!entry) {
      top.append(iconButton("back", "Back to entries", goBook));
      body.append(empty("That entry is no longer in this lorebook."));
      return;
    }
    const title = entryTitle(entry);
    top.append(iconButton("back", "Back to entries", goBook), heading(title, isString(book?.name) ? book.name : "Lorebook"), h("span", { class: "ecco-lore-state", "data-lore-entry-state": "", text: entry.disabled ? "Off" : "On" }), entrySwitch(entry));
    const facts = [typeBadge(entry), h("span", { class: "ecco-lore-fact", text: positionLabel(entry) })];
    const order = Number(entry.order_value);
    if (Number.isFinite(order))
      facts.push(h("span", { class: "ecco-lore-fact", text: `Order ${order}` }));
    const priority = Number(entry.priority);
    if (Number.isFinite(priority))
      facts.push(h("span", { class: "ecco-lore-fact", text: `Priority ${priority}` }));
    const probability = Number(entry.probability);
    if (Number.isFinite(probability) && (entry.use_probability || probability !== 100)) {
      facts.push(h("span", { class: "ecco-lore-fact", text: `Chance ${probability}%` }));
    }
    if (isString(entry.group_name))
      facts.push(h("span", { class: "ecco-lore-fact", text: `Group ${entry.group_name}` }));
    const primary = primaryKeys(entry);
    const secondary = secondaryKeys(entry);
    const content = typeof entry.content === "string" ? entry.content : "";
    const hasContent = content.trim().length > 0;
    body.append(h("div", { class: "ecco-lore-reader" }, h("div", { class: "ecco-lore-facts" }, ...facts), keySection("Primary keys", primary) ?? (secondary.length === 0 ? h("div", { class: "ecco-lore-nokeys", text: "No keywords" }) : null), keySection("Secondary keys", secondary), h("div", { class: "ecco-lore-section-label", text: "Content" }), h("div", {
      class: `ecco-lore-content${hasContent ? "" : " is-empty"}`,
      text: hasContent ? content : "This entry has no content.",
      "aria-label": "Entry content"
    })));
  }
  function openBook(bookId) {
    if (!state.books.some((book) => book?.id === bookId))
      return;
    state.selectedBookId = bookId;
    state.selectedEntryId = null;
    state.entryQuery = "";
    state.entries = [];
    state.entriesError = "";
    state.view = "book";
    render();
    body.scrollTop = 0;
    loadEntries(bookId);
  }
  function goBooks() {
    state.view = "books";
    state.selectedBookId = null;
    state.selectedEntryId = null;
    state.entryQuery = "";
    state.entries = [];
    state.entriesError = "";
    render();
    body.scrollTop = 0;
  }
  function openReader(entryId) {
    if (!findEntry(entryId))
      return;
    state.selectedEntryId = entryId;
    state.view = "reader";
    render();
    body.scrollTop = 0;
  }
  function goBook() {
    state.view = "book";
    state.selectedEntryId = null;
    render();
    body.scrollTop = 0;
  }
  async function fetchAllBooks() {
    const books = [];
    let offset = 0;
    let total = Number.POSITIVE_INFINITY;
    while (offset < total) {
      const page = await api(`/world-books?limit=200&offset=${offset}`);
      const rows = Array.isArray(page?.data) ? page.data : [];
      books.push(...rows);
      if (typeof page?.total === "number")
        total = page.total;
      if (rows.length === 0)
        break;
      offset += rows.length;
    }
    return books;
  }
  async function fetchGlobalIds() {
    const response = await fetch(`${API}/settings/globalWorldBooks`, {
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/json" }
    });
    if (response.status === 404)
      return [];
    if (!response.ok)
      throw await readError(response);
    const body = await response.json().catch(() => null);
    return strings(body?.value);
  }
  async function fetchChatAttachments(chatId) {
    const chat = await api(`/chats/${encodeURIComponent(chatId)}?messages=false`);
    const attachments = await api(`/chats/${encodeURIComponent(chatId)}/world-books`);
    return {
      ids: strings(chat?.metadata?.chat_world_book_ids),
      attachments: Array.isArray(attachments) ? attachments : []
    };
  }
  async function fetchAllEntries(bookId) {
    const entries = [];
    let offset = 0;
    let total = Number.POSITIVE_INFINITY;
    while (offset < total) {
      const page = await api(`/world-books/${encodeURIComponent(bookId)}/entries?limit=1000&offset=${offset}&sort_by=order&sort_dir=asc`);
      const rows = Array.isArray(page?.data) ? page.data : [];
      entries.push(...rows);
      if (typeof page?.total === "number")
        total = page.total;
      if (rows.length === 0)
        break;
      offset += rows.length;
    }
    return entries;
  }
  async function refreshData() {
    if (disposed)
      return;
    const sequence = ++dataSequence;
    state.loading = true;
    if (state.view === "books" && state.books.length === 0)
      render();
    try {
      const chatId = activeChatId();
      const [books, globalIds, chatState] = await Promise.all([
        fetchAllBooks(),
        fetchGlobalIds(),
        chatId ? fetchChatAttachments(chatId) : Promise.resolve({ ids: [], attachments: [] })
      ]);
      if (disposed || sequence !== dataSequence)
        return;
      state.books = books;
      state.globalIds = new Set(globalIds);
      state.chatId = chatId;
      state.chatIds = new Set(chatState.ids);
      state.sources = new Map;
      for (const attachment of chatState.attachments) {
        if (isString(attachment?.id)) {
          state.sources.set(attachment.id, Array.isArray(attachment.sources) ? attachment.sources : []);
        }
      }
      state.loading = false;
      state.error = "";
      if (state.selectedBookId && !state.books.some((book) => book?.id === state.selectedBookId)) {
        state.selectedBookId = null;
        state.selectedEntryId = null;
        state.entries = [];
        state.entriesError = "";
        state.view = "books";
      }
      render();
      loadHidden();
    } catch (error) {
      if (disposed || sequence !== dataSequence)
        return;
      state.loading = false;
      state.error = error?.message ?? "Could not load lorebooks.";
      render();
    }
  }
  async function loadEntries(bookId) {
    const sequence = ++entriesSequence;
    state.entriesLoading = true;
    state.entriesError = "";
    if (state.view === "book")
      render();
    try {
      const entries = await fetchAllEntries(bookId);
      if (disposed || sequence !== entriesSequence || state.selectedBookId !== bookId)
        return;
      state.entries = entries;
      state.entriesLoading = false;
      if (state.selectedEntryId && !entries.some((entry) => entry?.id === state.selectedEntryId)) {
        state.selectedEntryId = null;
        if (state.view === "reader")
          state.view = "book";
      }
      render();
    } catch (error) {
      if (disposed || sequence !== entriesSequence || state.selectedBookId !== bookId)
        return;
      state.entriesLoading = false;
      state.entriesError = error?.message ?? "Could not load entries.";
      render();
    }
  }
  function loadHidden() {
    if (disposed)
      return Promise.resolve();
    return new Promise((resolve) => {
      const requestId = ++hiddenSequence;
      const timer = setTimeout(() => {
        const pending = pendingHidden.get(requestId);
        if (pending) {
          pendingHidden.delete(requestId);
          resolve();
        }
      }, 3000);
      hiddenTimeouts.add(timer);
      pendingHidden.set(requestId, {
        timer,
        resolve: (payload) => {
          const hiddenIds = strings(payload?.hiddenIds);
          const hiddenNames = strings(payload?.hidden);
          if (!disposed) {
            state.hiddenIds = new Set(hiddenIds);
            state.hiddenNames = new Set(hiddenNames);
            if (state.view === "books")
              drawBookList?.();
          }
          resolve();
        }
      });
      try {
        ctx.sendToBackend({ type: "ecco:hidden-books", requestId });
      } catch {
        const pending = pendingHidden.get(requestId);
        if (pending) {
          clearTimeout(pending.timer);
          hiddenTimeouts.delete(pending.timer);
          pendingHidden.delete(requestId);
        }
        resolve();
      }
    });
  }
  let offBackend = null;
  try {
    offBackend = ctx.onBackendMessage?.((payload) => {
      if (payload?.type !== "ecco:hidden-books")
        return;
      const requestId = payload.requestId;
      const pending = pendingHidden.get(requestId);
      if (!pending)
        return;
      clearTimeout(pending.timer);
      hiddenTimeouts.delete(pending.timer);
      pendingHidden.delete(requestId);
      pending.resolve(payload);
    }) ?? null;
  } catch {}
  const disposers = [];
  function subscribe(id, handler) {
    try {
      const off = ctx?.state?.subscribe?.(id, handler);
      if (typeof off === "function")
        disposers.push(off);
    } catch {}
  }
  let refreshTimer = null;
  function scheduleRefresh() {
    if (disposed || refreshTimer)
      return;
    refreshTimer = setTimeout(() => {
      refreshTimer = null;
      if (!disposed)
        refreshData();
    }, 60);
  }
  let loreVisible = false;
  subscribe("chat.active", () => {
    scheduleRefresh();
  });
  subscribe("ui.drawer", (value) => {
    const visible = !!(value?.open && value?.tabId === targetTabId);
    if (visible && !loreVisible) {
      refreshData();
    }
    loreVisible = visible;
  });
  try {
    loreVisible = !!(getSelector("ui.drawer")?.open && getSelector("ui.drawer")?.tabId === targetTabId);
  } catch {}
  render();
  refreshData();
  return {
    dispose: () => {
      disposed = true;
      if (refreshTimer) {
        clearTimeout(refreshTimer);
        refreshTimer = null;
      }
      for (const off of disposers.splice(0)) {
        try {
          off();
        } catch {}
      }
      try {
        offBackend?.();
      } catch {}
      for (const pending of pendingHidden.values()) {
        clearTimeout(pending.timer);
        hiddenTimeouts.delete(pending.timer);
      }
      pendingHidden.clear();
      for (const timer of hiddenTimeouts)
        clearTimeout(timer);
      hiddenTimeouts.clear();
      overlayObserver?.disconnect();
      overlayObserver = null;
      overlay.remove();
      if (nativeHidden)
        host.removeAttribute("data-ecco-lore-host");
      try {
        fallbackTab?.destroy?.();
      } catch {}
    }
  };
}

// src/card-art.ts
var STORAGE_KEY = "local_mods.cardart";
var ROOT_ATTR = "data-local-mods-cardart";
var CARD_ART_STYLE = `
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
`;
function readCardArtMode() {
  try {
    return localStorage.getItem(STORAGE_KEY) === "shown" ? "shown" : "blur";
  } catch {
    return "blur";
  }
}
function applyCardArt(mode) {
  if (mode === "shown")
    document.documentElement.removeAttribute(ROOT_ATTR);
  else
    document.documentElement.setAttribute(ROOT_ATTR, "blur");
}
function writeCardArtMode(mode) {
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {}
  applyCardArt(mode);
}
function installCardArt(ctx) {
  const removeStyle = ctx.dom.addStyle(CARD_ART_STYLE);
  applyCardArt(readCardArtMode());
  return () => {
    removeStyle?.();
    document.documentElement.removeAttribute(ROOT_ATTR);
  };
}

// src/ui-tweaks.ts
var STORAGE_KEY2 = "local_mods.roulette";
var ROOT_ATTR2 = "data-local-mods-roulette";
var AUDIO_STORAGE_KEY = "local_mods.audio";
var AUDIO_ROOT_ATTR = "data-local-mods-audio";
var UI_TWEAKS_STYLE = `
html[${ROOT_ATTR2}="hidden"] .connections-stack button:has(> svg.lucide-shuffle),
html[${ROOT_ATTR2}="hidden"] [data-spindle-drawer-tab="connections"] button:has(> svg.lucide-shuffle) {
  display: none !important;
}
/* ConnectionsPanel renders Speech-to-Text and Text-to-Speech as the last two
   direct section children of .connections-stack (SECTIONS map in
   ConnectionsPanel.tsx). Position keeps this locale-independent. */
html[${AUDIO_ROOT_ATTR}="hidden"] .connections-stack > section:nth-last-of-type(-n+2) {
  display: none !important;
}
`;
function readRouletteMode() {
  try {
    return localStorage.getItem(STORAGE_KEY2) === "shown" ? "shown" : "hidden";
  } catch {
    return "hidden";
  }
}
function applyRouletteMode(mode) {
  if (mode === "shown")
    document.documentElement.removeAttribute(ROOT_ATTR2);
  else
    document.documentElement.setAttribute(ROOT_ATTR2, "hidden");
}
function writeRouletteMode(mode) {
  try {
    localStorage.setItem(STORAGE_KEY2, mode);
  } catch {}
  applyRouletteMode(mode);
}
function readAudioMode() {
  try {
    return localStorage.getItem(AUDIO_STORAGE_KEY) === "shown" ? "shown" : "hidden";
  } catch {
    return "hidden";
  }
}
function applyAudioMode(mode) {
  if (mode === "shown")
    document.documentElement.removeAttribute(AUDIO_ROOT_ATTR);
  else
    document.documentElement.setAttribute(AUDIO_ROOT_ATTR, "hidden");
}
function writeAudioMode(mode) {
  try {
    localStorage.setItem(AUDIO_STORAGE_KEY, mode);
  } catch {}
  applyAudioMode(mode);
}
function installUiTweaks(ctx) {
  const removeStyle = ctx.dom.addStyle(UI_TWEAKS_STYLE);
  applyRouletteMode(readRouletteMode());
  applyAudioMode(readAudioMode());
  return () => {
    removeStyle?.();
    document.documentElement.removeAttribute(ROOT_ATTR2);
    document.documentElement.removeAttribute(AUDIO_ROOT_ATTR);
  };
}

// src/connections-overhaul.ts
var STORAGE_KEY3 = "local_mods.connections";
var OPEN_STORAGE_KEY = "local_mods.connections.open";
var ROOT_ATTR3 = "data-local-mods-connections";
var ROOT_SELECTOR = ".connections-stack";
var CONNECTIONS_OVERHAUL_STYLE = `
html[${ROOT_ATTR3}="overhaul"] .connections-stack {
  gap: 12px !important;
  padding-bottom: 24px !important;
}

html[${ROOT_ATTR3}="overhaul"] .connections-stack > [data-lm-conn-search="true"] {
  min-height: 42px;
  padding: 0 12px !important;
  border: 1px solid var(--lumiverse-border) !important;
  border-radius: 12px !important;
  background: color-mix(in srgb, var(--lumiverse-bg-elevated, var(--lumiverse-bg)) 76%, transparent) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, .035);
  transition: border-color .18s ease, background .18s ease, box-shadow .18s ease;
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack > [data-lm-conn-search="true"]:focus-within {
  border-color: var(--lumiverse-primary-050, var(--lumiverse-primary)) !important;
  background: var(--lumiverse-bg-elevated, var(--lumiverse-bg)) !important;
  box-shadow: 0 0 0 3px var(--lumiverse-primary-010, rgba(147, 112, 219, .14));
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack > [data-lm-conn-search="true"] input[type="search"] {
  height: 40px;
  font-size: calc(12.5px * var(--lumiverse-font-scale, 1)) !important;
}

html[${ROOT_ATTR3}="overhaul"] .connections-stack > [data-lm-conn-primary="true"] {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px !important;
  border: 1px solid var(--lumiverse-border) !important;
  border-radius: 16px !important;
  background: color-mix(in srgb, var(--lumiverse-bg-elevated, var(--lumiverse-bg)) 88%, transparent) !important;
  box-shadow: 0 10px 28px rgba(0, 0, 0, .14);
}

html[${ROOT_ATTR3}="overhaul"] .connections-stack section[data-lm-conn-section] {
  margin: 0 !important;
  padding: 0 !important;
  border: 1px solid var(--lumiverse-border) !important;
  border-radius: 14px !important;
  background: color-mix(in srgb, var(--lumiverse-bg-elevated, var(--lumiverse-bg)) 80%, transparent) !important;
  overflow: hidden;
  transition: border-color .18s ease;
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack section[data-lm-conn-section]:has([class*="_form_"]) {
  overflow: visible !important;
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack section[data-lm-conn-section]:has([class*="_form_"]) > h3[data-lm-conn-heading] {
  border-radius: 13px 13px 0 0;
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack section[data-lm-conn-section][data-lm-collapsed="true"]:has([class*="_form_"]) > h3[data-lm-conn-heading] {
  border-radius: 13px;
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack section[data-lm-conn-section]:hover {
  border-color: var(--lumiverse-border-hover, var(--lumiverse-border)) !important;
}

html[${ROOT_ATTR3}="overhaul"] .connections-stack section[data-lm-conn-section] > h3[data-lm-conn-heading] {
  display: flex !important;
  align-items: center;
  gap: 9px !important;
  min-height: 44px;
  box-sizing: border-box;
  margin: 0 !important;
  padding: 10px 14px !important;
  color: var(--lumiverse-text) !important;
  font-size: calc(12.5px * var(--lumiverse-font-scale, 1)) !important;
  font-weight: 650 !important;
  letter-spacing: .01em;
  cursor: pointer;
  user-select: none;
  transition: background .15s ease, color .15s ease;
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack section[data-lm-conn-section] > h3[data-lm-conn-heading]:hover {
  background: var(--lumiverse-fill-subtle) !important;
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack section[data-lm-conn-section] > h3[data-lm-conn-heading]:focus-visible {
  outline: 2px solid var(--lumiverse-primary);
  outline-offset: -2px;
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack section[data-lm-conn-section] > h3[data-lm-conn-heading]::before {
  content: '';
  flex: none;
  width: 0;
  height: 0;
  border-left: 5px solid var(--lumiverse-text-muted);
  border-top: 4px solid transparent;
  border-bottom: 4px solid transparent;
  transition: transform .18s ease;
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack section[data-lm-conn-section][data-lm-collapsed="false"] > h3[data-lm-conn-heading]::before {
  transform: rotate(90deg);
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack section[data-lm-conn-section] > h3[data-lm-conn-heading]::after {
  content: attr(data-lm-conn-count);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  min-width: 20px;
  height: 20px;
  margin-left: auto;
  padding: 0 7px;
  border: 1px solid var(--lumiverse-primary-020, rgba(147, 112, 219, .2));
  border-radius: 999px;
  background: var(--lumiverse-primary-015, rgba(147, 112, 219, .15));
  color: var(--lumiverse-primary);
  font-size: calc(10.5px * var(--lumiverse-font-scale, 1));
  font-weight: 650;
  line-height: 1;
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack section[data-lm-conn-section][data-lm-empty="true"] > h3[data-lm-conn-heading]::after {
  border-color: transparent;
  background: var(--lumiverse-fill-subtle);
  color: var(--lumiverse-text-dim);
}

html[${ROOT_ATTR3}="overhaul"] .connections-stack section[data-lm-conn-section] > :not(h3) {
  padding: 0 12px 14px !important;
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack section[data-lm-conn-section][data-lm-collapsed="true"] > :not(h3) {
  display: none !important;
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack section[data-lm-conn-section][data-lm-collapsed="false"] > :not(h3) {
  animation: lm-conn-reveal .18s ease both;
}
@keyframes lm-conn-reveal {
  from { opacity: 0; transform: translateY(-2px); }
  to { opacity: 1; transform: none; }
}

html[${ROOT_ATTR3}="overhaul"] .connections-stack button:has(> svg.lucide-plus):has(> span),
html[${ROOT_ATTR3}="overhaul"] .connections-stack button:has(> svg.lucide-folder-plus):has(> span) {
  display: inline-flex;
  align-items: center;
  gap: 7px !important;
  min-height: 34px;
  padding: 0 12px !important;
  border-radius: 10px !important;
  font-size: calc(12px * var(--lumiverse-font-scale, 1)) !important;
  font-weight: 600 !important;
  transition: background .15s ease, border-color .15s ease, color .15s ease, filter .15s ease, transform .15s ease;
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack [class*="_createActions_"] {
  gap: 8px !important;
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack [class*="_toolbar_"]:has(> [class*="_createActions_"]) > [class*="_createActions_"] {
  flex: 1 1 auto;
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack [class*="_createActions_"] > button:has(> svg.lucide-plus):has(> span) {
  flex: 1 1 120px;
  justify-content: center;
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack button:has(> svg.lucide-plus):has(> span) {
  border-color: var(--lumiverse-primary) !important;
  background: var(--lumiverse-primary) !important;
  color: var(--lumiverse-primary-contrast, #fff) !important;
  box-shadow: 0 6px 16px color-mix(in srgb, var(--lumiverse-primary) 25%, transparent);
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack button:has(> svg.lucide-plus):has(> span):hover {
  filter: brightness(1.07);
  transform: translateY(-1px);
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack button:has(> svg.lucide-folder-plus):has(> span) {
  border-color: var(--lumiverse-border) !important;
  background: transparent !important;
  color: var(--lumiverse-text-muted) !important;
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack button:has(> svg.lucide-folder-plus):has(> span):hover {
  border-color: var(--lumiverse-border-hover, var(--lumiverse-border)) !important;
  background: var(--lumiverse-fill-subtle) !important;
  color: var(--lumiverse-text) !important;
}

html[${ROOT_ATTR3}="overhaul"] .connections-stack [data-component="ConnectionItem"] {
  border: 1px solid transparent;
  border-radius: 12px;
  transition: background .15s ease, border-color .15s ease;
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack [data-component="ConnectionItem"]:hover {
  border-color: var(--lumiverse-border-subtle, var(--lumiverse-border));
  background: color-mix(in srgb, var(--lumiverse-primary) 5%, transparent);
}

html[${ROOT_ATTR3}="overhaul"] .connections-stack [class*="_folderHeader_"],
html[${ROOT_ATTR3}="overhaul"] .connections-stack [class*="_recentHeader_"] {
  border-radius: 10px;
  transition: background .15s ease;
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack [class*="_folderHeader_"]:hover,
html[${ROOT_ATTR3}="overhaul"] .connections-stack [class*="_recentHeader_"]:hover {
  background: var(--lumiverse-fill-subtle);
}

/* Per-connection edit / create form. The native form has no heading of its
   own and inherits the generic shared field chrome; this gives it a card
   boundary, a consistent field rhythm and a full-width action row. */
html[${ROOT_ATTR3}="overhaul"] .connections-stack [class*="_form_"] {
  gap: 12px !important;
  padding: 14px !important;
  border: 1px solid var(--lumiverse-primary-020, var(--lumiverse-border)) !important;
  border-radius: 12px !important;
  background: color-mix(in srgb, var(--lumiverse-bg) 68%, var(--lumiverse-bg-elevated, var(--lumiverse-bg))) !important;
  box-shadow: 0 10px 26px rgba(0, 0, 0, .16), inset 0 1px 0 rgba(255, 255, 255, .03);
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack [class*="_form_"]::before {
  content: 'Connection settings';
  display: block;
  margin: 0 0 2px;
  color: var(--lumiverse-primary);
  font-size: calc(10.5px * var(--lumiverse-font-scale, 1));
  font-weight: 700;
  letter-spacing: .09em;
  text-transform: uppercase;
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack [class*="_form_"] [class*="_formField_"] {
  margin-bottom: 12px !important;
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack [class*="_form_"] [class*="_formLabel_"] {
  margin-bottom: 6px !important;
  color: var(--lumiverse-text-muted) !important;
  font-size: calc(11px * var(--lumiverse-font-scale, 1)) !important;
  font-weight: 650 !important;
  letter-spacing: .055em;
  text-transform: uppercase;
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack [class*="_form_"] [class*="_formHint_"] {
  margin-top: 5px !important;
  font-size: calc(10.5px * var(--lumiverse-font-scale, 1)) !important;
  line-height: 1.45;
  color: var(--lumiverse-text-dim) !important;
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack [class*="_form_"] [class*="_input_"],
html[${ROOT_ATTR3}="overhaul"] .connections-stack [class*="_form_"] [class*="_textarea_"] {
  padding: 9px 11px !important;
  border-color: var(--lumiverse-border) !important;
  border-radius: 9px !important;
  background: var(--lumiverse-bg, rgba(0, 0, 0, .25)) !important;
  color: var(--lumiverse-text) !important;
  font-size: calc(12.5px * var(--lumiverse-font-scale, 1)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, .025);
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack [class*="_form_"] [class*="_select_"] {
  padding: 9px 34px 9px 11px !important;
  border-color: var(--lumiverse-border) !important;
  border-radius: 9px !important;
  background: var(--lumiverse-bg, rgba(0, 0, 0, .25)) !important;
  color: var(--lumiverse-text) !important;
  font-size: calc(12.5px * var(--lumiverse-font-scale, 1)) !important;
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack [class*="_form_"] [class*="_input_"]:focus,
html[${ROOT_ATTR3}="overhaul"] .connections-stack [class*="_form_"] [class*="_textarea_"]:focus,
html[${ROOT_ATTR3}="overhaul"] .connections-stack [class*="_form_"] [class*="_select_"]:focus {
  border-color: var(--lumiverse-primary) !important;
  box-shadow: 0 0 0 3px var(--lumiverse-primary-010, rgba(147, 112, 219, .14)) !important;
  outline: none !important;
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack [class*="_form_"] [class*="_formActions_"] {
  position: sticky;
  bottom: 0;
  z-index: 3;
  gap: 8px !important;
  margin: 6px -14px -14px !important;
  padding: 10px 14px 12px !important;
  border-top: 1px solid var(--lumiverse-border-subtle, var(--lumiverse-border));
  border-radius: 0 0 11px 11px;
  background: var(--lumiverse-bg-elevated, var(--lumiverse-bg)) !important;
  box-shadow: 0 -8px 20px rgba(0, 0, 0, .12);
}
html[${ROOT_ATTR3}="overhaul"] .connections-stack [class*="_form_"] [class*="_formActions_"] > button {
  flex: 1 1 0;
  min-height: 36px;
  border-radius: 10px !important;
  font-size: calc(12.5px * var(--lumiverse-font-scale, 1)) !important;
  font-weight: 600 !important;
}

.sidebar-ux-panel:has([data-spindle-drawer-tab="connections"][data-canvas-active]) .sidebar-ux-panel-header {
  background: linear-gradient(180deg, color-mix(in srgb, var(--lumiverse-primary) 7%, var(--lumiverse-bg-elevated, var(--lumiverse-bg))) 0%, var(--lumiverse-bg) 100%) !important;
  border-bottom-color: var(--lumiverse-border) !important;
}
.sidebar-ux-panel:has([data-spindle-drawer-tab="connections"][data-canvas-active]) .sidebar-ux-panel-title {
  font-size: calc(17px * var(--lumiverse-font-scale, 1)) !important;
  letter-spacing: -.015em;
}
.sidebar-ux-panel:has([data-spindle-drawer-tab="connections"][data-canvas-active]) .sidebar-ux-panel-content {
  scrollbar-width: thin;
  scrollbar-color: var(--lumiverse-border) transparent;
}
.sidebar-ux-panel:has([data-spindle-drawer-tab="connections"][data-canvas-active]) .sidebar-ux-panel-content::-webkit-scrollbar {
  width: 8px;
}
.sidebar-ux-panel:has([data-spindle-drawer-tab="connections"][data-canvas-active]) .sidebar-ux-panel-content::-webkit-scrollbar-thumb {
  border: 2px solid transparent;
  border-radius: 999px;
  background: var(--lumiverse-border);
  background-clip: padding-box;
}

@media (prefers-reduced-motion: reduce) {
  html[${ROOT_ATTR3}="overhaul"] .connections-stack section[data-lm-conn-section],
  html[${ROOT_ATTR3}="overhaul"] .connections-stack section[data-lm-conn-section] > h3[data-lm-conn-heading],
  html[${ROOT_ATTR3}="overhaul"] .connections-stack button:has(> svg.lucide-plus):has(> span),
  html[${ROOT_ATTR3}="overhaul"] .connections-stack button:has(> svg.lucide-folder-plus):has(> span),
  html[${ROOT_ATTR3}="overhaul"] .connections-stack [data-component="ConnectionItem"],
  html[${ROOT_ATTR3}="overhaul"] .connections-stack [class*="_folderHeader_"],
  html[${ROOT_ATTR3}="overhaul"] .connections-stack [class*="_recentHeader_"] {
    transition: none !important;
  }
  html[${ROOT_ATTR3}="overhaul"] .connections-stack section[data-lm-conn-section][data-lm-collapsed="false"] > :not(h3) {
    animation: none !important;
  }
  html[${ROOT_ATTR3}="overhaul"] .connections-stack button:has(> svg.lucide-plus):has(> span):hover {
    transform: none !important;
  }
}
`;
function readOpenMap() {
  try {
    const raw = localStorage.getItem(OPEN_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}
function writeOpenMap(map) {
  try {
    localStorage.setItem(OPEN_STORAGE_KEY, JSON.stringify(map));
  } catch {}
}
function sectionKey(text, index) {
  const lower = text.toLowerCase();
  if (/speech\s*-?\s*to\s*-?\s*text/.test(lower))
    return "speech-to-text";
  if (/text\s*-?\s*to\s*-?\s*speech/.test(lower))
    return "text-to-speech";
  if (lower.includes("decision"))
    return "decision";
  if (lower.includes("embedding"))
    return "embeddings";
  if (lower.includes("image"))
    return "image";
  return `section-${index}`;
}
function readConnectionsMode() {
  try {
    return localStorage.getItem(STORAGE_KEY3) === "default" ? "default" : "overhaul";
  } catch {
    return "overhaul";
  }
}
function applyConnectionsMode(mode) {
  if (mode === "overhaul")
    document.documentElement.setAttribute(ROOT_ATTR3, "overhaul");
  else
    document.documentElement.removeAttribute(ROOT_ATTR3);
}
var currentRoot = null;
var rootObserver = null;
var documentObserver = null;
var pendingFrame = null;
function scheduleEnhance() {
  if (pendingFrame !== null)
    return;
  const raf = typeof requestAnimationFrame === "function" ? requestAnimationFrame : (cb) => setTimeout(cb, 0);
  pendingFrame = raf(() => {
    pendingFrame = null;
    enhanceConnections();
  });
}
function topLevelSections(root) {
  return Array.from(root.querySelectorAll("section")).filter((section) => {
    if (section.parentElement?.closest("section"))
      return false;
    return Array.from(section.children).some((child) => child.tagName === "H3");
  });
}
function tagPrimaryAndSearch(root) {
  const directDivs = Array.from(root.children).filter((child) => child.tagName === "DIV");
  const search = directDivs.find((child) => child.querySelector(':scope > input[type="search"]'));
  if (search) {
    search.setAttribute("data-lm-conn-search", "true");
  } else {
    directDivs.forEach((child) => child.removeAttribute("data-lm-conn-search"));
  }
  const primary = directDivs.find((child) => child.matches('[class*="manager"]')) ?? directDivs.find((child) => child.querySelector('[data-component="ConnectionItem"], button > svg.lucide-plus'));
  if (primary)
    primary.setAttribute("data-lm-conn-primary", "true");
}
function enhanceConnections() {
  const root = currentRoot;
  if (!root || !root.isConnected)
    return;
  const active = readConnectionsMode() === "overhaul";
  tagPrimaryAndSearch(root);
  const openMap = readOpenMap();
  const sections = topLevelSections(root);
  for (let index = 0;index < sections.length; index += 1) {
    const section = sections[index];
    const heading = Array.from(section.children).find((child) => child.tagName === "H3");
    if (!heading)
      continue;
    const key = sectionKey(heading.textContent ?? "", index);
    const count = section.querySelectorAll('[class*="_itemRow_"]').length;
    const collapsed = openMap[key] !== true;
    section.setAttribute("data-lm-conn-section", key);
    section.setAttribute("data-lm-collapsed", String(collapsed));
    section.setAttribute("data-lm-empty", String(count === 0));
    heading.setAttribute("data-lm-conn-heading", key);
    heading.setAttribute("data-lm-conn-count", String(count));
    if (active) {
      heading.setAttribute("role", "button");
      heading.setAttribute("tabindex", "0");
      heading.setAttribute("aria-expanded", String(!collapsed));
    } else {
      heading.removeAttribute("role");
      heading.removeAttribute("tabindex");
      heading.removeAttribute("aria-expanded");
    }
  }
}
function toggleSection(section, heading) {
  if (readConnectionsMode() !== "overhaul")
    return;
  const key = section.getAttribute("data-lm-conn-section");
  if (!key)
    return;
  const nextOpen = section.getAttribute("data-lm-collapsed") === "true";
  section.setAttribute("data-lm-collapsed", String(!nextOpen));
  heading.setAttribute("aria-expanded", String(nextOpen));
  const openMap = readOpenMap();
  if (nextOpen)
    openMap[key] = true;
  else
    delete openMap[key];
  writeOpenMap(openMap);
}
function handleClick(event) {
  const target = event.target;
  const heading = target?.closest("h3[data-lm-conn-heading]");
  if (!heading)
    return;
  const section = heading.closest("section[data-lm-conn-section]");
  if (section)
    toggleSection(section, heading);
}
function handleKeydown(event) {
  const key = event.key;
  if (key !== "Enter" && key !== " ")
    return;
  const target = event.target;
  const heading = target?.closest("h3[data-lm-conn-heading]");
  if (!heading)
    return;
  event.preventDefault();
  const section = heading.closest("section[data-lm-conn-section]");
  if (section)
    toggleSection(section, heading);
}
function untag(root) {
  root.querySelectorAll("[data-lm-conn-search], [data-lm-conn-primary], [data-lm-conn-section], [data-lm-conn-heading]").forEach((element) => {
    element.removeAttribute("data-lm-conn-search");
    element.removeAttribute("data-lm-conn-primary");
    element.removeAttribute("data-lm-conn-section");
    element.removeAttribute("data-lm-collapsed");
    element.removeAttribute("data-lm-empty");
    element.removeAttribute("data-lm-conn-heading");
    element.removeAttribute("data-lm-conn-count");
    element.removeAttribute("role");
    element.removeAttribute("tabindex");
    element.removeAttribute("aria-expanded");
  });
}
function attach(root) {
  currentRoot = root;
  root.addEventListener("click", handleClick);
  root.addEventListener("keydown", handleKeydown);
  rootObserver = new MutationObserver(scheduleEnhance);
  rootObserver.observe(root, { childList: true, subtree: true });
  enhanceConnections();
}
function refreshConnectionsOverhaul() {
  enhanceConnections();
}
function writeConnectionsMode(mode) {
  try {
    localStorage.setItem(STORAGE_KEY3, mode);
  } catch {}
  applyConnectionsMode(mode);
  refreshConnectionsOverhaul();
}
function installConnectionsOverhaul(ctx) {
  const removeStyle = ctx.dom.addStyle(CONNECTIONS_OVERHAUL_STYLE);
  applyConnectionsMode(readConnectionsMode());
  const found = document.querySelector(ROOT_SELECTOR);
  if (found instanceof HTMLElement) {
    attach(found);
  } else {
    documentObserver = new MutationObserver(() => {
      const root = document.querySelector(ROOT_SELECTOR);
      if (!(root instanceof HTMLElement))
        return;
      documentObserver?.disconnect();
      documentObserver = null;
      attach(root);
    });
    documentObserver.observe(document.documentElement, { childList: true, subtree: true });
  }
  return () => {
    if (pendingFrame !== null && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(pendingFrame);
      pendingFrame = null;
    }
    documentObserver?.disconnect();
    documentObserver = null;
    rootObserver?.disconnect();
    rootObserver = null;
    if (currentRoot) {
      currentRoot.removeEventListener("click", handleClick);
      currentRoot.removeEventListener("keydown", handleKeydown);
      untag(currentRoot);
      currentRoot = null;
    }
    document.documentElement.removeAttribute(ROOT_ATTR3);
    removeStyle?.();
  };
}

// src/frontend.ts
var style = `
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
`;
var ICON = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>`;
var PRESET_NAME = "SubQ Story - Re SLAVE 1";
async function jget(path) {
  const res = await fetch(path, { credentials: "same-origin" });
  if (!res.ok)
    throw new Error(`${path} → HTTP ${res.status}`);
  return res.json();
}
async function collect() {
  const [presets, conns] = await Promise.all([
    jget("/api/v1/presets?limit=200"),
    jget("/api/v1/connections")
  ]);
  const preset = (presets.data ?? []).find((p) => p.name === PRESET_NAME);
  const subq = (conns.data ?? []).filter((c) => String(c.provider).toLowerCase() === "subq");
  const views = [];
  views.push({
    id: "guidance.composer",
    label: "Greeting guidance (composer action)",
    kind: "code",
    ok: true,
    detail: "interceptor + composer action registered; per-chat switch lives in the composer",
    fixable: false
  });
  views.push({
    id: "subq.connection",
    label: 'Connection profile "subq"',
    kind: "data",
    ok: subq.length > 0,
    detail: subq.length ? `${subq[0].name} · ${subq[0].model ?? "?"}` : "no connection with provider=subq",
    fixable: false
  });
  views.push({
    id: "subq.provider",
    label: "SubQ provider (code patch)",
    kind: "code",
    ok: subq.length > 0,
    detail: subq.length ? 'registered (a request would fail with "Unknown provider" if wiped)' : "no subq connection to check",
    fixable: false
  });
  if (!preset) {
    views.push({ id: "preset.subq_story", label: `Preset "${PRESET_NAME}"`, kind: "data", ok: false, detail: "missing — reapply recreates it", fixable: true });
  } else {
    const so = preset.parameters?.samplerOverrides ?? {};
    const bad = [];
    if (so.temperature !== 1)
      bad.push(`temperature=${so.temperature ?? "unset"}`);
    if (!(so.maxTokens >= 16000))
      bad.push(`maxTokens=${so.maxTokens ?? "unset"}`);
    views.push({
      id: "preset.subq_story",
      label: `Preset "${PRESET_NAME}"`,
      kind: "data",
      ok: bad.length === 0,
      detail: bad.length ? `drifted: ${bad.join(", ")}` : `${preset.prompt_order?.length ?? 0} blocks · temp 1 · max 20000`,
      fixable: true
    });
  }
  return views;
}
async function reapplyPreset() {
  const presets = await jget("/api/v1/presets?limit=200");
  const existing = (presets.data ?? []).find((p) => p.name === PRESET_NAME);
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
    streaming: true
  };
  if (existing) {
    const res = await fetch(`/api/v1/presets/${encodeURIComponent(existing.id)}`, {
      method: "PATCH",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ parameters: { ...existing.parameters ?? {}, samplerOverrides: sampler } })
    });
    if (!res.ok)
      throw new Error(`PATCH failed: HTTP ${res.status}`);
    return "preset repaired";
  }
  const base = (presets.data ?? []).find((p) => p.name === "Re SLAVE 1");
  if (!base)
    throw new Error('base preset "Re SLAVE 1" not found');
  const res = await fetch("/api/v1/presets", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: PRESET_NAME,
      provider: base.provider ?? "loom",
      engine: base.engine ?? "classic",
      parameters: { ...base.parameters ?? {}, samplerOverrides: sampler },
      prompt_order: base.prompt_order ?? [],
      prompts: base.prompts ?? {},
      metadata: base.metadata ?? {}
    })
  });
  if (!res.ok)
    throw new Error(`POST failed: HTTP ${res.status}`);
  return "preset recreated from base";
}
function setupModsTab(ctx) {
  ctx.dom.addStyle(style);
  const tab = ctx.ui.registerDrawerTab({
    id: "local_mods",
    title: "Local Mods",
    shortName: "Mods",
    iconSvg: ICON,
    description: "Status of locally patched mods and one-click repair",
    keywords: ["mods", "patches", "subq", "status", "reapply"]
  });
  const root = document.createElement("div");
  root.className = "lm-root";
  const head = document.createElement("div");
  head.className = "lm-head";
  const title = document.createElement("div");
  title.innerHTML = `<div class="lm-title">Local Mods</div><div class="lm-sub"></div>`;
  const refresh = document.createElement("button");
  refresh.className = "lm-btn";
  refresh.textContent = "Refresh";
  head.append(title, refresh);
  const list = document.createElement("div");
  list.className = "lm-list";
  const actions = document.createElement("div");
  actions.className = "lm-actions";
  const reapply = document.createElement("button");
  reapply.className = "lm-btn";
  reapply.textContent = "Reapply data-side mods";
  actions.append(reapply);
  const art = document.createElement("div");
  art.className = "lm-card lm-ok";
  const artBody = document.createElement("div");
  artBody.className = "lm-body";
  const artName = document.createElement("div");
  artName.className = "lm-name";
  artName.textContent = "Card images";
  const artKind = document.createElement("span");
  artKind.className = "lm-kind";
  artKind.textContent = "ui";
  artName.append(artKind);
  const artDetail = document.createElement("div");
  artDetail.className = "lm-detail";
  artBody.append(artName, artDetail);
  const artButton = document.createElement("button");
  artButton.className = "lm-btn";
  artButton.type = "button";
  artButton.title = "blur all character card art; hover or focus a card to reveal it";
  art.append(artBody, artButton);
  function paintArt() {
    const mode = readCardArtMode();
    artButton.textContent = mode === "blur" ? "Blur all" : "Shown";
    artDetail.textContent = mode === "blur" ? "Character card art is blurred until hovered or focused." : "Character card art is shown.";
  }
  artButton.addEventListener("click", () => {
    writeCardArtMode(readCardArtMode() === "blur" ? "shown" : "blur");
    paintArt();
  });
  paintArt();
  const roulette = document.createElement("div");
  roulette.className = "lm-card lm-ok";
  const rouletteBody = document.createElement("div");
  rouletteBody.className = "lm-body";
  const rouletteName = document.createElement("div");
  rouletteName.className = "lm-name";
  rouletteName.textContent = "New Roulette button";
  const rouletteKind = document.createElement("span");
  rouletteKind.className = "lm-kind";
  rouletteKind.textContent = "ui";
  rouletteName.append(rouletteKind);
  const rouletteDetail = document.createElement("div");
  rouletteDetail.className = "lm-detail";
  rouletteBody.append(rouletteName, rouletteDetail);
  const rouletteButton = document.createElement("button");
  rouletteButton.className = "lm-btn";
  rouletteButton.type = "button";
  rouletteButton.title = "hide the New Roulette action in Connections";
  roulette.append(rouletteBody, rouletteButton);
  function paintRoulette() {
    const mode = readRouletteMode();
    rouletteButton.textContent = mode === "hidden" ? "Hidden" : "Shown";
    rouletteDetail.textContent = mode === "hidden" ? "The New Roulette action is hidden from Connections." : "The New Roulette action is shown in Connections.";
  }
  rouletteButton.addEventListener("click", () => {
    writeRouletteMode(readRouletteMode() === "hidden" ? "shown" : "hidden");
    paintRoulette();
  });
  paintRoulette();
  const audio = document.createElement("div");
  audio.className = "lm-card lm-ok";
  const audioBody = document.createElement("div");
  audioBody.className = "lm-body";
  const audioName = document.createElement("div");
  audioName.className = "lm-name";
  audioName.textContent = "Speech sections";
  const audioKind = document.createElement("span");
  audioKind.className = "lm-kind";
  audioKind.textContent = "ui";
  audioName.append(audioKind);
  const audioDetail = document.createElement("div");
  audioDetail.className = "lm-detail";
  audioBody.append(audioName, audioDetail);
  const audioButton = document.createElement("button");
  audioButton.className = "lm-btn";
  audioButton.type = "button";
  audioButton.title = "hide Speech-to-Text and Text-to-Speech in Connections";
  audio.append(audioBody, audioButton);
  function paintAudio() {
    const mode = readAudioMode();
    audioButton.textContent = mode === "hidden" ? "Hidden" : "Shown";
    audioDetail.textContent = mode === "hidden" ? "Speech-to-Text and Text-to-Speech are hidden from Connections." : "Speech-to-Text and Text-to-Speech are shown in Connections.";
  }
  audioButton.addEventListener("click", () => {
    writeAudioMode(readAudioMode() === "hidden" ? "shown" : "hidden");
    paintAudio();
  });
  paintAudio();
  const connections = document.createElement("div");
  connections.className = "lm-card lm-ok";
  const connectionsBody = document.createElement("div");
  connectionsBody.className = "lm-body";
  const connectionsName = document.createElement("div");
  connectionsName.className = "lm-name";
  connectionsName.textContent = "Connections layout";
  const connectionsKind = document.createElement("span");
  connectionsKind.className = "lm-kind";
  connectionsKind.textContent = "ui";
  connectionsName.append(connectionsKind);
  const connectionsDetail = document.createElement("div");
  connectionsDetail.className = "lm-detail";
  connectionsBody.append(connectionsName, connectionsDetail);
  const connectionsButton = document.createElement("button");
  connectionsButton.className = "lm-btn";
  connectionsButton.type = "button";
  connectionsButton.title = "toggle the collapsible category cards in Connections";
  connections.append(connectionsBody, connectionsButton);
  function paintConnections() {
    const mode = readConnectionsMode();
    connectionsButton.textContent = mode === "overhaul" ? "Overhaul" : "Default";
    connectionsDetail.textContent = mode === "overhaul" ? "Category cards, counts and collapsible sections are on." : "Native stacked sections are shown.";
  }
  connectionsButton.addEventListener("click", () => {
    writeConnectionsMode(readConnectionsMode() === "overhaul" ? "default" : "overhaul");
    paintConnections();
  });
  paintConnections();
  root.append(head, list, art, roulette, audio, connections, actions);
  tab.root.append(root);
  let views = [];
  function render() {
    list.replaceChildren();
    for (const v of views) {
      const card = document.createElement("div");
      card.className = `lm-card ${v.ok ? "lm-ok" : "lm-miss"}`;
      const dot = document.createElement("div");
      dot.className = "lm-dot";
      const body = document.createElement("div");
      body.className = "lm-body";
      const name = document.createElement("div");
      name.className = "lm-name";
      name.textContent = v.label;
      const kind = document.createElement("span");
      kind.className = "lm-kind";
      kind.textContent = v.kind;
      name.append(kind);
      const detail = document.createElement("div");
      detail.className = "lm-detail";
      detail.textContent = v.detail;
      body.append(name, detail);
      card.append(dot, body);
      list.append(card);
    }
    const okCount = views.filter((v) => v.ok).length;
    title.querySelector(".lm-sub").textContent = `${okCount}/${views.length} applied`;
    reapply.disabled = !views.some((v) => !v.ok && v.fixable);
  }
  async function load() {
    title.querySelector(".lm-sub").textContent = "checking…";
    try {
      views = await collect();
    } catch (err) {
      views = [{ id: "error", label: "Status check failed", kind: "data", ok: false, detail: String(err?.message ?? err), fixable: false }];
    }
    render();
  }
  refresh.addEventListener("click", () => {
    load();
  });
  reapply.addEventListener("click", async () => {
    reapply.disabled = true;
    reapply.textContent = "Repairing…";
    try {
      const message = await reapplyPreset();
      await load();
      reapply.textContent = message;
      setTimeout(() => {
        reapply.textContent = "Reapply data-side mods";
      }, 1800);
    } catch (err) {
      reapply.textContent = `Failed: ${err?.message ?? err}`;
      setTimeout(() => {
        reapply.textContent = "Reapply data-side mods";
      }, 2600);
    }
  });
  load();
  return () => {
    tab.destroy?.();
  };
}
function setup(ctx) {
  const cardArt = installCardArt(ctx);
  const uiTweaks = installUiTweaks(ctx);
  const connections = installConnectionsOverhaul(ctx);
  const disposeMods = setupModsTab(ctx);
  const guidance = setupGuidance(ctx);
  const lorebook = setupLorebookWorkspace(ctx);
  return () => {
    cardArt();
    uiTweaks();
    connections();
    guidance.dispose();
    lorebook.dispose();
    disposeMods();
  };
}
export {
  setup
};
