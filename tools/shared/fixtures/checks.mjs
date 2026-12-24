// A suite's checks, counted. `ok` says each by its name, a false one with what it got, and goes on: the run then ends red.
// `passed` says, as the suite's last line, how many held; `counted` gives the numbers. One count a process, as a suite is one.
let n = 0, failed = 0;
export const ok = (name, cond, got) => {
  n++;
  if (!cond) { failed++; process.exitCode = 1; }
  console.log(cond ? `ok ${name}` : `FAIL ${name}${got === undefined ? '' : `: ${typeof got === 'string' ? got : JSON.stringify(got)}`}`);
};
export const counted = () => ({ n, failed });
export const passed = () => console.log(failed ? `${failed} of ${n} failed` : `${n}/${n} passed`);

// a value as JSON, held to the one wanted
export const same = (name, got, want) => ok(name, JSON.stringify(got) === JSON.stringify(want), got);
