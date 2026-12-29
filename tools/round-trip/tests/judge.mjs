/* The round trip's one comparison (README.md, Milestone 1): every answer of expected.json held exactly against one
   reading, and each tie against its variable or custom property (rule 17). m1-button.mjs and test-judge.mjs both use it.
   Written by the test's hand; the builder meets it and never edits it (masterplan rule 10).
     reading: { "<case name>": { "<mode>": { "<key>": { value, tie?, unread? } } } }
       tie: the variable or custom property the field was seen to follow; unread: why it could not be read (not checked).
     ties: { "<token path>": "<variable or custom property>" }  (made.json's `tokens`, or Figma's variable names)
   → { faults: [line], unchecked: [line] }: both empty, it holds. */

/* A token's path where the answer follows one: `token`, or a `from` that is a dotted path. */
export function tokenOf(answer) {
  if (answer.token) return answer.token;
  const f = String(answer.from || '');
  return /^[a-z][\w-]*(\.[\w-]+)+$/i.test(f) ? f : null;
}

const word = (s) => String(s).trim().toLowerCase();
/* Exactly: numbers as numbers, words without case or outer space; a hugging box by its px where the answer gives one. */
export function same(want, got) {
  if (want.value === 'hug' && want.px !== undefined) return Number(got) === want.px;
  if (typeof want.value === 'number') return got !== '' && got !== null && Number(got) === want.value;
  if (typeof want.value === 'boolean') return got === want.value;
  return word(want.value) === word(got);
}

export function judge(expected, reading, ties = {}, { leg = 'leg', skip = () => false } = {}) {
  const faults = [], unchecked = [];
  for (const c of expected.cases) for (const [mode, answers] of Object.entries(c.values)) for (const [key, want] of Object.entries(answers)) {
    const at = `${c.name} · ${mode} · ${key}`;
    const why = skip(key, want, c, mode);
    if (why) { unchecked.push(`${at}: ${why}`); continue; }
    const got = reading?.[c.name]?.[mode]?.[key];
    if (!got) { faults.push(`${at}: missing, the ${leg} gave no reading of this fact`); continue; }
    if (got.unread) { unchecked.push(`${at}: ${got.unread}`); continue; }
    if (!same(want, got.value)) faults.push(`${at}: wrong value, ${JSON.stringify(got.value)} where the answer is ${JSON.stringify(want.value)}`);
    const token = tokenOf(want);
    if (token) {
      const tie = ties[token];
      if (!tie) faults.push(`${at}: no tie for ${token}, the made tokens name none`);
      else if (!got.tie) faults.push(`${at}: dropped tie, the field follows no ${tie} (${token})`);
      else if (got.tie !== tie) faults.push(`${at}: wrong tie, ${got.tie} where ${tie} (${token})`);
    } else if (got.tie) faults.push(`${at}: stray tie, ${got.tie} on a value the answer gives plain`);
  }
  return { faults, unchecked };
}

/* A leg's one line: holds, fails: <why> or not checked: <why>. Anything not checked keeps it from holding (rule 4). */
export function verdict(name, { faults = [], unchecked = [] }) {
  if (faults.length) return { holds: false, line: `${name}: fails: ${faults[0]}${faults.length > 1 ? ` (and ${faults.length - 1} more)` : ''}`, detail: faults };
  if (unchecked.length) return { holds: false, line: `${name}: not checked: ${unchecked[0]}${unchecked.length > 1 ? ` (and ${unchecked.length - 1} more)` : ''}`, detail: unchecked };
  return { holds: true, line: `${name}: holds`, detail: [] };
}
