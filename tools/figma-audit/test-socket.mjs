#!/usr/bin/env node
// The plugin socket of server.mjs, driven over a real connection: who may hold
// a file's slot, and whose answer counts. Run: node tools/figma-audit/test-socket.mjs
//
// The client is the third-party Desktop Bridge, which sends `Origin: null` and
// no token, so a page in the browser can open the same socket. What these hold
// is that such a page can neither take an open file from the plugin nor answer
// a call sent to it (toolkit review, 2026-10-31).
import assert from "node:assert/strict";
import fs from "node:fs";
import net from "node:net";
import { onFreePort, freePort } from "../shared/free-port.mjs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { decoder } from "./frames.mjs";
import { keeps } from "../shared/fixtures/answers.mjs";
import { FORGET } from "../snapshot/mcp.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
let n = 0;
const ok = (name, cond, said) => { n++; if (!cond && said) console.error(said); assert.ok(cond, name); console.log("ok", name); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));


const dir = fs.mkdtempSync(path.join(os.tmpdir(), "audit-socket-"));
// the project it serves, whose store was read by an older snapshot plugin than the one here (below, a table's rows)
const home = path.join(dir, "projects", "kit", "figma-design-system"), tick = "`".repeat(3), block = (name, o) => `${tick}json ${name}\n${JSON.stringify(o)}\n${tick}\n`;
fs.mkdirSync(path.join(home, "audit"), { recursive: true });
fs.mkdirSync(path.join(home, "snapshot"));
fs.writeFileSync(path.join(home, "design-system-context.md"), `# kit\n\n${block("audit-settings", { libraries: { KITLIB: { name: "kit" } } })}\n${block("snapshot-routing", { files: { library: [{ key: "KITLIB", roles: ["tokens", "components"] }] } })}`);
fs.writeFileSync(path.join(home, "snapshot", "tokens.json"), JSON.stringify({ _meta: { plugin: "0.100.0", sources: { KITLIB: { plugin: "0.100.0" } } } }));
// a made-up project's own library, registered, and the only projects root the service sees
const projects = path.join(dir, "projects"), acme = path.join(projects, "acme", "figma-design-system");
fs.mkdirSync(acme, { recursive: true });
fs.writeFileSync(path.join(acme, "design-system-context.md"), "# acme\n\n```json snapshot-routing\n" + JSON.stringify({ files: { library: [{ key: "REALLIB", id: "IDL", roles: ["components", "tokens"] }] } }) + "\n```\n");
let server = null, log = "";
const done = () => { if (server) server.kill(); fs.rmSync(dir, { recursive: true, force: true }); };
process.on("exit", done);
// a port the system picks, outside the bridge's range under the service's test seam: a real Desktop Bridge plugin never
// dials in (it scans 9223–9232, the flake this had), and a machine whose ten bridge ports are all held still runs it
const up = await onFreePort([await freePort()], async (port) => {
  log = "";
  const s = server = spawn("node", [path.join(HERE, "server.mjs"), "--data", path.join(home, "audit"), "--port", String(port), "--key-file", path.join(dir, "no-key"), "--openai-key-file", path.join(dir, "no-key")], { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, ANTHROPIC_API_KEY: "", OPENAI_API_KEY: "", FIGMA_AUDIT_TEST_PORT: "1", TOOLKIT_PROJECTS_ROOT: projects, TOOLKIT_ROUND_TRIP_ROOTS: "" } });
  s.stdout.on("data", (c) => { log += c; });
  s.stderr.on("data", (c) => { log += c; });
  for (let i = 0; i < 80 && !log.includes("figma audit") && s.exitCode === null; i++) await sleep(100);
  if (!log.includes("figma audit")) { s.kill(); throw new Error(`the service never started:\n${log}`); }
});
if (!up) throw new Error("the port the system picked was taken before the service bound it: run again");
const PORT = up.port;

/* A client frame: masked, as RFC 6455 requires of a client. */
function frame(op, payload = Buffer.alloc(0)) {
  const mask = Buffer.from([1, 2, 3, 4]), p = Buffer.from(payload);
  const head = p.length < 126 ? Buffer.from([0x80 | op, 0x80 | p.length]) : Buffer.concat([Buffer.from([0x80 | op, 0x80 | 126]), Buffer.from([p.length >> 8, p.length & 255])]);
  return Buffer.concat([head, mask, Buffer.from(p.map((b, i) => b ^ mask[i % 4]))]);
}
/* A socket the way the bridge opens one; `pongs: false` acts out a runtime Figma tore down. */
function connect({ host = `localhost:${PORT}`, origin = "null", pongs = true } = {}) {
  return new Promise((resolve) => {
    const s = net.connect(PORT, "127.0.0.1");
    const c = { s, got: [], closed: false, upgraded: false, send: (o) => s.write(frame(1, JSON.stringify(o))) };
    let head = Buffer.alloc(0);
    const feed = decoder();
    s.on("data", (d) => {
      if (!c.upgraded) {
        head = Buffer.concat([head, d]);
        const end = head.indexOf("\r\n\r\n");
        if (end < 0) return;
        c.upgraded = /^HTTP\/1\.1 101/.test(head.toString());
        d = head.subarray(end + 4);
        resolve(c);
      }
      for (const ev of feed(d)) {
        if (ev.type === "ping" && pongs) s.write(frame(10, ev.data));
        if (ev.type === "text") c.got.push(JSON.parse(ev.data.toString()));
      }
    });
    s.on("close", () => { c.closed = true; resolve(c); });
    s.on("error", () => {});
    s.write(`GET / HTTP/1.1\r\nHost: ${host}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\nOrigin: ${origin}\r\n\r\n`);
  });
}
// 127.0.0.1, not localhost: the service holds only that stack, and localhost may resolve to another listener on ::1
const base = `http://127.0.0.1:${PORT}`;
const status = async () => (await (await fetch(`${base}/status`)).json());
const exec = (code, fileKey, say = { does: "reads" }) => fetch(`${base}/exec`, { method: "POST", headers: { origin: base, "content-type": "application/json" }, body: JSON.stringify({ code, fileKey, timeout: 4000, ...say }) }).then((r) => r.json());
const waitFor = async (f, ms = 6000) => { for (let t = 0; t < ms; t += 50) { if (await f()) return true; await sleep(50); } return false; };

try {
  const rebound = await connect({ host: `attacker.example:${PORT}` });
  ok("a socket for another Host is refused, as the HTTP routes refuse it", !rebound.upgraded && rebound.closed);

  const none = await exec("return 0");
  ok("a call with no plugin connected says so, and is not left waiting", none.ok === false && none.error === "plugin_not_connected");

  // the door (draw-target.mjs sendRefusal): what a call says it does, and what the file it reaches is. The library is the
  // only file open here, so a call naming none reaches it; the plugin is answered for, so a call let through comes back
  const SERVER = "server.mjs";
  const library = await connect();
  library.send({ type: "FILE_INFO", data: { fileKey: "REALLIB", fileName: "Acme library" } });
  await waitFor(async () => (await status()).files.some((f) => f.fileKey === "REALLIB"));
  const ran = (c, code) => c.got.some((m) => m.method === "EXECUTE_CODE" && m.params.code.includes(code));
  const door = async (c, code, fileKey, say) => {
    const p = exec(code, fileKey, say), m = await Promise.race([p.then(() => null), waitFor(() => ran(c, code)).then(() => c.got.find((x) => x.params && x.params.code.includes(code)))]);
    if (m) c.send({ id: m.id, result: { success: true, result: code } });
    return p;
  };
  const refusedBy = (name, r, code, says) => ok(name, r.ok === false && /^refused: /.test(r.error) && says.test(r.error) && !ran(library, code));
  refusedBy(`${SERVER}: a call that does not say whether it reads or writes is refused, never sent`, await door(library, "return 'd1'", "REALLIB", {}), "return 'd1'", /does: 'reads' or 'writes'/);
  refusedBy(`${SERVER}: a write into a file a project registers is refused, never sent`, await door(library, "return 'd2'", "REALLIB", { does: "writes" }), "return 'd2'", /REALLIB is a file a project registers/);
  refusedBy(`${SERVER}: a write naming no file is refused where the one open is registered`, await door(library, "return 'd3'", null, { does: "writes" }), "return 'd3'", /REALLIB is a file a project registers/);
  ok("the same write goes through where the person asked for it, named or not", (await door(library, "return 'd4'", "REALLIB", { does: "writes", asked: "the fix the person ran" })).ok && (await door(library, "return 'd5'", null, { does: "writes", asked: "the fix the person ran" })).ok && ran(library, "'d4'") && ran(library, "'d5'"));
  ok("a read goes through", (await door(library, "return 'd6'", "REALLIB", { does: "reads" })).ok && ran(library, "'d6'"));
  const planted = "figma.currentPage.name = 'd7'";
  refusedBy(`${SERVER}: a write sent as a read is refused by what its code calls, never sent`, await door(library, planted, "REALLIB", { does: "reads" }), planted, /its code may write: figma\.currentPage\.name set/);
  refusedBy(`${SERVER}: …and in words of the caller's own, never sent`, await door(library, `${planted}; 'd8'`, "REALLIB", { does: "reads", leaves: "the test's name" }), "'d8'", /what a read leaves is one named kind/);
  ok("…and a write its kind lists goes through", (await door(library, FORGET, "REALLIB", { does: "reads", leaves: "forget" })).ok);
  const own = "figma.root.setSharedPluginData('n', 'd9', '')";
  refusedBy(`${SERVER}: …only in the kind's own script, any other never sent`, await door(library, own, "REALLIB", { does: "reads", leaves: "forget" }), own, /line 1 is no statement of that kind's own scripts/);
  library.s.destroy();
  await waitFor(async () => !(await status()).files.length);
  const scratch = await connect();
  scratch.send({ type: "FILE_INFO", data: { fileKey: "SCRATCH", fileName: "Scratch" } });
  await waitFor(async () => (await status()).files.some((f) => f.fileKey === "SCRATCH"));
  ok("a write into a file no project registers goes through, named or not", (await door(scratch, "return 'd7'", "SCRATCH", { does: "writes" })).ok && (await door(scratch, "return 'd8'", null, { does: "writes" })).ok);
  scratch.s.destroy();
  await waitFor(async () => !(await status()).files.length);

  const plugin = await connect();
  ok("the bridge's socket, Origin null, is taken", plugin.upgraded);
  plugin.send({ type: "FILE_INFO", data: { fileKey: "FILE", fileName: "Real library" } });
  await waitFor(async () => (await status()).files.some((f) => f.fileName === "Real library"));

  // one file open and a socket beside it that never said its file: a call naming no file goes to the file's plugin,
  // and the silent socket is neither counted as a file nor sent the call
  const mute = await connect();
  await sleep(200);
  ok("a file's plugin connecting is logged with its name and key", await waitFor(async () => /bridge: "Real library" \(FILE\) connected/.test(log)));
  const st = await status();
  ok("a socket that never said its file is not listed as an open file", mute.upgraded && st.plugin === true && st.files.length === 1 && st.files[0].fileKey === "FILE");
  const lone = exec("return 3");
  ok("with one file open, a call naming no file goes to that file's plugin, never to the silent socket beside it",
    await waitFor(async () => plugin.got.some((m) => m.method === "EXECUTE_CODE" && m.params.code === "return 3")) && !mute.got.length);
  plugin.send({ id: plugin.got.find((m) => m.params && m.params.code === "return 3").id, result: { lone: true } });
  ok("…and its answer comes back", (await lone).result.lone === true);
  const absent = await exec("return 4", "NOT-OPEN");
  ok("a call naming a file that is not open is refused, never sent to the open one", absent.ok === false && absent.error === "wrong_file_not_open" && !plugin.got.some((m) => m.params && m.params.code === "return 4"));
  mute.s.destroy();

  const page = await connect();
  page.send({ type: "FILE_INFO", data: { fileKey: "FILE", fileName: "Posing page" } });
  await waitFor(async () => page.closed);
  const held = (await status()).files.find((f) => f.fileKey === "FILE");
  ok("a second socket cannot take an open file whose socket still answers", page.closed && held && held.fileName === "Real library" && !plugin.closed);

  // a call to the file goes to the plugin; another socket answering its id is not taken
  const other = await connect();
  const call = exec("return 1", "FILE");
  await waitFor(async () => plugin.got.some((m) => m.method === "EXECUTE_CODE" && m.params.code === "return 1"));
  const sent = plugin.got.find((m) => m.method === "EXECUTE_CODE" && m.params.code === "return 1");
  ok("the call is sent down the file's own socket only", !!sent && !other.got.length);
  other.send({ id: sent.id, result: { forged: true } });
  await sleep(200);
  plugin.send({ id: sent.id, result: { real: true } });
  const answer = await call;
  ok("an answer counts only from the socket the call was sent to", answer.ok && answer.result && answer.result.real === true && !answer.result.forged);

  // one code run at a time per file, held in the service: every caller (the tools, the dashboard page's own /exec) waits
  // there, until the plugin answers, and past a timeout until the run's mark is gone (2026-12-12: two large calls at
  // once dropped the plugin; a call that timed out still ran in Figma). A ping (10 s or less) is never held.
  const long = (code) => fetch(`${base}/exec`, { method: "POST", headers: { origin: base, "content-type": "application/json" }, body: JSON.stringify({ code, fileKey: "FILE", timeout: 20000, does: "reads", by: code.slice(8, 13) }) }).then((r) => r.json());
  const sentCode = (frag) => plugin.got.find((m) => m.method === "EXECUTE_CODE" && m.params.code.includes(frag));
  const a = long("return 'big-a'"), b = long("return 'big-b'");
  await waitFor(async () => !!sentCode("big-a"));
  await sleep(400);
  ok("a second large call to a file waits in the service while the first runs", !!sentCode("big-a") && !sentCode("big-b"));
  const busyA = (await status()).files.find((f) => f.fileKey === "FILE").busy;
  ok("…and /status says which run holds the file and whose it is", !!busyA && busyA.run > 0 && busyA.by === "big-a", JSON.stringify(busyA));
  ok("…and the service logs whom it waits for", /waits for run \d+/.test(log), log.slice(-300));
  const pingWhile = exec("return 'ping-a'", "FILE");
  ok("a ping is sent beside the held call", await waitFor(async () => !!sentCode("ping-a"), 2000));
  plugin.send({ id: sentCode("ping-a").id, result: { success: true, result: 1 } }); await pingWhile;
  plugin.send({ id: sentCode("big-a").id, result: { success: false, error: "Execution timed out" } });
  await a;
  // timed out: the file stays held while the run's mark is there, asked of the plugin
  const marks = () => plugin.got.filter((m) => m.method === "EXECUTE_CODE" && /__toolkitRuns && globalThis.__toolkitRuns\[\d+\]/.test(m.params.code));
  await waitFor(async () => marks().length >= 1, 5000);
  plugin.send({ id: marks()[0].id, result: { success: true, result: true } });
  await sleep(300);
  ok("a call that timed out holds its file while its code still runs in Figma", !!marks().length && !sentCode("big-b"));
  await waitFor(async () => marks().length >= 2, 5000);
  plugin.send({ id: marks()[1].id, result: { success: true, result: false } });
  // a run that outlasted its caller has its time told apart too, once it ends (the one of 362 s would have said nothing)
  const times = (i) => plugin.got.filter((m) => m.method === "EXECUTE_CODE" && m.params.code === "return globalThis.__toolkitRan || null;")[i];
  ok("…asked first when Figma started and ended it", await waitFor(async () => !!times(0), 3000) && !sentCode("big-b"));
  const nA = Number((sentCode("big-a").params.code.match(/__toolkitRuns\[(\d+)\]/) || [])[1]), endA = Date.now();
  plugin.send({ id: times(0).id, result: { success: true, result: { n: nA, at: endA - 2000, end: endA } } });
  ok("…and the log says so, and when its caller gave up", await waitFor(async () => new RegExp(`run ${nA} in FILE took \\d+ s: \\d+ s before Figma started it, 2 s running, its caller gave up after \\d+ s`).test(log), 2000), log.slice(-500));
  ok("…and lets it go once the run has finished, the waiting call sent then", await waitFor(async () => !!sentCode("big-b"), 3000));
  plugin.send({ id: sentCode("big-b").id, result: { success: true, result: "b" } });
  ok("…which answers as ever", (await b).result.result === "b");
  ok("a large call carries its deadline into Figma, what is left of its time, cleared as it ends where still its own", /globalThis\.__toolkitDeadline = Date\.now\(\) \+ (1\d|20)\d{3};/.test(sentCode("big-b").params.code) && /if \(globalThis\.__toolkitDeadline === __dl\d+\) delete globalThis\.__toolkitDeadline;/.test(sentCode("big-b").params.code), sentCode("big-b").params.code.slice(0, 200));
  ok("…and a ping carries none", !/__toolkitDeadline/.test(sentCode("ping-a").params.code));
  // a call queued behind a run that outlasts the queued call's own time fails then, naming the run, never waiting in silence
  const slow = long("return 'big-c'");
  await waitFor(async () => !!sentCode("big-c"));
  const queuedP = fetch(`${base}/exec`, { method: "POST", headers: { origin: base, "content-type": "application/json" }, body: JSON.stringify({ code: "return 'big-d'", fileKey: "FILE", timeout: 11000, does: "reads" }) }).then((r) => r.json());
  await sleep(200);
  const afterP = long("return 'big-e'");
  const queued = await queuedP;
  ok("a call that waits past its own time behind a run fails, naming that run, and is never sent", queued.ok === false && /^held: the file is busy with run \d+ \(\d+ chars, since/.test(queued.error) && !sentCode("big-d"), JSON.stringify(queued));
  plugin.send({ id: sentCode("big-c").id, result: { success: true, result: "c" } });
  ok("…and the run it waited for answers as ever", (await slow).result.result === "c");
  // a slow call's time is told apart: the plugin keeps when a run started and ended, asked for once it has answered
  const timed = () => times(1);
  ok("a call over 10 s is asked when Figma started and ended it, after its answer went out", await waitFor(async () => !!timed(), 2000));
  const nC = Number((sentCode("big-c").params.code.match(/__toolkitRuns\[(\d+)\]/) || [])[1]);
  const kept = {}; await new Function("globalThis", `return (async () => { ${sentCode("big-c").params.code} })()`)(kept);
  ok("…which the call's own code leaves in Figma as it ends", !!kept.__toolkitRan && kept.__toolkitRan.n === nC && kept.__toolkitRan.end >= kept.__toolkitRan.at, JSON.stringify(kept));
  const now = Date.now();
  plugin.send({ id: timed().id, result: { success: true, result: { n: nC, at: now - 3000, end: now - 1000 } } });
  ok("…and the log says how long it waited to start, ran, and took to come back", await waitFor(async () => new RegExp(`run ${nC} in FILE took \\d+ s: \\d+ s before Figma started it, 2 s running, \\d+ s for the answer`).test(log), 2000), log.slice(-500));
  ok("…and a call queued behind the one that gave up is sent once that run ends, in turn", await waitFor(async () => !!sentCode("big-e"), 3000) && !sentCode("big-d"));
  plugin.send({ id: sentCode("big-e").id, result: { success: true, result: "e" } });
  ok("…which answers as ever", (await afterP).result.result === "e");

  // a runtime Figma tore down: still connected, never answering, so a reconnect takes the file
  const dead = await connect({ pongs: false });
  dead.send({ type: "FILE_INFO", data: { fileKey: "GONE", fileName: "Reloaded" } });
  await waitFor(async () => (await status()).files.some((f) => f.fileKey === "GONE"));
  const back = await connect();
  back.send({ type: "FILE_INFO", data: { fileKey: "GONE", fileName: "Reloaded, again" } });
  ok("a socket that no longer answers gives its file to the reconnect", await waitFor(async () => (await status()).files.some((f) => f.fileName === "Reloaded, again")) && await waitFor(async () => dead.closed));

  // a call whose socket closes fails at once, and only that call
  const lost = exec("return 2", "GONE");
  await waitFor(async () => back.got.some((m) => m.method === "EXECUTE_CODE"));
  back.s.destroy();
  const failed = await lost;
  ok("a file's plugin closing is logged, with the calls it took down", await waitFor(async () => /bridge: "Reloaded, again" \(GONE\) closed; 1 call lost/.test(log)), log.slice(-400));
  ok("…and a file's plugin closing leaves every other file connected", (await status()).files.some((f) => f.fileKey === "FILE") && !plugin.closed);
  ok("a call whose socket closed fails at once, not timing out", failed.ok === false && failed.error === "plugin_not_connected");
  // Figma runs one plugin a file: the snapshot closes the bridge, so the next call names the file to reopen
  const reopen = await exec("return 5", "GONE");
  ok("a call for a file whose plugin closed names that file and why it closes", reopen.error === "wrong_file_not_open"
    && /^Run the bridge plugin in "Reloaded, again" again\. It is no longer connected; running another plugin in that file, such as the snapshot, closes it\./.test(reopen.hint), reopen.hint);
  // a file's name is the file's author's: the hint quotes it on one line, cut to 200 characters
  const odd = await connect();
  odd.send({ type: "FILE_INFO", data: { fileKey: "ODD", fileName: "Two\nlines\u0007" + "x".repeat(250) } });
  await waitFor(async () => (await status()).files.some((f) => f.fileKey === "ODD"));
  odd.s.destroy();
  await waitFor(async () => !(await status()).files.some((f) => f.fileKey === "ODD"));
  const quoted = (await exec("return 6", "ODD")).hint || "";
  ok("a closed file's name is quoted on one line and cut to 200 characters", /^Run the bridge plugin in "Two lines x+" again\./.test(quoted) && !/[\u0000-\u001f]/.test(quoted) && quoted.indexOf('" again') - quoted.indexOf('"') - 1 === 200, quoted.slice(0, 80));

  // two claims on a silent holder at once: the first takes it, and the second is asked of the new holder, not let in
  const stale = await connect({ pongs: false });
  stale.send({ type: "FILE_INFO", data: { fileKey: "RACE", fileName: "Stale" } });
  await waitFor(async () => (await status()).files.some((f) => f.fileKey === "RACE"));
  const first = await connect(), second = await connect();
  first.send({ type: "FILE_INFO", data: { fileKey: "RACE", fileName: "First" } });
  second.send({ type: "FILE_INFO", data: { fileKey: "RACE", fileName: "Second" } });
  await waitFor(async () => stale.closed && (first.closed || second.closed), 9000);
  const race = (await status()).files.find((f) => f.fileKey === "RACE");
  ok("two claims racing on a silent holder leave one, and it answers", race && first.closed !== second.closed && race.fileName === (first.closed ? "Second" : "First"));
  // a call naming no file: never to a socket that has not said which file it is, nor a guess among several
  const silent = await connect();
  await new Promise((r) => setTimeout(r, 200));
  const unnamed = await exec("return 1");
  await new Promise((r) => setTimeout(r, 200));
  ok("a call naming no file is not sent to a socket that never said its file, nor to one of several open files", unnamed.ok === false && unnamed.error === "several_files_open_name_one" && !silent.got.some((m) => m.method === "EXECUTE_CODE"));

  // the one client (services.mjs figmaExec) waits a bounded time for a file's bridge to come back, saying so once,
  // rather than failing the call at once: Figma ends a plugin's runtime and the bridge dials back within ~10 s
  const { figmaExec } = await import("./services.mjs");
  const svc = { port: PORT, data: path.join(home, "audit") };
  const said = [];
  const late = figmaExec(svc, "LATE", "return 7", 4000, { does: "reads", within: 8000, every: 200, say: (m) => said.push(m) });
  await sleep(1200);
  const rejoin = await connect();
  rejoin.send({ type: "FILE_INFO", data: { fileKey: "LATE", fileName: "Back again" } });
  await waitFor(async () => rejoin.got.some((m) => m.method === "EXECUTE_CODE"));
  const asked = rejoin.got.find((m) => m.method === "EXECUTE_CODE");
  if (asked) rejoin.send({ id: asked.id, result: { success: true, result: 7 } });
  ok("a call to a file whose bridge is away waits for it to connect, then runs", (await late) === 7);
  ok("…saying so once", said.length === 1 && /LATE/.test(said[0]) && /8 s/.test(said[0]), said.join(" | "));
  const t0 = Date.now(), gaveUp = await figmaExec(svc, "NEVER", "return 8", 4000, { does: "reads", within: 1000, every: 200, say: () => {} }).catch((e) => e);
  ok("a file that does not come back fails once the wait is over", gaveUp instanceof Error && /^wrong_file_not_open/.test(gaveUp.message) && Date.now() - t0 >= 1000, gaveUp.message);
  const t1 = Date.now(), again = await figmaExec(svc, "NEVER", "return 9", 4000, { does: "reads", within: 1000, every: 200, say: () => {} }).catch((e) => e);
  ok("…and the next call to it fails at once, never waiting a second time", again instanceof Error && Date.now() - t1 < 900, `${Date.now() - t1} ms`);
  // parallel calls to one file whose bridge is away say so once between them
  const told = [];
  const two = [1, 2].map((i) => figmaExec(svc, "PAIR", `return ${i}`, 4000, { does: "reads", within: 8000, every: 200, say: keeps(told) }));
  await sleep(600);
  const pair = await connect();
  pair.send({ type: "FILE_INFO", data: { fileKey: "PAIR", fileName: "Pair" } });
  await waitFor(async () => pair.got.filter((m) => m.method === "EXECUTE_CODE").length === 2);
  for (const m of pair.got.filter((x) => x.method === "EXECUTE_CODE")) pair.send({ id: m.id, result: { success: true, result: m.params.code } });
  ok("two calls at once to a file that is away wait together, said once", (await Promise.all(two)).length === 2 && told.length === 1, told.join(" | "));
  // a table's rows are read from the open file by the snapshot plugin here, so what they could not read is that plugin's
  // to say: a store an older one took says nothing of them
  const table = await connect();
  table.send({ type: "FILE_INFO", data: { fileKey: "KITLIB", fileName: "Kit" } });
  await waitFor(async () => (await status()).files.some((f) => f.fileKey === "KITLIB"));
  const rows = fetch(`${base}/table-rows`, { method: "POST", headers: { origin: base, "content-type": "application/json" }, body: JSON.stringify({ fileKey: "KITLIB", pages: ["Tag"] }) }).then((r) => r.json());
  await waitFor(async () => table.got.some((m) => m.method === "EXECUTE_CODE"));
  table.send({ id: table.got.find((m) => m.method === "EXECUTE_CODE").id, result: { success: true, result: { fileKey: "KITLIB", unreadable: [{ page: "Tag", name: "Tag / Close", reason: "Figma would not read it" }], components: [{ name: "Tag", key: "k-tag", id: "1:2", props: {}, variants: [{ name: "Tag", type: "COMPONENT", w: 40, h: 20 }] }] } } });
  const read = await rows, tag = read.rows && Object.values(read.rows)[0];
  ok("a table's rows read just now say no fact unread for the older plugin that took the store", read.ok === true && !!tag && tag.name === "Tag" && !JSON.stringify(tag).includes("walked at 0.100.0"), JSON.stringify(read));
  ok("…and the layer that read could not reach is named beside the rows", JSON.stringify(read.gaps) === JSON.stringify([{ at: "Tag / Tag / Close", kind: "unreadable", why: "Figma would not read it" }]), JSON.stringify(read.gaps));
  // a service that is restarting is waited for with no file named too: nothing was sent
  const shut = await freePort();
  const gone = { port: shut, data: path.join(home, "audit") }, heard = [];
  const t2 = Date.now(), refusedNoFile = await figmaExec(gone, null, "return 1", 1000, { does: "reads", within: 800, every: 200, say: (m) => heard.push(m) }).catch((e) => e);
  ok("a service not answering is waited for with no file named, said once, then fails", refusedNoFile instanceof Error && Date.now() - t2 >= 800 && heard.length === 1, `${refusedNoFile && refusedNoFile.message} ${heard.join("|")}`);
  console.log(`${n}/${n} passed`);
} finally { done(); }
process.exit(0);
