#!/usr/bin/env node
// node tools/shared/test-fs-events.mjs — which watch events say nothing new (fs-events.mjs).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { alreadyRead, selfEvent, selfName } from "./fs-events.mjs";

let pass = 0, fail = 0;
const ok = (name, c) => { if (c) { pass++; console.log("ok", name); } else { fail++; console.log("FAIL " + name); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fs-events-"));
process.on("exit", () => fs.rmSync(dir, { recursive: true, force: true }));
const d = path.join(dir, "audit"); fs.mkdirSync(d);

ok("the folder's own name is its real basename", selfName(d) === "audit");
ok("the folder's own event is one", selfEvent(d, "audit") && alreadyRead(d, "audit", Date.now()));
fs.mkdirSync(path.join(d, "audit"));
ok("a real child of the same name is not", !selfEvent(d, "audit"));

fs.writeFileSync(path.join(d, "old.json"), "{}");
await sleep(20);
const since = Date.now();
ok("a file written before the build began is already read", alreadyRead(d, "old.json", since));
await sleep(20);
fs.writeFileSync(path.join(d, "new.json"), "{}");
ok("a file written after it is news", !alreadyRead(d, "new.json", since));
ok("a file that is gone is news", !alreadyRead(d, "gone.json", since));
ok("an event with no name is news", !alreadyRead(d, null, since));

// a file moved into place keeps its old mtime: its ctime says when it arrived
const outside = path.join(dir, "made-earlier.json");
fs.writeFileSync(outside, "{}");
const past = new Date(Date.now() - 3600e3); fs.utimesSync(outside, past, past);
const since2 = Date.now(); await sleep(20);
fs.renameSync(outside, path.join(d, "moved.json"));
ok("a file moved in after the build began is news, though its mtime is old", !alreadyRead(d, "moved.json", since2));

ok("an atomic save's temporary file starts nothing", alreadyRead(d, "rec.json.123.4.tmp", since2));
console.log(`${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
