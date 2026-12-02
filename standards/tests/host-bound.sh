#!/bin/sh
# Is a skill bound to one agent host (skill-standard §A clause L)? Exit 0 when its SKILL.md carries a
# reasoned `**Host:** <host> — <why>` line in its first 15 lines, 1 otherwise. The one test: check.sh
# exempts such a skill from [L], and install.sh links it into Claude Code's skills folder only.
#   standards/tests/host-bound.sh skills/<name>/SKILL.md
head -15 "$1" 2>/dev/null | grep -q '^\*\*Host:\*\* .* — .'
