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
# A per-project step's red (page structure, system MCP, stored specs, contract editor) is judged against main's toolkit
# over the same project (tools/toolkit-check/project-red.mjs, the one owner): the same red there is the project's own,
# a warning naming the project, the step and the project's commit, never a block; green there, a failure line main
# does not print, or a step main's toolkit cannot run or skips, is bad, said why. 2026-12-11: one project's own page
# list, red on main, refused every unrelated land. On main's toolkit itself (TOOLKIT_CHECK_ON_BASE, the judge's own
# run), or outside call_step, it is bad. $1 is the detail shown, $2 the step's whole output, which the two sides compare
# (a regression above a last-lines window is seen): main's run writes its own where the judge asks (TOOLKIT_CHECK_FULL).
WARNED=""
project_bad() {
  if [ -n "${TOOLKIT_CHECK_ON_BASE:-}" ] || [ -z "${STEP_FN:-}" ]; then
    [ -n "${TOOLKIT_CHECK_FULL:-}" ] && printf '%s' "${2:-}" > "$TOOLKIT_CHECK_FULL"
    bad "${1:-}"; return 0
  fi
  PB_WHOLE=$(mktemp); printf '%s' "${2:-}" > "$PB_WHOLE"
  J=$(IFS=$(printf '\t'); set -f; printf '%s\n' "${1:-}" | TOOLKIT_CHECK_WHOLE="$PB_WHOLE" TOOLKIT_STEP_STARTED="$T_STEP" node "$REPO/tools/toolkit-check/project-red.mjs" "$REPO" "$STEP_FN" $STEP_ARGS 2>&1)
  PB=$?; rm -f "$PB_WHOLE"
  if [ $PB -eq 0 ]; then
    echo "warn $(took)"; WARNED="${WARNED}${CUR}
"; printf '%s\n' "$J" | sed 's/^/  /'; [ -n "${1:-}" ] && printf '%s\n' "$1"; return 0
  fi
  bad "$(printf '%s\n' "$J"; printf '%s' "${1:-}")"
}
# One step, its function and arguments kept for project_bad: $1 the function, the rest its arguments.
call_step() { STEP_FN=$1; shift; STEP_ARGS=$(printf '%s\t' "$@"); "$STEP_FN" "$@"; STEP_FN=; }
# The skips, one line each, a project's step folded to its count: a step run per project is named "<step>: <label>"
# (a label is one word, no space), and these closing lines are what a commit message quotes ("Tested: bin/check green,
# 7 skipped: …"), where a project is never named (toolkit-standard §D 6). bin/review's run of 2026-12-09 was held for
# a note quoting them. Each project's skip stays named on its own step line above.
skips() {
  printf '%s' "${1-$SKIPPED}" | awk -F': ' '
    NF == 2 && $2 !~ / / { if (!($1 in n)) o[++k] = $1; n[$1]++; next }
    { o[++k] = $0; plain[k] = 1 }
    END { for (i = 1; i <= k; i++) if (plain[i]) print "  - " o[i]; else print "  - " o[i] ": " n[o[i]] (n[o[i]] > 1 ? " projects" : " project") " (each named above)" }'
}
# The projects' own reds, after the closing line, folded as the skips are: each named on its step line above.
warned() {
  [ -z "$WARNED" ] && return 0
  echo "   and $(printf '%s' "$WARNED" | grep -c .) red on a project's own data, the same on main's toolkit: not this change's, warned:"
  skips "$WARNED"
}
# The last line of a green run: "green", or "green, N skipped:" and each skip; then any project's own red.
green() {
  if [ -z "$SKIPPED" ]; then echo "green${1:-}"; warned; return; fi
  echo "green${1:-}, $(printf '%s' "$SKIPPED" | grep -c .) skipped (could not run here):"
  skips
  warned
}
# A parallel run's FAILED, SKIPPED and WARNED, from the scheduler's folder (tools/toolkit-check/check-parallel.mjs), given its
# exit code. A scheduler that died is named as the failure: its steps' results cannot be trusted, and the summary
# must not say "== 0 FAILED".
gather() {
  FAILED=$(cat "$1/failed" 2>/dev/null; echo x); FAILED=${FAILED%x}   # the x keeps the last newline $(…) drops
  SKIPPED=$(cat "$1/skipped" 2>/dev/null; echo x); SKIPPED=${SKIPPED%x}
  WARNED=$(cat "$1/warned" 2>/dev/null; echo x); WARNED=${WARNED%x}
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
  warned
}
