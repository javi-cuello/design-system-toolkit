#!/bin/sh
# The commits whose messages name a project: messages-named.sh <git rev-list arguments…>
# Prints one "<short sha> <subject>" line per commit whose message carries a project name, matched as the files are
# (project-names.sh: joined, spaced or inside an identifier, case aside). Nothing where none does, or where this
# machine has no private projects. A one-word label that is also an ordinary word is refused as one: the safe side. Exits 1, saying why, where the names could not be read, the commits listed or a
# message read: a failure must never read as a clean range. Run outside any cached result, since a commit's message is
# not in its tree: by bin/check before its cache (origin/main..HEAD), by .githooks/pre-push (what a push sends) and by
# bin/land before its push (tools/shared/land.mjs).
HERE=$(cd "$(dirname "$0")" && pwd)
NAMES=$("$HERE/project-names.sh") || { echo "the project names could not be read" >&2; exit 1; }
[ -n "$NAMES" ] || exit 0
COMMITS=$(git rev-list "$@") || { echo "the commits could not be listed (git rev-list $*)" >&2; exit 1; }
for c in $COMMITS; do
  MSG=$(git log -1 --format=%B "$c") || { echo "commit $c could not be read" >&2; exit 1; }
  printf '%s\n' "$MSG" | grep -qiE "$NAMES" && git log -1 --format='%h %s' "$c"
done
exit 0
