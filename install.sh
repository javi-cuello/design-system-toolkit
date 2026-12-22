#!/bin/bash
# Link skills from this repo into each agent's skills folder (repo = single source of truth).
# Re-run any time; safe. A real folder of a skill's name is moved to <folder>.backup/ first;
# a host-bound skill goes into Claude Code's folder only.
#
#   ./install.sh                   the standards guard, the skills, the push hook and (macOS) the services
#   SKIP_CHECKS=1 ./install.sh     link even though the standards guard fails
#   SKIP_SERVICES=1 ./install.sh   leave the launchd services alone
#   REVIEW=on ./install.sh         also the daily periodic review (bin/review, the maintainer's: it spends API credit); kept on re-runs
#   REVIEW=off ./install.sh        take the daily review off (a second machine: one review spends the credit)
set -e

# the path as the disk spells it: a shell entered through ~/projects would write that case into the services
# (bash's pwd -P keeps the typed case on a case-insensitive disk; realpath(3) and node's realpathSync.native return the stored one)
repo="$(cd "$(dirname "$0")" && { realpath . 2>/dev/null || node -e 'console.log(require("fs").realpathSync.native("."))' 2>/dev/null || pwd -P; })"

node_bin="$(command -v node || true)"
[ -n "$node_bin" ] || { echo "no node on PATH: install Node 22.12 or later, then re-run" >&2; exit 1; }
# 22.12 is the first 22 that loads an ES module through require() unflagged, as derive.cjs loads layers.mjs
"$node_bin" -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 22 || (a === 22 && b >= 12) ? 0 : 1)' \
  || { echo "node $("$node_bin" --version) is too old: install Node 22.12 or later, then re-run" >&2; exit 1; }

# Standard guard. Runs the mechanically checkable clauses of skill-standard.md
# before anything goes live. Its errors block (a skill with folded frontmatter
# loads with no description and silently stops triggering); its warnings are
# conformance debt that leaves the skill working, so they print and link.
# A sparse checkout (bin/get, for some skills) holds only part of what the
# guard reads; what it holds passed the guard in the repo before it was pushed.
# There the guard, the push hook and the services are left out, and only whole
# skills are linked; a full checkout runs everything below as it always has.
sparse=$(git -C "$repo" config --bool core.sparseCheckout 2>/dev/null || echo false)
if [ "${SKIP_CHECKS:-0}" != 1 ] && [ "$sparse" != true ]; then
  if ! "$repo/standards/tests/check.sh"; then
    echo
    echo "Refusing to link: fix the errors above first," >&2
    echo "or re-run as SKIP_CHECKS=1 $0 to bypass this guard." >&2
    exit 1
  fi
  echo
fi

# The toolkit's own git hooks (.githooks): a push runs bin/check, a commit the message scans.
[ "$sparse" = true ] || git -C "$repo" config core.hooksPath .githooks

# The skills are Agent Skills, read from each agent's own folder: Claude Code ~/.claude/skills,
# Copilot in VS Code ~/.copilot/skills, Codex, Copilot CLI and Gemini CLI ~/.agents/skills
# (toolkit-standard §D 26; docs/setup.md, *Another agent*, names the vendor pages). Copilot CLI reads
# both of its folders, so it meets each skill twice, as two links to one folder.
# A skill with a **Host:** line works in that host alone, so it is linked into Claude Code's folder only,
# and a link from this checkout left in another folder is taken away. A folder that resolves to
# Claude Code's (an agent pointed at it) is Claude Code's, never pruned.
skill_dirs=("$HOME/.claude/skills" "$HOME/.copilot/skills" "$HOME/.agents/skills")
for dir in "${skill_dirs[@]}"; do mkdir -p "$dir"; done
for s in "$repo"/skills/*/; do
  # a skill bin/get took only part of (its scripts, for a tool) is not in the checkout's list as a whole folder
  [ "$sparse" != true ] || git -C "$repo" sparse-checkout list | grep -qx "skills/$(basename "$s")" || continue
  name=$(basename "$s")
  host_bound=false
  # one test, shared with check.sh's clause L exemption (bin/ is in every checkout, sparse ones included)
  sh "$repo/bin/host-bound" "$s/SKILL.md" && host_bound=true
  for dir in "${skill_dirs[@]}"; do
    target=$dir/$name
    # -ef compares the folders themselves, so an alias in another case or path is still Claude Code's
    if [ "$host_bound" = true ] && ! [ "$dir" -ef "$HOME/.claude/skills" ]; then
      # only a link into this repo is ours to take away
      if [ -L "$target" ] && [ "$(readlink "$target")" = "${s%/}" ]; then rm "$target"; fi
      continue
    fi
    # a real folder of the same name is moved out of the skills folder, where an agent would load it as a second skill
    if [ -e "$target" ] && [ ! -L "$target" ]; then
      mkdir -p "$dir.backup"; mv "$target" "$dir.backup/$name-$(date +%s)"; echo "moved aside: $target, to $dir.backup/"
    fi
    ln -sfn "${s%/}" "$target"
  done
  echo "linked: $name$([ "$host_bound" = true ] && echo ' (Claude Code only)')"
done
# The services, installed or refreshed here so a new machine gets them with
# the skills: one launch agent, com.toolkit, runs the snapshot router and the
# figma-audit service (every project with a `port`). macOS only; elsewhere, run
# `node tools/service/supervisor.mjs` yourself.
# SKIP_SERVICES=1 leaves them alone.
[ "$(uname)" = "Darwin" ] || echo "Services not installed: they install as launchd agents, a Mac's. Run node tools/service/supervisor.mjs yourself (docs/setup.md)."
if [ "$(uname)" = "Darwin" ] && [ "${SKIP_SERVICES:-0}" != 1 ] && [ "$sparse" != true ]; then
  # the one login item runs node through a link named for it, so Login Items says "toolkit"
  ln -sfn "$node_bin" "$repo/tools/service/toolkit"
  # their output names projects, files and keys, so it goes where only this user reads it, never /tmp
  logs="$HOME/Library/Logs/toolkit"
  mkdir -p "$logs" && chmod 700 "$logs"
  agents="$HOME/Library/LaunchAgents"
  mkdir -p "$agents"
  stop_agent() {
    launchctl bootout "gui/$(id -u)/$1" 2>/dev/null || true  # not loaded is fine; set -e would stop here
    # bootout returns before the service is gone: wait, or what follows sees it still there
    for _ in 1 2 3 4 5 6 7 8 9 10; do launchctl print "gui/$(id -u)/$1" >/dev/null 2>&1 || break; sleep 0.5; done
    launchctl print "gui/$(id -u)/$1" >/dev/null 2>&1 && echo "warn: $1 did not stop in 5 s: run install.sh again" >&2 || true
  }
  # the review stays as installed: REVIEW=on adds it, REVIEW=off takes it off, and a re-run without either keeps what is there
  review=off
  if [ "${REVIEW:-}" = on ] || { [ "${REVIEW:-}" != off ] && { [ -e "$agents/com.toolkit.review.plist" ] || grep -q '<string>--review</string>' "$agents/com.toolkit.plist" 2>/dev/null; }; }; then review=on; fi
  # retired 2026-11-25 for com.toolkit, which runs all three: stopped first, so their ports are free for it
  # (com.toolkit.maintain retired 2026-10-26: the daily pass repeated what every session's bin/check runs)
  for old in com.toolkit.figma-snapshot com.toolkit.figma-audit com.toolkit.review com.toolkit.maintain; do
    stop_agent "$old"; [ -e "$agents/$old.plist" ] && echo "retired: $old"; rm -f "$agents/$old.plist"
  done
  rm -f "$repo/tools/figma-audit/figma-audit" "$repo/tools/snapshot/figma-snapshot"
  plist="$agents/com.toolkit.plist"
  if [ "$review" = on ]; then reviewarg='s|REVIEWARG|--review|'; else reviewarg='/REVIEWARG/d'; fi
  sed -e "s|TOOLKIT|$repo|g" -e "s|NODE_DIR|$(dirname "$node_bin")|g" -e "s|LOGS|$logs|g" -e "s|USERHOME|$HOME|g" -e "$reviewarg" \
    "$repo/tools/service/com.toolkit.plist" > "$plist.new"
  if ! cmp -s "$plist.new" "$plist" 2>/dev/null; then mv "$plist.new" "$plist"; stop_agent com.toolkit; else rm -f "$plist.new"; fi
  # loaded whenever it is not, so a failed first load does not stick
  launchctl print "gui/$(id -u)/com.toolkit" >/dev/null 2>&1 ||
    { launchctl bootstrap "gui/$(id -u)" "$plist" && echo "service: com.toolkit (review $review)" || echo "warn: could not load com.toolkit (launchctl bootstrap failed): read $logs/toolkit.err, fix what it says and run ./install.sh again; until then, start it by hand: node $repo/tools/service/supervisor.mjs" >&2; }
  echo "logs: $logs"
  # the snapshot plugin asks once for this machine's pairing code; made here so it is there to print
  "$node_bin" "$repo/tools/snapshot/pairing.cjs" >/dev/null && echo "pairing: the snapshot plugin asks once for this machine's code; node $repo/tools/snapshot/pairing.cjs prints it"
fi
# a sparse checkout says what it left out, and how to start each by hand once its folder is taken
if [ "$sparse" = true ]; then
  echo "Skipped, since this checkout holds only part of the toolkit (whole skills alone are linked):"
  echo "  the standards guard:     standards/tests/check.sh"
  echo "  the snapshot router:     node tools/snapshot/router.mjs"
  echo "  the figma-audit service: node tools/figma-audit/server.mjs --all"
  echo "  the push hook:           only in a full clone (it runs bin/check, which needs the whole toolkit)"
  echo "The first three run from a folder bin/get must hold: name it there beside the skills you took."
fi

echo "Done. Each agent's skills folder links to this repo — edits here are live."
