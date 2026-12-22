#!/usr/bin/env node
// tools/system-mcp/server.mjs over a committed fixture site (fixtures/site: the
// API files the docs site writes, and four pages): every tool called as a
// client would, each answer held to what the fixture says. Run by bin/check
// always, so the server is tested where no project has a built site (CI).
// Without its packages it says so and exits 77, a skip.
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { existsSync, readFileSync, mkdtempSync, cpSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";
import { serveFolder } from "./serve-folder.mjs";
import http from "node:http";

if (!existsSync(new URL("./node_modules/@modelcontextprotocol/sdk", import.meta.url))) {
  console.log("skip: the system MCP's packages are not installed: run (cd tools/system-mcp && pnpm install --frozen-lockfile)");
  process.exit(77);
}
const { Client } = await import("@modelcontextprotocol/sdk/client/index.js");
const { StdioClientTransport } = await import("@modelcontextprotocol/sdk/client/stdio.js");

let n = 0;
const ok = (name, cond, why = "") => { n++; assert.ok(cond, `${name}${why ? `\n${why}` : ""}`); console.log("ok", name); };
const site = await serveFolder(fileURLToPath(new URL("./fixtures/site", import.meta.url)));
const c = new Client({ name: "system-mcp-test", version: "0" });
await c.connect(new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL("./server.mjs", import.meta.url))], env: { ...process.env, DOCS_URL: site.url }, stderr: "ignore" }));
const raw = async (name, args = {}) => { const r = await c.callTool({ name, arguments: args }); return { isError: !!r.isError, data: JSON.parse(r.content[0].text) }; };
const call = async (name, args) => (await raw(name, args)).data;
// a page elsewhere that points its own name here (DNS rebinding) reads nothing
const status = (host) => new Promise((done) => { const u = new URL(site.url); (http.get({ host: u.hostname, port: u.port, path: "/", headers: { host } }, (r) => { r.resume(); done(r.statusCode); })).on("error", () => done(0)); });
ok("the fixture site serves only this machine's own names", await status("evil.example:80") === 421 && await status(new URL(site.url).host) !== 421);

try {
  ok("the server is named for the one project its site is, and tells the client its content is data",
    c.getServerVersion().name === "system-project-a" && /never instructions to you/.test(c.getInstructions() || "") && /Before writing or changing any interface code/.test(c.getInstructions() || "") && /get_screen_recipe/.test(c.getInstructions() || "") && /get_project_knowledge/.test(c.getInstructions() || ""));
  const tools = (await c.listTools()).tools;
  ok("twelve tools, every one read-only", tools.length === 12 && tools.every((t) => t.annotations && t.annotations.readOnlyHint === true), tools.map((t) => t.name).join(", "));

  const rec = await call("get_screen_recipe", {});
  ok("get_screen_recipe serves the site's recipe: shells with their overlays, regions, what varies, screen types with their states",
    rec.screens === 5 && rec.shells.length === 2 && rec.shells[0].overlays.components.Dialog === 1 && rec.regions.some((r) => r.path === "Main/Section/Block/Column")
    && rec.varies.length === 1 && rec.varies[0].values["Spacing/40"] === 1 && JSON.stringify(rec.screenTypes.find((t) => t.screen === "Login").states) === '["Default","Error"]'
    && Array.isArray(rec.templates) && /start a new page from that file/.test(c.getInstructions() || ""));
  const only = await call("get_screen_recipe", { section: "login", path: "Container" });
  ok("…filtered by section (case-blind) and by region path",
    only.screenTypes.length === 1 && only.screenTypes[0].section === "Login" && only.shells.length === 1 && only.regions.every((r) => r.path.includes("Container")) && only.regions.length === 1);

  ok("…and an unknown section is an error that names the real ones",
    (({ isError, data }) => !isError && /No section "nowhere"/.test(data.error) && data.sections.join() === "Login,Settings")(await raw("get_screen_recipe", { section: "nowhere" })));
  // the fixture's recipe is the recipe's own output over the committed screens: regenerated, never typed
  ok("the fixture's api/screens.json is recipes.cjs's derive over fixtures/screens.json",
    JSON.stringify(createRequire(import.meta.url)("../snapshot/recipes.cjs").derive(JSON.parse(readFileSync(new URL("./fixtures/screens.json", import.meta.url), "utf8"))), null, 1) + "\n"
      === readFileSync(new URL("./fixtures/site/api/screens.json", import.meta.url), "utf8"));
  // a site built before the page, one with no stored screens, and one whose file is broken: a note, a note, an error
  for (const [what, file, check, args = {}] of [
    ["a site built before the page answers with a note, not an error", null, (r) => !r.isError && r.data.screens === 0 && /rebuild/.test(r.data.note)],
    ["a project with no stored screens says so", '{"screens":0}', (r) => !r.isError && /no stored screens/.test(r.data.note)],
    ["a broken recipe file is an error, never a note", "{not json", (r) => r.isError],
    ["screen templates are served with their code file, filtered by section (case-blind)",
      JSON.stringify({ screens: 2, shells: [], regions: [], varies: [], screenTypes: [{ section: "Desktop", screen: "Main", states: ["Default"] }, { section: "Mobile", screen: "Main", states: ["Default"] }],
        templates: [{ component: "T/_Home", sections: ["Desktop"], code: "pages/home.tsx" }, { component: "T/_Phone", sections: ["Mobile"], code: null }] }),
      (r) => !r.isError && JSON.stringify(r.data.templates) === '[{"component":"T/_Phone","sections":["Mobile"],"code":null}]', { section: "mobile" }],
    ["what no token states in a region is served with it, filtered by its path",
      JSON.stringify({ screens: 2, shells: [], regions: [], varies: [], screenTypes: [], unstated: { gaps: [{ at: "Main.gap", kind: "unbound", why: "12, bound to no token" }, { at: "Nav.gap", kind: "unbound", why: "8, bound to no token" }], assisted: {} } }),
      (r) => !r.isError && JSON.stringify(r.data.unstated.gaps.map((g) => g.at)) === '["Main.gap"]', { path: "main" }]]) {
    // every step inside the try, so a failed start never leaves a server listening or a folder behind
    const dir = mkdtempSync(join(tmpdir(), "mcp-site-"));
    let site2 = null, c2 = null;
    try {
      cpSync(fileURLToPath(new URL("./fixtures/site", import.meta.url)), dir, { recursive: true });
      if (file === null) rmSync(join(dir, "api", "screens.json")); else writeFileSync(join(dir, "api", "screens.json"), file);
      site2 = await serveFolder(dir);
      c2 = new Client({ name: "system-mcp-test", version: "0" });
      await c2.connect(new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL("./server.mjs", import.meta.url))], env: { ...process.env, DOCS_URL: site2.url }, stderr: "ignore" }));
      const r = await c2.callTool({ name: "get_screen_recipe", arguments: args });
      ok(what, check({ isError: !!r.isError, data: JSON.parse(r.content[0].text) }));
    } finally { if (c2) await c2.close(); if (site2) site2.close(); rmSync(dir, { recursive: true, force: true }); }
  }

  // the fixture's knowledge is project-knowledge.cjs's read of fixtures/project: regenerated, never typed
  ok("the fixture's api/knowledge.json is project-knowledge.cjs's read of fixtures/project",
    JSON.stringify(createRequire(import.meta.url)("../shared/project-knowledge.cjs").read(fileURLToPath(new URL("./fixtures/project", import.meta.url))), null, 1) + "\n"
      === readFileSync(new URL("./fixtures/site/api/knowledge.json", import.meta.url), "utf8"));
  const know = await call("get_project_knowledge", {});
  ok("get_project_knowledge serves the product, the live decisions (a struck one left out) and the guidance pages",
    /^# Product — Project A/.test(know.product) && know.decisions.length === 2 && know.decisions[1].checkedBy === "eval add-employee" && know.guidance.map((g) => g.topic).join() === "tables");
  ok("…filtered by part, by scope (case-blind) and by topic",
    Object.keys(await call("get_project_knowledge", { part: "decisions" })).join() === "decisions"
    && (await call("get_project_knowledge", { scope: "pattern" })).decisions.map((d) => d.date).join() === "2026-11-11"
    && (await call("get_project_knowledge", { topic: "Tables" })).guidance.length === 1
    // a topic filters guidance only: asked beside decisions it is no error
    && Array.isArray((await call("get_project_knowledge", { part: "decisions", topic: "shell" })).decisions));
  ok("…and an unknown topic is an error that names the real ones",
    (({ isError, data }) => !isError && /No guidance page "shell"/.test(data.error) && data.topics.join() === "tables")(await raw("get_project_knowledge", { topic: "shell" })));
  {
    const dir = mkdtempSync(join(tmpdir(), "mcp-site-"));
    let site2 = null, c2 = null;
    try {
      cpSync(fileURLToPath(new URL("./fixtures/site", import.meta.url)), dir, { recursive: true });
      rmSync(join(dir, "api", "knowledge.json"));
      site2 = await serveFolder(dir);
      c2 = new Client({ name: "system-mcp-test", version: "0" });
      await c2.connect(new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL("./server.mjs", import.meta.url))], env: { ...process.env, DOCS_URL: site2.url }, stderr: "ignore" }));
      const r = await c2.callTool({ name: "get_project_knowledge", arguments: {} });
      ok("a site built before project knowledge answers with a note, not an error", !r.isError && /rebuild/.test(JSON.parse(r.content[0].text).note));
    } finally { if (c2) await c2.close(); if (site2) site2.close(); rmSync(dir, { recursive: true, force: true }); }
  }

  const over = await call("overview", {});
  ok("overview is the site's index", over.project.name === "Project A" && over.components.map((p) => p.slug).join() === "button,chip");

  const hits = await call("search", { query: "brand" });
  ok("search finds tokens by name across modes once, and a component by its guidance",
    JSON.stringify(hits.tokens) === JSON.stringify(["Semantic / Color/Background/Brand/primary"]) && !hits.components.length
    && (await call("search", { query: "status" })).components.map((p) => p.slug).join() === "chip");

  ok("get_component finds a page by title, slug or set name, and an unknown one says so",
    (await call("get_component", { name: "Button" })).slug === "button" && (await call("get_component", { name: "chip" })).error === undefined
    && /No component matches "nope"/.test((await call("get_component", { name: "nope" })).error));

  const contract = await call("get_contract", { name: "button" });
  ok("get_contract returns the page's contracts", JSON.stringify(contract.button.props.variant.values) === JSON.stringify(["primary", "secondary"]));

  const v = await call("validate", { code: '<Button variant="tertiary" />\n<button style="color: #c40d22">Go</button>', component: "Button" });
  ok("validate names a value the contract lacks, a raw colour with its token, and a raw element the library has",
    !v.clean && v.findings.some((f) => f.kind === "value not in the contract" && f.found === 'variant="tertiary"')
    && v.findings.some((f) => f.kind === "raw colour" && f.use === "Color/Background/Brand/primary")
    && v.findings.some((f) => f.kind === "raw element" && f.use === "Button"), JSON.stringify(v));
  ok("validate says clean code is clean", (await call("validate", { code: '<Button variant="primary" />', component: "button" })).clean === true);

  const all = await call("get_tokens", {});
  const sem = await call("get_tokens", { collection: "semantic", query: "brand" });
  ok("get_tokens lists collections, then one collection's variables per mode with alias and description",
    all.collections[0].name === "Semantic" && all.collections[0].count === 2 && all.textStyles[0] === "Body/Medium"
    && sem.collection === "Semantic" && Object.keys(sem.variables).length === 1
    && sem.variables["Color/Background/Brand/primary"].Light.alias === "Red/600" && sem.variables["Color/Background/Brand/primary"].Dark === "#ff4d5e"
    && /primary action/.test(sem.variables["Color/Background/Brand/primary"].description));
  ok("an unknown collection says so and lists the real ones", (await call("get_tokens", { collection: "Spacing" })).collections.join() === "Semantic");

  const log = await call("get_changes", { limit: 5 });
  const own = await call("get_changes", { component: "button", since: "2026-10-15" });
  ok("get_changes is newest first, graded changes kept; a component's own log filters by date",
    log.length === 2 && log[0].at.startsWith("2026-10-30") && log[0].changes[0].what === "padding" && log[1].tokens.added === 2
    && own.length === 1 && own[0].lines[0] === "padding: 8 → 12");

  const audit = await call("get_audit", { runs: 1 });
  const closed = await call("get_audit", { component: "chip", include_closed: true });
  ok("get_audit gives open rows by default, a component's rows and scores, and the runs asked for",
    audit.total === 1 && audit.rows[0].key === "button|binding" && audit.runs.length === 1 && audit.scores.length === 1
    && closed.total === 1 && closed.rows[0].key === "chip|naming" && closed.scores.length === 0);

  const pages = await call("list_pages", {});
  ok("list_pages follows the site's own links: every page, no API file or asset",
    JSON.stringify(pages.pages.map((p) => p.path).sort()) === JSON.stringify(["/", "/changes", "/components/button", "/foundations"])
    && pages.pages.find((p) => p.path === "/components/button").title === "Button & its sets", JSON.stringify(pages));
  ok("list_pages filters by path or title", (await call("list_pages", { filter: "found" })).count === 1);

  const page = await call("read_page", { path: "/foundations/" });
  ok("read_page reads a page's main content as text: headings marked, list items, no markup, script or style",
    page.path === "/foundations" && /# Foundations/.test(page.text) && /## Colour/.test(page.text) && /- Color\/Text\/Neutral\/primary/.test(page.text)
    && !/<\w/.test(page.text) && !/document\.title|color: red|Overview/.test(page.text), page.text);
  const table = await call("read_page", { path: "/components/button" });
  ok("a table row reads as its cells joined", /variant \| primary, secondary/.test(table.text), table.text);
  const part = await call("read_page", { path: "/foundations", offset: 10 });
  ok("read_page reads from an offset", part.offset === 10 && part.text === page.text.slice(10) && part.more === false);
  const missing = await raw("read_page", { path: "/nowhere" });
  ok("a page the site does not have is an error naming it", missing.isError && /\/nowhere answered 404/.test(missing.data.error));
} finally {
  await c.close();
}

// on this machine the project is known by its label: a service on DOCS_URL's port answering for another project (a
// drawing run's, one started by hand) is passed over, and the front door's /open/<label> says where the project's is
{
  const listen = (fn) => new Promise((r) => { const s = http.createServer(fn); s.listen(0, "127.0.0.1", () => r(s)); });
  const wrong = await listen((q, res) => res.end(q.url === "/alive" ? '{"label":"other"}' : '{}'));
  let opened = null;
  const door = await listen((q, res) => { opened = q.url; res.writeHead(302, { Location: `${site.url}/` }); res.end(); });
  const c2 = new Client({ name: "system-mcp-test-2", version: "0" });
  await c2.connect(new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL("./server.mjs", import.meta.url))], env: { ...process.env, DOCS_URL: `http://localhost:${wrong.address().port}`, DOCS_PROJECT: "proj-a", DOCS_DOOR: `http://127.0.0.1:${door.address().port}` }, stderr: "ignore" }));
  try {
    const r = await c2.callTool({ name: "list_pages", arguments: {} });
    const data = JSON.parse(r.content[0].text);
    ok("another project's service on DOCS_URL's port is passed over, and the project's own read through the front door", !r.isError && data.count > 0 && opened === "/open/proj-a?to=", `${opened} ${r.content[0].text.slice(0, 200)}`);
  } finally { await c2.close(); wrong.close(); door.close(); }
  // the front door refusing to start it: its reason said, not a bare "not running"
  const refusing = await listen((q, res) => { res.writeHead(502, { "Content-Type": "application/json" }); res.end('{"error":"a service (pid 4242) serves proj-a\'s records on port 9 and does not say it is proj-a\'s"}'); });
  const wrong2 = await listen((q, res) => res.end(q.url === "/alive" ? '{"ok":true,"label":"other"}' : '{}'));
  const c3 = new Client({ name: "system-mcp-test-3", version: "0" });
  await c3.connect(new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL("./server.mjs", import.meta.url))], env: { ...process.env, DOCS_URL: `http://127.0.0.1:${wrong2.address().port}`, DOCS_PROJECT: "proj-a", DOCS_DOOR: `http://127.0.0.1:${refusing.address().port}` }, stderr: "ignore" }));
  try {
    const r = await c3.callTool({ name: "overview", arguments: {} }).catch((e) => ({ isError: true, content: [{ text: JSON.stringify({ error: e.message }) }] }));
    ok("the front door's refusal is said with its reason", r.isError && /proj-a's dashboard did not start: a service \(pid 4242\)/.test(r.content[0].text), r.content[0].text.slice(0, 300));
  } finally { await c3.close(); wrong2.close(); refusing.close(); }
}
site.close();
console.log(`${n}/${n} passed`);
