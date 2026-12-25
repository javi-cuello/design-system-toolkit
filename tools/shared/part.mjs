/*
 * One of the parts a long suite runs in where several machines share the check: --part=<i>/<n>, i from 0 (bin/check's
 * SUITE_SHARES says how many). With none named, the whole suite.
 *
 *   const { mine } = parted();
 *   if (mine()) { …one block of cases… }
 *
 * mine() is asked once for each block, in the same order in every part, so never inside a block another call lets run:
 * each block is then in exactly one part, one added later too. A part no block falls to fails: it would read as green
 * (the process's own --part alone: an argv handed in, as a test hands one, adds nothing to the process's exit).
 */
export function parted(argv = process.argv) {
  const said = argv.find((a) => a.startsWith('--part')), [, i, n] = said ? /^--part=(\d+)\/(\d+)$/.exec(said) || [] : [0, 0, 1];
  if (!(+i < +n)) throw new Error(`${said}: --part=<i>/<n>, i from 0 and under n`);
  let asked = 0;
  if (said && argv === process.argv) process.on('exit', () => { if (asked <= +i) { console.error(`part ${i} of ${n} had nothing to run`); process.exitCode ||= 1; } });
  return { mine: () => asked++ % n === +i };
}
