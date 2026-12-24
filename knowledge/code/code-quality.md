# Code quality: what can be measured, and what cannot

What good code means in terms a check can count, and the evidence for and against each count: what types catch, what coverage and mutation score say about a suite, churn as a predictor of defects, complexity and length limits, where thresholds come from and what they flag wrongly, how generated code is measured, and what is left to a reviewer. It serves code-standard rule 27 (comments state constraints), code-standard rule 28 (the one rule the feature is), code-standard rule 30 (a check that fires on nothing), code-standard rule 23 (generated files are regenerated, never edited), code-standard rule 49 (a check's verdict is its own) and code-standard rule 36 (one implementation). Which linters to run is [testing: linting](testing.md#linting-styles-scripts-and-markup); which checks block a merge is [testing: CI gates](testing.md#ci-gates); generated files are [generated-code.md](generated-code.md).

**Implements:** no ui pattern; it is how a check over any code is chosen and read.

## Types, coverage and mutation: what each finds

**What good looks like**
- [moderate] A type checker is counted on for a share of defects, not most of them; the rest need tests.
- [strong] Coverage is read as a floor that shows untested code, never as a target that shows a suite is good.
- [strong] Where a suite's strength must be measured, a mutation score measures it better than coverage.

**How**
- [moderate] **Types catch about one bug in seven.** Gao, Bird and Barr replayed 400 fixed bugs from public JavaScript projects under TypeScript 2.0 and Flow 0.30: each checker would have caught 15% of them, and 85% needed something else ([Gao, Bird and Barr, *To Type or Not to Type*, ICSE 2017](https://earlbarr.com/publications/typestudy.pdf)). A study, but of a fast-moving tool over three years old: the checkers have grown since, so the share is a floor.
- [strong] **Coverage correlates weakly with finding faults once suite size is held.** Inozemtseva and Holmes generated 31,000 test suites for five Java systems of up to 724,000 lines: with the number of tests controlled, the correlation between coverage and fault detection was low to moderate, and stronger coverage criteria (branch, modified condition) added nothing over statement coverage; they conclude coverage is not a good quality target ([Inozemtseva and Holmes, *Coverage Is Not Strongly Correlated with Test Suite Effectiveness*, ICSE 2014](https://www.cs.ubc.ca/~rtholmes/papers/icse_2014_inozemtseva.pdf)).
- [strong] **Mutants stand in for real faults.** Just et al. checked 357 real faults in five Java programs (321,000 lines) against the mutants common operators make: 73% of the faults were coupled to mutants, and mutant detection correlated with real-fault detection with coverage controlled; 17% were coupled to none, mostly faults that need a fix a mutant cannot express ([Just et al., *Are Mutants a Valid Substitute for Real Faults in Software Testing?*, FSE 2014](https://homes.cs.washington.edu/~rjust/publ/mutants_real_faults_fse_2014.pdf)).
- [moderate] **Mutation on the diff, not the codebase.** Google runs mutation on changed lines only, and skips covered lines it judges uninteresting, which it calls "arid lines" ([Google, *State of Mutation Testing at Google*](https://research.google/pubs/state-of-mutation-testing-at-google/)). StrykerJS defaults to coloured bands at 80 and 60 and no failing threshold (`"break": null`, [StrykerJS configuration](https://stryker-mutator.io/docs/stryker-js/configuration/)): the tool ships no number it will fail a build on.

**Cases**
- A pull request raises line coverage to 95% with tests that assert nothing → coverage counts lines run, not checked; a mutation run on the diff shows the survivors.
- A codebase converts to strict TypeScript and drops its unit tests → the checker would have caught about one bug in seven of the studied set; keep the tests.
- A coverage gate fails a change that deletes dead code with its tests → the percentage moved, not the quality; gate on untested new lines, not a global number.

**Accessibility**
- [weak] No criterion bears directly; what automated accessibility checks find is [testing: automated accessibility checks](testing.md#automated-accessibility-checks-and-their-limits).

**Check**
- *Script:* report coverage of changed lines in review; run mutation testing on changed files where a suite guards logic, and read the survivors.
- *Judgement:* Will the tests actually fail when the code is broken?

**Sources:** the three studies and Google as linked; they agree that coverage shows what is untested and nothing more. StrykerJS as linked.

## Churn, complexity and length as predictors

**What good looks like**
- [moderate] Relative churn (changed lines against file size and time) points review at fault-prone files; absolute churn does not.
- [moderate] A complexity or length limit flags code to look at; it does not prove code is hard to read.

**How**
- [moderate] **Churn, relative.** Nagappan and Ball found on Windows Server 2003 that "absolute measures of code churn are poor predictors of defect density", while relative measures told fault-prone binaries from the rest with 89.0 percent accuracy ([Nagappan and Ball, *Use of Relative Code Churn Measures to Predict System Defect Density*, ICSE 2005](https://www.microsoft.com/en-us/research/publication/use-of-relative-code-churn-measures-to-predict-system-defect-density/)). One system, one company; the measure is what carries, not the number.
- [moderate] **Cognitive complexity, partly validated.** A meta-analysis of about 24,000 understandability evaluations of 427 snippets found the metric "positively correlates with comprehension time and subjective ratings of understandability", with mixed results for correctness of comprehension ([Muñoz Barón, Wyrich and Wagner, *An Empirical Validation of Cognitive Complexity*, ESEM 2020](https://arxiv.org/abs/2007.12520)). Its author, SonarSource, calls cyclomatic complexity unsatisfactory for understandability ([SonarSource, *Cognitive Complexity*](https://www.sonarsource.com/docs/CognitiveComplexity.pdf)), a vendor on its own metric.
- [weak] **The default limits are one tool's.** ESLint's `complexity` warns past a cyclomatic complexity of 20 ([ESLint `complexity`](https://eslint.org/docs/latest/rules/complexity)) and `max-lines-per-function` past 50 lines ([ESLint `max-lines-per-function`](https://eslint.org/docs/latest/rules/max-lines-per-function)); neither page cites a source for its number, and neither rule is in ESLint's recommended set. A project that adopts one sets the number from its own code and records why.
- [moderate] **Complexity is not only length, but much of it is.** Over 17.8 million methods in 13,000 open-source Java projects, Landman, Serebrenik and Vinju found the correlation "between SLOC and CC is only moderate, as caused by high variance" ([Landman et al., ICSME 2014](https://ir.cwi.nl/pub/22662/)); the journal version, over 17.6 million Java methods and 6.3 million C functions, concludes that the correlation is not strong enough to call cyclomatic complexity redundant with lines of code ([Landman et al., JSEP 2016](https://homepages.cwi.nl/~jurgenv/papers/JSEP-2015.pdf)). One study, on open-source Java and C: keep a complexity limit and a length limit as two signals, not one standing in for the other.
- [moderate] **Readability is more than any one count.** Scalabrino and colleagues' model, adding textual features (naming, comments) to structural ones, classified 660 rated snippets correctly 81.8% of the time, 3.2 to 10.3 points above the three earlier models built mainly on structural features (the best of them 78.6%), while textual features alone reached 73.9%; only the gain over Posnett's model was statistically significant ([Scalabrino et al., *Improving Code Readability Models with Textual Features*, ICPC 2016](https://www.cs.wm.edu/~denys/pubs/ICPC'16-Readability.pdf), Table IV). One study, on Java snippets rated by people: names and comments add to what structure predicts without replacing it, and no linter judges names (see [What no tool judges](#what-no-tool-judges)).
- [moderate] **Clones that drift apart are where faults sit.** Juergens and colleagues, across commercial and open-source systems, found "inconsistent changes to clones are very frequent but also identified a significant number of faults induced by such changes" ([Juergens et al., *Do Code Clones Matter?*, ICSE 2009](https://arxiv.org/abs/1701.05472)); in the full paper, at least 3 to 23 percent of each system's inconsistent clone groups held a fault, 107 faults in all, each confirmed by the system's developers. One study: a clone detector's worth is in flagging a copy changed in one place and not the other, not in a duplication percentage.

**Cases**
- A function of 60 lines is a flat table of cases → the length rule fires on code a reader scans at once; raise the limit for that file with a comment naming why (code-standard rule 27), or leave the rule off.
- A file is rewritten from scratch four times in a month → relative churn is high; give it a second reviewer before its next change.
- A bug fix lands in `formatPrice` and not in its copy `formatTotal` → the drift Juergens et al. found faults in; merge the two, or fix both in the same change.

**Accessibility**
- [weak] No criterion bears directly.

**Check**
- *Script:* report relative churn per file over a window and the files above a project's own complexity limit; never fail a build on churn.
- *Judgement:* Is the flagged function hard to follow, or long because the thing it encodes is?

**Sources:** Nagappan and Ball, Muñoz Barón et al., Landman et al., Scalabrino et al., Juergens et al., SonarSource and ESLint as linked; the studies agree on what the measures predict, and no source sets the thresholds.

## Thresholds, presets and false positives

**What good looks like**
- [strong] A blocking rule flags what is almost always a bug; a rule of taste warns or is left off.
- [required] A coverage gate at 0% or a mutation run with `"break": null` is reported as a measure, not listed among the gates (code-standard rule 30); each gate that can fail has a CI step of its own, invoked as code-standard rule 49 sets out.

**How**
- [strong] **Correctness presets stay small.** ESLint's recommended set is 64 rules, all for likely errors, none on complexity or length ([ESLint recommended config](https://github.com/eslint/eslint/blob/main/packages/js/src/configs/eslint-recommended.js)); typescript-eslint's `recommended` holds rules "whose reports are almost always for a bad practice and/or likely bug", and its `strict` set is "more opinionated" and not stable under semver ([typescript-eslint configs](https://typescript-eslint.io/users/configs/)). Turn on the preset, then add a rule only for a defect it would have caught (code-standard rule 28).
- [moderate] **Tools ship thresholds off.** StrykerJS fails on no score by default (StrykerJS configuration, as linked); Node's test runner can fail below a coverage percentage, but the option is experimental and has no default ([Node.js CLI `--test-coverage-lines`](https://nodejs.org/api/cli.html)). A number in the config is the project's choice and is recorded with its reason.
- [moderate] **A suppression names the rule and why.** An inline disable without a rule name hides every rule on the line; with one, it is a comment stating a constraint (beyond code-standard rule 27).

**Cases**
- A team turns on a strict preset and suppresses forty reports in a week → the rules are taste, not defects; move them to warnings or off.
- A coverage gate is configured at 0% → it never fails; remove it or set a number and say why (code-standard rule 30).

**Accessibility**
- [weak] No criterion bears directly.

**Check**
- *Script:* count inline suppressions per rule; a rule suppressed more than it is obeyed is a candidate to drop. No suppression without a rule name.
- *Judgement:* Would this rule have caught a defect this project has had?

**Sources:** ESLint, typescript-eslint, StrykerJS and Node.js as linked; they agree that a shipped preset holds correctness rules and leaves thresholds to the project.

## Generated code against hand-written code

**What good looks like**
- [moderate] Generated files are measured through their generator: its tests and the freshness check, not lint and coverage on the output (beyond code-standard rule 23).
- [moderate] Generated paths are left out of complexity, duplication and churn reports, as review tools leave them out of diffs.

**How**
- [moderate] **Exclude by the same mark.** Linguist excludes `linguist-generated` paths from stats and hides them in diffs ([Linguist overrides](https://github.com/github-linguist/linguist/blob/main/docs/overrides.md)); Go's tools match the `Code generated ... DO NOT EDIT.` line to tell generated files apart ([Go `generate`](https://github.com/golang/go/blob/master/src/cmd/go/internal/generate/generate.go)). Linters, coverage and duplication tools read the same globs, so one list says what is generated ([generated-code: the mark](generated-code.md#the-mark-in-the-file-and-in-the-repository)).
- [required] **A finding in output is fixed in the generator.** A lint report on a generated file is a report against the generator or its template; editing the output loses the fix at the next run (code-standard rule 23).

**Cases**
- Duplication reports flag two hundred near-identical generated token files → the tool reads generated paths; exclude them by the shared globs.
- A churn report ranks a generated file first → every regeneration counts as churn; exclude it, and measure the generator's churn instead.

**Accessibility**
- [weak] No criterion bears directly.

**Check**
- *Script:* the lint, coverage and duplication configs exclude exactly the generated globs; the generator has its own tests.
- *Judgement:* Is the finding about the output or about what the generator should emit?

**Sources:** Linguist and Go as linked; code-standard rule 23.

## What no tool judges

**What good looks like**
- [weak] A review approves a change that improves the code's health, not only one that passes the checks.

**How**
- [weak] **The reviewer's list is what tools cannot see.** Google's standard: approve a change "definitely improves the overall code health of the system being worked on", even if the change is not perfect ([Google eng-practices, *The Standard of Code Review*](https://google.github.io/eng-practices/review/reviewer/standard.html)). Its list of what to look for covers design, functionality, complexity, tests, naming, comments, style and docs, and asks "Will the tests actually fail when the code is broken?" ([Google eng-practices, *What to look for*](https://google.github.io/eng-practices/review/reviewer/looking-for.html)). Of these a tool measures style and some complexity; whether a name says what a thing is, an abstraction earns its place, a comment says why, or a function is too complex for a reader stays with the reviewer (code-standard rules 27 and 28).
- [weak] **Over-engineering is a review finding.** Google's list calls it a kind of complexity: code "more generic than it needs to be", or functionality the system does not yet need (Google eng-practices, *What to look for*, as linked); no linter counts it.
- [moderate] **Review coverage and participation predict defects.** On Qt, VTK and ITK, McIntosh and colleagues estimated that components with low review coverage carry up to two more post-release defects, and those with low review participation up to five more ([McIntosh et al., *The Impact of Code Review Coverage and Code Review Participation on Software Quality*, MSR 2014](https://rebels.cs.uwaterloo.ca/papers/msr2014_mcintosh.pdf)). One study, on three open-source projects: a change merged with no real reviewer is a risk a passing check does not offset.
- [moderate] **Review finds fewer defects than expected, and pays in other ways.** At Microsoft, Bacchelli and Bird found reviews less about defects than expected, their other gains being knowledge transfer, team awareness and alternative solutions; code improvements were the most frequent kind of comment (29%) and defects fourth (14%) ([Bacchelli and Bird, *Expectations, Outcomes, and Challenges of Modern Code Review*, ICSE 2013](https://web.eecs.umich.edu/~weimerw/2018-481/readings/codereview.pdf)). One study, one company: judge a review by more than the bugs it caught.

**Cases**
- Every check is green and the change adds a configuration option nobody asked for → the review rejects it; no tool will.
- A comment repeats what the next line does → no linter flags it; the review asks for the why or its removal (code-standard rule 27).

**Accessibility**
- [weak] No criterion bears directly; what a person must judge for accessibility is [accessibility](accessibility.md)'s.

**Check**
- *Script:* none; this section is what a script cannot do.
- *Judgement:* Does the change leave the code easier for the next person to change?

**Sources:** Google eng-practices, McIntosh et al. and Bacchelli and Bird as linked. One company's practice and two studies; the studies above agree that the measured counts cover only part of what makes code good.
