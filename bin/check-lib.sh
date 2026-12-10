# Sourced by bin/check: the step helpers and the closing summary.
#
# The summary names every step that failed, last, because the end of the
# output is what gets read: a run whose last line said only "FAILURES above"
# was read from its tail, the one failure visible there was blamed, and a push
# was nearly forced past the hook while the real blocker (a history line over
# its limit) sat at the top. Each failure's detail stays where it was printed.
#
# A suite that could not run here (no Chrome) exits 77, the automake skip code,
# and its step says "skip": until 2026-10-31 such suites exited 0 and the step
# said "ok" for a run that had tested nothing. A skip is neither: the final
# line names each one, so green-with-skips does not read as all green.
FAILED=""
SKIPPED=""
step() { CUR="$1"; printf '%-44s ' "$1"; T_STEP=$(date +%s); } # the space: a long label never runs into its result
took() { echo "($(( $(date +%s) - T_STEP ))s)"; }
ok() { echo "ok $(took)"; }
bad() { echo "FAIL $(took)"; FAIL=1; FAILED="${FAILED}${CUR}
"; [ -n "${1:-}" ] && printf '%s\n' "$1"; return 0; }
# In CI (CI set, as GitHub sets it) a skip is a failure: the workflow installs Chrome and names it, so a
# browser suite that could not run there means the runner lost it, not that this machine lacks it.
skip() {
  if [ -n "${CI:-}" ]; then bad "${1:-} (a skip is a failure in CI, where every suite is meant to run)"; return 0; fi
  echo "skip $(took)"; SKIPPED="${SKIPPED}${CUR}
"; [ -n "${1:-}" ] && printf '%s\n' "$1" | sed 's/^/  /'; return 0; }
# The skips, one line each, a project's step folded to its count: a step run per project is named "<step>: <label>"
# (a label is one word, no space), and these closing lines are what a commit message quotes ("Tested: bin/check green,
# 7 skipped: …"), where a project is never named (toolkit-standard §D 6). bin/review's run of 2026-12-09 was held for
# a note quoting them. Each project's skip stays named on its own step line above.
skips() {
  printf '%s' "$SKIPPED" | awk -F': ' '
    NF == 2 && $2 !~ / / { if (!($1 in n)) o[++k] = $1; n[$1]++; next }
    { o[++k] = $0; plain[k] = 1 }
    END { for (i = 1; i <= k; i++) if (plain[i]) print "  - " o[i]; else print "  - " o[i] ": " n[o[i]] (n[o[i]] > 1 ? " projects" : " project") " (each named above)" }'
}
# The last line of a green run: "green", or "green, N skipped:" and each skip.
green() {
  if [ -z "$SKIPPED" ]; then echo "green${1:-}"; return; fi
  echo "green${1:-}, $(printf '%s' "$SKIPPED" | grep -c .) skipped (could not run here):"
  skips
}
# A parallel run's FAILED and SKIPPED, from the scheduler's folder (tools/toolkit-check/check-parallel.mjs), given its
# exit code. A scheduler that died is named as the failure: its steps' results cannot be trusted, and the summary
# must not say "== 0 FAILED".
gather() {
  FAILED=$(cat "$1/failed" 2>/dev/null; echo x); FAILED=${FAILED%x}   # the x keeps the last newline $(…) drops
  SKIPPED=$(cat "$1/skipped" 2>/dev/null; echo x); SKIPPED=${SKIPPED%x}
  if [ "$2" != "0" ] || [ ! -f "$1/failed" ]; then
    echo "the scheduler (tools/toolkit-check/check-parallel.mjs) exited $2: no step's result can be trusted"
    FAILED="${FAILED}the scheduler (tools/toolkit-check/check-parallel.mjs)
"
  fi
  [ -n "$FAILED" ] && FAIL=1
  return 0
}
summary() {
  n=$(printf '%s' "$FAILED" | grep -c .)
  echo "== $n FAILED (detail above each):"
  printf '%s' "$FAILED" | sed 's/^/  - /'
  [ -z "$SKIPPED" ] || { echo "   and $(printf '%s' "$SKIPPED" | grep -c .) skipped (could not run here):"; skips; }
}
