#!/bin/sh
# What the commit messages of a range say that no file check reads: messages-check.sh <git rev-list arguments…>
# The one entry bin/check (before its cache), bin/land (tools/shared/land.mjs) and .githooks/pre-push call, so the
# scans cannot drift apart: a message naming a project (messages-named.sh), a trailer git does not read
# (trailers-unread.mjs) and a commit touching a toolkit interface file without its Knowledge: pages (knowledge-unread.mjs). Exits 0 with nothing printed where the range is clean; 1 with each finding under its heading;
# 2, saying why, where a scan could not run: a failure never reads as a clean range.
HERE=$(cd "$(dirname "$0")" && pwd)
NAMED=$(sh "$HERE/messages-named.sh" "$@") || { echo "the commit messages could not be read for project names" >&2; exit 2; }
UNREAD=$(node "$HERE/trailers-unread.mjs" "$@") || { echo "the commit messages could not be read for their trailers" >&2; exit 2; }
KB=$(node "$HERE/knowledge-unread.mjs" "$@") || { echo "the commit messages could not be read for their Knowledge: trailers" >&2; exit 2; }
# (and a deferral said outside Open:, the loose ends a message may not carry: tools/claude-hooks/loose-ends.mjs, LE2; in the
# caller's repo, as the scans above read it, never the script's own)
LOOSE=$(node "$HERE/../claude-hooks/loose-ends.mjs" --repo . --messages "$@"); [ $? -le 1 ] || { echo "the commit messages could not be read for loose ends" >&2; exit 2; }
[ -z "$NAMED$UNREAD$KB$LOOSE" ] && exit 0
[ -z "$NAMED" ] || printf 'these commit messages name a project (reword them):\n%s\n' "$(printf '%s\n' "$NAMED" | sed 's/^/  /')"
[ -z "$UNREAD" ] || printf 'these commits hold trailer lines git does not read (reword them):\n%s\n' "$(printf '%s\n' "$UNREAD" | sed 's/^/  /')"
[ -z "$KB" ] || printf 'these commits touch toolkit interface files and do not name the knowledge pages they followed (toolkit-standard §D 21; "Knowledge: <page>[, <page>…]", or "Knowledge: none — <why>" naming the page judged not to apply):\n%s\n' "$(printf '%s\n' "$KB" | sed 's/^/  /')"
[ -z "$LOOSE" ] || printf 'these commit messages defer outside Open: (reword them, or move it under Open: with what blocks it):\n%s\n' "$(printf '%s\n' "$LOOSE" | sed 's/^/  /')"
exit 1
