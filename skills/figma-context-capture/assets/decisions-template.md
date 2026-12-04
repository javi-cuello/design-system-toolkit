# Decisions — {PROJECT NAME}

What this project decided and noted over its life: the rulings log, the open items and the working notes. Setup and settings (the file registry, conventions, skill configuration) are in `design-system-context.md` beside this file, which stays short and stable; everything that grows as the project goes is here (toolkit-standard §D 12). The tools read the rulings log from here, and the audit dashboard's *Save as ruling* writes to it.

---

## Rulings log (append-only; newest last)

The project's one decision log: library rulings and product, pattern and screen decisions alike, told apart by Scope: the library or platform a ruling is about (the values this log already uses stay valid), or `Product`, `Pattern`, `Screen`; `validate` marks a waiver the code repo's push check reads (tools/project-check). A decision that reverses an older one says `supersedes <date>`, and the older row's decision is struck through (`~~…~~`), which every reader skips. A decision dropped with nothing in its place is struck through where it stands, its Why gaining `retired <date>: <reason>`; no new row. A day's second decision takes a letter in its date (`2026-11-11b`). The last two columns are optional and may be left empty.

| Date | Scope | Ruling | Why | Decided by | Confirms or overrides | Checked by |
|---|---|---|---|---|---|---|
| {date} | {a library or platform / Product / Pattern / Screen} | {decision, one line} | {reason, one line — the why is mandatory} | {who — a person or a body} | {a standard rule or knowledge page it confirms or overrides} | {what checks it: an audit rule, a parity waiver, an eval task} |

**Decided by** matters once more than one person can rule. A ruling made by someone without the authority to make it is a preference wearing a ruling's clothes, and the next maintainer has no way to tell the two apart. On a single-maintainer project, fill it once and stop thinking about it.

---

## Open items

{Only genuinely open questions — each with where/when it resolves. **Delete an item when it closes; never keep a struck-through tick-list.** Nothing is lost: the outcome and its reasoning live in the rulings log above, the rule it produced lives in the context document's §3–§5, and any work it generated lives in the working notes' queue. A list of ticks buries the few items that still need attention.}

## Working notes

{Bridge/tooling quirks · suggested first runs · model/effort prefs · project comms constraints · out-of-scope files.}
