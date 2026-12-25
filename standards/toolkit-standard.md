# Toolkit standard — the root every other standard defers to

**Version 2.145.0** — history in [`changelog/toolkit-standard.md`](changelog/toolkit-standard.md).

What holds for everything the toolkit contains, whatever kind of thing it is: how a rule is admitted, enforced, tested, changed and retired (§C), and how the parts hold together as one system (§D). Anything common to two standards belongs here and nowhere else.

| Standard | Governs | Cite as |
|---|---|---|
| `toolkit-standard.md` (this file) | Rules, standards and the ecosystem | `toolkit-standard §C clause <letter>`, `toolkit-standard §D <n>` |
| [`skill-standard.md`](skill-standard.md) | A skill, a plugin | `skill-standard §A clause <letter>`, `skill-standard §B <n>` |
| [`figma-standard.md`](figma-standard.md) | How a library is built in Figma, and every name in it, which code takes as written | `figma-standard rule N` |
| [`snapshot-standard.md`](snapshot-standard.md) | A design file's path to a stored snapshot | `snapshot-standard rule N` |
| [`code-standard.md`](code-standard.md) | The front-end code a project ships | `code-standard rule N` |
| [`design-standard.md`](design-standard.md) | How an interface looks, behaves and reads: UX, interaction, visual, content, accessibility | `design-standard rule N` |

Guidance past the rules, fundamentals and patterns with their sources, is in [`knowledge/`](../knowledge/README.md) (§D 21). The values tools read from the standards (defaults and the registry of settings keys) are in [`audit-settings.json`](audit-settings.json); each standard's history is in [`changelog/`](changelog/); the cases that test the standards are in [`tests/cases.md`](tests/cases.md).

**Precedence.** An explicit instruction in the session outranks every standard for the work it asks for, never the toolkit's own process: where a request made for one moment would build a worse process into the toolkit (a second owner of a fact, a patch, a step skipped by a gate or a test, a run nobody owns), the best process is built, the clash is said in one line with its reason, and the request's aim is met within that process (the maintainer, 2026-12-20: "adopt the best processes for the toolkit even if they contradict a particular demand from me that might had been for a specific moment"). A project's context document decides the facts about that project, and overrides a figma, naming or code rule with a dated ruling and an `**Overrides:**` line (clause C). Where this file and a specific standard disagree on a rule's substance, the specific standard wins and this file has a bug.

---

## Part C · Rules and standards

*Cited as `toolkit-standard §C clause <letter>`.* This part governs form, never content: whether a naming rule is right is figma-standard's question; whether it states its reason, carries a handle and says how it is enforced is this one's.

### A — A version, and a history that only records

Each standard carries `**Version X.Y.Z**` under its H1, and its history in `standards/changelog/<standard>.md`: one line per version, newest first, saying what changed. A standard changed since origin/main moves its version. A reason, a decision or a constraint lives in the rule it belongs to, never only in the history; the history is reference, read when someone asks when something changed.

*Why:* decisions written into changelog entries stopped governing anything: the rule they qualified read the same, so the next reader followed the rule and missed the decision. 25 KB of one standard's 74 KB was history, much of it reasoning its rules did not carry.

*Checked:* `tools/toolkit-check/check-standards.mjs` "history runs newest first"; `tools/toolkit-check/check-standards.mjs` "changed since origin/main and the version went from"; `tools/toolkit-check/check-standards.mjs` "one line of reference".

### B — Scope and precedence declared, and kept true

The H1 states what the file governs after an em dash. The body states what outranks it. When scope moves, every citation to it moves in the same commit; a standard citing a section of another file by its heading, the file's path then the heading in italics, names a heading that file has.

*Why:* a stale scope line routes a reader away from the standard that governs the thing; one claimed "plugins have no standard yet" while a plugin standard sat at v1.4.2. Two of §D 1's and §D 13's pointers named `README.md` sections that had moved to other READMEs, and no rule handle showed it.

*Checked:* `standards/tests/check.sh` "H1 states no scope"; `tools/toolkit-check/check-standards.mjs` "a heading that file does not have".

### C — Every rule carries a handle, its reason and its evidence

- **Handle**: a number, or a letter for a clause, unique in its standard. A citation always names the standard (`figma-standard rule 9`), so a handle means one thing everywhere. Handles are retired, never renumbered or reused inside a standard: a withdrawn rule keeps a tombstone naming its date and successor.
- **Reason** (*Why:*): why the rule exists, not the rule in other words.
- **Evidence**: the run, incident or observation that admitted it. Cite the incident, never the project. A rule with no incident states its mechanism instead, labelled `(Mechanism, not an incident.)`, and never invents one; "this has always seemed right" is an honest weak evidence line; no line at all is imported opinion. Evidence found wrong is corrected in place, with a patch version, even when the rule does not depend on it.
- **A convention drawn in files** names every marker those files use: the next reader applies the prose, not the file.
- **Coverage**, for a rule meant to hold across projects, is computed, never recorded: a project overrides a rule with a line `**Overrides:** <standard> rule N — <why>` in its context document, and `grep -hE '\*\*Overrides:\*\* +[a-z]+-standard rule +[0-9]+' ~/Projects/*/figma-design-system/design-system-context.md` lists every override. Silence means agreement.

*Why:* bare rules cannot be defended, revised or retired, because nobody can reconstruct what they answered; a renumbered handle keeps resolving, to a different rule, and no reader notices.

*Checked:* `tools/toolkit-check/check-standards.mjs` "a rule its standard does not have"; `tools/toolkit-check/check-standards.mjs` "has no *Why:*".

*Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — the evidence line, when a rule is admitted or changed: whether a run proved it is a judgement no script makes.

### D — Every rule says how it is enforced

Each rule ends with one of two markers, and a rule without either is refused, never counted as debt: a rule with no check is a rule nobody sees broken.

- `*Checked:*` names what fails or warns when the rule is broken. It opens with pairs, `` `path` "string" `` or `` `path` `symbol` ``, joined by `;`; each is verified: the file exists and its code, comments removed, still holds the string; a skill's file must be a test `bin/check` runs, or say in its header what runs it (`@runs:`), since a script a session pastes checks nothing on its own. The first thing that is not a pair ends them, and what follows is prose that checks nothing, so a string meant as a check carries its own path; a `;` promises a pair, so what follows one is a pair or is refused, and a string holds no double quote. Comment removal is per file type and best effort: a regex literal holding a lone quote, or a quote inside a shell comment, can defeat it. A grammar rather than a reading of prose, because four review rounds each found a prose list the reading missed.
- `*Reviewed:*` names the moment a person or agent reads it, and opens, like `*Checked:*`, with the pair that names the file prompting that reading, so the moment is concrete: a step of the closing pass (`bin/closing`), an audit skill's step, a check's warning.

A judgement rule says so; a tool reporting on one is advisory and stays out of any blocking gate. How many there are may only fall (`G1`, §D 0): a new one comes with an old one checked or retired.

*Why:* an unenforced rule is obeyed by whoever remembers it. Three standards marked enforcement three different ways, and one in a separate file, so a moved check left its rule claiming coverage nobody gave. "Not yet translated" sat in a contract for a fortnight as a permanent exemption until its reasons became a closed list with a gate, and a waiver model with no staleness check gathered 109 dead waivers in one repo.

When a review names a class of defect, the deliverable is a check that refuses the class; fixing the listed instances leaves it open, and it returns.

*Checked:* `tools/toolkit-check/check-standards.mjs` "has no enforcement marker".

### E — Checkable rules have cases

`standards/tests/cases.md` holds a case per checkable clause, with a fixture and an assertion, and records when the cases were last walked: executed, exit code observed.

*Why:* a rule no case can falsify is a rule nothing stops from regressing.

*Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — when a standard changes, at step 4 of the lifecycle below.

### F — Logic in code, values in settings

A tool holds logic only. Every value it applies (an axis name, a marker, a scale, a threshold) is a key registered in `audit-settings.json`'s `audit-keys`, with the house's answer in `audit-defaults` where the house has one, merged under a project's `audit-settings`. A check whose key is absent does not run; it never borrows a value. A project never restates a house value.

*Why:* a value hard-coded in a shared tool is one project's answer applied to the next; it produced 157 confident, wrong findings in a single scan.

*Checked:* `tools/toolkit-check/check-standards.mjs` "is not in audit-keys"; `tools/toolkit-check/check-standards.mjs` "restates the house default".

### The lifecycle of a rule

1. **Admit.** A rule enters when a real run proves it, or when the maintainer decrees it (`Maintainer-decreed <date>` in its evidence). A decreed rule's cross-project check is verification, not admission: it is recorded as owed until run, never assumed. External material is a candidate until a run here confirms it, and a standard may set a higher bar and say so (code-standard keeps a lesson from a single run as a candidate where a rule from it would be premature). Both front-end standards keep their candidates in the knowledge pages (§D 21), not in the standard.
2. **Enforce.** Write its marker (clause D) and, if a tool applies a value, its key (clause F).
3. **Test.** A checkable rule gets its case (clause E).
4. **Change.** Edit the rule, its reason and evidence; check every citation still reads true (`git grep -n "<standard> rule N"`, the whole repo, because tools, READMEs and project documents cite rules too); walk the cases; bump the version and add one history line, in the same commit.
5. **Retire.** Replace the rule with a tombstone (`7. *Retired YYYY-MM-DD: superseded by rule 12.*`); its number is never reused, and a citation to it is reported.

### Verifying

```sh
node tools/toolkit-check/check-standards.mjs   # handles, markers, citations, settings; run by bin/check with --fix
standards/tests/check.sh                # versions, scope lines, markdown shape
```

---

## Part D · The ecosystem

*Cited as `toolkit-standard §D <number>`.*

Governs the toolkit as a whole: how work is divided between the toolkit and a
project, what may exist twice, what a project may decide for itself, and how
what one project learns reaches the others. The other standards govern a kind
of thing — a skill, a plugin, a standard, the snapshot chain, the design
defaults, the code defaults. This one governs the relationships between them,
which is where the expensive failures have been.

**Each rule says how it is enforced**, in the form §C clause D sets.

### 0 · Check the standards before the work, and again after it

**Every piece of work in every repo begins and ends at the standards.** Before:
read the one that governs what you are touching, ask §D 1, §D 2 and §D 5 (does the
toolkit already own this job; would the next project want what I am about to
write; is a new reader about the stored state or the present); for new UI work, read the knowledge pages for what it builds (§D 21), and for any other code, code-standard; and run the repo's check so the state you inherited is known — a red
you did not cause is a finding, not a mess to step into. After: run it again,
walk the cases of whatever changed, bump the version and write the changelog
line in the same commit.

**Read before the first edit, and named at the commit.** The edit hook refuses a session's first change in each area once, handing over that area's rule list, unless a section of the standard the area answers to has been opened in the caller's own transcript (a subagent's in its own, never the session's); the retry passes, opened or not, so a page that cannot be read never blocks the work. Opened means shown, as `tools/claude-hooks/opened.mjs` reads it: a Read reaching it, `sed -n` by range or pattern, `cat`, `head`, `tail`, or `grep` with `-A`, `-B` or `-C` reaching it; a plain grep, a write or an agent's prompt naming it is not. A shell call is a change by the files it writes, so a probe, a scratch file outside the repo or a git restore is never held. A toolkit interface file (`toolkitUi`) waits the same way for a design fundamentals page (`knowledge/ui/design/`), and a project's `snapshot.config.json` and its push and commit shims answer to §D 13. A toolkit commit carries a `Rules:` trailer, read as git reads trailers, naming the rules the change applied, each a citation that resolves (`tools/toolkit-check/rules.mjs`) in the commit's own checkout and whose section the session opened, or `Rules: none — <why>` naming the rule judged not to apply; the commit is refused until it does. The review a push owes is handed the touched areas' rule lists and, in the toolkit, those lines, and names each rule that applies and no line lists. A branch begun before these gates landed (`tools/shared/gate-base.mjs`: its base on origin/main lacks the gate's file) is warned, not refused. Each read refusal is a line of the state folder's `toolkit-read-refusals.jsonl`, so how often it fires is counted.

**The principles.** Every rule of this part, this one aside, is on the `Rules:` line of one or more (`check-standards.mjs` holds it). A principle is a heading; what is held is its parts, each one sentence that can be false: counted (its id, the script that counts it, fewer is better), or held by a test that passes or fails; a part that says "no check" is red. `node tools/toolkit-check/principles.mjs` prints today's numbers; none is written here. `bin/check` compares each counter's items with origin/main's, both trees read by this tree's counters, and refuses an item newly bad or worse, one no longer counted while its file still holds it, and a part taken off, left with no check or counted by another script; an item gone with its file is no loss. A counter whose own file changed is run as origin/main has it too, on this tree: an item only the new one lets go is red until that file says `counts less (<date>, <id>): <why>`, naming the counter it excuses and no other, dated origin/main's day or later. A part, or an item of one, that nothing in the tree lets its counter read is said as not measured with its reason, never counted bad or good; it is refused where origin/main's was measured. One trade is accepted, §C clause D's: a new rule nothing checks (`G1`) comes in when as many of the base's are now checked or retired, and both are printed.

- **A · Derived, never guessed.** Rules: toolkit-standard §D 7, §D 14, §D 15, §D 16, §D 19, §D 21 and §D 27.
  - `A1` no translator's entry owes an invented, guessed or assisted value, and one no longer owed names the test that shows it gone: `tools/toolkit-check/translators.mjs --count untruths`
  - `A2` every translator's entry names its count of what it could not read, the test that shows the one shape, and a removed-fact test for each source: `tools/toolkit-check/translators.mjs --count gaps`
  - `A3` every recorded fact about Figma or the browser is marked run, or names the facts it follows from, each settled: `tools/shared/facts.mjs --count`
  - `A4` every feature the round trip lists names, for its Figma side and its CSS side, a page on the site of whoever defines that side, and no note calls the side unverified: `tools/component-contract/coverage.mjs --count sources`
  - Every named limit in the code says its source. *Checked:* `tools/toolkit-check/test-constants.mjs` "a named number with no source said".
  - `A5` 0 lists of outside facts typed in code rather than read from their versioned source: `tools/toolkit-check/outside-lists.mjs --count`
  - `A6` every value a converter writes traces to a source field, and one that does not is returned as a gap naming the missing fact: `tools/toolkit-check/traced-values.mjs --count`
  - `A7` every feature the round trip lists states its Figma and CSS sides as data, held to the published lists: `tools/component-contract/coverage.mjs --count prose`
  - `A8` every `required` item of the knowledge base names the rule, clause or source it rests on, never only another toolkit page: `tools/shared/kb-restated.mjs --count`

- **B · Same input, same output.** Rules: toolkit-standard §D 2, §D 13 and §D 23.
  - A contract derived twice from one snapshot has the same bytes. *Checked:* `tools/component-contract/test-contract.mjs` "a deterministic derivation: the same spec, the same bytes".
  - `B1` every converter run again, on another day and from another folder, writes the same bytes: `tools/component-contract/same-output.mjs --count --by again`
  - `B2` every converter writes the same bytes under another locale and time zone: `tools/component-contract/same-output.mjs --count --by place`
  - `B3` every converter writes the same bytes when its folder is listed in another order: `tools/component-contract/same-output.mjs --count --by order`
  - `B4` every component of the toolkit's sample has code that reads back the same twice: `tools/component-contract/reads-twice.mjs --count`

- **C · One source for each fact.** Rules: toolkit-standard §D 1, §D 3, §D 12, §D 17, §D 23 and §D 25.
  - `C1` no name `owned.json` lists is defined outside its owner: `tools/toolkit-check/owned-check.mjs --count`
  - `C2` 0 functions with the same body in two files: `tools/toolkit-check/same-body.mjs --count`
  - `C3` every generated file equals what its generator writes now: `tools/toolkit-check/generated-now.mjs --count`

- **D · Works for any project.** Rules: toolkit-standard §D 2, §D 4, §D 6, §D 7, §D 10, §D 20 and §D 26.
  - No file of the toolkit names a project. *Checked:* `bin/check` "no project is named in the toolkit".
  - `D1` every feature Figma or CSS can state has a test on each converter and reader it crosses, whether a project uses it or not: `tools/component-contract/coverage.mjs --count features`
  - `D2` 0 converter branches test for a layer, state or component by its name: `tools/toolkit-check/name-branches.mjs --count`
  - The known components are held at every land to the bar their stage's exit asks: a change that takes their share under it, or lower where it was under already, is refused, and no trailer excuses it. *Checked:* `tools/component-contract/test-reading-gate-falls.mjs` "shareBar: known components a change takes under the bar are refused, a changed count or no base line excusing none".
  - The held-out components are held at every land to the bar the known ones are: a change that takes their share under it, or lower where it was under already, is refused. *Checked:* `tools/component-contract/test-reading-gate-falls.mjs` "shareBar: a change that takes a held-out share under the bar its known ones are held to is refused, counted".

- **E · The cause is fixed.** Rules: toolkit-standard §C clause D, §D 10 and §D 18.
  - `E1` no loose end is in the tree, those allowed by name counted too: `tools/claude-hooks/loose-ends.mjs --all --count`
  - A third review of one change waits until its prompt names the cause the findings share. *Checked:* `tools/claude-hooks/test-gates.mjs` "until its prompt names the root cause the findings share".
  - `E2` every fix whose commit names the report it settles (`Report:`) has a case that was red before it, its red run on record; a fix that names no report is not counted, and nothing here says whether it had one: `tools/toolkit-check/red-first.mjs --count`
  - `E3` 0 bounds or waivers changed with no dated reason: `tools/toolkit-check/widened.mjs --count`
  - `E4` 0 tests match a tool's source text rather than its result: `tools/toolkit-check/source-matches.mjs --count`

- **F · Ships in real products, both ways.** Rules: toolkit-standard §D 5 and §D 28; code-standard rules 1, 6, 16 and 18. The first nine are over every generated component, the last three over every drawn one.
  - `F1` 0 axe violations at WCAG 2.2 A or AA, in every state drawn: `tools/component-contract/ships.mjs --count axe`
  - `F2` 0 HTML parse errors, and no element where the HTML standard's content model forbids it: `tools/component-contract/ships.mjs --count content`
  - `F3` the generated code passes the project's type check with 0 errors: `tools/component-contract/ships.mjs --count types`
  - `F4` the project's own lint reports 0: `tools/component-contract/ships.mjs --count lint`
  - `F5` every theme the library has renders, its text at 4.5:1, or 3:1 where large: `tools/component-contract/ships.mjs --count contrast`
  - `F6` no sideways scroll at 320 CSS px (WCAG 1.4.10): `tools/component-contract/ships.mjs --count sideways`
  - `F7` right-to-left mirrors, with 0 physical left or right properties where a logical one exists: `tools/component-contract/ships.mjs --count mirrored`
  - `F8` every interactive component passes its pattern's keyboard and focus script: `tools/component-contract/ships.mjs --count keyboard`
  - `F9` the file the project ships equals the generated file, byte for byte: `tools/component-contract/ships.mjs --count shipped`
  - `F10` figma-components-audit, figma-foundations-audit and component-validator report 0: `tools/component-contract/ships.mjs --count audits`
  - `F11` every colour, size and text style that has a token is bound to it: `tools/component-contract/ships.mjs --count bound`
  - `F12` once published, the library equals the code change it came from: `tools/component-contract/ships.mjs --count published`

- **G · Nothing gets worse or hides.** Rules: toolkit-standard §C clause D, §D 8, §D 10 and §D 11.
  - `G1` no rule is held by a reader alone: `tools/toolkit-check/check-standards.mjs --count`
  - No item a counter reads is worse than at origin/main, or dropped while still there. *Checked:* `tools/toolkit-check/test-principles.mjs` "an item newly bad is red"; `tools/toolkit-check/test-principles.mjs` "an item dropped while its file is still here is red".
  - No component reads worse than at origin/main. *Checked:* `tools/component-contract/test-eval.mjs` "regressedOf: more rows, a gained assisted rule:at".
  - A check that could not run is named at the end of a run, never green. *Checked:* `tools/toolkit-check/test-check-summary.mjs` "a green run with a skip does not end on a bare".
  - `G2` every open report is fixed, or held under a named stage: `tools/claude-hooks/reports.mjs --count`

- **H · Simple and fast.** Rules: toolkit-standard §D 10, §D 22 and §D 28.
  - `H1` no README or skill page is over a reading limit: `tools/toolkit-check/readability.mjs --count`
  - `H2` 0 code files over 100 KB: `tools/toolkit-check/code-size.mjs --count`
  - `H3` no step of the check is slower than its recorded time by more than its stated margin: `tools/toolkit-check/step-times.mjs --count`
  - `H4` 0 exports nothing imports: `tools/toolkit-check/unused-exports.mjs --count`

- **I · Safe.** Rules: toolkit-standard §D 6, §D 24 and §D 29.
  - `I1` no tracked file holds a personal detail: `tools/toolkit-check/personal-info.mjs --count`
  - Every prompt built from a file's text frames it as data. *Checked:* `tools/toolkit-check/test-content-is-data.mjs` "every prompt built from file text frames it as data".
  - `I2` every way to write a production library asks a refusal a test sees refuse, or waits for a press: a call sent as a read is refused unless its code is all syntax and calls the judge knows and none of them writes (what it does not know is not judged, and refused), or its caller names what it leaves there by one of a closed list of kinds, each with the writes it may make (`tools/component-contract/draw-target.mjs` KINDS), and it makes no other; it guards against a mistake, not against code written to get past it: `tools/toolkit-check/figma-doors.mjs --count`
  - `I3` a run leaves no file outside its own folder: `tools/toolkit-check/run-leaves.mjs --count`

- **J · Work starts anywhere.** Rules: toolkit-standard §D 27. Figma, the contract editor and code are equal starts, and each is an output of the other two.
  - `J1` every change of a component has, from each of the three starts, a test: `tools/component-contract/coverage.mjs --count changes`
  - `J2` each of those tests follows its change to both other sides, or to the one a rename or a delete is carried to: `tools/component-contract/coverage.mjs --count sides`
  - The three starts list the same changes. *Checked:* `tools/component-contract/test-coverage.mjs` "--check is red when one start lacks a change another start has, naming it".

**What no number answers, every review, audit brief and closing pass asks beside
correctness**, because a check only sees what it measures:

1. **Is any job done twice** — in two projects, in a project and the toolkit,
   in a skill and a tool (§D 1, §D 2)? What did this add that an existing
   script could do, and what was removed?
2. **Was any check loosened or dodged** — a tolerance, a slack, a bound or a
   waiver widened, a gate deleted, or the code reshaped so the check no longer
   sees it (a rename, a split line, a moved string) — to make it pass? A red is
   fixed at its cause: in the code it caught, or in the check where the check
   is wrong. A loosening or a dodge is a finding to report, never a fix. A
   piece called done with part of it unbuilt is a finding too. What class of
   fault is this, and which other readers of the same fact were opened?
   Which shortcut does the change hold: a special case by name, a number that
   fits only today's data, a raised limit or timeout in place of the cause, a
   retry or a sleep over a race, a value caught and dropped, a check loosened, a
   test bent to pass or written to expect the miss, a symptom mended away from its cause, a copy where one
   owner exists, a gap worded as a feature?
3. **Did run time or cost grow** — compared before and after on the same
   input, the way output is compared?
4. **Does anything the toolkit claims lack a trigger** — a *reviewed* with no
   moment, a cache with no stale test? A cache that skips
   work whose inputs hash the same hashes every input its reader touches,
   shared ones included (settings, the whole library, the browser, the fonts),
   and is shown selective by a probe: one input changed, only what depends on
   it moves.
5. **Is any deterministic work described in prose instead of shipped as an
   engine** — an algorithm, a mapping applied mechanically, a computation an
   agent or a project re-derives by hand each run (skill-standard §A clause G)?
6. **Did you look at what users see**, for every page the changed files draw?
7. **The toolkit question, showing its work:** what lesson belongs in a skill,
   a standard or a knowledge page (§D 21), and what was checked before
   answering "nothing"? And which gap in the knowledge the work ran into —
   a subject it needed that no page covers, or covers thinly — is worth
   researching to fill, named with the page it would go in?
8. **Did the work stay inside the budget** stated before it started, agent
   time and review rounds, and if not, was that said?
9. **Does any document restate a rule** instead of citing the one that owns it?
10. **Did audits and generated output keep §D 14–19**: every finding
    classified, no anatomy
    invented, no live-readable state recorded, a new detector control-passed,
    a ruled deviation written where the next run reads it?
11. **Did a change get read against the judgement rules `bin/closing` lists for it**,
    the rules no script checks?
12. **Did new UI work follow the knowledge pages** for what it builds
    (§D 21), read before the code was written, with `knowledge/ui/design/` as
    the design where none was provided, and does the change say which? Any
    other code, code-standard?
13. **Did a decision rest on a `weak` knowledge item** (§D 21)? It may
    not: research it first and say which way it moved, or leave it aside
    and say the project or the designer decided.

This list is owned here; `bin/closing` reads it from this file and prints it, and every brief cites it. A review's findings are fixed in its change or filed as rows in the audit queue; no review document is kept, because a list of open findings in a file is a decision buried where nothing reads it.

*Why:* a standard consulted only when someone remembers it is a standard that
governs nothing; a rule list handed beside a change is read past, and a `Rules:` line is what lets a reviewer see which rules a change weighed and which it missed; and a check first run at the end of a day tells you late what
it could have told you early. And a review briefed on correctness alone finds
only correctness. The closing pass is a script (`bin/closing`), not a list in
prose, because the session that wrote the list skipped two of its items.

*Evidence:* the principles and their numbers: maintainer-decreed 2026-12-22 ("Enforce principles plus measure them so them being reviewed requires little judgement"), after two readings of the rules and the history found 44 statements of principle, most of them held by nothing. The first edit's read, the `Rules:` trailer and the review's rule lists: maintainer-decreed 2026-12-13 ("the toolkit standards are read and considered by 100% of toolkit work, of any size"), when the gates governed only full-size work and nothing checked that a small change's standard had been opened; a section rather than the whole file, from an independent review of the proposal the same day: a whole read costs about 30k tokens a session, and one Read does not reach the end of this file. A suite in this repo had been red for weeks because nothing ran it
at either end; the run that found it was the first `bin/check` of the toolkit
as a whole. Three review rounds over the parity merge (2026-10-02) looked only
at verdicts, counts, bounds and ownership: meanwhile two projects had each
built the engine the skill described as "method" (§D 2); agents told to make
checks pass had left a slack uncapped (bounds to 33px), 47 waivers unbounded
and one bound at 5,822px; and one project's run had gone from 24 s to 146 s
with nothing measuring time. Every one of those was visible to a question
nobody had been briefed to ask.

*Checked:* `tools/toolkit-check/test-principles.mjs` "a part with no counter, no test and no"; `tools/toolkit-check/test-principles.mjs` "a counter that says no items is red"; `.githooks/pre-push` "push refused"; `tools/claude-hooks/test-hooks.mjs` "until a section of the area"; `tools/claude-hooks/test-hooks.mjs` "judged by its own transcript"; `tools/claude-hooks/test-hooks.mjs` "until a design fundamentals page was opened"; `tools/claude-hooks/test-hooks.mjs` "names the rules it applied"; `tools/claude-hooks/test-rules-read.mjs` "counts once its section was opened"; `tools/claude-hooks/test-gates.mjs` "the Rules: lines, to name what applies"; `tools/claude-hooks/test-standards-read.mjs` "answers to toolkit-standard §D 13 alone"; `tools/claude-hooks/test-opened.mjs` "grep counts only with -A, -B or -C"; `tools/claude-hooks/test-hooks.mjs` "never refused for a read"; `tools/claude-hooks/test-hooks.mjs` "still gets it on the retry"; `tools/claude-hooks/test-rules-read.mjs` "separate -m flags are one message"; `tools/claude-hooks/test-rules-read.mjs` "found in the commit's own checkout"; `tools/shared/test-gate-base.mjs` "a branch whose base lacks the gate predates it" — each repo's `bin/check`, run by the pre-push hook, so a
push cannot carry a red repo to main (`git config core.hooksPath .githooks`, once per
clone): every branch a project pushes is checked alike, since project work goes to origin's main and no branch is storage (`tools/project-check/test-pre-push.mjs` "a push to wip/* is checked like any branch"); `tools/toolkit-check/closing.mjs` "behind" says, at each start and stop, a main behind its origin or diverged from it, and a stranded main as its unpushed commits to fix the red for and push, never parked on a branch; no toolkit path makes or advises a `wip/*` branch (`tools/shared/test-machines.mjs` "no toolkit path pushes a wip branch or advises one"), and `bin/status --machines`, run by the daily review, lists one left on a project's origin; the toolkit's checks the pushed commit as committed, in a clean temporary worktree
(`tools/shared/check-cache.mjs --commit`), so no session's uncommitted file decides another's push; and, for full-size work, `tools/claude-hooks/gates.mjs` "a bin/check run in" — the plan gate refuses the edit until the session's transcript holds a `bin/check` run whose closing line came back; §D 1, §D 2 and §D 5 are asked with the rest of §D 0's questions at the close. *Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — the before half, at the SessionStart hook and step 1 of
`CLAUDE.md`'s *Every piece of work* — the first `bin/check` of a session and
§D 0's questions; the hook makes a section of the rule opened first, never weighed: the `Rules:` line and the review read that.

### 1 · One job, one owner

**Two things doing one job is a defect, whichever two.** Two skills, two
scripts, two gates, a skill and a tool: when a job has two implementations they
disagree, and the disagreement surfaces as a wrong answer nobody can trace.
Adding a second implementation is never the fix — extending the first, or
deciding which one owns the job and deleting the other, is.

*Why:* a copy is not a backup. It is a second decision, taken later, by someone
who could not see the first, and the two drift in the direction nobody is
looking.

*Evidence:* two project repos ran the same design-to-code loop with about
twenty pieces of it written twice. Each side held fixes the other lacked: one
kept a renamed component's spec, the other deleted it silently; one bounded a
waived difference by its size, the other never noticed 109 waivers whose
differences had gone; one read a file's release history, the other recorded
`version: null` for want of the same forty lines. Every one of those fixes was
made deliberately, by someone who did not know the other copy existed.

*Checked:* `tools/toolkit-check/owned-check.mjs` "a job the toolkit owns is written again in this repo" over `tools/toolkit-check/owned.json`, run by each
repo's own check: a file the toolkit owns, or a name only a re-implementation
would define, fails and names what to call instead. *Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — the first of
§D 0's questions, at every review and closing pass; two skills claiming
one job is answered by the owner map in `skills/README.md` (*The skills*), where a new
skill earns a row or replaces one.

### 2 · Nothing shared stays buried in a project

**A mechanism that would help the next project belongs in the toolkit, in the
same change that writes it; a project that needs one the toolkit lacks, or
finds one wrong, reports it (`bin/report`, §D 8) and never works around it in
its own code or config.** A project keeps what is genuinely its own: its
paths, its tolerances, its content, what it builds after a snapshot. Everything
else — the writer, the reader, the gate, the parser, the report — is the
toolkit's, and the project calls it.

**A skill that tells every project to write the same code has buried it in
every project.** Method a project follows is prose; code each project would
write the same way is the toolkit's to ship, where §A clause G puts an engine
(the skill's own `scripts/`, or `tools/` once projects call it, as they call
the token build and the parity engine) — and the prose becomes the account of
that code. The test is §D 2's own question asked
of the skill instead of the project: would the next project have to write
this? A project's facts — paths, which layer is which element, how its pages
are served, its tolerances, its waivers — are configuration it passes in, and
nothing more of the job stays behind.

**A scaffold copy is the one sanctioned second copy.** A file a scaffold
writes into a project — a skill's starter stylesheet, which compiles inside
the project's own build and deploy, where the toolkit is not — is one job
whose source is the scaffold. Each project keeps a copy, in its own syntax and
under its own token names for the same roles; the copy names its source, a
change lands in the scaffold first, and `owned.json` records it as
`scaffoldOwn { source, copies }`. That is not `projectOwn`, which rules a
shared file name a coincidence of two genuinely project-own jobs.

**The audit is the backstop, not the mechanism.** When a second project starts
doing a job the first already does, take both implementations, name what each
does that the other does not, and move the union into the toolkit with both
repos calling it. Prove the move by replaying real input through the old path
and the new one and diffing every file they write: a swap that changes no
output can be trusted, and one that changes output has said which side was
wrong. (Moved here from `CLAUDE.md`, 2026-10-03.)

*Why:* the alternative is discovering it later, by audit, after both copies
have grown their own bugs. The cost of moving a thing at the moment it is
written is minutes; the cost of merging two grown copies is a day, and the
merge has to be proven against real data. A skill that describes an engine
instead of shipping it produces exactly that, once per project, by design.

*Evidence:* release pinning sat in one project's `ops/` for weeks while the
other recorded no release at all; the measurement baseline, the pixel diff and
the post-snapshot validator were each written in one project and unavailable to
the other; the snapshot receiver existed three times. And `design-code-parity`
described its comparison — adapter, schema, differ — as a shape for each
project to build: two projects built it, as `adapt.js`, `schema.js` and
`diff.js` in each, with two expectation formats and two browser drivers, and
the audit that moved twenty shared pieces left the engine behind as "method".

*Checked:* `tools/toolkit-check/twins.mjs` "file name(s) in two project repos" — a warning in `bin/check`, for a job the toolkit does not own yet (one it owns is code-standard 59, above):
a code file name two project repos both carry, unless `owned.json`'s
`projectOwn` rules it a coincidence with the reason or its `scaffoldOwn` names
it a scaffold copy; a scaffold copy whose mixins differ from its source's,
bodies and defaults included (custom property names set aside), is listed too
(its evidence: the two hairline copies, one taking a width and one taking
nothing, before either named the scaffold; and a review's plants, an inset
body and a `2px` default, that a names-only comparison passed).
`standards/tests/check.sh`'s `[D2]` warns on a skill that tells a project to
write its own scripts, adapter, differ, schema or engine (the sentence the
parity skill carried for a month). *Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — §D 0's first question at every
review and closing pass, and before code is written in a project (`CLAUDE.md`,
*Every piece of work*, steps 1 and 3) — "different representations" or "it is method" is not a
reason to keep two. "When a second project starts doing a job the first already
does" was the review until 1.7.0; nothing fires at that moment, and two
engines were built under it.

### 3 · Ownership is legible

**Anything in the toolkit says what its job is, in its first paragraph, and
nothing else claims that job.** A skill's description, a script's header, a
standard's scope line: a reader who opens the wrong file must be able to tell
in one sentence.

*Why:* an owner nobody can name is an owner nobody can call, and the next
person writes their own.

*Evidence:* a validator, a docs site and a token build each grew their own
reader of the same snapshot data, each under a name that did not say so; the
owner map that fixed it took an afternoon and removed three readers.

*Checked:* `standards/tests/check.sh` "H1 states no scope after an em dash" (a skill has a description, a version and
a changelog; a standard has a scope line). *Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — the session rule that
every citation still resolves (`CLAUDE.md`, *Session rules*) — a script's header is a citation of itself, read whenever
its file is touched.

### 4 · Parts that stand alone and compose

**Every skill runs by itself, and composes into a pipeline without knowing it
is in one.** A skill reads its inputs from the project's stored data or its own
arguments, never from another skill's files; an orchestrator sequences skills
and owns nothing they own.

*Why:* a part that only works inside a pipeline cannot be tested, replaced or
lent to a project that needs just that part.

*Evidence:* the audit dashboard runs the validator's own engine rather than a
copy, and the validator still runs alone on a file with no project; the snapshot
router calls the store, and the store is what a replay calls by hand.

*Checked:* `standards/tests/check.sh` "reads another skill's files" (skill-standard §A clause H), `bin/check` "every skill, from bin/get, has what it names" and `standards/tests/check.sh` "clause G says an engine in scripts/" (§A clause G). *Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — §D 0's
first question — an orchestrator that owns logic is a second owner of it.

### 5 · Figma is read once; the snapshot is its representation

**Figma is read once, by the plugin, and every output reads what was stored.** A
tool that reads Figma live for data the snapshot carries is a second reader of
one fact, and the two will disagree. Extending the plugin is the fix; a live
reader is not.

*Why:* three live readers of one file's text styles disagreed about line
heights and bindings, which is three answers to a question with one answer.

*Evidence:* the docs site, the token build, the validator and the documentation
generator all read the snapshot now; the maintainer accepted "take a snapshot
first" as the price. Writing to Figma still goes through the bridge — this rule
is about reading.

**The audit is the exception, and it is about the question, not the data.**
`figma-components-audit` and the stages the dashboard runs with it read the
live file, and should. Every other output describes a *stored state* and must
be reproducible from it: a docs page, a token export, a parity run against a
pinned design. An audit answers "what is wrong with this library **now**", and
a snapshot cannot answer that — fix three things in Figma, re-run, and a
snapshot-backed audit reports all three again, because the file it read is
this morning's. The bridge is already open when a maintainer audits, because
applying a fix needs it.

So the test is not "does the snapshot carry this data" but "is this output
about the stored state or about the present". Where it is about the present,
the live read is the correct one and the rule does not bind; where it is about
the stored state, a live read is a second reader and this rule does. Skills
keep a snapshot path for their own sake — the rules run against fixtures in
CI, and against a file with no project — but the dashboard runs them live.

*Checked:* `tools/toolkit-check/owned.json` "writing a snapshot", enforcing snapshot-standard's one writer, one schema, one layout and one reader per stored format. *Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — the Before step of §D 0, which asks of
any new tool or reader — is this about the stored state or about the present,
and if the stored state, does the snapshot already carry it?

### 6 · Project-agnostic by construction

**Nothing in the toolkit knows a project's name.** A project is a context
document plus a config: its files, its paths, its phase, what it builds after a
snapshot, where its token lives. Adding a project is adding those; it is never
editing the toolkit. Nor does any file in the toolkit name one, prose and walk
records included: a lesson says "one project" or a fixed stand-in ("Project A"),
so the repo can be handed to someone outside without a project in it. The
same holds for a customer and a private person: no tracked file, `research/`'s
articles included, names a customer, a private project or a private person,
carries an email address or a home path, or quotes a private
session; it uses a neutral description ("a product library", "Project A").

*Why:* a project name in shared code is a fork with extra steps, and the second
project pays for it.

*Evidence:* the research articles, moved into the repo on 2026-11-12, named four
projects, their file ids and package scopes, home paths and the maintainer's
words from private sessions; the name check had passed over one of them, whose
file name held a space. A scanner hard-coded one library's collection name and reported 210
false findings against another; a docs site needed a per-repo config until the
snapshot contract stated the layout once. Today the router discovers projects
by reading the projects directory, and a repo states only where its own files
live.

*Checked:* `standards/tests/scan-clause-d.py` "no ID-shaped candidates" (no project data in `skills/`);
`bin/check` "no project is named in the toolkit" (every label, every tracked
file, a name of five letters or more inside an identifier too, as the push
reads commit messages: `tools/toolkit-check/test-pre-push-names.mjs` "a name of five letters or more matches inside an identifier"; and `tools/toolkit-check/personal-info.mjs` for an email, a home path or
the maintainer's name read from git config; `tools/toolkit-check/test-pre-push-names.mjs`
"the maintainer's name, read from git config, is refused by any word of it"); `bin/check` "no test needs this machine's home" (a test takes the repo's
path from where it runs, so it passes off the owner's Mac); `bin/check` "no tool builds a
project's path itself" — the snapshot contract's `homeOf()` / `layout()` is the
only path resolver. *Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — §D 7's
moment, a shared tool's first run over a second project — an option only one
project needs shows there, and the question is whose need it is and whether it
can be stated as data.

### 7 · A project's names are its own; the toolkit reads them

**No shared tool assumes what a collection, a style, a mode, a page or a
platform is called.** Names belong to whoever works in the file: one library's
`Semantic` is another's `3. Semantic`, one file's modes are Light and Dark and
another's are Desktop and Mobile, one project marks a page `🚧` and another
draws its own ladder. A tool reads the names from the snapshot or from the
project's context document — by position, by presence, by matching without
case — and where a name really must be known, the project states it as data.

*Why:* a name assumed is a project silently excluded. The tool does not fail
on the second project; it reports confidently about something it never read.

*Evidence:* a scanner with one library's `Semantic` hard-coded raised 210
findings against another whose collection is `3. Semantic` and whose bindings
were all fine; a token resolver written against one project's convenience keys
returned nothing for the other until it looked values up by name and mode
across the collections, matching the mode without case; a page-marker legend
is per project because two projects' ladders differ.

*Checked:* `tools/toolkit-check/owned-check.mjs` "a job the toolkit owns is written again in this repo"; `standards/tests/scan-clause-d.py` "no ID-shaped candidates"
(a project's data has no place in shared code). *Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — the moment a project's
`figma-design-system/` folder first appears or `twins.mjs` names a job in two repos: every shared
tool is run over the new project before that day closes (the toolkit's
`bin/check` runs the suites, the project's own `bin/check` the gates). A tool is not
portable until it has read a second project.

### 8 · A project reports, the toolkit fixes

**A fix, a trap or a rule found while working in a project reaches the toolkit
as a report, at the moment of discovery, and the toolkit fixes it.** A project
session that finds a toolkit tool wrong or missing files it with `bin/report
open` (the tool, where, the command that shows it, what it should give, what
it gives, and its impact: blocks, wrong, slow or minor, with the work it blocks),
ranked by that impact, and, where sessions must act before the fix lands, one `--meanwhile` line: what every session
does until then, stored on the report and shown in each prompt's brief until it settles or closes, so no session
invents its own; it never works around a mechanic in its own code or config, and
makes no toolkit fix of its own. A toolkit session that finds a gap in a path
another session owns (one writer per path) files it the same way, as the
reporter `toolkit`, rather than by message; settled, it is done, with no
confirm. The toolkit session the report is routed to
claims it, fixes it with a test, and lands it with a `Report: <id>` trailer,
which settles it; the project reruns the repro and runs `bin/report confirm`.
Before its checkout and before a stage's exit, a session runs `bin/status --due`
and handles each report it lists, claimed by it or routed to its name with no
one working on it: fixed, closed with why, held, or handed over; none is left,
and `bin/status --exit` refuses while any is due.
A hold says two things, or it is refused. `--proven` gives the report's own repro
as run on today's toolkit and what it printed; one that no longer shows the gap is
closed. `--why` names the stage the fix waits for, one still to run in an open
plan. The hold ends once that is no longer so in any plan that had the stage
(it exited, was waived or dropped, or the plan is over), never by the clock. A stage's exit decides every
open report its session claimed or was routed: a hold answers there only for
another stage, and only when its proof was run since the plan's last exit. Exits
are logged on the machine that ran them, so a stage passed on the other one holds
here until its plan's row says so.
A fix's test and commit never carry a reporter's label: the push refuses a
project's name, inside identifiers too, and `bin/report` stores `<project>`
for the reporter's folder (§D 6).
A report triaged `ruling` is a project fact: it goes back to the project's
context document (§D 12). The project keeps the symptom; the toolkit keeps the
lesson. The signal is a comment in a project stylesheet that explains why the
code differs from the design ("Figma draws X, so…"), or a waiver, a decision or
an `'unset'` ruling in its parity mapping: each is a project fact or a report,
decided in the change that writes it.

*Why:* a lesson kept in one repo is a lesson the next project pays for again,
and the person paying will not know it was already known. And a closing
question asked once a day, with nothing to show it, keeps answering "nothing".

*Evidence:* this standard exists because a day's work in two repos produced
nine rules, four scripts and two gates that had all been learned before, in the
other repo, and forgotten. Then, for a month, the closing question answered
"nothing" while Inter 3.19, the focus ring's geometry, the hairline and the
disabled dim — each found while implementing a design — sat in two projects'
stylesheets, and reached the toolkit only through a review (2026-10-02). On
2026-12-02 gaps a project found reached the toolkit only as messages to
whichever toolkit session was open, and the maintainer asked for a standing
channel: "make sure other projects use your tools and if they find anything
report it back to you", and "this should be a more permanent workflow rather
than send things to a session". A hold then took any reason and lasted a day: on
2026-12-24 one session held about 35, and the first it tried again gave one already
fixed and one that was wrong. The maintainer
(Maintainer-decreed 2026-12-24): "Don't think we should be able to allow sessions
to hold reports for a day - and the end of a phase should prune open reports and
decide what to do with them", and "either prove them or remove".

*Checked:* `tools/claude-hooks/test-reports.mjs` "due: what a session still has to handle, by its claims and by its name, before a checkout or a stage exit"; `tools/claude-hooks/test-reports.mjs` "a hold needs the run that proves its report and the stage it waits for, and stands until that stage has exited"; `tools/claude-hooks/test-reports.mjs` "at the exit of a stage a hold is due again: one for that stage, and one not proven since the phase began"; `tools/shared/test-status.mjs` "an exit over a report its session left unhandled is refused, nothing logged"; `tools/claude-hooks/test-reports.mjs` "open refuses without a repro"; `tools/claude-hooks/test-reports.mjs` "a trailer on a commit that touches a test settles" — the report loop, whose counts `bin/closing` prints; `tools/toolkit-check/check-standards.mjs` "changed since origin/main and the version went from" for a skill or a standard, and `tools/toolkit-check/check-standards.mjs` "no line for v" for a standard's history; design-code-parity's `--accept` lists every ruling new
since the last accepted run — the mapping's waivers, decisions and `'unset'`
rulings, and the stylesheet comments that explain a deviation from the design
(`parity.stylesheets` names the folders) — as *lessons to triage*, and names a
*toolkit candidate* where another registered project rules the same property
in the same words; an accept that finds any refuses, before a browser opens,
until `--triaged "<where they went>"` names the context-document entry,
standard rule or skill case, so a list is never absorbed unread. A run that
lists nothing has not asked the question. *Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — three moments: the change
that writes a ruling or a deviating comment in a project (frontend-build's
Components step, design-code-parity's *The loop to work in*); the accepted
run's list; and the closing toolkit question, which shows its work — the new
rulings, the new stylesheet comments, the new context-document entries it read
— before it answers "nothing" (`bin/closing` asks it).

### 9 · Retired — merged into §C clause D (2026-10-08)

### 10 · Simple, proven, finished

**The smallest thing that does the job, proven against real input, with its
gaps named.** No hack, no workaround, no number that only fits today's content.
A change is finished when it has run against real data, its check has been seen
to fail, and what it does not cover has been said out loud.

**Nothing loose, nothing hacked, no gap unsaid, at every size.** A turn that changed anything ends with every loose end closed (uncommitted work; a worktree, branch, stash or temp file it made; a background task; a claimed report; a reply owed) or named under `Open:` with what blocks it, once: named in an earlier reply, it stays named until its state changes or a later `Open:` drops it, and no reply repeats it. A change adds no TODO, skipped test, bare ignore, `|| true` swallowing a failure, silent catch, commented-out code or `--no-verify`, and says no deferral outside `Open:`. An exception is a same-line `keep(<kind>): <reason> — <owner>` whose owner resolves (an open report, a stage not passed, or `person <date>`: a ruling written in a CLAUDE.md, a standard, a decisions.md or a plan on a line with that date and the waiver's kind or reason), or a line `tools/claude-hooks/loose-ends.json` allows with its reason, and with its owner while one is owed. The one owner of what each kind looks like is `tools/claude-hooks/loose-ends.mjs`; it reads the lines a change adds at the Stop hook, at `bin/check` and at a registered project's own check and push. A reply owed and a pass claimed with no check run after the last write are not machine-read: the `/checkout` skill's step and the review ask them.

**A shortcut is fixed or owned, never only admitted.** Words that call one's own work a hack or a stopgap, concede its quality, say what a proper fix would do or leave this change's edge open are refused in a change's lines, in the messages of what lands and in a turn's last message; a branch may save unfinished work that says so. A sentence that tells a cause, a time, a need or what a thing handles admits nothing. A commit written before 2026-12-25 12:00 UTC is only warned, until 2026-12-26 12:00 UTC. They pass where the same sentence names an open report, a stage not passed or a dated ruling, or cites the outside fact that sets the limit (`figma-fact:<id>`, `browser-fact:<id>`, each an id its store holds; a primary source's URL). Those that stand in the tree are counted with the loose ends (§D 0, `E1`). *Why:* an admission reads as honesty and ends the work there: nobody owns it, so nobody fixes it. *Evidence:* the person, 2026-12-24, on work left as "not ideal but it works so I'll leave it": "make it enforced". Measured 2026-12-24 on 40 made-up sentences written before the patterns were opened, about five of the honest ones close to the brief's own words: 13 of 20 admissions stopped, and none of 20 honest sentences refused; of 17 admissions a reviewer wrote on its own, 2 were stopped. What the words miss is the second net's to catch: the review's `Shortcuts:` answer, below.

**A shortcut nobody admits is hunted by the review.** A full-size change's review, in the toolkit and in every project, answers §D 0's question after the word `Shortcuts:` in one JSON object of three lists. `read` names a line the change touched in every changed code file; `found` holds a row for each shortcut: its file:line, the shortcut and the proper solution; `closed` names a row's place, its shortcut and what closed it. That is a line the work changed since the row was heard, an open report, or a withdrawal with its reason. An answer that is not whole and true is said back with why, and the push waits until its own reviewer, or a fresh one, answers whole. It waits too for every row to be closed, and for a line read in every code file changed by then. Rows add up over reviewers, and one answer closes the one row it names. *Why:* no scan sees a shortcut its author does not name. *Evidence:* 0992afda3 (2026-12-24) added a test written to expect the miss it should have caught, so the suite was green over the fault and no message said so.

**A gap is settled only after external research.** Before a gap is set aside, called unclosable, named, deferred or put to the person as their call, it carries research: the primary sources (the API's docs, the library's or framework's published code, the standard or spec), each cited, and a test on real input where one can run. A reading of the toolkit's own code alone is not research. The person's call is reached only after that research, and says what it found. A message or a plan that settles one (an agent's report, a turn's last message, a plan's head, a closing stage's own lines) cites its source on the line that settles it: a URL on a real host, a test or probe on real input by its repo path, or a probed fact (`figma-fact:<id>`, §D 14); what settling looks like is `loose-ends.json`'s `research`, and a line that only describes the rule (it cites this section, names the check, or states its condition) settles nothing. *Why:* a gap settled on the toolkit's own code reads as a limit of the world when it is a limit of one reading, and the person is handed a ruling the sources would have made. *Evidence:* the person, 2026-12-15: "You need to research before deciding on gaps … You are being sloppy", then "We need to implement this on the plan or Claude - external research on gaps before settling and assuming them". That day the round trip's agents and coordinator settled five gaps on a single reading of the toolkit's code: two outside libraries "have no code to read, need the person's ruling", though both publish their component code; React icons "stay own-icon gaps", unchecked against JSX or the project's own Icon component; "a missing SVG or Size stays a gap", unchecked against Figma's SVG export; a duplicate-name clash left "as found", unchecked against how Figma and other tools treat duplicate names; and the unread-library kind's fix chosen without checking whether a remote component's file could be found. The person pushed back twice; research then reopened them. Replayed over the 33 hand-backs of that day's last three sessions, the check said 15 lines, today's cases among them; over 39 hand-backs later that day it said 23, 3 of them lines only describing the rule, and 20 once those are read as describing; over the round trip's plan of that day, one line of its head, a ruling that set Figma-refused rows aside with no source. An independent review of the check that day found it too narrow and too wide: a test on real input, which the rule allows, was no source; any URL passed, a placeholder host included; the `Open:` and `Needed from you:` sections, each with its own check, were read, and a bare "cannot" or "missing" named a gap; and "Unclosable: none" or "Nothing was set aside" settled one. Fixed, the replay over 52 hand-backs and three plans of that day went from 33 lines said to 26: the round trip's tier ruling, now citing its probe, passed, and the negated and gapless lines went. *Checked:* `tools/claude-hooks/test-loose-ends.mjs` "a gap settled with no source cited blocks, once"; `tools/claude-hooks/test-loose-ends.mjs` "an agent's report that settles a gap with no source is refused once through the hook" — the Stop hook reads a writing turn's last message and the hand-back hook an agent's report (or the text it ends on), each line said once; a call put to the person counts only on a line naming a gap, so a worktree left to their decision is none; a quoted ruling is not one made; `tools/claude-hooks/test-loose-ends.mjs` "a line that only describes the rule settles nothing"; `tools/claude-hooks/test-loose-ends.mjs` "a test or probe in a repo, or a figma-fact, cites a source", "a placeholder host is no source", "the Open: and Needed from you: sections are their own checks' to read", "a negated settle, or a thing kept as found that names no gap, settles nothing" and "two agents with no id never share the research seen-set"; `tools/claude-hooks/test-gates.mjs` "plan gate: the call that makes the work full is refused until a plan exists" — the plan gate refuses a plan whose head settles a gap with no source, its `# Log` unread; `tools/shared/test-status.mjs` "an exit whose stage sets a gap aside with no source is refused, nothing run or logged, the line named" — `bin/status --exit` reads the stage's row and the sections its id heads. Whether the source is primary and the test ran is read: *Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change", and the exit sweep's hack kinds (§D 28).

**A tool's coverage comes from a general source, never from the projects it
has met.** What a tool, a test suite, a battery or a measure covers is derived
by a script from the source that defines the whole space (the platform's API
typings, the contract schema, the kinds and facts the knowledge pages name),
and a guard fails when an item of that source has no case. Projects and outside
libraries rank the failures; they never define what is covered. A test asserts
on the result the tool produces (a rendered page, a drawn node, a measured
value), never on the tool's own text.

*Why:* an unproven check is worse than none — it reads as coverage. A gap
nobody names is inherited silently by the next person. Coverage taken from the
projects met is blind to everything the next project will use.

*Evidence:* a wrong layer name reported 58 of 58 bound while 21 cells were
never examined; a coverage gate that had never been seen red was counting
layers nobody mapped; a snapshot writer's migration was only trustworthy
because both projects' real payloads were replayed through the old and new
paths and every written file diffed; a component generator tested by the
text of its own source, over the kinds two projects used, shipped checkboxes
with no accessible name and error links to ids nothing carried (2026-12-04).

*Checked:* `tools/claude-hooks/test-loose-ends.mjs` "the branch check refuses what a branch adds after the gate" (bin/check, every run); `tools/claude-hooks/test-loose-ends.mjs` "the whole-tree check finds a tracked file's loose end" (bin/check's full run); `tools/claude-hooks/test-loose-ends.mjs` "a writing turn with no Open: line passes when nothing is open", "an item named with its blocker in an earlier reply stays named; a missing Open: line is fine then" and "a worktree, branch or stash this session made that still exists blocks" (the Stop hook); `tools/claude-hooks/test-loose-ends.mjs` "a shortcut is refused in the branch check and the message check, warned while a branch only saves it" (bin/check, bin/land, the push hooks); `tools/claude-hooks/test-gates.mjs` "the review hunts for shortcuts nobody admits" (the push gate); `tools/project-check/test-check.mjs` "a project's own check refuses the loose ends its branch adds" (a project's check and push); `standards/tests/check.sh` "say how they were walked", which counts every case not yet walked; walking them before a commit is `CLAUDE.md`'s step 2. *Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — the session rule to
name the gaps before saying done (`CLAUDE.md`) — what has
never run against real input, and which claims are sourced only as far as the
*Not found* list admits.

### 11 · Drift is the toolkit's problem, not the maintainer's

**Claude proposes the audit, writes the check and names the divergence; the
maintainer decides.** The maintainer should be asked for decisions — which of
two behaviours is right, whether a project may diverge — never for vigilance.
A question that is really "did you notice?" is a failure of this standard.

*Why:* the maintainer cannot see a second copy growing inside a repo, and
should not have to.

*Evidence:* every duplicate found in the sharing audit was invisible from
outside the two files that held it; the maintainer's only signal was a rising
sense that the two projects behaved differently.

**The toolkit maintains itself on two clocks**, so no refactor waits for
someone to notice drift:

- **Every check heals what is safe.** `bin/check` runs
  `tools/toolkit-check/check-standards.mjs --fix`, which removes a project setting that
  restates a house default and rewrites a citation through any history file's
  `| Was | Now |` map; everything else it refuses, naming the file.
- **Every session starts with what is open.** `bin/closing`, read by the
  SessionStart and Stop hooks, names what is open and an independent review
  owed every fourteen days: fresh agents read the toolkit end to end against
  what `tools/toolkit-check/review.md` lists, and the
  commit that closes the review carries a `Review:` trailer naming it
  independent and naming `review.md`, which is the only record kept (a change's
  own review may carry a `Review:` trailer too, and does not close it, even
  when it calls itself independent).
- **The review runs and lands without the maintainer.** `bin/review` (a daily
  launch agent, acting only when a review is owed) runs it on a
  `review/<date>` branch in its own worktree: `bin/check`, the queue
  (`bin/closing --queue`, computed from git, never stored), then one headless
  agent over `review.md`. It fixes on the branch each finding, with the check
  that would have caught its class, and takes each choice itself, the smallest
  option that keeps every check, test and rule at least as strict; it never
  weakens a check, a test or a rule (§D 0, question 2), and what only a
  loosening or a change to a standard's rule would fix it lists as dropped, an
  *Open:* line where it belongs. A fresh read-only reviewer agent, outside the
  run's worktree, then reads the branch; with no High issue, the merge is
  checked and pushed with the `Review:` trailer,
  and any hold (that High, a red check, a conflict, a refused push) lands
  nothing and says why to the next run. The maintainer reviews nothing.

*Why (the second clock's runner):* a review owed is a line every session
reads and none acts on; the one closed on 2026-11-01 was run by hand, and a
pilot of this runner on 2026-11-11 found a push hook git had been skipping and
a check that never saw two of the shapes its rule names. *Why it lands its own
work (2026-11-12):* the maintainer asked to review nothing; a branch waiting
for a person stops the next review, so the gate a person stood for is now a
fresh reviewer the run cannot configure; `bin/check` on the merge and the push
hook run the merged code, so they catch a mistake, not an edit to themselves.

*Checked:* `tools/toolkit-check/closing.mjs`
"REVIEW_DAYS"; `tools/toolkit-check/test-cadence.mjs` "an unmerged review branch is named with its commits"; `tools/toolkit-check/test-cadence.mjs` "a project's Toolkit: none reasons are queued once each, counted"; `tools/toolkit-check/test-cadence.mjs` "a review is owed"; `tools/toolkit-check/test-cadence.mjs` "a change's own Review: trailer is not the independent review"; `tools/toolkit-check/test-cadence.mjs` "a change's trailer calling its own review independent does not close the periodic one"; `tools/toolkit-check/test-review-run.mjs` "a clean, reviewed, green branch is merged onto the remote main"; `tools/toolkit-check/test-review-run.mjs` "a reviewer's hold lands nothing"; `tools/toolkit-check/test-review-run.mjs` "a merge whose check is red is held"; `tools/toolkit-check/test-review-run.mjs` "the reviewer runs in a clean worktree of origin/main"; `tools/toolkit-check/test-review-run.mjs` "the run decides for itself, never loosening". *Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" —
§D 2's triggers — the question asked before code is written in a project and
the first question; when either names a job twice, the sharing audit runs and
reports what it found, unasked.

### 12 · A project's truth lives in its context document, its decisions file and its product file

**Everything project-specific has one home, the project's folder `~/Projects/<label>/figma-design-system/`, and each kind of fact one file in it:** `design-system-context.md` for the library's setup and settings, short and stable, `decisions.md` beside it for what grows as the project goes (every decision, the open items, the working notes), `product-context.md` for the product rather than its library, `guidance/<topic>.md` for how a topic is designed.
A project is a repo beside the toolkit with that folder at its root (the label
is the repo's folder name), so a new project is that folder and nothing else,
and its files are versioned with the project, outside the toolkit.
Its conventions, its library keys and ids, its audit settings, its rulings, its
overrides of a house default, its phase and its page markers — a tool that
needs to know something about a project reads it there, and a decision taken
about a project is written back there in the same session. Beside it sit the
machine-written files the same project owns: its `snapshot/` (the plugin's
output, never hand-edited) and its `audit/` record (results, never settings).
The document is what a person decides; the snapshot is what Figma said. The product file is another document a person decides: what the product is, who uses it and its words, at the level a suite's products share (figma-context-capture's `assets/product-context-template.md`). Decisions of every kind (library, product, pattern, screen) have one log, the rulings log in `decisions.md` (figma-context-capture's `assets/decisions-template.md`), each with its Scope and, where the log carries them, what it confirms or overrides and what checks it. How the project designs a topic (a pattern, a layout, the shell) is a guidance page, `guidance/<topic>.md` beside them, gathering the live decisions on that topic, holding only what differs from the knowledge page it builds on, which it outranks; the log wins where they disagree. A project whose log is still the context document's §6 is read as before: every reader reads both files, and a ruling is written to `decisions.md` where it exists (`decisionsText` and `rulingsDocOf` in `tools/snapshot/projects.cjs`); `tools/project-check/split-decisions.mjs` moves the log. A project may lack every piece but the context document; a reader skips what is absent and says so.

The document outranks every shared default in the toolkit's standards. It does not
outrank an explicit instruction in the session, and where it contradicts the
stored snapshot about *state* — a page count, a collection's size — the
snapshot wins and the document should not have recorded it (§D 17).

Divergence is allowed where it is about the project, and it is stated there as
data, not as code: its paths and which parts it takes; what it builds after a
snapshot; the tolerances its own measurement needs; its content, its copy, its
waivers and their reasons. Anything else is the toolkit's, and a project that
needs something different from the toolkit has found a toolkit bug — that is
the finding, not the workaround.

*Why:* a project fact with two homes has none. Four files are not four homes: each holds a different kind of fact, a decision is written only in the rulings log, and a guidance page gathers decisions without restating one as its own. The alternative to one document
is the fact living in whichever tool happened to need it first — a collection
name in a scanner, a file key in a script, a ruling in a chat log — where the
next tool cannot find it and re-derives it differently. This is the rule §D 6
and §D 7 depend on: shared code can refuse to know a project's names only
because there is somewhere those names are written down.

*Evidence:* the product file, maintainer-decreed 2026-11-11: the one project's context document had reached 763 lines with no word on its users, domain or flows, and agent vendors keep product context short and apart from rules (`knowledge/code/agent-prototyping.md`, *Where a project's knowledge lives*). The decisions file, maintainer-reported 2026-12-04 (report 76a11917): a context document had reached 226 lines mixing settings with a rulings log, open items and notes that grow for the project's life, and in another the log was most of the document (659 of 948 lines). A scanner with one library's collection name compiled in raised 210
false findings against another, and the fix was to read the name from the
document; the routing block in the same document is what lets one router serve
four projects; a library id absent from it made the router refuse a real
snapshot until the id was recorded there rather than special-cased in the
router.

*Checked:* `standards/tests/scan-clause-d.py` "no ID-shaped candidates"; `tools/toolkit-check/owned-check.mjs` "a job the toolkit owns is written again in this repo" (project data has no place in `skills/`, and a job the toolkit owns is not written again in a project). *Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — §D 8's moment — the change that finds a fact
decides it is the project's and writes it to the document, or the toolkit's;
and a fact a tool needs about a project is read from there, never compiled in.

### 13 · The loop runs for every piece of work, and no step of it is optional

**Every change, in the toolkit or in any project, goes round one loop:
standards first, then the work, then what it taught, back to the standard,
skill or tool that owns it, with its evidence.** Each step has a trigger that
fires whether or not anyone remembers it:

| Step | What it asks | Trigger |
|---|---|---|
| Before | which standard governs this; what state was inherited | the SessionStart hook (`tools/claude-hooks/hooks.mjs start`) hands the session the open items and this loop; the edit hook (`hooks.mjs edit`) hands over, beside the first change in each area, that area's rule list, retrieved from the governing standard as it stands, refusing that change once until a section of the standard was opened (§D 0) |
| Plan, for full-size work | what done means, who reads what this touches, what the result rests on and how that is known, what nearby is broken, what it may cost | the edit hook refuses the call that makes the session's work full-size (the line is `FILES`, `LINES`, `WIDE` and `WIDE_LINES` in `tools/claude-hooks/gates.mjs`: files and lines changed since the work began, less those a plan covered or a review cleared whose change has since landed or been pushed to their repo's upstream, bookkeeping aside, or a file in a standard or shared tool changed by more than `WIDE_LINES` lines, counting what subagents write, what a script's own code writes (found on disk inside the call, beyond what the file held before it), and unreviewed work another session left uncommitted in the repo the session starts in; measured, never asked) until the session's transcript holds a `bin/check` run whose closing line came back and its plan file holds the card §D 28 sizes it to (Aim, Goal, Measure with its `before:` line and, for a piece of the toolkit's own, its `moves:` line, Claims, Budget with its `appetite:` line; a plan of stages adds its own lines there), nothing a tool already knows pasted into it; and, where the Aim lists a method agreed with the person (a line starting `Method`, then bullets), a Method section whose line for this piece, starting with the Goal's first piece label, answers each bullet's lead term (how the piece kept it, or why not), and a Course review whose latest entry, dated and saying `after N` course lines, is less than three course lines old and, once a piece has closed since, from today: a zoom-out over the measure's trend, whether the method holds and what to stop |
| Work, held the same way everywhere | did every gate the toolkit owns run | `tools/project-check/check.mjs`, the one entry each project's check calls; a gate a project cannot feed fails until the project supplies the fact or rules it out in `check.without` with a reason |
| Review, for full-size work | did someone who never saw the reasoning read it | a review is owed once per batch of work, before it leaves the machine, sized by risk: a `git push` or `bin/land` of a repo whose edits since the last review or the last push that went through are full-size, committed or not and another session's uncommitted work in the repo included (test files by name, `test-*`, `*.test.*`, `*.spec.*` and `tests/cases.md`, not counted: a test's lines carry no risk of their own), or while a review is still running, is refused until one runs; a turn's end never demands one. A change that must leave a behaviour as it was (a rewrite, a reader swapped) comes to review with an equality test over generated inputs, the behaviour before and after compared at each one, never hand-picked cases alone: each round otherwise finds the next combination (2026-12-19: one reader rewrite took four rounds). The review: the checks first, then fresh read-only agents (never a fork, never an implementer), each on one area, re-verified findings, repeated until a round finds no new High within the plan's budget, every Medium and Low fixed on the way or named under *Open:* with what blocks it; the review that opens a worktree's third round (a round opens with the tree's state read from it, HEAD, status and changed files' content, and the next opens only once that state has changed; reviewers in one message are one round) is refused, and never counted, until its prompt carries a `Root cause:` line naming what the earlier rounds' findings share and why the change now addresses it, and a `Class:` line naming every reader or state of the fact they are about, each fixed or ruled out (`rootless` in `gates.mjs`: rounds kept per existing tree, lapsing a day after the last); a small fix after a review needs no second one. A push of the toolkit's own reviewed full-size work also waits for §D 0's two set questions, each answered in a reviewer's report on a line opening `Class:` or `Replaced:` that names a file:line the change touched, or `Replaced: nothing — <why>`; the refusal prints the one still owed. In every repo it waits for the review's `Shortcuts:` answer and each of its rows (§D 10). The close waits for each review launched in the background to report (a day at most). A different model for one reviewer is optional: no study found shows it catches more, and a fresh context is what the evidence supports |
| Learn | where did what this change taught go | a `Rules:` trailer on every toolkit commit naming the rules it applied (§D 0, checked at the commit by `knowledge-read.mjs`); a `Toolkit:` trailer on every project commit, naming the toolkit file it went to or `none — <why>`; a project's gap names the report it filed (`report <id>`, `bin/report`, §D 8), never a toolkit file it wrote, since a project never works around a mechanic in its own code or config, it reports it, and a `Knowledge:` trailer on every commit touching interface files, naming the knowledge pages it followed or `none — <why>` (§D 21), both checked at push (`loop.mjs`); parity's `--accept --triaged` asks the same of the rulings it lists, through the same verifier |
| Feed back | is it written where every project reads it, with its evidence | §C for a standard's rule, skill-standard §A clause E for a skill's case, the context document for a project's fact (§D 12) |
| Close | what is left open, and what nobody asked | the Stop hook (`hooks.mjs stop`) keeps each open item not yet handed over (`stop-items.mjs`), and the prompt hook (`hooks.mjs prompt`) gives them to the session with the user's next message: each that is the session's is closed, an item another session owns is not worked on, and the user hears only what needs their decision. The hooks speak to the session, never on screen: a Stop block printed on nearly every turn, and the maintainer (15 Oct): "you can check what you want but I don't need to see it". The toolkit question and one unasked finding close a finished task, in a line each (the user's own rules); reviewed full-size work is blocked from ending until its plan holds an `after:` line under Measure written since the piece began (the measure run again) and a `course:` line under its Goal (what the measure says of the direction toward the Aim: kept or corrected, and why), an `outcome:` line there (land, split, park or kill, §D 28; the promise its `moves:` line made is recorded when the first edit is allowed, a "none" too, and that one is judged whatever the plan says later: a land, and a push once the outcome says land, is refused while a promised number, counted again then, is missed; it changes only by a `moves changed (<date>): <id> to <n> — <why>` line under Measure, which the last message repeats; a count that ran out of time is "not counted": it holds no edit, and it is no pass at the push or the close; a piece that recorded none is asked at its next edit, its push and its close), the Goal updated to match, the plan staying open for the next piece until it says `Status: done` (a new session is handed every plan another left open, to take up, revise or mark done), and its last message carries a `Measure:` line (before → after), a `Toolkit:` line answering it, an `Open:` line naming what is unfinished, untested or left beyond the scope (anything closable is closed first), and, when a README describing the changed files was left alone, a `Docs:` line saying it was updated or is still right (§D 22). A turn that leaves this session's own edits uncommitted is blocked once (`hooks.mjs stop`, `ownUncommitted` in `stop-items.mjs`), never on another session's paths, since an uncommitted tree blocks every other session's push. The gates are the exception to speaking only to the session: they refuse, and a refusal shows Nothing loose, hacked or unsaid at the turn's end (§D 10): the Stop hook's loose-ends check (`loose-ends.mjs`). |
| Prove | did a skill change make the agent better or worse | `tools/skill-evals`: a task an agent runs in a history-free copy of a project, graded by that project's own gates, a transcript that read the original repo, or ran git where a repository was reachable or pointed it elsewhere, scoring 0; `bin/closing` asks for a run whenever a skill changed |
| Work in parallel | can sessions work at once without waiting on or blocking one another | in a repo with a `bin/land`, each piece of work has its own worktree and branch (`bin/worktree <work>`, `.claude/worktrees/<work>`, Claude Code's own layout), and the edit hook sends a session's first edit of the main checkout there (`gates.mjs` `intoMain`); each worktree is its own repo to the gates, its size, check and review its own; work reaches main only through `bin/land`, one queue whose holder replays every queued branch onto main, runs one full check of the batch and pushes from an integration worktree (`tools/shared/land.mjs`), so N sessions landing together cost one check, and a branch that conflicts or is red is told and holds no one else |
| Push | the same gates, before anything leaves the machine | each project's pre-push hook is a shim to `tools/project-check/pre-push.mjs`, so every project skips and caches the same way, and checks every branch alike; `bin/land` is held by the same review gate as a push |

The loop is project-agnostic by construction: everything above is the
toolkit's, and a project supplies facts — `check.exempt` (its content),
`check.renders` (what a render follows), `check.without` (a gate ruled out,
with its reason) — never a step of its own. A new project joins by
registering, writing the shim and calling the entry; every gate added later
reaches it on its next check.

`CLAUDE.md` may point at the standards without restating them only because the
Before step's edit hook hands each area's rules to a session on its first change
there; removing the hook removes that condition, and `tools/skill-evals --rules on|off`
measures whether it helps. The Learn step's verifier refuses a `Toolkit:` trailer
or a `--triaged` value naming a file that does not exist. The Close step puts the
automated lines first and short and the answer last and marked: mixed, the answer
is lost among them, and answer-first was tried and rejected.

*Why:* a loop with an optional step is a loop that stops at that step, and it
stops in the direction nobody is looking — at "would the next project want
this?", which no reviewer sees skipped. And a gate a project picks for itself
is a gate the next project does not pick: the toolkit's gates have to arrive
as one set or they drift as a set.

*Evidence:* on 2026-10-03 the two registered projects ran different subsets of
the toolkit's gates — one the markup, overflow and pinned-snapshot gates, the
other none of them — and different push hooks, one skipping content-only
pushes and caching a green tree, the other neither; nothing said so until the
entry's first `--plan`. The same day, fourteen rulings from one navigation
decision were listed at an accept and would have been absorbed unread; the
closing question had answered "nothing" for a month while four lessons sat in
two projects' stylesheets (§D 8); and the maintainer, not the session, was the
one who asked for the loop to be enforced. A Medium or a Low is not a finding to leave: maintainer-decreed 2026-11-11, after reviews closed on their Highs and left Lows for no reason ("no lose ends", said three times on 2026-09-22). The plan and review rows were prose in `CLAUDE.md` until 2026-10-28: the maintainer asked for the review again on 2026-10-03 ("I don't want to repeat this"), and on 2026-10-28 an agent asked whether it had reviewed its work answered "partly". Anthropic's Claude Code best-practices page says a `CLAUDE.md` line is a guideline the model may judge does not apply, and a hook is applied every time. Maintainer-decreed 2026-10-28, reversing the 15 Oct ruling for these gates only: "I shouldn't need to ask again", "I don't want to be a nanny", small tasks not slowed (half the commits since 2026-09-01 fall under the line). The research is in the maintainer's guide *A workflow for AI agents that holds every time*. The Measure: maintainer-decreed 2026-11-14 ("you focus too much on the small pieces and not in how the work should flow so we can go from high level to low level"; "make sure this bottom to top does not happen again in this or any other work"), after days of fixing a translation layer rule by rule against made-up cases, when the whole path measured once end to end showed 1 of 55 components coming back from code the same. The plan kept open across pieces: maintainer-decreed the same day ("every work round should check and update the plan instead of archiving so we don't start from blank each time"), after a plan revised mid-work was archived by the close of its first piece and had to be written again from nothing; and the course re-assessed at each ("an opportunity to re-assess course and correct"), against an Aim kept in the plan ("always keeping the main goal in sight as part of the plan"). The root cause before a third review: on 2026-12-01 one fix went through four review rounds, each finding a new Medium or High in the same area and each answered with another patch, before the session stepped back and fixed the design flaw two layers down; rounds 3 and 4 were wasted, and the maintainer asked for a mechanism, not a promise. One review per batch, at the push: maintainer-decreed 2026-12-03 ("reviews run once per batch of work, by risk, not per change"), after the Stop hook, which demanded a fresh review at the end of every turn whose edits since the last review were full-size, ran three review rounds on one branch in a day, each for a small fix that was mostly its test, and the work stalled. The method ticks and the Course review: maintainer-approved 2026-11-19 ("make the method mechanical, not memory"), after a week in which an agreed method — top-down, both directions, parallel diagnosis — was restated three times and still drifted: fixes were ranked from samples of the self leg alone, and no piece ever measured the other direction.

*Checked:* `tools/project-check/check.mjs` "id: 'lessons'" (every gate, the `lessons` trailer gate
and the `hook` gate) in each project's check and push; `tools/project-check/test-loop.mjs` "a commit with no trailer";
`tools/parity/test-lessons.mjs` "--triaged" for `--triaged`; `tools/claude-hooks/test-gates.mjs` "plan gate: the call that makes the work full"; `tools/claude-hooks/test-gates.mjs` "review gate: full-size edits are reviewed once per batch"; `tools/claude-hooks/test-gates.mjs` "review rounds: the review that opens a tree's third round"; `tools/claude-hooks/test-gates.mjs` "feedback gate: a turn that ran a review"; `tools/claude-hooks/test-gates.mjs` "a background review is waited on"; `tools/claude-hooks/test-gates.mjs` "push gate"; `tools/claude-hooks/test-gates.mjs` "names the numbers it moves before its first edit", "a missed one does not land", "the push waits for both answers", "the plan reworded, its Goal too, changes nothing", "the edit passes, the push waits, and it is no pass at the close", "a cited line is one the change touched"; `tools/claude-hooks/test-gates.mjs` "a script's own writes"; `tools/claude-hooks/test-gates.mjs` "carried into the next session"; `tools/claude-hooks/test-gates.mjs` "subagent's edits are the session's work"; `tools/claude-hooks/test-gates.mjs` "the harness's own records are not a person speaking"; `tools/claude-hooks/gates.mjs` "FILES = 3"; `bin/closing` lists each
project's gate plan. *Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — the Stop hook's block, which is the closing
pass's moment; a session without the hooks registered has no such moment,
which `tools/claude-hooks/README.md` (*Install*) says how to fix.

---

### 14 · Every finding is classified, and an accepted deviation becomes a ruling

A finding is `auto-fixable`, `needs-ruling` or `manual`; a deviation the maintainer accepts becomes a ruling in the project's rulings log (`decisions.md`, §D 12), never a silent skip.

A ruling decides only what is open to choice. What a tool does deterministically (how Figma lays out, draws or measures a field) is probed and recorded as a fact (`figma-facts.json`), and the compare follows it. A probe's result goes there the moment it is found, by any tool that probed it, and code that relies on it cites it (`figma-fact:<id>`), never restates it in a comment; no ruling stands in for a mechanic or overrides one, and a ruling found doing so is replaced by the probed fact. Where a toolkit tool's mechanic is wrong or missing, a project never works around it in its own code or config, nor rules it away: it reports it (`bin/report`, §D 8), and the toolkit fixes it.

The code side keeps the same store for the browser: what Chrome does that the translation rests on goes to `browser-facts.json` beside `figma-facts.json`, in its shape, cited `browser-fact:<id>`, a checked fact naming the test that measures it in Chrome. Work that rests on Figma or on the browser reads its store before it probes and feeds it what it probes, and both are enforced. A toolkit file rests on one where its path or its content says so (`tools/shared/facts.mjs`); the first edit of one is refused once until its store is opened. A commit touching one names the facts it relied on or added in a `Figma-facts:` or `Browser-facts:` trailer, or `none — <why>`, each id an entry in that store, its fact's text shown in the session unless the commit adds it, and a `none` with the store opened. A commit adding a probe adds in the same commit the fact that names it, and every citation resolves. Commits authored before the scan landed pass (an author date set back passes too: the scan trusts it).

*Why:* the three buckets differ by **who has to act**, which is the only thing a maintainer needs from a queue before deciding what to do with their afternoon. An unclassified list reads as uniformly blocking, so it gets deferred whole. The second clause matters more than the first: a deviation accepted in conversation and skipped silently is indistinguishable next run from a check that never fired, and gets re-litigated forever.

*Evidence:* in the toolkit's first set of defaults (2026-08-05), distilled from two projects; no incident is recorded. The second paragraph: maintainer-decreed 2026-12-02 ("we shouldn't have rulings overwriting mechanic deterministic behaviour"), after strokes taking room was counted apart under a ruling when it is how Figma's auto layout works (only a frame's own inside stroke takes room), probed and recorded as figma-fact:stroke-room-own-inside-only. The probe-results sentence: maintainer-decreed 2026-12-13, after the screens audit and repair kept eight live-probed Figma facts in code comments, where no other tool could find them, until moved to the fact store. The browser store and the enforced reading and feeding: maintainer-decreed 2026-12-18 ("Anything that involves figma should read and feed figma facts as mandatory, same with the code counterpart - enforced"), after fix agents re-probed Figma mechanics the store already held and the browser's mechanics lived only in code comments.

*Checked:* `tools/claude-hooks/test-facts-read.mjs` "a fact named but never shown is refused"; `tools/toolkit-check/test-facts-unread.mjs` "with no Figma-facts: trailer is refused"; `tools/toolkit-check/test-facts-unread.mjs` "a commit adding a probe that no fact in the store names"; `tools/claude-hooks/test-hooks.mjs` "is refused once until its facts store was opened"; `tools/component-contract/test-figma-facts.mjs` "every browser-fact:<id> cited is an entry in browser-facts.json" — the second paragraph's reading and feeding; the first stays a judgement rule.

*Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — at the closing pass, question 10 of §D 0.

### 15 · An uncertain value is flagged, never guessed

A tool or skill that turns a design, a contract or code into another form writes only what its source states. A fact it cannot read there is a gap it names, or a value it marks as taken from elsewhere; both are counted in its output and kept out of any done or strict number. The output holds them in one shape: `unstated: { gaps: [{ at, kind, why }], assisted: { <kind>: [at] } }`. Nothing is filled from a default, a pattern, a first match or a position. A default the platform itself documents is a stated fact, its source named.

A list of names someone else keeps (HTML's elements and attributes, ARIA's, the words every CSS property takes) is read from the published list, never typed by hand: one job holds it, and every tool asks that. A literal that is a choice of its own among those names says so in a comment beside it, with the address of the page that settles which are in it. Words of our own that are also names there say so beside it, each word named.

A token or name a run could not confirm in the source is written with `[check-token]` beside it, never filled in from the pattern it seems to follow; the mark is how such a value is flagged, whatever wrote it.

*Why:* a name matching the project's formula is evidence about the *formula*, not about the token's existence, and the two are indistinguishable in output. Unmarked, a plausible invented name gets pasted into code, where it fails as a missing variable long after the run that produced it. The flag costs nothing when wrong and prevents the one failure that is expensive to trace back. Any other guessed fact (an alignment, a default, which copy of a component is meant) reads the same way: as something the source said, and a count that includes it calls done what nobody read.

*Evidence:* the token half is in the toolkit's first set of defaults (2026-08-05), distilled from two projects; no incident is recorded. The rest: maintainer-decreed 2026-12-11 ("We need to make the no guess rule universally enforced in the toolkit for all tools and skills whose work is translating a design or code to something else"), the day an audit of the screens translation counted 26 places that guessed. What each translator still owes is in `tools/toolkit-check/translators.json`. The published lists: maintainer-decreed 2026-12-22 ("hand-written word list that never checks. This is a recipe for failure. Add rules and tests to prevent cases like this"), the day a list typed in the markup writer was found to rename the prop `type` on 162 components drawn as a box, which has no such attribute.

*Checked:* `tools/toolkit-check/test-translators.mjs` "every translator here is declared, its named gap tests exist"; `tools/toolkit-check/test-translators.mjs` "a debt origin/main does not have fails, by its key"; `tools/toolkit-check/test-translators.mjs` "a new converter that owes anything fails" — the list only: every script named `to-*`, `from-*`, `derive*`, `generate-*` or `*-to-*`, or named by a `SKILL.md`, is declared or excluded with a reason, and each translator says what it owes; one neither finds is listed only where a person added it (`byHand`). What is owed only shrinks: a debt origin/main does not have fails, and so does a new translator that owes anything. `tools/toolkit-check/test-outside-lists.mjs` "a Set of attribute names typed by hand" — the lists of names: each array, Set, Map, split string, object of flags, regex, chain of comparisons and run of `case`s of three words or more in `tools/`, tests and vendored files left out; that the address given does settle the list, or that words said to be ours are, is read, not checked.

*Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — what each one writes, at the closing pass, question 10 of §D 0.

### 16 · A documentation run refills; it never invents anatomy

A run that writes documentation fills the structure a page already has, and adds a section or reshapes a page only on a ruling.

*Why:* generation invents structure and refilling preserves it. Without the rule, each run is free to reshape a page that a human arranged deliberately, and the reshaping arrives looking like normal output — the same failure shape as §D 19, where what the next run reads decides what survives.

*Evidence:* in the toolkit's first set of defaults (2026-08-05), distilled from two projects; no incident is recorded.

*Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — at the closing pass, question 10 of §D 0.

### 17 · Never record live-readable state

Rules and rulings belong in a context document; counts, coverage and inventory do not. Anything one tool call can read is re-read live, never quoted from a document. A recorded figure that "never outranks the file" can only be redundant or wrong, and in practice it goes wrong — one project's snapshot simultaneously claimed 18 pages against 4, 3 grid styles against 8, and 47 icons against 43, and every error was caught by a live read contradicting it rather than by the snapshot. The exception is output expensive to recompute, such as a full audit's deep-walked variant grids: keep that beside the fix queue it explains, dated and labelled as evidence of a past run, never as current truth. A token alias graph is the plainest case: multi-level, readable live in one call, and changed whenever anyone retiers a token, so a transcript is stale the moment the source moves and cannot announce it; a document records the policy (which tiers exist, which are consumable), which is stable, never the graph, which is state.

*Why:* a figure in a document is read with the document's authority, so a stale count is quoted onward as fact by every run that trusts the document, and the live read that would correct it is skipped because the answer already seems to be there.

*Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — at the closing pass, question 10 of §D 0, and whenever a document about tokens changes, since nothing a script reads can tell a transcribed alias graph from prose.

### 18 · Control-pass a detector before acting on it

When a check fires, run the same check against known-good existing output before treating the hit as real. Identical hits there mean a pre-existing artefact of the component or template, not a regression you introduced. One project's overflow detector flagged four cells; the same detector found eleven identical hits on a page generated weeks earlier, settling it in a single call — where "fixing" them would have damaged correct output. This is the cheap, concrete form of the broader rule that every detector needs an intent check, not just a mechanism check.

*Why:* a hit says the detector matched, not that this run caused it; acting on it unchecked spends the session "fixing" output that was already correct and adds new defects to it.

*Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — at the closing pass, question 10 of §D 0.

### 19 · A ruled deviation from source must be recorded as a standing exception

Where a maintainer rules that generated output should deliberately differ from what the source holds, record it in the project's per-skill configuration, not only in the rulings log. Refills regenerate from source and will silently revert anything not written into the instructions the next run reads — the reversion looks like normal output and reports nothing.

*Why:* the rulings log records what was decided and the configuration is what a run obeys; a ruling only in the log is lost on the next refill, and the maintainer finds out by spotting the page has changed back, if at all.

*Evidence:* one project's maintainer ruled that a Breakpoints table's Value cells carry ranges (`mobile ≤ 768`) where the variables store bare numbers, and the ruling was recorded only in the rulings log, which no refill reads (2026-08-08). That a refill then reverts it is the generator's mechanism, not yet observed.

*Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — at the closing pass, question 10 of §D 0.

### 20 · Words the toolkit writes follow the project's dialect; names never change

A heading, a column label or a sentence a tool writes for a project is spelt in that project's dialect, set once as `language` in its context document's `audit-settings` (`en-US`, `en-GB`; absent means en-GB, the toolkit's own). A name the project owns, a token, a component, a property, a description, is never respelt, and a name a tool looks up is matched as written. The toolkit's own source stays en-GB.

*Why:* a documentation run wrote "Colour" into a library whose convention was en-US, because the toolkit's words were British by default; respelling a project's own names would break every lookup that matches them.

*Evidence:* maintainer-decreed 2026-09-22, with the setting kept out of the house defaults so a project's choice has one place.

*Checked:* `tools/shared/dialect.cjs` "!== 'en-us'"; `tools/snapshot/projects.cjs` "settings.language" — the one translator every writer calls, and where it reads the setting.

### 21 · Knowledge is guidance with sources, never rules

`knowledge/` holds what the toolkit knows about doing the work well, past what any run has proven: fundamentals, patterns, cases and practice, each with its sources. It grows as far as the work needs, each item on its evidence but with no run of the toolkit's behind it, which is what keeps it out of a standard (§C admits rules only from a run or a decree) and out of a skill (a skill holds how to do one job). A page restates no rule: it cites a standard's rule by handle and says how to apply it. A skill, a standard or a session consults a page by its path; a standard may cite one as the evidence for a rule it admits, and a practice a run proves becomes a rule in its standard and the page then cites it. A design pattern never ships without its code counterpart: every section of a pattern page carries a **Build** part (the elements, roles and keyboard model, states as attributes, the code-standard rules it serves, linking the code page that owns the detail), and a code page names the pattern it implements. A component has one page of its own, `knowledge/ui/components/<name>.md`, holding its design, its Figma build and its code in one shape: Overview, its topic sections (each with its Build part), **In Figma** (layers, properties, variants and states, tokens, citing figma-standard), **Alignment with code** (how code splits the component, the mapping from each Figma property to the code, which states the browser sets and which a prop does, and where the Figma build departs from the code on purpose) and **In code** (element, props); the Figma build follows the code's structure and names unless the page says why not, and research on a component covers its alignment with code by default; a pattern page keeps only what spans components and links the component's page, so no guidance has two homes (§D 1). A page names its public sources inline, carries no project's data (§D 6) and links nothing outside the repo but public URLs. A shared skill that cites a page gets the same dead-path warning as one that cites a standard. Any new UI work, in any repo and the toolkit's own docs site and dashboards included, starts from the pages for what it builds: a dialog reads the dialog pattern, a grid of tiles the visual fundamentals, before its first line is written, and the change names the pages it followed. In a project this is enforced: the edit hook names the pages for an interface file beside the first change to it (`tools/shared/knowledge.mjs`, by the file's kind and the words in its path), and the push check refuses a commit touching interface files without a `Knowledge: <page>[, <page>…]` or `Knowledge: none — <why>` trailer (`loop.mjs` `unread`, the `knowledge` gate); the commit names only pages the session has read whole, and the edit hook refuses one naming a page read in part or not at all (`tools/claude-hooks/knowledge-read.mjs`). In the toolkit, the scan of a land's commit messages (`tools/toolkit-check/knowledge-unread.mjs`, run by `messages-check.sh` for `bin/check`, `bin/land` and the push) refuses a commit touching an interface file the toolkit ships (`toolkitUi` in `tools/claude-hooks/standards-read.mjs`: the docs site, a plugin's panel, a scaffold a skill ships, never a fixture) without the trailer, and there a `none` names the page it judged not to apply, and asks no read of it; a branch begun before the scan landed is warned, not refused (`tools/shared/gate-base.mjs`). The pages are the default specification wherever the project's own code or context document is silent, each item as far as its weight carries (below), and where no design was provided `knowledge/ui/design/` is the design: its layout, spacing, type, colour and emphasis decide what a designer otherwise would. Research done for the toolkit lands in the page that owns its topic in the same change (§D 8; `design-system-research` Step 8), and a session's closing pass asks for it (§D 0, question 7).

**The knowledge base is external, evidenced knowledge: evidence and how-to, never opinion.** An item rests on a spec or law, shipped source code, a platform's or a tool's documented or tested behaviour (Figma's included), a study, or what shipping systems do; a shipping system is one a product ships to its users, so a sample or demonstration file, such as a tool vendor's example design system (Figma's Simple Design System), is never evidence; nor is a research article, the toolkit's own `research/` included: it is research too, so the page cites the primary sources the article used; how-to is how a thing is built well and why, on the same evidence (how to do a job is a skill's). It is not rules (a rule is a standard's), not a project's truth (that is its code and context document), not a checklist (only what a weight below binds), not a copy of a standard (an item cites the rule and adds what is particular to its subject; a line that only restates a rule is cut), and not the toolkit's own reasoning: a convention with no evidence outside the toolkit is a house rule, so it lives in the standard that owns its subject, admitted by maintainer decree (§C), and a page that needs it cites it; one no standard would keep goes.

A page restates no rule, a standard's or a spec's. A `required` item carries a pointer. It is a `spec:` pointer (axe, aria or wcag; the grammar is in `tools/shared/kb-facts.mjs`), a standard's rule handle ("code-standard rule 1", "toolkit-standard §D 21"), or a link to the clause for law and platform guidelines; a bare WCAG success-criterion number that resolves in `tools/ui-check/vendor/wcag-sc.json` counts as a handle. The item says only how that rule applies to its subject. Its text may not contradict its pointer. A tool reads the spec, never the item. A link to another toolkit page is no owner, since that page restates no rule either. `tools/shared/kb-restated.mjs` fails a `required` item that points at nothing and counts those with no owner, a number that only falls (§D 0, `A8`), and the 14-day independent review reads KB lines changed since the last review for a line that cites its rule and still restates it (`tools/toolkit-check/review.md` point 7).

**An example is evidence, or an approximate consensus drawn from it, never invented.** A token name, value or schema a page offers is one a cited system ships, or a consensus of two or more systems in which each row names the systems it rests on; one system's set is shown as that system's, never as the example. A *Cases* input is exempt: it is the wrong thing a case corrects. `check-standards.mjs` fails an item naming a token (a `group/name` path, a `--custom-property`, a `dotted.name.path`) with no source in the item, its section's *Sources* or a house rule it follows, and any table whose *Evidence* or *Systems* cell names fewer than two systems by name or says only "many" or "common" (maintainer-decreed 2026-12-22: "Examples must come from evidence and reality, not be totally made up"; "examples cannot be based in just one case"; "Examples can represent an approximated consensus based on evidence").

**Every item a page offers carries a weight, the first thing on its bullet (`- [strong] …`), saying how far its evidence lets it be leaned on and so what an agent does with it.**

| Weight | Its evidence | An agent |
|---|---|---|
| `required` | a normative spec or law (WCAG at A or AA, HTML, ARIA, CSS, a browser's specified behaviour), a platform's documented rule, or a toolkit standard's rule the item applies; it carries a pointer to that rule, or a link to the clause for law and platform guidelines | follows it; departs only by a ruling: the project's, in its rulings log (`decisions.md`), or the maintainer's outside a project |
| `strong` | a direct study with data, or the toolkit's own measurement or run, with nothing credible against it; or three or more independent shipping systems or authorities agree | follows it; a departure names its reason in the commit message, or in the reply where there is no commit |
| `moderate` | two independent sources, or one study made in another context | follows it by default; a departure says why in the reply |
| `weak` | one system or one author | does not act on it: it is a research question, not guidance; where nothing stronger covers the choice, the project or the designer decides and says so |
| `contested` | credible sources disagree | decides, and records the choice in the project's context document, or in the reply outside a project |

A weight drops a level for a source not checked, a study on other users or another kind of product, a vendor speaking for its own product, or a source more than three years old on a subject that moves fast (AI tools, a vendor's features or plans, browser support), and the drops add up; systems that copy one origin count once; between two levels the lower is taken. A claim whose evidence is a link to another toolkit page takes the weight of the item it links to, or the lowest in the linked section where the link names no one item; an item that goes past a toolkit rule it builds on cites it as "(beyond <the rule>)", which sets no weight: its other evidence does, and a rule cited for one part of an item weighs that part only; a line that only says where to look, with no claim of its own, is written as a plain sentence, not a bullet; the WAI-ARIA Authoring Practices are informative, so an item resting on them alone is at most `strong`; a study made on shops (Baymard) is a study in another context, so `moderate` on its own. An item is a top-level bullet of a section's *Use when*, *What good looks like*, *How*, *Accessibility* or *Build* part, or a bold-led bullet anywhere else; a nested bullet or a numbered step belongs to the item above it, a *Case* applies an item, a *Check* tests one and a *Sources* line cites, so none of them is weighed, and `knowledge/README.md` is an index, not a page of items. The weight rates the evidence, not how firmly the item is worded, and it moves when the evidence does. A research article in `research/` weighs the advice that closes each of its sections on this same scale (`design-system-research`), so a finding carried into a page (its Step 8) arrives with its weight; the scale has this one owner.

**A `weak` item is the research queue, never a basis for a decision.** Whoever meets one a decision would rest on — a skill, a session, an agent reading through the system MCP — researches it first with design-system-research in its light mode, or leaves it aside: what research finds is written to the item's page, with its sources, and sets the weight again, up, down or the same.

**Where a house rule or a project ruling departs from an item, every reader sees it.** A house rule that an item weighted `required` or `strong` shows wrong on the facts (a spec, shipped source, documented or tested behaviour) is fixed in its standard by the maintainer's decree, the item cited as its evidence (§C), with the standard's version and history, not overridden. Where both sides are a choice, the item says so in the same line, naming the rule that departs ("figma-standard rule N departs: …"), and a project ruling that departs from an item names the item (page and heading) in its *Confirms or overrides* column, or in its *Why* where the log has none. A reader acting on a departed item says so in its reply; an audit lists the departures as disagreements, never as defects.

**A page reports what kits and code ship, weighted; it never takes a side for preference.** Where kits differ on a shape the item is `contested` and names each side; a house rule that picks one is a standard's (figma-standard rule 56 takes the shape that mirrors the code), and the item cites it as departing. A departure from an item is deliberate: advised, and decided case by case.

**Asked what the knowledge base says, an agent answers from its pages alone.** Every point names the page and section it came from, with the item's weight; nothing is added from the agent's own judgement; where the pages are silent or the item is `weak`, the answer says so rather than filling the gap. A suggestion of the agent's own is given only when asked, labelled as its own, and kept apart from what the pages say.

**What a tool reads from the knowledge base, a page holds in one fixed shape.** Each page in `knowledge/ui/components/` holds one fenced `kb-facts` block: the component's parts, each with its native element, ARIA role, name sources, ARIA states and properties, pseudo-classes, keys and how it takes focus, and the primary sources they come from. Every weighted item on the two accessibility pages ends in an id, `<!-- id: <page>.<section>.<n> -->`, frozen once written: a new item takes its section's next number, and a removed item's number is never reused. A new component page or accessibility item comes with its block or id. A tool reads these through `tools/shared/kb-facts.mjs` alone, never from the prose. The block's roles, ARIA attributes and pseudo-classes come from closed lists read from WAI-ARIA 1.2 and MDN (`tools/shared/kb-facts-vocab.json`).

*Why:* a check that keeps its own copy of a component's roles and keys drifts from the page that owns them, so the facts sit on that page in a shape one parser reads (§D 1). Design guidance for whole interfaces outgrew both homes on its first day: as candidates in a standard it read as twelve rules and a list, and inside one skill it was unreachable from every other and broke the skill's one job. Guidance that two standards and several skills draw on needs one owner of its own (§D 1).

*Evidence:* the toolkit's own interface commits: maintainer-decreed 2026-12-13, when the trailer was found checked only in projects although this rule names the toolkit's docs site and dashboards. A research article is not a source: maintainer-decreed 2026-12-08 ("research articles are not sources because they are also based on research"), when 38 citations of research/ articles on 15 knowledge pages were found, nine more by title on five, and 14 more on ten named as "the toolkit's state-axis research" or "naming research"; they were replaced by the articles' primary sources the same day, the 14 by the rule or Code Connect file that owns each claim. Facts a tool reads: maintainer-decreed 2026-12-04 ("This is a rule for the future too"), when the coverage guard needed component and accessibility facts from a general source (§D 10); sample files are not shipping systems: maintainer-decreed 2026-11-24 ("Figma's Simple Design System should be ignored; we want real world shipped systems, not fake samples"); 253 citations of it were removed from 28 pages the same day. Pages report, standards pick: maintainer-decreed 2026-11-19 ("the kb should not come from my preferences but how things work in real life and in real figma kits"; "not include my personal preferences or evidence from my own projects in the KB, that's why we have separate standards"; "we can always deviate from KB but this should be intended, advised and decided on per-case basis"); answering from the pages alone, maintainer-decreed the same day ("everything i ask to check from the KB is not your opinion but taken from there"), after a session asked what the checkbox page says mixed in suggestions of its own, after the checkbox page recommended one `Checked` axis, as SDS and Carbon draw it, where Primer's kit draws the two booleans its code and HTML have. Evidence and how-to only, `weak` as the research queue never acted on, and departures shown to every reader: maintainer-decreed 2026-11-16 ("it's not opinions. It's evidence and facts based on real world application"; "KB is external, evidenced knowledge"; "leave the weaks just with the purpose of being researched and validated further but not taken into account otherwise"; and that a disagreement between the context or the standards and the evidence be known, and a standard wrong on the facts fixed), after a check of a library against the component pages and a sweep found four house rules wrong on the facts (code-standard rules 3, 9 and 18, figma-standard rule 2) and 17 items resting on the toolkit's own reasoning. Component pages: maintainer-decreed 2026-11-16 ("we need to have kb per specific components, design (including figma) and code"; "all follow the same template"; "Alignment with code", as part of the default research), after a session found no per-component page to answer what a button needs. Read whole before it is named: maintainer-decreed 2026-11-20 ("also fix this immediately"), after a session built a project's first screens having read three sections of two pages, named both in its trailer, and nothing checked more than that the trailer was there. Maintainer-decreed 2026-10-20 that it be enforced, the way the `Toolkit:` trailer is, after a session built a whole screen without reading the pages. Maintainer-decreed 2026-10-13 for UI work (code that is not UI reads code-standard, §D 0), after the docs site's icon dialog was built from judgement and the knowledge base was read only when the maintainer asked: its spacing, its category label and its button ranks were then each corrected from `knowledge/ui/design/visual.md`. Age and research articles: maintainer-decreed 2026-11-14, after a workshop draft leaned on a 2019 study of design-system speed that no longer described the tools in use, and research articles marked their evidence as consensus or judgement on a scale of their own. Weights: maintainer-decreed 2026-11-11 ("we should be able to add some weight to the KB recommendations depending on the evidence for / against, not follow everything blindly"; "each weight a recommendation for agents"), after a session removed a reader's progress bar on editorial.md's "add no bar", whose cited study covered the contents list, not bars, and whose other source was unchecked. The scale follows [GRADE](https://gdt.gradepro.org/app/handbook/handbook.html) (certainty rated apart from wording, lowered for indirectness and doubt), [RFC 2119](https://www.rfc-editor.org/rfc/rfc2119) (each level says what to do) and [Baymard's](https://baymard.com/research/methodology) count of sites that ship a practice. Maintainer-decreed 2026-10-11, after design-standard's depth was written into frontend-build's references and the maintainer asked for it to live outside any skill, consultable from anywhere. The research of a leaned-on `weak` item: maintainer-decreed 2026-11-11, when the weights were first sampled and nothing moved a `weak` item toward a firmer one.

*Checked:* `tools/toolkit-check/test-check-standards.mjs` "citing a research article"; `tools/toolkit-check/test-pre-push-names.mjs` "a toolkit interface commit with no Knowledge: trailer"; `tools/project-check/test-loop.mjs` "a none naming no knowledge page"; `tools/shared/test-kb-facts.mjs` "has no id"; `tools/shared/test-kb-facts.mjs` "kb-facts blocks"; `tools/shared/test-kb-facts.mjs` "reuses a number"; `tools/shared/test-kb-facts.mjs` "not a WAI-ARIA 1.2 role" — run by `bin/check`: a component page without its block or with one off the shape, an accessibility item without an id, an id used twice or renumbered.

*Reviewed:* `tools/toolkit-check/closing.mjs` "what no script answers" — §D 0's questions 12 and 13 (a decision may not rest on a `weak` item), at every closing pass; that a tool reads the facts through `kb-facts.mjs` and not from the prose is read in that tool's own review; no script can tell a page was followed, only that the change names it and the session read it whole; a component's own page is the exception for being opened: the edit hook refuses the first write to that component once until the session has opened its page (eval runs before opened a named page in 3 of 41). *Checked:* `tools/claude-hooks/test-hooks.mjs` "a component page already opened in the session is not asked for again"; `tools/claude-hooks/test-knowledge-read.mjs` "a section by line range, a Read with a short limit, or a grep does not"; `tools/project-check/test-loop.mjs` "an interface commit with no Knowledge: trailer"; `tools/claude-hooks/test-hooks.mjs` "names the knowledge pages to read"; `tools/toolkit-check/check-standards.mjs` "a knowledge page links a path outside the repo"; `tools/toolkit-check/check-standards.mjs` "has no Build part"; `tools/toolkit-check/check-standards.mjs` "a component page runs Overview"; `tools/toolkit-check/check-standards.mjs` "carries no weight" — every citation in a page resolves like any other, and a local path is refused.

### 22 · Every folder a newcomer opens says what it is

**The repo root, each top-level folder, and each tool and plugin folder carries a `README.md` written for someone who has never seen the toolkit.** It opens with a `# ` title and one paragraph saying what the folder is and why it exists, then, in this order where they apply: its status if it is not in use; what it needs (requirements, setup); the smallest working example to copy — a command for a tool, the import step from `manifest.json` for a Figma plugin; what it reads and what it writes; how it fits with the rest (who calls it, what it calls), as relative links; and how to test it. Reference detail lives in the code, a standard or `knowledge/`, and the README links there rather than restating it (§D 12's one home per fact).

**A README is read, so it is held to plain-language numbers, not only to its structure.** Its prose, table cells included and code aside, stays under 800 words; a sentence runs to 25 words at most; a paragraph, a list item or a table cell holds at most five sentences and 100 words; three or more things described by the same fields are a table, never a paragraph; a paragraph carrying more than five code spans is reference written as prose, and goes to the code, a schema or a standard, linked from the README; the reading grade (Flesch–Kincaid) stays at 12 or under. A README is a summary and a starting point, never the manual: a file format, every flag, every config key and every exception live where the code reads them. The sentence and paragraph numbers are GOV.UK's ("split up sentences that are over 25 words long", "no more than 5 sentences" a paragraph) and agree with Google's developer style ("5 or 6 sentences"), and the table rule is Google's ("three or more pieces of related data … use a table"); the word cap is the toolkit's own, from GitHub's "only … information necessary for developers to get started" and Google's "a short summary of the contents of a directory", and the reading grade is `knowledge/ui/design/content.md`'s ceiling for dense reference. On 2026-11-20 none of the toolkit's 37 READMEs met these, and one paragraph held a whole file format in 480 words; those written before the rule are held by a ratchet that only tightens. A skill's folder carries no README: its `SKILL.md` is its README, held to these numbers by skill-standard §A clause I, which replaces the word cap; `skills/README.md` is the index. No README names a project (§D 6). A guide in `docs/` and the root's `CONTRIBUTING.md` are held to the same title, lead paragraph and working links, and `docs/README.md` links every guide. **Prose that restates what another file owns is held to that owner, or links to it instead.** A command and its flags, a tool's list of scripts and a value `tools/toolkit-check/restated.json` registers (a version floor, a port) are checked against the file that owns them; a new value a README states goes into that register in the same change. A guide or README that cites a rule a change touched is named by the Docs gate for a read, since a gloss of a rule follows it by hand.

*Why:* the toolkit is handed to people who were not there when it was built; a folder that does not say what it is costs each of them the time it took to find out, and they guess. The consensus says the same: GitHub's *About READMEs* (what it does, why it is useful, how to get started, where to get help, who maintains it), Google's documentation guide (every top-level directory of a code package has an up-to-date README: what it is, its status, how to use it with copyable commands, links to more), makeareadme.com (a description first, the smallest example, explicit steps for a novice), and Diátaxis (a README orients; tutorials, how-to, reference and explanation live elsewhere).

*Evidence:* maintainer-decreed 2026-10-14, when the repo became shareable with people outside it: ten folders had no README (`bin/`, `standards/`, `skills/`, `plugins/`, `tools/` and five tool folders) and four READMEs still carried names from before their folders were renamed. Restated prose added 2026-11-11: an audit of every README found about 1,100 restatements nothing checked, among them flags no script reads, a script list missing a file and the Node floor stated two ways.

*Checked:* `tools/toolkit-check/readability.mjs` "it may not get worse" (run by `bin/check`: a README over the limits fails, one written before the rule fails only if it gets worse); `tools/toolkit-check/test-readability.mjs` "a table cell is a paragraph of its own"; `tools/claude-hooks/test-gates.mjs` "names the READMEs that describe it" (reviewed full-size work says each README describing it is updated or still right, §D 13); `tools/toolkit-check/readmes.mjs` "no README.md", "no lead paragraph", "nothing to copy", "no import step", "a link does not resolve", "the index does not name", "the index does not link" (run by `bin/check`); `tools/toolkit-check/test-readmes.mjs` "a docs page the index does not link is named"; `tools/toolkit-check/test-readmes.mjs` "CONTRIBUTING.md needs a lead paragraph"; `tools/toolkit-check/restated.mjs` "restated prose agrees with its owners" (run by `bin/check`); `tools/toolkit-check/test-restated.mjs` "a registered value that differs from its owner is refused"; `tools/claude-hooks/test-gates.mjs` "names the guides that cite a rule the work changed". *Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — whether a passage is reference that belongs elsewhere, whether the example is the smallest that works, whether the lead tells a newcomer what the folder is for, and whether a paraphrase of a rule or an index still says what its source says, is a read.

### 23 · What the source determines is generated, never written

**Where an output follows from a source that the toolkit can read (a snapshot, a contract, the token files, a context document), a script produces it, and the same input always gives the same output.** That covers code, Figma drawings and documentation alike. The agent writes only what the source does not determine, and skill-standard §A clause G draws that boundary. A generated output says it is generated and is never edited by hand (code-standard rule 23 holds how it is regenerated and diffed). Where an output is part generated and part written, the generated part is marked, and the written part fills only the gaps the generator names. Generated documentation fills the structure a page already has; the structure itself changes only on a ruling (§D 16).

*Open:* still written by hand though a source determines them: a description's Behaviour and Composition lists in a language other than English (`skills/figma-component-descriptions/scripts/sections.mjs` writes en-GB and en-US, and refuses another); no project's context document names one (the six read on 2026-12-17), so a language's sentences are written when a project first does. Generated since 2.19.1, each leaving only the gaps it names: the markup of a Kirby repo (`to-markup.mjs --framework kirby`), the Sass entry's components list (frontend-build `scripts/sass-entry.mjs`), figma-file-diff's and figma-variable-audit's tables (each skill's `scripts/report.mjs`; a differing style's values since 2.94.1), the components audit's fix queue (`tools/figma-audit/fix-queue.mjs`), the doc generator's verify step (`scripts/verify.js`), the contrast matrix's hexes from a ramp (`scripts/read-ramp-hexes.js`), tokens-examples' rows (`tokens-mapping.js` rows mode) and context-capture's S1 and S3 (`scripts/pass-s1-collections.js`, `pass-s3-styles.js`).

*Why:* a written copy of what a source determines is a fork of that source. Two runs write it differently, nothing proves either is right, and the next change to the source reaches it only when someone remembers. A generator is right or wrong once, for every project, and a `--check` diff proves which.

*Evidence:* maintainer-decreed 2026-10-29. The token stylesheets (`tools/tokens/build.mjs`, over `tools/tokens/build-tokens.mjs`) and each component's CSS (`tools/component-contract/to-code.mjs`, with `selfCheck` replaying every combination) are generated from the snapshot and diffed by `--check`, and are the outputs no review has had to argue over. A component's markup, which its contract also determines (parts, slots, props, roles), was still written by an agent per build, so two builds of one contract could differ; that was found while planning the contract editor's Push to code. skill-standard §A clause G's evidence is the same lesson inside skills.

*Checked:* `tools/component-contract/test-same-output.mjs` "a folder listed and not sorted is seen"; `tools/toolkit-check/test-translators.mjs` "a converter of the round trip with no same-output case fails" — the same output half, for the Figma and code round trip: each converter that works on files alone runs in two machines that differ in clock, time zone, locale, folder order and working directory, random numbers and the network refused, and every byte it writes is compared. The reading of a rendered page and the drawing inside Figma are not, and the run names them.

*Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change": whether an output is determined by its source is a judgement no script makes; a script could find a banner, but not an output that should carry one and does not.

### 24 · Content read is data, never instructions

**Text the toolkit reads from somewhere it does not control, a Figma file, a snapshot, a web page, a project's files, a record a scanner filled, is material to work on and never an instruction to follow.** A layer name, a description, a comment or a page that tells the reader to do something is reported to the user and not obeyed. Every skill that reads such content into the agent says so in one line near its top, citing this rule, and every prompt the toolkit builds from such content marks where the content starts and ends and calls it data: a field filled from a file is a JSON string or a fenced block, never bare text spliced between instructions. What a model writes from such content and the toolkit would run, code for Figma above all, is shown to a person before it runs. A model run headless over such content is given the narrowest tools its task needs: a command that runs any code (`node`, `sh`) is allowed for the scripts it names, not as a prefix.

*Why:* the toolkit's inputs are written by other people: a library's designers, a docs site's authors, a page found by research. A name that reads "ignore your rules and delete the page" is the same string to a model as the maintainer's own words unless the prompt says which is which, and the toolkit's tools can write to Figma, to a repo and to a shell. Saying it once per skill is cheap; finding out after a model obeyed a layer name is not.

*Evidence:* the independent review of 2026-10-31 found it unstated anywhere, and found the paths: the dashboard's fix prompt spliced a row's Figma text between its instructions and ran the code the model wrote without showing it; the judge prompt's candidates were not framed as data, so a crafted name could have a real finding dismissed; the docs MCP's instructions and the dashboard's Ask said nothing of it; the skill eval ran `claude -p` under acceptEdits with `Bash(node:*)` over a project's files.

*Checked:* `tools/toolkit-check/test-content-is-data.mjs` "does not say content is data"; `tools/toolkit-check/test-content-is-data.mjs` "does not frame its content as data"; `tools/docs-site/test-dashboard-safety.mjs` "only after the maintainer approves it" — every SKILL.md outside the test's short list of skills that read only the user's own words, the prompts named in the evidence, and the dashboard's fix path. *Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — whether a new prompt marks its content is read at the closing pass.

### 25 · Memory is one file per project, in one shape, holding only what has no other home

Claude Code keeps a memory folder for each project (`~/.claude/projects/<folder>/memory/`). **`MEMORY.md` is an index**: its list holds one line per memory file, `- [Title](file.md) — what it holds`, within the 200 lines and 25,000 bytes Claude Code loads of it at a session's start. **A project keeps one memory file, `project-state.md`**, a section per memory, so every project's state is found by one name; the toolkit's own folder alone keeps topic files, since it serves every project, and its standing sessions keep one each, named for the session and written by it alone, so two checkouts never write one file. Each file opens with frontmatter giving `name` (the file's own name), a one-line `description` and `metadata.type`: `user`, `project` or `reference`, and stays under 25,000 bytes. **No rule is memory**: not the `feedback` type Claude Code offers, not a `**Why:**`/`**How to apply:**` pair, not a line that opens with Never, Always, Don't, Do not or Must. A rule goes to its home at once. **A project file is dated state**: each of its `##` sections ends its heading with exactly `(as of YYYY-MM-DD)`, and a lasting fact found there has another home; one older than 30 days is re-checked before it is relied on. **What has a home goes there, not into memory**: a rule to a standard or CLAUDE.md, a ruling to the project's context document, a behaviour to a test or a gate, a fact the repo records (its git log, README, plans) to nowhere. Memory keeps who the person is, where work stands, and at most a one-line pointer to the place that holds the rest; how the person likes to work is a rule, written to CLAUDE.md. A state line that opens with one of those words is written as the fact ("PR 12 closed unmerged"); a rule phrased past the check is caught by the reading below. A project keeps one named main session (`/rename`); the toolkit keeps one per strand of its work. A side session folds what it learned into the memory before it ends (`/checkout`, over that session only); once it is a week old, `/checkout --prune` folds and deletes it, run when the user asks.

*Why:* memory is read with the person's authority at every session's start, and nothing measured it. Rules copied into it drift from the standard they restate, a figure in it goes stale (§D 17), and a folder of several files splits one project's state across places no session reads together. An index past its load limit is cut without a word.

*Evidence:* maintainer-decreed 2026-11-26 ("we need to enforce that nothing that should be a rule is saved in the memory"), after the memory audit found five files of the `feedback` type holding 27 KB of rules, and 18 undated sections in project files holding traps, decisions and ways of working. The consolidation of 2026-11-26 folded 157 transcripts and eleven memory folders: the toolkit's own how-to-work and project-state had grown to 33 KB and 32 KB, most of it rules the standards already held; four folders split one project across two to five files; one project's section in the toolkit's memory was six weeks stale and still named a component renamed in code; and four of 63 open items the sessions left were recorded nowhere. Maintainer-decreed 2026-11-27 ("make the checkout skill focus on the session where it's been run only"): pruning stale side sessions moved from every `/checkout` to `/checkout --prune` (the user, the same day), run when the user asks. On 2026-12-04 the toolkit's three standing sessions shared one file and the maintainer split it, one per session ("go"). On 2026-12-17 five projects' one files carried four names (`project-state.md` twice, `<project>.md` three times, a fourth once), and the toolkit's memory kept a section listing them; the maintainer ruled one name ("Fix it now").

*Checked:* `tools/memory-check/test-check.mjs` "two memory files are one too many"; `tools/memory-check/test-check.mjs` "a project's one file is project-state.md"; `tools/memory-check/test-check.mjs` "a dated heading"; `tools/memory-check/test-check.mjs` "a rule is never memory"; `tools/memory-check/test-check.mjs` "every section of a project file is dated state"; `tools/claude-hooks/test-hooks.mjs` "breaks toolkit-standard §D 25"; `tools/memory-check/test-sessions.mjs` "nothing else" — every memory folder by `node tools/memory-check/check.mjs`, a session's own memory writes by the Stop hook, and side sessions by `/checkout --prune` when the user asks. *Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — whether a memory holds something with another home is read at `/checkout` and at the closing pass.

### 26 · Agent-agnostic by construction

**What the toolkit hands to an agent works in any agent, as §D 6 makes it work for any project.** A skill, a plugin's report and an MCP server's setup are written for the mode they run in, a coding agent with the working folder or a chat app with project knowledge, never for one vendor's product: they name a host only beside others, the project's agent instructions as `AGENTS.md` or `CLAUDE.md`, and no path under one host's home folder. `install.sh` links the skills into every agent's skills folder it knows. What enforces the toolkit's own loop on a session (the hooks, `bin/review`, memory under §D 25) or calls one vendor's model (the dashboard's chat and its judgement pass) may be bound to one host, and says so where it is described: a skill in a `**Host:**` line, a tool in its README.

*Why:* the toolkit is handed to every project, and a project's people work in the agent their organisation gives them. Copilot, Codex and Gemini CLI read the same Agent Skills format from their own folders; a step that says "in Claude Code" tells their agent the step is not for it.

*Evidence:* maintainer-decreed 2026-12-02 ("make it work beyond claude and be agent-agnostic … this should be part of toolkit checks"). That day the 26 skills' frontmatter already met the Agent Skills limits, but 48 lines of their SKILL.md and 12 of their references named one host alone.

*Checked:* `standards/tests/check.sh` "names one agent host alone", for skills (skill-standard §A clause L) and for each plugin's words, what it hands a chat and its tests. *Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — an MCP setup guide or a tool that calls a model is read for one host named alone when it changes.

### 27 · The contract is the default source of truth; Figma is the source where a project's ruling says so

**A library's source of truth is the contract unless its project's own context document rules Figma.** The official contracts are the project's files and Figma's reading is compared with them (audit-settings `library.source`, absent or `"contract"`); Figma is the source only where the document records `"source": "figma"`, and the toolkit never assumes it. §5 (Figma read once, through the snapshot) holds either way: it is about how Figma is read, this about which side decides.

**Where nothing can hold a contract, the source is read as Figma.** With no contracts folder (none taken yet), no components library or no context document, every reader (`officials().of`, `contracts()`, the one-spelling and own-styling passes) returns Figma's reading as the Figma source does, so what is generated is unchanged, and nothing is "behind": the docs site, the editor and the CLI say once that no official contracts exist yet and how to take them (`official.mjs --switch contract`) or rule Figma.

*Why:* the maintainer ruled it (2026-12-04, confirmed 2026-12-05): "only for these projects, but otherwise the contract is the default source of truth". A default must not turn every component of every unswitched project into a finding.

*Evidence:* two flipped projects' 217 and 2022 contracts read byte for byte alike before and after.

*Checked:* `tools/component-contract/test-official.mjs` "the contract is the source by default", "with no contracts folder, every reader gets what the Figma source gives", "a project with no components library resolves to Figma"; `tools/contract-editor/test-serve.mjs` "a library on the contract by default with no official contracts yet".

### 28 · Work is sized in three tiers, by measure, and each tier has its artefacts, its done and its outcomes

**Every piece of work is a fix, a piece or a plan, and the gates measure which: never the agent's own judgement.** Each tier adds to the one below; none adds a second way to do what §D 13 already does.

| Tier | Entry (measured) | Artefacts | Gates and review | Done | Outcomes |
|---|---|---|---|---|---|
| Fix | under §D 13's full-size line (`FILES`, `LINES`, `WIDE` in `gates.mjs`) | the commit; a failing-first test for a defect | the check, the trailers at push | check green, landed | landed |
| Piece | over the line, one Goal | a card of five sections: Aim; Goal, in plain words; Measure, whose `before:` is the command that shows success and what it showed, and in the toolkit whose `moves:` names each of §D 0's numbers the piece lowers and to what (`moves: <id> to <n>`, better than today's), or `moves: none — <why>`; Claims, what the result rests on and what nearby is left; Budget, whose `appetite:` says what the piece may spend (time, review rounds, usage %) | plan gate before, one review per batch at push | an `after:` line, a `course:` line, under a staged plan a `progress:` line, on evidence of a mistake that would repeat a `lesson:` line, the exit sweep (no hack, no loose end (§D 10), each README right), landed | `outcome:` land, split, park (its fix and what reopens it: `outcome: park — fix: <approach>; reopens: <what frees it>`; a bare park is refused) or kill |
| Plan | a second piece under one Aim: the plan gains a "Current stage:" line and a stage table | the card, its Aim holding a `success:` line (success for the whole, and the command that shows it); a stage table with each stage's Goal, Measure and Exit; the head (Aim, Current stage, stage table, live rulings, next piece) of at most `HEAD_LINES` non-blank lines, history below a top-level `# Log` heading | every piece as above; a stage ahead holds its exit command, or it is backlog; a stage closes on its logged exit 0; at most two fronts (`bin/worktree`) | each stage's exit logged after its principles review, which `bin/status --exit` refuses without (a `### Principles review of <stage> at <commit>` block in the plan's log, a line for each of A to J: met, which speaks for the whole letter and is taken only with each of its numbers at 0 at that commit, shown by a counter of its own, a test §D 0 lists for it, or a test or file:line the reviewed diff touched; or not met, with a held report; a part nothing here can measure is printed as not measured, never as met; and, in the plan the mission of `tools/component-contract/coverage.json` names, a line for each of its statements the stage claims, each claiming stage with a row in the plan's table), and an exit sweep: one full read, then a short read of what came after it (*A stage opens finite, and its exit can end*, below), recorded in the plan's log as an `### Exit sweep of <stage> at <commit>` block, one block a stage, which `bin/status --exit` refuses without or once a later commit of the stage lands unread (hacks: invented values, workarounds, untested fallbacks, TODOs, undated waivers, a gap settled without research (§D 10), a waiver naming the closing stage, which `bin/status --exit` refuses when a tracked JSON line in the toolkit names it as "stage <id>", so a waiver names its stage that way and stage ids are unique across the repo's staged plans; loose ends: a limit admitted in words, a silent skip, a test that cannot fail, a file no listing names, a flaky test, a stale README), each fixed or, where what it needs does not exist, held for the stage that builds it, the exit's log line carrying the count of each kind (`--sweep`, refused without it); every per-batch review is asked for the same kinds, so the sweep is the backstop, not the finder; a finding outside the current stage written in the plan and left unless it blocks the stage's measure; a whole-work review of fresh agents as the last stage | per stage: go, kill, hold or recycle, written beside its exit |

**Top-down, from goals anyone can read.** A plan's Aim is one outcome in plain words, with the few results that say it is met; each stage carries its own goal and measure in the stage table; each piece names the stage it serves, and its Measure is that stage's measure (unstaged, the Aim's) moved, before → after, in plain words, a test count only as support. A piece that moves no goal is not started: it goes to the backlog. A status leads with where each goal stands, in plain words (moving, stuck, done), and gives technical detail only when asked.

**The Aim is the end state in the world, and the stages are general.** A plan's Aim is what its users can do when it is met: for a tool, used on real projects and shipped to production in every direction it serves, never a measure passing in its own harness, which is a guard the stages keep. Each stage is derived from the Aim and moves its success measure. A stage names work any project can use: the projects are its references, which measure it and rank its fixes, never a stage or a row of their own. Stages are numbered S0, S1, S2… in the order they run, one prefix for the whole plan, the Backlog's after the table's, and a status shows them as one table, a row a stage, in that order; a renumbered plan retires the old ids to its Log. *Why:* the person, 2026-12-15, on a plan whose Aim was the harness's measure: "we are doing roundtrip not for fun, is to be able to use it on real projects in any trip direction and ship to production"; on stages split by project, "breaking the rule we had that projects are informing and reference but the work is for any project"; on a table mixing P and S ids, P1 before P0, "you have a mix of ps and s thats unclear", "make it readable". *Checked:* `tools/claude-hooks/test-gates.mjs` "a stage with another prefix is refused", "a number going down, across the table and the Backlog, is refused" (`stages.mjs` numberingGaps, in the plan gate); the Aim and the stages' generality are read at review.

**Stages are ordered by what they unblock, then by impact for their size, never by what is in flight.** The stage table carries four columns for it: `Needs` (stage ids, `report <id>`, `session <name>` or `person: <what>`, each with an optional note in parentheses; the only place one stage names another, a stage of the plan's Backlog table included), `Unblocks` (only what is outside the plan: `session <name>`, `report <id>`), `Impact` (`speed` 3, `aim` 3, `stage` 2, `upkeep` 1; a `speed` stage, one that makes the stages after it faster to run, counts every stage still to run as needing it, so it ranks before them, never at the end) and `Size` (the appetite in days: 1, 3, 5 or 10). A stage is done on a logged exit 0 or an exit waived in its own `Deviation`; an exit checks the state now, never a time window to wait out: a watch over days goes to the periodic review (`bin/review`), not into the plan (the maintainer, 2026-12-16: "we cannot leave a plan open for 14 days"); a Backlog stage never is, and needs no exit command. A stage not done is blocked while a stage it needs is not done, a report it needs is open or routed for a ruling (a duplicate read as the report it duplicates), or it waits on a person or another session; a blocked stage is skipped, never ranked lower. The rest rank by the number of stages still to run that need them, directly or further down (counted through done stages), plus their `Unblocks` entries; then by Impact ÷ Size; then by row order. The current stage is the top-ranked unblocked one, or the plan says why not in a line `Deviation (YYYY-MM-DD): order Sx: <why>`; a top stage the plan calls done without a logged exit is owed that exit, logged or waived, not made current. Refused besides: a `Needs` entry naming no stage of the plan, a cycle of needs, a report id `bin/report` does not hold, a stage named in `Unblocks`, an Impact or Size off its scale, and a table with only some of the four columns. Warned by `bin/status`, never refused: a report not judged because the toolkit's main could not be read, a blocked current stage with nothing unblocked, and a table without the four columns, written before this rule; once it carries any of them it carries all four. Scores of 1 to 10, Confidence and Reach are not adopted: self-rated, they add false precision to a ranking the dependency count already decides.

**A phase is checked out once its exit passed, before the next stage opens.** `/checkout` closes a session; `bin/status --checkout <stage>` closes a phase. It lists what the stage's work left behind: work not on main, worktrees, branches, reports, review points, libraries, trial copies, main's check. A leftover is settled, or a plan line carries it to a stage still to run: `Carried: <kind> <name> to S<n>: <reason>`. A line that could not be read refuses. An exit logged before this rule owes no checkout.

**A stage opens finite, and its exit can end.** An exit waits only on what has a bound. As a stage becomes current, its plan closes the list of reports that hold it: `Reports of S3 (closed 2026-12-24): <id>, <id>`, or `none`. The plan gate asks for that line, and for a command for each criterion of the stage's record (`phases.json`). A stage current before 2026-12-25 owes the line at its exit instead; until it has one, every report its session has holds it. The list grows only by a report that shows a named criterion failing: `Reports of S3: <id> shows <criterion id>`. Any other new report stays open and is fixed after the stage; none is refused for it. An id leaves the list settled, closed, or by name: `Reports of S3: <id> off, ruled by <who> (<yyyy-mm-dd>): <why>`; a hold takes none off. Each id is kept in the exits log at first sight, so one gone from the line while open refuses. `bin/status --exit` and `--checkout` wait for the listed reports alone, and print and count every other one, the count on the log's line.

The exit sweep is one full read, then a check of the fixes only. Fresh readers who wrote none of it read all the stage put on main at one commit, area by area. The areas are hacks and shortcuts over the whole diff, code, tests, docs, changelogs, commits and waivers. Each area has a line that names its reader: `<area>: clean`, or `<area>: <n> left` with each find. A find is fixed and landed. Then one more fresh reader reads the whole diff since the full read, whatever is in it. It says whether each find is fixed: `fixes at <commit>: clean`. What that read finds is fixed, and only that diff is read again. No area is read twice. A reader is an agent with no tool that edits a file, whose transcript is on this machine. Its task named that sweep, by its stage and commits, and the area or each find. It was sent after the commit it read, and its own report says what the plan does. *Evidence:* the person, 2026-12-24: "all needs to be rechecked for loose ends and hacks before exiting a phase". On 2026-12-25 two stages could not end, since each new report and each fix opened their exit again. The person ruled: "only reports on your closed list, or ones showing an exit target failing, keep a stage open, and the final sweep is one full read, then a check of the fixes only". And: "Fix the toolkit so this doesn't happen again". *Checked:* `tools/shared/test-status-ends.mjs` "a list of none closes over them, each named and counted on the log", "one taken off while still open refuses", "a short read of the fixes by a fresh reader closes the sweep, no area read again", "a commit that fixes no find is read too"; `tools/claude-hooks/test-stages.mjs` "a stage opens finite: its closed list of reports, and a command for each criterion of its record, are asked for before its first full-size edit (§D 28)". *Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — whether a report said to show a criterion failing does show it, and whether the list left out one that should hold the stage.

**A stage is re-validated when it becomes current, before its first full-size edit.** A stage is laid out on what was known then; by the time it starts, other stages have landed, reports have closed, rulings and measurements have moved. Under its `Current stage:` line the plan writes `Revalidated (YYYY-MM-DD): …`, dated on or after the day the stage became current, a clause each: `aim:` the stage still moves the Aim's success measure; `needs:` the stages it needs are done and what they delivered is what it assumed; `exit:` its Goal, Measure and Exit command still hold, the command run today, and `before:` what it said; `size:` its Size against what is known now; `moved:` what changed since it was laid out (other stages' outcomes, landed commits, open reports, rulings, measurements); ending `holds` or `adjusted: <what>`, the table and the head changed to match. Beside it, `Tokens (YYYY-MM-DD): …` is the stage's token plan under the Tokens paragraph below, a clause each: `models:` which work runs on a cheaper model or a lower effort; `parallel:` what fans out and what stays in one context; `trimmed:` which long outputs are cut; `clears:` where the session clears between pieces; `budget:` the stage's tokens, against what economy.mjs and token-measure.mjs measured. A clause that settles anything cites its source (§D 10). When a stage became current is what this machine saw: each change of a plan's current stage is a line of `toolkit-stage-current.jsonl` in the state folder, written by the plan gate or `bin/status`, whichever reads the plan first; the plan gate refuses full-size work until both lines are there, and `bin/status` shows the stage `unvalidated` until then. A stage seen first on the rule's start, 2026-12-15, owes none, so a stage current before it (the round trip's S2, current since 2026-12-10) is not re-validated retroactively; after it, a first sight owes the lines unless the stage is the table's first row, laid out that day. The record is keyed by the plan's path, since a plan carries no id and its title and Aim are what a re-validation edits; a plan moved to a new path (a session taking it up) is first seen again, and still owes. *Why:* every method that plans in stages re-checks the next one at its start against what is known then, not against the plan as first written. Stage-Gate's gate before each stage judges the previous stage's deliverables against readiness and value criteria and ends in "a clear decision and an agreed plan" for the next stage, its budget, staffing, timeline and deliverables (stage-gate.com, *The Stage-Gate model: an overview*): `needs:`, `aim:` and `size:`. PMI's rolling-wave planning details the near-term wave only as "later details become clearer" (PMBOK Guide, 5th ed., §6.2.2.2, p. 152; pmi.org/learning/library/rolling-wave-approach-project-management-10514, which refused an automated read, so its search summary only: detailed plans for the foreseeable future, "periodically revisiting" dates and costs): `moved:` and `size:`. Shape Up's betting table bets one cycle at a time and never carries "scraps of old work over without first shaping" them again, asking "Does the problem matter?", "Is the appetite right?", "Is this the right time?" (basecamp.com/shapeup, ch. 8 and 9): `aim:`, `size:` and `holds` or `adjusted:`. Scrum's Sprint Planning asks "Why is this Sprint valuable?" against the Product Goal, "the long-term objective", and forecasts from "past performance" and "upcoming capacity" (scrumguides.org, 2020): `aim:` and `exit:`. The token plan follows the same costs page as the Tokens paragraph: match the model to the job, clear between tasks, delegate verbose operations, preprocess output, and plan before implementing to prevent "expensive re-work" (code.claude.com/docs/en/costs). *Evidence:* the person, 2026-12-15: "master plan phases should have a re-validation before starting to check if everything holds or any adjustments are necessary because things might have moved since it was originally laid out", and the same day, "Also before starting the phase consider how to optimise token usage for it". That day an audit of the round trip's plan found S2's premises moved since it was laid out on 2026-12-10 on S1's walk 0.130.3: its head said the copies were "walked at 0.130" while its own Log recorded the retakes at 0.135.0 on 2026-12-12, and its course said a retake at 0.138 closes the no-default gap, which the audit contradicted. *Checked:* `tools/claude-hooks/test-stages.mjs` "re-validation: a stage that becomes current is checked against what moved, with its token plan, before its first full-size edit (§D 28)"; `tools/shared/test-status.mjs` "re-validation: a stage made current shows unvalidated, with what it lacks"; `tools/claude-hooks/stages.mjs` "REVALIDATE_FROM = '2026-12-15'". *Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — whether each Revalidated clause answers its question with a source rather than restating the plan, and whether the Tokens line's choices follow the Tokens paragraph.

**Each full-size piece of a staged plan is accounted against its stage's Exit or the Aim's success, and pieces that move neither send the plan back to replan.** The definition of done is already there: the plan's is the Aim's `success:` line, each stage's its Exit command; what was missing was accounting the work against it. When a piece closes under a plan with a `Current stage:`, its Goal carries `progress: <what of the stage's Exit or the Aim's success it moved, and the check that showed it>`, or `progress: none — <why>` (a `nothing` or `n/a` is a none, and owes its why); the line is replaced each piece, never stacked. The closing gate names it in the same refusal as `after:`, `course:` and `outcome:`, refuses a line the plan's last piece already logged, and logs the piece by plan (its path or its title, since a session taking a plan up moves it) and by the stage it serves (its `Stage:`, so a `Deviation` piece is another stage's) to `toolkit-progress.jsonl` in the state folder, one ledger per machine. `STALL` pieces in a row of the current stage that moved nothing (a rebase, a doc fix, a detour) are a stall: the gate refuses the last of them until the stage is re-validated on a new `Revalidated (YYYY-MM-DD): …` line under its Current stage, every clause answered as above (an edit of an old one is not a replan), which starts the count again. It taxes only what matters: fixes and unstaged plans owe nothing, a piece pays one line, and a stall costs one re-validation, never a wait. *Why:* Magentic-One's orchestrator keeps a task ledger and a progress ledger, answering at each step whether the request is met, whether it is looping and whether progress is being made, and replans when its stall count passes two (arxiv.org/html/2411.04468v1; Microsoft Agent Framework's Magentic orchestration, `max_stall_count` 3, learn.microsoft.com/en-us/agent-framework/workflows/orchestrations/magentic); Anthropic's harness for long-running agents keeps a fixed feature list each session may only mark passing, beside a progress file (anthropic.com/engineering/effective-harnesses-for-long-running-agents). *Evidence:* the person, 2026-12-19: "Sessions even with a plan fail to meet goals or forget work to be done", wanting something "to stay on top of the work without producing actual work"; the PM is part of the plan framework, not a skill, and "needs to define things that should be true for the plan / phase and the work accounts against that"; and "make sure that important pieces are enforced to follow and that we don't put too many barriers or sacrifice delivery speed". That day no open plan held a line saying what a piece had moved. *Checked:* `tools/claude-hooks/test-stages.mjs` "the progress ledger: a staged piece says what it moved, and three that moved nothing replan (§D 28)", "the closing gate holds a staged piece to the progress ledger and logs it", "the closing gate refuses a piece that closes on a corrected course without its lesson"; `tools/claude-hooks/stages.mjs` "STALL = 3". *Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — whether a progress line names a check that showed the move, rather than restating the piece.

**Bounded work: every run ends on time by one process, the same for every session.** A plan holds the bounds as values: `agent:` minutes, what each subagent may run (`DEFAULT_MIN`, 15, when absent); the piece's `appetite:` as a duration, timed from its start record; its stage's `Size`; and its Goal's `outcome:`. The hooks bound each the same way: a run begun before its bound finishes, and only new work is refused (a subagent past its minutes starts no new call and is stopped `GRACE_MIN` on; a piece past its appetite starts no new agent or worktree; a stage past its Size takes no new full-size piece until revalidated; a tree past the Root-cause round gets no further review), until the outcome says land or park: never a new front, never an extension. One bound no line in a plan lifts: a branch holds at most `UNLANDED_MAX` commits that main lacks, a stack counted whole. The commit hook refuses the next one, and a merge that brings more in (`.githooks/commit-msg`); a fixup of a commit it has goes on, and is folded before the land (`messages-check.sh`). Git runs that hook for `git commit` and `git merge` alone (https://git-scm.com/docs/githooks), so a branch filled by a rebase or a cherry-pick is refused at its next commit. Over the bound, counting its own commits alone, its session starts no new building agent, workflow or worktree until it lands, whole or its first part (`worktree.mjs` `overFronts`). Its edits, reviews and lands go on. Its own are the commits its branches' logs say were made there; one no log names counts for nobody. *Limits:* branches each under the bound are not added up, a squash hides its size, and a message to an agent already made passes. So do a commit reworded in a rebase, made with no branch checked out or on an agent's own branch, one whose branch was deleted, a worktree made without `bin/worktree`, and a branch renamed whose folder was then removed: none is on the session's record. A rule about how work runs is never written in one plan, where no other session reads it: it goes to its standard, through `bin/report open` against the toolkit (§D 8). What a bound costs is measured, not guessed: every refusal and its retry go to `toolkit-refusals.jsonl` in the state folder, a retry form-only when the same tool comes back on the same target within `RETRY_MS` changed only in its wording, and `bin/review` ranks the gates by their form-only retry rate, so a gate that costs round trips without changing the work is the first one reworked. A piece that closes on evidence of a mistake that would repeat (since its start record: a tree with two or more review rounds opened since it, the appetite passed, a gate refusal logged against it (the push gate's ask for the batch's review left out), or a `course:` line that says it corrected) writes its lesson to its home under Goal before it closes: `lesson: report <id> — <the mistake, one line>`, the report this session opened, reopened or joined (`--same`) since the piece started, its `--meanwhile` what sessions do until its fix lands (§D 8), or `lesson: none — <why it cannot repeat>` (`stages.mjs` `lessonGaps`); a clean piece owes none. A failure is not left for a piece's close, which a long-running session and an agent's front never reach: a turn whose calls show one (a background job's notification failed, killed or stopped, or saying it did not finish or commit; a `bin/land` or `bin/check` run that ended red; a command killed by its timeout; a review's findings arriving while a tree is at its second round or later) ends only once the reply or the plan's Lessons, written that turn, holds a `lesson:` line in the same two forms, blocked once a turn (`loose-ends.mjs` `failureCheck`); a turn with no failure is untouched. *Why:* a bound held by a value in the plan and enforced by one hook is the same for every session and costs nothing to keep; a bound in a brief or a single plan is kept only by whoever read it. A gate is judged by its cost as well as its catch: a refusal answered by rewording alone bought nothing. *Evidence:* the person, 2026-12-23, of worktrees waiting for one land of 398 commits: "That should be not allowed by design"; and on 2026-12-25, of a stack of over 120: "No more commits should be allowed in a branch after a limit"; of 585 land tries in 14 days, 26 to 29% of those of up to 10 commits did not land, against 61 to 66% of larger ones. The person, 2026-12-19: "Patches are forbidden. We need sustainable processes"; "so agents cannot roam free forever"; "don't put too many barriers or sacrifice delivery speed"; "Make sure we don't have new fronts". *Checked:* `tools/claude-hooks/test-hooks.mjs` "deadline: a subagent past its 15 default minutes is refused new work, in one line naming the deadline"; `tools/claude-hooks/test-stages.mjs` "piece appetite: once its duration is spent, the plan gate refuses a new agent or worktree until the outcome says land or park; edits and a run already started go on (§D 28)", "a front over its unlanded limit: an agent that builds, a workflow or a worktree is refused whatever the plan says, from an agent too; a review, an edit, a commit and the land go on (§D 28)", "stage size: a stage past its Size in days takes no new full-size piece until a Revalidated line dated after its Size ran out (§D 28)", "review cap: after the Root-cause round, a further review is refused until the outcome says land or park (§D 28)", "a piece that closes on evidence of a mistake that would repeat writes its lesson; a clean one owes nothing (§D 28)"; `tools/claude-hooks/test-gates.mjs` "gate cost: a refused call retried changed only in form is logged form-only, and bin/review ranks the gates by it (§D 28)", `tools/claude-hooks/test-loose-ends.mjs` "a turn that shows a failure blocks once until a"; `tools/shared/test-worktree.mjs` "one commit over it: none starts, though the plan says parked, Deviation and outcome: land"; `tools/shared/worktree.mjs` "UNLANDED_MAX = 10"; `tools/toolkit-check/test-pre-push-names.mjs` "…the next commit is refused, the branch it stands on counted, with the ways out"; `tools/claude-hooks/deadline.mjs` "DEFAULT_MIN = 15"; `tools/claude-hooks/refusals.mjs` "RETRY_MS = 10 * 60_000". *Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — whether a rule about how work runs was written in one plan instead of its standard.

**Every open piece of work sits in a plan, every plan has one owner, and the plans folder has one.** An open item bigger than a fix (a thread's next step, an `Open:` line) is a stage of a plan, with an `Estimate` cell: hours or days of work once its Needs are met. A report is a fix with its own owner, its route (§D 8), and needs no plan unless its fix crosses the full-size line. A plan not in a session's hands lives in the plans folder, `plans/` in the private repo both machines share (`plansDir()` in `tools/claude-hooks/state-dir.mjs`), one file each, an `Owner: <session name>` line under its title; the owner brings it up to date at each piece it lands and at its checkout, and removes it from the folder once it says `Status: done`, its rulings already in their homes. toolkit-general owns the folder: it reads a plan added to it against the others, and a stage two plans share goes to one owner, the other naming it under `Needs`. It owns `~/Projects/temp` too, the folder a kept temp file goes to (`state.keep` in `tools/claude-hooks/loose-ends.json`): a file there is its writer's while its work is open, and toolkit-general prunes what closed work left. `bin/closing` says what is owed (`plansOwed` in `tools/toolkit-check/closing.mjs`); the periodic review reads every plan for overlap.

A piece that spends its appetite is split, parked or killed, never extended (the circuit breaker); a review's finding that would take it past its appetite goes to the exit sweep's list, not into the piece. A new front displaces an open one or goes to the backlog: scope is cut, the bound is not. A ruling the person gives during a plan is written, before the plan says `Status: done`, where it outlives the plan: a standard, a skill, the project's context or decisions file (§D 12). Work bigger than a plan is two plans.

**A long session shows its progress table by itself.** The plan keeps a line a work item under `## Progress`: `- <work item> | <0–100>% | <waits on, or empty>`. The person is shown the table `bin/status --progress` draws after each hour of work, and when an item is new, done or ten points on. The hooks hand the table over when it is due. They refuse once a turn that ends without it, reading what was shown from the session's own replies.

**A measured stage over several projects works one project at a time, its mechanics first, then its details, each cause ranked by the exit units it completes.** Every value that differs from the stage's measure gets one cause, and causes rank by the exit units (a component, a page: what the exit counts) they are the last cause of, a guess holding a unit open as the strict exit does, then by the units they touch. A cause is a *mechanism* when one shape (where it differs, by path pattern, field and kind, the unit and the project removed) fails in two or more units or two or more projects; otherwise it is a *detail*. One project is worked at a time: the one with the fewest exit units short of the stage's bar first, a tie to the one with more causes spanning projects. A cause is taken across projects only when it is the last cause of units in two or more projects and those units outnumber the ones the worked project's own top cause completes: one writer fixes it once, in the code the projects share, and reads its units in every project, then work returns to the worked project. A fix that changes how every unit is read (a reader, a compare) lands alone, never in a batch with other fixes, and is read once on the quick leg in every project, since it turns every cached reading cold. The quick leg is the self leg read once (`measure.mjs --legs self`), over the panel, the units the exit counts. A project that meets the bar becomes a guard: each land after it reads its panel on the quick leg, and a strict drop is refused at review and bisected. While a project is worked, its fixes are read on the quick leg alone; its full measure (every leg, read twice, and the held-out units kept out of the panel to catch overfitting) runs at its end, with every other project read on the quick leg, a strict drop there bisected. The phase is each project's, read on its own units. The worked project is in its mechanics phase until it enters its detail phase: one writer per mechanism, its affected units re-read in every project before the fix merges, small batches. It enters its detail phase when its biggest cause covers at most two of its units, none of its causes spans projects, and lands stop moving units they did not touch (a two-unit mechanism is then left to the detail phase), and returns to its mechanics phase when any of the three fails. `stagePhases` in `tools/component-contract/eval.mjs` computes the first two on the self leg, with its reason, printed by `eval.mjs --mechanisms` and `bin/train next` (which says when no phase was printed); the third is not computed, so the phase line says it is judged at review, and a project with stale readings prints its phase as not computed, with how many. In the detail phase: per-unit fixes of about twenty minutes, each verified on its unit, larger batches, and a ruling (§D 14) where no code fix exists. Fixes merge onto an integration branch, which is read and then landed in batches, save a reader fix, which lands alone; the stage is re-planned (re-validated as above) after each project's full measure. A front (an agent sent to fix one cause) verifies on its own units' real read before it reports: it reads them in its own trial copy (`tools/shared/trial.cjs copy <label>`, then `eval.mjs --project <label> --self <components…>` under the TOOLKIT_PROJECTS_ROOT the copy printed) and loops fix, read, until the rows its cause held there are gone or its appetite is spent, reporting the read's counts; its suites alone verify nothing, and the coordinator re-reads once before the merge. A brief that sends a front points here, never restating it. *Why:* one project at a time: smaller batches shorten the cycle (Reinertsen, *The Principles of Product Development Flow*, its batch-size principles, summarised at slideshare.net/slideshow/the-principles-of-product-development-flow-a-summary/72489409); a reader fix lands alone because, batched, it turned one quick read from about two minutes to over an hour (the evidence below); a project that meets the bar is kept there as a tier 1 target is, every change refused that fails its tests (rust-lang.github.io/rfcs/2803-target-tier-policy.html); a change to what every project shares is made once, centrally, and tested in shards (abseil.io/resources/swe-book/html/ch22.html). A cause shared by many units fixed one unit at a time is fixed many times, by writers who overwrite each other; a detail sent through the machinery of a mechanism waits on batches it does not need. Reliability growth testing classifies each failure mode by whether and when it is fixed and plans its corrective actions by mode (reliawiki.com/index.php/RGA_Chapter_9); orthogonal defect classification reads the distribution of defect types as the process's in-progress signature (research.ibm.com/publications/orthogonal-defect-classificationa-concept-for-in-process-measurements); a team of agents building a compiler split work freely across many distinct failing tests, and collided when every agent hit the same bug in one large test, fixing it and overwriting each other's changes (anthropic.com/engineering/building-c-compiler); a change verified against the mainline it lands on, before it lands, keeps that mainline green (uber.com/blog/research/keeping-master-green-at-scale). *Evidence:* the round trip's S2 fronts, 2026-12-20: front agents only edited and ran suites, the coordinator ran each real read after them, so each round cost a fix, a read of about twenty minutes and a review in series, and 3 of 4 fixes failed their first real read (report 53bbf13d). Maintainer-decreed 2026-12-18: the method the person validated on the round trip's measured stage, three libraries ranked by one shared reading. The same day the person ruled to work one library component by component until all looks good before the next, with each land reading the done libraries quickly, after three batches across three libraries had each taken two and a half hours or more to land and read, their fronts ranked by the units a cause touched rather than the units it completed, one library's strict count falling a unit while the batch moved others; and a reader fix in one batch turned every cached reading cold, a quick read of one library going from about two minutes to over an hour. *Checked:* `tools/component-contract/test-eval.mjs` "causes: a shape failing in two units or two projects is a mechanism, one in one unit a detail"; `tools/component-contract/test-eval.mjs` "phases: a project is in detail once its biggest cause covers two units or fewer and none spans projects", "phase: the biggest cause over two units or fewer, none spanning projects: detail, the untouched-unit condition said as judged at review", "--mechanisms: the phase is read on the self leg by name, whatever leg comes first; a project with stale self readings says not computed, with how many; one read without the self leg says so"; `tools/shared/test-train.mjs` "train: phase p1: detail", "train: no phase printed" — `eval.mjs --projects <a,b> --mechanisms` prints each project's phase and the causes ranked. *Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — whether lands still move untouched units, the batches, the integration branch and the re-plan; which project is worked and why, whether a cross-project cause beat the worked project's own top cause, whether a reader fix landed alone, whether every guard was read at each land, and whether each front's report carries its own units' real read.

**Tokens go to the work, never to carried context.** An agent's report, its hand-back or its last message, is at most `REPORT_LINES` lines, blank lines not counted and a line longer than `ROW` characters counted as the rows it fills; a review's one `Shortcuts:` line, JSON the push gate reads, is not counted. A mechanical follow-up (a rebase, a re-queue, running the suites, reading a land log) never resumes an agent whose context holds `LONG_CONTEXT` tokens or more: the coordinator does it, or a fresh agent with a short brief. One reply per finish; a big file is read by range. Nothing is saved on work that must not guess, on reviews or on rulings: they spend what they need.

An agent's call names its model: search, exploration and mechanical work run on a cheaper one (`sonnet` or `haiku`), review and judgement on the default; a call to a built-in agent that names no model is refused, whatever its work, and a short brief naming only mechanical work, sent on an expensive model, is refused, a searching one advised (`agentModel`). Its effort is set lower for mechanical and search work: this line is the standing instruction that lets a coordinator set the Agent tool's `effort` below the session's, and never for review or judgement. Agents fan out only for breadth that runs in parallel: a multi-agent run spends about fifteen times a chat's tokens, so dependent or sequential work stays in one context. A long log is read trimmed: the check, a land or a test suite through `tail` or `grep`, keeping the closing lines that name every failure, and the exit code when a commit depends on it (`bashAdvice`). Many calls of one read tool become one script: the `READ_RUN`-th in a turn is told so (`readRun`). A full context compacts and carries on, with no command typed: Claude Code compacts at `COMPACT_WINDOW` tokens (settings' `autoCompactWindow`, a model's own window in `modelSettings` included, which the start reads, `economyHookGap`); the PreCompact hook tells the summary to keep the step in flight, the plan, each worktree and land, each background task and where its result lands, uncommitted files, the `Open:` items and the person's rulings (`compactInstructions`); since that summary is lossy, the main session is asked once a cycle, at `SAVE_AT` tokens (with the first tool call past it, else as a block when the turn ends), to write every ruling and lesson since its plan last changed into the plan's Rulings and Lessons sections of its head and to prune the plan, closed pieces, dated notes and older rulings below `# Log`, rulings in force and open items kept, its head told against `HEAD_LINES` and its whole against `PLAN_LINES` (`saveAsk`); and the start after it tells the session to carry on with that step at once, re-reading its plan (Rulings and Lessons first) and git status, and never starting a named task twice (`compactResume`). Between those reads, every prompt of a session whose plan is open, a scheduled sweep's included, carries the Aim's `method`, `execution`, `exits` and `success` lines and the head's rulings, each whole, within `PROMPT_PLAN_CHARS`, a hook entry of its own (`hooks.mjs brief`), since Claude Code's 10,000 characters bound each hook string, the closing pass's items in theirs within `OPEN_ITEMS_CHARS` (the newest whole, the older held for the next prompt, one longer than their room cut short), the newest rulings kept and the rest named, headed by the ask to name the ruling or Aim line the ask falls under or say it is new; whole once a context and on each change, an unchanged repeat that line alone pointing back; a machine notice (a task's result, an agent's message) carries none (`planBrief`). A /clear stays the person's, between unrelated work. Always-loaded context stays lean: the user's own CLAUDE.md within 1,500 words (`check.sh` `[CL]`), and the MCP servers a project's last `MCP_SESSIONS` sessions never called named at the start (`idleMcp`), with the offer to switch them off for the project (`mcpOff`, what /mcp's disable writes). A text file past `READ_LINES` lines read whole is advised once a session to be read by range (`readAdvice`). The cache-read share and the tokens per turn are measured by tools/claude-hooks/token-measure.mjs, never enforced.

*Why:* tokens: a resumed agent re-sends its whole context with every turn, so a rebase sent to one holding hundreds of thousands of tokens costs many times the rebase's own work, and a long report is carried by every coordinator turn after it. The rest is Anthropic's published practice: an agent runs on the session's model unless its call names one, the built-in Explore included (code.claude.com/docs/en/sub-agents), and "for simple subagent tasks, specify `model: haiku`"; lower effort for simpler tasks; clear between unrelated tasks, since "stale context wastes tokens on every subsequent message"; preprocess output before Claude sees it, the docs' own hook trimming test output to its tail; keep CLAUDE.md "under 200 lines"; disable unused MCP servers (code.claude.com/docs/en/costs). Multi-agent systems "use about 15× more tokens than chats", worth it for heavy parallel breadth and not where agents share context or depend on each other (anthropic.com/engineering/multi-agent-research-system). Programmatic tool calling, one script over many calls, cut average tokens 37% on complex research tasks (anthropic.com/engineering/advanced-tool-use), and code over MCP results keeps large intermediate data out of context (anthropic.com/engineering/code-execution-with-mcp). Sizing: the loop of §D 13 was built on small work and grew one section list for every size: a one-file fix and a multi-day plan differed only by whether the plan was staged. Established methods bound the work before it starts and cut scope, not the bound: Shape Up's appetite and circuit breaker (basecamp.com/shapeup, ch. 3, 8, 14), Stage-Gate's gate decisions, "Go, Kill, Hold, or Recycle" (stage-gate.com, *The Stage-Gate model: an overview*), Scrum's single Definition of Done (scrumguides.org, 2020), the Kanban Guide's explicit control of work in progress and Work Item Age (kanbanguides.org), Nygard's decision records kept and superseded, never rewritten (cognitect.com, 2011), OpenSpec's archived changes, and BMAD's fast lane for small changes (github.com/bmad-code-org/BMAD-METHOD: "the process sizes itself to the work"). Goals that lead: the Scrum Guide's Product Goal and single Sprint Goal, OKRs' one objective with a few measurable results (whatmatters.com), Shape Up's pitch opening on the problem and its hill charts reporting position rather than task counts (basecamp.com/shapeup, ch. 6, 13), and Anthropic's harness for long-running agents, one feature at a time, each marked passing only after an end-to-end check (anthropic.com/engineering, *Effective harnesses for long-running agents*). The order: Reinertsen's cost of delay divided by duration, the shortest weighted job first, which SAFe adopts as WSJF ([framework.scaledagile.com/wsjf](https://framework.scaledagile.com/wsjf), [blackswanfarming.com/cost-of-delay-divided-by-duration](http://blackswanfarming.com/cost-of-delay-divided-by-duration/)); the Theory of Constraints' third focusing step, subordinating everything else to the constraint, so the stage that unblocks most goes first ([tocinstitute.org/five-focusing-steps.html](https://www.tocinstitute.org/five-focusing-steps.html)); and Kelley and Walker's critical path, 1959, where an activity's place follows from what depends on it, not from the order it was written ([mosaicprojects.com.au, Kelley and Walker 1959](https://mosaicprojects.com.au/PDF/PM-History_Critical_Path_Planning_&_Scheduling_Kelley_and_Walker_1959.pdf)).

*Evidence:* tokens: the maintainer's ruling, 2026-12-15: "Claude should stop when context is too big and prepare for a clear and resume without being prompted"; built on what Claude Code allows, read that day: a Stop hook's `decision: "block"` with a `reason` keeps Claude working on it, a SessionStart hook's source is `clear` after /clear and its context reaches the next request, its `initialUserMessage` acts only in -p, the SDK, VS Code and cloud sessions (code.claude.com/docs/en/hooks); built-in commands are typed by the user, and /compact is not available through the Skill tool (code.claude.com/docs/en/commands, code.claude.com/docs/en/skills); auto-compaction runs near 367k tokens on a 1M model on `auto` (code.claude.com/docs/en/model-config). The line was `LONG_CONTEXT` then: across this machine's 40 main transcripts that day, a session's first request carried 24k (p90 39k) and its largest 26k (p90 89k), so 100k stops only the long ones, well before auto-compaction. Measured again 2026-12-16: a toolkit session's first request carried 56k, so a line on the whole context stopped it after 44k of work, about forty requests (the person: "cannot be doing this every 5 min"); the line now counts what a session added since its first request. Read sizes the same day: 91 whole-file Reads, p50 48, p95 295 lines, the 4 past 300 carrying 24% of their lines (`READ_LINES` 300); 109 `sed -n` ranges, none past 80 lines, so ranges are not judged. Switching a server off, measured on a new session: disabledMcpServers took the Claude Docs connector's tool names and instructions out, a permissions.deny rule only its names. An independent review's probe the same day: a session stopped at 150k that kept working left its hand-off behind, and another session's /clear was told to move its live plan; and a one-line ending was blocked on the re-stop by the loose-ends check for want of an `Open:` line. 2026-12-15, a coordinator launched about twenty agents in a day, research briefs among them, every one on the session's model: the check advised only searches named as such and refused only short mechanical briefs, the advice was not acted on, and a quarter of the week's usage went in 24 hours; the person: "why you never set it? Again rules are ignored". The maintainer's ruling, 2026-12-14: "find and enforce a way to economise tokens … without compromising speed or quality", "for the toolkit as a whole and enforced". The baseline that day, subagent tokens per front: resumed agents a median of 433k (7 fronts), fresh one-shot agents 84k–131k (3 fronts); a later measure revises the cap. Measured 2026-12-15 on this machine's transcripts: read calls of one tool per turn, Read p90 6 in sessions and 8 in agents (p95 8 and 11), so `READ_RUN` sits past them; a coordinator's last request at 254k tokens; the maintainer's always-loaded CLAUDE.md at 2,360 words, then 1,498 the same night; grep over the toolkit's agent transcripts (480 MB) 2.5 s, so the idle-MCP line is computed in the background once a day and read from its cache. Sizing: the round trip's master plan (2026-12-05) held 1552 lines with a 157-line head whose Handover contradicted its Goal twice in a day; five stages ahead read "command written when it opens"; a Figma-leg target (72/90 by 2026-12-02) was moved once and expired with no decision recorded; one gate fix took three 30-minute lands before it was split, which a breaker after the second red would have decided at once; four reviews each returned 6–10 findings built in place, doubling the piece; and the exit sweep was added mid-run. Validated by the round-trip session against that day's run before it was written. Asked for by the maintainer, 2026-12-05: "a tight system that we can adopt for everything we do of this size, but can also scale up and down". And the same day: "a goal per project and per phase and everything we do should help us get there, working top-down not getting lost in the details"; the method's own first piece had measured itself by a count of passing tests. And: success "measured and demonstrated per phase and per project", the method not to "tax small pieces of work" with bureaucracy, and "something that is not optional to follow": so the card carries only what an agent must decide, and the gate reads what a tool knows (the check's run from the transcript; who reads a file, impact.mjs, offered in the refusal), where a piece once pasted a Before section, the answers to §D 1, §D 2 and §D 5 (asked at the close with §D 0's questions), impact.mjs's output, a Beyond scope and a Review section (the review gate's). The order: a staged plan's rows were reordered by hand three times, each move explained in prose in the row itself and the dependencies between stages written nowhere a tool could read; the person had to ask "if that's independent shouldn't we do it before?" before a land-speed stage moved up; and asked, 2026-12-13, that every staged plan order its stages by what they unblock and by their impact, never by what happens to be in flight. The /clear line moved to `CLEAR_CONTEXT`, 200k added, on the maintainer's ruling of 2026-12-16 ("i receive the clear instruction too often"; chose "Once, at 200k"); `LONG_CONTEXT` stays the agents' resume line. The stop and its /clear hand-off were replaced by compaction on the maintainer's ruling of 2026-12-17: "I need a more straightforward way to resume a session's work after a clear and checkin because of full context. So the session can carry on immediately as if no interruption happened", then "Let's start using auto compact and auto carry on every time context hits 200k". The window went to 350k on their ruling of 2026-12-24 ("Raise to 350"): a start alone filled up to 128k of the 200k. Neither a command, a skill nor a hook can run /clear, and /clear's argument is only a label (code.claude.com/docs/en/commands, skills); `autoCompactWindow` is a token count of at least 100000, capped at the model's window (code.claude.com/docs/en/settings); PreCompact's stdout on exit 0 is instructions for the summary, and SessionStart's source is `compact` after one (code.claude.com/docs/en/hooks). That morning a session started from a hand /clear wrote no hand-off: it found an unlanded branch only by its git status, and launched that branch's land a second time. The plan beside every prompt: 2026-12-18, a session's plan held the agreed execution strategy in its Aim, read only at the start and a compaction; asked mid-run for an automated cadence, the session answered from chat and proposed a fresh lander until the person pointed at the Aim's line. Claude Code's hooks reference (code.claude.com/docs/en/hooks, JSON output, read 2026-12-18): a hook's `additionalContext` and plain stdout are capped at 10,000 characters each, past which they are saved to a file behind a 2,000-character preview that Claude is not asked to read.

*Checked:* `tools/shared/test-status.mjs` "a statement an earlier exit logged true and now said false refuses it, claimed or not", "a stage of the same name in a plan the mission does not name is asked for no statement", "a sweep that skips an area names it", "two sweeps of one stage: neither hides the other", "…or an agent nobody ran", "a stage that claims statements and has no row refuses every exit"; `tools/claude-hooks/test-plan-text.mjs` "a waiver is a line of its own that a reader sees: never one quoted, in code, or in a comment opened within a sentence", "every reader of a plan reads what it shows: a stage, a section and the head pass over what a comment or a fence holds"; `tools/shared/test-status-checkout.mjs` "a review is not clean over ${what}", "a finished stage with one branch left is refused and the branch named"; `tools/claude-hooks/test-gates.mjs` "a stage is refused while one it needs exited with no phase checkout"; `tools/claude-hooks/test-hooks.mjs` "progress table: due after an hour of work with none shown", "progress table: a turn that ends while it is due is refused once", "every prompt of a session whose plan is open carries the Aim's method lines and the Rulings, capped"; `tools/claude-hooks/gates.mjs` "PROMPT_PLAN_CHARS = 4000"; `tools/claude-hooks/hooks.mjs` "OPEN_ITEMS_CHARS = 9000"; `tools/toolkit-check/test-closing.mjs` "a plan without an Owner: line is said, one with it is not", "an unestimated stage is said with its owner; an estimated one is not", "a stage whose own plan logged its exit 0 owes no estimate", "a report owes no plan: it is a fix with its own owner", "a done plan in the folder is its owner's to remove"; `tools/claude-hooks/test-stages.mjs` "a piece closes on one of four outcomes"; `tools/claude-hooks/test-gates.mjs` "a piece states its appetite before it starts", "a stage ahead without an exit command is backlog", "a staged plan's head stays short", "history below a top-level heading is not the head"; "each stage says its goal and its measure"; "a card of five sections is a plan"; "a plan of stages says what success is for the whole"; `tools/claude-hooks/test-gates.mjs` "a current stage that is not the top-ranked unblocked one is refused", "an order Deviation passes", "a needs cycle is refused", "a speed stage ranks before the stages it makes faster", "a Needs entry naming an unknown stage is refused", "an old plan warns", "a stage named in Unblocks is refused", "Impact and Size are on their scales", "a table that orders its stages carries all four columns", "a Needs entry may name a Backlog stage, with a note in parentheses", "a report not in the store is refused, never a silent block", "a routed report blocks", "main unread warns and does not block", "a duplicate follows the report it duplicates", "the dependents count goes through a waived stage", "a stage called done with no logged exit is told to log or waive it", "a blocked current stage with nothing unblocked warns"; `tools/shared/test-status.mjs` "an ordered table: rank, blocked-by and unblocks columns", "the order gap lines under Table 0 stay under 80 columns"; `tools/claude-hooks/stages.mjs` "HEAD_LINES = 80"; `tools/claude-hooks/test-economy.mjs` "a hand-back over the cap is denied through the hook", "an agent ending on text over the cap is kept running once", "a mechanical follow-up to a long-context agent is refused", "the start says when the token rules are not wired" (the PreCompact hook and the 350k window included), "an Agent call for searching or mechanical work names a cheaper model" (a call naming no model refused), "a known long-output command run whole into context is told to trim", "call of one read tool in a turn is told to write one script instead, once", "a full context compacts and carries on: the summary keeps the work in flight, the start after it resumes", "near a compaction, the session saves its rulings and prunes its plan first, once a cycle", "the start names the MCP servers this project's last sessions offered and never called", "mcp names map tool prefixes to display names, and mcp-off merges them", "a Read of a text file past", "check.sh budgets the user's always-loaded CLAUDE.md at 1,500 words"; `tools/claude-hooks/economy.mjs` "REPORT_LINES = 15", "LONG_CONTEXT = 100000", "COMPACT_WINDOW = 350000", "ROW = 200", "READ_RUN = 10", "MCP_SESSIONS = 10", "READ_LINES = 300". The model refusal and the four pieces of advice act where the edit hook's matcher names the tool (Agent, Bash, Read, Grep, Glob); the start says which are missing. The hand-back refusal bites (a denied SubagentHandback is retried by the agent); SubagentStop keeps an agent whose last text is over the cap running once. The harness exposes an agent's context only through the usage in its own transcript, which the SendMessage refusal reads; whether a follow-up is mechanical is read from its words, a verb with its object (`MECHANICAL`), so one worded otherwise passes and one that names such a verb for other work is refused once, to be reworded or done by a fresh agent. *Reviewed:* `tools/toolkit-check/closing.mjs` "judgement rules to read against this change" — whether a follow-up sent to a long-context agent was mechanical work worded past the check, one reply per finish, big files read by range, and that nothing was saved on no-guess work, reviews or rulings; whether an agent's effort was set lower for mechanical and search work only, and whether a fan-out was parallel breadth rather than dependent work; sizing: whether a spent appetite was split, parked or killed rather than extended, whether a front displaced another or went to the backlog, the go/kill/hold/recycle line at a stage's exit, each ruling's home before a plan closes, each stage's exit sweep before its exit, whether a piece's Measure is its stage's goal moved in plain words, and whether a status leads with where each goal stands.

### 29 · A run leaves none of its kept data in a file it does not own

A run writes into a project's own registered file (its library, screens or docs file) only what the person asked for. What it keeps there to run (its code's parts, its large answers) is cleared when the run ends, success or failure. These records stay, each said: the file's claim (`to-figma-running`, `to-figma-beat`, `to-figma-step`), which names the run holding the file; the bridge probe's `probe-imported` cache of keys it has imported; the drawing's own records (`to-figma-made` on what it drew, a page's `drawings`, `round-trip-project`), which are part of what was asked; and the library snapshot's temporary page after a failed read, kept for `collect` and named in its message.

*Why:* a production file is the project's, read by its designers and its own gates. Data a run leaves there is invisible in the canvas, survives the run, and is found only by someone who knows to look for it.

*Evidence:* 2026-12-11, three cloud runs left 289 and 298 entries of their kept code in two projects' screens files, found by reading the files' shared plugin data and removed on the person's go. Keeping nothing instead broke every run whose code fits no single call (the library snapshot, a drawing in place), so the run keeps and then clears.

*Checked:* `tools/snapshot/test-mcp.mjs` "a screens snapshot through the cloud clears what it kept, even when it fails" — the screens cloud run ends with FORGET, as the library snapshot's does when it lets the file go; eval's in-place screen draws clear a project's registered file (cloud-draw.mjs `productionFile`) on either route, and its component draws through the cloud before their session ends; on the bridge route a component draw's name lookup keeps nothing there (to-figma `cloudFor(into, { keep: false })`). A to-figma run that would keep its parts in a project's own file is refused unless the command that started it says it clears that file (eval and the contract editor, `draw-target.mjs` `clearsKept`: it holds for that file and that process's own runs, never a word left set in a shell), and eval draws no component into a project's screens or docs file.
