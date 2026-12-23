# What profile() must get right

Check these fields in the config `profile()` returns before applying, because everything else depends on them. [SKILL.md](../SKILL.md) step 3 points here.

## The fields to check

| Field | What to look for |
|---|---|
| `tableName`, `seenOnPages` | The documentation table recurs across most pages. A `seenOnPages` of 1 means detection probably found something else. `rejected` lists the runners-up. |
| `columns` | Should match the table's column count, typically 4. A large number means a data table was picked up instead. |
| `titleTextProp`, `titleResolvedBy` | A `value match` found the component's name in the title, which is reliable. A `name heuristic` took the only text left once the label's was set aside, so check it. A `person` named the last kind. |
| `labelTextProp` | The other text property of the title layer, where there is one. Look at it when the heuristic was used. |
| `labelBoolProp`, `labelBoolCandidates` | The title's boolean that marks a subcomponent. The only one is taken. Of several none is, and the candidates are named. |
| `emptyProp`, `emptyValue` | The one property that has a single value for the variants with a rows slot and another for those without. Where none does, it is an `empty state` gap, and `PT.setConfig({ emptyProp, emptyValue, filledValue })` sets it. |
| `scannedPages`, `scanTruncated` | Detection works to a time budget. A truncated scan means a partial count, so `seenOnPages` understates reality. A scan cut before the table a person named stores nothing; pass a larger `budgetMs`. |

The title and the subcomponent label are both TEXT properties, so type alone cannot separate them. That is why `titleResolvedBy` says how the title was chosen. With no way to tell them apart, `profile()` stores nothing and names them in its `error`. Ask the person, then run the call the `error` prints. Two layers sharing a name and a property cannot be told apart later either, so there it asks for a rename in the table's component.

`columns`, `labelTextProp`, `learnedFrom` and the scan counts are never read back. They exist to be looked at here, which is why detection records them.

## Several booleans on the title

Nothing in a file says which boolean marks a subcomponent. With several, `profile()` lists a `label property` gap, and no label is written until one is set. Ask the person which it is, then run `PT.setConfig({ labelBoolProp: '<name>' })`. It is kept when the file is profiled again.

`profile()` returns `unstated.assisted` for what it took by a rule. `title-by-name` is a title chosen by the heuristic, and `label-by-only-boolean` is the title's one boolean. Confirm both with the person.

## Two tables that score the same

A `table` gap names each kind of table that scored as high as the one taken. If the person says it is another, run `PT.profile({ force: true, table: '<name>' })`.

## What a new profile keeps

A forced profile keeps the status marker and the table and title a person named. It keeps the label property and empty state set where the file could not tell. The last three stay with the table they were chosen on. A choice the file no longer holds is dropped and detected again.

## A table found on one page

When `seenOnPages` is 1 and the table's title names no component on that page, `profile()` stores nothing. It returns an `error` with the config instead. Once a person has said it is the table, `PT.setConfig(config)` stores it.

## Stale configs

The config carries a `schema` number. A config written by an older version of the script is discarded rather than trusted, so `profile()` simply re-runs.

## What detection needs

Detection needs one table with structure to learn from, not a filled-in one. That is a rows slot holding at least two row instances, each holding at least three cells. Placeholder rows straight from the library are enough.

- In a file where no such table exists, build one by hand first, then profile.
- A table on one page only must be titled with its component's name, or `profile()` stores nothing (above).
- With a placeholder title, read the returned config and store it with `PT.setConfig(config)`.
