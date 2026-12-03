// The model providers the audit service can call (toolkit-standard §D 26): each says how a key is read and shaped,
// where a call goes, what it sends and how its answer reads back. Anthropic is the default; OpenAI is used only
// when Anthropic has no key; any other service that speaks OpenAI's Chat Completions (Gemini, OpenRouter, Groq,
// Ollama, LM Studio) or GitHub Copilot only when neither has one, set by a settings file (compatible and copilot, below). Which one runs is decided by which key is set, never by a key's prefix, since OpenAI
// documents none. Facts from each vendor's docs, read 2026-12-02: Anthropic's Messages API; OpenAI's Responses API
// (developers.openai.com/api/reference/resources/responses), whose pricing page gives the prices below.
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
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
    price: { "claude-sonnet-5": [2, 10], "claude-opus-5-5": [4, 20], "claude-opus-5": [5, 25] },
    headers: (key) => ({ "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" }),
    // No sampling parameters: Sonnet 5 rejects temperature, top_p and top_k with a 400 (server.mjs says how that was found)
    body: ({ model, maxTokens, effort, system, prompt }) => ({
      model, max_tokens: maxTokens,
      ...(effort && { output_config: { effort } }),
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
// rejected, its system message replaced by the page's and no custom instructions read. Auth is the person's GitHub
// login (gh or the Copilot CLI's) or a token in the key file; each call spends Copilot premium requests, which the
// spend counts in place of dollars. The SDK is 265 MB with its runtime, so nothing installs it but the person who
// chooses Copilot: npm ci --ignore-scripts --prefix tools/figma-audit/copilot. Facts from the SDK's own types, 2.0.6, read 2026-12-03,
// and one live call on a Copilot account (Claude Sonnet 5.5, 54 tokens in, 6 out, 1 premium request, 6.8 s).
export const COPILOT_SDK = join(dirname(fileURLToPath(import.meta.url)), "copilot", "node_modules", "@microsoft", "copilot-sdk", "dist", "index.js");
export function copilot(settings, { sdk = COPILOT_SDK, home = process.env.HOME || "" } = {}) {
  const s = settings && typeof settings === "object" ? settings : {};
  const model = typeof s.model === "string" && s.model.trim() ? s.model.trim() : "claude-sonnet-5";
  const effort = typeof s.effort === "string" && s.effort.trim() ? s.effort.trim() : undefined;
  // the runtime's own state (sessions, logs) in a folder of its own, never the project's or the service's cwd
  const base = join(home, ".figma-dashboard-copilot");
  let client = null;
  const start = async (key) => {
    if (client) return client;
    if (!existsSync(sdk)) throw Object.assign(new Error("the Copilot SDK is not installed: run npm ci --ignore-scripts --prefix tools/figma-audit/copilot, then restart the service"), { code: "no_sdk" });
    const m = await import(pathToFileURL(sdk).href);
    mkdirSync(base, { recursive: true, mode: 0o700 });
    client = new m.CopilotClient({ mode: "empty", runtime: m.RuntimeConnection.forInProcess({ baseDirectory: base }),
      ...(key && { github: { token: key } }) });
    return client;
  };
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
        model, workingDirectory: base,
        ...(effort && { inference: { reasoningEffort: effort } }),
        tools: { availableTools: [] },
        permissions: { onRequest: () => ({ kind: "reject", feedback: "this service runs no tools" }) },
        systemMessage: { mode: "replace", content: system || "" },
        instructions: { skipCustomInstructions: true },
      });
      const usage = [];
      const off = session.on((e) => { if (e && e.type === "assistant.usage") usage.push(e.data || {}); });
      try {
        const r = await session.sendAndWait({ prompt }, timeoutMs);
        const text = r && r.data && typeof r.data.content === "string" ? r.data.content : "";
        const sum = (k) => usage.reduce((n, u) => n + (Number(u[k]) || 0), 0);
        return {
          text, refused: false, truncated: false,
          stop: r ? "" : "no answer",
          failed: !text,
          model: (usage.at(-1) || {}).model || model,
          input: sum("inputTokens"), output: sum("outputTokens"),
          premium: sum("cost"),
        };
      } finally {
        if (typeof off === "function") off();
        await session.disconnect().catch(() => {});
        await c.deleteSession(session.sessionId).catch(() => {});
      }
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
export function pickProvider({ env = process.env, home = env.HOME || "", keyFiles = {}, settingsFile, sealed = false, copilotSdk, say = console.error } = {}) {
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
  const id = settings && settings.provider === "copilot" ? "copilot" : "compatible";
  const p = id === "copilot" ? copilot(settings, { sdk: copilotSdk, home }) : compatible(settings);
  if (p.error) { say(`ignoring the AI settings file: ${p.error}; the AI is off.`); return null; }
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
