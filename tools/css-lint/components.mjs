/*
 * tools/css-lint/components.mjs — what a component's own source can be judged on with no build and no browser: the gates
 * of code-standard's Web components and React sections. check.mjs runs them over a project's `markup`; each takes one
 * file's text and returns the 1-based lines at fault, comments blanked. They read text, not a syntax tree, so each is
 * kept to a shape that is wrong wherever it stands, and what it cannot see is said beside it.
 */
import { blankComments } from './lint.mjs';

const lineOf = (text, at) => text.slice(0, at).split('\n').length;
/* The text from an opening bracket to the one that closes it, strings and template literals stepped over. */
function balanced(text, open) {
  const close = { '{': '}', '(': ')' }[text[open]];
  let depth = 0, quote = null;
  for (let i = open; i < text.length; i++) {
    const ch = text[i];
    if (quote) { if (ch === '\\') i++; else if (ch === quote) quote = null; continue; }
    if (ch === '"' || ch === "'" || ch === '`') quote = ch;
    else if (ch === text[open]) depth++;
    else if (ch === close && --depth === 0) return text.slice(open, i + 1);
  }
  return text.slice(open);
}
/* Does a comment on the line, or the one above, say why? What a gate marks "unless said" asks here. */
function saidIn(source, text) {
  const written = source.split('\n'), code = text.split('\n');
  return (n) => [n, n - 1].some((k) => k > 0 && /\/\/|\/\*/.test(written[k - 1]) && written[k - 1].trimEnd() !== code[k - 1].trimEnd());
}
const elementClass = /\bclass\b[^{;]*\bextends\s+(?:HTML\w*Element|LitElement|ReactiveElement)\b/;

/* Does this file hold a custom element? */
export const definesElement = (source) => { const text = blankComments(source); return elementClass.test(text) || /\bcustomElements\s*\.\s*define\s*\(/.test(text); };

/* Code-standard rule 71: a second define of one name throws. A file that asks the registry first is guarded; Lit's
   decorator defines with no question, so it is a define too. */
export const unguardedDefine = (source) => {
  const text = blankComments(source);
  if (/\bcustomElements\s*\.\s*get\s*\(/.test(text)) return [];
  return [...text.matchAll(/\bcustomElements\s*\.\s*define\s*\(|@customElement\s*\(/g)].map((m) => lineOf(text, m.index));
};

/* Code-standard rule 72: the constructor of a custom element touches neither its attributes nor its children. Its
   shadow root is its own, and a function written there runs later. */
export const busyConstructor = (source) => {
  const text = blankComments(source), found = [];
  if (!elementClass.test(text)) return found;
  for (const m of text.matchAll(/\bconstructor\s*\([^)]*\)\s*\{/g)) {
    const from = m.index + m[0].length - 1, body = balanced(text, from);
    for (const t of body.matchAll(/\bthis\s*\.\s*(?:(?:get|set|has|remove|toggle)Attribute|append|appendChild|prepend|replaceChildren|insertAdjacent\w+|querySelector(?:All)?|closest)\s*\(|\bthis\s*\.\s*(?:innerHTML|textContent|className|children|childNodes|firstElementChild|parentElement|parentNode)\b|\bthis\s*\.\s*(?:classList|dataset|style)\s*\./g)) {
      const before = body.slice(0, t.index), arrow = before.lastIndexOf('=>');
      // (after an arrow whose body is still open here: that function runs later)
      if (arrow >= 0) { const tail = before.slice(arrow + 2), brace = tail.search(/\S/); if (tail[brace] === '{' ? balanced(body, arrow + 2 + brace).length > t.index - arrow - 2 - brace : !/[;\n]/.test(tail)) continue; }
      found.push(lineOf(text, from + t.index));
    }
  }
  return found;
};

/* Code-standard rule 73: a boolean attribute compared with, or written as, a word. An ARIA state, a `data-` hook and
   HTML's own attributes that take "true" or "false" are words by definition. */
// (enumerated by the HTML standard's attribute index: https://html.spec.whatwg.org/multipage/indices.html#attributes-3)
const WORDS = new Set(['contenteditable', 'draggable', 'spellcheck', 'writingsuggestions']);
export const booleanAsWord = (source) => {
  const text = blankComments(source);
  return [...text.matchAll(/\bgetAttribute\(\s*(['"])([\w-]+)\1\s*\)\s*[!=]==?\s*(['"])(?:true|false)\3|\bsetAttribute\(\s*(['"])([\w-]+)\4\s*,\s*(?:(['"])(?:true|false)\6|String\(\s*!)/g)]
    .filter((m) => { const name = (m[2] || m[5]).toLowerCase(); return !/^(aria|data)-/.test(name) && !WORDS.has(name); })
    .map((m) => lineOf(text, m.index));
};

/* Code-standard rule 74: what a component adds to the document or the window, it takes away. Read in a file holding a
   custom element or a React effect: a listener with no removal of its event, no `signal` and no `once`. A page's own
   script lives as long as the page and is not asked. */
export const leftListeners = (source) => {
  const text = blankComments(source), found = [];
  if (!elementClass.test(text) && !/\buse(?:Layout|Insertion)?Effect\s*\(/.test(text)) return found;
  for (const m of text.matchAll(/\b(document|window)\s*\.\s*addEventListener\s*\(/g)) {
    const call = balanced(text, m.index + m[0].length - 1), event = /^\(\s*([^,]+?)\s*,/.exec(call);
    if (!event || /\bsignal\b|\bonce\s*:\s*true/.test(call)) continue;
    const taken = [...text.matchAll(new RegExp(`\\b${m[1]}\\s*\\.\\s*removeEventListener\\s*\\(\\s*([^,]+?)\\s*,`, 'g'))].some((r) => r[1] === event[1]);
    if (!taken) found.push(lineOf(text, m.index));
  }
  return found;
};

/* Code-standard rule 75: an element's own event says whether it bubbles; both default to false, so an event sent with
   neither reaches only a listener on the element itself. */
export const silentEvents = (source) => {
  const text = blankComments(source), found = [];
  if (!elementClass.test(text)) return found;
  for (const m of text.matchAll(/\bnew\s+CustomEvent\s*(?:<[^>()]*>)?\s*\(/g)) {
    const call = balanced(text, m.index + m[0].length - 1);
    if (!/\bbubbles\b/.test(call) || (/\battachShadow\b|\bextends\s+LitElement\b/.test(text) && !/\bcomposed\b/.test(call))) found.push(lineOf(text, m.index));
  }
  return found;
};

/* Code-standard rule 76: one of React's own rules switched off with no reason: ESLint's own form, after two dashes, or
   a comment of its own on the line above. Comments are what is read here, so nothing is blanked. */
export const hooksLintOff = (source) => {
  const lines = source.split('\n');
  return lines.flatMap((l, i) => (/eslint-(?:disable|disable-line|disable-next-line)\b[^*\n]*\breact-hooks\//.test(l) && !/\s--\s*\S/.test(l)
    && !(i && /^\s*(?:\/\/|\/?\*|\{\/\*)/.test(lines[i - 1]) && !/eslint-/.test(lines[i - 1])) ? [i + 1] : []));
};
/* …and whether a package runs them at all: the plugin, or a config that carries it, in its manifest, and a script that
   calls the linter. Which rules its config turns on is the project's lint to say; this cannot see it. */
// (Next's config carries the plugin: https://nextjs.org/docs/app/api-reference/config/eslint)
const HOOKS_LINT = ['eslint-plugin-react-hooks', 'eslint-config-next'];
export const runsHooksLint = (manifest) => HOOKS_LINT.some((n) => ['dependencies', 'devDependencies'].some((k) => Object.hasOwn(manifest[k] || {}, n)))
  && Object.values(manifest.scripts || {}).some((c) => /\b(?:eslint|next lint)\b/.test(c));

/* Code-standard rule 77: a key made while rendering, or from the position in the list with no comment saying the list
   never reorders. */
export const keyFromPosition = (source) => {
  const text = blankComments(source), said = saidIn(source, text), found = [];
  for (const m of text.matchAll(/\bkey=\{/g)) {
    const value = balanced(text, m.index + 4).slice(1, -1).trim();
    if (/\bMath\.random\(|\bcrypto\.randomUUID\(|\bDate\.now\(/.test(value)) { found.push(lineOf(text, m.index)); continue; }
    const bare = /^(?:String\(\s*)?([A-Za-z_$][\w$]*)\)?$/.exec(value);
    // (the nearest callback above that names it: its second parameter is the position)
    if (bare && [...text.slice(0, m.index).matchAll(/\.(?:map|flatMap)\s*\(\s*\(([^()]*)\)\s*=>/g)].some((c) => (c[1].replace(/\{[^}]*\}|\[[^\]]*\]/g, '_').split(',')[1] || '').trim().replace(/\s*:.*$/, '') === bare[1]) && !said(lineOf(text, m.index))) found.push(lineOf(text, m.index));
  }
  return found;
};

/* Code-standard rule 78: a native control given `value` or `checked` with nothing that can change it, or both the
   controlled and the uncontrolled one. A spread may carry the handler, so it is not judged. */
export const stuckControls = (source) => {
  const text = blankComments(source), found = [];
  for (const m of text.matchAll(/<(input|select|textarea)\b/g)) {
    let depth = 0, end = m.index;
    for (; end < text.length; end++) { const ch = text[end]; if (ch === '{') depth++; else if (ch === '}') depth--; else if (ch === '>' && !depth) break; }
    const tag = text.slice(m.index, end), flat = tag.replace(/=\{/g, (x) => `\0${x}`);
    const has = (name) => new RegExp(`\\s${name}(?=[\\s=/\\0]|$)`).test(flat);
    if (/\{\s*\.\.\./.test(tag)) continue;
    const both = (has('value') && has('defaultValue')) || (has('checked') && has('defaultChecked'));
    // (a radio, a checkbox and a button carry a `value` that is never typed)
    const fixed = /\stype=(?:["']|\{\s*["'])(?:radio|checkbox|hidden|submit|button|reset)/.test(tag);
    const held = /\s(?:value|checked)=\{/.test(tag) && (has('checked') || !fixed);
    if (both || (held && !has('onChange') && !has('onInput') && !has('readOnly') && !has('disabled'))) found.push(lineOf(text, m.index));
  }
  return found;
};

/* Code-standard rule 79: markup made from a value: anything but one fixed string written as HTML, or React's raw-HTML
   prop, with no comment on its line or the one above saying why the value is safe. A tag that escapes what it is given
   (`html`) is no raw template. */
export const rawMarkup = (source) => {
  const text = blankComments(source), said = saidIn(source, text), found = [];
  const at = (i) => { const n = lineOf(text, i); if (!said(n)) found.push(n); };
  for (const m of text.matchAll(/\bdangerouslySetInnerHTML\b\s*[=:]/g)) at(m.index);
  for (const m of text.matchAll(/\.(?:innerHTML|outerHTML)\s*\+?=(?!=)\s*|\.insertAdjacentHTML\s*\(\s*[^,]+,\s*/g)) {
    const rest = text.slice(m.index + m[0].length);
    const fixed = rest.match(/^(?:'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\$]|\\.|\$(?!\{))*`)/);
    const joined = fixed && /^\s*\+/.test(rest.slice(fixed[0].length));
    if ((!fixed || joined) && !/^html\s*`/.test(rest)) at(m.index);
  }
  return found.sort((a, b) => a - b);
};

/* Code-standard rule 80: motion in a project's sheets, read together, that nowhere ask whether the reader wants less of it. */
export const motionUnasked = (css) => {
  const text = blankComments(css, { line: false });
  return /(?:^|[\s;{])(?:transition|animation)(?:-duration)?\s*:(?!\s*(?:none|0s|inherit|initial|unset)\b)/.test(text) && !/prefers-reduced-motion/.test(text);
};
