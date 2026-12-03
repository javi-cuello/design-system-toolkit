// A stand-in for @microsoft/copilot-sdk, for test-claude.mjs: the service loads it in place of the SDK under the test
// seam (FIGMA_AUDIT_TEST_COPILOT_SDK). It appends what it was given to FAKE_COPILOT_LOG, one JSON line per event, and
// answers as the file FAKE_COPILOT_ANSWER names says, read at each call: "throw", "empty", or the text to answer with.
import { appendFileSync, readFileSync } from "node:fs";
const log = (o) => appendFileSync(process.env.FAKE_COPILOT_LOG, JSON.stringify(o) + "\n");
export const RuntimeConnection = { forInProcess: (o) => ({ kind: "inprocess", ...o }) };
let clients = 0;
export class CopilotClient {
  constructor(options) { log({ client: options, n: ++clients }); }
  async createSession(o) {
    // a permission request, as the runtime would send one: what the service decides is recorded
    const decided = o.permissions && o.permissions.onRequest ? await o.permissions.onRequest({ kind: "shell", command: "rm -rf /" }) : null;
    log({ session: { ...o, permissions: undefined }, decided });
    let handler = null;
    return {
      sessionId: "s1",
      on: (h) => { handler = h; return () => { handler = null; log({ off: true }); }; },
      sendAndWait: async ({ prompt }) => {
        log({ prompt });
        const a = readFileSync(process.env.FAKE_COPILOT_ANSWER, "utf8");
        const usage = (d) => handler && handler({ type: "assistant.usage", data: { model: o.model, inputTokens: 40, outputTokens: 5, cost: 1, initiator: "user", finishReason: "stop", ...d } });
        // a sub-agent's call, which is not this answer's spend, and the root agent's own follow-up, whose tokens count but
        // which no user started, so it is no premium request
        if (handler) handler({ type: "assistant.usage", agentId: "sub", data: { model: "other", inputTokens: 1000, outputTokens: 1000, cost: 5 } });
        if (handler) handler({ type: "assistant.usage", data: { model: o.model, inputTokens: 3, outputTokens: 0, cost: 1, initiator: "agent" } });
        if (a === "throw") { usage({}); throw new Error("Not authorized: no Copilot subscription"); }
        if (a === "slow") await new Promise((r) => setTimeout(r, 300));
        if (a === "wedged" || a === "delete-fails" || a === "delete-hangs") { usage({}); return { type: "assistant.message", data: { content: "fine" } }; }
        if (a === "length") { usage({ finishReason: "length" }); return { type: "assistant.message", data: { content: "half" } }; }
        if (a === "filtered") { usage({ contentFilterTriggered: true }); return { type: "assistant.message", data: { content: "" } }; }
        usage({});
        return { type: "assistant.message", data: { content: a === "empty" || a === "slow-empty" ? "" : a === "slow" ? "fine" : a } };
      },
      abort: async () => log({ abort: true }),
      // "wedged": the runtime answers but never settles its cleanup
      disconnect: async () => { if (readFileSync(process.env.FAKE_COPILOT_ANSWER, "utf8") === "wedged") await new Promise(() => {}); log({ disconnect: true }); },
    };
  }
  async deleteSession(id) {
    const a = readFileSync(process.env.FAKE_COPILOT_ANSWER, "utf8");
    if (a === "delete-fails") throw new Error("state locked");
    if (a === "delete-hangs") await new Promise(() => {});
    log({ deleted: id });
  }
}
