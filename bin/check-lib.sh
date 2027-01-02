# Sourced by bin/check: the step helpers and the closing summary.
#
# The summary names every step that failed, last, because the end of the
# output is what gets read: a run whose last line said only "FAILURES above"
# was read from its tail, the one failure visible there was blamed, and a push
# was nearly forced past the hook while the real blocker (a history line over
# its limit) sat at the top. Each failure's detail stays where it was printed,
# and its first and last lines come again under the summary's names (DETAIL):
# a reader that starts at the closing line saw a name alone (report 1a362e56).
#
# A suite that could not run here (no Chrome) exits 77, the automake skip code,
# and its step says "skip": until 2026-10-31 such suites exited 0 and the step
# said "ok" for a run that had tested nothing. A skip is neither: the final
# line names each one, so green-with-skips does not read as all green.
FAILED=""
SKIPPED=""
DETAIL=""
step() { CUR="$1"; printf '%-44s ' "$1"; T_STEP=$(date +%s); } # the space: a long label never runs into its result
took() { echo "($(( $(date +%s) - T_STEP ))s)"; }
ok() { echo "ok $(took)"; }
bad() { echo "FAIL $(took)"; FAIL=1; FAILED="${FAILED}${CUR}
"; [ -z "${1:-}" ] || DETAIL="${DETAIL}$(printf '%s\n' "$1" | brief "$CUR")
"; [ -n "${1:-}" ] && printf '%s\n' "$1"; return 0; }
# The lines of a failure worth keeping, at most $1 of them: every line naming a failed case first (a suite's FAIL, TAP's
# not ok, a ✗ or ✖), then its last line (a suite's counts), then its first and last lines in turn; the rest each said as
# "… N line(s) left out …" where it was. 2027-01-02: a suite's two FAIL lines sat mid-output, the first three and last
# three kept were passes, and the door's refused note showed only passing cases.
keep_lines() { awk -v b="$1" 'NF { l[++n] = substr($0, 1, 300) } END {
  if (n <= b) { for (i = 1; i <= n; i++) print l[i]; exit }
  k[n] = 1; c = 1
  for (i = 1; i < n && c < b; i++) if (l[i] ~ /^[[:space:]]*(FAIL|not ok|✗|✖)/) { k[i] = 1; c++ }
  h = 1; t = n - 1; for (; c < b && h <= t; h++) { if (!k[h]) { k[h] = 1; c++ } if (c < b && !k[t]) { k[t] = 1; c++ } t-- }
  for (i = 1; i <= n; i++) { if (k[i]) { if (g) print "… " g " line(s) left out …"; g = 0; print l[i] } else g++ } }'; }
# A failure's detail in brief, under its step's name: its six lines worth keeping (keep_lines). A bar opens each, so none
# reads as a closing line of the run (gates.mjs CHECK_END) or as a failed step's name (land.mjs summaryNames).
brief() { keep_lines 6 | sed 's/^/   |   /' | { echo "   | $1:"; cat; }; }
# In CI (CI set, as GitHub sets it) a skip is a failure: the workflow installs Chrome and names it, so a
# browser suite that could not run there means the runner lost it, not that this machine lacks it.
skip() {
  if [ -n "${CI:-}" ]; then bad "${1:-} (a skip is a failure in CI, where every suite is meant to run)"; return 0; fi
  echo "skip $(took)"; SKIPPED="${SKIPPED}${CUR}
"; [ -n "${1:-}" ] && printf '%s\n' "$1" | sed 's/^/  /'; return 0; }
# A per-project step's red (page structure, system MCP, stored specs, contract editor) is judged against main's toolkit
# over the same project (tools/toolkit-check/project-red.mjs, the one owner): the same red there is the project's own,
# a warning naming the project, the step and the project's commit, never a block; green there and here when run once
# more, passed, said; green there and red again here, a failure line main does not print, or a step main's toolkit cannot run or skips, is bad, said why. 2026-12-11: one project's own page
# list, red on main, refused every unrelated land. On main's toolkit itself (TOOLKIT_CHECK_ON_BASE, the judge's own
# run), or outside call_step, it is bad. $1 is the detail shown, $2 the step's whole output, which the two sides compare
# (a regression above a last-lines window is seen): main's run writes its own where the judge asks (TOOLKIT_CHECK_FULL).
WARNED=""
project_bad() {
  if [ -n "${TOOLKIT_CHECK_ON_BASE:-}" ] || [ -z "${STEP_FN:-}" ]; then
    [ -n "${TOOLKIT_CHECK_FULL:-}" ] && printf '%s' "${2:-}" > "$TOOLKIT_CHECK_FULL"
    bad "${1:-}"; return 0
  fi
  PB_DETAIL=${1:-}; PB_FULL=${2:-}
  PB_WHOLE=$(mktemp); printf '%s' "${2:-}" > "$PB_WHOLE"
  # (the step's arguments one each, an empty one kept in its place: tab_run, never a split on IFS, which collapses it)
  J=$(export TOOLKIT_CHECK_WHOLE="$PB_WHOLE" TOOLKIT_STEP_STARTED="$T_STEP"; printf '%s\n' "${1:-}" | tab_run pb_judge "$STEP_ARGS" 2>&1)
  PB=$?; rm -f "$PB_WHOLE"
  # (exit 0: the same red seen on a run beside this one, so kept for later lands, record_step; exit 3: warned with nothing
  # run beside it, this tree being main's toolkit itself, so seen once and never kept)
  PB_REC=; [ $PB -eq 0 ] && PB_REC=1
  if [ $PB -eq 0 ] || [ $PB -eq 3 ]; then
    echo "warn $(took)"; WARNED="${WARNED}${CUR}
"; printf '%s\n' "$J" | sed 's/^/  /'; [ -n "${1:-}" ] && printf '%s\n' "$1"; return 0
  fi
  # (exit 4: green when run once more, so passed, its first red shown)
  if [ $PB -eq 4 ]; then ok; printf '%s\n' "$J" | sed 's/^/  /'; printf '%s\n' "${1:-}" | sed 's/^/    /'; return 0; fi
  bad "$(printf '%s\n' "$J"; printf '%s' "${1:-}")"
}
# The root a land judges in (tools/shared/trial.cjs freeze: round-trip's reference copies frozen at their commits, one
# root per land), given as a per-project step's last argument: the step reads its projects there, and the round-trip roots
# file beside it, which names the registered public roots alone, so neither the live projects root nor a copy's own
# checkout is read (project-separation PS2). project_bad's re-run on main inherits both, so it reads the same copy. Here,
# beside the other step helpers, so a step's body taken out of bin/check alone (test-check-specs, test-land-contracts) runs.
judged_in() { [ -n "${1:-}" ] || return 0; export TOOLKIT_PROJECTS_ROOT="$1" TOOLKIT_ROUND_TRIP_ROOTS="$1.roots"; }
# project-red.mjs over the step's own arguments ($@, as tab_run splits STEP_ARGS; none where the step took none).
pb_judge() { [ "$STEP_N" = 0 ] && set --; node "$REPO/tools/toolkit-check/project-red.mjs" "$REPO" "$STEP_FN" "$@"; }
# One step, its function and arguments kept for project_bad: $1 the function, the rest its arguments, tab-separated.
call_step() { STEP_FN=$1; shift; STEP_N=$#; STEP_ARGS=; CS_SEP=; for a in "$@"; do STEP_ARGS="$STEP_ARGS$CS_SEP$a"; CS_SEP=$(printf '\t'); done
  PB_REC=; NO_RECORD=; CS_F=$FAILED; CS_S=$SKIPPED; CS_W=$WARNED; CS_HEAD=$(git -C "$REPO" rev-parse HEAD 2>/dev/null); "$STEP_FN" "$@"; record_step "$@"; STEP_FN=; }
# A per-project step's result over a land's frozen root (its last argument the root judged_in exported) recorded for later
# lands, which judge a red against their base's record, never a re-run (project-red.mjs --record, project-separation PS3).
# A red is recorded only once seen twice: warned after a run beside it (project_bad's PB_REC, the judge's exit 0) (a flake seen once, or a
# plain bad, is never kept to spare a later land's re-run: the fourth review of PS3). A land pushes only a tree with no
# failure, so what it leaves is green, skipped or warned.
# A step whose result names a commit, not its tree alone, sets NO_RECORD (s_specs: its merge base).
record_step() {
  [ -z "${NO_RECORD:-}" ] && [ $# -gt 0 ] && [ -n "${TOOLKIT_PROJECTS_ROOT:-}" ] && [ -f "$TOOLKIT_PROJECTS_ROOT/.git/toolkit-frozen.json" ] || return 0
  eval "RS_LAST=\${$#}"; [ "$RS_LAST" = "$TOOLKIT_PROJECTS_ROOT" ] || return 0
  if [ "$FAILED" != "$CS_F" ]; then return 0
  elif [ "$WARNED" != "$CS_W" ]; then [ -n "$PB_REC" ] || return 0; RS_O=red
  elif [ "$SKIPPED" != "$CS_S" ]; then RS_O=skip; else RS_O=green; fi
  RS_W=$(mktemp); printf '%s' "${PB_FULL:-}" > "$RS_W"
  printf '%s' "${PB_DETAIL:-}" | TOOLKIT_CHECK_WHOLE="$RS_W" TOOLKIT_RECORD_HEAD="$CS_HEAD" node "$REPO/tools/toolkit-check/project-red.mjs" --record "$REPO" "$STEP_FN" "$RS_O" "$@"
  rm -f "$RS_W"; PB_REC=; PB_DETAIL=; PB_FULL=
}
# $2, a tab-separated line, run as $1 with each field one argument, an empty one kept in its place. `IFS=<tab> read`
# collapses an empty field (a tab is IFS white space), so the serial run gave the next argument an empty one's place.
tab_run() {
  TR_C=$1; TR_L=$2; TR_T=$(printf '\t'); shift 2
  while :; do case "$TR_L" in *"$TR_T"*) set -- "$@" "${TR_L%%"$TR_T"*}"; TR_L=${TR_L#*"$TR_T"} ;; *) set -- "$@" "$TR_L"; break ;; esac; done
  "$TR_C" "$@"
}
# A failed step's function and arguments, one tab-separated line, appended where TOOLKIT_CHECK_RERUN_FILE names: bin/land
# re-runs exactly those steps once before it calls a red, and maps them to the branches that touched them.
rerun_note() { [ -n "${TOOLKIT_CHECK_RERUN_FILE:-}" ] || return 0; RN=$1; shift; for a in "$@"; do RN="$RN$(printf '\t')$a"; done; printf '%s\n' "$RN" >> "$TOOLKIT_CHECK_RERUN_FILE"; }
# The serial run (--serial, one worker): each step line on fd 3 ("<shares><tab><function><tab><args>…") run in this shell,
# each field one argument (tab_run). A step's judged_in exports the frozen root into this one shell: put back after each,
# as a step run in a shell of its own would leave it.
serial_steps() {
  SR_R=${TOOLKIT_PROJECTS_ROOT-}; SR_RSET=${TOOLKIT_PROJECTS_ROOT+1}; SR_T=${TOOLKIT_ROUND_TRIP_ROOTS-}; SR_TSET=${TOOLKIT_ROUND_TRIP_ROOTS+1}
  while IFS= read -r SR_LINE <&3; do [ -z "$SR_LINE" ] || tab_run serial_step "$SR_LINE"; done
}
serial_step() {
  shift; SR_F0=$FAILED; call_step "$@"; [ "$FAILED" = "$SR_F0" ] || rerun_note "$@"
  if [ -n "$SR_RSET" ]; then export TOOLKIT_PROJECTS_ROOT="$SR_R"; else unset TOOLKIT_PROJECTS_ROOT; fi
  if [ -n "$SR_TSET" ]; then export TOOLKIT_ROUND_TRIP_ROOTS="$SR_T"; else unset TOOLKIT_ROUND_TRIP_ROOTS; fi
}
# A command's output and exit code into OUT and the return, written as it runs to the step's held file beside its state
# (TOOLKIT_CHECK_STATE.held): a step the scheduler kills at its ceiling still shows what it had said (check-parallel.mjs).
held() {
  HELD="${TOOLKIT_CHECK_STATE:-${TMPDIR:-/tmp}/check-step-$$}.held"
  "$@" > "$HELD" 2>&1; HELD_RC=$?
  OUT=$(cat "$HELD"); [ -n "${TOOLKIT_CHECK_STATE:-}" ] || rm -f "$HELD"
  return $HELD_RC
}
# A long output cut to its first and last 30 lines, what lies between counted: a gate prints its verdict last, and a cut
# to the first lines alone lost it.
# a tool's reason from its stderr on stdin: the last line that is no stack frame, caret, brace or node's own version
# footer, so a crash says its error, never "Node.js v26" (land.mjs judgeIn reads a freeze's the same way)
last_words() { grep -v '^[[:space:]]' | grep -Ev '^(Node\.js v[0-9]|\^|[{}]|$)' | tail -1; }
ends() { awk '{ l[NR] = $0 } END { if (NR <= 60) { for (i = 1; i <= NR; i++) print l[i]; exit } for (i = 1; i <= 30; i++) print l[i]; print "  … " NR - 60 " line(s) left out …"; for (i = NR - 29; i <= NR; i++) print l[i] }'; }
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
# A parallel run's FAILED, DETAIL, SKIPPED and WARNED, from the scheduler's folder (tools/toolkit-check/check-parallel.mjs), given its
# exit code. A scheduler that died is named as the failure: its steps' results cannot be trusted, and the summary
# must not say "== 0 FAILED".
gather() {
  FAILED=$(cat "$1/failed" 2>/dev/null; echo x); FAILED=${FAILED%x}   # the x keeps the last newline $(…) drops
  SKIPPED=$(cat "$1/skipped" 2>/dev/null; echo x); SKIPPED=${SKIPPED%x}
  WARNED=$(cat "$1/warned" 2>/dev/null; echo x); WARNED=${WARNED%x}
  DETAIL=$(cat "$1/detail" 2>/dev/null; echo x); DETAIL=${DETAIL%x}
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
  [ -z "$DETAIL" ] || { echo "   what each failure said, in brief:"; printf '%s' "$DETAIL"; }
}
