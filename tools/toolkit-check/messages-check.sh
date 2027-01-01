#!/bin/sh
# What the commit messages of a range say that no file check reads: messages-check.sh <git rev-list arguments…>
# (CHECK_SAVING=1: the commits are kept on a branch, not landed: a shortcut a message admits is warned, and refused at the land)
# The one entry bin/check (before its cache), bin/land (tools/shared/land.mjs), .githooks/pre-push and .githooks/commit-msg (the commit being made) call, so the
# scans cannot drift apart: a message naming a project (messages-named.sh), a trailer git does not read
# (trailers-unread.mjs) a commit touching a toolkit interface file without its Knowledge: pages (knowledge-unread.mjs), one touching a file resting on Figma or the browser without its facts (facts-unread.mjs) and one giving a rule a check nobody has seen red (rules-unproved.mjs). Exits 0 with nothing printed where the range is clean; 1 with each finding under its heading;
# 2, saying why, where a scan could not run: a failure never reads as a clean range.
HERE=$(cd "$(dirname "$0")" && pwd)
# (a hook's GIT_DIR and the rest point every git at this repo: in a linked worktree each project would answer with its remote)
unset $(git rev-parse --local-env-vars)
NAMED=$(sh "$HERE/messages-named.sh" "$@") || { echo "the commit messages could not be read for project names" >&2; exit 2; }
UNREAD=$(node "$HERE/trailers-unread.mjs" "$@") || { echo "the commit messages could not be read for their trailers" >&2; exit 2; }
KB=$(node "$HERE/knowledge-unread.mjs" "$@") || { echo "the commit messages could not be read for their Knowledge: trailers" >&2; exit 2; }
FACTS=$(node "$HERE/facts-unread.mjs" "$@") || { echo "the commits could not be read for their Figma-facts: and Browser-facts: trailers" >&2; exit 2; }
PROOF=$(node "$HERE/rules-unproved.mjs" "$@") || { echo "the commits could not be read for the rules they add" >&2; exit 2; }
# (and a deferral said outside Open:, a shortcut admitted with no owner, the loose ends a message may not carry: tools/claude-hooks/loose-ends.mjs, LE2; in the
# caller's repo, as the scans above read it, never the script's own)
LOOSE=$(node "$HERE/../claude-hooks/loose-ends.mjs" --repo . --messages "$@"); [ $? -le 1 ] || { echo "the commit messages could not be read for loose ends" >&2; exit 2; }
# (a commit made to be folded into another lands folded: kept apart it is one more commit nobody counts)
FOLD=; if [ "$CHECK_SAVING" != 1 ]; then FOLD=$(git log --no-merges --format='%h %s' "$@") || { echo "the commits could not be read for fixups" >&2; exit 2; }; FOLD=$(printf '%s\n' "$FOLD" | LC_ALL=C grep -E '^[0-9a-f]+ (fixup|squash|amend)! '); fi
# (a change to the paused old tool's code that says no reason, tools/component-contract/README.md: two landed with none after the README asked for it)
OLD=$(git log --no-merges --format='%h%x09%(trailers:key=Old-tool,valueonly,unfold,separator=%x20)%x09%s' "$@" -- ':/tools/component-contract/*.mjs' ':/tools/component-contract/*.cjs') || { echo "the commits could not be read for their Old-tool: trailers" >&2; exit 2; }
OLD=$(printf '%s\n' "$OLD" | LC_ALL=C awk -F'\t' 'NF && length($2) < 10 { s = $0; sub(/^[^\t]*\t[^\t]*\t/, "", s); print $1 " " s }')
[ -z "$NAMED$UNREAD$KB$FACTS$PROOF$LOOSE$FOLD$OLD" ] && exit 0
[ -z "$FOLD" ] || printf 'these commits are to be folded before they land (git rebase --autosquash origin/main):\n%s\n' "$(printf '%s\n' "$FOLD" | sed 's/^/  /')"
[ -z "$OLD" ] || printf 'these commits change the paused old tool and give no reason (tools/component-contract/README.md; "Old-tool: <why>", ten letters or more, for what breaks a project or a landing, or hands a part over):\n%s\n' "$(printf '%s\n' "$OLD" | sed 's/^/  /')"
[ -z "$NAMED" ] || printf 'these commit messages name a project (reword them):\n%s\n' "$(printf '%s\n' "$NAMED" | sed 's/^/  /')"
[ -z "$UNREAD" ] || printf 'these commits hold trailer lines git does not read (reword them):\n%s\n' "$(printf '%s\n' "$UNREAD" | sed 's/^/  /')"
[ -z "$KB" ] || printf 'these commits touch toolkit interface files and do not name the knowledge pages they followed (toolkit-standard §D 21; "Knowledge: <page>[, <page>…]", or "Knowledge: none — <why>" naming the page judged not to apply):\n%s\n' "$(printf '%s\n' "$KB" | sed 's/^/  /')"
[ -z "$FACTS" ] || printf 'these commits rest on how Figma or the browser works and do not name the facts they relied on or added (toolkit-standard §D 14; "Figma-facts: <id>[, <id>…]", "Browser-facts: <id>", or "none — <why>"; a new probe adds its fact in the same commit):\n%s\n' "$(printf '%s\n' "$FACTS" | sed 's/^/  /')"
[ -z "$PROOF" ] || printf 'these commits give a rule a check nobody has seen red (toolkit-standard §C; open a report for what the rule mends, name it in "Report: <id>", and keep its red run: red-first.mjs --prove):\n%s\n' "$(printf '%s\n' "$PROOF" | sed 's/^/  /')"
[ -z "$LOOSE" ] || printf 'these commit messages defer outside Open: (reword them, or move it under Open: with what blocks it) or admit a shortcut nobody owns:\n%s\n' "$(printf '%s\n' "$LOOSE" | sed 's/^/  /')"
exit 1
