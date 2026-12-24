// Starts the server against one docs site and calls every tool, the way the
// Claude app would. Fails on an error, an empty answer, or a missing tool.
//   node smoke.mjs http://localhost:9232
//   node smoke.mjs <a built site folder>     served here on a free port, then read from disk as DOCS_DIR (how bin/check runs it)
// Without its packages (pnpm install in tools/system-mcp) it says so and exits 77, a skip.
// test-server.mjs holds each tool's exact answers over a committed fixture site.
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { serveFolder } from "./serve-folder.mjs";

if (!existsSync(new URL("./node_modules/@modelcontextprotocol/sdk", import.meta.url))) {
  console.log("skip: the system MCP's packages are not installed: run (cd tools/system-mcp && pnpm install --frozen-lockfile)");
  process.exit(77);
}
const { Client } = await import("@modelcontextprotocol/sdk/client/index.js");
const { StdioClientTransport } = await import("@modelcontextprotocol/sdk/client/stdio.js");

const arg = process.argv[2];
if (!arg) { console.error("usage: node smoke.mjs <docs site URL | built site folder>"); process.exit(2); }
let ways = [{ DOCS_URL: arg }], site = null;
if (!/^https?:/.test(arg)) {
  // a folder: served as the dashboard service serves it, a folder as its index, never a path outside it
  const root = resolve(arg);
  if (!existsSync(join(root, "api", "index.json"))) { console.error(`fail — system-mcp: ${root} is not a built site with its API (no api/index.json)`); process.exit(1); }
  site = await serveFolder(root);
  ways = [{ DOCS_URL: site.url }, { DOCS_DIR: root }];
}
const { DOCS_URL: _url, DOCS_DIR: _dir, ...env } = process.env;
let failed = false;
for (const way of ways) {
  const c = new Client({ name: "system-mcp-test", version: "0" });
  await c.connect(new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL("./server.mjs", import.meta.url))], env: { ...env, ...way } }));

  const fails = [];
  const names = (await c.listTools()).tools.map((t) => t.name);
  for (const want of ["overview", "search", "get_component", "get_contract", "validate", "get_tokens", "get_changes", "get_audit", "get_screen_recipe", "get_project_knowledge", "list_pages", "read_page"])
    if (!names.includes(want)) fails.push("missing tool " + want);

  const call = async (name, args) => {
    const r = await c.callTool({ name, arguments: args });
    const data = JSON.parse(r.content[0].text);
    if (r.isError || (data && data.error)) fails.push(`${name} ${JSON.stringify(args)}: ${(data && data.error) || r.content[0].text}`);
    return data;
  };
  const over = await call("overview", {});
  if (!over || over.error) { console.error("fail — system-mcp: " + fails.join("; ")); await c.close(); failed = true; continue; }
  // a site built before the route answers with a note; one built with it holds the three parts
  const know = await call("get_project_knowledge", {});
  if (!know.note && !(Array.isArray(know.decisions) && Array.isArray(know.guidance) && "product" in know)) fails.push("get_project_knowledge answered neither a note nor its three parts");
  const first = over.components[0];
  if (!first) fails.push("overview lists no components");
  else {
    const page = await call("get_component", { name: first.title });
    if (page.slug !== first.slug) fails.push(`get_component "${first.title}" returned ${page.slug}`);
    const hits = await call("search", { query: first.title.toLowerCase() });
    if (!hits.components.some((h) => h.slug === first.slug)) fails.push(`search "${first.title}" missed it`);
    await call("get_changes", { component: first.slug, limit: 3 });
    await call("get_audit", { component: first.slug, runs: 1 });
  }
  const tokens = await call("get_tokens", {});
  if (tokens.collections.length) await call("get_tokens", { collection: tokens.collections[0].name });
  await call("get_changes", { limit: 2 });
  // the screen recipe: a site built before it answers with a note, never an error; one that read screens and found no shell fails
  const rec = await call("get_screen_recipe", {});
  if (rec.screens && !(rec.shells && rec.shells.length)) fails.push("get_screen_recipe: screens read but no shell");
  // Every page the site links to is listed, and a page reads as text.
  const listed = await call("list_pages", {});
  if (!listed.pages || listed.pages.length < over.components.length) fails.push(`list_pages found ${listed.pages ? listed.pages.length : 0} pages, fewer than the ${over.components.length} component pages`);
  for (const want of ["/foundations", "/changes"]) if (!listed.pages.some((p) => p.path.startsWith(want))) fails.push("list_pages missed " + want);
  const page = await call("read_page", { path: listed.pages.find((p) => p.path.startsWith("/foundations")).path });
  if (!page.text || page.text.length < 200 || /<\w+[^>]*>/.test(page.text)) fails.push("read_page returned no readable text for " + page.path);
  const miss = await c.callTool({ name: "get_component", arguments: { name: "no-such-component-xyz" } });
  if (!JSON.parse(miss.content[0].text).error) fails.push("an unknown component did not say so");
  await c.close();
  if (fails.length) { console.error(`fail — system-mcp (${Object.keys(way)[0]}):\n  ${fails.join("\n  ")}`); failed = true; }
  else console.log(`pass — system-mcp (${Object.keys(way)[0]}): ${names.length} tools against ${over.project.name}, ${over.components.length} components`);
}
if (site) site.close();
process.exit(failed ? 1 : 0);
