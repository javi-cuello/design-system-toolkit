/* Selectors read as text: `split` a selector list into its selectors (or any CSS list at its commas), `weightOf` a complex
   selector's specificity, [ids, classes, types], as Selectors 4 §17 counts it: :where() none, :is() :not() :has() and an
   :nth-child()'s `of S` their most specific argument, a legacy pseudo-element (:before) a type's; `heavier` two of those
   compared. Runs in the page, handed in as source (textTypeSource, emptyRuleSource). Tested by test-from-code.mjs, and by
   test-lint.mjs where a sheet's hides are weighed. */
export function selectorsOf() {
  // (an escape's next character is the name's, and a comma inside an attribute's brackets its value's)
  const split = (t) => { const out = []; let depth = 0, at = 0; for (let i = 0; i < t.length; i++) { const ch = t[i]; if (ch === '\\') i++; else if (ch === '(' || ch === '[') depth++; else if (ch === ')' || ch === ']') depth--; else if (ch === ',' && !depth) { out.push(t.slice(at, i).trim()); at = i + 1; } } out.push(t.slice(at).trim()); return out; };
  const heavier = (x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
  const weightOf = (t) => {
    const out = [0, 0, 0], add = (x) => { for (let k = 0; k < 3; k++) out[k] += x[k]; };
    const most = (list) => split(list).map(weightOf).reduce((m, x) => heavier(x, m) > 0 ? x : m, [0, 0, 0]);
    const ident = (i) => { let j = i; while (j < t.length && /[\w\-\\]/.test(t[j]) || t.charCodeAt(j) > 127) j += t[j] === '\\' ? 2 : 1; return j; };
    const args = (i) => { let d = 0, j = i; for (; j < t.length; j++) { if (t[j] === '(') d++; else if (t[j] === ')' && --d === 0) break; } return [t.slice(i + 1, j), j + 1]; };
    for (let i = 0; i < t.length;) {
      const ch = t[i];
      if (ch === '#') { out[0]++; i = ident(i + 1); } else if (ch === '.') { out[1]++; i = ident(i + 1); }
      else if (ch === '[') { out[1]++; while (i < t.length && t[i] !== ']') i++; i++; }
      else if (ch === ':') {
        const el = t[i + 1] === ':', j = ident(i + (el ? 2 : 1)), name = t.slice(i + (el ? 2 : 1), j).toLowerCase();
        let arg = null; i = j; if (t[i] === '(') [arg, i] = args(i);
        if (el || ['before', 'after', 'first-line', 'first-letter'].includes(name)) out[2]++;
        else if (name === 'where') { /* none */ } else if (['is', 'not', 'has', 'matches', '-webkit-any'].includes(name)) add(most(arg));
        else { out[1]++; const of = /^(?:nth-child|nth-last-child)$/.test(name) && arg && /\sof\s/i.exec(arg); if (of) add(most(arg.slice(of.index + of[0].length))); }
      } else if (/[a-zA-Z_\-]/.test(ch) || t.charCodeAt(i) > 127) { out[2]++; i = ident(i); }
      else i++;
    }
    return out;
  };
  return { split, heavier, weightOf };
}

/** A stretch of text as spaces, its length kept, so what stands after it is found where it was. */
export const blank = (s) => ' '.repeat(s.length);
