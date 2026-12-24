#!/usr/bin/env node
// tools/system-mcp/server.mjs over a committed fixture site (fixtures/site: the
// API files the docs site writes, and four pages): every tool called as a
// client would, each answer held to what the fixture says. Run by bin/check
// always, so the server is tested where no project has a built site (CI).
// Without its packages it says so and exits 77, a skip.
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { existsSync, readFileSync, mkdirSync, mkdtempSync, cpSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";
import { serveFolder } from "./serve-folder.mjs";
import { spawnSync } from "node:child_process";
import http from "node:http";

if (!existsSync(new URL("./node_modules/@modelcontextprotocol/sdk", import.meta.url))) {
  console.log("skip: the system MCP's packages are not installed: run (cd tools/system-mcp && pnpm install --frozen-lockfile)");
  process.exit(77);
}
const { Client } = await import("@modelcontextprotocol/sdk/client/index.js");
const { StdioClientTransport } = await import("@modelcontextprotocol/sdk/client/stdio.js");

// (what this shell sets for a server of its own never reaches the ones under test)
const { DOCS_URL: _url, DOCS_DIR: _dir, DOCS_PROJECT: _project, ...ENV } = process.env;
let n = 0, sem0 = null; // an alias as answered where no collection is recorded
const ok = (name, cond, why = "") => { n++; assert.ok(cond, `${name}${why ? `\n${why}` : ""}`); console.log("ok", name); };
const site = await serveFolder(fileURLToPath(new URL("./fixtures/site", import.meta.url)));
const c = new Client({ name: "system-mcp-test", version: "0" });
await c.connect(new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL("./server.mjs", import.meta.url))], env: { ...ENV, DOCS_URL: site.url }, stderr: "ignore" }));
const raw = async (name, args = {}) => { const r = await c.callTool({ name, arguments: args }); return { isError: !!r.isError, data: JSON.parse(r.content[0].text) }; };
const call = async (name, args) => (await raw(name, args)).data;
// a page elsewhere that points its own name here (DNS rebinding) reads nothing
const status = (host) => new Promise((done) => { const u = new URL(site.url); (http.get({ host: u.hostname, port: u.port, path: "/", headers: { host } }, (r) => { r.resume(); done(r.statusCode); })).on("error", () => done(0)); });
ok("the fixture site serves only this machine's own names", await status("evil.example:80") === 421 && await status(new URL(site.url).host) !== 421);

// the same site from a folder: DOCS_DIR reads it from disk, with no port and no site running (report 7b8b7566)
{
  const from = async (dir, fn) => {
    const cl = new Client({ name: "system-mcp-test-dir", version: "0" });
    await cl.connect(new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL("./server.mjs", import.meta.url))], env: { ...ENV, DOCS_DIR: dir }, stderr: "ignore" }));
    try { return await fn(async (name, args = {}) => { const r = await cl.callTool({ name, arguments: args }); return { isError: !!r.isError, data: JSON.parse(r.content[0].text) }; }, cl); } finally { await cl.close(); }
  };
  const fixture = fileURLToPath(new URL("./fixtures/site", import.meta.url));
  const CALLS = [["overview"], ["search", { query: "brand" }], ["get_component", { name: "Button" }], ["get_contract", { name: "button" }], ["validate", { code: '<Button variant="tertiary" />' }], ["get_tokens", { collection: "semantic" }],
    ["get_changes", { limit: 5 }], ["get_audit", { runs: 1 }], ["get_screen_recipe"], ["get_project_knowledge"], ["list_pages"], ["read_page", { path: "/components/button" }]];
  const over = async (tool) => { const all = []; for (const [name, args] of CALLS) all.push([name, await tool(name, args)]); return all; };
  const c4 = new Client({ name: "system-mcp-test-url", version: "0" });
  await c4.connect(new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL("./server.mjs", import.meta.url))], env: { ...ENV, DOCS_URL: site.url }, stderr: "ignore" }));
  let served; try { served = await over(async (name, args = {}) => { const r = await c4.callTool({ name, arguments: args }); return { isError: !!r.isError, data: JSON.parse(r.content[0].text) }; }); } finally { await c4.close(); }
  const read = await from(fixture, over).catch((e) => [["start", { isError: true, data: e.message }]]);
  const differ = read.filter(([, r], i) => r.isError || JSON.stringify(r) !== JSON.stringify(served[i][1])).map(([name]) => name);
  ok("a site read from a folder answers every tool as the served one does", read.length === 12 && !differ.length, differ.join());
  await from(fixture, async (tool, cl) => {
    ok("the server says its package's version", cl.getServerVersion().version === JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")).version && !!cl.getServerVersion().version);
    const gone = await tool("read_page", { path: "/nowhere" });
    ok("a page that is not in the folder is an error naming its path", gone.isError && gone.data.error.startsWith("/nowhere is not in "), gone.data.error);
  });
  for (const [what, set] of [["neither", {}], ["both", { DOCS_URL: site.url, DOCS_DIR: fixture }]]) {
    const r = spawnSync(process.execPath, [fileURLToPath(new URL("./server.mjs", import.meta.url))], { env: { ...ENV, ...set }, encoding: "utf8", input: "", timeout: 20000 });
    ok(`DOCS_URL and DOCS_DIR, ${what} set, is an error saying so`, r.status === 2 && /exactly one of DOCS_URL/.test(r.stderr) && r.stderr.includes(what), r.stderr);
  }
  const root = mkdtempSync(join(tmpdir(), "mcp-dir-"));
  try {
    // a copy without the site's HTML: its api/ and its pages' Markdown
    const dir = join(root, "copy"), put = (f, text) => { mkdirSync(join(dir, f, ".."), { recursive: true }); writeFileSync(join(dir, f), text); };
    cpSync(join(fixture, "api"), join(dir, "api"), { recursive: true });
    const part = join(root, "part");
    cpSync(join(dir, "api"), join(part, "api"), { recursive: true });
    writeFileSync(join(part, "index.html"), `<title>Home</title><main><a href="/gone">Gone</a>${Array.from({ length: 601 }, (_, i) => `<a href="/p${i}">p</a>`).join("")}</main>`);
    for (let i = 0; i < 601; i++) { mkdirSync(join(part, `p${i}`)); writeFileSync(join(part, `p${i}`, "index.html"), "<title>p</title>"); }
    writeFileSync(join(part, "llms.txt"), "# P\n"); writeFileSync(join(part, "index.md"), "# P\n");
    const pagesOf = join(part, "api/index.json"), named = JSON.parse(readFileSync(pagesOf, "utf8")); named.components[1].title = "Text input"; named.components[1].sets[0].name = "Date field"; writeFileSync(pagesOf, JSON.stringify(named));
    const served = await serveFolder(part), type = (await fetch(`${served.url}/index.md`)).headers.get("content-type"); served.close();
    ok("a served folder sends Markdown as Markdown in UTF-8", type === "text/markdown; charset=utf-8", type);
    await from(part, async (tool) => {
      const [found, bySet, page] = [await tool("search", { query: "TextInput" }), await tool("search", { query: "DateField" }), await tool("get_component", { name: "TextInput" })];
      ok("a component asked for by the name code writes is found by search and by name", found.data.components.map((p) => p.slug).join() === "chip" && bySet.data.components.map((p) => p.slug).join() === "chip" && !page.isError && page.data.slug === "chip", JSON.stringify([found.data.components, page.data.error]));
      const { data } = await tool("list_pages");
      ok("a list of pages names the ones it could not read and counts the ones past its end", data.count === 600 && data.unread.length === 1 && data.unread[0].startsWith("/gone: ") && data.more.startsWith("2 more linked pages"), JSON.stringify({ ...data, pages: 0 }));
    });
    await from(dir, async (tool) => {
      const none = await tool("list_pages");
      ok("a folder with api/ alone answers from it, and says it holds no pages", !(await tool("overview")).isError && none.isError && /holds no pages/.test(none.data.error), JSON.stringify(none));
    });
    put("index.md", "# Project A\n"); put("components/button/index.md", "# Button\n\nStarts an action.\n");
    writeFileSync(join(root, "secret.json"), '{"secret":1}'); writeFileSync(join(root, "secret.md"), "secret"); symlinkSync(join(root, "secret.md"), join(dir, "linked.md"));
    put("100%/index.md", "# All of it\n"); put("notes.md", "a note");
    await from(dir, async (tool) => {
      const { data } = await tool("list_pages"), full = data.pages.find((p) => p.title === "All of it");
      ok("a folder named with a percent sign is listed and read by its listed path, and a Markdown file that is no page is named", full?.path === "/100%25" && (await tool("read_page", { path: full.path })).data.text === "# All of it" && data.unread.some((u) => u.startsWith("/notes.md: ")), JSON.stringify(data));
    });
    rmSync(join(dir, "100%"), { recursive: true });
    await from(dir, async (tool) => {
      ok("a folder with the pages' Markdown and no HTML lists and reads them",
        JSON.stringify((await tool("list_pages")).data.pages) === JSON.stringify([{ path: "/components/button", title: "Button" }, { path: "/", title: "Project A" }])
        && (await tool("read_page", { path: "/components/button/" })).data.text === "# Button\n\nStarts an action.", JSON.stringify((await tool("list_pages")).data));
      const outside = [];
      for (const p of ["/../secret.md", "/..%2fsecret.md", "/%2e%2e%2fsecret.md", "/api/..%2f..%2fsecret.json", "/linked.md"]) outside.push(await tool("read_page", { path: p }));
      ok("no path reads outside the folder: up, encoded, or by a link that leads out", outside.every((r) => r.isError && !/"secret"|^secret$/.test(JSON.stringify(r.data.text ?? ""))), JSON.stringify(outside));
    });
  } finally { rmSync(root, { recursive: true, force: true }); }
}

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
      await c2.connect(new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL("./server.mjs", import.meta.url))], env: { ...ENV, DOCS_URL: site2.url }, stderr: "ignore" }));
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
      await c2.connect(new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL("./server.mjs", import.meta.url))], env: { ...ENV, DOCS_URL: site2.url }, stderr: "ignore" }));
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

  const held = await Promise.all([["Button"], ["nope"], []].map(([component]) => call("validate", { code: "<p/>", component })));
  ok("validate says whose contract the props were held to, or why none", held.map((r) => r.props).join("|") === `held to button's contract|not checked: No component matches "nope"|not checked: no component named`, JSON.stringify(held));

  const all = await call("get_tokens", {});
  const sem = await call("get_tokens", { collection: "semantic", query: "brand" });
  ok("get_tokens lists collections, then one collection's variables per mode with alias and description",
    all.collections[0].name === "Semantic" && all.collections[0].count === 2 && all.textStyles[0] === "Body/Medium"
    && sem.collection === "Semantic" && Object.keys(sem.variables).length === 1
    && sem.variables["Color/Background/Brand/primary"].Light.alias === "Red/600" && sem.variables["Color/Background/Brand/primary"].Dark === "#ff4d5e"
    && /primary action/.test(sem.variables["Color/Background/Brand/primary"].description));
  sem0 = sem.variables["Color/Background/Brand/primary"].Light;
  ok("an unknown collection says so and lists the real ones", (await call("get_tokens", { collection: "Spacing" })).collections.join() === "Semantic");

  const log = await call("get_changes", { limit: 5 });
  const own = await call("get_changes", { component: "button", since: "2026-10-15" });
  ok("get_changes is newest first, graded changes kept; a component's own log filters by date",
    log.total === 2 && log.entries[0].at.startsWith("2026-10-30") && log.entries[0].changes[0].what === "padding" && log.entries[1].tokens.added === 2
    && own.total === 1 && own.entries[0].lines[0] === "padding: 8 → 12");

  const cut = await call("get_changes", { limit: 1 });
  ok("a list cut short says how many there are", cut.entries.length === 1 && cut.total === 2 && cut.entries[0].graded === cut.entries[0].changes.length && all.collections[0].count === 2 && sem.total === 1 && hits.found.tokens === 1 && hits.found.styles === 0, JSON.stringify([cut, sem.total, hits.found]));

  const audit = await call("get_audit", { runs: 1 });
  const closed = await call("get_audit", { component: "chip", include_closed: true });
  ok("get_audit gives open rows by default, a component's rows and scores, and the runs asked for",
    audit.total === 1 && audit.rows[0].key === "button|binding" && audit.runs.length === 1 && audit.scores.length === 1
    && closed.total === 1 && closed.rows[0].key === "chip|naming" && closed.scores.length === 0);

  const pages = await call("list_pages", {});
  ok("list_pages gives each page llms.txt lists or a link reaches, no API file or asset",
    JSON.stringify(pages.pages.map((p) => p.path).sort()) === JSON.stringify(["/", "/changes", "/components/button", "/foundations", "/foundations/paints"])
    && pages.pages.find((p) => p.path === "/components/button").title === "Button & its sets", JSON.stringify(pages));
  ok("list_pages filters by path or title", (await call("list_pages", { filter: "found" })).count === 2);

  const page = await call("read_page", { path: "/foundations/" });
  ok("read_page reads a page's main content as text: headings marked, list items, no markup, script or style",
    page.path === "/foundations" && /# Foundations/.test(page.text) && /## Colour/.test(page.text) && /- Color\/Text\/Neutral\/primary/.test(page.text)
    && !/<\w/.test(page.text) && !/document\.title|color: red|Overview/.test(page.text), page.text);
  const table = await call("read_page", { path: "/components/button" });
  ok("a table row reads as its cells joined", /variant \| primary, secondary/.test(table.text), table.text);
  ok("a table reads as a Markdown table, a table inside a cell on that cell's line, and a link keeps its target",
    table.text.includes("| Property | Values | Notes |\n| --- | --- | --- |\n| variant | primary, secondary | was a \\| b |\n| size | sm, lg | Before, After; sm, md |")
    && table.text.includes("See [Foundations \\[colour\\]](/foundations#a%28b%29) for a > b."), table.text);
  const part = await call("read_page", { path: "/foundations", offset: 10 });
  ok("read_page reads from an offset", part.offset === 10 && part.text === page.text.slice(10) && part.more === false);
  const linked = await Promise.all(["/foundations/index.md", "/foundations/index.html", "/index.md", "/foundations/index.md#colour"].map((path) => call("read_page", { path })));
  ok("read_page takes a page's Markdown address, as llms.txt links it, for the page", linked[0].path === "/foundations" && linked[0].text === page.text && linked[1].text === page.text && linked[2].path === "/" && linked[3].text === page.text, JSON.stringify(linked.map((l) => l.path)));
  const { textOf } = await import("./page-text.mjs");
  const from = Date.now(), many = 200000;
  const long = textOf(`<main><pre>${" ".repeat(many)}x${" ".repeat(many)}</pre><table><tr><th>a</th></tr><tr><td>x${"<br>".repeat(many)}y${"<br>".repeat(many)}</td></tr></table></main>`);
  ok("a long run of spaces or of line breaks is read in a time that grows with its length", long.includes("| x; y |") && Date.now() - from < 4000, `${Date.now() - from} ms`);
  const drawn = textOf(`<main><p>Use <code>&lt;button&gt;</code> or <code>a \`b\`</code>, <a href="/x"><code>row[0]</code> [1]</a>.</p>
<ul><li>One<ol><li>First</li><li>Second<ul><li>Deep</li></ul></li></ol></li><li>Two</li></ul><img src="/a.png" alt="Button, pressed"><img src="/b.png" alt="">
<pre class="x"><code><span>&lt;b&gt;</span>\n  two  spaces</code></pre><table><tr><th>Code</th></tr><tr><td><pre><code>a |\n  b</code></pre></td></tr></table></main>`);
  ok("a page's code, nested lists and images keep what they say", drawn === "Use `<button>` or `` a `b` ``, [`row[0]` \\[1\\]](/x).\n\n- One\n  1. First\n  2. Second\n     - Deep\n\n- Two\n\nButton, pressed\n\n```\n<b>\n  two  spaces\n```\n\n| Code |\n| --- |\n| `a \\| b` |", JSON.stringify(drawn));
  const shown = textOf(`<main><ul><li>
<div><p>Boxed</p></div></li><li><ul><li>Inner</li></ul></li></ul><table><tr><th>Values</th></tr><tr><td><ul class="pills"><li>Large</li> <li>Extra small</li></ul></td></tr></table><div class="empty" data-filter-empty hidden><h2>Nothing matches</h2></div></main>`);
  ok("a list in a table cell keeps its values apart, an item stands on its marker, and a hidden no-match box is not printed", shown.startsWith("- Boxed\n") && shown.includes("\n  - Inner") && shown.includes("| Large, Extra small |") && !/Nothing/.test(shown), JSON.stringify(shown));
  const kept = textOf(`<main><p><a href="/a">A</a><a href="/b">B</a></p><ul><li><pre><code>one\n\ntwo</code></pre></li></ul><table><tr><th>Notes</th></tr><tr><td><p>Small.</p><p>Large</p><div>Wide<br>Tall</div></td></tr></table></main>`);
  ok("links side by side, code that opens an item and the blocks of one cell each keep apart", kept === "[A](/a) [B](/b)\n\n- ```\n  one\n\n  two\n  ```\n\n| Notes |\n| --- |\n| Small. Large; Wide; Tall |", JSON.stringify(kept));
  const inside = textOf(`<main><p><a href="/x"><pre>code</pre></a></p><ul><li><p>Run</p><pre>one\ntwo</pre><pre>three</pre></li><li>Next</li></ul></main>`);
  ok("code inside a link is its label, and an item's later code stays in the item", inside === "[`code`](/x)\n\n- Run\n\n  ```\n  one\n  two\n  ```\n\n  ```\n  three\n  ```\n\n- Next", JSON.stringify(inside));
  const cells = textOf(`<main><table><tr><th>N</th></tr><tr><td><ul><li><p>A</p></li><li><p>B</p></li></ul></td></tr><tr><td><p>a &gt;</p><p>b</p></td></tr></table></main>`);
  ok("boxed items of a cell's list keep one comma, and an escaped sign ends no sentence", cells.includes("| A, B |") && cells.includes("| a >; b |"), JSON.stringify(cells));
  const missing = await raw("read_page", { path: "/nowhere" });
  ok("a page the site does not have is an error naming it", missing.isError && /\/nowhere answered 404/.test(missing.data.error));
} finally {
  await c.close();
}

// a variable only a later mode holds, and an alias's collection where the snapshot records it
{
  const dir = mkdtempSync(join(tmpdir(), "mcp-site-"));
  let site2 = null, c2 = null;
  try {
    cpSync(fileURLToPath(new URL("./fixtures/site", import.meta.url)), dir, { recursive: true });
    const edit = (file, fn) => { const at = join(dir, "api", file), x = JSON.parse(readFileSync(at, "utf8")); fn(x); writeFileSync(at, JSON.stringify(x)); };
    edit("tokens.json", (x) => { const c = x.collections.Semantic; c.values.Dark["Color/Only/dark"] = "#010203"; c.alias.Dark = { "Color/Text/Neutral/primary": "Grey/50" };
      c.aliasTo = { Light: { "Color/Background/Brand/primary": { id: "1:1", collection: "Ramp", collectionId: "c1" } }, Dark: { "Color/Text/Neutral/primary": { id: "1:2", collection: null, collectionId: "c2" } } }; });
    site2 = await serveFolder(dir);
    c2 = new Client({ name: "system-mcp-test", version: "0" });
    await c2.connect(new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL("./server.mjs", import.meta.url))], env: { ...process.env, DOCS_URL: site2.url }, stderr: "ignore" }));
    const ask = async (name, args) => { const r = await c2.callTool({ name, arguments: args }); return { isError: !!r.isError, data: JSON.parse(r.content[0].text) }; };
    const v = (await ask("get_tokens", { collection: "Semantic" })).data.variables;
    ok("a variable only a later mode holds is listed, and found by search", v["Color/Only/dark"]?.Dark === "#010203" && v["Color/Only/dark"].Light === null && (await ask("search", { query: "only/dark" })).data.tokens.length === 1, JSON.stringify(v));
    ok("an alias answers the collection it leads into, by its name, else its id; none where none is recorded",
      v["Color/Background/Brand/primary"].Light.collection === "Ramp" && v["Color/Background/Brand/primary"].Light.value === null && /whose collection \(Ramp\) this snapshot holds no entry of/.test(v["Color/Background/Brand/primary"].Light.unread) && v["Color/Text/Neutral/primary"].Dark.collection === "c2" && !("collection" in sem0));
    const held = (await ask("validate", { code: "a { color: #123456; }" })).data;
    ok("validate says how many of the colours it holds a raw one to it could not read, and that the library needs a new snapshot", /^raw colours not held to every token: 1 of \d+ colour values.*needs a new snapshot/.test(held.colours), JSON.stringify(held));
    edit("tokens.json", (x) => { x.collections.Ramp = { id: "c1", modes: ["Light", "Dark"], defaultMode: "Dark", values: { Light: { "Blue/500": "#0000ff" }, Dark: { "Blue/500": "#0000aa" } }, alias: {}, aliasTo: {} }; x.collections.Semantic.alias.Light["Color/Background/Brand/primary"] = "Blue/500"; });
    const c3 = new Client({ name: "system-mcp-test-3", version: "0" });
    try {
      await c3.connect(new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL("./server.mjs", import.meta.url))], env: { ...process.env, DOCS_URL: site2.url }, stderr: "ignore" }));
      const led = JSON.parse((await c3.callTool({ name: "get_tokens", arguments: { collection: "Semantic" } })).content[0].text).variables["Color/Background/Brand/primary"].Light;
      ok("an alias's value is the one where it leads, in the mode asked where the two collections share an axis, never the one stored beside it", led.value === "#0000ff" && !("unread" in led), JSON.stringify(led));
    } finally { await c3.close(); }
  } finally { if (c2) await c2.close(); if (site2) site2.close(); rmSync(dir, { recursive: true, force: true }); }
}

// on this machine the project is known by its label: a service on DOCS_URL's port answering for another project (a
// drawing run's, one started by hand) is passed over, and the front door's /open/<label> says where the project's is
{
  const listen = (fn) => new Promise((r) => { const s = http.createServer(fn); s.listen(0, "127.0.0.1", () => r(s)); });
  const wrong = await listen((q, res) => res.end(q.url === "/alive" ? '{"label":"other"}' : '{}'));
  let opened = null;
  const door = await listen((q, res) => { opened = q.url; res.writeHead(302, { Location: `${site.url}/` }); res.end(); });
  const c2 = new Client({ name: "system-mcp-test-2", version: "0" });
  await c2.connect(new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL("./server.mjs", import.meta.url))], env: { ...ENV, DOCS_URL: `http://localhost:${wrong.address().port}`, DOCS_PROJECT: "proj-a", DOCS_DOOR: `http://127.0.0.1:${door.address().port}` }, stderr: "ignore" }));
  try {
    const r = await c2.callTool({ name: "list_pages", arguments: {} });
    const data = JSON.parse(r.content[0].text);
    ok("another project's service on DOCS_URL's port is passed over, and the project's own read through the front door", !r.isError && data.count > 0 && opened === "/open/proj-a?to=", `${opened} ${r.content[0].text.slice(0, 200)}`);
  } finally { await c2.close(); wrong.close(); door.close(); }
  // the front door refusing to start it: its reason said, not a bare "not running"
  const refusing = await listen((q, res) => { res.writeHead(502, { "Content-Type": "application/json" }); res.end('{"error":"a service (pid 4242) serves proj-a\'s records on port 9 and does not say it is proj-a\'s"}'); });
  const wrong2 = await listen((q, res) => res.end(q.url === "/alive" ? '{"ok":true,"label":"other"}' : '{}'));
  const c3 = new Client({ name: "system-mcp-test-3", version: "0" });
  await c3.connect(new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL("./server.mjs", import.meta.url))], env: { ...ENV, DOCS_URL: `http://127.0.0.1:${wrong2.address().port}`, DOCS_PROJECT: "proj-a", DOCS_DOOR: `http://127.0.0.1:${refusing.address().port}` }, stderr: "ignore" }));
  try {
    const r = await c3.callTool({ name: "overview", arguments: {} }).catch((e) => ({ isError: true, content: [{ text: JSON.stringify({ error: e.message }) }] }));
    ok("the front door's refusal is said with its reason", r.isError && /proj-a's dashboard did not start: a service \(pid 4242\)/.test(r.content[0].text), r.content[0].text.slice(0, 300));
  } finally { await c3.close(); wrong2.close(); refusing.close(); }
}
site.close();
console.log(`${n}/${n} passed`);
