// A stand-in for @microsoft/copilot-sdk, for test-claude.mjs: the service loads it in place of the SDK under the test
// seam (FIGMA_AUDIT_TEST_COPILOT_SDK). It appends what it was given to FAKE_COPILOT_LOG, one JSON line per event, and
// answers as the file FAKE_COPILOT_ANSWER names says, read at each call: "throw", "empty", or the text to answer with.
import { appendFileSync, readFileSync } from "node:fs";
const log = (o) => appendFileSync(process.env.FAKE_COPILOT_LOG, JSON.stringify(o) + "\n");
export const RuntimeConnection = { forInProcess: (o) => ({ kind: "in-process", ...o }) };
export class CopilotClient {
  constructor(options) { log({ client: options }); }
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
        if (a === "throw") throw new Error("Not authorized: no Copilot subscription");
        if (handler) handler({ type: "assistant.usage", data: { model: o.model, inputTokens: 40, outputTokens: 5, cost: 1 } });
        return { type: "assistant.message", data: { content: a === "empty" ? "" : a } };
      },
      disconnect: async () => log({ disconnect: true }),
    };
  }
  async deleteSession(id) { log({ deleted: id }); }
}
