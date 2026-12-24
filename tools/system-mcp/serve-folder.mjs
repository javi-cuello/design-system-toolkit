// A built site folder read as the dashboard service serves it: a folder as its
// index, never a path outside it. server.mjs reads a DOCS_DIR with `fileIn`;
// smoke.mjs and tools/skill-evals serve a site on a free port with
// `serveFolder`, and test-server.mjs the committed fixture.
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { join, resolve, sep } from "node:path";

/**
 * The file a URL path names inside a folder, or null: nothing there, or outside it (by `..`, encoded or not, or by a
 * link that leads out). Throws a URIError on a path that is not valid percent-encoding.
 */
export function fileIn(folder, path) {
  const root = resolve(folder);
  let f = resolve(root, "." + decodeURIComponent(new URL(path, "http://x").pathname));
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, "index.html");
  if (!existsSync(f) || !statSync(f).isFile()) return null;
  return realpathSync(f).startsWith(realpathSync(root) + sep) ? f : null;
}

export async function serveFolder(folder) {
  const site = createServer((req, res) => {
    // only this machine's own names: a page elsewhere that points its name here (DNS rebinding) reads nothing
    if (!/^(127\.0\.0\.1|localhost):\d+$/.test(req.headers.host || "")) { res.writeHead(421); return res.end(); }
    let f; try { f = fileIn(folder, req.url); } catch { res.writeHead(400); return res.end(); }
    if (!f) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": f.endsWith(".json") ? "application/json" : f.endsWith(".html") ? "text/html; charset=utf-8" : f.endsWith(".md") ? "text/markdown; charset=utf-8" : f.endsWith(".txt") ? "text/plain; charset=utf-8" : "application/octet-stream" });
    res.end(readFileSync(f));
  });
  await new Promise((r) => site.listen(0, "127.0.0.1", r));
  return { url: `http://127.0.0.1:${site.address().port}`, close: () => site.close() };
}
