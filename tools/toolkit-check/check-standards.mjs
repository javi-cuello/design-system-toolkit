#!/usr/bin/env node
// Keeps the standards true to themselves and the toolkit true to the standards,
// and heals what it safely can (toolkit-standard §C).
//
//   node tools/toolkit-check/check-standards.mjs          report; writes nothing
//   node tools/toolkit-check/check-standards.mjs --fix    also heal: remove project
//                                                   settings that restate a house
//                                                   default, and rewrite citations
//                                                   a history file's map retires
//
// It refuses, naming the file:
//   rules     a standard it has no entry for; a rule with no enforcement marker
//             (§C clause D); a *Checked:* that names no check in this repo, a path
//             that does not exist, or a pair whose file no longer holds its string;
//   history   a standard with no history file, a version with no history line, a
//             history line holding more than reference, history out of order (§C A);
//             a skill or a standard changed since origin/main with its version unmoved;
//   citations a citation of a rule or part its standard does not have, or of a
//             retired form (§C clause C); a standard citing a heading its file
//             does not have (§C clause B);
//   settings  an unregistered or unread key, a project value restating the house
//             default, and a house value or marker hard-coded in a tool (§C clause F).
// A heal touches only live text (never history, a fenced example or a walk
// record) and only a file with no uncommitted changes, which may be another
// session's work. Exit 1 on anything left.
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, dirname, basename, relative } from "node:path";
import { counting, countRoot, sayCount } from "../shared/count.mjs";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
// STANDARDS_ROOT points the check at another tree, which is how its tests run it.
const ROOT = process.env.STANDARDS_ROOT || countRoot(REPO);
const FIX = process.argv.includes("--fix");
const { fenced, homes, ASKED } = createRequire(import.meta.url)(join(REPO, "tools/snapshot/projects.cjs"));
const problems = [], healed = [], skipped = [];
const read = (rel) => readFileSync(join(ROOT, rel), "utf8");
const has = (rel) => existsSync(join(ROOT, rel));
const git = (args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" });
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const either = (w) => "[" + w[0].toLowerCase() + w[0].toUpperCase() + "]" + esc(w.slice(1));
const lineOf = (text, i) => text.slice(0, i).split("\n").length;
// Fenced blocks are examples; blanked line for line so reported line numbers stay true.
const dirty = new Set(git(["status", "--porcelain", "-uall"]).split("\n").filter(Boolean).map((l) => l.slice(3).replace(/^.* -> /, "")));
// A context document may sit in its project's own repo: asked of that repo.
const isDirty = (file) => {
  const rel = relative(ROOT, file);
  if (!rel.startsWith("..")) return dirty.has(rel);
  try { return execFileSync("git", ["-C", dirname(file), "status", "--porcelain", "--", file], { encoding: "utf8" }).trim() !== ""; } catch { return true; }
};
const TOP = new Set(readdirSync(ROOT));

// ─── the standards ───────────────────────────────────────────────────────────
// The handle table and the rule reader are tools/toolkit-check/rules.mjs's, shared with
// the edit hook and the closing pass. A standard with no entry is refused, never skipped.
import { STANDARDS, rulesOf, unfence, names, numeric, parted, titled, CITE_NUM, CITE_PART, partOwner, canon } from "./rules.mjs";
import { principles } from "./principles.mjs";
import { code, stripComments, regexes as regexesOf } from "../shared/strip.mjs";
import { GENERATED } from "../../skills/figma-plugin-creator/scripts/conformance.mjs";
const MARKER = /\*Checked:\*|\*Reviewed:\*/;
const standards = readdirSync(join(ROOT, "standards")).filter((f) => /-standard\.md$/.test(f)); // a standard is <name>-standard.md; the README is the folder's guide
const handles = {}, retiredHandles = {};
const counted = []; // each rule, bad when only a reader holds it
for (const f of standards) {
  const name = basename(f, ".md");
  if (!STANDARDS[name]) { problems.push(`standards/${f}: no entry in tools/toolkit-check/rules.mjs's STANDARDS; add one so its rules are read`); continue; }
  const md = read(`standards/${f}`), body = unfence(md);
  const rules = rulesOf(name, md);
  handles[name] = new Set(rules.map((r) => r.handle));
  // A tombstone keeps its handle so a citation of it is refused, and needs no marker.
  // "Retired" straight after the handle, never a heading that merely mentions it.
  const tombs = rules.filter((r) => /^(?:### \S+ [—·] |\d+\. |\*\*\d+ · )\**Retired(?: \d{4}-| —)/.test(r.title));
  retiredHandles[name] = new Set(tombs.map((r) => r.handle));
  if (rules.length !== handles[name].size) problems.push(`standards/${f}: two rules share a handle`);
  // (a retired rule still counts, so retiring one is no item gone)
  counted.push(...rules.map((r) => ({ file: `standards/${f}`, id: `${name} ${r.handle}`, bad: 0 })));
  rules.forEach((r) => {
    const m = [null, r.handle];
    // A marker quoted in inline code is prose about markers, not this rule's own.
    const block = r.block.replace(/`[^`\n]*`/g, (q) => (/\*(Checked|Reviewed|No check)/.test(q) ? "" : q));
    const at = `${name} ${m[1]}`;
    if (retiredHandles[name].has(m[1])) return;
    // A rule with no check is a rule nobody sees broken: there is no debt marker to hide behind (§C clause D).
    if (/no check yet/i.test(block)) problems.push(`${at}: says it has no check yet, in whole or in part; a rule ships with its check (*Checked:*) or the file that prompts its reading (*Reviewed:*), and a half with neither is a second rule nobody sees`);
    if (!MARKER.test(block)) { problems.push(`${at}: has no enforcement marker (*Checked:* or *Reviewed:*)`); return; }
    // Counted: their number may only fall at a land (principle G, §D 0), so a new judgement rule comes with an old one
    // checked or retired, and the periodic review leaves fewer (tools/toolkit-check/review.md, *How a review runs*).
    if (!/\*Checked:\*/.test(block)) counted.find((i) => i.id === at).bad = 1;
    if (!/\*Why:\*/.test(block.replace(/`[^`\n]*`/g, ""))) problems.push(`${at}: has no *Why:* (§C clause C)`);
    // A *Checked:* runs to the end of its paragraph or the next marker.
    // A quoted string is one unit, so a marker quoted inside it ends nothing.
    // *Reviewed:* takes the same grammar: its pairs name the file that prompts the reading,
    // so a moment nothing surfaces is refused like a check that does not exist.
    for (const c of block.matchAll(/\*(?:Checked|Reviewed):\*((?:(?<=[\s(])"[^"\n]*"|[\s\S])*?)(?=\n\s*\n|\*[A-Z][a-z]+(?: [a-z]+)*[:.]\*|$)/g)) {
      // A grammar, not a reading of prose: the marker opens with pairs, `path` "string" or
      // `path` `symbol`, joined by ";". Only those are checks; the first thing that is not a
      // pair ends them, and what follows is prose (§C clause D). Parsing prose lists lost a
      // string in every shape tried (review rounds 4 to 7). A pair written later in that prose names a file and a
      // string all the same, so the reading starts again at each (57 of 570 went unread, one of them stale, 2026-12-24).
      const PAIR = /^\s*`([\w.-]+\/[\w./-]*[\w-]|[\w-]+\.\w+)`\s+(?:"([^"\n]+)"|`([^`\s/]+)`)/;
      const LATER = /`[\w.-]+\/[\w./-]*[\w-]`\s+"[^"\n]+"/;
      let rest = c[1], pairs = 0, prose = false;
      for (let m; (m = rest.match(PAIR) || (pairs && rest.search(LATER) >= 0 && (prose = true, rest = rest.slice(rest.search(LATER))).match(PAIR))); ) {
        const [, rel, str, sym] = m; let lit = str || sym;
        pairs++;
        if (!TOP.has(rel.split("/")[0]) && rel.includes("/")) problems.push(`${at}: *Checked:* names ${rel}, which is not in this repo`);
        else if (!has(rel)) problems.push(`${at}: *Checked:* names ${rel}, which does not exist`);
        else if (statSync(join(ROOT, rel)).isDirectory()) problems.push(`${at}: *Checked:* names the folder ${rel}; name the file that checks it, with a string from it`);
        // A skill's script runs when a session pastes it, which checks nothing on its own. A *Checked:*
        // into a skill names a test bin/check runs, or a file whose header names what runs it (`@runs:`).
        else if (/^\*Checked:\*/.test(c[0]) && /^skills\//.test(rel) && !/\/tests\/test-[^/]+$/.test(rel) && !runsOnItsOwn(rel))
          problems.push(`${at}: *Checked:* names ${rel}, a skill's script nothing runs on its own; cite the test that asserts it, give the file an \`@runs:\` header naming the file that loads it, or mark the rule *Reviewed:*`);
        else if (!executable(rel).includes(lit)) problems.push(`${at}: ${rel} holds "${lit}" in no code (a comment does not count)`);
        rest = rest.slice(m[0].length);
        // A list of strings after one path, joined by ",", ";", "and" or ", and", a parenthesised note allowed after any
        // of them, each checked in that path: only the first was, and the rest passed unread (S28's review found a cited
        // case name that no longer exists; a note or an "and" ended the checking, its review).
        const readable = has(rel) && statSync(join(ROOT, rel)).isFile(), NOTE = /^\s*\([^()\n]*\)/;
        for (let more; (more = rest.replace(NOTE, '').match(/^\s*(?:,\s*and|,|;|and)\s+"([^"\n]+)"|^\s*[,;]"([^"\n]+)"/)); ) {
          lit = more[1] || more[2];
          if (readable && !executable(rel).includes(lit)) problems.push(`${at}: ${rel} holds "${lit}" in no code (a comment does not count)`);
          rest = rest.replace(NOTE, '').slice(more[0].length);
        }
        // (a note then ";" and a pair carries on; a note then ";" and prose ends the pairs, as a note always did)
        { const bare = rest.replace(NOTE, ''), semi = bare.match(/^\s*;/); if (semi && PAIR.test(bare.slice(semi[0].length))) rest = bare; }
        // A word straight after the closing quote means the name held a quote and was cut short there.
        // …or a tail that ends at a stray quote before the next ";" or the line's end ("a " b").
        if (/^\w/.test(rest) || /^\s+[^;\n"]*"\s*(;|\n|$)/.test(rest)) problems.push(`${at}: the string "${lit}" from ${rel} is followed by "${rest.split(/\s/)[0]}"; a name holding a double quote is cut at it, so quote a part without one`);
        const sep = rest.match(/^\s*;/);
        if (!sep) continue;
        rest = rest.slice(sep[0].length);
        // A ";" promises another pair; without this, a path with no string, or a string broken across
        // a line, ended the checks in silence and passed.
        if (!prose && !PAIR.test(rest)) { problems.push(`${at}: after ";" comes "${rest.trim().slice(0, 40)}", not a \`path\` "string" pair; name the string, keep it on one line, or end the pairs before the prose`); break; }
      }
      if (!pairs) problems.push(`${at}: ${c[0].slice(0, 11)} opens with no pair; start it with \`path\` "string" pairs joined by ";" — for *Reviewed:*, the file that prompts the reading`);
    }
  });
  const v = (md.match(/^\*\*Version (\d+\.\d+\.\d+)\*\*/m) || [])[1];
  if (!v) problems.push(`standards/${f}: no **Version X.Y.Z** line`);
  if (/^## Changelog/m.test(body)) problems.push(`standards/${f}: carries a ## Changelog; history lives in standards/changelog/${f}`);
  if (!has(`standards/changelog/${f}`)) problems.push(`standards/${f}: no history file at standards/changelog/${f}`);
  else if (v && !read(`standards/changelog/${f}`).includes(`- ${v} (`)) problems.push(`standards/changelog/${f}: no line for v${v}`);
}
// --count [--root <dir>]: the rules only a reader holds, of every rule (toolkit-standard §D 0, principle G)
if (counting()) { await sayCount(counted); process.exit(0); }

// ─── history (§C clause A) ───────────────────────────────────────────────────
// A standard's history and a skill's: one line of reference per version, newest first.
const histories = [
  ...(has("standards/changelog") ? readdirSync(join(ROOT, "standards/changelog")).map((f) => `standards/changelog/${f}`) : []),
  ...(has("skills") ? readdirSync(join(ROOT, "skills")).map((s) => `skills/${s}/CHANGELOG.md`).filter(has) : []),
];
const semver = (s) => s.split(".").map(Number);
const newer = (a, b) => { const x = semver(a), y = semver(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
for (const h of histories) {
  const lines = read(h).split("\n");
  if (h.startsWith("standards/changelog/") && !standards.includes(basename(h)) && !lines.some((l) => /^Retired /.test(l))) problems.push(`${h}: names no standard and says no "Retired"`);
  let prev = null;
  lines.forEach((l, i) => {
    if (/^#{1,3} /.test(l)) { prev = null; return; }
    if (/^- /.test(l) && l.length > 300) problems.push(`${h}:${i + 1}: a history entry is one line of reference, under 300 characters; its reason belongs in the rule or the skill`);
    // A suffixed number (`1.60.0+1`) counts against its X.Y.Z, so a relabelled duplicate is still out of order.
    const m = l.match(/^- (\d+\.\d+\.\d+)[ (+]/);
    if (m) { if (prev && !newer(prev, m[1])) problems.push(`${h}:${i + 1}: ${m[1]} sits below ${prev}; history runs newest first`); prev = m[1]; }
  });
}

// ─── a change moves its version (§C clause A, skill-standard §A clause A) ────
// Judged from the merge base with origin/main to the working tree, so a commit hides nothing and older history is not
// read. A skill's files are its folder's, tests/ left out; a standard is its one file. New on the branch owes nothing.
const VERSION = /\*\*Version (\d+\.\d+\.\d+)\*\*/;
const tryGit = (args) => { try { return execFileSync("git", args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); } catch { return ""; } };
const base = tryGit(["merge-base", "refs/remotes/origin/main", "HEAD"]).trim();
if (!base) problems.push("versions: no merge base with origin/main can be read, so no change was held to its version; fetch origin/main");
else {
  const changed = new Set([...git(["diff", "--name-only", "--no-renames", base]).split("\n").filter(Boolean), ...dirty]);
  const owes = new Map();
  for (const f of changed) {
    const skill = f.match(/^skills\/([^/]+)\/(?!tests\/)/);
    const doc = skill ? `skills/${skill[1]}/SKILL.md` : /^standards\/[^/]+-standard\.md$/.test(f) ? f : null;
    if (doc && has(doc) && !owes.has(doc)) owes.set(doc, f);
  }
  for (const [doc, f] of owes) {
    const was = (tryGit(["show", `${base}:${doc}`]).match(VERSION) || [])[1], now = (read(doc).match(VERSION) || [])[1];
    if (was && now && !newer(now, was)) problems.push(`${doc}: ${f} changed since origin/main and the version went from ${was} to ${now}; move it, with its history line, in the same commit`);
  }
}

// ─── citations (§C clause C) ─────────────────────────────────────────────────
// Retired handles come from every history file's `| Was | Now |` table, the map that
// lets --fix rewrite a stale citation, so a future move heals itself.
const moves = [];
for (const h of histories.filter((h) => h.startsWith("standards/")))
  for (const m of read(h).matchAll(/^\| ([^|]+?) \| ([^|]+?) \|$/gm)) if (!/^(Was|-+)$/.test(m[1])) moves.push([m[1], m[2]]);
const exact = moves.filter(([w]) => /\d$/.test(w)), prefix = moves.filter(([w]) => !/\d$/.test(w));
// Retired standards are history files with no living standard; their names in any
// spelling, and every rule citation in their old form, are refused.
const retired = histories.filter((h) => h.startsWith("standards/changelog/") && !standards.includes(basename(h))).map((h) => basename(h, ".md"));
// A row whose Was has no space before its number has no stem to refuse; it is skipped, not a crash.
const stems = [...new Set(exact.map(([w]) => (w.match(/^(.*\S) \d+$/) || [])[1]).filter(Boolean))];
const LEGACY = stems.length ? new RegExp(stems.map((st) => "\\b" + either(st) + "s? \\*{0,2}\\d").join("|"), "g") : null;
// A retired standard's name is refused in a fenced block too: a file tree in a README is not an example of it.
const RETIRED = retired.length ? new RegExp(retired.map((n) => "\\b" + either(n.replace(/s$/, "")).split("-").join("[- ]") + "s?\\b(?!-)").join("|"), "g") : null;
// Untracked knowledge pages too, as the knowledge checks below read them: 20 component pages passed this check
// untracked with 18 bare rule numbers (2026-11-16). Only knowledge/, so another session's scratch file elsewhere
// cannot fail this one; the heal skips them, since `dirty` lists untracked files one by one (-uall).
const files = [...new Set(git(["ls-files"]).split("\n").concat(git(["ls-files", "--others", "--exclude-standard", "knowledge"]).split("\n")))].filter((f) => f && has(f)
  && /\.(md|mjs|cjs|js|sh|py|astro|html|json|ya?ml)$/.test(f)
  // History is reference; a test quotes wrong forms on purpose, and a red run's record its cases' names; an audit record is tool output, rewritten on its next run;
  // research/ is dated essays outside the knowledge base, citing rules as they stood when written: never checked, never healed.
  && !/(^|\/)CHANGELOG\.md$|^standards\/changelog\/|^research\/|(^|\/)test-[^/]+$|\/red-cases\/|node_modules|\/snapshot\/|\/dist\/|package(-lock)?\.json$/.test(f));
// The live part of a text: history sections, fenced examples and walk records are blanked line for line.
const live = (f, text, fences = true) => {
  let t = fences && /\.md$/.test(f) ? unfence(text) : text;
  const c = t.search(/^## Changelog/m);
  if (c >= 0) t = t.slice(0, c) + t.slice(c).replace(/[^\n]/g, "");
  return t.replace(/^\*\*(?:Walked|Reviewed against)[^\n]*$/gm, (m) => m.replace(/[^\n]/g, ""));
};
for (const f of files) {
  let text = read(f);
  if (FIX && exact.length + prefix.length) {
    const lt = live(f, text).split("\n"), orig = text.split("\n");
    const out = orig.map((line, i) => {
      if (lt[i] !== line) return line; // a line blanked as history or example is left as written
      let l = line;
      for (const [was, now] of exact) { const [, st, num] = was.match(/^(.*?)(\d+)$/); l = l.replace(new RegExp("\\b" + either(st) + num + "\\b(?!\\d|\\.\\d)", "g"), now); }
      for (const [was, now] of prefix) l = l.replace(new RegExp("\\b" + esc(was) + "\\b", "g"), now);
      return l;
    }).join("\n");
    if (out !== text) {
      if (dirty.has(f)) skipped.push(`${f}: has uncommitted changes, so its moved citations wait for --fix after it is committed`);
      else { writeFileSync(join(ROOT, f), out); healed.push(`${f}: rewrote citations through the history maps`); text = out; }
    }
  }
  const t = live(f, text);
  for (const m of t.matchAll(CITE_NUM)) {
    const std = canon(m[1]);
    if (!handles[std]) continue;
    const nums = [m[2], ...(m[3] || "").split(/, |,? and |,? or /).filter(Boolean)].flatMap((x) => {
      const r = x.match(/^(\d+)[–-](\d+)$/); return r ? Array.from({ length: Math.max(0, r[2] - r[1] + 1) }, (_, k) => String(+r[1] + k)) : [x.replace(/\D/g, "")];
    });
    for (const n of nums) if (!handles[std].has(n)) problems.push(`${f}:${lineOf(t, m.index)}: cites ${std} rule ${n}, a rule its standard does not have`);
      else if (retiredHandles[std].has(n)) problems.push(`${f}:${lineOf(t, m.index)}: cites ${std} rule ${n}, which is retired; cite its successor`);
  }
  for (const m of t.matchAll(CITE_PART)) {
    const std = m[1] ? canon(m[1]) : partOwner[m[2]];
    if (!std || !handles[std]) continue;
    const kind = (STANDARDS[std].parts || {})[m[2]];
    const ok = kind && (kind === "letter" ? /^[A-Z]$/.test(m[3]) : /^\d+$/.test(m[3])) && handles[std].has(m[3]);
    if (!ok) problems.push(`${f}:${lineOf(t, m.index)}: cites ${std} §${m[2]} ${m[3]}, ${kind ? "a rule that part does not have" : "a part it does not have"}`);
    else if (retiredHandles[std].has(m[3])) problems.push(`${f}:${lineOf(t, m.index)}: cites ${std} §${m[2]} ${m[3]}, which is retired; cite its successor`);
  }
  // A standard citing a section of another file by its heading, `path.md` (*Heading*) or `path.md`'s
  // *Heading*, names a heading that file has: a moved or renamed section otherwise leaves a pointer
  // to nothing, which no rule handle shows. Only in a standard, whose paths are from the repo root.
  if (/^standards\/[^/]+\.md$/.test(f)) for (const m of t.matchAll(/`([\w./-]+\.md)`(?:'s)? \(?\*([A-Z][^*\n]*[^*\n:.])\*/g)) { // a marker (*Checked:*, *Why:*) is not a heading
    const heads = has(m[1]) ? read(m[1]).split("\n").filter((l) => /^#{1,6} /.test(l)).map((l) => l.replace(/^#+ /, "").trim()) : null;
    if (!heads) problems.push(`${f}:${lineOf(t, m.index)}: cites the section "${m[2]}" of ${m[1]}, a file that does not exist`);
    else if (!heads.includes(m[2].trim())) problems.push(`${f}:${lineOf(t, m.index)}: cites the section "${m[2]}" of ${m[1]}, a heading that file does not have`);
  }
  // Inside a numbered standard, a bare "rule N" is that standard's own, and resolves against it.
  const own = f.startsWith("standards/") && !f.includes("/", 10) ? basename(f, ".md") : null;
  if (own && numeric.includes(own) && handles[own]) {
    const named = [...t.matchAll(CITE_NUM)].map((m) => [m.index, m.index + m[0].length]);
    for (const m of t.matchAll(/(^|[^-\w§.])[Rr]ules? (\d+)\b(?!\.\d)/g)) {
      const at = m.index + m[1].length;
      if (named.some(([a, z]) => at >= a && at < z)) continue;
      if (!handles[own].has(m[2])) problems.push(`${f}:${lineOf(t, at)}: cites rule ${m[2]}, which ${own} does not have`);
    }
  }
  // Outside a standard, a rule number with no standard named could mean any of them (§C clause C).
  if (!f.startsWith("standards/")) {
    const named = [...t.matchAll(CITE_NUM)].map((m) => [m.index, m.index + m[0].length]);
    for (const m of t.matchAll(/(^|[^-\w§.])([Rr]ules? \d+)\b/g)) {
      const at = m.index + m[1].length;
      if (named.some(([a, z]) => at >= a && at < z)) continue;
      problems.push(`${f}:${lineOf(t, at)}: "${m[2]}" names no standard; write <standard> rule N`);
    }
  }
  if (RETIRED) { const tf = live(f, text, false); for (const m of tf.matchAll(RETIRED))
    problems.push(`${f}:${lineOf(tf, m.index)}: names a retired standard ("${m[0]}"); name the standard that owns the rule now`); }
  if (LEGACY) for (const m of t.matchAll(LEGACY)) {
    const near = t.slice(m.index).match(/^[^\n]*?\d+/);
    const mapped = near && exact.some(([w]) => new RegExp("^" + either(w) + "$").test(near[0]));
    problems.push(`${f}:${lineOf(t, m.index)}: names a retired form ("${t.slice(m.index, m.index + 40).split("\n")[0].trim()}…")${mapped ? " (run with --fix)" : "; cite the standard that owns the rule now"}`);
  }
}

// ─── knowledge (toolkit-standard §D 21) ─────────────────────────────────────────
// A page links only public URLs: a path on someone's machine is a dead link for
// everyone else, and a private folder is not the toolkit's to publish.
// Untracked pages too: a page written and not yet added is still a page someone will read.
const researchNames = (() => { let names; return () => names ??= git(["ls-files", "research"]).split("\n").filter((x) => /\.md$/.test(x) && !/(README|REFERENCE)\.md$/.test(x)).map((x) => x.split("/").at(-1).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")); })();
const knowledgePages = [...new Set(files.concat(git(["ls-files", "--others", "--exclude-standard", "knowledge"]).split("\n")).filter((x) => x && x.startsWith("knowledge/") && x.endsWith(".md")))];
for (const f of knowledgePages) {
  const hit = read(f).match(/(?:\/Users\/|\/home\/|~\/|file:\/\/)[^\s)`]*/);
  if (hit) problems.push(`${f}: a knowledge page links a path outside the repo (${hit[0]}); cite the public source instead`);
  // A research article named as a path, not linked, is still cited (three were, 2026-12-08).
  // So is one named by its file name alone, or as "the research article/piece" (the review found all three, 2026-12-08).
  // And as "the toolkit's state-axis research": 14 Sources lines did, unseen by the first check (review, 2026-12-08).
  for (const m of read(f).matchAll(new RegExp(`(?<![\\w.\\/-])research\\/[\\w./-]+\\.md${researchNames().length ? `|(?<![\\w./-])(?:${researchNames().join("|")})\\b` : ""}|\\bresearch (?:article|piece|folder)s?\\b|\\btoolkit['’]s (?:[\\w-]+ ){0,2}research\\b(?! (?:article|piece|folder|queue))|github\\.com\\/[\\w.-]+\\/design-system-toolkit\\/(?:blob|tree)\\/[^/\\s)]+\\/research\\b`, "gi")))
    problems.push(`${f}: a knowledge page cites the research article ${m[0]}; cite the primary sources it used instead (toolkit-standard §D 21)`);
  // A design pattern ships with its code counterpart: every section of a pattern page carries a Build part.
  if (/^knowledge\/ui\/patterns\//.test(f)) for (const sec of read(f).split(/^## /m).slice(1))
    if (!/\*\*Build[.:]?\*\*|\*\*Build:?\*\*/.test(sec)) problems.push(`${f}: pattern "${sec.split("\n")[0].trim()}" has no Build part (its code counterpart, toolkit-standard §D 21)`);
  // A component page has one shape: Overview first, its topic sections (each with a Build part), then In Figma,
  // Alignment with code and In code last, each with its parts in order, so every component reads the same way and
  // every Figma build is held to the code (maintainer, 2026-11-16).
  if (/^knowledge\/ui\/components\/(?!README\.md$)/.test(f)) {
    const secs = read(f).split(/^## /m).slice(1).map((s) => ({ name: s.split("\n")[0].trim(), body: s }));
    const names = secs.map((s) => s.name);
    const parts = (body) => [...body.matchAll(/^\*\*([^*]+?)[.:]?\*\*/gm)].map((m) => m[1].trim());
    const shape = { "Overview": ["Use when / don't use", "Anatomy"], "In Figma": ["Layers", "Properties", "Variants and states", "Tokens", "Check", "Sources"], "Alignment with code": ["Structure", "Mapping", "States", "Differences", "Check", "Sources"], "In code": ["Element", "Props", "Check", "Sources"] };
    if (names[0] !== "Overview" || names.at(-3) !== "In Figma" || names.at(-2) !== "Alignment with code" || names.at(-1) !== "In code" || names.length < 5)
      problems.push(`${f}: a component page runs Overview, its topic sections, In Figma, Alignment with code, In code (it has ${names.join(", ") || "no sections"}) (toolkit-standard §D 21)`);
    for (const s of secs) {
      if (shape[s.name]) {
        const have = parts(s.body).filter((p) => shape[s.name].includes(p));
        if (have.join("|") !== shape[s.name].join("|")) problems.push(`${f}: component section "${s.name}" holds ${shape[s.name].join(", ")}, in that order (it has ${have.join(", ") || "none"}) (toolkit-standard §D 21)`);
      } else if (!/^\*\*Build[.:]?\*\*/m.test(s.body)) problems.push(`${f}: component section "${s.name}" has no Build part (its code counterpart, toolkit-standard §D 21)`);
    }
  }
  // Every item carries a weight first on its bullet: a bullet of a Use when, What good looks like, How,
  // Accessibility or Build part, or a bold-led bullet anywhere; Cases, Check and Sources are not items.
  if (!f.endsWith("/README.md")) {
    let label = "", fence = false;
    read(f).split("\n").forEach((l, i) => {
      if (/^\s*```/.test(l)) { fence = !fence; return; }
      if (fence) return;
      if (/^#{1,6} /.test(l)) { label = ""; return; }
      const lab = l.match(/^\*\*([^*]{1,40}?)[.:]?\*\*[.:]?(\s|$)/);
      if (lab) label = lab[1].trim();
      if (!/^- /.test(l) || /^(cases|check|sources)$/i.test(label)) return;
      if (!/^(use when.*|what good looks like|how|accessibility|build|anatomy|layers|properties|variants and states|tokens|structure|mapping|states|differences|element|props)$/i.test(label) && !/^- (\[[^\]]*\] )?\*\*/.test(l)) return;
      if (!/^- \[(required|strong|moderate|weak|contested)\] /.test(l)) problems.push(`${f}:${i + 1}: an item carries no weight; start it with [required], [strong], [moderate], [weak] or [contested] (toolkit-standard §D 21)`);
    });
  }
  // An example is evidence or a consensus of two systems, never invented (toolkit-standard §D 21, maintainer 2026-12-22):
  // a weighed item naming a token (a slash path, a custom property, a dotted name of three parts) carries a link in
  // itself, a house rule it follows, or a section whose Sources cite (a link, a read date); a table's Evidence or
  // Systems cell names two systems at least, by name. Repo paths, file names and MIME types are not tokens.
  if (!f.endsWith("/README.md")) {
    const L = read(f).split("\n");
    const MIME = "(?:text\\/(?:plain|html|css|csv|javascript|markdown)|application\\/(?:json|pdf|xml|javascript|octet-stream|ld\\+json|x-[\\w-]+)|image\\/(?:png|jpeg|gif|webp|avif|svg\\+xml))`";
    const NAME = new RegExp("`((?!(?:bin|tools|plugins|skills|scripts|knowledge|standards|react-dom|figma)\\/)(?!" + MIME + ")[A-Za-z][\\w.-]*(?:\\/[\\w.<>…-]+)+|--[a-z][\\w]*-[\\w-]+|(?![\\w-]+\\.[\\w-]+\\.(?:ts|tsx|js|mjs|json5?|s?css|md|yml|ya?ml|kt|swift|java|rs|less)`)[a-z][\\w-]*\\.[a-z][\\w-]*\\.[\\w-]+(?:\\.[\\w-]+)*)`");
    const LINK = /\]\(https?:\/\//;
    const HOUSE = /\b(?:figma|code|toolkit|design|snapshot|skill)-standard (?:rule|§)/;
    const VAGUE = /^(?:many|most|several|some|others?|common|commonly|various|the rest|all)\b/i;
    // the systems a cell or line names: its distinct capitalised words, the vague ones dropped
    const systems = (t) => new Set((t.replace(/`[^`]*`|\([^)]*\)/g, " ").match(/\b[A-Z][\w.-]*(?: [A-Z][\w.-]*)*/g) || []).filter((w) => !VAGUE.test(w)));
    let fence = false;
    // the Sources line of the section an item sits in: the first one after it, before the next heading
    const sourcesAfter = (i) => { for (let k = i; k < L.length && !/^#{1,3} /.test(L[k]); k++) if (/^\*\*Sources[.:]?\*\*/.test(L[k])) return L[k]; return ""; };
    const section = (i) => { let a = i, b = i; while (a > 0 && !/^#{1,3} /.test(L[a])) a--; while (b < L.length && !/^#{1,3} /.test(L[b + 1] || "# ")) b++; return L.slice(a, b + 1).join("\n"); };
    const checkTable = (rows, at) => {
      const head = rows[0].split("|").map((c) => c.trim().toLowerCase());
      const col = head.findIndex((c) => c === "evidence" || c === "systems");
      if (col > 0) rows.slice(2).forEach((r) => { const cell = (r.split("|")[col] || "").trim(); if (systems(cell).size < 2 || VAGUE.test(cell)) problems.push(`${f}:${at + 1}: an example row rests on fewer than two named systems (${cell || "none"}); a consensus names two at least (toolkit-standard §D 21)`); });
      return col > 0;
    };
    for (let i = 0; i < L.length; i++) {
      if (/^\s*```/.test(L[i])) { fence = !fence; continue; }
      if (fence) continue;
      // every table with an Evidence or Systems column, under an item or not
      if (/^\|/.test(L[i]) && !/^\|/.test(L[i - 1] || "")) { let k = i; while (k < L.length && /^\|/.test(L[k])) k++; if (k - i > 2) checkTable(L.slice(i, k), i); }
      if (!/^- \[(required|strong|moderate|weak|contested)\] /.test(L[i])) continue;
      let j = i + 1;
      while (j < L.length && (/^\s+\S/.test(L[j]) || /^\|/.test(L[j]) || (L[j] === "" && /^\|/.test(L[j + 1] || "")))) j++;
      const text = L.slice(i, j).join("\n");
      const name = text.match(NAME);
      // a page with one Sources line, at its foot, sources the whole page
      const only = L.filter((l) => /^\*\*Sources[.:]?\*\*/.test(l));
      const src = sourcesAfter(i) || (only.length === 1 ? only[0] : "");
      // "files as linked" points at the section's links, so a link anywhere in the section counts for it
      const cited = LINK.test(text) || HOUSE.test(text) || LINK.test(src) || /\b(?:read|fetched) \d{4}-\d\d-\d\d|\bthe [A-Z][\w. ]*? kits?\b/.test(src) || (/\bas linked\b/.test(src) && LINK.test(section(i)));
      if (name && !cited) problems.push(`${f}:${i + 1}: an item names \`${name[1]}\` with no source in it or its section's Sources; an example is what a cited system ships (toolkit-standard §D 21)`);
      const rows = L.slice(i, j).filter((l) => /^\|/.test(l));
      if (rows.length > 2 && !rows.some((r) => /evidence|systems/i.test(rows[0])) && rows.some((r) => NAME.test(r))) problems.push(`${f}:${i + 1}: an example table names tokens with no Evidence or Systems column; each row names the systems it rests on (toolkit-standard §D 21)`);
    }
  }
  // Its relative links resolve: two profile pages pointed one level above the repo for a day.
  // And their anchors name a heading the page has (GitHub's slug: lower case, punctuation dropped, spaces to hyphens).
  const slugs = (md) => new Set([...md.matchAll(/^#{1,6} +(.+)$/gm)].map(([, h]) => h.trim().toLowerCase().replace(/[^\p{L}\p{N}_\- ]/gu, "").replace(/ /g, "-")));
  for (const [, target, anchor] of read(f).matchAll(/\]\((?!https?:|mailto:)([^)#\s]*)(?:#([^)\s]+))?\)/g)) {
    const to = target ? join(dirname(f), target) : f;
    if (to.startsWith("..") || !existsSync(join(ROOT, to))) { problems.push(`${f}: a knowledge page links ${target}, which does not resolve in the repo`); continue; }
    // A research article is research too, never a source: the page cites the primary sources it used (maintainer, 2026-12-08).
    if (to === "research" || to.startsWith("research/")) { problems.push(`${f}: a knowledge page cites the research article ${target}; cite the primary sources it used instead (toolkit-standard §D 21)`); continue; }
    if (anchor && to.endsWith(".md") && !slugs(read(to)).has(decodeURIComponent(anchor))) problems.push(`${f}: a knowledge page links ${target}#${anchor}, a heading ${to} does not have`);
  }
}
// An item word for word on three or more component pages says nothing particular to any of them: it is a
// standard's rule restated, which §D 21 cuts (one line sat on 21 pages, 2026-11-16).
{
  const seen = new Map();
  for (const f of knowledgePages.filter((x) => /^knowledge\/ui\/components\/(?!README\.md$)/.test(x)))
    // an item is its bullet and what it carries below it (a nested list, a mapping table), up to the next line at its own level
    for (const l of new Set(read(f).split(/\n(?=\S)/).filter((l) => /^- \[(required|strong|moderate|weak|contested)\] /.test(l)).map((l) => l.trimEnd()))) seen.set(l, (seen.get(l) || []).concat(f));
  for (const [l, fs] of seen) if (fs.length >= 3) problems.push(`${fs.join(", ")}: the same item on ${fs.length} component pages, "${l.slice(0, 80)}…": a rule restated says nothing of the component; cut it, or say what is particular to each (toolkit-standard §D 21)`);
}

// ─── settings (§C clause F) ──────────────────────────────────────────────────
const settingsPath = "standards/audit-settings.json";
// The sections a library's settings group its keys into (projects.cjs SECTIONS), plus
// `interface`, a project's own group read by tools/ui-check/check.mjs rather than the merge;
// and the derived keys the merge writes into the flat object tools read.
const SECTIONS = ["variants", "naming", "pages", "tokens", "components", "interface"];
let defaults = {}, keys = { project: {}, library: {}, optionOrder: {}, derived: {} };
for (const sec of SECTIONS) keys[sec] = {};
try { const s = JSON.parse(read(settingsPath)); defaults = s["audit-defaults"] || {}; keys = Object.assign(keys, s["audit-keys"] || {}); }
catch (e) { problems.push(`${settingsPath}: ${e.message}`); }
// The naming preferences are their own standards file, not an audit setting; checked here as one more section.
const namingPath = "standards/naming-preferences.json";
try { const n = JSON.parse(read(namingPath)); if (defaults.naming) problems.push(`${settingsPath}: a naming section; naming preferences live in ${namingPath}`); defaults.naming = n.preferences || {}; keys.naming = n.keys || {}; }
catch (e) { problems.push(`${namingPath}: ${e.message}`); }
// Every key a tool may read from the flat object: each section's, and the derived ones.
const flatKeys = Object.assign({}, ...SECTIONS.map((sec) => keys[sec] || {}), keys.derived || {});
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// Two-space JSON with short arrays of plain values on one line, the block's own style.
export const format = (v) => JSON.stringify(v, null, 2).replace(/\[\s*\n([^\[\]{}]*?)\n\s*\]/g, (m, body) => { const items = body.split(/,\s*\n/).map((x) => x.trim()); return items.every((x) => x.length <= 60) ? "[" + items.join(", ") + "]" : m; });
for (const sec of SECTIONS) for (const k of Object.keys(defaults[sec] || {})) if (!(k in (keys[sec] || {}))) problems.push(`${settingsPath}: audit-defaults ${sec}.${k} is not in audit-keys`);
for (const k of Object.keys(defaults)) if (!["optionOrder", "codeProps", "frameworks", ...SECTIONS].includes(k)) problems.push(`${settingsPath}: audit-defaults ${k} is not a section the merge reads`);
for (const k of Object.keys(defaults.codeProps || {})) if (!(k in (keys.codeProps || {}))) problems.push(`${settingsPath}: audit-defaults codeProps.${k} is not in audit-keys`);
// a framework's profile (projects.cjs auditContext gives it to the library whose `framework` names it): each field registered
for (const [fw, profile] of Object.entries(defaults.frameworks || {})) for (const k of Object.keys(profile || {})) if (!(k in (keys.frameworks || {}))) problems.push(`${settingsPath}: audit-defaults frameworks.${fw}.${k} is not in audit-keys`);

// Every project the contract finds; a test's fixture root keeps its own projects/.
const projectDocs = ROOT === REPO
  ? homes().map((h) => ({ label: h.name, doc: join(h.home, "design-system-context.md") }))
  : (has("projects") ? readdirSync(join(ROOT, "projects")) : []).map((label) => ({ label, doc: join(ROOT, "projects", label, "design-system-context.md") })); // projects-path: a test fixture tree
for (const { label, doc } of projectDocs) {
  if (!existsSync(doc)) continue;
  const md = readFileSync(doc, "utf8");
  // an override's ruling may sit in decisions.md beside the document (toolkit-standard §D 12): its Overrides lines count
  const withDecisions = md + (existsSync(join(dirname(doc), "decisions.md")) ? "\n" + readFileSync(join(dirname(doc), "decisions.md"), "utf8") : "");
  if (/```json\S*\s+audit-settings/.test(md) && !fenced(md, "audit-settings")) { problems.push(`${doc}: an audit-settings fence the parser cannot read`); continue; }
  const raw = fenced(md, "audit-settings");
  if (!raw) continue;
  let settings;
  try { settings = JSON.parse(raw); } catch (e) { problems.push(`${doc}: audit-settings is not valid JSON: ${e.message}`); continue; }
  for (const k of Object.keys(settings)) if (!(k in keys.project)) problems.push(`${label}: top-level key ${k} is not in audit-keys (project)`);
  // A value that differs from a house default overrides the rule its key serves (the
  // key's description names it), so the document declares it: derived, never remembered.
  const declared = new Set([...withDecisions.matchAll(/\*\*Overrides:\*\* +([a-z]+-standard rule \d+)/g)].map((m) => m[1]));
  const owed = new Map();
  const ruleOf = (desc) => [...String(desc || "").matchAll(/([a-z]+-standard rule \d+)/g)].map((m) => m[1]);
  // A routed component library with no settings entry is audited by nobody's rules.
  const removed = [], empty = [];
  // (a setting its library is asked to state itself, answered in the house's words or some of them: an answer, no override and no copy)
  const answers = (k, v, house) => ASKED.includes(k) && (same(v, house) || (!!v && Array.isArray(v) === Array.isArray(house) && Object.keys(v).length > 0 && Object.entries(v).every(([x, said]) => (Array.isArray(house) ? house.includes(said) : typeof house === "object" && same(said, house[x])))));
  for (const [fk, lib] of Object.entries(settings.libraries || {})) {
    for (const sec of SECTIONS) for (const [k, v] of Object.entries(lib[sec] || {})) if (defaults[sec] && k in defaults[sec] && !same(v, defaults[sec][k]) && !answers(k, v, defaults[sec][k]))
      for (const r of ruleOf((keys[sec] || {})[k])) if (!declared.has(r)) owed.set(r, (owed.get(r) || []).concat(`${sec}.${k}`));
    for (const [k, v] of Object.entries(lib.optionOrder || {})) if (defaults.optionOrder && k in defaults.optionOrder && !same(v, defaults.optionOrder[k]))
      for (const r of ruleOf(keys.optionOrder[k] || keys.optionOrder["<axis name>"])) if (!declared.has(r)) owed.set(r, (owed.get(r) || []).concat(`optionOrder.${k}`));
    const at = label + " " + (lib.name || fk);
    for (const k of Object.keys(lib)) if (!(k in keys.library)) problems.push(`${at}: library key ${k} is not in audit-keys`);
    for (const sec of SECTIONS) for (const k of Object.keys(lib[sec] || {})) {
      if (!(k in (keys[sec] || {}))) problems.push(`${at}: ${sec}.${k} is not in audit-keys`);
      else if (defaults[sec] && k in defaults[sec] && same(lib[sec][k], defaults[sec][k]) && !answers(k, lib[sec][k], defaults[sec][k])) removed.push([fk, sec, k, `${at}: ${sec}.${k} restates the house default`]);
    }
    for (const k of Object.keys(lib.optionOrder || {})) {
      const house = (defaults.optionOrder || {})[k];
      if (house && same(lib.optionOrder[k], house)) removed.push([fk, "optionOrder", k, `${at}: optionOrder.${k} restates the house default`]);
    }
    if (lib.optionOrder && !Object.keys(lib.optionOrder).length) empty.push(`${at}: an empty optionOrder`);
  }
  // A project's naming preferences are their own block, one for the project, never a library's section.
  for (const [fk, lib] of Object.entries(settings.libraries || {})) if (lib.naming) problems.push(`${label} ${lib.name || fk}: a naming section in audit-settings; a project's naming preferences go in its naming-preferences block`);
  const rawNaming = fenced(md, "naming-preferences");
  if (rawNaming) {
    let naming = {};
    try { naming = JSON.parse(rawNaming); } catch (e) { problems.push(`${doc}: naming-preferences is not valid JSON: ${e.message}`); }
    for (const [k, v] of Object.entries(naming)) {
      if (!(k in keys.naming)) problems.push(`${label}: naming-preferences ${k} is not in ${namingPath}`);
      else if (same(v, defaults.naming[k])) problems.push(`${label}: naming-preferences ${k} restates the house preference`);
      else for (const r of ruleOf(keys.naming[k])) if (!declared.has(r)) owed.set(r, (owed.get(r) || []).concat(`naming-preferences ${k}`));
    }
  }
  // A project's own interface limits (design-standard) sit at the top level, not under a library.
  for (const [k, v] of Object.entries(settings.interface || {})) {
    if (!(k in (keys.interface || {}))) problems.push(`${label}: interface.${k} is not in audit-keys`);
    else if (same(v, (defaults.interface || {})[k])) problems.push(`${label}: interface.${k} restates the house default`);
    else for (const r of ruleOf(keys.interface[k])) if (!declared.has(r)) owed.set(r, (owed.get(r) || []).concat(`interface.${k}`));
  }
  for (const [r, ks] of owed) problems.push(`${doc}: ${[...new Set(ks)].join(", ")} differ${ks.length > 1 ? "" : "s"} from the house default, so the document declares "**Overrides:** ${r} — <why>"`);
  if (!removed.length && !empty.length) continue;
  if (!FIX) { for (const r of removed) problems.push(r[3] + " (run with --fix)"); for (const e of empty) problems.push(e + " (run with --fix)"); continue; }
  if (isDirty(doc)) { skipped.push(`${doc}: has uncommitted changes, so its restated settings wait for --fix after it is committed`); continue; }
  for (const [fk, section, k] of removed) delete settings.libraries[fk][section][k];
  for (const lib of Object.values(settings.libraries || {})) for (const sec of ["optionOrder", ...SECTIONS]) if (lib[sec] && !Object.keys(lib[sec]).length) delete lib[sec];
  // Remove only the healed lines, so the block keeps its author's layout; reformat whole only if that fails.
  const fence = md.match(/```json[ \t]+audit-settings[ \t]*\r?\n/);
  const start = fence.index + fence[0].length, end = md.indexOf("```", start);
  let body = md.slice(start, end);
  for (const [fk, section, k] of removed) {
    const atKey = body.indexOf(JSON.stringify(fk) + ":");
    const sec = atKey < 0 ? -1 : body.indexOf(JSON.stringify(section) + ":", atKey);
    if (sec < 0) continue;
    const m = new RegExp("\\n[ \\t]*" + esc(JSON.stringify(k)) + ":\\s*").exec(body.slice(sec));
    if (!m) continue;
    // The value runs to its matching bracket when it opens one, else to the line's end.
    let i = sec + m.index + m[0].length, depth = 0, inStr = false;
    for (; i < body.length; i++) {
      const ch = body[i];
      if (inStr) { if (ch === "\\") i++; else if (ch === '"') inStr = false; continue; }
      if (ch === '"') inStr = true;
      else if (ch === "[" || ch === "{") depth++;
      else if (ch === "]" || ch === "}") { if (depth === 0) break; depth--; if (depth === 0) { i++; break; } }
      else if ((ch === "," || ch === "\n") && depth === 0) break;
    }
    body = body.slice(0, sec + m.index) + body.slice(body[i] === "," ? i + 1 : i);
  }
  body = body.replace(/,(\s*\n\s*[}\]])/g, "$1").replace(/\n[ \t]*"(?:optionOrder|variants|naming|pages|tokens|components)": \{\s*\},?/g, "").replace(/,(\s*\n\s*[}\]])/g, "$1");
  let parsed = null;
  try { parsed = JSON.parse(body); } catch { /* still not JSON after the cuts: rewritten from the settings below */ }
  if (!parsed || !same(parsed, settings)) body = format(settings) + "\n";
  writeFileSync(doc, md.slice(0, start) + body + md.slice(end));
  for (const r of removed) healed.push(r[3].replace("restates", "removed, it restated"));
  for (const e of empty) healed.push(e.replace("an empty", "removed an empty"));
}

// Every skill script and scanner, and every tool and plugin, applies values that belong in the settings
// (§C F), found from the tree so a new one is covered the day it lands; tests, fixtures and vendored code
// are not readers. A tool's own words (a column label, a severity glyph) are allowlisted with the reason.
const SCANNERS = process.env.STANDARDS_SCANNERS ? process.env.STANDARDS_SCANNERS.split(",")
  : git(["ls-files", "skills/*/scripts/*.js", "skills/*/scripts/*.mjs", "skills/*/scripts/*.cjs", "skills/*/scanner/*.js",
    "tools/*.js", "tools/*.mjs", "tools/*.cjs", "plugins/*/code.js", "plugins/*/ui.html"]).split("\n")
    .filter((f) => f && !/\/test[-.]|\/tests?\/|\/fixtures?\/|\/vendor\/|\.min\.js$/.test(f) && has(f));
// Files whose settings arrive as `opts`, with the arguments derived from settings or evidence rather than keys.
const OPTS = process.env.STANDARDS_OPTS ? JSON.parse(process.env.STANDARDS_OPTS) : {
  "skills/figma-components-audit/scripts/probes.js": ["states", "focus", "rest", "slotName", "parts", "receipt", "ownOf", "sources", "lookups", "overrides", "mainCache", "trace", "verdicts"],
};
let allow = {};
if (has("tools/toolkit-check/settings-allowlist.json")) {
  try { allow = JSON.parse(read("tools/toolkit-check/settings-allowlist.json")); } catch (e) { problems.push(`tools/toolkit-check/settings-allowlist.json: ${e.message}`); }
}
for (const [rel, entries] of Object.entries(allow)) {
  if (!has(rel)) { problems.push(`settings-allowlist: ${rel} does not exist; remove its entries`); continue; }
  for (const a of entries) if (!read(rel).includes(a.literal)) problems.push(`settings-allowlist: ${rel} no longer contains ${JSON.stringify(a.literal)}; remove the entry`);
}
// What a *Checked:* string must be found in: the file with its comments removed, so a
// check deleted with only its comment left behind no longer counts (tools/shared/strip.mjs).
function executable(rel) { return stripComments(rel, read(rel)); }
// A skill's script runs on its own when its header's `@runs:` names a file in this repo whose
// code loads it: the runner exists and says the script's name. "@runs: a session" names nothing.
function runsOnItsOwn(rel) {
  const m = read(rel).slice(0, 800).match(/@runs:([^\n]*)/);
  if (!m) return false;
  const runners = (m[1].match(/[\w.-]+\/[\w./-]+\.(?:mjs|cjs|js|sh)/g) || []).filter(has);
  return runners.some((r) => stripComments(r, read(r)).includes(basename(rel)));
}
const houseValues = new Set();
// Values under three characters (`md`, `sm`) are skipped: they collide with ordinary code too often to mean anything.
for (const v of SECTIONS.flatMap((sec) => Object.values(defaults[sec] || {}))) for (const x of [].concat(v)) if (typeof x === "string" && x.trim().length >= 3 && !/^[\^\[]/.test(x)) houseValues.add(x);
for (const [k, v] of Object.entries(defaults.optionOrder || {})) { if (!k.startsWith("(")) houseValues.add(k); for (const x of v) if (!/^(True|False)$/.test(x) && x.length >= 3) houseValues.add(x); }
const houseEmoji = [...new Set([...houseValues].flatMap((x) => [...x].filter((ch) => /\p{Extended_Pictographic}/u.test(ch)).map((ch) => ch.codePointAt(0).toString(16))))];
const words = [...houseValues].filter((x) => /^[A-Z][A-Za-z]{2,}$/.test(x));
// Numbers: a house value that is a measuring width (`interface.viewportWidth`, `phoneWidth`) is distinctive
// enough that a literal of it in code is that setting copied; smaller ones (12, 24) are ordinary arithmetic.
const houseNumbers = Object.entries(defaults.interface || {}).filter(([k, v]) => /Width$/.test(k) && typeof v === "number").map(([k, v]) => [k, v]);
for (const rel of SCANNERS) {
  if (!has(rel)) { problems.push(`${rel}: listed scanner is missing`); continue; }
  // the audit's own scripts: settings arrive as TOKENS, and a finding they write names the setting (below)
  const scanner = !/^(tools|plugins)\//.test(rel);
  // a sync-generated block is its sources copied, and they are scanned where they live (plugins/audit-lite/sync.mjs --check)
  let src = code(read(rel).replace(GENERATED, (m) => m.replace(/[^\n]/g, "")));
  if (scanner) for (const m of src.matchAll(/\b(?:T|TOK|TOKENS)(?:\.([A-Za-z_]\w*)|\[["'`]([^"'`]+)["'`]\])/g))
    if (!((m[1] || m[2]) in flatKeys)) problems.push(`${rel}: reads settings key ${m[1] || m[2]}, which is not in audit-keys`);
  if (OPTS[rel]) for (const m of src.matchAll(/\bopts\.([A-Za-z_]\w*)/g))
    if (!(m[1] in flatKeys) && !OPTS[rel].includes(m[1])) problems.push(`${rel}: reads opts.${m[1]}, which is neither in audit-keys nor a derived argument`);
  for (const a of allow[rel] || []) src = src.split(a.literal).join("");
  const emoji = src.match(/\p{Extended_Pictographic}/gu);
  if (emoji) problems.push(`${rel}: literal ${[...new Set(emoji)].join(" ")} in code; a marker belongs in the settings (or the allowlist, with a reason)`);
  const strings = [...src.matchAll(/(["'`])((?:(?!\1)[^\\]|\\.)*)\1/g)].map((m) => m[2]);
  const quoted = strings.filter((x) => houseValues.has(x));
  const regexes = regexesOf(src);
  for (const body of regexes) for (const w of words) if (new RegExp("(^|[^A-Za-z])" + w + "([^A-Za-z]|$)").test(body)) quoted.push(w);
  // In a longer string a house word is ordinary English ("Text styles") unless it is variant syntax ("State=Rest").
  for (const body of strings.filter((x) => !houseValues.has(x))) for (const w of words) if (new RegExp("(^|[^A-Za-z])" + w + "=").test(body)) quoted.push(w);
  for (const e of houseEmoji) if (new RegExp("\\\\u\\{?" + e + "\\b", "i").test(src)) quoted.push("an escaped " + String.fromCodePoint(parseInt(e, 16)));
  if (quoted.length) problems.push(`${rel}: quotes the house value${quoted.length > 1 ? "s" : ""} ${[...new Set(quoted)].map((x) => JSON.stringify(x)).join(", ")} in code; read it from the settings (or allowlist it, with a reason)`);
  const numbers = houseNumbers.filter(([, v]) => new RegExp("(?<![\\w.])" + v + "(?![\\w.])").test(src.replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g, '""')));
  if (numbers.length) problems.push(`${rel}: writes the house ${numbers.map(([k, v]) => `${k} (${v})`).join(", ")} as a number in code; read it from the settings (or allowlist it, with a reason)`);
  if (!scanner) continue;
  const cite = src.match(new RegExp("\\b(?:" + names.join("|") + ") rule \\d+" + (stems.length ? "|" + stems.map(esc).join("|") + " \\d+" : "")));
  if (cite) problems.push(`${rel}: writes "${cite[0]}" into what it outputs; a finding names the setting, not a standard's numbering`);
}
// every rule of the ecosystem part is on a principle's `Rules:` line (§D 0), which is itself the list and a retired one is none
if (has("standards/toolkit-standard.md")) {
  const md = read("standards/toolkit-standard.md"), list = principles(md);
  const on = new Set(list.flatMap((p) => [...p.rules.matchAll(/§D (\d+)/g)].map((m) => m[1])));
  if (list.length) for (const r of rulesOf("toolkit-standard", md)) if (/^\d+$/.test(r.handle) && r.handle !== "0" && !retiredHandles["toolkit-standard"].has(r.handle) && !on.has(r.handle))
    problems.push(`toolkit-standard §D ${r.handle}: on no principle's "Rules:" line (§D 0); add it to the one it serves`);
}

// every section of a knowledge page on code has a rule or a written reason for having none, and the list names nothing gone
const COVERAGE = "standards/code-coverage.json", CODE_PAGES = "knowledge/code";
if (has(CODE_PAGES) && !has(COVERAGE)) problems.push(`${COVERAGE}: missing; it names the owner of every section of ${CODE_PAGES}`);
if (has(COVERAGE)) {
  const { kinds = {}, pages = {} } = JSON.parse(read(COVERAGE)), dir = CODE_PAGES;
  const judge = (at, owner) => {
    if (!owner || !owner.length) return problems.push(`${COVERAGE}: ${at} has neither a rule nor a reason; name the rule that owns it, or "<kind> — <why>"`);
    if (typeof owner === "string") {
      const [, kind, why] = owner.match(/^(\S+) — (\S.*)$/) || [];
      if (!why || !Object.hasOwn(kinds, kind)) problems.push(`${COVERAGE}: ${at} says "${owner}"; a reason is "<kind> — <why>", its kind one of ${Object.keys(kinds).join(", ")}`);
      return;
    }
    // a rule that does not exist, or is retired, is the citation check's above, which reads this file too
    for (const rule of owner) if (!handles[(rule.match(/^(\S+) (?:§[A-Z] )?\S+$/) || [])[1]]) problems.push(`${COVERAGE}: ${at} names "${rule}", which is no "<standard> <rule>"`);
  };
  const there = has(dir) ? readdirSync(join(ROOT, dir)).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3)) : [];
  for (const page of Object.keys(pages)) if (!there.includes(page)) problems.push(`${COVERAGE}: lists ${page}, which is no page of ${dir}`);
  for (const page of there) {
    const owner = pages[page], text = unfence(read(`${dir}/${page}.md`));
    if (!owner || typeof owner === "string" || Array.isArray(owner)) {
      if (owner && text.includes("[required]")) problems.push(`${COVERAGE}: ${page} has [required] lines and one answer for the whole page; name each section's owner`);
      judge(page, owner); continue;
    }
    const sections = [...text.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim());
    for (const s of sections) judge(`${page}: ${s}`, owner[s]);
    for (const s of Object.keys(owner)) if (!sections.includes(s)) problems.push(`${COVERAGE}: ${page} lists "${s}", which is no section of it`);
  }
}

const READERS = SCANNERS.concat(process.env.STANDARDS_READERS ? process.env.STANDARDS_READERS.split(",") : ["tools/figma-audit/server.mjs", "tools/snapshot/projects.cjs", "tools/docs-site/src/lib/project.js", "tools/ui-check/check.mjs"]);
const readSrc = READERS.filter(has).map((r) => code(read(r))).join("\n");
for (const sec of [...SECTIONS, "derived"]) for (const k of Object.keys(keys[sec] || {}))
  if (!new RegExp("\\b" + k + "\\b").test(readSrc)) problems.push(`audit-keys: ${sec}.${k} is registered but nothing reads it; remove it or write the check`);

for (const h of healed) console.log("healed  " + h);
for (const s of skipped) console.log("skipped " + s);
for (const p of problems) console.log("FAIL    " + p);
const tail = (healed.length ? ` (${healed.length} healed)` : "") + (skipped.length ? ` (${skipped.length} heal(s) skipped)` : "") +
  `; ${counted.filter((i) => i.bad).length} rule(s) *Reviewed:* with no *Checked:*`;
console.log(problems.length ? `${problems.length} problem(s)${tail}` : `standards clean${tail}`);
process.exit(problems.length ? 1 : 0);
