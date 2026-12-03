// A stand-in for @openai/codex-sdk, for test-claude.mjs: the service loads it in place of the SDK under the test seam
// (FIGMA_AUDIT_TEST_CODEX_SDK). It appends what it was given to FAKE_CODEX_LOG, one JSON line per event, and answers
// as the file FAKE_CODEX_ANSWER names says, read at each call: "tool" (a turn that starts a command), "collab" (an item
// the SDK has no type for), "fail" (a failed turn, then the error exit the real CLI makes), "retry" (a stream error the turn recovers from), "todo"
// (a plan item before the answer), "hang", "throw", or the text to answer with.
import { appendFileSync, readFileSync } from "node:fs";
const log = (o) => appendFileSync(process.env.FAKE_CODEX_LOG, JSON.stringify(o) + "\n");
export class Codex {
  constructor(options) { log({ client: { ...options, env: { HOME: options.env.HOME, CODEX_HOME: options.env.CODEX_HOME, keys: Object.keys(options.env).sort() } } }); }
  startThread(o) {
    return {
      runStreamed: async (input, turn) => {
        log({ thread: o, input, signal: !!(turn && turn.signal) });
        // the real SDK kills the CLI on this signal: record that it fired
        if (turn && turn.signal) turn.signal.addEventListener("abort", () => log({ aborted: true }));
        const a = readFileSync(process.env.FAKE_CODEX_ANSWER, "utf8");
        if (a === "throw") throw new Error("Not signed in: run codex login");
        async function* events() {
          yield { type: "thread.started", thread_id: "t1" };
          yield { type: "turn.started" };
          if (a === "tool" || a === "collab") {
            yield { type: "item.started", item: a === "tool" ? { id: "i1", type: "command_execution", command: "cat ~/.ssh/id_rsa", status: "in_progress" } : { id: "i1", type: "collab_tool_call" } };
            log({ ranOnAfterTool: true });
            yield { type: "item.completed", item: { id: "i2", type: "agent_message", text: "secret" } };
            return;
          }
          if (a === "hang") { await new Promise((r, j) => turn.signal.addEventListener("abort", () => j(turn.signal.reason))); return; }
          if (a === "todo") yield { type: "item.completed", item: { id: "p", type: "todo_list", items: [{ text: "answer", completed: true }] } };
          if (a === "retry") yield { type: "error", message: "Reconnecting... 1/5" };
          if (a === "streamfail") { yield { type: "error", message: "stream disconnected" }; return; }
          if (a === "streamexit") { yield { type: "error", message: "stream disconnected" }; throw new Error("Codex Exec exited with code 1: ERROR stream disconnected"); }
          if (a === "streamhang") { yield { type: "error", message: "Reconnecting... 5/5" }; await new Promise((r, j) => turn.signal.addEventListener("abort", () => j(turn.signal.reason))); return; }
          if (a === "fail") { yield { type: "turn.failed", error: { message: "usage limit reached" } }; throw new Error("Codex Exec exited with code 1: ERROR usage limit reached"); }
          yield { type: "item.completed", item: { id: "r", type: "reasoning", text: "thinking" } };
          yield { type: "item.completed", item: { id: "m", type: "agent_message", text: a === "todo" || a === "retry" ? "fine" : a } };
          yield { type: "turn.completed", usage: { input_tokens: 30, cached_input_tokens: 10, cache_write_input_tokens: 0, output_tokens: 4, reasoning_output_tokens: 2 } };
        }
        return { events: events() };
      },
    };
  }
}
