// node tools/toolkit-check/test-check-standards.mjs — runs check-standards.mjs against a
// throwaway tree and proves each refusal fires, each heal does what it says and
// nothing more, and a report run writes nothing.
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, appendFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync, spawnSync } from "node:child_process";
const here = dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0;
const ok = (name, c) => { if (c) pass++; else { fail++; console.log("FAIL " + name); } };

const fence = (n, o) => "```json " + n + "\n" + JSON.stringify(o, null, 2) + "\n```\n";
const SETTINGS = {
  "audit-defaults": { optionOrder: { State: ["Rest", "Hover"], Open: ["False", "True"] }, tokens: { stateAxis: "State", pinnedLast: ["A"] } },
  "audit-keys": { project: { libraries: "x", language: "x" }, optionOrder: { "<axis name>": "authored order (figma-standard rule 1)" }, tokens: { stateAxis: "x", semantic: "x", pinnedLast: "categories kept last (figma-standard rule 1)" }, library: { name: "x", tokens: "x", optionOrder: "x", code: "x" } },
};
const FIGMA = (rules) => "# Figma standard — a test\n\n**Version 1.0.0**\n\n## Rules\n\n" +
  (rules || "1. **One.** Text.\n\n   *Why:* a reason.\n\n   *Checked:* `s/rule.js` \"check|one\".\n\n2. **Two.** Text.\n\n   *Why:* a reason.\n\n   *Reviewed:* `s/rule.js` \"check|one\" — when read.\n");
const TOOLKIT = "# Toolkit standard — a test\n\n**Version 1.0.0**\n\n## Part C\n\n### A — Clause\n\nText.\n\n*Why:* a reason.\n\n*Reviewed:* `s/rule.js` \"check|one\" — when read.\n\n## Part D\n\n### 1 · Rule\n\nText.\n\n*Why:* a reason.\n\n*Reviewed:* `s/rule.js` \"check|one\" — when read.\n\n### 2 · Retired — merged into §D 1 (2026-01-01)\n";
const HISTORY = (name, v = "1.0.0", extra = "") => `# History — ${name}\n\n` + extra + "- " + v + " (2026-01-01): first.\n";
// A tree is a committed git repo: the check finds files with `git ls-files`, and a heal skips uncommitted files.
const putIn = (d, files) => { for (const [rel, text] of Object.entries(files)) { mkdirSync(join(d, dirname(rel)), { recursive: true }); writeFileSync(join(d, rel), text); } };
const tree = (o = {}) => {
  const d = mkdtempSync(join(tmpdir(), "standards-"));
  const put = (rel, text) => putIn(d, { [rel]: text });
  put("standards/audit-settings.json", JSON.stringify(o.settings || SETTINGS, null, 2));
  put("standards/naming-preferences.json", JSON.stringify(o.naming || { preferences: {}, keys: {} }, null, 2));
  put("standards/figma-standard.md", o.figma || FIGMA());
  put("standards/changelog/figma-standard.md", o.history || HISTORY("figma-standard"));
  put("standards/toolkit-standard.md", o.toolkit || TOOLKIT);
  put("standards/changelog/toolkit-standard.md", HISTORY("toolkit-standard"));
  put("projects/p/design-system-context.md", o.project || fence("audit-settings", { libraries: { K: { name: "Lib", tokens: { semantic: "S" } } } }));
  put("s/rule.js", o.rule || "key:'check|one'");
  put("s/scan.js", o.scanner || "const a = TOK.stateAxis;");
  put("s/reader.js", o.reader || "read(settings.stateAxis, settings.semantic, settings.pinnedLast)");
  putIn(d, o.files || {});
  const g = (...a) => execFileSync("git", ["-C", d, ...a], { encoding: "utf8" });
  g("init", "-q"); g("add", "-A"); g("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "init"); g("update-ref", "refs/remotes/origin/main", "HEAD");
  return d;
};
const run = (d, fix, env = {}) => spawnSync("node", [join(here, "check-standards.mjs")].concat(fix ? ["--fix"] : []),
  { env: Object.assign({}, process.env, { STANDARDS_ROOT: d, STANDARDS_SCANNERS: "s/scan.js", STANDARDS_READERS: "s/reader.js" }, env), encoding: "utf8" });
const MAP = "| Was | Now |\n|---|---|\n| old rule 5 | figma-standard rule 2 |\n\n";

let d = tree(), r = run(d);
ok("a clean tree passes", r.status === 0 && /standards clean/.test(r.stdout));
// figma-standard 2 and toolkit-standard §C A and §D 1 are *Reviewed:* only; figma 1 is *Checked:*; the tombstone is neither.
ok("the rules *Reviewed:* with no *Checked:* are counted", /; 3 rule\(s\) \*Reviewed:\* with no \*Checked:\*/.test(r.stdout));

// the principles (§D 0): every other rule of Part D is on a "Rules:" line
{
  const zero = (rules) => TOOLKIT.replace("### 1 · Rule", `### 0 · First\n\n- **A · One.** Rules: ${rules}.\n  - no check (S3): a part\n\n*Why:* a reason.\n\n*Reviewed:* \`s/rule.js\` "check|one" — when read.\n\n### 1 · Rule`);
  const on = (rules) => run(tree({ toolkit: zero(rules) }));
  const off = on("toolkit-standard §C clause A");
  ok("a rule of Part D on no principle is refused, the list itself and a retired rule never", /toolkit-standard §D 1: on no principle/.test(off.stdout) && !/§D [02]: on no/.test(off.stdout));
  ok("one that is on a principle passes", on("toolkit-standard §C clause A and §D 1").status === 0);
}

// rules
d = tree({ figma: FIGMA("1. **One.** Text with no marker.\n") });
ok("a rule with no enforcement marker is refused", /figma-standard 1: has no enforcement marker/.test(run(d).stdout));
d = tree({ rule: "something else" });
ok("a *Checked:* pair whose file no longer holds its string is refused", /holds "check\|one" in no code/.test(run(d).stdout));
d = tree({ rule: "// TODO key:'check|one'\n" });
ok("a *Checked:* string found only in a comment is refused", /holds "check\|one" in no code/.test(run(d).stdout));
for (const [f, body] of [["s/a.sh", "run x # GONE\n"], ["s/a.css", "a { color: red } /* GONE */\n"]]) {
  d = tree({ figma: FIGMA("1. **One.** Text.\n\n   *Why:* a reason.\n\n   *Checked:* `" + f + "` \"GONE\".\n"), files: { [f]: body } });
  ok(`a string only in a trailing comment of ${f} is refused`, /holds "GONE" in no code/.test(run(d).stdout));
}
d = tree({ figma: FIGMA("1. **One.** Text.\n\n   *Why:* a reason.\n\n   *Checked:* by eye in review.\n\n   *Evidence:* `s/rule.js` \"check|one\".\n") });
ok("a *Checked:* ends with its paragraph: a pair in the next line's evidence does not count", /opens with no pair/.test(run(d).stdout));
d = tree({ figma: FIGMA("1. **One.** Text about `*Why:*`.\n\n   *Reviewed:* `s/rule.js` \"check|one\" — when read.\n") });
d = tree({ figma: FIGMA("1. **One.** Text.\n\n   *Why:* a reason.\n\n   *Checked:* `s/rule.js` \"check|one\" and \"gone *Why:* x\".\n") });
d = tree({ figma: FIGMA("1. **One.** Text.\n\n   *Why:* a reason.\n\n   *Checked:* `s/rule.js` \"check|one\";\n   `s/scan.js` \"GONE\" — then prose.\n") });
{
  const cites = (tail) => run(tree({ rule: "ok('check|one'); ok('a name\\'s own');", figma: FIGMA("1. **One.** Text.\n\n   *Why:* a reason.\n\n   *Checked:* `s/rule.js` \"check|one\" — then prose; " + tail + "\n") })).stdout;
  ok("a pair after prose is checked as the first ones are", /s\/scan\.js holds "GONE" in no code/.test(cites('and `s/scan.js` "GONE" for the rest.')) && /names s\/none\.js, which does not exist/.test(cites('`s/none.js` "x".')));
  ok("…and every one of them, with the strings that follow its path", /holds "LAST" in no code/.test(cites('`s/rule.js` "check|one" for one, `s/rule.js` "check|one", "LAST" for two.')));
  ok("…and prose after it, or a path with no string, is not one", /standards clean/.test(cites('`s/rule.js` "check|one"; more prose, and `s/none.js` by name.')));
  ok("a quote the code escapes is the same name", /standards clean/.test(cites('`s/rule.js` "a name\'s own".')));
}
ok("every pair joined by ; is checked, across a wrapped line", /s\/scan\.js holds "GONE" in no code/.test(run(d).stdout));
// 2026-12-16: after one path, a list of strings joined by "," or ";" had only its first checked (S28's review).
for (const j of [",", ";", " and", ", and", " (a note),", " (a note);"]) {
  const out = run(tree({ figma: FIGMA("1. **One.** Text.\n\n   *Why:* a reason.\n\n   *Checked:* `s/rule.js` \"check|one\"" + j + " \"GONE\".\n") })).stdout;
  ok(`a list of strings after one path, joined by "${j}", has each checked in that path`, /s\/rule\.js holds "GONE" in no code/.test(out));
}
ok("a pair after a note and \";\" is still checked", /s\/scan\.js holds "GONE" in no code/.test(run(tree({ figma: FIGMA("1. **One.** Text.\n\n   *Why:* a reason.\n\n   *Checked:* `s/rule.js` \"check|one\" (a note); `s/scan.js` \"GONE\".\n") })).stdout));
ok("a string cut by a quote names the cut string, not the list's first", /the string "GO" from s\/rule\.js is followed by/.test(run(tree({ figma: FIGMA("1. **One.** Text.\n\n   *Why:* a reason.\n\n   *Checked:* `s/rule.js` \"check|one\", \"GO\"NE\".\n") })).stdout));
// 2026-10-30: a ";" promised a pair the loop never checked, so these passed in silence.
const pairOf = (tail) => run(tree({ figma: FIGMA("1. **One.** Text.\n\n   *Why:* a reason.\n\n   *Checked:* `s/rule.js` \"check|one\"; " + tail + "\n") })).stdout;
ok("a second pair with no test name is refused, not passed", /after ";" comes "`s\/gone\.js`, its one case\.", not a `path` "string" pair/.test(pairOf("`s/gone.js`, its one case.")));
ok("a second pair whose name breaks across a line is refused", /after ";" comes "`s\/scan\.js` "TOK/.test(pairOf("`s/scan.js` \"TOK\n   more\".")));
ok("a dangling ; before the next marker is refused", /after ";" comes "", not a `path` "string" pair/.test(pairOf("*Checked:* `s/rule.js` \"check|one\".")));
ok("a name holding a double quote is refused, not checked as its first part", /the string "check\|one " from s\/rule\.js is followed by "x"/.test(run(tree({ figma: FIGMA("1. **One.** Text.\n\n   *Why:* a reason.\n\n   *Checked:* `s/rule.js` \"check|one \"x\" here\".\n") })).stdout));
// 2026-10-30: §D 1 and §D 13 pointed at README.md sections that had moved; no rule handle showed it.
const sect = (cite, files) => run(tree({ figma: FIGMA("1. **One.** See " + cite + ".\n\n   *Why:* a reason.\n\n   *Checked:* `s/rule.js` \"check|one\".\n"), files })).stdout;
ok("a standard citing a heading its file lacks is refused", /cites the section "Session hooks" of s\/README\.md, a heading that file does not have/.test(sect("`s/README.md` (*Session hooks*)", { "s/README.md": "# S\n\n## Install\n" })));
ok("…and one in a file that does not exist", /cites the section "Install" of s\/GONE\.md, a file that does not exist/.test(sect("`s/GONE.md`'s *Install*", {})));
ok("…and a marker after a path is not a heading", !/cites the section/.test(sect("`s/README.md` *Checked:* x", { "s/README.md": "# S\n" })));
ok("…and a heading the file has passes",!/cites the section/.test(sect("`s/README.md` (*Install*)", { "s/README.md": "# S\n\n## Install\n" })));
d = tree({ figma: FIGMA("1. **One.** Text.\n\n   *Why:* a reason.\n\n   *Checked:* `s/rule.js` “GONE”; `s/scan.js` \"TOK\".\n") });
ok("a first pair that is not a pair ends the checks before they start: refused, not hidden behind the next", /opens with no pair/.test(run(d).stdout));
d = tree({ figma: FIGMA("1. **One.** Text.\n\n   *Checked:* a 5\" screen, by eye. *Why:* see `s/rule.js` \"check|one\" here.\n") });
ok("a stray quote does not let a section borrow the next marker's pair", /opens with no pair/.test(run(d).stdout));
d = tree({ figma: FIGMA("1. **One.** Text about `*Why:*`.\n\n   *Reviewed:* `s/rule.js` \"check|one\" — when read.\n") });
ok("a *Why:* quoted in inline code is not the rule's own", /has no \*Why:\*/.test(run(d).stdout));
d = tree({ history: HISTORY("figma-standard", "1.0.0", "| Was | Now |\n|---|---|\n| figma rule1 | figma-standard rule 1 |\n\n") });
ok("a move-map row with no space before its number does not crash the check", !/TypeError/.test(run(d).stderr));
d = tree({ figma: FIGMA("1. **One.** Text.\n\n   *Checked:* `s/gone.js` \"x\".\n") });
ok("a *Checked:* path that does not exist is refused", /names s\/gone\.js, which does not exist/.test(run(d).stdout));
d = tree({ figma: FIGMA("1. **One.** Text.\n\n   *Checked:* the golden replay, and the same case.\n") });
ok("a *Checked:* that opens with no pair is refused", /opens with no pair/.test(run(d).stdout));
d = tree({ figma: FIGMA("1. **One.** Text.\n\n   *Checked:* `sx/rule.js` \"check|one\".\n") });
ok("a typo in a *Checked:* path's first folder is refused, not skipped as a project's", /names sx\/rule\.js, which is not in this repo/.test(run(d).stdout));
d = tree({ figma: FIGMA("1. **One.** Text.\n\n   *Why:* a reason.\n\n   *Checked:* `s/rule.js` \"check|one\", and a project's `tests/bypass.php`.\n") });
ok("a project's own path, said so, is an example beside a real check", run(d).status === 0);
d = tree({ files: { "standards/odd-standard.md": "# Odd — x\n\n**Version 1.0.0**\n", "standards/changelog/odd-standard.md": "- 1.0.0 (2026-01-01): x.\n" } });
ok("a standard the check has no entry for is refused, not skipped", /odd-standard\.md: no entry/.test(run(d).stdout));
d = tree({ figma: FIGMA("1. **One.** Text.\n\n   *Checked:* `s/sub` \"x\".\n"), files: { "s/sub/x.js": "x" } });
r = run(d);
ok("a *Checked:* naming a folder is refused, and never crashes", /names the folder s\/sub;/.test(r.stdout) && !/EISDIR/.test(r.stderr));
const SK = (body) => FIGMA("1. **One.** Text.\n\n   *Why:* a reason.\n\n   *Checked:* " + body + "\n");
d = tree({ figma: SK("`skills/x/scripts/p.js` \"probe\"."), files: { "skills/x/scripts/p.js": "probe();\n" } });
ok("a *Checked:* into a skill's script nothing runs on its own is refused", /a skill's script nothing runs on its own/.test(run(d).stdout));
d = tree({ figma: SK("`skills/x/scripts/p.js` \"probe\"; `skills/x/tests/test-p.mjs` \"asserts it\"."), files: { "skills/x/scripts/p.js": "// @runs: s/runner.js\nprobe();\n", "s/runner.js": "load('p.js');\n", "skills/x/tests/test-p.mjs": "ok('asserts it');\n" } });
ok("and one whose @runs header names a file that loads it, or a test bin/check runs, passes", !/nothing runs on its own/.test(run(d).stdout));
d = tree({ figma: SK("`skills/x/scripts/p.js` \"probe\"."), files: { "skills/x/scripts/p.js": "// @runs: a session, by hand\nprobe();\n" } });
ok("an @runs header that names no file loading it is refused", /nothing runs on its own/.test(run(d).stdout));
d = tree({ figma: FIGMA("1. **One.** Text.\n\n   *Checked:* `s/rule.js`.\n") });
ok("a *Checked:* naming a file but no string from it is refused", /opens with no pair/.test(run(d).stdout));
d = tree({ figma: FIGMA("1. **Retired components stay hidden.** Text with no marker.\n\n2. *Retired 2026-01-01: superseded by rule 1.*\n\nSee rule 9, and rule 1.\n") });
r = run(d);
ok("a rule that only mentions \"Retired\" is a rule; a real tombstone needs no marker; a bare rule N in a standard resolves against it",
  /figma-standard 1: has no enforcement marker/.test(r.stdout) && !/figma-standard 2:/.test(r.stdout) && /cites rule 9, which figma-standard does not have/.test(r.stdout) && !/cites rule 1,/.test(r.stdout));
d = tree({ figma: FIGMA("1. **One.** Text.\n\n   *Reviewed:* `s/rule.js` \"check|one\" — when read.\n") });
ok("a rule with no *Why:* is refused", /figma-standard 1: has no \*Why:\*/.test(run(d).stdout));
d = tree({ figma: FIGMA("1. **One.** Text.\n\n   *Why:* a reason.\n\n   *No check yet.*\n") });
r = run(d);
ok("a rule marked *No check yet.* is refused: a rule with no check is a rule nobody sees", /says it has no check yet/.test(r.stdout) && r.status === 1);
d = tree({ figma: FIGMA("1. **One.** Text.\n\n   *Why:* a reason.\n\n   *Reviewed:* by the audit's reader.\n") });
ok("a *Reviewed:* that names no file prompting the reading is refused", /\*Reviewed:\* opens with no pair/.test(run(d).stdout));
d = tree({ figma: FIGMA("1. **One.** Text.\n\n   *Why:* a reason.\n\n   *Checked:* `s/rule.js` \"check|one\" — the other half has no check yet.\n") });
ok("a rule whose prose leaves a half with no check is refused", /says it has no check yet/.test(run(d).stdout));

// history
d = tree({ history: HISTORY("figma-standard", "0.9.0") });
ok("a version with no history line is refused", /no line for v1\.0\.0/.test(run(d).stdout));
d = tree({ history: HISTORY("figma-standard", "1.0.0", "- 0.9.0 (2025-12-01): " + "a reason buried in history ".repeat(15) + "\n") });
ok("a history entry longer than one line of reference is refused", /one line of reference/.test(run(d).stdout));
d = tree({ history: "# History — figma-standard\n\n- 0.9.0 (2025-12-01): older.\n- 1.0.0 (2026-01-01): newer, below it.\n" });
ok("history out of order is refused", /1\.0\.0 sits below 0\.9\.0/.test(run(d).stdout));
d = tree({ history: "# History — figma-standard\n\n- 1.0.0+1 (2026-01-02): relabelled.\n- 1.0.0 (2026-01-01): first.\n" });
ok("a duplicate version relabelled with a suffix is still refused", /1\.0\.0 sits below 1\.0\.0/.test(run(d).stdout));
d = tree({ figma: FIGMA() + "\n## Changelog\n- 1.0.0 (2026-01-01): x.\n" });
ok("a standard carrying its own changelog is refused", /carries a ## Changelog/.test(run(d).stdout));

// citations
d = tree({ files: { "docs/a.md": "See figma-standard rule 9 for this.\n" } });
ok("a citation of a rule its standard does not have is refused", /docs\/a\.md:1: cites figma-standard rule 9, a rule its standard does not have/.test(run(d).stdout));
d = tree({ files: { "docs/a.md": "See [figma-standard](x.md) rule 7, and Figma standard rule 8.\n" } });
r = run(d);
ok("linked and capitalised forms are citations too", /cites figma-standard rule 7/.test(r.stdout) && /cites figma-standard rule 8/.test(r.stdout));
d = tree({ files: { "docs/a.md": "See figma-standard rules 1 and 2, figma-standard rule 1, 2026-10-08, and figma-standard rule 2 and 300 files.\n```\nfigma-standard rule 99 in an example\n```\n" } });
ok("real lists pass; a date or a count after a citation is not a rule; a fenced example is not a citation", run(d).status === 0);
d = tree({ files: { "docs/a.md": "Bare §D 99 and toolkit-standard §C 1 and §D clause A.\n" } });
r = run(d);
ok("a bare part citation resolves to its standard, and a handle of the wrong kind for its part is refused",
  /cites toolkit-standard §D 99/.test(r.stdout) && /cites toolkit-standard §C 1/.test(r.stdout) && /cites toolkit-standard §D A/.test(r.stdout));
d = tree({ files: { "docs/a.md": "As rule 2 says.\n" } });
ok("outside standards/, a rule number that names no standard is refused", /docs\/a\.md:1: "rule 2" names no standard/.test(run(d).stdout));
d = tree(); mkdirSync(join(d, "knowledge/new"), { recursive: true }); writeFileSync(join(d, "knowledge/new/p.md"), "As rule 2 says.\n"); writeFileSync(join(d, "scratch.md"), "As rule 2 says.\n");
r = run(d);
ok("…and in a knowledge page not yet added to git, but not another untracked file", /knowledge\/new\/p\.md:1: "rule 2" names no standard/.test(r.stdout) && !/scratch\.md/.test(r.stdout));
d = tree({ history: HISTORY("figma-standard", "1.0.0", MAP) }); mkdirSync(join(d, "knowledge/new"), { recursive: true }); writeFileSync(join(d, "knowledge/new/p.md"), "Per old rule 5.\n");
run(d, true);
const untouched = readFileSync(join(d, "knowledge/new/p.md"), "utf8").includes("old rule 5");
d = tree({ history: HISTORY("figma-standard", "1.0.0", MAP), files: { "knowledge/new/p.md": "Per old rule 5.\n" } });
run(d, true);
ok("…and the heal never rewrites an untracked page inside a new folder, though it heals the same page committed", untouched && readFileSync(join(d, "knowledge/new/p.md"), "utf8").includes("figma-standard rule 2"));
d = tree({ history: HISTORY("figma-standard", "1.0.0", MAP), files: { "research/a.md": "As rule 2 says, per old rule 5.\n", "research/index.html": "<p>As rule 2 says.</p>\n" } });
r = run(d, true);
ok("research/ is dated essays outside the knowledge base: not checked, not healed", r.status === 0 && !/research\//.test(r.stdout) && /per old rule 5/.test(readFileSync(join(d, "research/a.md"), "utf8")));
d = tree({ files: { "docs/a.md": "Toolkit: standards/figma-standard.md rule 2\n", "standards/notes.md": "As rule 2 above says.\n" } });
ok("a path-form citation passes, and a standard may say rule N of itself", !/names no standard/.test(run(d).stdout));
d = tree({ files: { "docs/a.md": "As §D 2 said.\n" } });
ok("a citation of a retired rule is refused", /§D 2, which is retired/.test(run(d).stdout));
d = tree({ history: HISTORY("figma-standard", "1.0.0", MAP), files: { "docs/a.md": "Per Old rule 5, and old rule 50.\n```\nold rule 5 in an example\n```\n**Walked: 2026-01-01** — old rule 5 then.\n## Changelog\n- old rule 5 in history stays.\n" } });
ok("a citation a history map retires is refused", /names a retired form \("Old rule 5/.test(run(d).stdout));
r = run(d, true);
const healed = readFileSync(join(d, "docs/a.md"), "utf8");
ok("--fix rewrites only live text: the example, the walk record and the history stay as written; an unmapped old number is left for a person",
  /names a retired form \("old rule 50\.…"\); cite the standard/.test(r.stdout) && healed.startsWith("Per figma-standard rule 2, and old rule 50.") && /old rule 5 in an example/.test(healed) && /— old rule 5 then/.test(healed) && /old rule 5 in history stays/.test(healed));
d = tree({ history: HISTORY("figma-standard", "1.0.0", MAP), files: { "docs/a.md": "Per old rule 5.\n" } });
appendFileSync(join(d, "docs/a.md"), "Someone else's unsaved line.\n");
r = run(d, true);
ok("--fix leaves a file with uncommitted changes alone and says so", /skipped docs\/a\.md/.test(r.stdout) && /Per old rule 5/.test(readFileSync(join(d, "docs/a.md"), "utf8")));
d = tree({ files: { "docs/a.md": "As old-standard says, per old rules 5 and 6, and old standards.\n", "standards/changelog/old-standard.md": "# History — old-standard\n\nRetired 2026-01-01.\n\n" + MAP } });
r = run(d);
ok("a retired standard's name in any spelling, and a list in its old form, are refused",
  /retired standard \("old-standard"/.test(r.stdout) && /retired form \("old rules 5/.test(r.stdout) && /retired standard \("old standards"/.test(r.stdout));
d = tree({ files: { "docs/a.md": "```\nold-standard.md   the old file\n```\n", "standards/changelog/old-standard.md": "# History — old-standard\n\nRetired 2026-01-01.\n" } });
ok("a retired standard's name in a fenced file tree is refused too", /docs\/a\.md:2: names a retired standard/.test(run(d).stdout));

// settings
d = tree({ project: fence("audit-settings", { libraries: { K: { name: "Lib", optionOrder: {} } } }) });
const before = readFileSync(join(d, "projects/p/design-system-context.md"), "utf8");
r = run(d);
ok("a report run writes nothing, even where --fix would heal", readFileSync(join(d, "projects/p/design-system-context.md"), "utf8") === before && /an empty optionOrder \(run with --fix\)/.test(r.stdout));
d = tree({ settings: { ...SETTINGS, "audit-defaults": { ...SETTINGS["audit-defaults"], tokens: { ...SETTINGS["audit-defaults"].tokens, mystery: 1 } } } });
ok("a house default missing from the registry is refused", /tokens\.mystery is not in audit-keys/.test(run(d).stdout));
d = tree({ settings: { ...SETTINGS, "audit-defaults": { ...SETTINGS["audit-defaults"], frameworks: { kit: { instance: "Kit{Name}", mystery: 1 } } }, "audit-keys": { ...SETTINGS["audit-keys"], frameworks: { instance: "the root class" } } } });
r = run(d);
ok("a framework's profile is a section the merge reads, and each of its fields is registered", /frameworks\.kit\.mystery is not in audit-keys/.test(r.stdout) && !/frameworks\.kit\.instance/.test(r.stdout) && !/frameworks is not a section/.test(r.stdout));
d = tree({ project: fence("audit-settings", { tokns: 1, libraries: { K: { name: "Lib", tokens: { typo: 1 }, color: 1 } } }) });
r = run(d);
ok("a project key missing from the registry is refused, top-level, library and token", /top-level key tokns/.test(r.stdout) && /tokens\.typo is not in audit-keys/.test(r.stdout) && /library key color is not in audit-keys/.test(r.stdout));
d = tree({ project: fence("audit-settings", { libraries: { K: { name: "Lib", pages: { mystery: 1 } } } }), scanner: "const a = TOK.stateAxis; const b = TOK.derivedOne;", settings: { ...SETTINGS, "audit-keys": { ...SETTINGS["audit-keys"], pages: {}, derived: { derivedOne: "from stateAxis" } } } });
r = run(d);
ok("a key in any section is checked against that section's registry; a derived key a scanner reads is registered", /pages\.mystery is not in audit-keys/.test(r.stdout) && !/reads settings key derivedOne/.test(r.stdout));
d = tree({ project: "```json  audit-settings\r\n" + JSON.stringify({ libraries: { K: { name: "Lib", tokens: { typo: 1 } } } }) + "\r\n```\n" });
ok("an oddly spaced or CRLF fence is read, never skipped", /tokens\.typo is not in audit-keys/.test(run(d).stdout));
d = tree({ project: fence("audit-settings", { libraries: { K: { name: "Lib", tokens: { semantic: "S", stateAxis: "State" }, optionOrder: { Open: ["False", "True"] }, code: { repo: "r", components: "c" } } } }).replace('"code": {\n        "repo": "r",\n        "components": "c"\n      }', '"code": { "repo": "r", "components": "c" }') });
ok("restating a house value is refused, an axis's order included", /tokens\.stateAxis restates/.test(run(d).stdout) && /optionOrder\.Open restates/.test(run(d).stdout));
r = run(d, true);
const proj = readFileSync(join(d, "projects/p/design-system-context.md"), "utf8");
ok("--fix removes only the restated lines and keeps the author's layout", r.status === 0 && !/stateAxis|optionOrder/.test(proj) && proj.includes('"code": { "repo": "r", "components": "c" }'));
d = tree({ project: fence("audit-settings", { libraries: { K: { name: "Lib", tokens: { pinnedLast: ["B"] } } } }) });
ok("a value that differs from a house default owes an Overrides line for the rule its key serves", /declares "\*\*Overrides:\*\* figma-standard rule 1/.test(run(d).stdout));
d = tree({ project: fence("audit-settings", { libraries: { K: { name: "Lib", optionOrder: { State: ["Hover", "Rest"] } } } }) });
ok("an option order that differs from the house owes an Overrides line through the registry's axis entry", /optionOrder\.State differs.*figma-standard rule 1/.test(run(d).stdout));
d = tree({ project: fence("audit-settings", { libraries: { K: { name: "Lib", optionOrder: { Open: ["True", "False"] } } } }) });
ok("an axis whose order differs from the house's owes an Overrides line", /optionOrder\.Open differs/.test(run(d).stdout));
d = tree({ project: "**Overrides:** figma-standard rule 1 — this project pins B.\n\n" + fence("audit-settings", { libraries: { K: { name: "Lib", tokens: { pinnedLast: ["B"] } } } }) });
ok("and the declared override passes", run(d).status === 0);
d = tree({ project: fence("audit-settings", { libraries: { K: { name: "Lib", tokens: { pinnedLast: ["B"] } } } }) });
writeFileSync(join(d, "projects/p/decisions.md"), "## Rulings log\n\n- **Overrides:** figma-standard rule 1 — this project pins B.\n");
ok("an override declared in decisions.md beside the document passes too", run(d).status === 0);
d = tree({ scanner: "const x = TOK.notAKey; const y = TOK['other'];" });
r = run(d);
ok("a scanner reading an unregistered key is refused, dotted or bracketed", /reads settings key notAKey/.test(r.stdout) && /reads settings key other/.test(r.stdout));
d = tree({ scanner: "const marker = '🚧'; // 🚧 in a comment, with 'quotes', is fine\nconst u = 'http://x'; const s = TOK.stateAxis;" });
r = run(d);
ok("an emoji in scanner code is refused; a comment holding quotes is still a comment", /literal 🚧 in code/.test(r.stdout) && (r.stdout.match(/literal/g) || []).length === 1);
d = tree({ scanner: "if (props['State'] || /^State$/.test(n) || n.startsWith('State=')) go(); const t = 'State of the art';" });
ok("a house value quoted, in a regex or as variant syntax is refused", /quotes the house values? "State"/.test(run(d).stdout));
d = tree({ scanner: "const t = 'State of the art'; const a = TOK.stateAxis;" });
ok("a house word inside ordinary English is not a finding", run(d).status === 0);
d = tree({ scanner: "push('see figma-standard rule 9');" });
ok("a scanner writing a standard's rule number into its output is refused", /writes "figma-standard rule 9"/.test(run(d).stdout));
d = tree({ scanner: "const a = TOK.stateAxis; s.replace(/`([^`]+)`/g, '$1'); // a comment after a regex holding a quote: 🚧" });
ok("a regex literal holding a quote does not swallow the comment after it", !/literal 🚧/.test(run(d).stdout));
// two strings each holding a slash on one line read as one regex between them, and quoted what lay there (2026-11-24)
d = tree({ scanner: "const a = TOK.stateAxis; go(dir + '/checkout'); log(new State('/' + x));" });
ok("a quoted string holding a slash is never read as a regex", run(d).status === 0);
d = tree({ scanner: "const a = TOK.stateAxis; const t = `${n.replace(/State/, '')}`;" });
ok("a regex inside a template's ${} is still read", /quotes the house values? "State"/.test(run(d).stdout));
d = tree({ scanner: "const a = TOK.stateAxis; const s = f(n)/'/.length;\nif (/^State$/.test(n)) go('x');" });
ok("a quote left open on its line does not hide the regexes of the next", /quotes the house values? "State"/.test(run(d).stdout));
// a ${} is code: a string in it holding a backtick or a brace ends nothing, and a backtick never closed hides nothing
for (const [what, src] of [["a backtick in a string inside ${}", "const t = `${a ? '`' : ''}`;\nconst r = /State/;"],
  ["a brace in a string inside ${}", "const t = `${'}' + f(/State/)}`;"],
  ["a backtick never closed", "s = f(n)/`/g;\nif (/^State$/.test(n)) go();"],
  ["a division before a template", "x = f(N / 2, `${a}/${N}`);\nif (/^State$/.test(n)) go(`x`);"],
  // a nested template's backtick ended the outer one, and its /* blanked the code below as a comment (to-code.mjs)
  ["a comment opener in a nested template", "const t = `x${b ? `${p}/*` : id}::e`; const r = /^State$/;"],
  ["an escaped bracket in a character class", "const r = /[\\]/]State/;"]]) {
  d = tree({ scanner: "const a = TOK.stateAxis; " + src });
  ok(`${what} hides no regex`, /quotes the house values? "State"/.test(run(d).stdout));
}
d = tree({ scanner: "const a = TOK.stateAxis; viewport(tab, 1280, 900); const id = 'x1280'; wait(12800);", settings: { ...SETTINGS, "audit-defaults": { ...SETTINGS["audit-defaults"], interface: { viewportWidth: 1280 } }, "audit-keys": { ...SETTINGS["audit-keys"], interface: { viewportWidth: "the CSS width a page is measured at" } } } });
r = run(d);
ok("a house measuring width written as a number is refused; inside a string or a longer number it is not", /writes the house viewportWidth \(1280\) as a number/.test(r.stdout) && (r.stdout.match(/as a number/g) || []).length === 1);
d = tree({ scanner: "const a = TOK.stateAxis;", files: { "tools/t/cli.mjs": "console.error('see code-standard rule 5'); const T = { phases: 1 }; T.phases++;" } });
r = run(d, false, { STANDARDS_SCANNERS: "s/scan.js,tools/t/cli.mjs" });
ok("a tool may cite the rule a finding of its own breaks, and its T is not the audit's settings", !/tools\/t\/cli\.mjs/.test(r.stdout));
d = tree({ reader: "read(settings.stateAxis, settings.pinnedLast) // semantic is mentioned only here" });
ok("a registered key read only in a comment counts as unread", /tokens\.semantic is registered but nothing reads it/.test(run(d).stdout));
d = tree({ scanner: "f(opts.stateAxis, opts.states, opts.bogusKey);" });
r = run(d, false, { STANDARDS_OPTS: JSON.stringify({ "s/scan.js": ["states"] }) });
ok("an opts file reading an unregistered key is refused; a key and a derived argument pass", /reads opts\.bogusKey/.test(r.stdout) && !/opts\.stateAxis|opts\.states,/.test(r.stdout));
d = tree({ scanner: "if (props['State']) go();", files: { "tools/toolkit-check/settings-allowlist.json": JSON.stringify({ "s/scan.js": [{ literal: "props['State']", reason: "a test" }] }) } });
ok("an allowlisted literal passes", run(d).status === 0);
d = tree({ files: { "tools/toolkit-check/settings-allowlist.json": JSON.stringify({ "s/scan.js": [{ literal: "gone()", reason: "stale" }], "s/missing.js": [] }) } });
r = run(d);
ok("a stale allowlist entry is refused", /no longer contains "gone\(\)"/.test(r.stdout) && /s\/missing\.js does not exist/.test(r.stdout));
d = tree({ files: { "tools/toolkit-check/settings-allowlist.json": "{bad" } });
ok("an unreadable allowlist fails the run, never passes it", run(d).status === 1);

// 2026-10-11: a project's top-level interface limits are held to the registry, the house value and its Overrides line.
const UI = { ...SETTINGS, "audit-defaults": { ...SETTINGS["audit-defaults"], interface: { maxSegments: 4 } }, "audit-keys": { ...SETTINGS["audit-keys"], project: { ...SETTINGS["audit-keys"].project, interface: "x" }, interface: { maxSegments: "the most segmented buttons (figma-standard rule 1)" } } };
d = tree({ settings: UI, scanner: "const a = L.maxSegments;", project: fence("audit-settings", { interface: { maxSegments: 4, typo: 1 }, libraries: { K: { name: "Lib", tokens: { semantic: "S" } } } }) });
const uiOut = run(d).stdout;
ok("a project restating an interface default is refused", /interface\.maxSegments restates the house default/.test(uiOut));
ok("…and an unregistered interface key", /interface\.typo is not in audit-keys/.test(uiOut));
d = tree({ settings: UI, scanner: "const a = L.maxSegments;", project: fence("audit-settings", { interface: { maxSegments: 6 }, libraries: { K: { name: "Lib", tokens: { semantic: "S" } } } }) });
ok("…and one that differs owes its Overrides line", /interface\.maxSegments differs from the house default/.test(run(d).stdout));
// 2026-12-26: to-code asks a library for these in its own words, and a line that said them was refused as the house's again: S3's exit could not be met.
const HOUSE = { disabledAxis: "Disabled", busyStates: ["Loading", "Busy"], pseudoClasses: { Hover: ":hover", Focus: ":focus-visible" }, sizeAxis: "Size" };
const ASKS = { ...SETTINGS, "audit-defaults": { ...SETTINGS["audit-defaults"], variants: HOUSE }, "audit-keys": { ...SETTINGS["audit-keys"], library: { ...SETTINGS["audit-keys"].library, variants: "x" }, variants: { disabledAxis: "x", busyStates: "busy (figma-standard rule 1)", pseudoClasses: "drawn (figma-standard rule 1)", sizeAxis: "x" } } };
const said = (variants) => run(tree({ settings: ASKS, scanner: "f(L.stateAxis, L.disabledAxis, L.busyStates, L.pseudoClasses, L.sizeAxis);", project: fence("audit-settings", { libraries: { K: { name: "Lib", variants } } }) })).stdout;
const own = said({ disabledAxis: "Disabled", busyStates: ["Loading"], pseudoClasses: HOUSE.pseudoClasses });
ok("a setting the contract asks a library to state is its answer in the house's words, all or some of them", !/restates the house default|differs from the house default/.test(own), own);
ok("…any other setting that says the house's value is still refused", /variants\.sizeAxis restates the house default/.test(said({ sizeAxis: "Size" })));
ok("…and one of those that says what the house does not still owes its Overrides line", /variants\.busyStates differs from the house default/.test(said({ busyStates: ["Loading", "Waiting"] })) && /variants\.pseudoClasses differs from the house default/.test(said({ pseudoClasses: { Hover: ":active" } })) && /variants\.busyStates differs/.test(said({ busyStates: [] })) && /variants\.busyStates differs/.test(said({ busyStates: { a: "Loading" } })));
// 2026-10-11: a knowledge page links only public URLs and paths that resolve in the repo (toolkit-standard §D 21).
d = tree({ files: { "knowledge/ui/a.md": "# A\n\nSee [b](b.md#the-x), [bad anchor](b.md#nope), [c](../../standards/missing.md), [mine](/Users/me/notes.md) and [web](https://example.com).\n", "knowledge/ui/b.md": "# B\n\n## The X\n" } });
const kOut = run(d).stdout;
ok("a knowledge link that resolves passes", !/links b\.md, which/.test(kOut) && !/b\.md#the-x/.test(kOut));
ok("…one that does not is refused", /knowledge\/ui\/a\.md: a knowledge page links \.\.\/\.\.\/standards\/missing\.md/.test(kOut));
d = tree({ files: { "knowledge/ui/patterns/p.md": "# P\n\n## With\n\n**How.** x\n\n**Build.** y\n\n## Without\n\n**How.** x\n" } });
const bOut = run(d).stdout;
ok("a pattern section with no Build part is refused, one with it passes", /pattern "Without" has no Build part/.test(bOut) && !/pattern "With" has/.test(bOut));
ok("…and an anchor the page has no heading for", /links b\.md#nope, a heading/.test(kOut) && !/b\.md#the-x/.test(kOut));
ok("…and a path on someone's machine", /links a path outside the repo \(\/Users\/me\/notes\.md\)/.test(kOut));
// 2026-12-08: a research article is never a knowledge page's source (toolkit-standard §D 21).
d = tree({ files: { "knowledge/ui/a.md": "# A\n\nSee [why](../../research/x/why.md#y) and [spec](https://example.com).\n", "research/x/why.md": "# Why\n\n## Y\n" } });
const rOut = run(d).stdout;
d = tree({ files: { "knowledge/ui/c.md": "# C\n\n- (tested; `research/x/why.md`), and [web](https://example.com/research/x/why.md).\n" } });
const pOut = run(d).stdout;
ok("…and one named as a path, not linked, while a URL with research/ in it passes", /c\.md: a knowledge page cites the research article research\/x\/why\.md/.test(pOut) && (pOut.match(/cites the research article/g) || []).length === 1);
d = tree({ files: { "knowledge/ui/e.md": "# E\n\n- (`why.md` has the test); see the toolkit's research article *Why*, and research/_archive/2026-01-01/old.md.\n", "research/x/why.md": "# Why\n" } });
const nOut = run(d).stdout;
ok("…and one named by its file name, as \"the research article\", or under _archive, each reported", /cites the research article why\.md/.test(nOut) && /cites the research article research article/.test(nOut) && /research\/_archive\/2026-01-01\/old\.md/.test(nOut));
d = tree({ files: { "knowledge/ui/s.md": "# S\n\n**Sources.** Primer source; the toolkit's state-axis research for the mapping; a [folder](../../research); [on GitHub](https://github.com/o/design-system-toolkit/blob/main/research/x/why.md); the toolkit’s state axis research; the toolkit's naming research; the toolkit's weak research queue.\n", "research/x/why.md": "# Why\n" } });
const sOut = run(d).stdout;
ok("…and one named as \"the toolkit's state-axis research\", or linked as the bare folder, each reported", /cites the research article toolkit's state-axis research/.test(sOut) && /cites the research article \.\.\/\.\.\/research\b/.test(sOut) && /cites the research article github\.com/.test(sOut) && /toolkit’s state axis research/.test(sOut) && /toolkit's naming research/.test(sOut) && !/weak research/.test(sOut));
ok("a knowledge page citing a research article is refused, a public source is not", /cites the research article \.\.\/\.\.\/research\/x\/why\.md/.test(rOut) && !/example\.com/.test(rOut));
// 2026-11-16: a component page has one shape: Overview, topic sections with Build, In Figma, In code (toolkit-standard §D 21).
const FIG = "## In Figma\n\n**Layers**\n**Properties**\n**Variants and states**\n**Tokens**\n**Check**\n**Sources.** s\n\n";
const ALI = "## Alignment with code\n\n**Structure**\n**Mapping**\n**States**\n**Differences**\n**Check**\n**Sources.** s\n\n";
const COD = "## In code\n\n**Element**\n**Props**\n**Check**\n**Sources.** s\n";
d = tree({ files: { "knowledge/ui/components/good.md": "# G\n\n## Overview\n\n**Use when / don't use**\n**Anatomy**\n\n## Topic\n\n**Build**\n\n" + FIG + ALI + COD,
  "knowledge/ui/components/README.md": "# Components\n",
  "knowledge/ui/components/ali.md": "# A\n\n## Overview\n\n**Use when / don't use**\n**Anatomy**\n\n## Topic\n\n**Build**\n\n" + FIG + "## Alignment with code\n\n**Structure**\n**Mapping**\n**Check**\n**Sources.** s\n\n" + COD,
  "knowledge/ui/components/bad.md": "# B\n\n## Topic\n\n**How**\n\n## In Figma\n\n**Properties**\n**Layers**\n- unweighed layer\n\n" + COD } });
const cOut = run(d).stdout;
ok("a component page in the template passes", !/components\/good\.md/.test(cOut));
ok("…one without Overview first is refused", /bad\.md: a component page runs Overview, its topic sections, In Figma, Alignment with code, In code/.test(cOut));
ok("…and a topic section with no Build part", /bad\.md: component section "Topic" has no Build part/.test(cOut));
ok("…and In Figma's parts missing or out of order", /bad\.md: component section "In Figma" holds Layers, Properties/.test(cOut));
ok("…and an item under a Figma part with no weight", /bad\.md:\d+: an item carries no weight/.test(cOut));
ok("…and Alignment with code missing a part", /ali\.md: component section "Alignment with code" holds Structure, Mapping, States, Differences, Check, Sources/.test(cOut));
ok("…and the folder's README is not a component page", !/components\/README\.md/.test(cOut));
// 2026-11-16: one item word for word on three component pages is a rule restated (toolkit-standard §D 21);
// the same lead line over a different table is the page's own item.
{
  const page = (extra) => "# P\n\n## Overview\n\n**Use when / don't use**\n**Anatomy**\n\n## Topic\n\n**Build**\n\n## In Figma\n\n**Layers**\n**Properties**\n- [required] Every property drives a layer (rule 30).\n**Variants and states**\n**Tokens**\n**Check**\n**Sources.** s\n\n## Alignment with code\n\n**Structure**\n**Mapping**\n- [required] Each axis maps to one prop:\n\n  | Figma | Code |\n  |---|---|\n  | " + extra + " | x |\n**States**\n**Differences**\n**Check**\n**Sources.** s\n\n" + COD;
  const rOut = run(tree({ files: { "knowledge/ui/components/a.md": page("A"), "knowledge/ui/components/b.md": page("B"), "knowledge/ui/components/c.md": page("C") } })).stdout;
  ok("an item word for word on three component pages is refused", /the same item on 3 component pages, "- \[required\] Every property drives a layer/.test(rOut));
  ok("…but a shared lead line over each page's own table is not", !/the same item on 3 component pages, "- \[required\] Each axis maps/.test(rOut));
  const twoOut = run(tree({ files: { "knowledge/ui/components/a.md": page("A"), "knowledge/ui/components/b.md": page("B") } })).stdout;
  ok("…and two pages sharing one is allowed", !/the same item on/.test(twoOut));
}
// 2026-11-11: every knowledge item carries a weight; a Case is not an item (toolkit-standard §D 21).
d = tree({ files: { "knowledge/ui/w.md": "# W\n\n## S\n\n**How**\n- [strong] **Weighed.** x\n- **Bare.** y\n- [maybe] z\n\n**Cases**\n- a case → a fix\n\n```\n- **In a fence.** q\n```\n" } });
const wOut = run(d).stdout;
ok("an item with no weight is refused, a weighed one passes", /w\.md:7: an item carries no weight/.test(wOut) && !/w\.md:6:/.test(wOut));
ok("…and one with a word that is not a weight", /w\.md:8: an item carries no weight/.test(wOut));
ok("…but a Case and a fenced line are not items", !/w\.md:11:/.test(wOut) && !/w\.md:14:/.test(wOut));
// 2026-12-22: an example is evidence or a consensus of two systems, never invented (toolkit-standard §D 21).
{
  const page = "# E\n\n## Made up\n\n**How**\n- [weak] **A schema.** `Size/Control/md` for every control.\n\n**Sources:** the sections above.\n\n## Linked\n\n**How**\n- [weak] Primer ships `control/medium/size` ([build](https://example.com/d.json)).\n- [weak] Elastic binds `Borders/Base/Subdued`.\n- [weak] Read `text/plain` from the clipboard.\n\n**Cases**\n- `Button/height-md` as a literal → alias the step.\n\n**Sources.** The Elastic kit, read 2026-12-22.\n\n## Tables\n\n**How**\n- [weak] **One system.**\n\n| Size | Systems |\n|---|---|\n| control | Primer 32 |\n| menu | Carbon 160, Fluent 138 |\n\n- [weak] **No column.**\n\n| Variable | Value |\n|---|---|\n| `control/xsmall/size` | 24 |\n\n**Sources:** [x](https://example.com/x).\n\n## More\n\n**How**\n- [weak] `--size-control-md` on each control.\n- [weak] `control.medium.size` on each control.\n- [weak] `text/primary` on labels.\n\n| Size | Systems |\n|---|---|\n| menu | many systems, common |\n| min | Material 112 and 280 |\n\n**Sources:** the sections above.\n";
  const eOut = run(tree({ files: { "knowledge/ui/e.md": page } })).stdout;
  ok("an invented token name with no source is refused", /e\.md:6: an item names `Size\/Control\/md` with no source/.test(eOut));
  ok("…but one linked, or sourced by its section, or a MIME type or a Case is not", !/e\.md:(12|13|14|17):/.test(eOut));
  ok("an example row on one system is refused, one on two passes", /e\.md:\d+: an example row rests on fewer than two named systems \(Primer 32\)/.test(eOut) && !/named systems \(Carbon/.test(eOut));
  ok("…a custom property, a dotted name or a non-MIME text/ path with no source is refused", ["--size-control-md", "control.medium.size", "text/primary"].every((n) => eOut.includes("names `" + n + "` with no source")));
  ok("…and a table under no item counts systems by name, refusing a vague cell or one system twice", /named systems \(many systems, common\)/.test(eOut) && /named systems \(Material 112 and 280\)/.test(eOut));
  ok("…and a table of tokens with no Systems column", /e\.md:\d+: an example table names tokens with no Evidence or Systems column/.test(eOut));
}
// 2026-10-26: naming preferences are their own standards file and a project's own block, never an audit setting.
{
  const naming = { preferences: { booleanPrefix: "Show " }, keys: { booleanPrefix: "prefix every boolean property starts with (figma-standard rule 1)" } };
  const libNaming = run(tree({ naming, project: fence("audit-settings", { libraries: { K: { name: "Lib", naming: { booleanPrefix: "Has " } } } }) })).stdout;
  ok("a library's naming section in audit-settings is refused, pointing at the naming-preferences block", /a naming section in audit-settings; a project's naming preferences go in its naming-preferences block/.test(libNaming));
  const block = (o) => run(tree({ naming, project: fence("audit-settings", { libraries: { K: { name: "Lib" } } }) + fence("naming-preferences", o) })).stdout;
  ok("a naming-preferences key the standards file does not register is refused", /naming-preferences nope is not in standards\/naming-preferences\.json/.test(block({ nope: 1 })));
  ok("…one restating the house preference is refused", /naming-preferences booleanPrefix restates the house preference/.test(block({ booleanPrefix: "Show " })));
  ok("…and one that differs owes its Overrides line", /naming-preferences booleanPrefix differs from the house default/.test(block({ booleanPrefix: "Has " })));
  const inAudit = run(tree({ naming, settings: { ...SETTINGS, "audit-defaults": { ...SETTINGS["audit-defaults"], naming: { booleanPrefix: "Show " } } } })).stdout;
  ok("a naming section back in the audit settings is refused", /a naming section; naming preferences live in standards\/naming-preferences\.json/.test(inAudit));
}
// 2026-12-24: a skill or a standard changed since origin/main moves its version, committed or not (§C clause A): the
// check read only the uncommitted, so 89 commits of a fortnight changed a skill and kept its version.
{
  const SKILL = (v) => `# S\n\n**Version ${v}** — history in CHANGELOG.md.\n`, LOG = (v) => `# Changelog — s\n\n- ${v} (2026-01-01): first.\n`;
  const skill = (v = "1.0.0") => ({ "skills/s/SKILL.md": SKILL(v), "skills/s/CHANGELOG.md": LOG(v) });
  const after = (files, { commit = true, noMain = false } = {}) => {
    const t = tree({ files: { ...skill(), "skills/s/scripts/a.js": "1\n", "skills/s/tests/a.js": "1\n" } }), g = (...a) => execFileSync("git", ["-C", t, "-c", "user.name=t", "-c", "user.email=t@t", ...a]);
    putIn(t, files);
    if (commit) { g("add", "-A"); g("commit", "-qm", "change", "--allow-empty"); }
    if (noMain) g("update-ref", "-d", "refs/remotes/origin/main");
    return run(t);
  };
  const owed = (r, doc) => r.status === 1 && r.stdout.includes(`${doc}: `) && /changed since origin\/main and the version went from/.test(r.stdout);
  const script = { "skills/s/scripts/a.js": "2\n" }, rule = FIGMA().replace("**One.** Text.", "**One.** Other text.");
  ok("a committed script change with its skill at the old version is refused", owed(after(script), "skills/s/SKILL.md"));
  ok("…an uncommitted one too, and a file not yet added", owed(after(script, { commit: false }), "skills/s/SKILL.md") && owed(after({ "skills/s/scripts/b.js": "1\n" }, { commit: false }), "skills/s/SKILL.md"));
  ok("…and a version moved back", owed(after({ ...script, ...skill("0.9.0") }), "skills/s/SKILL.md"));
  ok("…but one whose version moved passes, and so does a change confined to tests/", after({ ...script, ...skill("1.0.1") }).status === 0 && after({ "skills/s/tests/a.js": "2\n" }).status === 0);
  ok("a committed standard change at the old version is refused", owed(after({ "standards/figma-standard.md": rule }), "standards/figma-standard.md"));
  ok("…but one whose version moved passes", after({ "standards/figma-standard.md": rule.replace("1.0.0", "1.1.0"), "standards/changelog/figma-standard.md": HISTORY("figma-standard", "1.1.0") }).status === 0);
  ok("a skill new since origin/main owes no move", after({ "skills/n/SKILL.md": SKILL("1.0.0"), "skills/n/CHANGELOG.md": LOG("1.0.0") }).status === 0);
  const blind = after({}, { noMain: true });
  ok("with no origin/main to read, it says so and never passes", blind.status === 1 && /no merge base with origin\/main can be read/.test(blind.stdout));
}
// 2026-12-24: every section of a knowledge page on code has the rule that owns it, or a written reason for having none.
{
  const page = "# P\n\n## Held\n\nx\n\n## Loose\n\nx\n\n```\n## Fenced\n```\n";
  const cover = (pages) => run(tree({ files: { "knowledge/code/p.md": page, "standards/code-coverage.json": JSON.stringify({ kinds: { choice: "x" }, pages }) } })).stdout.split("\n").filter((l) => l.includes("code-coverage.json"));
  const one = (pages, re) => { const out = cover(pages); return out.length === 1 && re.test(out[0]); };
  ok("a section with a rule and one with a reason pass", cover({ p: { Held: ["figma-standard 1"], Loose: "choice — the project decides" } }).length === 0);
  ok("a section with neither rule nor reason is refused", one({ p: { Held: ["figma-standard 1"] } }, /p: Loose has neither a rule nor a reason/));
  ok("…and a page nobody listed", one({}, /p has neither a rule nor a reason/));
  ok("a reason of no known kind, or with no why, is refused", one({ p: "later — soon" }, /its kind one of choice/) && one({ p: "choice" }, /its kind one of choice/));
  ok("a rule that does not exist is refused", one({ p: ["figma-standard 99"] }, /cites figma-standard rule 99, a rule its standard does not have/));
  ok("a rule named in no known form is refused", one({ p: ["rule 1"] }, /names "rule 1", which is no/));
  ok("a row for a section or a page that is gone is refused", one({ p: { Held: "choice — x", Loose: "choice — x", Gone: "choice — x" } }, /lists "Gone", which is no section/) && one({ p: "choice — x", q: "choice — x" }, /lists q, which is no page/));
  // 2026-12-24: a page with required lines once passed under one reason for all of it, and a tree with no list at all passed.
  const must = page.replace("x", "- [required] x");
  const listed = (pages) => run(tree({ files: { "knowledge/code/p.md": must, ...(pages && { "standards/code-coverage.json": JSON.stringify({ kinds: { choice: "x" }, pages }) }) } })).stdout.split("\n").filter((l) => l.includes("code-coverage.json"));
  ok("a page with required lines is refused under one reason for the whole page", listed({ p: "choice — x" }).length === 1 && /p has \[required\] lines/.test(listed({ p: "choice — x" })[0]));
  ok("…and under one rule for the whole page", /p has \[required\] lines/.test(listed({ p: ["figma-standard 1"] })[0] || ""));
  ok("pages on code with no list of their owners are refused", /missing/.test(listed(null)[0] || ""));
}
console.log(pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
