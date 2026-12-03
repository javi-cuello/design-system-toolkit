#!/bin/sh
# The commits whose trailers git does not read: trailers-unread.sh <git rev-list arguments…>
# Prints one "<short sha> <key>" line per line of a commit's message that looks like a trailer (Toolkit:, Figma-shape:,
# Reading:, Report:, Knowledge:, Co-Authored-By:, Claude-Session:) but that git's %(trailers) does not return: a
# trailer block glued to the body by no blank line reads as body, and every gate that reads trailers (the offline Figma
# leg's Figma-shape, the Toolkit and Knowledge checks) then reads none (twice on one branch, 2026-12-03). Nothing where
# every one parses. Exits 1, saying why, where the commits could not be listed or a message read. Run by bin/check
# before its cache, beside messages-named.sh, over origin/main..HEAD.
KEYS='^(Toolkit|Figma-shape|Reading|Report|Co-Authored-By|Claude-Session|Knowledge):'
COMMITS=$(git rev-list "$@") || { echo "the commits could not be listed (git rev-list $*)" >&2; exit 1; }
for c in $COMMITS; do
  MSG=$(git log -1 --format=%B "$c") && READ=$(git log -1 --format='%(trailers:unfold)' "$c") || { echo "commit $c could not be read" >&2; exit 1; }
  printf '%s\n' "$MSG" | grep -E "$KEYS" | while IFS= read -r l; do
    printf '%s\n' "$READ" | grep -qxF -- "$l" || printf '%s %s\n' "$(git log -1 --format=%h "$c")" "${l%%:*}"
  done
done | uniq
exit 0
