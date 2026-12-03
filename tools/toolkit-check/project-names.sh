#!/bin/sh
# The project names the toolkit may never carry, as one extended regex to use
# whole, case-insensitively (grep -iE "$NAMES"): every label, and each project
# repo's own name, organisation and host (projects.cjs names). Words match with
# or without a separator, so "acme-web", "acme web" and a domain like
# "acmeweb.example" are one name. Written joined, a name of five letters or
# more matches inside an identifier too (useAcmewebTheme, acmeweb_tokens.json,
# myacmeweb), since a label leaks there as often as in prose (a report's repro,
# 2026-12-02); a shorter one, or one written with its separator, only as a word,
# or "kit" would fire on every "toolkit" and "ox fields" on "box fields". Prints nothing where the
# projects root holds no projects (CI's empty one); exits 1, saying why, where the
# names could not be read or the root is not there: a crash or a misspelt root
# must never read as no projects. Read by bin/check (the files) and, with --exact,
# messages-named.sh (the commit messages).
ERR=$(mktemp)
RAW=$(node "$(dirname "$0")/../snapshot/projects.cjs" names 2>"$ERR") || { echo "the project names could not be read: $(head -5 "$ERR")" >&2; rm -f "$ERR"; exit 1; }
rm -f "$ERR"
# Each name as written whole (its words joined) and, for one of several words, with a separator between them.
# Joined, five letters or more, it matches anywhere (FREE); a separated form, or a short name, only as a word
# (WORD): "ox fields" inside "box fields" is two words that happen to meet, not the name.
ESC() { sed -E 's/[][\\^$*+?(){}|/]/\\&/g'; }
# --exact: each name only as an exact token, as written (case aside): bounded by anything but a letter, digit, `_` or
# `-`. Commit messages are read so (messages-named.sh): prose there says "oat milk" as words,
# and a name's joined or spaced forms would refuse it; the files keep the wider match below.
if [ "${1:-}" = --exact ]; then
  EXACT=$(printf '%s\n' "$RAW" | grep -v '^[-_.[:space:]]*$' | ESC | sort -u | paste -sd'|' -)
  [ -n "$EXACT" ] && printf '(^|[^[:alnum:]_-])(%s)([^[:alnum:]_-]|$)\n' "$EXACT"
  exit 0
fi
FORMS=$(printf '%s\n' "$RAW" | grep -v '^[-_.[:space:]]*$' | awk '{
  n = split($0, w, /[-_. \t]+/); j = ""; s = ""; k = 0
  for (i = 1; i <= n; i++) if (w[i] != "") { j = j w[i]; s = s (k++ ? "\001" : "") w[i] }
  if (length(j) >= 5) print "F\t" j; else print "W\t" j
  if (k > 1) print "W\t" s
}')
part() { printf '%s\n' "$FORMS" | awk -F'\t' -v k="$1" '$1 == k { print $2 }' | ESC | sed "s/$(printf '\001')/[-_. ]/g" | sed '/^$/d' | sort -u | paste -sd'|' -; }
FREE=$(part F); WORD=$(part W)
[ -n "$FREE" ] && FREE="($FREE)"
[ -n "$WORD" ] && WORD="\\b($WORD)\\b"
printf '%s\n' "$FREE${FREE:+${WORD:+|}}$WORD" | sed '/^$/d'
