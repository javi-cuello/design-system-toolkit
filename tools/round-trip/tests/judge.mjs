/* The round trip's one comparison (README.md, Milestone 1): every answer of expected.json held exactly against one
   reading, and each tie against its variable or custom property (the round trip's plan: values are compared, not pictures). m1-button.mjs and test-judge.mjs both use it.
   Written by the test's hand; the builder meets it and never edits it (the round trip's plan: whoever builds does not judge).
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

/* Alignment, named by the test from the CSS and Figma documents, never taken from the tool's table (README.md).
   CSS (Flexbox 1, Box Alignment 3): justify-content on the main axis, align-items on the cross axis.
   Figma (Plugin API): primaryAxisAlignItems on the main axis, counterAxisAlignItems on the counter axis; "stretch" is
   counter MIN with every part that has no size of its own set to FILL on the counter axis.
   A.align is "<horizontal>, <vertical>": a column's main axis is vertical, so its two places swap before they are
   written (the guard against a column that swaps the axes). */
export const ALIGN = {
  css: { 'flex-start': 'start', start: 'start', normal: 'start', center: 'center', 'flex-end': 'end', end: 'end', 'space-between': 'space-between', baseline: 'baseline', stretch: 'stretch' },
  figma: { MIN: 'start', CENTER: 'center', MAX: 'end', SPACE_BETWEEN: 'space-between', BASELINE: 'baseline' },
  column: { css: ['column', 'column-reverse'], figma: ['VERTICAL'] },
  /* What the parts change on the main axis (translate-not-measure.md §3): `margin: auto` between exactly two parts is
     space between, the word remembered in the contract; among three or more it is named, not mapped; space between
     with a growing part is start. */
  parts: { 'margin: auto between two parts': 'space-between', 'space-between with a growing part': 'start' },
};
/* A row or column's "<horizontal>, <vertical>" from its CSS by ALIGN alone, self-contained so a page can run it from its
   source. s: { flexDirection, justifyContent, alignItems, parts: [{ marginStart, marginEnd, grow }] }, the parts in order,
   their main-axis margins as computed values ('auto' kept as the word). */
export function cssAlign(ALIGN, s) {
  const vertical = ALIGN.column.css.includes(s.flexDirection);
  const parts = s.parts || [];
  let main = ALIGN.css[s.justifyContent] ?? `unmapped ${s.justifyContent}`;
  const cross = ALIGN.css[s.alignItems] ?? `unmapped ${s.alignItems}`;
  if (parts.some((p, i) => (i > 0 && p.marginStart === 'auto') || (i < parts.length - 1 && p.marginEnd === 'auto'))) {
    main = parts.length === 2 ? ALIGN.parts['margin: auto between two parts'] : `unmapped margin: auto among ${parts.length} parts`;
  }
  else if (main === 'space-between' && parts.some((p) => Number(p.grow) > 0)) main = ALIGN.parts['space-between with a growing part'];
  return vertical ? `${cross}, ${main}` : `${main}, ${cross}`;
}
/* A Figma layer's mode for one collection (REFERENCE.md, Dark mode): read from the layer's own resolvedVariableModes,
   never by climbing to the layers above by hand; its explicitVariableModes says whether the layer itself set it.
   layer: { resolvedVariableModes, explicitVariableModes }; names: { <mode id>: <mode name> }.
   → { mode, said } judged as `mode`, or { unread } when no mode could be read. A mode nobody set is judged as the
   one Figma resolves to, so a dark run that forgot to set dark is read, and judged, as light. */
export function figmaMode(layer, collection, names) {
  const id = layer?.resolvedVariableModes?.[collection];
  if (!id) return { unread: `not read: resolvedVariableModes holds no mode for ${collection}` };
  const mode = names[id] ?? id;
  return { mode, said: collection in (layer.explicitVariableModes || {}) ? `set to ${mode}` : `not set, Figma resolves to ${mode}` };
}
function alignOf(side, main, cross, vertical) {
  const m = ALIGN[side][main] ?? `unmapped ${main}`, c = ALIGN[side][cross] ?? `unmapped ${cross}`;
  return vertical ? `${c}, ${m}` : `${m}, ${c}`;
}

/* Two words the same, without case or outer space. */
export const sameWord = (a, b) => [a, b].map((s) => String(s).trim().toLowerCase()).reduce((x, y) => x === y);
/* Exactly: numbers as numbers, words without case or outer space; a hugging box by its px where the answer gives one.
   A placed icon (name, contract, import) holds when the reading gives a contract or an import and every field it gives
   is the answer's: Figma reads the contract of the instance's main component (the set drawn.json names for it), code
   the resolved import; a name alone links nothing. */
function same(want, got) {
  if (want.value && typeof want.value === 'object') {
    if (!got || typeof got !== 'object' || !(got.contract || got.import)) return false;
    return Object.entries(got).every(([k, v]) => sameWord(want.value[k], v));
  }
  if (want.value === 'hug' && want.px !== undefined) return Number(got) === want.px;
  if (typeof want.value === 'number') return got !== '' && got !== null && Number(got) === want.value;
  if (typeof want.value === 'boolean') return got === want.value;
  return sameWord(want.value, got);
}

export function judge(expected, reading, ties = {}, { leg = 'leg', skip } = {}) {
  const faults = [], unchecked = [];
  for (const c of expected.cases) for (const [mode, answers] of Object.entries(c.values)) for (const [key, want] of Object.entries(answers)) {
    const at = `${c.name} · ${mode} · ${key}`;
    const why = skip?.(key, want, c, mode);
    if (why) { unchecked.push(`${at}: ${why}`); continue; }
    const got = reading?.[c.name]?.[mode]?.[key];
    if (!got) { faults.push(`${at}: missing, the ${leg} gave no reading of this fact`); continue; }
    if (got.unread) { unchecked.push(`${at}: ${got.unread}`); continue; }
    if (!same(want, got.value)) faults.push(`${at}: wrong value, ${JSON.stringify(got.value)} where the answer is ${JSON.stringify(want.value)}`);
    const token = tokenOf(want);
    if (token) {
      const tie = ties[token];
      if (!tie) faults.push(`${at}: no tie for ${token}, the made tokens name none`);
      else if (!got.tie) faults.push(`${at}: dropped tie, the field follows no ${tie} (${token})${got.declared ? `; declared: ${got.declared}` : ''}`);
      else if (got.tie !== tie) faults.push(`${at}: wrong tie, ${got.tie} where ${tie} (${token})`);
    } else if (got.tie) faults.push(`${at}: stray tie, ${got.tie} on a value the answer gives plain`);
    /* moved one at a time, a field follows its own token (and the one it points at) and no other */
    if (got.also?.length) faults.push(`${at}: follows another token too, ${got.also.join(', ')}`);
  }
  return { faults, unchecked };
}

/* A leg's one line: holds, fails: <why> or not checked: <why>. Anything not checked keeps it from holding (the round trip's plan: what is not compared is never right). */
export function verdict(name, { faults = [], unchecked = [] }) {
  if (faults.length) return { holds: false, line: `${name}: fails: ${faults[0]}${faults.length > 1 ? ` (and ${faults.length - 1} more)` : ''}`, detail: faults };
  if (unchecked.length) return { holds: false, line: `${name}: not checked: ${unchecked[0]}${unchecked.length > 1 ? ` (and ${unchecked.length - 1} more)` : ''}`, detail: unchecked };
  return { holds: true, line: `${name}: holds`, detail: [] };
}
