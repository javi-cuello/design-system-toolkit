// The model providers the audit service can call (toolkit-standard §D 26): each says how a key is read and shaped,
// where a call goes, what it sends and how its answer reads back. Anthropic is the default; OpenAI is used only
// when Anthropic has no key; any other service that speaks OpenAI's Chat Completions (Gemini, OpenRouter, Groq,
// Ollama, LM Studio), GitHub Copilot or OpenAI's Codex only when neither has one, set by a settings file (compatible,
// copilot and codex, below). Which one runs is decided by which key is set, never by a key's prefix, since OpenAI
// documents none. Facts from each vendor's docs, read 2026-12-02: Anthropic's Messages API; OpenAI's Responses API
// (developers.openai.com/api/reference/resources/responses), whose pricing page gives the prices below.
import { chmodSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { execFile } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const fromFile = (f) => { try { return existsSync(f) ? readFileSync(f, "utf8").trim() : ""; } catch { return ""; } };

export const PROVIDERS = {
  anthropic: {
    name: "Claude",
    env: "ANTHROPIC_API_KEY",
    file: ".figma-dashboard-key",
    // a placeholder or truncated key is worse than none: shape-check it so the page takes its no-key branch
    looksReal: (k) => /^sk-ant-\S{20,}$/.test(k),
    shape: "sk-ant- followed by a long token",
    api: "https://api.anthropic.com",
    path: "/v1/messages",
    model: "claude-sonnet-5",
    // USD per million tokens, input and output, from Anthropic's price list
    price: { "claude-sonnet-5": [2, 10], "claude-sonnet-5-6": [2, 10], "claude-opus-5-6": [4, 20], "claude-opus-5-5": [4, 20], "claude-opus-5": [5, 25] },
    headers: (key) => ({ "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" }),
    // No sampling parameters: Sonnet 5 rejects temperature, top_p and top_k with a 400 (server.mjs says how that was found)
    // A call with no effort of its own (Fix this, Ask) runs at low, as OpenAI's does: at Sonnet 5's default (high) one
    // description fix took 31 s and 3280 output tokens, past Fix this's 3000 cap and so asked twice (62 s); at low,
    // 7-10 s and 800-1040 tokens, its code keeping every step fix.txt asks (measured 2026-12-04, three runs each)
    body: ({ model, maxTokens, effort, system, prompt }) => ({
      model, max_tokens: maxTokens,
      output_config: { effort: effort || "low" },
      system: system || undefined,
      messages: [{ role: "user", content: prompt }],
    }),
    read: (out) => ({
      text: (out.content || []).filter((c) => c.type === "text").map((c) => c.text).join(""),
      truncated: out.stop_reason === "max_tokens",
      stop: out.stop_reason || "",
      // a refusal is no answer: said, never shown as empty text
      failed: out.stop_reason === "refusal",
      refused: out.stop_reason === "refusal",
      model: out.model,
      input: (out.usage || {}).input_tokens || 0,
      output: (out.usage || {}).output_tokens || 0,
    }),
  },
  openai: {
    name: "OpenAI",
    env: "OPENAI_API_KEY",
    file: ".figma-dashboard-openai-key",
    looksReal: (k) => /^\S{20,}$/.test(k) && !k.startsWith("sk-ant-"),
    shape: "a long token, not an Anthropic key",
    api: "https://api.openai.com",
    path: "/v1/responses",
    // at Sonnet 5's price; unmeasured as the judge until a run with a key
    model: "gpt-6.2-sol",
    price: { "gpt-6.2-astra": [8, 40], "gpt-6.2-sol": [2, 10], "gpt-6.1-terra": [1, 5], "gpt-6-luna": [0.1, 0.5] },
    headers: (key) => ({ "content-type": "application/json", authorization: "Bearer " + key }),
    // max_output_tokens counts reasoning too, so a call with no effort of its own (Fix this, Ask) reasons at low
    // rather than the model's default and leaves its budget for the answer. temperature is left out, as the latest
    // models want. store: false, since a response is otherwise kept on OpenAI's side for 30 days (conversation-state guide).
    body: ({ model, maxTokens, effort, system, prompt }) => ({
      model, max_output_tokens: maxTokens,
      reasoning: { effort: effort || "low" },
      store: false,
      instructions: system || undefined,
      input: prompt,
    }),
    read: (out) => ({
      text: (out.output || []).flatMap((o) => o.content || []).filter((c) => c.type === "output_text").map((c) => c.text).join(""),
      refused: (out.output || []).flatMap((o) => o.content || []).some((c) => c.type === "refusal"),
      truncated: out.status === "incomplete" && (out.incomplete_details || {}).reason === "max_output_tokens",
      stop: out.status === "incomplete" ? (out.incomplete_details || {}).reason || "incomplete" : out.status || "",
      // failed, cancelled, or cut off by a filter: an answer that is not one, said rather than shown as empty text
      failed: (out.status !== "completed" && !(out.status === "incomplete" && (out.incomplete_details || {}).reason === "max_output_tokens"))
        || (out.output || []).flatMap((o) => o.content || []).some((c) => c.type === "refusal"),
      model: out.model,
      input: (out.usage || {}).input_tokens || 0,
      output: (out.usage || {}).output_tokens || 0,
    }),
  },
};

// Any service that speaks OpenAI's Chat Completions (POST <url>/chat/completions), named in a settings file the person
// writes, ~/.figma-dashboard-ai.json: {"url": "<base URL>", "model": "<model id>", "effort": "<optional>"}; its key in
// ~/.figma-dashboard-ai-key, or none for a local server (Ollama, LM Studio). Facts from each vendor's docs, read
// 2026-12-03: max_tokens, not max_completion_tokens, since Ollama and OpenRouter document only the first;
// reasoning_effort only when the settings give one, since not every server takes it; the key goes as a bearer token,
// which Azure OpenAI's api-key header is not, so Azure is not one of these. The url is parsed, never matched: https, or
// http only to this machine, so a key never crosses a network in the clear, and no credentials, query or fragment,
// which fetch refuses or the path would swallow. The service follows no redirect (server.mjs), so the key reaches only
// the host named. No price: spend counts tokens and says no dollars.
const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);
export function compatible(settings) {
  const s = settings && typeof settings === "object" ? settings : {};
  const model = typeof s.model === "string" ? s.model.trim() : "";
  let u;
  try { u = new URL(typeof s.url === "string" ? s.url.trim() : ""); } catch { return { error: "its url is not a URL" }; }
  if (!(u.protocol === "https:" || (u.protocol === "http:" && LOCAL.has(u.hostname)))) return { error: "its url is not https:// (or http:// to this machine)" };
  if (u.username || u.password || u.search || u.hash) return { error: "its url holds a name, password, query or fragment" };
  const url = u.origin + u.pathname.replace(/\/+$/, "");
  if (!model) return { error: "it names no model" };
  const effort = typeof s.effort === "string" && s.effort.trim() ? s.effort.trim() : undefined;
  return {
    name: "the AI at " + new URL(url).host,
    env: "",
    file: ".figma-dashboard-ai-key",
    looksReal: (k) => /^\S{8,}$/.test(k),
    shape: "a token with no spaces",
    api: url,
    path: "/chat/completions",
    model,
    price: {},
    headers: (key) => ({ "content-type": "application/json", ...(key && { authorization: "Bearer " + key }) }),
    body: ({ model, maxTokens, system, prompt }) => ({
      model, max_tokens: maxTokens,
      ...(effort && { reasoning_effort: effort }),
      messages: [...(system ? [{ role: "system", content: system }] : []), { role: "user", content: prompt }],
    }),
    read: (out) => {
      const c = (out.choices || [])[0] || {}, m = c.message || {}, stop = c.finish_reason || (out.choices && out.choices.length ? "no finish reason" : "no choice");
      const refused = !!m.refusal;
      // a string, or (some servers) an array of parts, of which the text ones are the answer
      const text = typeof m.content === "string" ? m.content
        : Array.isArray(m.content) ? m.content.filter((p) => p && p.type === "text" && typeof p.text === "string").map((p) => p.text).join("") : "";
      return {
        text,
        refused,
        truncated: stop === "length",
        stop,
        // filtered, errored, no choice, or no text that is not a cut-off (a reasoning model whose budget went on its
        // reasoning): an answer that is not one, said rather than shown as empty text
        failed: refused || !out.choices || !out.choices.length || stop === "content_filter" || stop === "error" || (!text && stop !== "length"),
        model: out.model,
        input: (out.usage || {}).prompt_tokens || 0,
        output: (out.usage || {}).completion_tokens || 0,
      };
    },
  };
}

// GitHub Copilot, through its SDK (@microsoft/copilot-sdk, the renamed @github/copilot-sdk), named in the same settings
// file: {"provider": "copilot", "model": "<optional>", "effort": "<optional>"}. Copilot has no plain web API for other
// apps; its SDK runs Copilot's own agent runtime in this process, so it is held to a plain model call: the client in the
// SDK's "empty" mode (its mode for servers, no ambient features), each session with no tools, every permission request
// rejected, its system message replaced by the page's and no custom instructions read. Auth is a token in the key file,
// else COPILOT_GITHUB_TOKEN, GH_TOKEN or GITHUB_TOKEN in the service's environment, else the GitHub CLI's login (gh on
// the service's PATH); not the Copilot CLI's own, which empty mode cannot see (its keychain off, its home moved); each call spends Copilot premium requests, which the
// spend counts in place of dollars. The SDK is 265 MB with its runtime, so nothing installs it but the person who
// chooses Copilot: npm ci --ignore-scripts --prefix tools/figma-audit/copilot. Facts from the SDK's own types, 2.0.6, read 2026-12-03,
// and live calls on a Copilot account: claude-sonnet-5, the default below, is on its model list and answered (72 tokens
// in, 17 out, 1 premium request, 3.7 s).
// a cleanup step that may throw, fail or hang: run as a thunk, given five seconds, its failure said once by `said`, or
// dropped; its timer cleared once it settles, so a step that succeeded is never reported as hung
const asError = (e) => e instanceof Error ? e : new Error(String(e ?? "failed"));
const bounded = (step, said = () => {}) => {
  let t, told = false;
  const once = (e) => { if (!told) { told = true; try { said(asError(e)); } catch { /* saying it never throws into the caller */ } } };
  return Promise.race([
    Promise.resolve().then(step).then(() => { told = true; }, once),
    new Promise((r) => { t = setTimeout(() => { once(new Error("no answer in 5 s")); r(); }, 5000); if (t.unref) t.unref(); }),
  ]).finally(() => clearTimeout(t));
};
export const COPILOT_SDK = join(dirname(fileURLToPath(import.meta.url)), "copilot", "node_modules", "@microsoft", "copilot-sdk", "dist", "index.js");
export function copilot(settings, { sdk = COPILOT_SDK, home = process.env.HOME || "" } = {}) {
  const s = settings && typeof settings === "object" ? settings : {};
  const model = typeof s.model === "string" && s.model.trim() ? s.model.trim() : "claude-sonnet-5";
  const effort = typeof s.effort === "string" && s.effort.trim() ? s.effort.trim() : undefined;
  // the runtime's own state (sessions, logs) in a folder of its own, never the project's or the service's cwd
  const base = join(home, ".figma-dashboard-copilot");
  // tools would act in an empty folder of their own, never on the runtime's state (there are none: belt and braces)
  const work = join(base, "work");
  // one client for the service: the promise is kept, so two first calls at once share it rather than start two runtimes
  // on one state folder; a failed start is forgotten, so the next call tries again
  let client = null;
  const start = (key) => client || (client = (async () => {
    if (!existsSync(sdk)) throw Object.assign(new Error("the Copilot SDK is not installed: run npm ci --ignore-scripts --prefix tools/figma-audit/copilot, then restart the service"), { code: "no_sdk" });
    const m = await import(pathToFileURL(sdk).href);
    mkdirSync(work, { recursive: true, mode: 0o700 });
    chmodSync(base, 0o700);
    return new m.CopilotClient({ mode: "empty", runtime: m.RuntimeConnection.forInProcess({ baseDirectory: base }),
      ...(key && { github: { token: key } }) });
  })().catch((e) => { client = null; throw e; }));
  return {
    name: "GitHub Copilot",
    file: ".figma-dashboard-ai-key",
    looksReal: (k) => /^(gho_|ghu_|github_pat_)\S{8,}$/.test(k),
    shape: "a GitHub token (gho_, ghu_ or github_pat_); a classic ghp_ token is refused by Copilot",
    api: "", path: "",
    model,
    price: {},
    // one session per call, deleted after, so nothing of one prompt reaches the next and no state piles up
    call: async ({ model, key, system, prompt, timeoutMs = 300000 }) => {
      const c = await start(key);
      const session = await c.createSession({
        model, workingDirectory: work,
        ...(effort && { inference: { reasoningEffort: effort } }),
        tools: { availableTools: [] },
        permissions: { onRequest: () => ({ kind: "reject", feedback: "this service runs no tools" }) },
        systemMessage: { mode: "replace", content: system || "" },
        instructions: { skipCustomInstructions: true },
      });
      // the root agent's calls only: a sub-agent's (agentId) is not this answer's; premium counts the calls a user started
      const usage = [];
      const off = session.on((e) => { if (e && e.type === "assistant.usage" && !e.agentId) usage.push(e.data || {}); });
      const sum = (k, f = () => true) => usage.filter(f).reduce((n, u) => n + (Number(u[k]) || 0), 0);
      const spent = () => ({ model: (usage.at(-1) || {}).model || model, input: sum("inputTokens"), output: sum("outputTokens"),
        premium: sum("cost", (u) => !u.initiator || u.initiator === "user") });
      try {
        const r = await session.sendAndWait({ prompt }, timeoutMs);
        const text = r && r.data && typeof r.data.content === "string" ? r.data.content : "";
        const last = usage.at(-1) || {};
        const truncated = last.finishReason === "length", refused = last.contentFilterTriggered === true;
        return {
          text, refused, truncated,
          stop: refused ? "content_filter" : r ? last.finishReason || "" : "no answer",
          failed: refused || (!text && !truncated),
          ...spent(),
        };
      } catch (e) {
        // the SDK's timeout does not stop the turn: stop it, and send what was spent with the error
        await bounded(() => session.abort());
        throw Object.assign(asError(e), { spend: spent() });
      } finally {
        try { if (typeof off === "function") off(); } catch { /* a failed unsubscribe skips no cleanup */ }
        // each step of the cleanup bounded: a wedged runtime (often why a turn timed out) never holds the page's answer
        await bounded(() => session.disconnect());
        await bounded(() => c.deleteSession(session.sessionId), (e) => console.error(`GitHub Copilot: session ${session.sessionId} not deleted (${e.message}); its state stays in ${base}`));
      }
    },
  };
}

// OpenAI's Codex on a ChatGPT plan, through its SDK (@openai/codex-sdk, which spawns the pinned Codex CLI), named in the
// settings file: {"provider": "codex", "model": "<optional>", "effort": "<optional>"}. The person signs in once, into the
// service's own Codex home, which is also the CLI's HOME, its sign-in kept in a file there (REFERENCE.md), so neither
// their Codex config, MCP servers and plugins nor the skills in their home folder are read (the machine's own
// /etc/codex layers, if any, still are). The CLI gets only the environment it needs, so no other account, token or
// exec server reaches it. Codex, unlike Copilot's SDK, has no allowlist of tools, so it is held by denial: every tool
// feature off by config (each override checked to take with `codex features list`, 0.173.0, 2026-12-03), web search
// and network off, the sandbox read-only, approval never, no AGENTS.md, an empty working folder. Denial is the control;
// the stop behind it only refuses an answer: a turn that shows any item but text and reasoning is stopped and refused,
// though a command it started may already have run. Its sessions stay in that home, prompts included.
// The SDK is 373 MB with the CLI: npm ci --ignore-scripts --prefix tools/figma-audit/codex.
export const CODEX_SDK = join(dirname(fileURLToPath(import.meta.url)), "codex", "node_modules", "@openai", "codex-sdk", "dist", "index.js");
export const CODEX_TOOLS_OFF = ["shell_tool", "view_image", "apps", "plugins", "remote_plugin", "hooks", "image_generation",
  "computer_use", "browser_use", "browser_use_external", "browser_use_full_cdp_access", "in_app_browser", "multi_agent",
  "skill_search", "skill_mcp_dependency_install", "sleep_tool", "tool_suggest", "goals", "code_mode_host",
  "workspace_dependencies", "incremental_tools", "browser_annotation_api", "in_app_local_automation", "shell_snapshot",
  "guardian_approval"];
// unified_exec is left out: no override takes it (0.173.0); it picks how a shell runs, and shell_tool off gives none
// the only items an answer this service accepts may hold: anything else is a tool, a known one (command_execution,
// file_change, mcp_tool_call, web_search, collab_tool_call) or one a later Codex adds
const CODEX_PLAIN_ITEMS = new Set(["agent_message", "reasoning", "todo_list", "error"]);
// the CLI's environment: what it needs to run and reach the network, nothing that names an account or a server
const CODEX_ENV = /^(PATH|TMPDIR|LANG|LC_[A-Z]+|TZ|(HTTPS?|ALL|NO)_PROXY|(https?|all|no)_proxy|SSL_CERT_(FILE|DIR)|NODE_EXTRA_CA_CERTS|CODEX_CA_CERTIFICATE)$/;
const CODEX_FILE_AUTH = { cli_auth_credentials_store: "file" };
export function codex(settings, { sdk = CODEX_SDK, home = process.env.HOME || "" } = {}) {
  const s = settings && typeof settings === "object" ? settings : {};
  const model = typeof s.model === "string" && s.model.trim() ? s.model.trim() : undefined;
  const effort = typeof s.effort === "string" && s.effort.trim() ? s.effort.trim() : undefined;
  const base = join(home, ".figma-dashboard-codex");
  const work = join(base, "work");
  let client = null;
  const start = (system) => client || (client = (async () => {
    if (!existsSync(sdk)) throw Object.assign(new Error("the Codex SDK is not installed: run npm ci --ignore-scripts --prefix tools/figma-audit/codex, then restart the service"), { code: "no_sdk" });
    const m = await import(pathToFileURL(sdk).href);
    mkdirSync(work, { recursive: true, mode: 0o700 });
    chmodSync(base, 0o700);
    // signed in? Codex unsigned retries for most of a minute before it fails with no reason, so ask it first: the SDK's
    // own CLI launcher (@openai/codex/bin/codex.js) run with node; a stand-in SDK (the tests) has none, and is not asked.
    const env = { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => CODEX_ENV.test(k))), HOME: base, CODEX_HOME: base };
    // run with node itself, the same environment and the same sign-in store as the calls, so its answer is theirs
    const cli = join(dirname(sdk), "..", "..", "codex", "bin", "codex.js");
    if (existsSync(cli)) {
      const said = await new Promise((r) => execFile(process.execPath, [cli, "login", "status", "-c", 'cli_auth_credentials_store="file"'], { env, timeout: 20000 },
        (e, out, err) => r(String(out || "") + String(err || "") + (e && !out && !err ? String(e.message) : ""))));
      // env, not shell assignments: zsh reads a second ~ or $HOME after the first assignment has moved it
      const q = (p) => "'" + p.replace(/'/g, "'\\''") + "'";
      if (/not logged in/i.test(said)) throw Object.assign(new Error(`Codex is not signed in for this service: run env HOME=${q(base)} CODEX_HOME=${q(base)} node ${q(cli)} login -c cli_auth_credentials_store='"file"', then try again`), { code: "no_sdk" });
    }
    return new m.Codex({
      env,
      config: { features: Object.fromEntries(CODEX_TOOLS_OFF.map((f) => [f, false])), project_doc_max_bytes: 0, ...CODEX_FILE_AUTH },
    });
  })().catch((e) => { client = null; throw e; }));
  return {
    name: "OpenAI Codex",
    file: "",
    looksReal: () => false,
    shape: "no key: Codex signs in with ChatGPT",
    api: "", path: "",
    model: model || "Codex's default",
    price: {},
    call: async ({ key, system, prompt, timeoutMs = 300000 }) => {
      const c = await start();
      const thread = c.startThread({
        ...(model && { model }), ...(effort && { modelReasoningEffort: effort }),
        sandboxMode: "read-only", approvalPolicy: "never", networkAccessEnabled: false, webSearchMode: "disabled",
        workingDirectory: work, skipGitRepoCheck: true,
      });
      // the page's system message leads the prompt: Codex takes no system prompt per call
      const input = system ? `${system}\n\n${prompt}` : prompt;
      const stop = new AbortController();
      const timer = setTimeout(() => stop.abort(new Error(`no answer in ${Math.round(timeoutMs / 1000)} s`)), timeoutMs);
      if (timer.unref) timer.unref();
      let text = "", usage = null, used = "", failed = "", streamError = "";
      try {
        const { events } = await thread.runStreamed(input, { signal: stop.signal });
        for await (const e of events) {
          const item = e && e.item;
          // anything but text and reasoning, however it got turned on: stop the turn at once, refuse its answer
          if (item && !CODEX_PLAIN_ITEMS.has(item.type)) { used = item.type; stop.abort(new Error("Codex started a tool (" + item.type + ")")); break; }
          if (e.type === "item.completed" && item && item.type === "agent_message") text = item.text || "";
          if (e.type === "turn.completed") { usage = e.usage || null; streamError = ""; }
          if (e.type === "turn.failed") failed = (e.error && e.error.message) || "the turn failed";
          // a stream error may be a retry the turn recovers from: final only if no turn.completed follows
          if (e.type === "error") streamError = e.message || "the stream failed";
        }
      } catch (e) {
        // a failed turn ends the CLI with an error exit, which the SDK throws: the turn's own words are the answer
        // a stream error the CLI then exited on is the reason, not the exit; one before a timeout is said with it
        if (!used && !failed && !(streamError && !usage && !stop.signal.aborted)) {
          const why = asError(stop.signal.aborted ? stop.signal.reason : e);
          if (stop.signal.aborted && streamError) why.message += ` (last: ${streamError})`;
          throw Object.assign(why, { spend: { model: model || "", input: 0, output: 0 } });
        }
      } finally { clearTimeout(timer); }
      if (!failed && streamError && !usage) failed = streamError;
      const u = usage || {};
      return {
        text: used ? "" : text, refused: !!used, truncated: false,
        stop: used ? "a tool was started (" + used + "), so the answer is refused" : failed || (text ? "" : "no answer"),
        failed: !!used || !!failed || !text,
        model: model || "",
        // input_tokens already holds the cached ones (the Responses API's count)
        input: u.input_tokens || 0, output: u.output_tokens || 0,
      };
    },
  };
}

// The provider the service runs with, and its key: Anthropic's when set, else OpenAI's, else the one its settings file
// names (Copilot, or a compatible service), else none. The first key
// found decides: one that does not look like one is said on stderr and leaves the AI off, never falls through to
// the next provider, so a typo in the key you set never sends your prompts to another company. keyFiles overrides
// a provider's file (the service's --key-file, --openai-key-file and --ai-key-file), settingsFile the compatible
// service's (--ai-settings). sealed (the service's test seam) reads only
// the files named, never the environment or the home folder, so no test reaches a real key it did not mean to.
export function pickProvider({ env = process.env, home = env.HOME || "", keyFiles = {}, settingsFile, sealed = false, copilotSdk, codexSdk, say = console.error } = {}) {
  for (const id of ["anthropic", "openai"]) {
    const p = PROVIDERS[id];
    const key = sealed ? fromFile(keyFiles[id] || "") : (env[p.env] || "").trim() || fromFile(keyFiles[id] || join(home, p.file));
    if (!key) continue;
    if (p.looksReal(key)) return { id, ...p, key };
    say(`ignoring the ${p.name} API key: it does not look like one (expected ${p.shape}); the AI is off.`);
    return null;
  }
  // the compatible service: only once its settings file is there, since a server with no key is a working setup
  const raw = sealed ? fromFile(settingsFile || "") : fromFile(settingsFile || join(home, ".figma-dashboard-ai.json"));
  if (!raw) return null;
  let settings;
  try { settings = JSON.parse(raw); } catch { say("ignoring the AI settings file: it is not JSON; the AI is off."); return null; }
  const id = settings && (settings.provider === "copilot" || settings.provider === "codex") ? settings.provider : "compatible";
  const p = id === "copilot" ? copilot(settings, { sdk: copilotSdk, home }) : id === "codex" ? codex(settings, { sdk: codexSdk, home }) : compatible(settings);
  if (p.error) { say(`ignoring the AI settings file: ${p.error}; the AI is off.`); return null; }
  // Codex takes no key here: it signs in with ChatGPT, in its own home
  if (id === "codex") return { id, ...p, key: "" };
  const key = sealed ? fromFile(keyFiles.compatible || "") : fromFile(keyFiles.compatible || join(home, p.file));
  if (key && !p.looksReal(key)) { say(`ignoring the AI key for ${p.name}: it does not look like one (expected ${p.shape}); the AI is off.`); return null; }
  return { id, ...p, key };
}

// What a call cost: output includes thinking or reasoning tokens, which both APIs bill as output.
// A model missing from the table is priced at the provider's default, as before; one with no price records none.
export function spendOf(p, r) {
  const price = p.price[r.model] || p.price[p.model];
  return { model: r.model || p.model, input: r.input, output: r.output, usd: price ? (r.input * price[0] + r.output * price[1]) / 1e6 : null,
    ...(r.premium != null && { premium: r.premium }) };
}
