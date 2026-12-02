// The model providers the audit service can call (toolkit-standard §D 26): each says how a key is read and shaped,
// where a call goes, what it sends and how its answer reads back. Anthropic is the default; OpenAI is used only
// when Anthropic has no key. Which one runs is decided by which key is set, never by a key's prefix, since OpenAI
// documents none. Facts from each vendor's docs, read 2026-12-02: Anthropic's Messages API; OpenAI's Responses API
// (developers.openai.com/api/reference/resources/responses), whose pricing page gives the prices below.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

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

// The provider the service runs with, and its key: Anthropic's when set, else OpenAI's, else none. The first key
// found decides: one that does not look like one is said on stderr and leaves the AI off, never falls through to
// the next provider, so a typo in the key you set never sends your prompts to another company. keyFiles overrides
// a provider's file (the service's --key-file and --openai-key-file). sealed (the service's test seam) reads only
// the files named, never the environment or the home folder, so no test reaches a real key it did not mean to.
export function pickProvider({ env = process.env, home = env.HOME || "", keyFiles = {}, sealed = false, say = console.error } = {}) {
  for (const id of ["anthropic", "openai"]) {
    const p = PROVIDERS[id];
    const key = sealed ? fromFile(keyFiles[id] || "") : (env[p.env] || "").trim() || fromFile(keyFiles[id] || join(home, p.file));
    if (!key) continue;
    if (p.looksReal(key)) return { id, ...p, key };
    say(`ignoring the ${p.name} API key: it does not look like one (expected ${p.shape}); the AI is off.`);
    return null;
  }
  return null;
}

// What a call cost: output includes thinking or reasoning tokens, which both APIs bill as output.
// A model missing from the table is priced at the provider's default, as before; one with no price records none.
export function spendOf(p, r) {
  const price = p.price[r.model] || p.price[p.model];
  return { model: r.model || p.model, input: r.input, output: r.output, usd: price ? (r.input * price[0] + r.output * price[1]) / 1e6 : null };
}
