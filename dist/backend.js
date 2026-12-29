// @bun
// src/guidance-core.ts
function greetingsFromCharacter(character) {
  const out = [];
  if (typeof character?.first_mes === "string" && character.first_mes.trim()) {
    out.push({ index: 0, text: character.first_mes });
  }
  const alts = Array.isArray(character?.alternate_greetings) ? character.alternate_greetings : [];
  alts.forEach((text, i) => {
    if (typeof text === "string" && text.trim())
      out.push({ index: i + 1, text });
  });
  return out;
}
function openingGreetingIndex(chat, greetings) {
  const meta = chat && chat.metadata && typeof chat.metadata === "object" ? chat.metadata : null;
  const raw = meta ? meta.activeGreetingIndex : undefined;
  if (typeof raw === "number" && Number.isInteger(raw) && greetings.some((g) => g.index === raw))
    return raw;
  return greetings[0]?.index ?? 0;
}
function isGroupChat(chat) {
  const meta = chat && chat.metadata && typeof chat.metadata === "object" ? chat.metadata : null;
  return !!meta && meta.group === true;
}
function nextGreetingAfter(greetings, index) {
  let next = null;
  for (const g of greetings) {
    if (g.index <= index)
      continue;
    if (next === null || g.index < next)
      next = g.index;
  }
  return next;
}
function greetingAt(greetings, index) {
  if (typeof index !== "number")
    return null;
  return greetings.find((g) => g.index === index) ?? null;
}
function resolveGuidanceRoute(raw, chatId, characterId, greetings, openingIndex) {
  const exists = (value) => typeof value === "number" && Number.isInteger(value) && greetings.some((g) => g.index === value);
  const r = raw && typeof raw === "object" ? raw : null;
  const sameCharacter = !!r && r.characterId === characterId;
  const currentIndex = sameCharacter && exists(r.currentIndex) ? r.currentIndex : openingIndex;
  let targetIndex;
  if (sameCharacter && Object.prototype.hasOwnProperty.call(r, "targetIndex")) {
    if (r.targetIndex === null)
      targetIndex = null;
    else if (exists(r.targetIndex) && r.targetIndex !== currentIndex)
      targetIndex = r.targetIndex;
    else
      targetIndex = nextGreetingAfter(greetings, currentIndex);
  } else {
    targetIndex = nextGreetingAfter(greetings, currentIndex);
  }
  return {
    currentIndex,
    targetIndex,
    enabled: sameCharacter && r.enabled === true,
    characterMatches: sameCharacter && typeof r.chatId === "string" && r.chatId === chatId
  };
}
function buildGuidanceNote(targetText) {
  const text = typeof targetText === "string" ? targetText.trim() : "";
  if (!text)
    return "";
  return [
    "Guidance for the current beat: steer the story toward the upcoming scene below.",
    "Move toward its setting, situation, and mood through natural developments in the current scene.",
    "Do not skip ahead or begin that scene in this reply. Treat the upcoming scene as the destination only; do not quote or reproduce it now.",
    "Keep the existing narrative tense and voice.",
    "",
    "Upcoming scene:",
    text
  ].join(`
`);
}
function wrapGuidance(note) {
  return `(OOC: ${note}
Do not reply to this note.)`;
}
function hasText(content) {
  if (typeof content === "string")
    return content.trim().length > 0;
  if (Array.isArray(content)) {
    return content.some((part) => !!part && typeof part === "object" && typeof part.text === "string" && part.text.trim().length > 0);
  }
  return false;
}
function appendText(content, suffix) {
  if (typeof content === "string")
    return content.length > 0 ? content + suffix : suffix.trimStart();
  if (Array.isArray(content))
    return [...content, { type: "text", text: suffix }];
  return suffix.trimStart();
}
function injectGuidance(messages, note) {
  if (!note.trim())
    return null;
  const history = messages.map((message, index) => ({ message, index })).filter((entry) => entry.message.__isChatHistory === true && hasText(entry.message.content));
  let lastIndex = history.length > 0 ? history[history.length - 1].index : -1;
  if (lastIndex === -1) {
    for (let i = messages.length - 1;i >= 0; i--) {
      if (messages[i].role === "user" && hasText(messages[i].content)) {
        lastIndex = i;
        break;
      }
    }
  }
  if (lastIndex >= 0 && messages[lastIndex].role === "user") {
    const out = [...messages];
    out[lastIndex] = { ...messages[lastIndex], content: appendText(messages[lastIndex].content, `

${wrapGuidance(note)}`) };
    return { messages: out, appendedTo: "user", injectedIndex: null };
  }
  const insertAt = history.length > 0 ? history[history.length - 1].index + 1 : messages.length;
  const injected = { role: "system", content: note };
  const out = [...messages];
  out.splice(insertAt, 0, injected);
  return { messages: out, appendedTo: "system", injectedIndex: insertAt };
}
function formatTranscript(turns) {
  return turns.filter((turn) => typeof turn.content === "string" && turn.content.trim().length > 0).map((turn) => {
    const speaker = turn.speaker && turn.speaker.trim() ? turn.speaker.trim() : turn.role === "assistant" ? "Character" : turn.role === "user" ? "User" : turn.role;
    return `${speaker}: ${turn.content.trim()}`;
  }).join(`

`);
}
var REWRITE_SYSTEM = [
  "You rewrite a roleplay character's upcoming greeting into the next in-character message of an ongoing chat.",
  "You receive the chat so far and the greeting for the upcoming scene.",
  "Write the next assistant message so that it:",
  "- continues directly from the last message in the chat, with no recap or meta commentary,",
  "- opens the upcoming scene and carries its setting, actions, important details, and its mood and tone,",
  "- fits what has already happened instead of contradicting or repeating it,",
  "- matches the chat's established narrative voice, tense, point of view, and formatting,",
  "- ends in a way that leaves room for the user to respond,",
  "- never mentions that it is a greeting, a rewrite, or an instruction.",
  "The greeting is source material to adapt, not a script to paste: rewrite it so it reads as the natural next turn.",
  "Output only the rewritten message."
].join(`
`);
function buildRewriteMessages(input) {
  const transcript = formatTranscript(input.transcript);
  const user = [
    "Chat so far:",
    transcript || "(The chat has just opened; there is no earlier exchange.)",
    "",
    "Upcoming greeting to rewrite:",
    input.greeting.trim()
  ].join(`
`);
  return [
    { role: "system", content: REWRITE_SYSTEM },
    { role: "user", content: user }
  ];
}
function extractGeneratedText(result) {
  if (typeof result === "string")
    return result.trim();
  if (!result || typeof result !== "object")
    return "";
  const r = result;
  if (typeof r.content === "string")
    return r.content.trim();
  if (Array.isArray(r.content)) {
    const text = r.content.map((part) => part && typeof part === "object" && typeof part.text === "string" ? part.text : "").join("");
    if (text.trim())
      return text.trim();
  }
  if (typeof r.text === "string")
    return r.text.trim();
  const choices = r.choices;
  if (Array.isArray(choices) && choices.length > 0) {
    const choice = choices[0];
    if (typeof choice?.message?.content === "string")
      return choice.message.content.trim();
    if (typeof choice?.text === "string")
      return choice.text.trim();
  }
  return "";
}

// src/guidance-backend.ts
var STORAGE_PREFIX = "guidance/chats/";
var INTERCEPTOR_PRIORITY = 350;
var TRANSCRIPT_TAIL = 120;
function log(message) {
  try {
    spindle.log?.info?.(`[guidance] ${message}`);
  } catch {}
}
function errorMessage(err) {
  return err instanceof Error ? err.message : String(err);
}
function hashText(text) {
  let h = 5381;
  for (let i = 0;i < text.length; i++)
    h = (h << 5) + h + text.charCodeAt(i) | 0;
  return (h >>> 0).toString(36) + ":" + text.length;
}
function installGuidanceBackend(api = spindle) {
  const routeCache = new Map;
  const chatCache = new Map;
  const characterCache = new Map;
  const greetingCache = new Map;
  const macroCache = new Map;
  const busy = new Set;
  const disposers = [];
  const keyOf = (userId, chatId) => `${userId}:${chatId}`;
  const storagePath = (chatId) => `${STORAGE_PREFIX}${encodeURIComponent(chatId)}.json`;
  async function readStored(chatId, userId) {
    const key = keyOf(userId, chatId);
    if (routeCache.has(key))
      return routeCache.get(key);
    let raw = null;
    try {
      raw = await api.userStorage.getJson(storagePath(chatId), { fallback: null, userId });
    } catch (err) {
      log(`could not read route for chat ${chatId}: ${errorMessage(err)}`);
    }
    routeCache.set(key, raw ?? null);
    return raw ?? null;
  }
  async function writeStored(route, userId) {
    routeCache.set(keyOf(userId, route.chatId), route);
    await api.userStorage.setJson(storagePath(route.chatId), route, { userId, indent: 2 });
  }
  async function loadChat(chatId, userId) {
    const key = keyOf(userId, chatId);
    if (chatCache.has(key))
      return chatCache.get(key) ?? null;
    let chat = null;
    try {
      chat = await api.chats.get(chatId, userId);
    } catch (err) {
      log(`could not load chat ${chatId}: ${errorMessage(err)}`);
    }
    chatCache.set(key, chat ?? null);
    return chat ?? null;
  }
  async function loadCharacter(characterId, userId) {
    const key = `${userId}:${characterId}`;
    if (characterCache.has(key))
      return characterCache.get(key) ?? null;
    let character = null;
    let permitted = false;
    try {
      permitted = api.permissions?.has?.("characters") === true;
    } catch {
      permitted = false;
    }
    if (permitted) {
      try {
        character = await api.characters.get(characterId, userId);
      } catch (err) {
        log(`could not load character ${characterId}: ${errorMessage(err)}`);
      }
    }
    characterCache.set(key, character ?? null);
    return character ?? null;
  }
  function rememberCharacter(characterId, userId, raw) {
    if (!characterId || !raw || typeof raw !== "object")
      return;
    const character = {
      id: characterId,
      name: typeof raw.name === "string" ? raw.name : undefined,
      first_mes: typeof raw.first_mes === "string" ? raw.first_mes : "",
      alternate_greetings: Array.isArray(raw.alternate_greetings) ? raw.alternate_greetings.filter((g) => typeof g === "string") : []
    };
    characterCache.set(`${userId}:${characterId}`, character);
    greetingCache.delete(`${userId}:${characterId}`);
  }
  async function loadGreetings(characterId, userId) {
    const key = `${userId}:${characterId}`;
    const cached = greetingCache.get(key);
    if (cached)
      return cached;
    const character = await loadCharacter(characterId, userId);
    const greetings = greetingsFromCharacter(character);
    greetingCache.set(key, greetings);
    return greetings;
  }
  async function resolveGreetingText(greeting, chatId, characterId, userId) {
    const raw = greeting.text;
    if (!api.macros?.resolve)
      return raw;
    const key = `${userId}:${chatId}:${greeting.index}:${hashText(raw)}`;
    const cached = macroCache.get(key);
    if (cached !== undefined)
      return cached;
    let resolved = raw;
    try {
      const result = await api.macros.resolve(raw, {
        chatId,
        characterId: characterId ?? undefined,
        userId,
        commit: false
      });
      if (result && typeof result.text === "string" && result.text.trim())
        resolved = result.text;
    } catch {}
    if (macroCache.size > 500)
      macroCache.clear();
    macroCache.set(key, resolved);
    return resolved;
  }
  async function resolveGuidance(chatId, userId, characterHint) {
    const chat = await loadChat(chatId, userId);
    const characterId = typeof characterHint === "string" && characterHint ? characterHint : typeof chat?.character_id === "string" ? chat.character_id : "";
    if (!characterId) {
      return {
        chat,
        characterId,
        character: null,
        greetings: [],
        group: false,
        currentIndex: null,
        targetIndex: null,
        enabled: false,
        target: null,
        error: "Could not determine the character for this chat."
      };
    }
    const character = await loadCharacter(characterId, userId);
    if (!character) {
      return {
        chat,
        characterId,
        character,
        greetings: [],
        group: false,
        currentIndex: null,
        targetIndex: null,
        enabled: false,
        target: null,
        error: "Could not load the character for this chat."
      };
    }
    const greetings = await loadGreetings(characterId, userId);
    if (greetings.length === 0) {
      return {
        chat,
        characterId,
        character,
        greetings,
        group: false,
        currentIndex: null,
        targetIndex: null,
        enabled: false,
        target: null,
        error: "This character has no greetings to guide toward."
      };
    }
    if (isGroupChat(chat)) {
      return {
        chat,
        characterId,
        character,
        greetings,
        group: true,
        currentIndex: null,
        targetIndex: null,
        enabled: false,
        target: null,
        disabledReason: "Guidance works in solo chats only."
      };
    }
    const opening = openingGreetingIndex(chat, greetings);
    const stored = await readStored(chatId, userId);
    const pointer = resolveGuidanceRoute(stored, chatId, characterId, greetings, opening);
    const target = greetingAt(greetings, pointer.targetIndex);
    return {
      chat,
      characterId,
      character,
      greetings,
      group: false,
      currentIndex: pointer.currentIndex,
      targetIndex: pointer.targetIndex,
      enabled: pointer.enabled,
      target
    };
  }
  async function stateFor(chatId, userId) {
    const resolved = await resolveGuidance(chatId, userId);
    return {
      type: "guidance:state",
      chatId,
      characterId: resolved.characterId || null,
      characterName: typeof resolved.character?.name === "string" ? resolved.character.name : null,
      group: resolved.group,
      greetings: resolved.greetings.map((g) => ({ index: g.index, text: g.text })),
      currentIndex: resolved.currentIndex,
      targetIndex: resolved.targetIndex,
      enabled: resolved.enabled,
      busy: busy.has(keyOf(userId, chatId)),
      error: resolved.error ?? null,
      disabledReason: resolved.disabledReason ?? null
    };
  }
  async function sendState(chatId, userId) {
    try {
      api.sendToFrontend(await stateFor(chatId, userId), userId);
    } catch (err) {
      log(`could not send state for chat ${chatId}: ${errorMessage(err)}`);
    }
  }
  function sendError(chatId, userId, message) {
    try {
      api.sendToFrontend({ type: "guidance:error", chatId, message }, userId);
    } catch {}
    try {
      api.toast?.error?.(message, { title: "Guidance" });
    } catch {}
  }
  let interceptorOff = null;
  try {
    if (typeof api.registerInterceptor === "function") {
      interceptorOff = api.registerInterceptor(async (messages, context) => {
        try {
          if (!context || context.generationType === "impersonate" || context.generationType === "quiet")
            return messages;
          const chatId = typeof context.chatId === "string" ? context.chatId : "";
          const userId = typeof context.userId === "string" ? context.userId : "";
          if (!chatId || !userId)
            return messages;
          const resolved = await resolveGuidance(chatId, userId, typeof context.characterId === "string" ? context.characterId : null);
          if (!resolved.enabled || resolved.group || !resolved.target)
            return messages;
          const targetText = await resolveGreetingText(resolved.target, chatId, resolved.characterId, userId);
          const note = buildGuidanceNote(targetText);
          if (!note)
            return messages;
          const injected = injectGuidance(messages, note);
          if (!injected)
            return messages;
          log(`chat ${chatId}: guidance toward greeting ${resolved.target.index + 1} (${resolved.characterId})`);
          if (injected.injectedIndex === null)
            return { messages: injected.messages };
          return {
            messages: injected.messages,
            breakdown: [{ messageIndex: injected.injectedIndex, name: "Guidance" }]
          };
        } catch (err) {
          log(`interceptor degraded safely: ${errorMessage(err)}`);
          return messages;
        }
      }, INTERCEPTOR_PRIORITY);
    }
  } catch (err) {
    log(`interceptor registration failed: ${errorMessage(err)}`);
  }
  async function setTarget(chatId, userId, targetIndex) {
    const resolved = await resolveGuidance(chatId, userId);
    if (resolved.error || resolved.group) {
      sendError(chatId, userId, resolved.error ?? resolved.disabledReason ?? "Guidance is unavailable here.");
      await sendState(chatId, userId);
      return;
    }
    const target = greetingAt(resolved.greetings, targetIndex);
    if (!target) {
      sendError(chatId, userId, "That greeting no longer exists on this character.");
      await sendState(chatId, userId);
      return;
    }
    if (resolved.currentIndex === target.index) {
      sendError(chatId, userId, "That is the greeting the story is already in.");
      await sendState(chatId, userId);
      return;
    }
    const route = {
      chatId,
      characterId: resolved.characterId,
      currentIndex: resolved.currentIndex ?? target.index,
      targetIndex: target.index,
      enabled: resolved.enabled,
      updatedAt: Date.now()
    };
    try {
      await writeStored(route, userId);
    } catch (err) {
      sendError(chatId, userId, `Could not save the guidance target: ${errorMessage(err)}`);
    }
    await sendState(chatId, userId);
  }
  async function skipTarget(chatId, userId) {
    const resolved = await resolveGuidance(chatId, userId);
    if (resolved.error || resolved.group) {
      sendError(chatId, userId, resolved.error ?? resolved.disabledReason ?? "Guidance is unavailable here.");
      await sendState(chatId, userId);
      return;
    }
    if (!resolved.target) {
      await sendState(chatId, userId);
      return;
    }
    const next = nextGreetingAfter(resolved.greetings, resolved.target.index);
    const route = {
      chatId,
      characterId: resolved.characterId,
      currentIndex: resolved.currentIndex ?? resolved.target.index,
      targetIndex: next,
      enabled: resolved.enabled,
      updatedAt: Date.now()
    };
    try {
      await writeStored(route, userId);
    } catch (err) {
      sendError(chatId, userId, `Could not save the guidance target: ${errorMessage(err)}`);
    }
    await sendState(chatId, userId);
  }
  async function setEnabled(chatId, userId, enabled) {
    const resolved = await resolveGuidance(chatId, userId);
    if (resolved.error || resolved.group) {
      sendError(chatId, userId, resolved.error ?? resolved.disabledReason ?? "Guidance is unavailable here.");
      await sendState(chatId, userId);
      return;
    }
    const route = {
      chatId,
      characterId: resolved.characterId,
      currentIndex: resolved.currentIndex ?? 0,
      targetIndex: resolved.targetIndex,
      enabled,
      updatedAt: Date.now()
    };
    try {
      await writeStored(route, userId);
    } catch (err) {
      sendError(chatId, userId, `Could not save the guidance switch: ${errorMessage(err)}`);
    }
    await sendState(chatId, userId);
  }
  async function readTranscript(chatId, userId) {
    if (!api.chat || typeof api.chat.getMessages !== "function") {
      throw new Error("This host does not expose chat messages to the extension.");
    }
    let rows = [];
    try {
      rows = await api.chat.getMessages(chatId, {
        tail: TRANSCRIPT_TAIL,
        includeExtra: false,
        light: true
      });
    } catch {
      try {
        rows = await api.chat.getMessages(chatId);
      } catch {
        rows = [];
      }
    }
    if (!Array.isArray(rows))
      return [];
    const turns = [];
    for (const row of rows) {
      if (!row || typeof row !== "object")
        continue;
      if (row.hidden === true)
        continue;
      const role = row.role === "user" || row.role === "assistant" ? row.role : row.is_user === true ? "user" : row.is_user === false ? "assistant" : null;
      if (!role)
        continue;
      const content = typeof row.content === "string" ? row.content.trim() : "";
      if (!content)
        continue;
      turns.push({
        role,
        speaker: typeof row.name === "string" && row.name.trim() ? row.name.trim() : undefined,
        content
      });
    }
    return turns;
  }
  async function pickConnection(userId) {
    if (!api.connections || typeof api.connections.list !== "function") {
      throw new Error("This host does not expose connection profiles.");
    }
    const list = await api.connections.list(userId);
    const connections = Array.isArray(list) ? list : [];
    const connection = connections.find((c) => c && c.is_default === true) ?? connections[0];
    if (!connection)
      throw new Error("No connection profile is configured. Add one under Connections first.");
    return connection;
  }
  async function summon(chatId, userId) {
    const cacheKey = keyOf(userId, chatId);
    if (busy.has(cacheKey))
      return;
    const resolved = await resolveGuidance(chatId, userId);
    if (resolved.error || resolved.group || !resolved.target) {
      sendError(chatId, userId, resolved.error ?? resolved.disabledReason ?? "There is no later greeting to summon.");
      await sendState(chatId, userId);
      return;
    }
    busy.add(cacheKey);
    try {
      await sendState(chatId, userId);
      const transcript = await readTranscript(chatId, userId);
      const greetingText = await resolveGreetingText(resolved.target, chatId, resolved.characterId, userId);
      const connection = await pickConnection(userId);
      const request = {
        type: "raw",
        messages: buildRewriteMessages({
          transcript,
          greeting: greetingText,
          characterName: typeof resolved.character?.name === "string" ? resolved.character.name : null
        }),
        connection_id: connection.id,
        userId,
        signal: AbortSignal.timeout(120000)
      };
      if (typeof connection.model === "string" && connection.model) {
        request.model = connection.model;
        request.parameters = { model: connection.model };
      }
      const result = await api.generate.raw(request);
      const rewritten = extractGeneratedText(result);
      if (!rewritten)
        throw new Error("The model returned an empty rewrite.");
      if (!api.chat || typeof api.chat.appendMessage !== "function") {
        throw new Error("This host does not let the extension append chat messages.");
      }
      await api.chat.appendMessage(chatId, { role: "assistant", content: rewritten }, { triggerGeneration: false });
      const nextTarget = nextGreetingAfter(resolved.greetings, resolved.target.index);
      const route = {
        chatId,
        characterId: resolved.characterId,
        currentIndex: resolved.target.index,
        targetIndex: nextTarget,
        enabled: resolved.enabled,
        updatedAt: Date.now()
      };
      await writeStored(route, userId);
      const position = resolved.greetings.findIndex((g) => g.index === resolved.target.index) + 1;
      try {
        api.toast?.success?.(`Summoned greeting ${position} into the next turn.`, { title: "Guidance" });
      } catch {}
    } catch (err) {
      sendError(chatId, userId, `Could not summon the greeting: ${errorMessage(err)}`);
    } finally {
      busy.delete(cacheKey);
      await sendState(chatId, userId);
    }
  }
  async function handleMessage(payload, userId) {
    if (!payload || typeof payload !== "object")
      return;
    const type = typeof payload.type === "string" ? payload.type : "";
    if (!type.startsWith("guidance:"))
      return;
    const chatId = typeof payload.chatId === "string" ? payload.chatId : "";
    if (!chatId || !userId)
      return;
    switch (type) {
      case "guidance:character": {
        const characterId = typeof payload.characterId === "string" ? payload.characterId : "";
        rememberCharacter(characterId, userId, payload.character);
        return;
      }
      case "guidance:get":
        await sendState(chatId, userId);
        return;
      case "guidance:set-target":
        await setTarget(chatId, userId, Number(payload.targetIndex));
        return;
      case "guidance:set-enabled":
        await setEnabled(chatId, userId, payload.enabled === true);
        return;
      case "guidance:skip":
        await skipTarget(chatId, userId);
        return;
      case "guidance:summon":
        await summon(chatId, userId);
        return;
      default:
        return;
    }
  }
  let frontendOff = null;
  try {
    if (typeof api.onFrontendMessage === "function") {
      frontendOff = api.onFrontendMessage((payload, userId) => {
        return handleMessage(payload, userId);
      });
      disposers.push(() => {
        try {
          frontendOff?.();
        } catch {}
      });
      if (interceptorOff)
        disposers.push(() => {
          try {
            interceptorOff?.();
          } catch {}
        });
    } else if (interceptorOff) {
      disposers.push(() => {
        try {
          interceptorOff?.();
        } catch {}
      });
    }
  } catch (err) {
    log(`frontend message binding failed: ${errorMessage(err)}`);
  }
  const clearCharacters = () => {
    characterCache.clear();
    greetingCache.clear();
    macroCache.clear();
  };
  const clearMacros = () => {
    macroCache.clear();
  };
  const clearChats = () => {
    chatCache.clear();
    macroCache.clear();
  };
  try {
    if (typeof api.on === "function") {
      for (const [event, handler] of [
        ["CHARACTER_EDITED", clearCharacters],
        ["CHARACTER_DELETED", clearCharacters],
        ["PERSONA_CHANGED", clearMacros],
        ["CHAT_CHANGED", clearChats]
      ]) {
        const off = api.on(event, handler);
        if (typeof off === "function")
          disposers.push(off);
      }
    }
  } catch (err) {
    log(`event binding failed: ${errorMessage(err)}`);
  }
  log("backend loaded");
  return {
    dispose() {
      for (const off of disposers.splice(0)) {
        try {
          off();
        } catch {}
      }
    }
  };
}

// src/defer-frontends-backend.ts
var RUNNER_ID = "defer_frontends";
var LOG_PREFIX = "[local_mods:core-patch]";
var LOG_PATH_HINT = "data/extensions/local_mods/storage/core-patches/defer-frontends.log";
var PERMISSION = "native_execution";
var USER_KEY = "core-patch-user.json";
function log2(spindle2, message) {
  try {
    if (typeof spindle2.log?.info === "function")
      spindle2.log.info(`${LOG_PREFIX} ${message}`);
    else
      console.log(`${LOG_PREFIX} ${message}`);
  } catch {
    try {
      console.log(`${LOG_PREFIX} ${message}`);
    } catch {}
  }
}
function errorMessage2(err) {
  return err instanceof Error ? err.message : String(err);
}
async function hasPermission(spindle2) {
  try {
    if (typeof spindle2.permissions?.getGranted === "function") {
      const granted = await spindle2.permissions.getGranted();
      if (Array.isArray(granted))
        return granted.includes(PERMISSION);
    }
  } catch {}
  try {
    return spindle2.permissions?.has?.(PERMISSION) === true;
  } catch {
    return false;
  }
}
function permissionMissingState() {
  return {
    ok: false,
    converged: false,
    state: "permission-missing",
    active: false,
    desired: null,
    sourcePatched: false,
    bundlePatched: false,
    detail: `Local Mods needs the privileged "${PERMISSION}" permission to apply/deactivate this core patch. Grant it in Extensions \u2192 Local Mods (owner/admin), then retry.`,
    logPath: LOG_PATH_HINT,
    reloadRequired: false
  };
}
function runnerErrorState(message) {
  return {
    ok: false,
    converged: false,
    state: "runner-error",
    active: false,
    desired: null,
    sourcePatched: false,
    bundlePatched: false,
    detail: `Core patch runner failed: ${message} See ${LOG_PATH_HINT}`,
    logPath: LOG_PATH_HINT,
    reloadRequired: false
  };
}
function userMissingState() {
  return {
    ok: false,
    converged: false,
    state: "user-missing",
    active: false,
    desired: null,
    sourcePatched: false,
    bundlePatched: false,
    detail: "The patch runner needs the signed-in account id. Open the Local Mods tab (or run the Local Mods command) once, then retry.",
    logPath: LOG_PATH_HINT,
    reloadRequired: false
  };
}
function normalizeState(raw, action) {
  const source = raw && typeof raw === "object" ? raw : {};
  const state = typeof source.state === "string" ? source.state : "unknown";
  const ok = source.ok === true || source.ok === 1;
  const failure = !ok && typeof source.error === "string" && source.error ? source.error : "";
  return {
    ok,
    converged: source.converged === true,
    state,
    active: source.active === true,
    desired: source.desired === true ? true : source.desired === false ? false : null,
    sourcePatched: source.sourcePatched === true,
    bundlePatched: source.bundlePatched === true,
    detail: failure ? typeof source.detail === "string" && source.detail ? `${failure} (${source.detail})` : failure : typeof source.detail === "string" && source.detail ? source.detail : typeof source.error === "string" && source.error ? source.error : `${action}: ${state}`,
    logPath: typeof source.logPath === "string" ? source.logPath : LOG_PATH_HINT,
    hostRoot: typeof source.hostRoot === "string" ? source.hostRoot : null,
    sourcePath: typeof source.sourcePath === "string" ? source.sourcePath : null,
    lastApplyAt: source.lastApplyAt ?? null,
    lastDeactivateAt: source.lastDeactivateAt ?? null,
    lastBuildMs: typeof source.lastBuildMs === "number" ? source.lastBuildMs : null,
    lastError: source.lastError ?? (ok ? null : source.error ?? null),
    busy: source.busy === true || state === "busy",
    reloadRequired: !ok ? false : action === "apply" || action === "deactivate" || action === "converge",
    error: typeof source.error === "string" ? source.error : null
  };
}
function installDeferFrontendsBackend(spindle2) {
  let queue = Promise.resolve();
  let currentUserId = null;
  let loadedStoredUser = false;
  const enqueue = (task) => {
    const next = queue.then(task, task);
    queue = next.catch(() => {});
    return next;
  };
  async function loadStoredUser() {
    if (loadedStoredUser)
      return;
    loadedStoredUser = true;
    try {
      const stored = await spindle2.storage?.getJson?.(USER_KEY, { fallback: null });
      if (stored && typeof stored.userId === "string" && stored.userId.trim())
        currentUserId = stored.userId.trim();
    } catch {}
  }
  function rememberUser(userId) {
    if (typeof userId !== "string" || !userId.trim())
      return;
    const id = userId.trim();
    if (currentUserId === id)
      return;
    currentUserId = id;
    try {
      spindle2.storage?.setJson?.(USER_KEY, { userId: id }, { indent: 2 });
    } catch {}
  }
  async function resolveUser(explicit) {
    if (typeof explicit === "string" && explicit.trim()) {
      rememberUser(explicit);
      return explicit.trim();
    }
    await loadStoredUser();
    return currentUserId;
  }
  async function callRunner(action, userId) {
    if (!await hasPermission(spindle2)) {
      log2(spindle2, `status/action blocked: missing ${PERMISSION} permission`);
      return permissionMissingState();
    }
    if (!spindle2.nativeRunners || typeof spindle2.nativeRunners.start !== "function") {
      return runnerErrorState("host exposes no native runner API (host too old or native_execution unavailable)");
    }
    const uid = await resolveUser(userId);
    if (!uid) {
      log2(spindle2, `runner action=${action} blocked: no signed-in userId known yet`);
      return userMissingState();
    }
    let session = null;
    try {
      session = await spindle2.nativeRunners.start({ runnerId: RUNNER_ID, userId: uid });
      const raw = await session.call({ action });
      const state = normalizeState(raw, action);
      log2(spindle2, `runner action=${action} ok=${state.ok} state=${state.state} desired=${state.desired} active=${state.active}${state.error ? ` error=${state.error}` : ""} log=${state.logPath}`);
      return state;
    } catch (err) {
      const state = runnerErrorState(errorMessage2(err));
      log2(spindle2, `runner action=${action} threw: ${errorMessage2(err)}`);
      return state;
    } finally {
      if (session && typeof session.stop === "function") {
        try {
          await session.stop();
        } catch {}
      }
    }
  }
  const status = (userId) => enqueue(() => callRunner("status", userId));
  const apply = (userId) => enqueue(() => callRunner("apply", userId));
  const deactivate = (userId) => enqueue(() => callRunner("deactivate", userId));
  const converge = (userId) => enqueue(() => callRunner("converge", userId));
  async function readLog(userId) {
    if (!await hasPermission(spindle2)) {
      return { ok: false, logPath: LOG_PATH_HINT, log: "", error: permissionMissingState().detail };
    }
    try {
      if (!spindle2.nativeRunners || typeof spindle2.nativeRunners.start !== "function") {
        return { ok: false, logPath: LOG_PATH_HINT, log: "", error: "native runner API unavailable" };
      }
      const uid = await resolveUser(userId);
      if (!uid)
        return { ok: false, logPath: LOG_PATH_HINT, log: "", error: userMissingState().detail };
      const session = await spindle2.nativeRunners.start({ runnerId: RUNNER_ID, userId: uid });
      try {
        const raw = await session.call({ action: "readLog" });
        return { ok: true, logPath: raw?.logPath ?? LOG_PATH_HINT, log: typeof raw?.log === "string" ? raw.log : "" };
      } finally {
        try {
          await session.stop();
        } catch {}
      }
    } catch (err) {
      return { ok: false, logPath: LOG_PATH_HINT, log: "", error: errorMessage2(err) };
    }
  }
  async function respond(userId, action) {
    rememberUser(userId);
    let state;
    if (action === "status")
      state = await status(userId);
    else if (action === "apply")
      state = await apply(userId);
    else if (action === "deactivate")
      state = await deactivate(userId);
    else
      state = await converge(userId);
    try {
      spindle2.sendToFrontend({ type: "corePatch:state", state }, userId);
    } catch {}
  }
  const off = typeof spindle2.onFrontendMessage === "function" ? spindle2.onFrontendMessage((payload, userId) => {
    const type = typeof payload?.type === "string" ? payload.type : "";
    if (!type.startsWith("corePatch:"))
      return;
    const action = type.slice("corePatch:".length);
    (async () => {
      rememberUser(userId);
      if (action === "log") {
        const result = await readLog(userId);
        try {
          spindle2.sendToFrontend({ type: "corePatch:log", ...result }, userId);
        } catch {}
        return;
      }
      if (["status", "apply", "deactivate", "converge"].includes(action))
        await respond(userId, action);
    })();
  }) : () => {};
  const startupTimer = setTimeout(() => {
    (async () => {
      await loadStoredUser();
      if (!currentUserId) {
        log2(spindle2, "startup probe skipped: no signed-in account id stored yet; open Local Mods once to enable the probe");
        return;
      }
      const state = await status(currentUserId);
      log2(spindle2, `startup probe: state=${state.state} desired=${state.desired} active=${state.active} detail=${state.detail}`);
    })().catch((err) => log2(spindle2, `startup probe failed: ${errorMessage2(err)}`));
  }, 1e4);
  try {
    startupTimer?.unref?.();
  } catch {}
  return {
    status,
    apply,
    deactivate,
    converge,
    readLog,
    setUser: (userId) => {
      rememberUser(userId);
    },
    remedy: `Local Mods \u2192 Mods \u2192 Deferred extension frontends (Apply/Reapply or Deactivate). Log: ${LOG_PATH_HINT}`,
    dispose: () => {
      clearTimeout(startupTimer);
      try {
        off?.();
      } catch {}
    }
  };
}

// src/prose-editor-backend.ts
var CONFIG_PATH = "prose-editor.json";
var STATUS_PATH = "prose-editor-status.json";
var USER_PATH = "core-patch-user.json";
var DEFAULT_CONFIG = {
  enabled: true,
  models: ["deepseek-v4.1-flash-1017"],
  editorConnectionId: "",
  effort: "low",
  temperature: 0.35,
  maxTokens: 8000,
  minRatio: 0.55,
  maxRatio: 1.7,
  timeoutMs: 180000,
  skipGenerationTypes: ["impersonate", "quiet"]
};
var EDITOR_SYSTEM = `You are the line editor for one reply in a long-running interactive roleplay. You receive an assistant reply: prose, markup, and a Story Data block. Rewrite it to remove the AI-writing tics below while preserving every story fact, every action in order, every line of dialogue, every HTML tag and its colour, and the complete Story Data block.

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

Before you output, scan your edit once for these strings: says, said, the way, as if, as though, like a, the kind of, the sort of, one thing, not ... but, one might think, the obvious, the real. If any such construction remains in the narration, fix that sentence or cut it. Do not output until the narration is clean of them.`;
var HAIKU_EDITOR_SYSTEM = `You are the line editor for one reply in a long-running interactive roleplay. You receive an assistant reply: prose, markup, and a Story Data block. Rewrite it to remove the AI-writing tics below while preserving every story fact, every action in order, every line of dialogue, every HTML tag and its colour, and the complete Story Data block.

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
[ \uD83D\uDD70\uFE0F HH:MM AM/PM | CanonDay# - DayOfWeek | \uD83D\uDCCD Location - Area | [emoji] Weather ]
TEMPO: SUSTAIN/DEVELOP/TURN - one line
Lead: names
WARDROBE: one line per lead
BODY: one line per lead
Fill the fields from the scene's own facts. If an exact hour or calendar day is not visible, use the plain time of day the scene states (for example "Evening") and leave out a field rather than inventing one. Never replace these fields with arbitrary keys. Use only facts visible in the reply. Do not cut prose to make room.
- Keep the same paragraph breaks. Do not merge paragraphs or join a <font> line to the previous sentence.

Before you output, scan your edit once for these strings: says, said, the way, as if, as though, like a, the kind of, the sort of, one thing, not ... but, one might think, the obvious, the real. If any such construction remains in the narration, fix that sentence or cut it. Do not output until the narration is clean of them.`;
var TAG_NAMES = "details|summary|font|flair|span";
var REPAIR_CLOSE_A = new RegExp("<\\s*/\\s*\\n+\\s*(" + TAG_NAMES + ")\\b", "gi");
var REPAIR_CLOSE_B = new RegExp("<\\s*\\n+\\s*/\\s*(" + TAG_NAMES + ")\\b", "gi");
var REPAIR_OPEN = new RegExp("<\\s*\\n+\\s*(" + TAG_NAMES + ")\\b", "gi");
function repairTags(text) {
  return String(text).replace(REPAIR_CLOSE_A, (_m, name) => "</" + name).replace(REPAIR_CLOSE_B, (_m, name) => "</" + name).replace(REPAIR_OPEN, (_m, name) => "<" + name);
}
function wordCount(text) {
  return (String(text).match(/\S+/g) || []).length;
}
function hasStoryData(text) {
  return /<details[^>]*>\s*<summary>\s*Story Data\s*<\/summary>/i.test(text) && /<\/details\s*>/i.test(text);
}
function normalizeConfig(raw) {
  const base = { ...DEFAULT_CONFIG, models: [...DEFAULT_CONFIG.models], skipGenerationTypes: [...DEFAULT_CONFIG.skipGenerationTypes] };
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    return base;
  const r = raw;
  if (typeof r.enabled === "boolean")
    base.enabled = r.enabled;
  if (Array.isArray(r.models))
    base.models = r.models.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim());
  if (typeof r.editorConnectionId === "string")
    base.editorConnectionId = r.editorConnectionId;
  if (r.effort === "off" || r.effort === "low" || r.effort === "medium" || r.effort === "high")
    base.effort = r.effort;
  const num = (v, fb, min, max) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fb;
  };
  base.temperature = num(r.temperature, base.temperature, 0, 2);
  base.maxTokens = Math.round(num(r.maxTokens, base.maxTokens, 256, 1e5));
  base.minRatio = num(r.minRatio, base.minRatio, 0.2, 1);
  base.maxRatio = num(r.maxRatio, base.maxRatio, 1, 5);
  base.timeoutMs = Math.round(num(r.timeoutMs, base.timeoutMs, 1e4, 600000));
  if (Array.isArray(r.skipGenerationTypes))
    base.skipGenerationTypes = r.skipGenerationTypes.filter((x) => typeof x === "string");
  return base;
}
function modelMatches(model, patterns) {
  if (typeof model !== "string" || !model)
    return false;
  const short = model.includes("/") ? model.slice(model.lastIndexOf("/") + 1) : model;
  return patterns.some((p) => model === p || short === p);
}
function log3(spindle2, level, message) {
  try {
    spindle2.log?.[level]?.(`[prose-editor] ${message}`);
  } catch {
    try {
      console.log(`[local_mods:prose-editor] ${message}`);
    } catch {}
  }
}
function installProseEditorBackend(spindle2) {
  let disposed = false;
  const disposers = [];
  const started = new Map;
  const done = new Set;
  const DONE_LIMIT = 200;
  const queue = [];
  let working = false;
  let lastRuns = [];
  let lastRun = null;
  let stats = { attempted: 0, edited: 0, failed: 0 };
  async function readConfig() {
    try {
      const raw = await spindle2.storage.getJson(CONFIG_PATH, { fallback: null });
      return normalizeConfig(raw);
    } catch (err) {
      log3(spindle2, "warn", `config read failed: ${err?.message ?? err}`);
      return normalizeConfig(null);
    }
  }
  async function writeStatus() {
    try {
      await spindle2.storage.setJson(STATUS_PATH, { stats, last: lastRuns.slice(0, 20) }, { indent: 2 });
    } catch {}
  }
  async function record(run) {
    lastRun = run;
    lastRuns = [run, ...lastRuns].slice(0, 20);
    await writeStatus();
  }
  async function fallbackUserId() {
    try {
      const data = await spindle2.storage.getJson(USER_PATH, { fallback: null });
      if (data && typeof data.userId === "string")
        return data.userId;
    } catch {}
    return "";
  }
  async function connectionsFor(userId) {
    const list = await spindle2.connections.list(userId);
    return Array.isArray(list) ? list : [];
  }
  async function editorConnection(userId, cfg) {
    const list = await connectionsFor(userId);
    if (cfg.editorConnectionId) {
      const exact = list.find((c) => c && c.id === cfg.editorConnectionId);
      if (exact)
        return exact;
    }
    const byName = list.find((c) => c && /line editor/i.test(String(c.name || "")));
    return byName || null;
  }
  async function editorMessages(source, systemText = EDITOR_SYSTEM) {
    return [
      { role: "system", content: systemText },
      { role: "user", content: `Reply to edit:

` + source }
    ];
  }
  async function callEditor(source, conn, cfg, userId, systemText, retryOf) {
    const messages = await editorMessages(source, systemText);
    if (retryOf) {
      messages.push({ role: "assistant", content: retryOf.previous });
      messages.push({
        role: "user",
        content: `That edited draft failed validation: ${retryOf.why}. Return the complete edited reply again, same length as the original, preserving every beat and ending with the complete Story Data block.`
      });
    }
    const request = {
      type: "raw",
      messages,
      connection_id: conn.id,
      parameters: {
        temperature: cfg.temperature,
        top_p: 0.95,
        max_tokens: cfg.maxTokens
      },
      reasoning: cfg.effort === "off" ? { source: "off" } : { source: "custom", effort: cfg.effort },
      userId,
      signal: AbortSignal.timeout(cfg.timeoutMs)
    };
    if (typeof conn.model === "string" && conn.model) {
      request.model = conn.model;
      request.parameters.model = conn.model;
    }
    const result = await spindle2.generate.raw(request);
    return extractGeneratedText(result);
  }
  function validateEdit(source, out, cfg) {
    if (!out.trim())
      return "the reply was empty";
    if (hasStoryData(source) && !hasStoryData(out))
      return "the Story Data block is missing";
    const sw = wordCount(source);
    const ow = wordCount(out);
    if (sw > 0 && ow < sw * cfg.minRatio)
      return `the reply shrank from ${sw} to ${ow} words`;
    if (sw > 0 && ow > sw * cfg.maxRatio)
      return `the reply grew from ${sw} to ${ow} words`;
    return null;
  }
  async function currentContent(chatId, messageId) {
    try {
      const list = await spindle2.chat.getMessages(chatId, { tail: 20, light: true });
      const arr = Array.isArray(list) ? list : [];
      const hit = arr.find((m) => m && m.id === messageId);
      return hit && typeof hit.content === "string" ? hit.content : null;
    } catch {
      return null;
    }
  }
  async function processJob(job) {
    const t0 = Date.now();
    const cfg = await readConfig();
    if (!cfg.enabled)
      return;
    const source = repairTags(job.raw);
    const base = {
      at: Date.now(),
      chatId: job.chatId,
      messageId: job.messageId,
      model: job.model,
      generationType: job.generationType,
      beforeChars: job.raw.length,
      afterChars: job.raw.length,
      beforeWords: wordCount(source),
      afterWords: wordCount(source),
      durationMs: 0,
      ok: false,
      edited: false
    };
    stats.attempted += 1;
    try {
      const conn = await editorConnection(job.userId, cfg);
      if (!conn)
        throw new Error("no OpenKodo line-editor connection found");
      const editorSystem = job.model === "claude-haiku-5-5" ? HAIKU_EDITOR_SYSTEM : EDITOR_SYSTEM;
      let out = await callEditor(source, conn, cfg, job.userId, editorSystem);
      out = repairTags(out);
      let problem = validateEdit(source, out, cfg);
      if (problem) {
        const retry = await callEditor(source, conn, cfg, job.userId, editorSystem, { previous: out, why: problem });
        out = repairTags(retry);
        problem = validateEdit(source, out, cfg);
      }
      if (problem)
        throw new Error(problem);
      const edited = out.trim();
      if (edited === job.raw.trim()) {
        base.ok = true;
        base.durationMs = Date.now() - t0;
        base.afterChars = edited.length;
        base.afterWords = wordCount(edited);
        stats.edited += 1;
        await record({ ...base, edited: false });
        log3(spindle2, "info", `${job.messageId} unchanged (${base.durationMs}ms)`);
        return;
      }
      const cur = await currentContent(job.chatId, job.messageId);
      if (cur !== null && cur.trim() !== job.raw.trim()) {
        throw new Error("message changed while the edit was in flight; left it alone");
      }
      await spindle2.chat.updateMessage(job.chatId, job.messageId, { content: edited });
      base.ok = true;
      base.edited = true;
      base.durationMs = Date.now() - t0;
      base.afterChars = edited.length;
      base.afterWords = wordCount(edited);
      stats.edited += 1;
      await record(base);
      log3(spindle2, "info", `${job.messageId} edited ${base.beforeWords}->${base.afterWords} words in ${base.durationMs}ms`);
    } catch (err) {
      const message = err?.message ?? String(err);
      base.error = message;
      base.durationMs = Date.now() - t0;
      stats.failed += 1;
      if (source !== job.raw) {
        try {
          const cur = await currentContent(job.chatId, job.messageId);
          if (cur === null || cur.trim() === job.raw.trim()) {
            await spindle2.chat.updateMessage(job.chatId, job.messageId, { content: source });
            base.edited = true;
          }
        } catch {}
      }
      await record(base);
      log3(spindle2, "warn", `${job.messageId} not edited: ${message}`);
    }
  }
  async function pump() {
    if (working || disposed)
      return;
    working = true;
    try {
      while (queue.length && !disposed) {
        const job = queue.shift();
        await processJob(job);
      }
    } finally {
      working = false;
    }
  }
  try {
    disposers.push(spindle2.on("GENERATION_STARTED", (payload, userId) => {
      try {
        if (!payload || !payload.generationId)
          return;
        const backgroundSwipe = payload.backgroundSwipe === true;
        started.set(String(payload.generationId), {
          model: String(payload.model || ""),
          chatId: String(payload.chatId || ""),
          userId: typeof userId === "string" ? userId : "",
          generationType: String(payload.generationType || "normal"),
          backgroundSwipe
        });
      } catch {}
    }));
  } catch (err) {
    log3(spindle2, "warn", `GENERATION_STARTED subscription failed: ${err?.message ?? err}`);
  }
  try {
    disposers.push(spindle2.on("GENERATION_STOPPED", (payload) => {
      try {
        if (payload && payload.generationId)
          started.delete(String(payload.generationId));
      } catch {}
    }));
  } catch (err) {
    log3(spindle2, "warn", `GENERATION_STOPPED subscription failed: ${err?.message ?? err}`);
  }
  try {
    disposers.push(spindle2.on("GENERATION_ENDED", (payload, userId) => {
      (async () => {
        try {
          if (!payload || payload.error || !payload.messageId || !payload.chatId)
            return;
          const generatedId = String(payload.generationId || "");
          if (!generatedId || done.has(generatedId))
            return;
          const info = started.get(generatedId);
          started.delete(generatedId);
          if (!info)
            return;
          const cfg = await readConfig();
          if (!cfg.enabled)
            return;
          if (info.backgroundSwipe)
            return;
          if (cfg.skipGenerationTypes.includes(info.generationType))
            return;
          if (!modelMatches(info.model, cfg.models))
            return;
          if (done.has(generatedId))
            return;
          done.add(generatedId);
          if (done.size > DONE_LIMIT) {
            const oldest = done.values().next().value;
            if (typeof oldest === "string")
              done.delete(oldest);
          }
          const raw = typeof payload.content === "string" ? payload.content : "";
          if (!raw || raw.length < 200)
            return;
          const job = {
            generationId: generatedId,
            chatId: String(payload.chatId),
            messageId: String(payload.messageId),
            raw,
            source: repairTags(raw),
            userId: typeof userId === "string" && userId ? userId : info.userId,
            model: info.model,
            generationType: info.generationType,
            queuedAt: Date.now()
          };
          if (!job.userId) {
            const fallback = await fallbackUserId();
            if (fallback)
              job.userId = fallback;
          }
          queue.push(job);
          if (queue.length > 8)
            queue.splice(0, queue.length - 8);
          pump();
        } catch (err) {
          log3(spindle2, "warn", `generation-end handler failed: ${err?.message ?? err}`);
        }
      })();
    }));
  } catch (err) {
    log3(spindle2, "warn", `GENERATION_ENDED subscription failed: ${err?.message ?? err}`);
  }
  const commands = [
    {
      id: "local_mods.prose_editor_status",
      label: "Prose editor \u2014 status",
      description: "Show the silent OpenKodo line editor state and last run"
    },
    {
      id: "local_mods.prose_editor_toggle",
      label: "Prose editor \u2014 toggle",
      description: "Turn the silent OpenKodo line editor on or off"
    }
  ];
  async function invoke(commandId, api) {
    if (commandId !== "local_mods.prose_editor_status" && commandId !== "local_mods.prose_editor_toggle")
      return false;
    const cfg = await readConfig();
    if (commandId === "local_mods.prose_editor_toggle") {
      cfg.enabled = !cfg.enabled;
      await api.storage.setJson(CONFIG_PATH, cfg, { indent: 2 });
      api.toast?.info?.(`Prose editor is now ${cfg.enabled ? "on" : "off"}.`, { title: "Prose editor", duration: 9000 });
      return true;
    }
    const conn = cfg.editorConnectionId ? cfg.editorConnectionId : "auto";
    const last = lastRun;
    const running = working ? "busy" : "idle";
    const detail = last ? `${last.ok ? last.edited ? "last edit ok" : "last edit unchanged" : "last edit failed"} \xB7 ${last.durationMs}ms${last.error ? " \xB7 " + last.error : ""}` : "no run yet";
    api.toast?.info?.([
      `state: ${cfg.enabled ? "on" : "off"} (${running})`,
      `watch models: ${cfg.models.join(", ") || "(none)"}`,
      `editor connection: ${conn}`,
      `effort: ${cfg.effort}; temperature: ${cfg.temperature}`,
      `runs: ${stats.attempted} attempted, ${stats.edited} edited, ${stats.failed} failed`,
      detail
    ].join(`
`), { title: "Prose editor", duration: 12000 });
    return true;
  }
  return {
    commands,
    invoke: async (commandId, api) => {
      try {
        return await invoke(commandId, api);
      } catch (err) {
        log3(spindle2, "warn", `command failed: ${err?.message ?? err}`);
        return false;
      }
    },
    dispose: () => {
      disposed = true;
      for (const off of disposers.splice(0)) {
        try {
          off?.();
        } catch {}
      }
      started.clear();
      queue.length = 0;
    }
  };
}

// src/schedule-map-bridge.ts
var RUNNER_ID2 = "schedule_map_sync";
var LOG_PREFIX2 = "[local_mods:schedule-map]";
var INTERCEPTOR_PRIORITY2 = 950;
var SYNC_DEBOUNCE_MS = 2000;
var LUMI_ENDPOINT = "lumi_scribe.schedule_state";
function log4(spindle2, message) {
  try {
    if (typeof spindle2.log?.info === "function")
      spindle2.log.info(`${LOG_PREFIX2} ${message}`);
    else
      console.log(`${LOG_PREFIX2} ${message}`);
  } catch {
    try {
      console.log(`${LOG_PREFIX2} ${message}`);
    } catch {}
  }
}
function errorMessage3(err) {
  return err instanceof Error ? err.message : String(err);
}
function isScheduleBlock(message) {
  return Boolean(message && message.role === "system" && typeof message.content === "string" && message.content.trimStart().startsWith("[Schedule]"));
}
function lumiScribePhaseOf(message) {
  const meta = message?.metadata?.lumi_scribe ?? message?.extra?.spindle_metadata?.lumi_scribe;
  return typeof meta?.phase === "string" ? meta.phase : undefined;
}
function isNonFinalLumiScribeMessage(message) {
  const phase = lumiScribePhaseOf(message);
  return phase !== undefined && phase !== "final";
}
function installScheduleMapBridge(spindle2) {
  const disposers = [];
  const timers = new Map;
  let lastUserId = null;
  const lastLumiRevisions = new Map;
  let pollInitialized = false;
  async function readLumiState() {
    try {
      const value = await spindle2.rpcPool?.read?.(LUMI_ENDPOINT);
      return value && typeof value === "object" ? value : null;
    } catch {
      return null;
    }
  }
  async function callRunner(userId, payload) {
    if (!spindle2.nativeRunners || typeof spindle2.nativeRunners.start !== "function") {
      return { ok: false, error: "native runner API unavailable" };
    }
    let session = null;
    try {
      session = await spindle2.nativeRunners.start({ runnerId: RUNNER_ID2, userId });
      const result = await session.call(payload);
      return result && typeof result === "object" ? result : { ok: false, error: "empty runner result" };
    } catch (err) {
      return { ok: false, error: errorMessage3(err) };
    } finally {
      if (session && typeof session.stop === "function") {
        try {
          await session.stop();
        } catch {}
      }
    }
  }
  async function syncNow(userId, chatId) {
    const uid = typeof userId === "string" && userId.trim() ? userId.trim() : lastUserId;
    if (!uid)
      return { ok: false, error: "no signed-in userId known yet" };
    lastUserId = uid;
    const lumi = await readLumiState();
    if (!lumi)
      return { ok: true, skipped: "lumi_scribe-not-installed" };
    if (chatId)
      return callRunner(uid, { action: "sync", userId: uid, chatId });
    return callRunner(uid, { action: "syncAll", userId: uid });
  }
  async function status(userId) {
    const uid = typeof userId === "string" && userId.trim() ? userId.trim() : lastUserId;
    if (!uid)
      return { ok: false, error: "no signed-in userId known yet" };
    lastUserId = uid;
    const lumi = await readLumiState();
    const runner = await callRunner(uid, { action: "status", userId: uid });
    return {
      ok: runner.ok !== false,
      lumiScribe: Boolean(lumi),
      spindleMap: runner.spindleMap === true,
      bothInstalled: Boolean(lumi) && runner.spindleMap === true,
      logPath: runner.logPath,
      ...runner.error ? { error: runner.error } : {}
    };
  }
  function scheduleSync(userId, chatId, delayMs) {
    if (!userId || !chatId)
      return;
    lastUserId = userId;
    const key = `${userId}:${chatId}`;
    const existing = timers.get(key);
    if (existing)
      clearTimeout(existing);
    const timer = setTimeout(() => {
      timers.delete(key);
      syncNow(userId, chatId).catch((err) => log4(spindle2, `sync failed: ${errorMessage3(err)}`));
    }, delayMs);
    try {
      timer.unref?.();
    } catch {}
    timers.set(key, timer);
  }
  try {
    if (typeof spindle2.registerInterceptor === "function") {
      const dispose = spindle2.registerInterceptor(async (messages, context) => {
        const userId = context?.userId;
        const chatId = context?.chatId;
        if (!userId || !chatId || !Array.isArray(messages))
          return messages;
        const state = await readLumiState();
        if (!state)
          return messages;
        const chats = state.chats && typeof state.chats === "object" ? state.chats : {};
        const entry = chats[chatId];
        if (entry && entry.userId && entry.userId !== userId)
          return messages;
        const block = typeof entry?.block === "string" && entry.block.trim() ? entry.block : null;
        if (!block)
          return messages;
        const scheduleIndexes = [];
        messages.forEach((message, index) => {
          if (isScheduleBlock(message))
            scheduleIndexes.push(index);
        });
        if (scheduleIndexes.length === 1) {
          const only = messages[scheduleIndexes[0]];
          if (typeof only?.content === "string" && only.content.trim() === block.trim()) {
            return messages;
          }
        }
        if (scheduleIndexes.length > 0) {
          const first = scheduleIndexes[0];
          const next = messages.map((message, index) => index === first ? { role: "system", content: block } : message).filter((_, index) => !scheduleIndexes.includes(index) || index === first);
          return { messages: next, breakdown: [] };
        }
        const next = [...messages, { role: "system", content: block }];
        return {
          messages: next,
          breakdown: [{ messageIndex: next.length - 1, name: "Schedule" }]
        };
      }, { priority: INTERCEPTOR_PRIORITY2, required: false });
      if (typeof dispose === "function")
        disposers.push(dispose);
    }
  } catch (err) {
    log4(spindle2, `interceptor registration failed: ${errorMessage3(err)}`);
  }
  function on(event, handler) {
    try {
      if (typeof spindle2.on !== "function")
        return;
      const dispose = spindle2.on(event, handler);
      if (typeof dispose === "function")
        disposers.push(dispose);
    } catch (err) {
      log4(spindle2, `event ${event} subscription failed: ${errorMessage3(err)}`);
    }
  }
  on("MESSAGE_SENT", (payload, userId) => {
    scheduleSync(userId, payload?.chatId, SYNC_DEBOUNCE_MS);
  });
  on("MESSAGE_EDITED", (payload, userId) => {
    if (isNonFinalLumiScribeMessage(payload?.message))
      return;
    scheduleSync(userId, payload?.chatId, SYNC_DEBOUNCE_MS);
  });
  on("MESSAGE_SWIPED", (payload, userId) => {
    if (isNonFinalLumiScribeMessage(payload?.message))
      return;
    scheduleSync(userId, payload?.chatId, SYNC_DEBOUNCE_MS);
  });
  on("SWIPE_EDITED", (payload, userId) => {
    if (isNonFinalLumiScribeMessage(payload?.message))
      return;
    scheduleSync(userId, payload?.chatId, SYNC_DEBOUNCE_MS);
  });
  on("CHAT_SWITCHED", (payload, userId) => {
    scheduleSync(userId, payload?.chatId, 500);
  });
  let pollTicks = 0;
  const poll = setInterval(() => {
    (async () => {
      const state = await readLumiState();
      if (!state)
        return;
      const chats = state.chats && typeof state.chats === "object" ? state.chats : {};
      const userIds = new Set;
      for (const [chatId, rawEntry] of Object.entries(chats)) {
        const entry = rawEntry;
        const revision = typeof entry?.revision === "number" ? entry.revision : 0;
        const userId = typeof entry?.userId === "string" ? entry.userId : "";
        if (userId)
          userIds.add(userId);
        const previous = lastLumiRevisions.get(chatId);
        lastLumiRevisions.set(chatId, revision);
        if (!pollInitialized || previous === undefined || previous === revision)
          continue;
        if (!userId)
          continue;
        scheduleSync(userId, chatId, 300);
      }
      pollInitialized = true;
      pollTicks += 1;
      if (pollTicks % 5 === 0) {
        for (const userId of userIds) {
          callRunner(userId, { action: "syncAll", userId }).catch(() => {
            return;
          });
        }
      }
    })().catch(() => {
      return;
    });
  }, 3000);
  try {
    poll.unref?.();
  } catch {}
  disposers.push(() => clearInterval(poll));
  return {
    dispose() {
      for (const dispose of disposers) {
        try {
          dispose();
        } catch {}
      }
      for (const timer of timers.values())
        clearTimeout(timer);
      timers.clear();
    },
    syncNow,
    status
  };
}

// src/backend.ts
var guidanceHandle = null;
try {
  guidanceHandle = installGuidanceBackend(spindle);
} catch (err) {
  log5(`guidance failed to install: ${err?.message ?? err}`);
}
var deferFrontends = installDeferFrontendsBackend(spindle);
var scheduleMapBridge = installScheduleMapBridge(spindle);
var PRESET_NAME = "SubQ Story - Re SLAVE 1";
var BASE_PRESET_NAME = "Re SLAVE 1";
function log5(message) {
  try {
    console.log(`[local_mods] ${message}`);
  } catch {}
}
async function findPresetByName(name) {
  const page = await spindle.presets.list({ limit: 200 });
  const presets = page?.data ?? [];
  return presets.find((p) => p.name === name) ?? null;
}
async function subqConnections() {
  const list = await spindle.connections.list();
  return (list ?? []).filter((c) => String(c.provider).toLowerCase() === "subq");
}
var MODS = [
  {
    id: "guidance.composer",
    label: "Greeting guidance (composer action)",
    kind: "code",
    async probe() {
      return guidanceHandle ? { ok: true, detail: "interceptor + composer action registered" } : { ok: false, detail: "failed to install" };
    },
    remedy: "restart the Local Mods extension"
  },
  {
    id: "subq.connection",
    label: 'Connection profile "subq"',
    kind: "data",
    async probe() {
      const conns = await subqConnections();
      if (conns.length === 0)
        return { ok: false, detail: "no connection with provider=subq" };
      const c = conns[0];
      return { ok: true, detail: `${c.name ?? c.id} \xB7 model ${c.model ?? "?"}` };
    }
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
      if (!state.ok)
        throw new Error(state.detail);
      return state.detail;
    },
    remedy: deferFrontends.remedy
  },
  {
    id: "schedule.map_bridge",
    label: "Schedule \u2194 Map bridge",
    kind: "code",
    async probe() {
      const state = await scheduleMapBridge.status();
      if (state.error)
        return { ok: false, detail: state.error };
      if (!state.lumiScribe)
        return { ok: true, detail: "lumi_scribe not installed (bridge idle)" };
      if (!state.spindleMap)
        return { ok: true, detail: "spindle_map not installed (bridge idle)" };
      return { ok: true, detail: "both installed; schedule sync active" };
    },
    remedy: "open Local Mods once so the signed-in account id is known"
  },
  {
    id: "subq.provider",
    label: "SubQ provider (code patch)",
    kind: "code",
    async probe() {
      const conns = await subqConnections();
      if (conns.length === 0)
        return { ok: false, detail: "no subq connection to probe" };
      try {
        const models = await spindle.connections.getModels(conns[0].id);
        return { ok: true, detail: `provider answers (${(models ?? []).length} models)` };
      } catch (err) {
        return { ok: false, detail: `provider unreachable: ${err?.message ?? err}` };
      }
    },
    remedy: "~/.local/share/lumiverse-subq/reapply.sh (extensions cannot touch fs)"
  },
  {
    id: "preset.subq_story",
    label: `Preset "${PRESET_NAME}"`,
    kind: "data",
    async probe() {
      const preset = await findPresetByName(PRESET_NAME);
      if (!preset)
        return { ok: false, detail: "missing" };
      const so = preset.parameters?.samplerOverrides ?? {};
      const problems = [];
      if (so.temperature !== 1)
        problems.push(`temperature=${so.temperature ?? "unset"}`);
      if (!(so.maxTokens >= 16000))
        problems.push(`maxTokens=${so.maxTokens ?? "unset"}`);
      if (preset.name !== PRESET_NAME)
        problems.push("renamed");
      return problems.length ? { ok: false, detail: `drifted: ${problems.join(", ")}` } : { ok: true, detail: `${preset.prompt_order?.length ?? 0} blocks \xB7 temp 1 \xB7 max 20000` };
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
        streaming: true
      };
      if (existing) {
        await spindle.presets.update(existing.id, {
          name: PRESET_NAME,
          parameters: { ...existing.parameters ?? {}, samplerOverrides: sampler },
          expected_cache_revision: existing.cache_revision ?? existing.parameters_cache_revision ?? 0
        });
        return "preset repaired";
      }
      const base = await findPresetByName(BASE_PRESET_NAME);
      if (!base)
        throw new Error(`base preset "${BASE_PRESET_NAME}" not found`);
      await spindle.presets.create({
        name: PRESET_NAME,
        provider: base.provider ?? "loom",
        engine: base.engine ?? "classic",
        parameters: { ...base.parameters ?? {}, samplerOverrides: sampler },
        prompt_order: base.prompt_order ?? [],
        prompts: base.prompts ?? {},
        metadata: base.metadata ?? {}
      });
      return "preset recreated from base";
    },
    remedy: "command: Local Mods \u2014 reapply"
  }
];
async function runStatus() {
  const lines = [];
  let okCount = 0;
  for (const mod of MODS) {
    let result;
    try {
      result = await mod.probe();
    } catch (err) {
      result = { ok: false, detail: `probe failed: ${err?.message ?? err}` };
    }
    if (result.ok)
      okCount++;
    const mark = result.ok ? "OK  " : "MISS";
    const hint = !result.ok && mod.remedy ? ` \u2192 ${mod.remedy}` : "";
    lines.push(`${mark} ${mod.label}: ${result.detail}${hint}`);
  }
  return { lines, okCount, total: MODS.length };
}
async function runReapply() {
  const applied = [];
  for (const mod of MODS) {
    let state;
    try {
      state = await mod.probe();
    } catch {
      state = { ok: false, detail: "probe failed" };
    }
    if (state.ok || !mod.apply)
      continue;
    try {
      applied.push(`${mod.id}: ${await mod.apply()}`);
    } catch (err) {
      applied.push(`${mod.id}: FAILED ${err?.message ?? err}`);
    }
  }
  return applied;
}
var proseEditor = null;
try {
  proseEditor = installProseEditorBackend(spindle);
} catch (err) {
  log5(`prose editor failed to install: ${err?.message ?? err}`);
}
spindle.commands.register([
  { id: "local_mods.status", name: "Local Mods \u2014 status", description: "Check which local patches are live" },
  { id: "local_mods.reapply", name: "Local Mods \u2014 reapply", description: "Repair data-side local patches" },
  { id: "local_mods.sync_schedule_map", name: "Local Mods \u2014 sync Schedule to Map", description: "Merge lumi_scribe's story clock and agenda into spindle_map chat documents" },
  ...(proseEditor?.commands ?? []).map((entry) => ({ id: entry.id, name: entry.label, description: entry.description }))
]);
spindle.commands.onInvoked(async (commandId, _context, origin) => {
  try {
    deferFrontends.setUser(origin?.userId ?? null);
  } catch {}
  if (proseEditor && await proseEditor.invoke(commandId, spindle))
    return;
  if (commandId === "local_mods.status") {
    const { lines, okCount, total } = await runStatus();
    spindle.toast.info(lines.join(`
`), { title: `Local Mods ${okCount}/${total} ok`, duration: 12000 });
    return;
  }
  if (commandId === "local_mods.reapply") {
    const applied = await runReapply();
    if (applied.length === 0) {
      spindle.toast.success("Nothing to repair", { title: "Local Mods" });
    } else {
      spindle.toast.warning(applied.join(`
`), { title: "Local Mods \u2014 reapplied", duration: 12000 });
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
log5(`loaded ${MODS.length} mods`);
