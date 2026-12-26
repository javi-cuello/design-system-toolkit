/*
 * tools/css-lint/components.mjs — what a component's own source can be judged on with no build and no browser: the gates
 * of code-standard's Web components and React sections, read off the file's syntax tree (tools/shared/scopes.mjs), so a
 * fault is one however it is spelled. check.mjs runs them over a project's `markup`.
 *
 *   readScript(source, file) → { defines, judge(names) }     throws where the file cannot be parsed
 *     defines       the class names it hands to customElements.define
 *     judge(names)  → { elements, jsx, faults }: does it hold a custom element, does it hold JSX, and the 1-based lines at
 *                   fault under each rule's number (71 to 79). names: the class names any file of the project defines.
 *   runsHooksLint(manifests) → do these package.json files, read together, run React's own lint?
 *
 * A name is followed to its value inside one file, never across an import, and a value that cannot be followed is not
 * called a fault, except where the rule asks for a proof of safety (79). What else each cannot see is said beside it.
 */
import { scopesOf } from '../shared/scopes.mjs';
import { isAttribute, isBoolean, takes } from '../shared/web-names.mjs';

const FUNCTIONS = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression', 'ClassMethod', 'ClassPrivateMethod', 'ObjectMethod']);
const WRAPPED = new Set(['TSAsExpression', 'TSSatisfiesExpression', 'TSNonNullExpression', 'TSTypeAssertion', 'ParenthesizedExpression']);
const isClass = (n) => n?.type === 'ClassDeclaration' || n?.type === 'ClassExpression';
const lineOf = (n) => n.loc.start.line;
const unwrap = (n) => { while (n && WRAPPED.has(n.type)) n = n.expression; return n; };
const isCall = (n) => n?.type === 'CallExpression' || n?.type === 'OptionalCallExpression';
const extensionOf = (file) => /\.([^.]+)$/.exec(file)?.[1] || '';
const pluginsOf = (file) => ({ ts: ['typescript'], mts: ['typescript'], cts: ['typescript'], tsx: ['typescript', 'jsx'] }[extensionOf(file)] || ['jsx']).concat('decorators', 'decoratorAutoAccessors');

// what an element's own attributes and children are reached by, from inside it
const REACHES = new Set(['getAttribute', 'getAttributeNames', 'getAttributeNode', 'setAttribute', 'hasAttribute', 'hasAttributes', 'removeAttribute', 'toggleAttribute',
  'append', 'appendChild', 'prepend', 'insertBefore', 'replaceChildren', 'replaceChild', 'removeChild', 'insertAdjacentHTML', 'insertAdjacentElement', 'insertAdjacentText', 'setHTMLUnsafe',
  'querySelector', 'querySelectorAll', 'getElementsByTagName', 'getElementsByClassName', 'closest', 'matches',
  'innerHTML', 'outerHTML', 'textContent', 'innerText', 'children', 'childNodes', 'childElementCount', 'firstChild', 'lastChild', 'firstElementChild', 'lastElementChild', 'parentNode', 'parentElement',
  'attributes', 'className', 'classList', 'dataset', 'style', 'id', 'hidden', 'tabIndex', 'title', 'lang', 'dir', 'slot', 'role', 'inert']);
const reaches = (name) => REACHES.has(name) || /^aria[A-Z]/.test(name || '');
// the ones a base class commonly declares as properties of its own: under a base this file does not show, none is judged
// our words (className, id, hidden, tabIndex, title, lang, dir, slot, role, inert, style, aria): those of REACHES a component's base may own, a judgement, not HTML's list
const REFLECTED = /^(?:className|id|hidden|tabIndex|title|lang|dir|slot|role|inert|style|aria[A-Z]\w*)$/;
// the bases whose own members are known: the platform's and Lit's
const BASES = /^(?:HTML\w*Element|LitElement|ReactiveElement)$/;
const RUNS_NOW = new Set(['forEach', 'map', 'flatMap', 'filter', 'some', 'every', 'find', 'findIndex', 'reduce', 'from', 'sort']);

// what may hold the word "true" or "false": every attribute of HTML's own that is no boolean (an option's `value`, `draggable`),
// and SVG's four, https://github.com/wooorm/property-information/blob/main/lib/svg.js
const WORDS = new Set(['autoreverse', 'externalresourcesrequired', 'focusable', 'preservealpha']);
const isWord = (name) => { const n = name?.toLowerCase(); return !n || /^(?:aria|data)-/.test(n) || WORDS.has(n) || (isAttribute(n) && !isBoolean(n)); };

// the input types whose `value` nobody types, so React asks for no handler:
// https://github.com/facebook/react/blob/main/packages/react-dom-bindings/src/shared/ReactControlledValuePropTypes.js
const UNTYPED = new Set(['button', 'checkbox', 'image', 'hidden', 'radio', 'reset', 'submit']);

export function readScript(source, file = 'x.tsx') {
  const { all, up, kids, find, comments } = scopesOf(source, pluginsOf(file)), lines = source.split('\n');
  const textOf = (n) => source.slice(n.start, n.end);
  const above = (n, is) => { for (let a = up.get(n); a; a = up.get(a)) if (is(a)) return a; return null; };
  const within = (n, root) => n === root || above(n, (a) => a === root) !== null;

  /* The node a value was written as: a name followed to what it was given, where nothing is assigned to it after. */
  function value(n, deep = 0) {
    n = unwrap(n);
    if (n?.type !== 'Identifier' || deep > 8) return n;
    const f = find(n);
    return f && !f.written && f.value?.loc ? value(f.value, deep + 1) : n;
  }
  const word = (n) => { const v = value(n); return v?.type === 'StringLiteral' ? v.value : v?.type === 'TemplateLiteral' && !v.expressions.length ? v.quasis[0].value.cooked : null; };
  const keyOf = (n) => word(n) ?? textOf(unwrap(n));
  // a function handed over that runs before the call ends: a list's own method (a `map` imported by its bare name may run later)
  const runsNow = (n, f) => isCall(n) && (unwrap(n.callee) === f || (unwrap(n.callee).type !== 'Identifier' && RUNS_NOW.has(calleeName(n)) && n.arguments.some((a) => value(a) === f)));
  const nameOf = (key, computed) => (computed ? word(key) : key.type === 'PrivateName' ? `#${key.id.name}` : key.name ?? key.value ?? null);
  const member = (n) => { n = unwrap(n); return n?.type === 'MemberExpression' || n?.type === 'OptionalMemberExpression' ? { of: n.object, name: nameOf(n.property, n.computed) } : null; };
  const calledOn = (n, name) => { const m = isCall(n) && member(n.callee); return m && m.name === name ? m : null; };
  const calleeName = (n) => { const c = unwrap(n.callee); return c.type === 'Identifier' ? c.name : member(c)?.name; };
  const propOf = (o, name) => o.properties.find((p) => p.type !== 'SpreadElement' && nameOf(p.key, p.computed) === name);
  const isNothing = (n) => n?.type === 'NullLiteral' || (n?.type === 'Identifier' && n.name === 'undefined');
  const isThis = (n) => value(n)?.type === 'ThisExpression';

  /* The page's own long-lived targets, by whichever name they are reached: 'document', 'window', 'document.body', or null. */
  function page(n) {
    const v = value(n), m = member(v);
    if (v?.type === 'Identifier') return find(v) ? null : { document: 'document', window: 'window', globalThis: 'window', self: 'window' }[v.name] || null;
    if (!m) return null;
    if (m.name === 'ownerDocument') return 'document';
    if (m.name === 'defaultView') return 'window';
    const of = page(m.of);
    return of === 'window' && m.name === 'document' ? 'document' : of === 'document' && ['body', 'documentElement', 'head'].includes(m.name) ? `document.${m.name}` : null;
  }
  const isRegistry = (n) => { const v = value(n); return (v?.type === 'Identifier' && v.name === 'customElements' && !find(v)) || (member(v)?.name === 'customElements' && page(member(v).of) === 'window'); };
  const registry = (name) => all.filter((n) => { const m = calledOn(n, name); return m && isRegistry(m.of); });

  // which classes are custom elements
  const defined = registry('define').filter((n) => n.arguments.length > 1), handed = new Set(), defines = new Set();
  for (const n of defined) {
    const to = value(n.arguments[1]), c = to.type === 'ThisExpression' ? above(n, isClass) : to;
    if (isClass(c)) handed.add(c); else if (c.type === 'Identifier') defines.add(c.name);
  }
  const ownName = (c) => c.id?.name || (up.get(c)?.type === 'VariableDeclarator' ? up.get(c).id.name : undefined);
  for (const c of handed) if (ownName(c)) defines.add(ownName(c));
  const byDecorator = all.filter((n) => n.type === 'Decorator' && isCall(n.expression) && calleeName(n.expression) === 'customElement');
  function judge(names = defines) {
    const mixed = new Set();
    const isBase = (n, seen) => {
      const v = value(n);
      if (isClass(v)) return isElement(v, seen);
      if (v?.type === 'Identifier') return BASES.test(v.name) || names.has(v.name);
      // (a mixin: what it is given is an element, so what it returns is one)
      return isCall(v) && v.arguments.some((a) => isBase(a, seen));
    };
    const isElement = (c, seen = new Set()) => !seen.has(c) && Boolean(seen.add(c)) && (handed.has(c) || mixed.has(c) || names.has(ownName(c)) || byDecorator.some((d) => up.get(d) === c) || Boolean(c.superClass && isBase(c.superClass, seen)));
    const classes = all.filter(isClass);
    for (const n of all) if (isCall(n) && n.arguments.some((a) => isBase(a, new Set()))) { const made = value(n.callee); if (FUNCTIONS.has(made?.type)) for (const c of classes) if (within(c, made)) mixed.add(c); }
    const elements = classes.filter((c) => isElement(c)), jsx = all.some((n) => n.type === 'JSXElement' || n.type === 'JSXFragment');
    const elementOf = (n) => above(n, (a) => elements.includes(a));
    const at = (found) => [...new Set(found.map((n) => (typeof n === 'number' ? n : lineOf(n))))].sort((a, b) => a - b);
    return { elements: elements.length > 0 || defined.length > 0, jsx, faults: {
      71: at(unguarded()), 72: at(elements.flatMap(busy)), 73: at(wordsForBooleans()), 74: at(leftListeners(elementOf)), 75: at(silentEvents(elementOf, isBase)),
      76: at(lintOff(jsx)), 77: at(positionKeys()), 78: at(stuckControls()), 79: at(rawMarkup()) } };
  }

  /* Code-standard rule 71: a second define of one name throws, so each asks the registry for that name first. Lit's
     decorator defines with no question. */
  const asked = new Set(registry('get').filter((n) => n.arguments.length).map((n) => keyOf(n.arguments[0])));
  const unguarded = () => [...defined.filter((n) => !asked.has(keyOf(n.arguments[0]))), ...byDecorator];

  /* Code-standard rule 72: what runs while the element is made, its constructor and its fields, touches neither its
     attributes nor its children. A function written there runs later, unless it is called on the spot; one of the
     class's own methods, getters or setters runs when it is used there, and the fault is named at that use. */
  function busy(c) {
    const own = new Map(c.body.body.filter((m) => m.key && !m.static).map((m) => [`${m.kind === 'get' || m.kind === 'set' ? m.kind : 'is'} ${nameOf(m.key, m.computed)}`, m]));
    // the classes it is made of: itself, its bases, and what a mixin wraps round them; null for one this file does not show
    const madeOf = (n, seen = new Set()) => {
      const v = value(n);
      if (!v || seen.has(v)) return [];
      seen.add(v);
      if (isClass(v)) return [v, ...madeOf(v.superClass, seen)];
      if (!isCall(v)) return v.type === 'Identifier' && BASES.test(v.name) ? [] : [null];
      const mixin = value(v.callee);
      return [...(FUNCTIONS.has(mixin?.type) ? all.filter((k) => isClass(k) && within(k, mixin)) : [null]), ...v.arguments.flatMap((b) => madeOf(b, seen))];
    };
    // (Lit's `static properties`, an object or a getter that returns one, declares each of its names as the class's own)
    const declares = (k) => {
      const listed = k.body.body.filter((m) => m.static && m.key && nameOf(m.key, m.computed) === 'properties').flatMap((m) => (m.value ? [value(m.value)] : (m.body?.body || []).filter((r) => r.type === 'ReturnStatement').map((r) => value(r.argument))));
      return [...k.body.body.filter((m) => m.key && !m.static), ...listed.flatMap((o) => (o?.properties || []).filter((p) => p.key))].map((m) => nameOf(m.key, m.computed));
    };
    const parts = madeOf(c), declared = new Set(parts.filter(Boolean).flatMap(declares)), unseen = parts.includes(null);
    const hit = (name) => reaches(name) && !declared.has(name) && !(unseen && REFLECTED.test(name));
    const now = (f) => runsNow(up.get(f), f);
    // what a use runs of the class's own: a method called, a getter read, a setter given a value; a generator called runs nothing yet
    const runs = (n, name) => {
      const p = up.get(n), called = isCall(p) && unwrap(p.callee) === n, given = p.type === 'AssignmentExpression' && p.left === n;
      const m = own.get(`${given ? 'set' : 'get'} ${name}`) || (called && own.get(`is ${name}`)), f = m && (m.value ? value(m.value) : m);
      return FUNCTIONS.has(f?.type) && !f.generator ? f : null;
    };
    /* Code past an `await` may run later, and code past a word on the element being in the page (or Lit's `hasUpdated`)
       may hang on it: the rest of the function is not judged, whatever the answer or the branch. What that leaves out is
       a miss, `if (!this.isConnected)` before a fault among them. A word said inside a function handed over, not called
       here, is not heard: a fault behind it is named. A question asked of the class's own field, or of what a function
       was handed, holds the same way: `if (this.ready)` may be false while the element is made, and what it was given is
       not followed, so a fault behind a field that is always true is a miss. */
    const LIVE = new Set(['isConnected', 'hasUpdated']);
    // (asked for, not given a value)
    const live = (n) => {
      const p = up.get(n), name = n.type === 'Identifier' ? !(p.property === n && !p.computed) && n.name : member(n)?.name;
      return LIVE.has(name) && !(p.type === 'AssignmentExpression' && p.left === n);
    };
    // (the shadow root is the platform's: a new element has none, so a question about it hangs on nothing)
    const field = (n) => {
      const m = member(n);
      return m ? Boolean(m.name) && isThis(m.of) && m.name !== 'shadowRoot' && !hit(m.name) && !runs(n, m.name) : n.type === 'Identifier' && find(n)?.value?.type === 'Handed';
    };
    const saying = (is) => {
      const said = (n, seen) => {
        if (!n || seen.has(n) || isClass(n)) return false;
        seen.add(n);
        return is(n) || said(names(n), seen) || kids(n).some((k) => said(k, seen));
      };
      const heard = new Map();
      return (n) => { if (n && !heard.has(n)) heard.set(n, said(n, new Set())); return Boolean(n) && heard.get(n); };
    };
    // what a name stands for: its value, a function only where it is called, or the class's own function it runs
    const names = (n) => {
      const m = member(n);
      if (m?.name && isThis(m.of)) return runs(n, m.name);
      const v = n.type === 'Identifier' ? value(n) : null, p = up.get(n);
      return v && v !== n && (!FUNCTIONS.has(v.type) || (isCall(p) && unwrap(p.callee) === n)) ? v : null;
    };
    const hears = saying(live), hangs = saying(field), waits = all.filter((n) => n.type === 'AwaitExpression');
    // what each asks before the rest of it runs
    const ASKS = { IfStatement: 'test', SwitchStatement: 'discriminant', WhileStatement: 'test', DoWhileStatement: 'test', ForStatement: 'test', ConditionalExpression: 'test', LogicalExpression: 'left' };
    // the parts of `n` as they run: a value before what it is given to, a call's words before the call, a loop's step last
    const order = (n) => {
      const c = isCall(n) && unwrap(n.callee);
      if (c) return member(c) || c.type === 'Identifier' || FUNCTIONS.has(c.type) ? [...n.arguments, n.callee] : [n.callee, ...n.arguments];
      const to = { DoWhileStatement: ['body', 'test'], ForStatement: ['init', 'test', 'body', 'update'], VariableDeclarator: ['init', 'id'], AssignmentExpression: ['right', 'left'], AssignmentPattern: ['right', 'left'], ForOfStatement: ['right', 'left', 'body'], ForInStatement: ['right', 'left', 'body'] }[n.type];
      return to ? to.map((k) => n[k]) : kids(n);
    };
    // reads what runs in `n`, in order, into `see`; true where the code after it is not judged
    const walk = (n, see) => {
      if (isClass(n) || (FUNCTIONS.has(n.type) && !now(n))) return false;
      if (FUNCTIONS.has(n.type)) { inTurn(kids(n), see); return hears(n); } // (run on the spot: its own `await` holds back its own code alone)
      if (n.await) { walk(n.right, see); return true; }
      const m = member(n), here = m?.name && isThis(m.of), mine = here && !hit(m.name) && runs(n, m.name);
      if (live(n)) return true;
      // (what a call is made on, or a value given to, waits before its words do: `(await f()).add(this.id)`; nothing there waiting, `this.classList.add(await x)` touches the element only once the words are in)
      const on = member(isCall(n) ? n.callee : n.type === 'AssignmentExpression' ? n.left : null)?.of;
      if (on && waits.some((w) => within(w, on)) && walk(on, { hits: [], uses: [] })) return walk(on, see);
      const parts = order(n), asked = n[ASKS[n.type]];
      if (asked && hangs(asked)) {
        const upTo = parts.indexOf(asked) + 1; // (an expression holds back its own branches alone, unless one of them waits)
        return inTurn(parts.slice(0, upTo), see) || !/Expression$/.test(n.type) || inTurn(parts.slice(upTo), { hits: [], uses: [] });
      }
      if (inTurn(parts, see) || n.type === 'AwaitExpression' || n.kind === 'await using') return true;
      if (here && hit(m.name)) see.hits.push(n.property);
      if (mine) see.uses.push([n.property, mine]);
      if (n.type === 'VariableDeclarator' && n.id.type === 'ObjectPattern' && isThis(n.init)) see.hits.push(...n.id.properties.filter((p) => p.key && hit(nameOf(p.key, p.computed))));
      return hears(names(n));
    };
    const inTurn = (nodes, see) => nodes.some((n) => n && walk(n, see));
    const looked = new Map(), look = (f) => { if (!looked.has(f)) { const see = { hits: [], uses: [] }; looked.set(f, see); inTurn(kids(f), see); } return looked.get(f); };
    const reached = (f) => { const seen = new Set([f]); for (const g of seen) { if (look(g).hits.length) return true; for (const [, to] of look(g).uses) seen.add(to); } return false; };
    const first = { hits: [], uses: [] };
    for (const m of c.body.body) {
      if (m.type === 'ClassMethod' && m.kind === 'constructor') inTurn([...m.params, m.body], first);
      if (/^Class(?:Private|Accessor)?Property$/.test(m.type) && !m.static && m.value) walk(m.value, first);
    }
    return [...first.hits, ...first.uses.filter(([, f]) => reached(f)).map(([n]) => n)];
  }

  /* Code-standard rule 73: a boolean attribute compared with, or written as, a word. An ARIA state, a `data-` hook and
     the attributes that take "true" or "false" are words by definition. Markup in a string is read a piece at a time:
     a tag cut in two by a `${}` before the attribute is not seen. */
  function wordsForBooleans() {
    const found = [], isTruth = (n) => /^(?:true|false)$/.test(word(n) ?? '');
    const askedOf = new Set(all.filter((n) => calledOn(n, 'hasAttribute') || calledOn(n, 'toggleAttribute')).map((n) => n.arguments[0] && word(n.arguments[0])));
    const isBool = (n) => { const v = value(n); return v?.type === 'BooleanLiteral' || (v?.type === 'UnaryExpression' && v.operator === '!') || (v?.type === 'BinaryExpression' && /^(?:[!=]==?|[<>]=?|in|instanceof)$/.test(v.operator)) || (v?.type === 'LogicalExpression' && isBool(v.left) && isBool(v.right)) || Boolean(calledOn(v, 'hasAttribute')); };
    // what a value turned into text was: String(x), `${x}`, x.toString(), x + ''
    const inText = (n) => { const v = value(n); return isCall(v) && calleeName(v) === 'String' ? v.arguments[0] : calledOn(v, 'toString') ? calledOn(v, 'toString').of : v?.type === 'TemplateLiteral' && v.expressions.length === 1 && v.quasis.every((q) => !q.value.raw) ? v.expressions[0] : v?.type === 'BinaryExpression' && v.operator === '+' && word(v.right) === '' ? v.left : null; };
    for (const n of all) {
      if (n.type === 'BinaryExpression' && /^[!=]==?$/.test(n.operator)) for (const [a, b] of [[n.left, n.right], [n.right, n.left]]) {
        const v = value(a);
        if (calledOn(v, 'getAttribute') && v.arguments[0] && !isWord(word(v.arguments[0])) && isTruth(b)) found.push(n);
      }
      if (calledOn(n, 'setAttribute') && n.arguments.length > 1) {
        const name = word(n.arguments[0]), v = value(n.arguments[1]), x = inText(v);
        if (!isWord(name) && (isTruth(v) || (v.type === 'ConditionalExpression' && isTruth(v.consequent) && isTruth(v.alternate)) || (x && (isBool(x) || isBoolean(name.toLowerCase()) || askedOf.has(name))))) found.push(n);
      }
      if (n.type === 'StringLiteral' || n.type === 'TemplateElement') {
        const text = n.type === 'StringLiteral' ? n.value : n.value.raw;
        for (const tag of text.matchAll(/<[a-z][\w-]*\s[^<>]*/g)) for (const a of tag[0].matchAll(/\s([\w:-]+)=(["'])(?:true|false)\2/g)) if (!isWord(a[1])) found.push(lineOf(n) + text.slice(0, tag.index + a.index + 1).split('\n').length - 1);
      }
      if (n.type === 'JSXAttribute' && n.value?.type === 'StringLiteral' && /^(?:true|false)$/.test(n.value.value) && /^[a-z]/.test(up.get(n).name.name || '') && !isWord(n.name.name)) found.push(n);
    }
    return found;
  }

  /* Code-standard rule 74: what a component adds to the page it takes away: in an element's class or a React component,
     a listener on the document, its body or the window needs a removal of the same event, handler and phase, a `signal`
     or `once`. A page's own script lives as long as the page and is not asked. */
  const isEffect = (n) => isCall(n) && /^use(?:Layout|Insertion)?Effect$/.test(calleeName(n) || '');
  function leftListeners(elementOf) {
    const holds = all.filter((n) => isEffect(n) || n.type === 'JSXElement' || n.type === 'JSXFragment');
    const componentOf = (n) => { let out = null; for (let a = up.get(n); a; a = up.get(a)) if (FUNCTIONS.has(a.type) && holds.some((h) => within(h, a))) out = a; return out; };
    // { capture } of the options, or null where they end the listener themselves or cannot be read
    const phase = (n) => {
      const o = n && value(n);
      if (!o || isNothing(o)) return { capture: false };
      if (o.type === 'BooleanLiteral') return { capture: o.value };
      if (o.type !== 'ObjectExpression' || o.properties.some((p) => p.type === 'SpreadElement') || propOf(o, 'signal')) return null;
      const once = propOf(o, 'once'), capture = propOf(o, 'capture');
      return once && value(once.value)?.value !== false ? null : { capture: Boolean(capture && value(capture.value)?.value !== false) };
    };
    const same = (a, b) => a.arguments.length > 1 && b.arguments.length > 1 && keyOf(a.arguments[0]) === keyOf(b.arguments[0]) && textOf(unwrap(a.arguments[1])) === textOf(unwrap(b.arguments[1]));
    // (a function written in place, or bound there, is a new one each time: no removal can name it)
    const isNew = (n) => { const h = unwrap(n); return FUNCTIONS.has(h?.type) || Boolean(calledOn(h, 'bind')); };
    return all.filter((n) => {
      const on = calledOn(n, 'addEventListener'), target = on && page(on.of), root = target && (elementOf(n) || componentOf(n));
      const p = root && phase(n.arguments[2]);
      if (!p) return false;
      return isNew(n.arguments[1]) || !all.some((r) => { const off = calledOn(r, 'removeEventListener'); return off && page(off.of) === target && within(r, root) && same(n, r) && (phase(r.arguments[2])?.capture ?? p.capture) === p.capture; });
    });
  }

  /* Code-standard rule 75: an element's own event says whether it bubbles, and with a shadow root whether it leaves it:
     both default to false. Only one seen sent on the element itself is judged: a bus, a part of it, the document or the
     window is no place it leaves from, and one handed to other code to send is not followed. */
  function silentEvents(elementOf, isBase) {
    const holdsShadow = (c, seen = new Set()) => {
      if (seen.has(c)) return false; seen.add(c);
      if (c.body.body.some((m) => m.key && nameOf(m.key, m.computed) === 'createRenderRoot')) return false;
      if (all.some((n) => { const m = calledOn(n, 'attachShadow'); return m && isThis(m.of) && within(n, c); })) return true;
      const from = (n) => { const v = value(n); return isClass(v) ? holdsShadow(v, seen) : v?.type === 'Identifier' ? /^(?:LitElement|ReactiveElement)$/.test(v.name) : isCall(v) && v.arguments.some((a) => isBase(a, new Set()) && from(a)); };
      return Boolean(c.superClass && from(c.superClass));
    };
    const sent = (e) => all.some((n) => { const m = calledOn(n, 'dispatchEvent'); return m && isThis(m.of) && n.arguments[0] && value(n.arguments[0]) === e; });
    return all.filter((n) => {
      const c = n.type === 'NewExpression' && ['CustomEvent', 'Event'].includes(unwrap(n.callee).name) && elementOf(n);
      if (!c || !sent(n)) return false;
      const o = n.arguments[1] ? value(n.arguments[1]) : null;
      if (o && (o.type !== 'ObjectExpression' || o.properties.some((p) => p.type === 'SpreadElement'))) return false;
      return !o || !propOf(o, 'bubbles') || (holdsShadow(c) && !propOf(o, 'composed'));
    });
  }

  /* Does a comment say why? One with two words or more, that is no order to a tool, no note of work left and no
     description of a function: on the line itself, or alone on the lines just above. */
  const alone = (c) => /^\s*\{?\s*$/.test(lines[c.loc.start.line - 1].slice(0, c.loc.start.column));
  const isReason = (c) => { const t = c.value; return !(c.type === 'CommentBlock' && t.startsWith('*')) && !/^\s*(?:TODO|FIXME|XXX|HACK)\b|^[\s*]*(?:eslint-|@ts-|prettier-ignore|biome-ignore)/.test(t) && (t.match(/[\p{L}\p{N}]{2,}/gu) || []).length > 1; };
  const said = (...asked) => asked.some((line) => {
    if (comments.some((c) => c.loc.start.line === line && !alone(c) && isReason(c))) return true;
    for (let end = line - 1; ;) { const c = comments.find((x) => x.loc.end.line === end && alone(x)); if (!c) return false; if (isReason(c)) return true; end = c.loc.start.line - 1; }
  });

  /* Code-standard rule 76: one of React's own rules switched off, by name or with every other, and no reason given: ESLint's
     own form, after two dashes, or a comment. */
  function lintOff(jsx) {
    const react = jsx || all.some((n) => isCall(n) && /^use[A-Z]/.test(calleeName(n) || ''));
    return comments.filter((c) => {
      const m = /^[\s*]*eslint-(?:disable|disable-line|disable-next-line)(?![\w-])([\s\S]*)$/.exec(c.value);
      if (!m) return false;
      const [names, why] = m[1].split(/\s-{2,}\s/);
      return (/\breact-hooks\//.test(names) || (react && !names.trim())) && !why?.trim() && !said(c.loc.start.line);
    });
  }

  /* Code-standard rule 77: a key made while rendering, or one with a position in a list that nothing else in it tells
     apart: what stands beside it is the same for the whole list (`useId()`, an outer row's id), and no comment says the
     list never reorders. A list of numbers made to be walked (`[...Array(n).keys()]`) is not seen to be positions, nor is
     a made key in a function that another returns or a hook keeps, nor one in a helper another file calls, nor one in a
     method reached by more than `this.row()` or `rows.map(this.row)`, whose own second argument is not known for a
     position: only what a component, a hook or a `render` in this file runs is rendering. */
  function positionKeys() {
    const found = [], MADE = /^(?:uuid(?:v\d)?|v[1-7]|nanoid|cuid|createId|uniqueId)$/;
    const isMade = (n) => { const m = isCall(n) && member(n.callee); return (n.type === 'NewExpression' && n.callee.name === 'Date' && !n.arguments.length) || (m ? (/^(?:random|randomUUID|now)$/.test(m.name) && /^(?:Math|crypto|Date|performance)$/.test(member(m.of)?.name ?? unwrap(m.of).name)) || m.name === 'uniqueId' : isCall(n) && MADE.test(calleeName(n) || '')); };
    // the calls a function is handed to, written there or by its name
    const takers = (f) => all.filter((n) => isCall(n) && n.arguments.some((a) => value(a) === f));
    // an object another file gives: one imported, at the top or by `await import()`, or required, or the global
    // `React` a page's own script tag leaves, itself or by the window's name; and what is read or taken out of one, however deep
    const isImport = (n, into = []) => {
      n = value(n);
      const m = member(n) || takenFrom(n);
      if (m) return isImport(m.of, [...(m.path || [m.name]), ...into]);
      if (n?.type === 'AwaitExpression') return /^Import(?:Expression)?$/.test((isCall(n.argument) ? n.argument.callee : n.argument).type);
      if (n?.type !== 'Identifier') return isCall(n) && calleeName(n) === 'require';
      const f = find(n);
      return f ? all.some((s) => /^Import.*Specifier$/.test(s.type) && find(s.local) === f) : n.name === 'React' || (/^(?:window|globalThis|self)$/.test(n.name) && into[0] === 'React');
    };
    // the object a name was taken out of where it was declared, and what it is called there: `const { observer: seen } = bus`
    const takenFrom = (n) => {
      const f = n?.type === 'Identifier' && find(n), p = f && !f.value && all.find((q) => q.type === 'ObjectProperty' && up.get(q).type === 'ObjectPattern' && [q.value, q.value.left].some((g) => g?.type === 'Identifier' && find(g) === f));
      const path = [];
      let at = p;
      while (at && /Pattern$|^ObjectProperty$/.test(at.type)) { if (at.type === 'ObjectProperty') path.unshift(nameOf(at.key, at.computed)); at = up.get(at); }
      return at?.type === 'VariableDeclarator' && at.init ? { of: at.init, name: path.at(-1), path } : null;
    };
    // whether a call makes a component of the function it is handed as argument `i`: one of the wrappers, by its bare name
    // or on or out of an object another file gives, or a function of this file that hands that argument on to one
    const wraps = (c, i, seen = new Set()) => {
      const to = value(c.callee), m = member(to) || takenFrom(to);
      if (!FUNCTIONS.has(to?.type)) return /^(?:memo|forwardRef|observer)$/.test((m ? m.name : calleeName(c)) || '') && (!m || isImport(m.of, m.path || [m.name]));
      if (seen.has(to)) return false;
      seen.add(to);
      return all.some((n) => isCall(n) && within(n, to) && n.arguments.some((a, j) => { const h = find(unwrap(a)); return h?.value?.to === to && h.value.i === i && !h.written && wraps(n, j, seen); }));
    };
    // a component, a hook or a `render`, by the name it is written under or by React's wrapper round it
    const called = (f) => { const p = up.get(f), k = f.key || (/Property$/.test(p.type) && p.key); return k ? nameOf(k, (f.key ? f : p).computed) : ownName(f); };
    const renders = (f) => /^(?:[A-Z]|use[A-Z]|render$)/.test(called(f) || '') || (up.get(f).type === 'ExportDefaultDeclaration' && !f.id) || takers(f).some((c) => wraps(c, c.arguments.findIndex((a) => value(a) === f)));
    const callsIt = (n, f) => {
      const own = (x) => { const m = member(x); return Boolean(m?.name && isThis(m.of) && m.name === called(f) && above(n, isClass) === above(f, isClass)); };
      return value(n.callee) === f || runsNow(n, f) || own(n.callee) || (unwrap(n.callee).type !== 'Identifier' && RUNS_NOW.has(calleeName(n)) && own(n.arguments[0]));
    };
    // whether `n` runs while one renders: a handler makes its key once, when it is called, and a module its own once
    const rendering = (n, seen = new Set()) => {
      const f = above(n, (a) => FUNCTIONS.has(a.type));
      if (!f || seen.has(f)) return false;
      seen.add(f);
      return renders(f) || all.some((c) => isCall(c) && callsIt(c, f) && rendering(c, seen));
    };
    const placeIn = (n, f) => {
      const m = member(n.callee), at = n.arguments.findIndex((a) => value(a) === f), of = m && unwrap(m.of);
      if (!m) return -1;
      if (at === 1 && ((m.name === 'from' && of.name === 'Array') || (/^(?:map|forEach)$/.test(m.name) && (of.name === 'Children' || member(of)?.name === 'Children')))) return 1;
      if (at !== 0 || (value(of)?.type === 'NewExpression' && value(of).callee.name === 'Map')) return -1;
      return /^(?:map|flatMap|forEach)$/.test(m.name) ? 1 : m.name === 'reduce' ? 2 : -1;
    };
    const counts = (f) => { const loop = f.scope; return loop?.type === 'ForStatement' && all.some((n) => n.type === 'UpdateExpression' && within(n, loop) && n.argument.type === 'Identifier' && find(n.argument) === f); };
    // what a key is made of, a fixed word being none of it: { made }, { place: the function or loop it counts, calls: who runs
    // it } or { data: the node it is read from }
    const partsOf = (n, deep = 0) => {
      n = unwrap(n);
      const all_ = (list) => list.flatMap((x) => partsOf(x, deep));
      if (!n || deep > 8 || /Literal$/.test(n.type) && n.type !== 'TemplateLiteral') return [];
      if (n.type === 'TemplateLiteral') return all_(n.expressions);
      if (n.type === 'BinaryExpression' || n.type === 'LogicalExpression') return all_([n.left, n.right]);
      if (n.type === 'ConditionalExpression') return all_([n.consequent, n.alternate]);
      if (n.type === 'UnaryExpression') return all_([n.argument]);
      if (isMade(n)) return [{ made: true }];
      if (isCall(n)) { const m = member(n.callee), args = n.arguments.filter((a) => !FUNCTIONS.has(a.type)); return /^use[A-Z]/.test(calleeName(n) || '') || args.length < n.arguments.length ? [{ data: n }] : all_([...(m ? [m.of] : []), ...args]); }
      if (n.type !== 'Identifier') return [{ data: n }];
      const f = find(n);
      if (f?.value?.type === 'Handed') { const own = takers(f.value.to).filter((c) => placeIn(c, f.value.to) === f.value.i); return [own.length ? { place: f.value.to, calls: own } : { data: n }]; }
      if (f && counts(f)) return [{ place: f.scope, calls: [f.scope] }];
      // (one made once, outside every function, stays the same from render to render)
      return f && !f.written && f.value?.loc && above(f.value, (a) => FUNCTIONS.has(a.type)) ? partsOf(f.value, deep + 1) : /^(?:Math|Number|String|undefined)$/.test(n.name) && !f ? [] : [{ data: n }];
    };
    // whether a value read there changes from one turn of `place` to the next: a name in it is declared inside that turn
    const isName = (x) => { const p = up.get(x); return x.type === 'Identifier' && !(['MemberExpression', 'OptionalMemberExpression'].includes(p.type) && p.property === x && !p.computed) && !(p.type === 'ObjectProperty' && p.key === x && !p.computed && !p.shorthand); };
    const varies = (data, place) => all.some((x) => { const f = isName(x) && within(x, data) && find(x); return Boolean(f) && within(f.scope, place) && !(f.scope !== place && within(f.scope, data)); });
    const judged = (node, key, holder) => {
      const parts = partsOf(key), places = parts.filter((p) => p.place);
      if (parts.some((p) => p.made)) { if (rendering(node)) found.push(node); }
      else if (places.some((p) => !parts.some((d) => d.data && varies(d.data, p.place))) && !said(lineOf(node), lineOf(holder), ...places.flatMap((p) => p.calls).flatMap((c) => [lineOf(c), lineOf(unwrap(c.callee)?.property || c)]))) found.push(node);
    };
    for (const n of all) {
      if (n.type === 'JSXAttribute' && n.name.name === 'key' && n.value?.type === 'JSXExpressionContainer') judged(n, n.value.expression, up.get(n));
      if (isCall(n) && /^(?:createElement|cloneElement)$/.test(calleeName(n) || '') && value(n.arguments[1])?.type === 'ObjectExpression') { const k = propOf(value(n.arguments[1]), 'key'); if (k?.value) judged(k, k.value, n); }
    }
    return found;
  }

  /* Code-standard rule 78: a native control given `value` or `checked` with nothing that can change it, or both the
     controlled and the uncontrolled one. React's own question. A spread may carry the handler, and a `type` made as the
     page runs may be one that is never typed in, so neither is judged; one built with createElement is not read. */
  // (the controls a person fills in are those HTML lets be `required`: a button's or an option's `value` is its own)
  function stuckControls() {
    return all.filter((n) => {
      if (n.type !== 'JSXOpeningElement' || !takes(n.name.name, 'required')) return false;
      const given = new Map(n.attributes.filter((a) => a.type === 'JSXAttribute').map((a) => [a.name.name, a.value?.type === 'JSXExpressionContainer' ? value(a.value.expression) : a.value || true]));
      const has = (name) => given.has(name) && !isNothing(given.get(name)), can = (name) => has(name) && given.get(name).value !== false;
      if ((has('value') && has('defaultValue')) || (has('checked') && has('defaultChecked'))) return true;
      if (n.attributes.some((a) => a.type === 'JSXSpreadAttribute')) return false;
      const type = given.get('type'), typed = !type || (type.type === 'StringLiteral' && !UNTYPED.has(type.value)), held = ['onChange', 'readOnly', 'disabled'].some(can);
      return !held && (has('checked') || (has('value') && typed && !can('onInput')));
    });
  }

  /* Code-standard rule 79: markup made from a value: anything but fixed words written as HTML, with no comment saying why
     the value is safe. A tag that escapes what it is given is no raw template: `html` or `svg`, imported under that name.
     One the file makes itself (`String.raw`) escapes nothing it can be seen to. */
  const taken = (tag) => all.some((n) => /^Import(?:Default)?Specifier$/.test(n.type) && ['html', 'svg'].includes(n.imported ? n.imported.name ?? n.imported.value : n.local.name) && find(tag) === find(n.local));
  function rawMarkup() {
    const fixed = (n, deep = 0) => {
      const v = value(n);
      if (!v || deep > 20) return false;
      if (v === true || /^(?:String|Numeric|Boolean|Null)Literal$/.test(v.type) || isNothing(v)) return true;
      if (v.type === 'TemplateLiteral') return v.expressions.every((e) => fixed(e, deep + 1));
      if (v.type === 'TaggedTemplateExpression') return (v.tag.type === 'Identifier' && taken(v.tag)) || !v.quasi.expressions.length;
      if ((v.type === 'BinaryExpression' && v.operator === '+') || v.type === 'LogicalExpression') return fixed(v.left, deep + 1) && fixed(v.right, deep + 1);
      return v.type === 'ConditionalExpression' && fixed(v.consequent, deep + 1) && fixed(v.alternate, deep + 1);
    };
    // React's prop: { __html }, or whatever holds one
    const safe = (n) => { const o = value(n); if (isNothing(o)) return true; const h = o?.type === 'ObjectExpression' && propOf(o, '__html'); return Boolean(h) && fixed(h.value); };
    const found = [], ask = (n, ok) => { const s = above(n, (a) => /Statement$|Declaration$/.test(a.type)), tag = n.type === 'JSXAttribute' ? up.get(n) : s; if (!ok && !said(lineOf(n), ...(tag ? [lineOf(tag)] : []))) found.push(n); };
    for (const n of all) {
      const m = n.type === 'AssignmentExpression' && member(n.left), c = isCall(n) && member(n.callee);
      if (m && ['innerHTML', 'outerHTML', 'srcdoc'].includes(m.name)) ask(n.left.property || n, fixed(n.right));
      if (c && c.name === 'insertAdjacentHTML') ask(n, fixed(n.arguments[1]));
      if (c && ['setHTMLUnsafe', 'createContextualFragment'].includes(c.name)) ask(n, fixed(n.arguments[0]));
      if (c && ['write', 'writeln'].includes(c.name) && page(c.of) === 'document') ask(n, n.arguments.every((a) => fixed(a)));
      if (isCall(n) && ['unsafeHTML', 'unsafeSVG'].includes(calleeName(n))) ask(n, fixed(n.arguments[0]));
      if (n.type === 'JSXAttribute' && n.name.name === 'dangerouslySetInnerHTML') ask(n, n.value?.type === 'JSXExpressionContainer' && safe(n.value.expression));
      if (n.type === 'JSXAttribute' && n.name.name === 'srcDoc') ask(n, n.value?.type === 'StringLiteral' || (n.value?.type === 'JSXExpressionContainer' && fixed(n.value.expression)));
      if (n.type === 'ObjectProperty' && up.get(n).type === 'ObjectExpression' && nameOf(n.key, n.computed) === 'dangerouslySetInnerHTML') ask(n, safe(n.value));
    }
    return found;
  }

  return { defines, judge };
}

/* The other half of code-standard rule 76: does the project run React's rules at all: the plugin, or a config that carries it, in a
   manifest, and a script that calls the linter. Which rules its config turns on is the project's lint to say. */
// (these two carry the plugin: https://nextjs.org/docs/app/api-reference/config/eslint and
// https://github.com/facebook/create-react-app/blob/main/packages/eslint-config-react-app/package.json)
const HOOKS_LINT = ['eslint-plugin-react-hooks', 'eslint-config-next', 'eslint-config-react-app'];
export const runsHooksLint = (manifests) => manifests.some((m) => HOOKS_LINT.some((n) => ['dependencies', 'devDependencies'].some((k) => Object.hasOwn(m[k] || {}, n))))
  && manifests.some((m) => Object.values(m.scripts || {}).some((c) => /\b(?:eslint|next lint)\b|\bturbo\b[^&|;]*\blint\b/.test(c)));
