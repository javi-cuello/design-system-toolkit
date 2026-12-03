#!/bin/sh
# The commits whose messages name a project: messages-named.sh "<names regex>" <git rev-list arguments…>
# Prints one "<short sha> <subject>" line per commit whose message matches the names (project-names.sh's regex, used
# whole, case-insensitively); nothing where none does or the names are empty. Exits 1, saying why, where the commits
# could not be listed or a message read: a failure must never read as a clean range. Read by .githooks/pre-push (the
# commits a push sends) and bin/check (the commits a land would push, origin/main..HEAD), so a branch naming a project
# in a message is refused before its push, not only at it.
NAMES=$1; shift
[ -n "$NAMES" ] || exit 0
COMMITS=$(git rev-list "$@") || { echo "the commits could not be listed (git rev-list $*)" >&2; exit 1; }
for c in $COMMITS; do
  MSG=$(git log -1 --format=%B "$c") || { echo "commit $c could not be read" >&2; exit 1; }
  printf '%s\n' "$MSG" | grep -qiE "$NAMES" && git log -1 --format='%h %s' "$c"
done
exit 0
