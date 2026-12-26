// Executes scripts/conformance.mjs: a fresh scaffold is clean, P2's and P3's planted plugins raise what the cases
// say, and every plugin in the toolkit passes with no error.
// Run: node tests/test-conformance.mjs   (exits non-zero on failure)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { files, standardVersion } from "../scripts/scaffold.mjs";
import { checkPlugin, pluginsUnder, restyled, handBuilt, misComposed, GENERATORS, blankGenerated } from "../scripts/conformance.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url));

const SCRIPT = fileURLToPath(new URL("../scripts/conformance.mjs", import.meta.url));
const PLUGINS = fileURLToPath(new URL("../../../plugins", import.meta.url));
let n = 0;
const ok = (name, fn) => { try { fn(); } catch (e) { console.log(`FAIL ${name}`); throw e; } n++; console.log(`ok   ${name}`); };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "conformance-"));
const plant = (slug, edit = (f) => f) => {
  const out = edit(files({ slug, name: "Planted", purpose: "A planted plugin.", storage: "Nothing.", date: "2026-10-31", standard: standardVersion() }));
  const dir = path.join(tmp, slug);
  fs.mkdirSync(dir);
  for (const [f, t] of Object.entries(out)) if (t != null) fs.writeFileSync(path.join(dir, f), t);
  return dir;
};
const said = (found, re) => found.filter((x) => re.test(x.text));
const manifest = (out, fn) => { const m = JSON.parse(out["manifest.json"]); fn(m); out["manifest.json"] = JSON.stringify(m, null, 2); return out; };

try {
  ok("a fresh scaffold is conformant: nothing raised", () => assert.deepEqual(checkPlugin(plant("clean")), []));

  ok("P2: sync node calls are found by line, never fixed, and gate documentAccess (warned while it is absent)", () => {
    const dir = plant("selection-tools", (out) => {
      out["code.js"] = out["code.js"].replace("// @ts-check\n", "// @ts-check\nconst a = figma.getNodeById('1:2');\nconst s = figma.getStyleById('S:1');\nconst m = node.mainComponent;\n// figma.getNodeById( in a comment is not a call\nconst k = node.componentPropertyReferences.mainComponent;\n");
      return manifest(out, (m) => { delete m.documentAccess; });
    });
    const found = checkPlugin(dir);
    const sync = said(found, /sync API/);
    assert.equal(sync.length, 1); assert.match(sync[0].text, /code\.js:3, 4, 5:/); assert.match(sync[0].text, /BEFORE documentAccess/);
    assert.equal(sync[0].kind, "manual");
    assert.ok(said(found, /documentAccess must be/).length, "the missing documentAccess is raised as its own finding");
  });
  ok("P2, after: with dynamic-page, the same call is an error (it throws)", () => {
    const dir = plant("dirty-dynamic", (out) => { out["code.js"] = out["code.js"].replace("// @ts-check\n", "// @ts-check\nfigma.currentPage = page;\n"); return out; });
    const sync = said(checkPlugin(dir), /sync API/);
    assert.equal(sync.length, 1); assert.equal(sync[0].level, "error");
  });

  ok("P2, reviewed: a root walk is sync-unsafe only where the pages are not loaded first; a local named currentPage is no write", () => {
    const unloaded = plant("walk-unloaded", (out) => { out["code.js"] = out["code.js"].replace("// @ts-check\n", "// @ts-check\nconst all = figma.root.findAll(() => true);\n"); return out; });
    assert.equal(said(checkPlugin(unloaded), /sync API/)[0].level, "error");
    const loaded = plant("walk-loaded", (out) => { out["code.js"] = out["code.js"].replace("// @ts-check\n", "// @ts-check\nawait figma.loadAllPagesAsync();\nconst all = figma.root.findAll(() => true);\nconst currentPage = figma.currentPage;\n"); return out; });
    assert.deepEqual(said(checkPlugin(loaded), /sync API/), []);
  });

  ok("P2, generated: a sync call inside a generated block is its source's to answer for; the same call outside one is still found", () => {
    const dir = plant("generated-block", (out) => { out["code.js"] = out["code.js"].replace("// @ts-check\n", "// @ts-check\n/* audit-lite generated start */\nconst m = node.mainComponent;\n/* audit-lite generated end */\nconst n = other.mainComponent;\n"); return out; });
    const sync = said(checkPlugin(dir), /sync API/);
    assert.equal(sync.length, 1); assert.match(sync[0].text, /code\.js:6:/);
    const walk = plant("generated-loads", (out) => { out["code.js"] = out["code.js"].replace("// @ts-check\n", "// @ts-check\n/* audit-lite generated start */\nawait figma.loadAllPagesAsync();\n/* audit-lite generated end */\nconst all = figma.root.findAll(() => true);\n"); return out; });
    assert.match(said(checkPlugin(walk), /sync API/)[0].text, /code\.js:6:/, "a block's page load does not excuse the plugin's own root walk");
  });

  // Only a block a known generator writes is its source's: a hand-typed marker, or one whose start and end disagree, hides nothing.
  ok("P2, generated (refused): a marker no generator writes, or a start and end that disagree, hides no code", () => {
    const typed = plant("typed-marker", (out) => { out["code.js"] = out["code.js"].replace("// @ts-check\n", "// @ts-check\n/* handmade generated start */\nconst m = node.mainComponent;\n/* handmade generated end */\n"); return out; });
    assert.match(said(checkPlugin(typed), /sync API/)[0].text, /code\.js:4/, "a name GENERATORS does not list is the plugin's own code");
    const mixed = plant("mixed-marker", (out) => { out["code.js"] = out["code.js"].replace("// @ts-check\n", "// @ts-check\n/* audit-lite generated start */\nconst m = node.mainComponent;\n/* adoption-score generated end */\n"); return out; });
    assert.match(said(checkPlugin(mixed), /sync API/)[0].text, /code\.js:4/, "a start and an end of two generators are no block");
  });
  ok("every generator conformance knows is run with --check by standards/tests/check.sh", () => {
    const sh = fs.readFileSync(path.join(HERE, "..", "..", "..", "standards", "tests", "check.sh"), "utf8");
    for (const [name, script] of Object.entries(GENERATORS)) assert.ok(new RegExp("node " + script.replace(/[.]/g, "\\.") + " --check").test(sh), name + ": check.sh never runs " + script + " --check");
    assert.equal(blankGenerated("/* figui3 generated start */\nx\n/* figui3 generated end */"), "\n\n");
    assert.equal(blankGenerated("/* audit-lite generated start */\n/* mode-slug generated start */\n/* mode-slug generated end */\nx\n/* audit-lite generated end */y"), "\n\n\n\ny", "a block holding another ends at its own end");
  });
  const codeOf = (slug, js, more = (o) => o) => checkPlugin(plant(slug, (out) => { out["code.js"] = out["code.js"].replace("// @ts-check\n", "// @ts-check\n" + js + "\n"); return more(out); }));
  const unset = (out) => { out["code.js"] = out["code.js"].replace("        figma.skipInvisibleInstanceChildren = true;\n", ""); return out; };
  ok("§B 3: a find walk with skipInvisibleInstanceChildren never set is named by line; set, it is not, and a document loaded whole with nothing read from it is", () => {
    const slow = said(codeOf("walk-slow", "const t = figma.currentPage.findAllWithCriteria({ types: ['TEXT'] });\nconst a = [1].find((x) => x);", unset), /skipInvisibleInstanceChildren/);
    assert.equal(slow.length, 1); assert.match(slow[0].text, /code\.js:3 /); assert.equal(slow[0].level, "warn");
    assert.deepEqual(said(codeOf("walk-quick", "figma.skipInvisibleInstanceChildren = true;\nconst t = figma.currentPage.findAll(() => true);", unset), /skipInvisibleInstanceChildren/), []);
    assert.match(said(codeOf("loads-all", "figma.loadAllPagesAsync();"), /loads every page/)[0].text, /code\.js:3/);
    assert.deepEqual(said(codeOf("loads-and-reads", "figma.loadAllPagesAsync();\nconst p = figma.root.children;"), /loads every page/), []);
    assert.deepEqual(said(codeOf("loads-to-listen", "figma.loadAllPagesAsync();\nfigma.on('documentchange', () => {});"), /loads every page/), []);
  });
  ok("§B 5: a message written as an object with no type is named, from either side; one with a type, a spread or a name in its place is not", () => {
    const main = said(codeOf("typeless", "figma.ui.postMessage({ rows: [{ type: 'x' }], text: 'a, type: b' });\nfigma.ui.postMessage({ type: 'ok', f: (a) => { return { a }; } });\nfigma.ui.postMessage({ ...base });\nfigma.ui.postMessage(msg);\nfigma.ui.postMessage({ 'type': 'q' });\nconst type = 'a'; figma.ui.postMessage({ type, n: 1 });"), /no type/);
    assert.equal(main.length, 1); assert.match(main[0].text, /code\.js:3:/);
    const ui = said(checkPlugin(plant("typeless-ui", (out) => { out["ui.html"] = out["ui.html"].replace("</script>", "parent.postMessage({ pluginMessage: { go: 1 } }, '*');\nparent.postMessage({ pluginMessage: {\n  type: 'go' } }, '*');\n</script>"); return out; })), /no type/);
    assert.equal(ui.length, 1); assert.match(ui[0].text, /ui\.html:\d+:/);
  });
  ok("§B 7: a plugin with no window whose code never calls figma.closePlugin is an error; one that stays open for codegen is not", () => {
    const headless = (caps) => (out) => { out["ui.html"] = null; out["code.js"] = out["code.js"].replace(/figma\.closePlugin\(/g, "void ("); return manifest(out, (m) => { delete m.ui; if (caps) m.capabilities = caps; }); };
    assert.equal(said(checkPlugin(plant("never-closes", headless())), /never calls figma\.closePlugin/)[0].level, "error");
    assert.deepEqual(said(checkPlugin(plant("codegen", headless(["codegen"]))), /closePlugin/), []);
  });
  ok("§B 7: figma.closePlugin handed on uncalled closes the plugin too; asked for by typeof, or named in a comment, it does not", () => {
    const closes = (line, i) => said(checkPlugin(plant(`handed-${i}`, (out) => { out["ui.html"] = null; out["code.js"] = out["code.js"].replace(/figma\.closePlugin\(/g, "void (") + `\n${line}\n`; return manifest(out, (m) => { delete m.ui; }); })), /never calls figma\.closePlugin/).length === 0;
    assert.deepEqual(["main().finally(figma.closePlugin);", "const done = figma.closePlugin;", "const { notify, closePlugin } = figma;", "if (typeof figma.closePlugin === 'function') main();", "// figma.closePlugin"].map(closes), [true, true, true, false, false]);
  });
  ok("P3: a fetch under [\"none\"] is blocked, unpkg with no fallback and @latest are needs-decision", () => {
    const dir = plant("data-puller", (out) => {
      out["ui.html"] = out["ui.html"].replace("</script>", "fetch('https://api.example.com/x'); fetch('https://unpkg.com/lucide-static@latest/icons/a.svg');\n</script>");
      return out;
    });
    const found = checkPlugin(dir);
    assert.equal(said(found, /while allowedDomains is \["none"\]/)[0].level, "error");
    assert.equal(said(found, /unpkg\.com with no jsdelivr/)[0].kind, "needs-decision");
    assert.ok(said(found, /@latest/).length);
  });
  ok("P3, generated: a fetch inside a generated block is its source's; the same fetch outside one is still blocked", () => {
    const dir = plant("generated-fetch", (out) => { out["code.js"] = out["code.js"].replace("// @ts-check\n", "// @ts-check\n/* audit-lite generated start */\nfetch('http://localhost:9317');\n/* audit-lite generated end */\n"); return out; });
    assert.deepEqual(said(checkPlugin(dir), /allowedDomains/), []);
    const out_ = plant("own-fetch", (out) => { out["code.js"] = out["code.js"].replace("// @ts-check\n", "// @ts-check\n/* audit-lite generated start */\nconst x = 1;\n/* audit-lite generated end */\nfetch('http://localhost:9317');\n"); return out; });
    assert.match(said(checkPlugin(out_), /while allowedDomains is/)[0].text, /code\.js:6/);
  });
  ok("a local server in development, declared in devAllowedDomains, is not a blocked fetch", () => {
    const dir = plant("dev-server", (out) => {
      out["code.js"] = out["code.js"].replace("// @ts-check\n", "// @ts-check\nfetch('http://localhost:9000');\n");
      return manifest(out, (m) => { m.networkAccess.devAllowedDomains = ["http://localhost:9000"]; });
    });
    assert.deepEqual(said(checkPlugin(dir), /allowedDomains/), []);
  });
  ok("a gated API without its permission is an error, with its line; with it, nothing", () => {
    const edit = (out) => { out["code.js"] = out["code.js"].replace("// @ts-check\n", "// @ts-check\nconst me = figma.currentUser;\n"); return out; };
    const found = said(checkPlugin(plant("who-am-i", edit)), /permission/);
    assert.equal(found.length, 1); assert.match(found[0].text, /figma\.currentUser \(code\.js:3\) without the "currentuser"/); assert.equal(found[0].level, "error");
    assert.deepEqual(said(checkPlugin(plant("who-am-i-ok", (o) => manifest(edit(o), (m) => { m.permissions = ["currentuser"]; }))), /permission/), []);
  });
  ok("metadata: the header, the README and package.json agree, @ts-check is line 2, the stamp names a real version", () => {
    const dir = plant("drifted", (out) => {
      out["code.js"] = out["code.js"].replace(/v0\.1\.0 · skill-standard v[\d.]+/, "v0.2.0 · skill-standard v0.0.1").replace("// @ts-check\n", "\n// @ts-check\n");
      out["README.md"] = out["README.md"].replace("Data this plugin stores", "Storage") + "\n**Version 0.3.0**\n";
      return out;
    });
    const found = checkPlugin(dir).map((x) => x.text).join("\n");
    for (const re of [/code\.js header says v0\.2\.0, package\.json v0\.1\.0/, /README says v0\.3\.0/, /not on code\.js line 2/, /skill-standard v0\.0\.1, a version it never had/, /no "Data this plugin stores"/]) assert.match(found, re);
  });
  ok("a manifest that does not parse, or a ui.html it names and the folder lacks, is an error", () => {
    const bad = plant("bad-json", (out) => { out["manifest.json"] = "{ nope"; return out; });
    assert.match(checkPlugin(bad).find((x) => x.level === "error").text, /does not parse/);
    const noUi = plant("no-ui-file", (out) => { out["ui.html"] = null; return out; });
    assert.match(said(checkPlugin(noUi), /^ui names/)[0].text, /not in the folder/);
  });
  ok("a plugin with no UI (no ui.html, no `ui`) is not told it lacks one", () => {
    const dir = plant("headless", (out) => { out["ui.html"] = null; return manifest(out, (m) => { delete m.ui; }); });
    assert.deepEqual(checkPlugin(dir), []);
  });
  ok("a drifted ui-base block is named; an absent one is to be inlined", () => {
    const drift = plant("drift", (out) => { out["ui.html"] = out["ui.html"].replace(/(\/\* ui-base v\d+ start[^\n]*\n)/, "$1body { color: red; }\n"); return out; });
    assert.ok(said(checkPlugin(drift), /differs from the shared base/).length);
    const none = plant("no-base", (out) => { out["ui.html"] = out["ui.html"].replace(/\/\* ui-base v\d+ start[\s\S]*?\/\* ui-base v\d+ end \*\//, ""); return out; });
    assert.ok(said(checkPlugin(none), /no ui-base block/).length);
  });

  ok("§5a: a bespoke class that sizes a control must set height and box-sizing itself; a ui-base class, a state rule, a non-box input and a class that does not size are not it", () => {
    const dir = plant("bespoke", (out) => {
      out["ui.html"] = out["ui.html"]
        .replace("/* plugin-specific styles below */", `/* plugin-specific styles below */
.chip { padding: 0 8px; border: 1px solid var(--figma-color-border); }
.chip:hover { height: 20px; }
.half { height: 24px; font-size: 12px; }
.ok { height: 24px; box-sizing: border-box; padding: 0 6px; }
.spaced { margin-top: 8px; }
.chip-like { padding: 0 2px; }
.field { height: 28px; border: 0; }`)
        .replace('<fig-button id="run" size="large">Run</fig-button>', `<fig-button id="run" size="large">Run</fig-button>
  <button class="chip">A</button><button class="half">B</button><button class="ok">C</button>
  <button class="spaced">D</button><button class="secondary chip-like">E</button>
  <input type="checkbox" class="field">`);
      return out;
    });
    const found = said(checkPlugin(dir), /sizes a control/);
    assert.deepEqual(found.map((x) => x.text.split(" ")[0]), [".chip", ".half"], JSON.stringify(found));
    assert.match(found[0].text, /does not set height or box-sizing: border-box/);
    assert.match(found[1].text, /does not set box-sizing: border-box:/);
    assert.equal(found[0].sec, "5a"); assert.equal(found[0].level, "warn"); assert.equal(found[0].kind, "auto-fixable");
  });
  ok("§5a: the plugin's own rule on the tag (`#bar button`) sets the box as much as the class does", () => {
    const dir = plant("tag-rule", (out) => {
      out["ui.html"] = out["ui.html"]
        .replace("/* plugin-specific styles below */", "/* plugin-specific styles below */\n#bar button { height: 24px; box-sizing: border-box; }\n.tool { padding: 0 4px; }")
        .replace('<fig-button id="run" size="large">Run</fig-button>', '<fig-button id="run">Run</fig-button><div id="bar"><button class="tool">F</button></div>');
      return out;
    });
    assert.deepEqual(said(checkPlugin(dir), /sizes a control/), []);
  });
  ok("§5a: a compound on another element, and a border's colour or radius, size no control", () => {
    const dir = plant("compound", (out) => {
      out["ui.html"] = out["ui.html"]
        .replace("/* plugin-specific styles below */", "/* plugin-specific styles below */\n.tab { height: 24px; box-sizing: border-box; padding: 0 4px; }\n.tab-panel.active { min-height: 0; }\n.chip { border-radius: 4px; border-color: red; }")
        .replace('<fig-button id="run" size="large">Run</fig-button>', '<fig-button id="run">Run</fig-button><button class="tab active">A</button><div class="tab-panel active"></div><button class="chip">C</button>');
      return out;
    });
    assert.deepEqual(said(checkPlugin(dir), /sizes a control/), []);
  });
  ok("§5a: each control is judged on its own rules — a compound's fix does not reach a control with one of its classes", () => {
    const dir = plant("per-control", (out) => {
      out["ui.html"] = out["ui.html"]
        .replace("/* plugin-specific styles below */", "/* plugin-specific styles below */\n.big { padding: 4px; }\n.big.small { height: 20px; box-sizing: border-box; }\n.t { font: 12px/16px sans-serif; }\ninput[type=text] { height: 24px; box-sizing: border-box; }\n.field { padding: 0 4px; }")
        .replace('<fig-button id="run" size="large">Run</fig-button>', '<fig-button id="run">Run</fig-button><button class="big">A</button><button class="big small">B</button><button class="t">T</button><input type="text" class="field">');
      return out;
    });
    const got = said(checkPlugin(dir), /sizes a control/).map((x) => x.text).join("\n");
    assert.match(got, /^\.big sizes/m, "the plain .big button");
    assert.doesNotMatch(got, /\.big\.small sizes/, "the button carrying the compound is fixed");
    assert.match(got, /^\.t sizes/m, "the font shorthand sizes the control");
    assert.doesNotMatch(got, /\.field sizes/, "a tag rule with an attribute sets the box");
  });
  ok("§5a: a tag rule for a state does not set the box; one under :not() does; property names are case-insensitive", () => {
    const dir = plant("tag-state", (out) => {
      out["ui.html"] = out["ui.html"]
        .replace("/* plugin-specific styles below */", "/* plugin-specific styles below */\ninput[type=text]:focus { height: 24px; box-sizing: border-box; }\n.a { padding: 1px; }\nselect:not([multiple]) { height: 24px; box-sizing: border-box; }\n.s { padding: 2px; }\n.u { PADDING: 2px; HEIGHT: 20px; }\n.w { font-weight: 600; }")
        .replace('<fig-button id="run" size="large">Run</fig-button>', '<fig-button id="run">Run</fig-button><input type="text" class="a"><select class="s"></select><button class="u">U</button><button class="w">W</button>');
      return out;
    });
    const got = said(checkPlugin(dir), /sizes a control/).map((x) => x.text).join("\n");
    assert.match(got, /^\.a sizes/m, "only the focus state set the box");
    assert.doesNotMatch(got, /^\.s sizes/m, "select:not([multiple]) sets it");
    assert.match(got, /^\.u sizes[^\n]*does not set box-sizing/m, "HEIGHT is height");
    assert.doesNotMatch(got, /^\.w sizes/m, "font-weight sizes nothing");
  });
  ok("§5a: a tag rule for one input type reaches only that type; :not(:disabled) is no state; data-class is not class", () => {
    const dir = plant("tag-type", (out) => {
      out["ui.html"] = out["ui.html"]
        .replace("/* plugin-specific styles below */", "/* plugin-specific styles below */\ninput[type=checkbox] { height: 16px; box-sizing: border-box; }\n.f { padding: 2px; }\nbutton:not(:disabled) { height: 24px; box-sizing: border-box; }\n.x { padding: 2px; }\n.y { padding: 2px; }\n.v { padding: 2px; }")
        .replace('<fig-button id="run" size="large">Run</fig-button>', '<fig-button id="run">Run</fig-button><input type="text" class="f"><button class="x">X</button><select data-class="z" class="y"></select><textarea class=v></textarea>');
      return out;
    });
    const got = said(checkPlugin(dir), /sizes a control/).map((x) => x.text).join("\n");
    assert.match(got, /^\.f sizes/m, "the checkbox rule does not set a text input's box");
    assert.doesNotMatch(got, /^\.x sizes/m, "button:not(:disabled) sets the box");
    assert.match(got, /^\.y sizes/m, "the real class is read past data-class");
    assert.match(got, /^\.v sizes/m, "an unquoted class is read");
  });
  ok("§5a: a control with no type is its default type; a comma inside :not() keeps the rule whole", () => {
    const dir = plant("tag-default", (out) => {
      out["ui.html"] = out["ui.html"]
        .replace("/* plugin-specific styles below */", "/* plugin-specific styles below */\ninput[type=text] { height: 24px; box-sizing: border-box; }\n.g { padding: 2px; }\nbutton:not(.a, .b) { height: 24px; box-sizing: border-box; }\n.h { padding: 2px; }\ntextarea:not([type=x]) { height: 24px; box-sizing: border-box; }\n.i { padding: 2px; }\n.k:not(.x) { padding: 2px; }")
        .replace('<fig-button id="run" size="large">Run</fig-button>', '<fig-button id="run">Run</fig-button><input class="g"><button class="h">H</button><textarea class="i"></textarea><select class="k"></select>');
      return out;
    });
    const got = said(checkPlugin(dir), /sizes a control/).map((x) => x.text).join("\n");
    assert.doesNotMatch(got, /^\.g sizes/m, "an untyped input is a text input");
    assert.doesNotMatch(got, /^\.h sizes/m, "button:not(.a, .b) is one tag rule");
    assert.doesNotMatch(got, /^\.i sizes/m, "a type inside :not() is not the rule's type");
    assert.match(got, /^\.k sizes/m, "a class rule with :not() still sizes its control");
  });

  ok("§5c: plugin CSS reaching a fig-* element or the old switch is a restyle; the shared block's own rules are not", () => {
    const ui = '<style>/* ui-base v4 start */ fig-button{x:1} /* ui-base v4 end */\n.panel fig-button{height:40px}\n.switch:checked{x:1}\n.figure{x:1}\n/* fig-tabs{} */</style>';
    assert.deepEqual(restyled(ui).sort(), [".switch", "fig-button"]);
  });
  ok("§5c: a native control where FigUI3 has an element is hand-built, by line; a hidden file picker is the shell's", () => {
    const ui = ['<style>button{}</style>', '<button id="a">A</button>', '<fig-button variant="link">Pick</fig-button>', '<input type="file" hidden>',
      '<input type="checkbox">', '<input>', '<select></select>', '<div role="tab">T</div>', '<script>"<button>"</script>', '<!-- <button> -->', '<fig-button>B</fig-button>'].join("\n");
    assert.deepEqual(handBuilt(ui).map((c) => `${c.line}:${c.use}`), ['2:<fig-button> (variant="link" for a link-like action)', "5:<fig-checkbox> or <fig-switch>", "6:<fig-input-text>", "7:<fig-dropdown>", "8:<fig-tabs>"]);
  });
  ok("§5c: case, the rule's subject, exact attribute names, a visible file input and a textarea", () => {
    assert.deepEqual(restyled("<style>FIG-BUTTON{x:1} fig-footer .st{x:1} fig-field label{x:1} .row:has(> fig-button:not([hidden])){x:1} .a:has(:not(:is(.b)) > fig-button){x:1} .c:has(.d + fig-button){x:1}</style>"), ["fig-button"]);
    assert.deepEqual(restyled("<style>.x :is(fig-tabs, .y){x:1}</style>"), ["fig-tabs"]);
    assert.deepEqual(restyled('<style>fig-button:nth-child(2n+1){x:1} fig-tabs[class~="x"]{x:1} fig-field[title="a b"]{x:1} :is(fig-switch .label){x:1}</style>').sort(), ["fig-button", "fig-field", "fig-tabs"]);
    assert.deepEqual(restyled('<style>.a\\ fig-button{x:1} .b[title="a,fig-tabs"]{x:1}</style>'), []);
    const got = handBuilt(['<input type=checkbox aria-hidden="true">', '<button data-class="text-btn">', '<input type=file>', '<input type=file hidden>', "<textarea></textarea>"].join("\n"));
    assert.deepEqual(got.map((c) => c.line), [1, 2, 3, 5]);
  });
  ok("§5c: a footer fig-button that is not large, and text inside a switch or checkbox in a field row, are mis-composed", () => {
    const ui = ['<fig-footer><span class="footer-hint">v1</span>', '<fig-button variant="secondary">Back</fig-button>', '<fig-button size="large">Go</fig-button></fig-footer>',
      '<fig-field direction="horizontal"><label>Icons</label><fig-switch>Export icons</fig-switch></fig-field>',
      '<fig-field direction="horizontal"><label>Ok</label><fig-checkbox></fig-checkbox></fig-field>', '<div><fig-switch>Outside a row</fig-switch></div>', '<script>"<fig-footer><fig-button>"</script>',
      '<fig-field direction="horizontal"><label>Group</label><fig-checkbox label="By name"></fig-checkbox></fig-field>', '<fig-field><label>X</label><fig-switch><span>Inner</span></fig-switch></fig-field>',
      '<fig-footer><fig-button variant="ghost" icon>i</fig-button></fig-footer>', '<fig-footer-x><fig-button>no footer</fig-button></fig-footer-x>',
      '<fig-field><label>a</label><fig-checkbox label="Self-closed"/></fig-field>', '<fig-field><label>b</label><fig-switch>&nbsp;</fig-switch></fig-field>', '<fig-field><label>c</label><fig-switch/>Slash</fig-switch></fig-field>',
      '<fig-field><fig-field><label>d</label></fig-field><fig-switch>After inner</fig-switch></fig-field>', '<fig-field><fig-switch>Wraps<fig-checkbox></fig-checkbox></fig-switch></fig-field>',
      '<fig-field><fig-switch>Unclosed</fig-field>', '<fig-field><fig-checkbox>&#xA0;</fig-checkbox><fig-checkbox label="  "></fig-checkbox></fig-field>',
      '<fig-footer><fig-button icon="FALSE">Big?</fig-button></fig-footer>', '</fig-switch>',
      '<fig-field><textarea><fig-switch>raw</fig-switch></textarea><fig-switch>&#8203;&NonBreakingSpace;<!x></fig-switch></fig-field>', '<fig-footer><template><fig-button>t</fig-button></template></fig-footer>',
      '<fig-field><fig-switch> < </fig-switch></fig-field>',
      '<title-bar>x</title-bar><fig-field><fig-switch>Bar</fig-switch></fig-field><title>t</title>', '<template><template></template><fig-field><fig-switch>Inert</fig-switch></fig-field></template>',
      '<fig-field><fig-switch>&nbsp \u200b\u00a0&#x00a0;&#0160;</fig-switch></fig-field>'].join("\n");
    assert.deepEqual(misComposed(ui).map((c) => `${c.line}:${c.what}`), ['2:a footer fig-button without size="large"', "4:text inside a fig-switch in a field row", "8:text inside a fig-checkbox in a field row", "9:text inside a fig-switch in a field row", "12:text inside a fig-checkbox in a field row", "14:text inside a fig-switch in a field row", "15:text inside a fig-switch in a field row", "16:text inside a fig-switch in a field row", "17:text inside a fig-switch in a field row", '19:a footer fig-button without size="large"', "23:text inside a fig-switch in a field row", "24:text inside a fig-switch in a field row"]);
    const small = plant("small-action", (out) => { out["ui.html"] = out["ui.html"].replace('<fig-button id="run" size="large">', '<fig-button id="run">'); return out; });
    assert.ok(said(checkPlugin(small), /footer fig-button without size/).length);
  });
  ok("§5: a missing or drifted FigUI3 block is named", () => {
    const none = plant("no-figui3", (out) => { out["ui.html"] = out["ui.html"].replace(/\/\* figui3-js generated start[\s\S]*?figui3-js generated end \*\//, ""); return out; });
    assert.ok(said(checkPlugin(none), /no FigUI3 block/).length);
    const drift = plant("drift-figui3", (out) => { out["ui.html"] = out["ui.html"].replace("figui3-js generated start", "figui3-js generated start x"); return out; });
    assert.ok(said(checkPlugin(drift), /FigUI3 block differs/).length);
  });

  ok("every plugin in the toolkit: found, and none with an error", () => {
    const dirs = pluginsUnder(PLUGINS);
    assert.ok(dirs.length >= 6 && !dirs.some((d) => d.endsWith("_shared")), dirs.join());
    const errors = dirs.flatMap((d) => checkPlugin(d)).filter((x) => x.level === "error");
    assert.deepEqual(errors, []);
  });
  ok("the command exits 1 on an error and names it; 0 over a clean folder", () => {
    const run = (dir) => { try { return { code: 0, out: execFileSync(process.execPath, [SCRIPT, dir], { encoding: "utf8" }) }; } catch (e) { return { code: e.status, out: e.stdout }; } };
    const bad = run(path.join(tmp, "data-puller"));
    assert.equal(bad.code, 1); assert.match(bad.out, /^error  \[3\] data-puller — fetches/m);
    const good = run(path.join(tmp, "clean"));
    assert.equal(good.code, 0); assert.match(good.out, /1 plugin\(s\): 0 error\(s\), 0 warning\(s\)/);
  });
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`${n} passed`);
