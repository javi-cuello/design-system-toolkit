#!/usr/bin/env node
// bin/status --progress: a plan's phases, and the milestones of the one in work, as two tables of one width (toolkit-standard §D 28).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ok, passed } from './fixtures/checks.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-status-progress-'))), plan = path.join(tmp, 'plan.md');
const env = { ...process.env, TOOLKIT_STATE_DIR: path.join(tmp, 'state'), TOOLKIT_PLANS_DIR: tmp }; delete env.CLAUDE_CODE_SESSION_ID;
const show = (body) => { fs.writeFileSync(plan, body); return spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--progress', '--plan', plan], { encoding: 'utf8', env }); };
const tablesIn = (r) => r.stdout.trim().split('\n\n').map((t) => t.split('\n'));
// (a row's lines joined by column, as it reads)
const cellsIn = (ls) => ls.slice(3, -1).join('\n').split(/\n├.*\n/).map((r) => r.split('\n').map((l) => l.slice(1, -1).split('│').map((c) => c.trim())).reduce((a, b) => a.map((x, i) => `${x} ${b[i]}`.trim())));
// (the characters these cases use that a terminal draws two columns wide)
const width = (l) => [...l].reduce((n, c) => n + (/[\u3041-\u9FFF✅]/u.test(c) ? 2 : 1), 0), even = (ls) => ls.every((l) => width(l) === width(ls[0]) && width(l) < 80);
const tried = (name, r, judge) => { let good = false; try { good = judge(); } catch { /* a table not drawn as asked */ } ok(name, good, r.stdout + r.stderr); };

const LONG = `${'a long item '.repeat(12).trim()} to its end`, WAITS = 'something else that is waited on, and then one thing more';
{ const r = show(`# Plan\n\n## Progress\n- the screens, 3 of 5 steps | 60% | the person\n- ${LONG} | 5% | ${WAITS}\n- 日本語の画面 ✅ | 40% | 確認\n- landed | 100%\n\n# Log\n## Progress\n- old | 1% |\n`), [ls, more] = tablesIn(r);
  tried('a plan with no milestones is one table: a bar a row, a line between every row, each as long as its border, under 80 columns', r, () => r.status === 0 && !more && even(ls) && ls.filter((l) => l.startsWith('├')).length === 4 && !/old/.test(r.stdout));
  tried('a long cell goes on over more lines of its row, and none is cut', r, () => !/…/.test(r.stdout) && cellsIn(ls)[1].join('|') === `${LONG}||░░░░░░░░░░ 5%|${WAITS}`);
  tried('a row\'s count stands under Done, and a row with none is left empty', r, () => /^│ Phase +│ Done +│ Progress +│ Waits on +│$/.test(ls[1]) && cellsIn(ls)[0].join('|') === 'the screens|3/5|██████░░░░ 60%|the person' && cellsIn(ls)[3].join('|') === 'landed||██████████ 100%|');
  tried('a wide character counts as the two columns it takes', r, () => cellsIn(ls)[2][0] === '日本語の画面 ✅' && even(ls)); }

const ROWS = '## Progress\n- W0, 1 of 1: Ready | 100% |\n- W1, 1 of 4: The way to main | 25% | W0; the person\n- W2, 0 of 2: Phases that end | 0% | W1\n';
const M = '## The phases\n\n### W1\n\n| No. | Milestone | Finished when | Waits on | Done |\n|---|---|---|---|---|\n| W1.1 | Time the check in ten parts. Its measure is built too | x | at once | 2026-12-27 |\n| W1.2 | One real piece through the door to main and back again | x | W1.1 | |\n| W1.2.1 | the first half | x | | done |\n| W1.2.2 | the second half of it, which is longer than its column is wide | x | W1.2.1 | |\n| W1.3 | The end wakes the session | x | W1.2 | 2 of 5 |\n| W1.4 | Later | x | W1.3 | — |\n\n### W2\n\n| No. | Milestone | Waits on |\n|---|---|---|\n| W2.1 | A card | W1 |\n';
const WANT = ['W1.1 Time the check in ten parts|1/1|██████████ 100%|', 'W1.2 One real piece through the door to main and back again|1/2|█████░░░░░ 50%|W1.1', '└ W1.2.1 the first half|1/1|██████████ 100%|', '└ W1.2.2 the second half of it, which is longer than its column is wide|0/1|░░░░░░░░░░ 0%|W1.2.1', 'W1.3 The end wakes the session|2/5|████░░░░░░ 40%|W1.2', 'W1.4 Later|0/1|░░░░░░░░░░ 0%|W1.3'].join('\n');
{ const r = show(`# Plan\n\n${ROWS}\n${M}`), [phases, its] = tablesIn(r);
  tried('the first table is headed Phase, the second Milestone', r, () => /^│ Phase +│ Done /.test(phases[1]) && /^│ Milestone +│ Done /.test(its[1]));
  tried('a phase is its id and name, its count and its bar', r, () => cellsIn(phases)[1].join('|') === 'W1 The way to main|1/4|██░░░░░░░░ 25%|W0; the person');
  tried('the milestones of the first phase not finished are a second table, as wide, one in work with its sub-items under it', r, () => r.status === 0 && cellsIn(its).map((c) => c.join('|')).join('\n') === WANT && even([...phases, ...its]) && phases[0] === its[0]); }
{ const STAGES = '| Stage | Goal | Measure | Exit |\n|---|---|---|---|\n| S8 W1 The way | a | m | `true` |\n| S9 W2 Phases | b | m | `true` |\n\nCurrent stage: S9\n', r = show(`# Plan\n\n${STAGES}\n${ROWS}\n${M}`);
  tried('the phase in work is the one the plan\'s current stage names, and a table with no Done column says no progress', r, () => cellsIn(tablesIn(r)[1]).map((c) => c.join('|')).join() === 'W2.1 A card|||W1'); }
{ fs.mkdirSync(path.join(tmp, 'wide')); fs.writeFileSync(path.join(tmp, 'wide', 'plan.md'), `# Its document\n\n${M}`);
  const from = (f) => show(`# Plan\nSource: ~/x/plans/wide/${f}, the one document in force\n\n${ROWS}`), r = from('plan.md'), gone = from('gone.md');
  tried('milestones are read from the document the plan\'s Source line names', r, () => r.status === 0 && cellsIn(tablesIn(r)[1]).map((c) => c.join('|')).join('\n') === WANT);
  tried('…and one that does not open is said, exit 2, the phases drawn', gone, () => gone.status === 2 && /milestones not read: the milestones of W1, in plans\/wide\/gone\.md: ENOENT/.test(gone.stderr) && tablesIn(gone).length === 1); }
{ const r = show(`# Plan\n\n${ROWS}\n${M.replace('| W1.4 | Later |', '| W1.4 | Later | or never |')}`); tried('a milestone with a "|" too many is named, never read from the wrong column', r, () => r.status === 2 && /milestones not read: \| W1\.4 \| Later \| or never/.test(r.stderr) && !/Later/.test(r.stdout)); }
{ const said = { 'W1.1': 'not started', 'W1.2': 'no', 'W1.3': 'done', 'W1.4': 'half of it', 'W1.5': '2026-12-27: 7 minutes', 'W1.6': '12/27/2026', 'W1.7': 'seen 2026-12-27' }, r = show(`# Plan\n\n${ROWS}\n### W1\n\n| No. | Milestone | Done |\n|---|---|---|\n${Object.entries(said).map(([n, d]) => `| ${n} | A step | ${d} |`).join('\n')}\n`);
  tried('only a cell that begins with an ISO date or is "done" is a full bar: "not started" and "no" are none, and any other word has no bar and is named', r, () => r.status === 2 && cellsIn(tablesIn(r)[1]).map((c) => c[2]).join('|') === '░░░░░░░░░░ 0%|░░░░░░░░░░ 0%|██████████ 100%||██████████ 100%||' && /milestones not read: W1\.4's Done, "half of it".*W1\.6's Done, "12\/27\/2026".*W1\.7's Done, "seen/.test(r.stderr) && !/W1\.[1235]'s/.test(r.stderr)); }
{ const r = show(`# Plan\n\n${ROWS}\n### W2\n\n### W1\n\n| No. | Milestone | Done |\n|---|---|---|\n| W1.2 | A step | |\n| W1.2.1 | A part | |\n| W1.2.1.1 | A part of it | done |\n| W1.2.1.2 | Another | half |\n| W1.3 | Last | |\n`), { tableIn } = await import('../claude-hooks/progress.mjs');
  tried('a milestone four levels down is drawn under its own, whose bar it moves', r, () => cellsIn(tablesIn(r)[1]).map((c) => c.slice(0, 3).join('|')).join('\n') === 'W1.2 A step|0/1|░░░░░░░░░░ 0%\n└ W1.2.1 A part|1/2|█████░░░░░ 50%\n└ W1.2.1.1 A part of it|1/1|██████████ 100%\n└ W1.2.1.2 Another||\nW1.3 Last|0/1|░░░░░░░░░░ 0%');
  tried('a row with no bar is not read back as the end of the one above', r, () => tableIn(r.stdout).some((x) => x.item === '└ W1.2.1.1 A part of it') && !tableIn(r.stdout).some((x) => /Another/.test(x.item))); }
for (const at of ['**Source:** ', '- Source: ', '**Source**: ']) { const r = show(`# Plan\n${at}~/x/plans/wide/plan.md\n\n${ROWS}`); tried(`a Source line written "${at.trim()}" is read`, r, () => cellsIn(tablesIn(r)[1]).length === 6); }
{ const r = show('# Plan\n\n## Progress\n- one | 40% |\n- two soon\n'); tried('a line it cannot read is named, exit 2', r, () => r.status === 2 && /│ one /.test(r.stdout) && /two soon/.test(r.stderr)); }
{ const r = show('# Plan\n\n## Progress\n- W0, 6 of 6: Ready | 100% | the exit check\n- W1, 6 of 7: Next | 85% | its exit check\n- W2, 2 of 2: Old | 100% | done 2026-12-28\n- W3, 1 of 1: Odd | 100% | nothing but the person\n- W4, 1 of 1: Late | 100% | Done once 5b50e404 lands\n- W5, 1 of 1: Timed | 100% | done 06:24\n- W6, 1 of 1: Comma | 100% | done, once it lands\n- W7, 1 of 1: Bare | 100% | done 5b50e404 lands\n');
  tried('a row at 100% that still waits on something is named, exit 2, and never drawn full', r, () => r.status === 2 && !/W0/.test(r.stdout) && /W0, 6 of 6: Ready .*still waiting.*W3, 1 of 1: Odd .*still waiting.*W4, 1 of 1: Late .*still waiting.*W6, 1 of 1: Comma .*still waiting.*W7, 1 of 1: Bare .*still waiting/s.test(r.stderr) && /W1 Next/.test(r.stdout) && /W2 Old/.test(r.stdout) && !/W2|W5/.test(r.stderr) && /W5 Timed/.test(r.stdout)); }
{ const r = show(`# Plan\n\n${ROWS}\n### W1\n\n| No. | Milestone | Done |\n|---|---|---|\n| W1.1 | A step | 3 of 0 |\n`); tried('a count of none has no bar, and is named', r, () => r.status === 2 && cellsIn(tablesIn(r)[1])[0].join('|') === 'W1.1 A step|3/0||' && /W1\.1's Done, "3 of 0"/.test(r.stderr)); }
// (a real plan's rows, as written: long cells, code, a filled Done and an empty one; report d1415d66)
{ const r = show('# Plan\n\n## Progress\n- W0, 1 of 2: Ready | 50% | W0.7\'s exit check\n\n## The phases\n\n### W0\n\n| No. | Milestone | Finished when | Waits on | Done |\n|---|---|---|---|---|\n| W0.1 | Run this plan\'s check; write W0\'s card, its closing hour first | `check.py` and its `--self-test` exit 0 | at once | 2026-12-27: check.py "plans/wow: ok", --self-test "every planted fault was refused"; --card W0 refuses only review and lead |\n| W0.7 | Exit check: `bin/status --exit S26` passes, logged in the session plan; then `bin/status --checkout S26` | both exit 0 | W0.6; another land (report 5b50e404) | |\n');
  tried('a filled Done reads 1/1 and an empty one 0/1', r, () => r.status === 0 && cellsIn(tablesIn(r)[1]).map((c) => c.slice(0, 3).join('|')).join('\n') === "W0.1 Run this plan's check|1/1|██████████ 100%\nW0.7 Exit check|0/1|░░░░░░░░░░ 0%"); }
// (a staged plan shows its stages alone, report 5a6fcba7: the rows are the ones the person was shown on 29 December 2026)
{ const STAGES = '| Stage | Goal | Measure | Exit |\n|---|---|---|---|\n| S8 W1 The way | a | m | `true` |\n| S9 | b | m | `true` |\n\n', of = (rows) => show(`# Plan\n\n${STAGES}## Progress\n${rows}\n`);
  const task = of('- W1, 0 of 2: The way | 0% |\n- Tests on main | 0% | someone\n- M2, 0 of 1: button | 0% | x'), bare = of('- W1: The way | 0% |'), turned = of('- S9, 0 of 1: Last | 0% |\n- W1, 0 of 2: The way | 0% |'), good = of('- W1, 0 of 2: The way | 0% |\n- S9, 0 of 1: Last | 0% |');
  tried('a task, or an id no stage has, among a staged plan\'s rows is named, exit 2, and not drawn', task, () => task.status === 2 && /Tests on main \(no stage/.test(task.stderr) && /M2 button \(no stage|M2, 0 of 1: button \(no stage/.test(task.stderr) && !/Tests|M2/.test(task.stdout) && /W1 The way/.test(task.stdout));
  tried('a stage with no count is named', bare, () => bare.status === 2 && /\(no count/.test(bare.stderr));
  tried('stages out of the table\'s order are named', turned, () => turned.status === 2 && /\(out of the stage table's order\)/.test(turned.stderr));
  const twice = of('- W1, 0 of 2: The way | 0% |\n- S8, 1 of 2: tests on main | 50% |\n- S9, 0 of 1: Last | 0% |');
  tried('a stage\'s second row is named', twice, () => twice.status === 2 && /tests on main \(a second row of one stage\)/.test(twice.stderr));
  const later = show(`# Plan\n\n${STAGES.replace('S9 |', 'S9 W3 after W1 |')}## Progress\n- W1, 0 of 2: The way | 0% |\n- W3, 0 of 1: Last | 0% |\n`);
  tried('a phase a later stage\'s cell also names stays its own stage\'s', later, () => later.status === 0 && cellsIn(tablesIn(later)[0]).length === 2);
  const bold = show(`# Plan\n\n${STAGES.replace('S9 |', 'S9 after S8 is done |')}## Progress\n- **S8**, 0 of 2: The way | 0% |\n- **S9, 0 of 1: Last** | 0% |\n`);
  tried('an id, or a whole item, in bold is read, and a cell that names another stage moves none', bold, () => bold.status === 0 && cellsIn(tablesIn(bold)[0]).length === 2);
  tried('stages by either id, counted and in order, are drawn', good, () => good.status === 0 && cellsIn(tablesIn(good)[0]).length === 2);
  const m = show(`# Plan\n\n${ROWS}\n${M.replace('| W1.2 |', '| Tests |')}`); tried('a task among the milestones is named', m, () => m.status === 2 && /\| Tests \|.*\(no milestone's id\)/.test(m.stderr)); }
{ const r = show('# Plan\n'); tried('a plan with no rows is refused with the shape to write', r, () => r.status === 2 && r.stdout === '' && /no rows under "## Progress"; write each as/.test(r.stderr)); }
// what the hooks read back from a session's reply (claude-hooks/progress.mjs tableIn)
{ const { tableIn, progressOf } = await import('../claude-hooks/progress.mjs'), text = `# Plan\n\n${ROWS.replace('The way to main', LONG)}\n${M}`, r = show(text), rows = tableIn(r.stdout), bare = (s) => s.replace(/\s/g, '');
  tried('both tables are read back from a reply, each phase by its whole name', r, () => progressOf(text).rows.every((p) => rows.some((x) => bare(x.item) === bare(p.item) && x.pct === p.pct))); }

{ const { tableIn } = await import('../claude-hooks/progress.mjs'), r = show('# Plan\n\n## The phases\n\n### W1\n\n| No. | Milestone | Waits on | Done |\n|---|---|---|---|\n| W1.1 | Read a \\| b │ c | x\ty\u0007z | 1 of 2 |\n\n## Progress\n- W1: a │ b\tc | 50% | d\u001be |\n');
  tried('a "|" inside a cell is no column when the table is read back, and a "│" is drawn as one', r, () => tableIn(r.stdout).map((x) => `${x.item} ${x.pct}`).join() === 'W1: a | b c 50,W1.1 Read a | b | c 50' && cellsIn(tablesIn(r)[1])[0][0] === 'W1.1 Read a | b | c');
  tried('a tab or another control character in a cell is drawn as a space', r, () => !/[^\P{Cc}\n]/u.test(r.stdout) && even(tablesIn(r).flat()) && /x y z/.test(r.stdout));
  tried('a markdown table is still read by its own border', r, () => tableIn('| Phase | Done | Progress | Waits on |\n|---|---|---|---|\n| W1 a \\| b | 1/2 | 50% | |')[0].item === 'W1 a | b'); }

fs.rmSync(tmp, { recursive: true, force: true });
passed();
