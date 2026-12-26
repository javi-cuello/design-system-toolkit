/* The tree written out: React, a web component, a Kirby snippet, the parity mapping and the stories.
   Reached through to-markup.mjs only. */
import { said, HOUSE, pickedByPlace, heldOf, withTokenNames, missingSaid, MARKUP_BANNER as BANNER, ringOf, isDrawing, controlOf, boundRoleOf, entryOf, partsOf, copyOf, selectorOf, copyPlace, partSeg, namer, pseudoClasses, heldValue, entrySample, disabledKey, nestedSelector, copySelector, sampleSelector, pointerWithOf, placedSettings, condition, PREFIX, countedByCell } from './to-code.mjs';
import { PARAGRAPH_BREAK } from './rules.mjs';
import { partName, placedOf, swapsOf, figmaWord, variantDefaults, expand, layerName, setValue, foreignOpened, camel } from './layers.mjs';
import { IDENT } from '../shared/prop-attr.mjs';
import { VOID, isAttribute } from '../shared/web-names.mjs';
import { FILE_BOUND, importNames, importSaid } from '../shared/code-names.mjs';
import { phpStr, pascal, codeName, placedFolder, isSelf, PHP, propsOf, opened, JS, ownIconParts, storedIcons, sharedIcons, svgNode, ICONS, pointerWords, wholeIn, storyIdOf, titleOf, cap, NAMING } from './to-markup-props.mjs';
import { detachedHost, detachedWhere, insideOf } from './to-markup-insides.mjs';
import { build } from './to-markup-build.mjs';
import { FOLD } from './fold-states.mjs';
const str = JSON.stringify;

/* ── React ───────────────────────────────────────────────────────────── */

const tsType = (x) => (x.type === 'enum' ? x.values.map(str).join(' | ') : x.type === 'boolean' ? 'boolean' : x.type === 'number' ? x.type : x.stored ? `OwnIconName<${x.stored.map(str).join(' | ')}>` : x.type === 'node' ? 'ReactNode' : x.type === 'event' ? '() => void' : x.type === 'options' ? 'Array<{ value: string; label: string; disabled?: boolean }>' : 'string');
// (a string or number with no default said: none written, unsaidOf's gap)
const litOf = (x) => (x.type === 'node' || x.type === 'event' || x.type === 'value' || (['string', 'number', 'boolean'].includes(x.type) && x.default === undefined) ? null : x.type === 'boolean' ? String(x.default === true) : x.type === 'number' ? String(Number(x.default)) : str(x.default));

// (a name as a key: an identifier bare, any other quoted, https://tc39.es/ecma262/#prod-LiteralPropertyName)
const keyOf = (k) => (IDENT.test(k) ? k : str(k));
// (a prop as the function takes it: an event under a name that is not used, a default the design states written)
// (and one whose name the function cannot bind under another, its caller's name kept: JS.ref)
const argOf = (x) => { const v = (x.type === 'event' ? JS.event : JS.ref)(x.name); return `${v === x.name ? v : `${keyOf(x.name)}: ${v}`}${x.type === 'event' || litOf(x) == null ? '' : ` = ${litOf(x)}`}`; };
// (each attribute a prop is written as, with its values and default, for the header)
const attrsOf = (own, n) => own.filter((x) => x.attr).map((x) => `${n.attr(x.key)}${x.type === 'enum' ? ` (${x.values.map(str).join(' | ')}, default ${str(x.default)})` : ` ("true" | "false", default "${x.default}")`}`);
// (an element holding words alone is written on one line)
const wordsAlone = (item) => item.children.length === 1 && (item.children[0].code !== undefined || item.children[0].lit !== undefined || !!item.children[0].paragraphs);
// (a text entry's element, as the settings say it, an input unsaid: to-code's entryOf)
const entryTag = (t) => t.entry.element || 'input';
// (what the caller passes besides, spread on the input a text entry holds, wherever it sits)
const spreadOnInput = (x, spread) => { if (x.entry) x.spread = spread; else { if (x.node) spreadOnInput(x.node, spread); (x.children || []).forEach((y) => spreadOnInput(y, spread)); } };

// what a snippet is given for its element: its argument's own attributes, and its holder's
export const PHP_GIVEN = { rest: '$attrs', host: '$host' };

/* An element's own attributes beside its caller's. What it says of itself its caller may say otherwise: every
   attribute HTML or ARIA names, but its class and one build marks `firm`, its own props' to say. That is written after the spread, as the caller's value or, where that is none (undefined, null), its
   own: by order alone a caller's undefined would erase it. aria-disabled is true wherever anything says so, its own (build's
   sayOff) or its caller's. The same in a snippet: phpOf's `kept`, givenPhp. */
// (by HTML's name for it: React spells some in capitals, and starts one it leaves to the page with `default`)
const yieldsBy = (k) => k !== 'class' && isAttribute(k.replace(/^default(?=[A-Z])/, '').toLowerCase());
// (whose attributes an element is spread with, said where the spread is: its argument's where nothing is)
const givenTo = (item) => item.givers || ['rest'];
const givesWay = (item, [k, v]) => !!item.spread && !v.firm && !!(v.yields || (yieldsBy(k) && k !== 'aria-disabled'));
const orGiven = (item, jsx) => ([k, v]) => {
  const off = k === 'aria-disabled' && v.off && item.spread;
  if (!off && !givesWay(item, [k, v])) return [k, v];
  const given = [...(v.yields || givenTo(item))].reverse().map((g) => (IDENT.test(k) ? `${g}.${k}` : `${g}[${str(k)}]`)).join(' ?? ');
  if (off) return [k, { code: jsx ? `${v.off} || ${given}` : `(${v.off}) ? 'true' : ${given} ?? null` }];
  const own = v.lit === undefined ? v.code : typeof v.lit === 'string' ? str(v.lit) : String(v.lit);
  return [k, { code: `${given} ?? ${/ (\?|\|\||&&|===?) /.test(own) ? `(${own})` : own}` }];
};

/* The native input a label holds (to-code's wrappedOf), last in it, with all that is said of the control. */
const inputOf = (t, spread, more = []) => ({ tag: t.native, spread, attrs: [...t.own, ...more], children: t.options || [] });

/* A text's words one block per paragraph (rules.mjs PARAGRAPH_BREAK, the one splitter), as each language spells it:
   the words' expression split, each paragraph a span the sheet lays out as a block (data-paragraph). */
// (words of its own split as they are generated, a list of literals)
const paragraphsJs = (w) => (w.code !== undefined ? `String(${w.code} ?? '').split(${PARAGRAPH_BREAK})` : `[${String(w.lit).split(PARAGRAPH_BREAK).map((x) => str(x)).join(', ')}]`);
// (a string PCRE cannot read as UTF-8 kept whole rather than dropped)
const paragraphsPhp = (w) => (w.code !== undefined ? `(preg_split(${phpStr(`/${PARAGRAPH_BREAK.source.replace(/\\u([0-9a-f]{4})/gi, '\\x{$1}')}/u`)}, (string) (${w.code} ?? '')) ?: [(string) (${w.code} ?? '')])` : `[${String(w.lit).split(PARAGRAPH_BREAK).map((x) => phpStr(x)).join(', ')}]`);

function jsxOf(item, depth) {
  const pad = '  '.repeat(depth);
  if (item.comment) return `${pad}{/* ${said(item.comment)} */}`;
  // an either-or is bracketed, or the && after it would bind to its last term alone
  // (what it draws is JavaScript there: an element as JSX spells it, an expression without the braces a child of an element
  // takes, which would make it an object)
  if (item.when) {
    const node = jsxOf(item.node, depth + 1), bare = item.node.when || item.node.code !== undefined || item.node.lit !== undefined || item.node.paragraphs;
    return `${pad}{${/\|\|/.test(item.when) ? `(${item.when})` : item.when} && (\n${bare ? node.replace(/^(\s*)\{/, '$1').replace(/\}$/, '') : node}\n${pad})}`;
  }
  if (item.code !== undefined) return `${pad}{${item.code}}`;
  if (item.lit !== undefined) return `${pad}{${str(item.lit)}}`;
  if (item.options) return `${pad}{${item.options}.map((option) => <option key={option.value} value={option.value} disabled={option.disabled}>{option.label}</option>)}`;
  // (words of its own are siblings, no list, so no key; a caller's are a list keyed by its words, the only identity a
  // paragraph has, a repeat told apart by how many like it came before, never by its place: https://react.dev/learn/rendering-lists)
  if (item.paragraphs && item.paragraphs.code === undefined) return `${pad}<>${String(item.paragraphs.lit).split(PARAGRAPH_BREAK).map((x) => `<span data-paragraph="">{${str(x)}}</span>`).join('')}</>`;
  if (item.paragraphs) return `${pad}{${paragraphsJs(item.paragraphs)}.map((p, i, all) => <span key={\`\${p} \${all.slice(0, i).filter((x) => x === p).length}\`} data-paragraph="">{p}</span>)}`;
  // (a JSX attribute's name starts as an identifier does, so one that starts with a digit is given by a spread)
  const attr = ([k, v]) => (/^\p{N}/u.test(k) ? ` {...{ ${str(k)}: ${v.nodes ? `<>${v.nodes.map((x) => jsxOf(x, 0)).join('')}</>` : v.lit !== undefined ? str(v.lit) : v.code} }}` : v.nodes ? ` ${k}={<>\n${v.nodes.map((x) => jsxOf(x, depth + 2)).join('\n')}\n${pad}  </>}` : v.lit === true ? ` ${k}` : typeof v.lit === 'boolean' || typeof v.lit === 'number' ? ` ${k}={${v.lit}}` : v.lit !== undefined ? ` ${k}=${/^[^"{}<>&\\\n\r\t]*$/.test(v.lit) ? str(v.lit) : `{${str(v.lit)}}`}` : ` ${k}={${v.code}}`);
  if (item.placed) {
    // its class and its layer name; data-part is the element's own, and a placed component renders its own root
    const own = item.hook.filter(([k]) => k === 'className' || k === 'data-figma-name' || (k.startsWith('data-') && k !== 'data-part'));
    return `${pad}<${item.bound}${own.map(attr).join('')}${item.attrs.map(attr).join('')} />`;
  }
  const open = `<${item.tag}${(item.spread || '')}${item.attrs.map(orGiven(item, true)).map(attr).join('')}`;
  if (VOID.has(item.tag) || !item.children.length) return `${pad}${open}${VOID.has(item.tag) ? ' />' : `></${item.tag}>`}`;
  const inline = wordsAlone(item);
  if (inline) return `${pad}${open}>${jsxOf(item.children[0], 0)}</${item.tag}>`;
  if (item.joined) return `${pad}${open}>${item.children.map((x) => jsxOf(x, 0)).join('')}</${item.tag}>`;
  return `${pad}${open}>\n${item.children.map((x) => jsxOf(x, depth + 1)).join('\n')}\n${pad}</${item.tag}>`;
}

/* The type each enum prop's values are exported as, by the prop's name: the component's name and the prop's in code
   (AvatarTone), so a screen names the set the contract states. A name the file already has (its <Name>Props, a component
   it imports, another prop's type) is not taken twice: that set stays in its prop, and is said. */
function enumTypes(name, own, imported, gaps) {
  const taken = new Set([name, `${name}Props`, 'Own', 'ReactNode', 'ComponentPropsWithRef', ...imported]), types = new Map();
  for (const x of own.filter((y) => y.type === 'enum')) {
    const type = `${name}${cap(x.name)}`;
    if (taken.has(type)) { gaps.push(`${x.name}: its values are not exported as a type: ${type} is already a name in this file`); continue; }
    taken.add(type);
    types.set(x.name, type);
  }
  return types;
}

/* The project's own icons a component draws by a name its caller gives (`stored`, swapOf), one file beside the components as
   dom.js is, so each drawing is held once whatever number of components take one: `ownIcon(name, size)`, the stored SVG
   itself in place, and in React the names there are as a type, those stored at each size the prop draws, so another fails its type check, beside the names two of its
   icons share (sharedIcons), which draw nothing;
   passed all the same, nothing is drawn. { file, body }, or null where the project has none, or a snippet, which calls
   the project's icon component. Tested by
   test-to-markup-icons.mjs. */
export const OWN_ICONS = 'own-icons';
export const ownIconsName = (framework) => `${OWN_ICONS}.${framework === 'react' ? 'tsx' : 'js'}`;
export function ownIconsFile(library, framework) {
  const all = storedIcons(library), jsx = framework === 'react', shared = [...sharedIcons(library)].sort();
  if (!all.size || framework === 'kirby') return null;
  const drawn = (f) => { const node = svgNode(library[ICONS].svg(f), jsx); return jsx ? jsxOf(node, 3).trimStart() : `() => ${hOf(node, 3).trimStart()}`; };
  const rows = [...all].map(([name, files]) => `  ${str(name)}: {\n${Object.entries(files).map(([size, f]) => `    ${str(size)}: ${drawn(f)},`).join('\n')}\n  },`);
  return { file: ownIconsName(framework), body: [`/* ${BANNER} */`, `import ${jsx ? "type { ReactElement } from 'react'" : "{ h } from './dom.js'"};`, '',
    '/* The project\'s own icons as its library stores them, each by its name and each size it is drawn at. */', 'const icons = {', ...rows, '};', '',
    ...(jsx ? ['/* The names of the icons stored at every one of these sizes. */', 'export type OwnIconName<Size extends string> = { [N in keyof typeof icons]: [Size] extends [keyof (typeof icons)[N]] ? N : never }[keyof typeof icons]' + (shared.length ? ' | SharedIconName;' : ';'), '',
        ...(shared.length ? ['/* The names two of the icons share with one drawing stored: which of the two it is, nothing says, so none is drawn. */', `type SharedIconName = ${shared.map(str).join(' | ')};`, ''] : []),
        `export const ownIcon = (name: keyof typeof icons${shared.length ? ' | SharedIconName' : ''}, size: string): ReactElement | undefined => (icons as Record<string, Record<string, ReactElement> | undefined>)[name]?.[size];`]
      : ['export const ownIcon = (name, size) => icons[name]?.[size]?.();']), ''].join('\n') };
}
/* What a React file takes from it. */
const ownIconsTaken = (body, own) => {
  const taken = [...(/\bownIcon\(/.test(body) ? ['ownIcon'] : []), ...(own.some((x) => x.stored) ? ['type OwnIconName'] : [])];
  return taken.length ? [`import { ${taken.join(', ')} } from '../${OWN_ICONS}';`] : [];
};

/* The React component: its own props typed and documented, each enum's values a type of their own (enumTypes), the root
   element's other props, its ref and its events passed through, the root's hooks, the parts, the generated sheet
   imported. */
export function toReact(c, folder, { naming, library = {}, stylesheet = null, settings = HOUSE, settingsOf = null } = {}) {
  const name = exportOf(c, true), drawnAs = pascal(codeName(c));
  // (a token the build writes per collection, by the collection the contract records: to-code withTokenNames)
  const { out: t, missing } = withTokenNames(c, settings, () => build(c, folder, { naming, library, jsx: true, settings, settingsOf }));
  if (name !== drawnAs) t.gaps.push(`its name in code: ${name}, as ${drawnAs} is one the file reads for itself`);
  const own = t.props.filter((x) => x.type !== 'value');
  // the element the rest of the props reach: the control, the field's input, else the root
  const target = t.entry ? entryTag(t) : t.native || (t.inline ? 'span' : 'div');
  // (a variant that places a sibling of its own set calls this file's own component: no import of itself)
  const placed = t.placed.filter((p) => !isSelf(library[p], c));
  const types = enumTypes(name, own, placed.map((p) => t.nameIn(library[p])), t.gaps);
  const root = { tag: t.entry ? 'div' : t.control || target, attrs: [], children: t.children };
  // (an argument of the element's own is taken only where no prop has its name: build's `ours`)
  const mark = str(t.n.root.slice(1)), cls = ['className', t.ours('className') ? { code: `cx(${mark}, className)` } : { code: `cx(${mark})` }], styled = (t.entry || t.wrapped) && t.ours('style'), guarded = t.busy && !t.entry && t.ours('onClick');
  if (t.wrapped) {
    root.attrs = [cls, ...(styled ? [['style', { code: 'style' }]] : []), ...t.hooks];
    root.children = [...t.children, inputOf(t, ' {...rest}', guarded ? [['onClick', { code: `${t.busy} ? undefined : onClick` }]] : [])];
  } else if (t.entry) {
    root.attrs = [cls, ...(styled ? [['style', { code: 'style' }]] : []), ...t.hooks];
    root.children.forEach((x) => spreadOnInput(x, ' {...rest}'));
  } else {
    root.spread = ' {...rest}';
    root.attrs = [...t.own, cls, ...t.hooks, ...(guarded ? [['onClick', { code: `${t.busy} ? undefined : onClick` }]] : [])];
  }
  const doc = (x) => {
    const what = x.caller && x.caller.link ? `Where ${partName(x.caller.part)} leads, passed down as its ${x.caller.passes}; undefined where it is no link.` : x.type === 'options' ? 'What it chooses from, which no design states.' : x.caller && x.type !== 'string' ? `${partName(x.caller.part)}'s ${x.caller.passes}, which only the page it is on can say.` : x.caller ? (x.caller.part ? `${partName(x.caller.part)}'s accessible name, passed down as its ${x.caller.passes} (figma-standard rule 40).` : `Its accessible name, the control's ${t.nameBy} (figma-standard rule 40).`) : x.checks ? 'Whether it starts checked; from there it is the input\'s own, or its caller\'s by `checked` and `onChange`.' : x.type === 'icon' ? 'The icon\'s name.' : x.type === 'node' ? 'What a caller puts here.' : x.busy && x.busy.length ? `${x.busy.map(str).join(' or ')} keeps the control focusable and refuses its action.` : '';
    return `  /** ${said(`${what ? `${what} ` : ''}${litOf(x) != null ? `@default ${litOf(x)}` : ''}`.trim())} */`.replace('  /**  */', '').replace(/ \*\/$/, ' */').replace('/** @', '/** @');
  };
  const body = jsxOf(root, 2);
  const lines = [...bannerOf(t, c.component, missing),
    `import type { ComponentPropsWithRef${own.some((x) => x.type === 'node') ? ', ReactNode' : ''} } from 'react';`,
    ...(t.ids.length ? [`import { useId } from 'react';`] : []),
    ...placed.map((p) => `import { ${importSaid(exportOf(library[p], true), t.nameIn(library[p]))} } from '../${placedFolder(library[p])}/${placedFolder(library[p])}';`),
    ...ownIconsTaken(body, own),
    ...(stylesheet ? [`import ${str(stylesheet)};`] : []),
    '',
    `const cx = (...names: Array<string | false | null | undefined>) => names.filter(Boolean).join(' ');`,
    '',
    ...own.filter((x) => types.has(x.name)).map((x) => `export type ${types.get(x.name)} = ${tsType(x)};`),
    ...(types.size ? [''] : []),
    ...(own.length ? [
      `type Own = {`,
      // (an accessible name its caller gives, figma-standard rule 40, is required: no default, the caller's to give)
      ...own.flatMap((x) => [doc(x), `  ${keyOf(x.name)}${x.caller ? '' : '?'}: ${types.get(x.name) || tsType(x)}${x.caller && x.caller.link ? ' | undefined' : ''};`].filter((l) => l.trim())),
      `};`,
      '',
      `export type ${name}Props = Own & Omit<ComponentPropsWithRef<${str(target)}>, keyof Own>${t.iconOnly ? ` & { 'aria-label': string }` : ''};`,
    ] : [`export type ${name}Props = ComponentPropsWithRef<${str(target)}>${t.iconOnly ? ` & { 'aria-label': string }` : ''};`]),
    '',
    `export function ${name}({ ${[...own.map(argOf), ...(t.typed ? ['type = "button"'] : []), ...(t.ours('className') ? ['className'] : []), ...(styled ? ['style'] : []), ...(guarded ? ['onClick'] : []), '...rest'].join(', ')} }: ${name}Props) {`,
    ...t.ids.map((x) => `  const ${x} = useId();`),
    ...(t.chosen ? [`  const ${t.chosen.name} = ${t.chosen.code};`] : []),
    // (at a destination, the other element its kind's page gives it, to-code formOf: the rest of its props are that one's then)
    ...(t.other ? [`  if (${t.other.when}) return (`, jsxOf({ ...root, tag: t.other.tag, spread: ` {...(${guarded ? `{ ...rest, onClick: ${t.busy} ? undefined : onClick }` : 'rest'} as unknown as ComponentPropsWithRef<${str(t.other.tag)}>)}`, attrs: [...t.other.attrs, cls, ...t.hooks] }, 2), `  );`] : []),
    `  return (`,
    body,
    `  );`,
    `}`];
  return lines.join('\n').replace(/\n\n+/g, '\n\n') + '\n';
}

/* ── web components ──────────────────────────────────────────────────── */

export const fnOf = (c) => `render${pascal(codeName(c))}`;
/* What a component's file exports it as: React's component, or the web component's function. A React component's name that
   the file reads as another thing (JavaScript's Object, React's ReactNode: code-names.mjs FILE_BOUND) would hide it there,
   so it takes `Component` after it, and toReact says so; a function's starts with `render`, which none of them does. */
export const exportOf = (c, jsx) => { const name = pascal(codeName(c)); return !jsx ? fnOf(c) : FILE_BOUND.has(name) ? `${name}Component` : name; };
function hOf(item, depth) {
  const pad = '  '.repeat(depth);
  if (item.comment) return `${pad}/* ${said(item.comment)} */ null`;
  if (item.when) return `${pad}(${item.when}) && ${hOf(item.node, depth).trimStart()}`;
  if (item.code !== undefined) return `${pad}${item.code}`;
  if (item.lit !== undefined) return `${pad}${str(item.lit)}`;
  if (item.options) return `${pad}${item.options}.map((option) => h("option", { value: option.value, disabled: option.disabled${item.chosen ? `, selected: option === ${item.chosen}` : ''} }, option.label))`;
  if (item.paragraphs) return `${pad}${paragraphsJs(item.paragraphs)}.map((p) => h('span', { 'data-paragraph': '' }, p))`;
  const obj = (list) => `{ ${list.map(([k, v]) => `${keyOf(k)}: ${v.nodes ? `[${v.nodes.map((x) => hOf(x, 0)).join(', ')}]` : v.lit !== undefined ? str(v.lit) : v.code}`).join(', ')} }`;
  // (a placed part as its holder sets it, `parts` by its data-part name: dom.js placed; the rest, dressed)
  const seg = (list) => (list.find(([k]) => k === 'data-part') || [])[1];
  const key = (list) => `parts[${str(seg(list).lit)}]`;
  // (a numbered copy by its own name: it shares its first's data-part, but a holder may set each apart)
  if (item.placed) return seg(item.hook) ? `${pad}placed(${item.key ? `parts[${str(item.key)}]` : key(item.hook)}, ${item.bound}, ${obj(item.attrs)}, ${obj(item.hook)}${item.parts ? `, ${item.parts}` : ''})` : `${pad}${item.bound}(${obj(item.attrs)}, ${obj(item.hook)}${item.parts ? `, ${item.parts}` : ''})`;
  // (`lead`: what a holder's own attributes override, written before them: the component's own variable modes, which an
  // instance's mode, set by the component placing it (the host), replaces, as Figma's instance override does)
  const lead = (item.lead || []).length ? `${obj(item.lead).slice(2, -2)}, ` : '';
  // (a holder's null for one of them, a mode it sets only in some variants, leaves the component's own standing: the host
  // spread without its nulls where something leads)
  const spread = lead && item.spread ? item.spread.replace(/\.\.\.host\b/, '...Object.fromEntries(Object.entries(host).filter(([, v]) => v != null))') : item.spread;
  const attrs = spread ? `{ ${lead}${spread}${item.attrs.length ? `, ${obj(item.attrs.map(orGiven(item, false))).slice(2, -2)}` : ''} }` : obj(item.attrs);
  if (!item.children.length) return `${pad}h(${str(item.tag)}, ${attrs})`;
  return `${pad}h(${str(item.tag)}, ${attrs},\n${item.children.map((x) => hOf(x, depth + 1)).join(',\n')})`;
}

/* The web component's markup, as a function that builds it: the host carries the variant, the native control inside
   it the behaviour (code-standard rule 8), the rest of the props given it reach the control, and every value is an
   attribute's text or a text node (dom.js `h`), never parsed as HTML. No class is registered: a visual or native
   interactive component is markup and its stylesheet (knowledge/code/web-components.md). */
/* Everything the generated markup leaves unwritten as no source states it: unsaidOf's, and each refusal the drawing meets
   (`ambiguous`: two values and nothing saying which), as build says them in the file's gap list. One list for the file
   and for eval.mjs's count (`unsaid`), so the two never disagree. Tested by test-to-markup.mjs. */
const WRITTEN = new Set(['token-collection', 'numbered-name']); // (said in the file, with nothing left unwritten: a token by its name, two properties each by its own)
export const unsaidIn = (c, opts = {}) => unstatedIn(c, opts).gaps.filter((g) => !WRITTEN.has(g.kind));
/* The same in the one shape a translator counts its gaps in (to-code's sheetAndGaps too), the tokens it could not name
   among them; `assisted`, by rule, each layer taken for a placed component's part by its place where several could be. */
export function unstatedIn(c, { library = {}, settings = HOUSE } = {}) {
  const { out: t, missing } = withTokenNames(c, settings, () => build(c, c.folder || 'x', { naming: { kind: 'element', prefix: 'ds-' }, library, jsx: false, settings }));
  return { ...unstatedOf(t, c.component, missing), assisted: pickedByPlace(c, library) };
}
function unstatedOf(t, component, missing) {
  const why = missingSaid(component, missing);
  return { gaps: [...t.unsaid.map((u) => ({ at: u.at, kind: u.kind, why: u.why })), ...[...missing.keys()].map((at, i) => ({ at, kind: 'token-collection', why: why[i] }))], assisted: {} };
}
/* The head of every file written: the banner, how many facts the contract does not state, and each gap, a token it could
   not name among them, as the sheet's does. */
function bannerOf(t, component, missing) {
  const n = unstatedOf(t, component, missing).gaps.length, gaps = [...new Set([...t.gaps, ...missingSaid(component, missing)])];
  const lines = [...(n ? [` * Not stated by the contract: ${n}`] : []), ...gaps.map((g) => ` * frontend-build: ${said(g)}`)];
  return [`/* ${BANNER} */`, ...(lines.length ? ['/*', ...lines, ' */'] : [])];
}
/* A component's control in its host: the one element, or, where its kind's page gives it another at a destination (to-code
   formOf), that one there and its own elsewhere, holding the same, and each given `guard`, what a busy one does with its click. */
const formed = (t, own, guard = []) => { const node = { ...own, attrs: [...own.attrs, ...guard] }; return t.other ? [{ when: t.other.when, node: { ...node, tag: t.other.tag, attrs: [...t.other.attrs, ...guard] } }, { when: `!(${t.other.when})`, node }] : [node]; };
export function toElement(c, folder, { naming, library = {}, settings = HOUSE, settingsOf = null } = {}) {
  // (a token the build writes per collection, by the collection the contract records: to-code withTokenNames)
  const { out: t, missing } = withTokenNames(c, settings, () => build(c, folder, { naming, library, jsx: false, settings, settingsOf }));
  const tag = t.n.root;
  const own = t.props.filter((x) => x.type !== 'value');
  const placed = t.placed;
  let host;
  // a busy control is not given its click (React's onClick guard, the same): h() adds no listener for a null
  const guard = t.control && t.busy && t.ours('onClick') ? [['onClick', { code: `(${t.busy}) ? null : onClick` }]] : [];
  const lead = t.hooks.filter(([k]) => t.modeNames.has(k)), hooks = t.hooks.filter(([k]) => !t.modeNames.has(k));
  if (t.wrapped) host = { tag, lead, attrs: hooks, givers: ['host'], spread: '...host', children: [{ tag: t.control, attrs: [], children: [...t.children, inputOf(t, '...rest', guard)] }] };
  else if (t.control) host = { tag, lead, attrs: hooks, givers: ['host'], spread: '...host', children: formed(t, { tag: t.control, spread: '...rest', attrs: t.own, children: t.children }, guard) };
  else if (t.entry) {
    host = { tag, lead, attrs: hooks, givers: ['host'], spread: '...host', children: t.children };
    host.children.forEach((x) => spreadOnInput(x, '...rest'));
  } else host = { tag, lead, attrs: hooks, givers: ['rest', 'host'], spread: '...rest, ...host', children: t.children };
  const attrsSaid = attrsOf(own, t.n);
  const body = `dressed(parts, ${hOf(host, 1).trimStart()})`;
  // the design prop each argument answers to, by the design's own name, as Code Connect states it: a yes-or-no, a text,
  // a number or a slot (an enum is named by its values, a swap by the layers it swaps)
  // (a swap, as Code Connect's figma.instance says it: the design's instance prop and the layers it swaps, where one
  // argument answers to one swap; an icon merged from a swap per size answers to each, a list of them by contract key,
  // each with the layers it drives and at which values, as the contract's swappedBy says: the page draws one glyph at
  // every size, so nothing but the label could say it, from-code propSwaps)
  // (a slot, by its name with the settings and preferred instances (and their kinds) the design gives it, Figma's own that
  // code has no word for: what the module says it answers to, read back as that slot, from-code labelSlots)
  const swapSaid = (x) => ({ instance: x.p.figma, swaps: x.p.swaps || [] });
  const drivesOf = (key) => [...Object.entries(c.anatomy || {}).filter(([, e]) => e && e.swappedBy === key).map(([layer]) => ({ layer })),
    ...(c.variants || []).flatMap((v) => [...Object.entries(v.add || {}).filter(([, e]) => e && e.swappedBy === key).map(([layer]) => layer),
      ...Object.entries(v.set || {}).filter(([f, d]) => f.endsWith('.swappedBy') && d === key).map(([f]) => f.slice(0, -'.swappedBy'.length))]
      .map((layer) => ({ layer, when: v.when, ...(v.combination && { combination: v.combination }) })))];
  const answerOf = (x) => (x.merged ? (x.merged.every((y) => y.p && y.p.type === 'instance' && y.p.figma && (y.p.swaps || []).length) ? x.merged.map((y) => ({ ...swapSaid(y), key: y.key, ...((drives) => drives.length && { drives })(drivesOf(y.key)) })) : null)
    : x.p.type === 'instance' ? swapSaid(x)
    : x.p.type === 'slot' && SLOT_SAID.some((f) => x.p[f]) ? { slot: x.p.figma, ...Object.fromEntries(SLOT_SAID.filter((f) => x.p[f]).map((f) => [f, x.p[f]])) }
    : x.p.figma);
  const answers = Object.fromEntries(t.props.filter((x) => ['boolean', 'string', 'number', 'value', 'node', 'icon'].includes(x.type) && x.p && x.p.figma)
    .map((x) => [x.name, answerOf(x)]).filter(([, v]) => typeof v === 'string' || Array.isArray(v) || (v && (v.slot || (v.swaps || []).length))));
  const glyphs = glyphKeys(c, library);
  const rings = ringKeys(c, settings);
  // each argument renamed off an HTML attribute's name or a reserved word (propsOf: typeOption for the contract's type), by
  // the contract key it stands for: what a reading keys that argument by (from-code declaredKeys)
  const renamed = Object.fromEntries(t.props.filter((x) => x.renamed && x.name !== x.key).map((x) => [x.name, x.key]));
  return [...bannerOf(t, c.component, missing),
    `import { ${['h', 'dressed', ...['placed'].filter((f) => new RegExp(`\\b${f}\\(`).test(body)), ...(t.ids.length ? ['uid'] : [])].join(', ')} } from '../dom.js';`,
    ...(/\bownIcon\(/.test(body) ? [`import { ownIcon } from '../${OWN_ICONS}.js';`] : []),
    // (a variant that places a sibling of its own set calls this file's own function: no import of itself)
    ...placed.filter((p) => !isSelf(library[p], c)).map((p) => `import { ${importSaid(fnOf(library[p]), t.nameIn(library[p]))} } from '../${placedFolder(library[p])}/${placedFolder(library[p])}.js';`),
    '',
    `/**`,
    ` * ${said(`<${tag}>${attrsSaid.length ? `: ${attrsSaid.join('; ')}` : ''}.`)}`,
    ` * The first argument's other values reach the ${t.control ? `<${t.native}>` : t.entry ? `<${entryTag(t)}>` : 'host'}; the second's, the host (a holder's hook); the third, what a holder sets inside it, by part name (dom.js dressed and placed).`,
    ...(t.iconOnly ? [` * It draws no words: give it its name, its "aria-label" (code-standard rule 18).`] : []),
    ` */`,
    `export function ${fnOf(c)}({ ${[...own.map(argOf), ...(t.typed ? ['type = "button"'] : []), ...(guard.length ? ['onClick'] : []), '...rest'].join(', ')} } = {}, host = {}, parts = {}) {`,
    ...t.ids.map((x) => `  const ${x} = uid();`),
    ...(t.chosen ? [`  const ${t.chosen.name} = ${t.chosen.code};`] : []),
    `  return ${body};`,
    `}`, '',
    // which design component it draws, by the design's own name and key: what a reading of the code names it, and an
    // instance of it (from-code codeFigma, codeKeys), each prop's (codeFigma's props, propNames) and each renamed argument's
    // contract key (declaredKeys)
    `export const figma = ${str({ component: c.component, ...(c.figma && c.figma.key && { key: c.figma.key }), ...(Object.keys(answers).length && { props: answers }), ...(Object.keys(glyphs).length && { glyphs }), ...(Object.keys(rings).length && { rings }), ...(Object.keys(renamed).length && { renamed }) })};`, ''].join('\n');
}

/* The design layer each box draws as its focus ring, where code draws it as the box's outline (to-code's ringOf), which
   holds no layer, key or name of its own: by box id, that layer's key and its name where it has one, as Code Connect
   connects a code element to its layer. Found as ringOf finds a ring, among the layers a focus variant adds; a box two
   layers (or one layer under two names) ring says neither; a name one variant gives and another leaves out is said. What a reading of the code keys and names each ring read
   from an outline by (from-code placeRings), never the design's. Tested by test-to-markup.mjs. */
export function ringKeys(c, settings = undefined) {
  const out = {};
  for (const v of c.variants || []) {
    const a = { ...(c.anatomy || {}), ...(v.add || {}) };
    for (const [k, e] of Object.entries(v.add || {})) {
      if (!e || !ringOf(c, v.when || {}, k, e, a, settings)) continue;
      // (one key named in any variant that adds it: that name; two names, or two keys, say nothing)
      const was = out[e.parent];
      if (was === null) continue;
      if (was && (was.key !== k || (was.name && e.name && was.name !== e.name))) { out[e.parent] = null; continue; }
      out[e.parent] = { key: k, ...((e.name || (was && was.name)) && { name: e.name || was.name }) };
    }
  }
  return Object.fromEntries(Object.entries(out).filter(([, x]) => x).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

/* What Figma gives a slot beside its name that code has no word for (its settings, preferred instances and their kinds):
   what a module's label says of a slot it answers to (toElement's answers, from-code labelSlots). */
export const SLOT_SAID = ['settings', 'preferred', 'preferredTypes'];

/* The design components a module draws by name, as marks (an icon set's glyphs: a component the library holds none
   of, or holds as a drawing alone, isDrawing), each by its name to its key: in the base, a variant's added layers and
   a variant's swap. A name drawn under two keys, or keyed and keyless, says neither. What a reading of the code takes
   each mark to be, an instance of that component (from-code's labelGlyphs), as Code Connect connects each icon to its
   own component. Tested by test-to-markup.mjs. */
export function glyphKeys(c, library = {}) {
  const out = {};
  // (a placement with no key is one of its own: beside a keyed one of that name, neither is said)
  const put = (name, key) => { if (typeof name !== 'string' || !name) return; const k = key || ''; out[name] = name in out && out[name] !== k ? null : k; };
  const mark = (e) => { const m = placedOf(library, e); return !m || isDrawing(m); };
  for (const e of [...Object.values(c.anatomy || {}), ...(c.variants || []).flatMap((v) => Object.values(v.add || {}))]) if (e && e.kind === 'instance' && mark(e)) put(e.component, e.key);
  for (const x of swapsOf(c)) if (mark(x)) put(x.component, x.key);
  return Object.fromEntries(Object.entries(out).filter(([, k]) => k).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

/* ── a Kirby snippet ─────────────────────────────────────────────────── */

/* The web component's markup as a server writes it: one snippet, `snippet('<prefix>/<folder>', [...])`, as
   frontend-build's scaffold registers it, with the elements, attributes and text the web component builds (the test
   holds the two to one tree), every value through Kirby's esc() for where it lands (skills/kirby-cms, *Security*), a
   slot Kirby's own, and what a caller adds to the control in `attrs` and to the host in `host`, through the scaffold's
   `<prefix>_attrs()`. */
export const snippetBase = (naming) => String(naming.prefix || '').replace(/-$/, '');
const phpLit = (v) => (typeof v === 'boolean' || typeof v === 'number' ? String(v) : phpStr(v));
// (a string or number with no default said: null, PHP's none, unsaidOf's gap; a field's value '', an input's own)
const phpDefault = (x) => (x.type === 'boolean' && x.default !== undefined ? String(x.default === true) : x.type === 'value' ? "''" : x.type === 'options' ? '[]' : x.default === undefined ? 'null' : x.type === 'number' ? String(Number(x.default)) : phpStr(x.default));
// an attribute's literal as it stands where nothing in it can be read as markup or code, else through esc()
const attrLit = (v) => (/^[A-Za-z0-9 _.:/-]*$/.test(v) ? v : `<?= esc(${phpStr(v)}, 'attr') ?>`);

function phpOf(item, depth, base) {
  const pad = '  '.repeat(depth);
  if (item.comment) return `${pad}<?php /* ${said(item.comment)} */ ?>`;
  if (item.when) return `${pad}<?php if (${item.when}): ?>\n${phpOf(item.node, depth + 1, base)}\n${pad}<?php endif ?>`;
  if (item.code !== undefined) return `${pad}<?= ${item.raw ? item.code : `esc(${item.code})`} ?>`;
  if (item.lit !== undefined) return `${pad}<?= esc(${phpStr(item.lit)}) ?>`;
  if (item.options) return `${pad}<?php foreach (${item.options} as $option): ?><option value="<?= esc($option['value'], 'attr') ?>"<?= !empty($option['disabled']) ? ' disabled' : '' ?>${item.chosen ? `<?= $option === ${item.chosen} ? ' selected' : '' ?>` : ''}><?= esc($option['label']) ?></option><?php endforeach ?>`;
  if (item.paragraphs) return `${pad}<?php foreach (${paragraphsPhp(item.paragraphs)} as $__paragraph): ?><span data-paragraph><?= esc($__paragraph) ?></span><?php endforeach ?>`;
  const pairs = (list) => list.map(([k, v]) => `${phpStr(k)} => ${v.lit !== undefined ? phpLit(v.lit) : v.code}`).join(', ');
  // (the project's own icon component, called as its markup says: projectIcons)
  if (item.snippet) return `${pad}<?php snippet(${phpStr(item.snippet)}, [${pairs(item.args)}]) ?>`;
  if (item.placed) {
    // its own props by name; anything else (an aria-label, a field's value) reaches its control through its attrs
    const own = item.attrs.filter(([k]) => item.own.includes(k)), rest = item.attrs.filter(([k]) => !item.own.includes(k));
    const data = [...(own.length ? [pairs(own)] : []), ...(rest.length ? [`'attrs' => [${pairs(rest)}]`] : []), `'host' => [${pairs(item.hook)}]`];
    return `${pad}<?php snippet(${phpStr(`${base}/${item.folder}`)}, [${data.join(', ')}]) ?>`;
  }
  // (one its caller's own wins over: written only where neither what it is passed nor its holder gives it, so it stands once)
  const kept = (k, v) => { const holds = v.bool ? v.code : v.when, lit = v.bool || v.lit;
    return `<?= ${[...(v.yields || givenTo(item)).map((g) => `!isset(${PHP_GIVEN[g]}['${k}'])`), ...(holds ? [`(${holds})`] : [])].join(' && ')} ? ${v.bool === true ? `' ${k}'` : `' ${k}="' . esc(${lit === undefined ? v.code : phpStr(String(lit))}, 'attr') . '"'`} : '' ?>`; };
  const attr = ([k, v]) => (givesWay(item, [k, v]) ? kept(k, v) : v.bool === true ? `<?= ${v.code} ? ' ${k}' : '' ?>`
    : v.bool ? `<?= ${v.code} ? ' ${k}="${v.bool}"' : '' ?>`
    : v.filled ? `<?= ${v.code} !== '' ? ' ${k}="' . esc(${v.code}, 'attr') . '"' : '' ?>`
    : v.when ? `<?= ${v.when} ? ' ${k}="' . esc(${v.code}, 'attr') . '"' : '' ?>`
    : v.lit !== undefined ? ` ${k}="${attrLit(String(v.lit))}"` : ` ${k}="<?= esc(${v.code}, 'attr') ?>"`);
  const open = `<${item.tag}${item.attrs.map(attr).join('')}${item.spread ? `<?= ${item.spread} ?>` : ''}>`;
  if (VOID.has(item.tag)) return `${pad}${open}`;
  if (!item.children.length) return `${pad}${open}</${item.tag}>`;
  const inline = wordsAlone(item);
  if (inline) return `${pad}${open}${phpOf(item.children[0], 0, base)}</${item.tag}>`;
  // (words cut into runs, `joined`: written with nothing between them, as a line break there would be a space on the page)
  if (item.joined) return `${pad}${open}${item.children.map((x) => phpOf(x, 0, base)).join('')}</${item.tag}>`;
  return `${pad}${open}\n${item.children.map((x) => phpOf(x, depth + 1, base)).join('\n')}\n${pad}</${item.tag}>`;
}

/* What a snippet spreads: its $attrs, and on a box its $host too, without what the element writes itself (its name, by an
   argument) or answers for them: a disabled link's href (build's `offLink`), aria-disabled where its own says it is. */
function givenPhp(t, own) {
  const named = own.some((x) => x.caller && !x.caller.part), box = !t.control && !t.entry, off = new Set(), entry = [];
  (function find(list) { for (const x of list || []) { const y = x.node || x; if (y.entry) entry.push(...y.attrs); find(y.children); } })(t.children);
  for (const [k, v] of [...(box ? t.hooks : []), ...t.own, ...((t.other || {}).attrs || []), ...entry]) if (k === 'aria-disabled') for (const x of v.on || []) off.add(x);
  const out = [...(t.offLink ? [`(${t.offLink}) ? ['href' => true] : []`] : []), ...(off.size ? [`(${[...off].map((x) => (/ (\|\||&&|\?) /.test(x) ? `(${x})` : x)).join(' || ')}) ? ['aria-disabled' => true] : []`] : [])];
  const less = (x, keys) => (keys.length ? `array_diff_key(${x}, ${keys.join(', ')})` : x), mine = less('$attrs ?? []', [...(named ? [`['${t.nameBy}' => true]`] : []), ...(box ? [] : out)]);
  return box ? less(`array_merge(${mine}, $host ?? [])`, out) : mine;
}
export function toSnippet(c, folder, { naming, library = {}, settings = HOUSE, settingsOf = null } = {}) {
  const { out: t, missing } = withTokenNames(c, settings, () => build(c, folder, { naming, library, jsx: false, lang: PHP, settings, settingsOf }));
  const base = snippetBase(naming), tag = t.n.root;
  // a slot is Kirby's ($slots), an event no server's: the rest are the snippet's variables
  const own = t.props.filter((x) => x.type !== 'event' && x.type !== 'node');
  let host;
  if (t.wrapped) host = { tag, attrs: t.hooks, givers: ['host'], spread: '$hostAttrs', children: [{ tag: t.control, attrs: [], children: [...t.children, inputOf(t, '$restAttrs')] }] };
  else if (t.control) host = { tag, attrs: t.hooks, givers: ['host'], spread: '$hostAttrs', children: formed(t, { tag: t.control, spread: '$restAttrs', attrs: t.own, children: t.children }) };
  else if (t.entry) {
    host = { tag, attrs: t.hooks, givers: ['host'], spread: '$hostAttrs', children: t.children };
    host.children.forEach((x) => spreadOnInput(x, '$restAttrs'));
  } else host = { tag, attrs: t.hooks, givers: ['rest', 'host'], spread: '$restAttrs', children: t.children };
  const attrsSaid = attrsOf(own, t.n);
  const slots = t.props.filter((x) => x.type === 'node').map((x) => x.name);
  const takes = t.control ? `<${t.native}>` : t.entry ? `<${entryTag(t)}>` : 'host';
  return ['<?php', ...bannerOf(t, c.component, missing),
    '/**',
    ` * ${said(`<${tag}>${attrsSaid.length ? `: ${attrsSaid.join('; ')}` : ''}.`)}`,
    ` * $attrs reach the ${takes}; $host, the host (a holder's hook).${slots.length ? ` Slots: ${said(slots.join(', '))}.` : ''}`,
    ...(t.iconOnly ? [` * It draws no words: give it its name, 'aria-label' in $attrs (code-standard rule 18).`] : []),
    ' */',
    // (the accessible name, its caller's (figma-standard rule 40): a caller's own aria-label in $attrs where none is given,
    // taken out of what is spread, so the attribute is written once)
    ...own.map((x) => `${PHP.ref(x.name)} = $${x.name} ?? ${x.caller && !x.caller.part ? `($attrs['${t.nameBy}'] ?? null)` : phpDefault(x)};`),
    ...(t.typed ? ["$type = $type ?? 'button';"] : []),
    ...t.ids.map((x) => `$${x} = 'ds-' . bin2hex(random_bytes(4));`),
    ...(t.chosen ? [`$${t.chosen.name} = ${t.chosen.code};`] : []),
`$restAttrs = ${base}_attrs(${givenPhp(t, own)});`,
    ...(t.control || t.entry ? [`$hostAttrs = ${base}_attrs($host ?? []);`] : []),
    '?>',
    phpOf(host, 0, base), ''].join('\n');
}

/* The gallery's story file (frontend-build's scaffold): the controls the gallery renders the real snippet with (propsOf,
   under the component's settings, as its snippet is written), each at its default; what a server cannot be handed there (a slot, an event) is left out, as the stories leave it out. */
export function toGallery(c, { library = {}, settings = HOUSE } = {}) {
  const props = propsOf(c, library, PHP, settings).filter((x) => x.type !== 'event' && x.type !== 'node');
  const control = (x) => (x.type === 'enum' ? `['type' => 'select', 'options' => [${x.values.map(phpStr).join(', ')}], 'default' => ${phpDefault(x)}]`
    : x.type === 'boolean' ? `['type' => 'boolean', 'default' => ${phpDefault(x)}]`
    : `['type' => 'text', 'default' => ${x.type === 'number' && x.default !== undefined ? phpStr(phpDefault(x)) : phpDefault(x)}]`);
  const api = (x) => (x.type === 'enum' ? x.values.join(' · ') : x.type === 'boolean' ? 'true · false' : x.type === 'icon' ? "the icon's name" : x.type === 'value' ? "the field's value" : x.type === 'number' ? 'a number' : 'text');
  const tier = (controlOf(c) && !boundRoleOf(controlOf(c))) || entryOf(c) ? 'Native interactive' : 'Visual';
  return ['<?php', `/* ${BANNER} */`, 'return [',
    `    'title'    => ${phpStr(c.component)},`,
    `    'tier'     => ${phpStr(tier)},`,
    `    'api'      => [${props.map((x) => `${phpStr(x.name)} => ${phpStr(api(x))}`).join(', ')}],`,
    `    'controls' => [`, ...props.map((x) => `        ${phpStr(x.name)} => ${control(x)},`), '    ],',
    '];', ''].join('\n');
}

/* A variant, or a statement of one, as a pointer state's copy `copy` of a part holds it (to-code's pointerWithOf, its
   state's prop `ck`): at that state said by its other props, at any other value of it null, never holding there; one
   not chosen by that prop as it is. */
export const atCopyOf = (ck, copy) => (s) => (!ck || !(ck in (s.when || {})) ? s : s.when[ck] === copy ? { ...s, when: Object.fromEntries(Object.entries(s.when).filter(([k]) => k !== ck)) } : null);

/* ── the mapping and the stories ─────────────────────────────────────── */

/* The element the markup draws a part as, by the selector the sheet styles it by (to-code's): a focus ring the ringed
   element, a field's two texts its input, a numbered copy its place among its own (`:nth-child(2 of …)`). */
export function partSelector(c, n, id, part = partsOf(c).get(id), library = {}) {
  const entry = entryOf(c), first = copyOf(c, id), mains = Object.assign((name, key = null) => placedOf(library, { component: name, key }), { library });
  if (id === 'root' || (part && part.ring)) return selectorOf(c, n, 'root');
  if (entry && (id === entry.value || id === entry.placeholder)) return selectorOf(c, n, entry.input, mains, library);
  // (a first its copies share a hook with, ranked among them: a copy drawn before it takes the first element, copyPlace)
  if (!first && copyPlace(c, id) === 1) return selectorOf(c, n, id, mains, library);
  const s = selectorOf(c, n, first || id, mains, library), seg = n.part(partSeg(c, first || id)), i = s.lastIndexOf(seg) + seg.length;
  return countedByCell(`${s.slice(0, i)}:nth-child(${copyPlace(c, id)} of ${seg})${s.slice(i)}`);
}

/* The parity mapping (tools/parity/REFERENCE.md, The mapping format), keyed by Figma's own names: every axis and its every
   option, so the run measures the whole set (code-standard rule 33), each by the args its story takes; every layer by
   the selector the sheet styles it by (to-code's). Beside it, not enumerated: `byId`, each part's selector by its id,
   `refused`, the refusals walking placed instances met (each build's too), and
   `paths`, each part's layer path as the mapping keys it, by its id (what a project's own mapping says of that part:
   to-code ringSettings). */
export function toParity(c, folder, { naming, library = {}, platform = null, framework = 'react', settings = HOUSE } = {}) {
  c = opened(c, library);
  // (a refusal met walking a placed instance's insides for the parts they carry: kept beside the mapping, `refused`, each
  // one build says over the same contract in the file's gap list, a test holds)
  const refusedIn = [];
  const n = namer(folder, naming);
  // each variant's args by the names its markup takes: a snippet's variables, where those differ
  const props = propsOf(c, library, framework === 'kirby' ? PHP : JS, settings), ownIcons = new Set(ownIconParts(c, library, { framework, settings, placed: true }));
  const byKey = new Map(props.map((x) => [x.key, x]));
  const entry = entryOf(c);
  // the mapping's `pseudo` is the class without its colon (tools/parity/REFERENCE.md, The mapping format)
  const PSEUDO = Object.fromEntries(Object.entries(pseudoClasses(settings)).map(([v, ps]) => [v, ps.replace(/^:/, '')]));
  // (a pointer state that holds a value of the product's sends it beside the pseudo-class, which alone is the plain state)
  const asHeld = (p, key, v, name) => { const w = heldValue(p, key, v, settings); return w === undefined ? {} : { [name]: w }; };
  const axes = {}, wordOf = {};
  for (const [key, p] of Object.entries(c.props || {})) {
    const fig = p.figma || key, x = byKey.get(key), name = x ? x.name : key;
    const word = (v, i) => (p.figmaValues || [])[i] ?? figmaWord(v);
    // a boolean's option as the design spells it, which variant names carry (isDisabled=false where Figma's are not
    // False, True): keyed False/True, a spec spelling them otherwise matched no variant, and no pointer state was forced.
    // Spellings that say neither (derive keeps figmaValues on a boolean only where they spell true and false) cannot be
    // told apart: refused, never left to match nothing
    const spelt = (on) => {
      if (!(p.figmaValues || []).length) return on ? 'True' : 'False';
      const w = p.figmaValues.find((y) => String(y).toLowerCase() === String(on));
      if (w === undefined) throw new Error(`${c.component}: ${fig}'s options ${JSON.stringify(p.figmaValues)} spell no true and false, so which variant is which cannot be known`);
      return w;
    };
    // (an interaction prop's default likewise, where its element carries the state as an attribute (propsOf: more than one
    // value no pointer forces); else the default is the absence of every other state)
    if (p.role === 'interaction') axes[fig] = Object.fromEntries((p.values || []).map((v, i) => [word(v, i), v === p.default ? (x && x.attr ? { [name]: v } : {}) : (p.pointer || []).includes(v) && PSEUDO[v] ? { pseudo: PSEUDO[v], ...asHeld(p, key, v, name) } : { [name]: v }]));
    // (an enum's default too, by the arg its element always carries (h writes `name: value` whatever it is): a placed
    // component given its own default over a holder's other value (a logo set back to its set's default inside a part
    // that places another) is read off that attribute, never left absent to be held to the holder's)
    else if (p.type === 'enum') axes[fig] = Object.fromEntries((p.values || []).map((v, i) => [word(v, i), { [name]: v }]));
    else if (entry && key === entry.flag) {
      // has a value: the input holds the Value's sample text
      const value = props.find((y) => y.type === 'value'), arg = framework === 'react' ? 'defaultValue' : 'value';
      axes[fig] = { [spelt(entry.on === true)]: { [arg]: entrySample(c, entry) }, [spelt(entry.on !== true)]: {} };
    } else if (p.type === 'boolean' && (p.axis || (p.shows || []).length || key === disabledKey(c, settings))) {
      axes[fig] = { [spelt(false)]: p.default === true ? { [name]: false } : {}, [spelt(true)]: p.default === true ? {} : { [name]: true } };
    }
    // (each value as the variant names spell it, for a layer path that holds another part at some values: layersWhen)
    if (axes[fig]) wordOf[key] = { fig, of: (v) => (p.type === 'boolean' ? spelt(v === true) : word(v, (p.values || []).indexOf(v))), dflt: p.default };
  }
  // (a boolean folded into its state, fold-states.mjs: a variant's name still says it, at its own axis, and beside the state
  // it narrows its side forces the narrower pseudo-class)
  const fold = c[FOLD], foldFig = fold && (fold.boolean.figma || fold.prop), foldWord = (on) => { const w = (fold.boolean.figmaValues || []).find((y) => String(y).toLowerCase() === String(on)); return w ?? (on ? 'True' : 'False'); };
  if (fold && PSEUDO[fold.state] && PSEUDO[fold.value]) axes[foldFig] = Object.fromEntries([false, true].map((on) => [foldWord(on), on === fold.on ? { pseudo: PSEUDO[fold.value], narrows: PSEUDO[fold.state] } : {}]));
  // (a combination as a variant's name spells it: the state beside its boolean where the design names both, the narrowed
  // one also by the folded view's own value, which a name read off the contract has)
  const named = (keys, w) => {
    const said = Object.fromEntries(keys.map((k) => { const x = w[k], o = wordOf[k]; return [o.fig, x === o.dflt ? [null, o.of(x)] : o.of(x)]; }));
    const x = fold && keys.includes(fold.key) ? w[fold.key] : null, at = x && wordOf[fold.key];
    if (x === null || (x !== fold.value && x !== fold.state)) return [said];
    return x === fold.state ? [{ ...said, [foldFig]: [null, foldWord(!fold.on)] }] : [said, { ...said, [at.fig]: at.of(fold.state), [foldFig]: foldWord(fold.on) }];
  };
  const parts = partsOf(c, settings);
  const root = selectorOf(c, n, 'root');
  // a layer as the store spells its path (tools/parity layers.mjs): a repeat by its number, Item#2
  // (one a variant adds, under the names its holders take in the first variant that adds it, as the store spells it
  // there: an icon wrapper renamed at that value, `❖ Icon` for `<Icon>`, holds the glyph that value adds under its own
  // name, and a path of the base's names is no layer of the design)
  const D = variantDefaults(c), drawnAt = new Map();
  const drawnIn = (id) => {
    if ((c.anatomy || {})[id]) return null;
    const v = (c.variants || []).find((x) => (x.add || {})[id]);
    if (v && !drawnAt.has(v)) drawnAt.set(v, expand(c, { ...D, ...(v.when || {}) }));
    return v ? drawnAt.get(v) : null;
  };
  // (a layer's name as to-figma draws it, layers.mjs layerName: a bound slot's prop, its own, else the one its id says)
  const namedAs = (id, e) => layerName(id, e, c.props);
  const nameOf = (id, a = null) => { const e = (a && a[id]) || (parts.get(id) || {}).e || {}; const m = /_(\d+)$/.exec(id); return namedAs(id, e) + (m ? `#${m[1]}` : ''); };
  const parentOf = (id) => (parts.get(id) || {}).e?.parent;
  // two parts of one box under one name (a variant adds a second Button beside the first, under its own id): the store
  // numbers a box's namesakes by their order in each variant's tree (spec.cjs layerPaths: the first plain, the next #2),
  // so each takes its place among them where variants draw two or more, its insides following it; only where every such
  // variant puts them in one order, else the path stays one and the reading refuses it, never a guess. A variant that
  // draws fewer numbers them otherwise (the second alone is plain there): its paths are written for it (layersWhen).
  // Two never drawn together keep the one path, as the store spells it (each part's selector by its id beside it, byId)
  const baseOf = (id, a) => namedAs(id, (a && a[id]) || (parts.get(id) || {}).e);
  const stem = (id) => id.replace(/_\d+$/, '');
  const groups = new Map();
  for (const id of parts.keys()) if (id !== 'root') { const k = `${parentOf(id)}\n${baseOf(id, drawnIn(id))}`; groups.set(k, [...(groups.get(k) || []), id]); }
  const valuesOf = (k) => { const p = c.props[k] || {}; return p.type === 'boolean' ? [false, true] : p.values || [p.default]; };
  // (every combination of those props, as many as the stories are drawn at at most: past 4096, refused, never some of them)
  const everyWhen = (keys) => {
    const n = keys.reduce((x, k) => x * valuesOf(k).length, 1);
    if (n > 4096) throw new Error(`${c.component}: the props that move its namesakes (${keys.join(', ')}) draw them ${n} ways, past the 4096 a component is drawn at: their paths cannot be numbered`);
    return keys.reduce((acc, k) => acc.flatMap((m) => valuesOf(k).map((x) => ({ ...m, [k]: x }))), [{}]);
  };
  const placesIn = (a, box, name) => {
    const same = Object.keys(a).filter((k) => a[k].parent === box && baseOf(k, a) === name).sort((x, y) => (a[x].order ?? 0) - (a[y].order ?? 0));
    return new Set(same.map((k) => a[k].order ?? 0)).size === same.length ? same : null;
  };
  // (a drawing's order of a group: the namesakes it draws by their order there, then the rest in the order given)
  const placed = (group, same, base) => { const drawn = same.filter((k) => group.includes(k)); return [...drawn, ...group.filter((k) => !drawn.includes(k)).sort((x, y) => base.get(x) - base.get(y))]; };
  // every parent and name a part could be drawn with, from the contract alone (never from combinations, so no chain of
  // variants is missed): its own, each a variant adds it with, each a variant sets, a value set to null resolved as
  // expand resolves it (no parent; the name its id says), with the variants that give each (`edits`)
  const could = new Map([...parts.keys()].filter((id) => id !== 'root').map((id) => {
    const e = (parts.get(id) || {}).e || {}, edits = [];
    const parents = new Set([e.parent]), names = new Set([namedAs(id, e), baseOf(id, drawnIn(id))]);
    for (const v of c.variants || []) {
      const a = (v.add || {})[id], set = v.set || {}, x = { v };
      // (an add of a part the base does not draw makes it exist: blamed with the rest that bring it in)
      if (a) { x.parent = a.parent; x.name = namedAs(id, a); x.added = !(c.anatomy || {})[id]; }
      // (a set value as applyTo takes it, layers.mjs setValue: null unsets the field)
      if (`${id}.parent` in set) { x.parent = setValue(set[`${id}.parent`]); x.set = true; }
      if (`${id}.name` in set) { x.name = namedAs(id, { ...e, ...(a || {}), name: setValue(set[`${id}.name`]) }); x.set = true; }
      if ('parent' in x) parents.add(x.parent);
      if ('name' in x) names.add(x.name);
      if ('parent' in x || 'name' in x) edits.push(x);
    }
    return [id, { parents, names, edits }];
  }));
  const said = (k) => (wordOf[k] ? wordOf[k].fig : (c.props[k] || {}).figma || k);
  const repeats = new Map(), numbered = [], unnumbered = [];
  for (const group of groups.values()) {
    const box = parentOf(group[0]), name = baseOf(group[0], drawnIn(group[0]));
    // (a part from outside the group that could ever be drawn among them, or a namesake that could leave them: a part
    // is among them where it is the box's child under their name, so one that could be both, in any variant's edit,
    // together or not, is enough; left one path, refused, the part and the props that could put it there said. A group
    // of one, or one Figma numbers itself (item, item_2), keeps its paths, its cause said where a part could join it)
    const own = group.length < 2 || new Set(group.map(stem)).size === 1;
    // (the props said: for a namesake, those of the variants that take it away; for a part from outside, those whose
    // edits bring it in, into the box or under their name, and the adds that make it exist only where a move or a rename
    // brings it in: one added straight among them is that add's alone)
    const propsOf = (xs) => new Set(xs.flatMap((y) => Object.keys(y.v.when || {})));
    const loose = [...could].map(([id, x]) => {
      const inside = group.includes(id);
      if (inside && own) return null;
      if (inside) { const out = x.edits.filter((y) => ('parent' in y && y.parent !== box) || ('name' in y && y.name !== name)); return out.length || [...x.parents].some((y) => y !== box) || [...x.names].some((y) => y !== name) ? { id, inside, by: propsOf(out) } : null; }
      return x.parents.has(box) && x.names.has(name) ? { id, inside, by: propsOf(((ins) => (ins.some((y) => y.set) ? x.edits.filter((y) => ins.includes(y) || y.added) : ins))(x.edits.filter((y) => y.parent === box || y.name === name))) } : null;
    }).filter(Boolean);
    if (loose.length) unnumbered.push({ id: group[0], why: loose.map(({ id, inside, by }) => `${inside ? `a namesake (${id}) can leave them` : `a part from outside (${id}) can be drawn among them`}${by.size ? ` by ${[...by].map(said).join(', ')}` : ''}`).join('; ') });
    if (own || loose.length) continue;
    // the props that reorder its own namesakes, read from what is drawn: one counts where a value of it changes which of
    // them the box draws or their order, alone or with the others a variant names it with (each kept only where the
    // drawing needs it), at every combination of those already counted; an opacity moves nothing
    const sigs = new Map();
    const sigAt = (w) => { const k = JSON.stringify(w); if (!sigs.has(k)) sigs.set(k, JSON.stringify(placesIn(expand(c, { ...D, ...w }), box, name))); return sigs.get(k); };
    const candidates = [...new Set((c.variants || []).flatMap((v) => Object.keys(v.when || {})))].filter((k) => c.props[k]);
    // (and a variant's props with those of each variant that draws, drops or moves a part it sets: a Spacer one prop
    // adds and another renames Button moves them only with both, where no variant names the two)
    const V = c.variants || [], idOf = (k) => k.slice(0, k.lastIndexOf('.'));
    const placing = (u, id) => (u.add || {})[id] || (u.remove || []).includes(id) || `${id}.parent` in (u.set || {});
    const joined = V.flatMap((v) => [v.when || {}, ...V.filter((u) => u !== v && Object.keys(v.set || {}).some((k) => placing(u, idOf(k))))
      .filter((u) => Object.entries(u.when || {}).every(([k, x]) => !(k in (v.when || {})) || v.when[k] === x)).map((u) => ({ ...u.when, ...v.when }))]);
    const keys = [];
    for (let grew = true; grew;) {
      grew = false;
      let whens;
      try { whens = everyWhen(keys); } catch (e) { throw new Error(`${e.message} (the props found so far: the search for more stopped there)`); }
      for (const w of whens) {
        const here = sigAt(w), open = (k) => !keys.includes(k);
        const flips = [...candidates.filter(open).flatMap((k) => valuesOf(k).filter((x) => x !== D[k]).map((x) => ({ [k]: x }))),
          ...joined.map((j) => Object.fromEntries(Object.entries(j).filter(([k]) => open(k) && c.props[k])))];
        for (const f of flips) {
          if (!Object.keys(f).length) continue;
          const there = sigAt({ ...w, ...f });
          if (there === here) continue;
          for (const k of Object.keys(f)) if (open(k)) { const g = { ...f }; delete g[k]; if (sigAt({ ...w, ...g }) !== there) { keys.push(k); grew = true; } }
        }
      }
    }
    const drawings = everyWhen(keys).map((w) => ({ w, same: placesIn(expand(c, { ...D, ...w }), box, name) }));
    // (one place for each namesake over every drawing of two or more, and one namesake for each place)
    const place = new Map(), at = new Map();
    let agreed = drawings.every((x) => x.same) && drawings.some((x) => x.same.length > 1);
    for (const { same } of agreed ? drawings : []) if (same.length > 1) same.forEach((k, i) => {
      if ((place.has(k) && place.get(k) !== i + 1) || (at.has(i + 1) && at.get(i + 1) !== k)) agreed = false;
      place.set(k, i + 1); at.set(i + 1, k);
    });
    if (!agreed || !group.every((k) => place.has(k))) continue;
    // (a drawing that numbers them otherwise needs its own paths, matched by the words its props are spelt with in
    // variant names: where one of them has none, they are left one path, refused, never numbered for some variants only)
    const moves = drawings.some((d) => placed(group, d.same, place).some((k, i) => place.get(k) !== i + 1));
    if (moves && !keys.every((k) => wordOf[k])) { unnumbered.push({ id: group[0], why: `they are moved by ${keys.filter((k) => !wordOf[k]).join(', ')}, which no variant name spells` }); continue; }
    for (const [k, i] of place) repeats.set(k, i);
    if (moves) numbered.push({ group, box, name, keys });
  }
  const pathWith = (id, places) => { const a = drawnIn(id), names = []; for (let up = id; up && up !== 'root'; up = parentOf(up)) names.unshift(places.has(up) ? `${baseOf(up, a)}${places.get(up) > 1 ? `#${places.get(up)}` : ''}` : nameOf(up, a)); return names.join(' > '); };
  const pathOf = (id) => pathWith(id, repeats);
  // why a path two namesakes keep is left one, for the reading to say where it refuses it
  // (two groups whose paths come to one, namesakes inside namesakes left one path, each say theirs)
  const whyOne = {};
  for (const { id, why } of unnumbered) { const p = pathOf(id); if (!(whyOne[p] || '').split('; ').includes(why)) whyOne[p] = whyOne[p] ? `${whyOne[p]}; ${why}` : why; }
  const layers = {}, byId = {}, vals = new Map();
  // (the library kept on it, as to-code's heldOf keeps it, for what a placed component draws open)
  const mains = Object.assign((name, key = null) => placedOf(library, { component: name, key }), { library });
  // what this component puts in a placed component's slot, at any depth there: that slot's selector, then each box's own
  // hook down to it; inside an instance it puts there, that instance's own (not read here)
  const fillSelector = (id) => {
    const chainUp = [];
    for (let up = id; up; up = (parts.get(up) || {}).e?.parent) {
      const e = (parts.get(up) || {}).e || {}, p = (parts.get(e.parent) || {}).e || {};
      chainUp.unshift(up);
      if (p.kind === 'slot') { const s = nestedSelector(c, n, e.parent, mains, library); if (!s) return null; if (chainUp.slice(0, -1).some((k) => ((parts.get(k) || {}).e || {}).kind === 'instance')) return null; return [s, ...chainUp.map((k) => n.part(partSeg(c, copyOf(c, k) || k)))].join(' > '); }
    }
    return null;
  };
  for (const x of parts.values()) {
    if (x.id === 'root') continue;
    // a part the contract keeps inside a placed component is an override there: read where the sheet writes it
    // and what it puts in a placed component's slot (a menu's items), by its own hook under that slot
    const nested = (x.inside && x.slotted && fillSelector(x.id)) || (x.inside && nestedSelector(c, n, x.id, mains, library)) || (x.inside && framework === 'web-components' && copySelector(c, n, x.id, mains, library)) || (x.inside && sampleSelector(c, n, x.id, mains, library));
    // (one in an instance a variant detaches is this component's own there: read by the hook the markup draws it with)
    // (only where the layer is drawn nowhere but there: elsewhere it is the placed component's, skipped as before)
    const free = x.inside && !nested && detachedHost(c, x.id);
    const own = free && partSelector(c, n, x.id, x, library);
    // (a layer of the project's own icon drawn through its icon component, ownIconOf: that component's, which draws as
    // one box)
    let iconUp = null;
    // (or drawn in place, its stored SVG, which a reading takes as one box: glyphBox)
    for (let up = x.e.parent; up && up !== 'root' && !iconUp; up = ((parts.get(up) || {}).e || {}).parent) if (ownIcons.has(up)) iconUp = up;
    const at = iconUp ? { skip: `drawn by the project's ${framework === 'kirby' ? 'icon component' : 'stored icon'}, in ${partName(iconUp)}` } : nested ? nested : own && own.startsWith(`${root} > `) ? `${root}${detachedWhere(c, n, x.id, { settings, mains, library })}${own.slice(root.length)}` : x.inside ? { skip: `drawn by ${((parts.get(x.inside) || {}).e || {}).component}, compared in its own mapping` }
      // (a sample in a placed component's slot, where this one puts nothing there: that component's to draw)
      : x.slotted && (parts.get(x.slotted) || {}).inside ? { skip: 'a sample of what a caller puts in the slot' }
      : x.pointerOnly && !x.ring ? { skip: 'drawn only at a pointer state: frontend-build adds it' }
      : partSelector(c, n, x.id, x, library);
    // (a path another part already holds keeps that one, the first in the tree as the store spells it plainly: parts a
    // variant adds under the same name, a shortcut's second icon beside its first, never take the first one's path; but
    // a selector takes the place of a skip, which reads nothing there)
    if (!(pathOf(x.id) in layers) || (typeof at === 'string' && typeof layers[pathOf(x.id)] !== 'string')) layers[pathOf(x.id)] = at;
    // each part's selector by its id too (not in the mapping written): a stored path may be two parts never drawn
    // together, where the self leg needs each one's own (from-code swapPartsOf)
    if (typeof at === 'string') byId[x.id] = at; else vals.set(x.id, at);
  }
  // a layer the markup adds inside a placed instance, where that component has no part for it (insideOf's `add`): read
  // under the part it is added to, by the name it is drawn with (a web component's alone: React and a snippet keep the gap)
  if (framework === 'web-components') {
    const added = new Set(), redrawn = new Set(), mainOf = (name, key) => placedOf(library, { component: name, key });
    for (const when of [D, ...(c.variants || []).filter((v) => !pointerWords(c, v.when)).map((v) => ({ ...D, ...(v.when || {}) }))]) {
      const a = expand(c, when);
      for (const id of Object.keys(a)) { if (a[id].kind !== 'instance') continue; let up = a[id].parent; while (up && a[up] && a[up].kind !== 'instance') up = a[up].parent; if (!up || !a[up]) insideOf(a, id, mainOf, { whole: wholeIn(a, mainOf), added, redrawn, library, settings, opened: foreignOpened(c, library), refuse: (why, l, at) => refusedIn.push(l ? `${partName(at)}: ${why}` : why) }); }
    }
    // (one a variant also draws in the instance detached, a frame of this component's own (detachedHost), is read at
    // either hook: the frame's matches nothing where the instance is placed and the layer added inside it; the two are
    // never drawn at one combination, so the list matches one. Its added hook is built from its parent's added one)
    const both = new Set([...parts.values()].filter((x) => added.has(x.id) && !redrawn.has(x.id) && typeof layers[pathOf(x.id)] === 'string' && detachedHost(c, x.id)).map((x) => x.id));
    const addedAt = (id) => { const e = (parts.get(id) || {}).e || {}, up = e.parent && (both.has(e.parent) ? addedAt(e.parent) : selOf(e.parent)); return up ? `${up} > ${n.part(camel(id.split('/').pop()).replace(/[A-Z]/g, (x) => `-${x.toLowerCase()}`))}` : null; };
    const selOf = (id) => byId[id] || (added.has(id) && addedAt(id));
    // (a layer under a part the holder draws open in another's place is its, never the placed component's part there)
    for (const id of redrawn) delete byId[id];
    const framed = new Map([...both].map((id) => [id, addedAt(id)]));
    for (const x of parts.values()) if (added.has(x.id) && (typeof layers[pathOf(x.id)] !== 'string' || redrawn.has(x.id))) {
      const at = selOf(x.id);
      if (at) { layers[pathOf(x.id)] = at; byId[x.id] = at; }
      // (one with no hook to read it by keeps none of the placed component's part's either: said as a skip)
      else if (redrawn.has(x.id)) vals.set(x.id, layers[pathOf(x.id)] = { skip: 'drawn open by this component in a placed component\'s part, with no hook of its own to read it by' });
    }
    for (const [id, at] of framed) if (at && at !== layers[pathOf(id)]) layers[pathOf(id)] = byId[id] = `${layers[pathOf(id)]}, ${at}`;
  }
  // a part a placed component draws a copy of per pointer state of its own (to-code's pointerWithOf, of that component:
  // a select's caret at its focus), inside an instance of it here: read as the copy that component's own sheet shows,
  // by the state the instance is at (the reader forces it there where the design passes it, from-code forwardedAt), the
  // rest's where it is at none; never the first copy, hidden at that state. Its own sheet does the showing, so nothing
  // here styles past the instance (code-standard rule 5). One this component draws a copy of itself is read below.
  // (an instance inside one this component copies itself, or itself copied, stays read as below: its copy's rest copy
  // inside, a gap not closed here)
  // (`lastOf`: at two states at once, focused and focused from the keyboard, the copy the sheet shows is the later one's)
  const lastOf = (all, u, at) => at(u) + all.slice(all.indexOf(u) + 1).map((v) => `:not(${at(v)})`).join('');
  const mine = pointerWithOf(c, settings, mains), openedOnce = new Map();
  const inMine = (h) => [...mine.keys()].some((k) => h === k || h.startsWith(`${k}/`));
  for (const h of Object.keys(byId)) {
    // (the placed one as its own mapping reads it: another library's instances in it drawn open, toParity's `opened`)
    const e = (parts.get(h) || {}).e || {}, held = e.kind === 'instance' && mains(e.component, e.key ?? null), hs = byId[h];
    const m = held && (openedOnce.get(held) || openedOnce.set(held, opened(held, library)).get(held));
    if (!m || inMine(h) || typeof hs !== 'string' || hs.includes(',')) continue;
    const tm = placedSettings(m, mains, settings), nm = namer(m.folder || placedFolder(m), n.naming);
    for (const [cp, { key, at: states }] of pointerWithOf(m, tm, mains)) {
      const all = [...states], at = (v) => condition(m, nm, key, v, tm, mains, library), hook = nm.part(partSeg(m, cp));
      const shown = (k, s) => {
        const rel = k.slice(h.length + 1);
        if (!k.startsWith(`${h}/`) || (rel !== cp && !rel.startsWith(`${cp}/`)) || typeof s !== 'string' || s.includes(',') || !s.startsWith(`${hs} `)) return s;
        // (the copy's hook where it stands in the tail, whatever sits between it and the instance: a control, a wrapper)
        const tail = s.slice(hs.length), i = tail.lastIndexOf(hook), end = i + hook.length;
        if (i < 0 || /[\w-]/.test(tail[end] || '')) return s;
        return ['rest', ...all].map((u) => `${hs}${u === 'rest' ? all.map((v) => `:not(${at(v)})`).join('') : lastOf(all, u, at)}${tail.slice(0, end)}[data-pointer="${u}"]${tail.slice(end)}`).join(', ');
      };
      for (const k of Object.keys(byId)) {
        const was = byId[k], now = shown(k, was);
        if (now === was) continue;
        byId[k] = now;
        for (const L of Object.keys(layers)) if (layers[L] === was) layers[L] = now;
      }
    }
  }
  // a placed component the markup draws a copy of per pointer state (to-code's pointerWithOf): read as the copy the
  // sheet shows, the one whose state the root is at (the rest's where it is at none), it and every part inside it
  // (each state by the selector the sheet chooses it by, to-code's condition)
  for (const [cp, { key, at: states }] of pointerWithOf(c, settings, mains)) {
    const sel = byId[cp];
    if (typeof sel !== 'string' || !sel.startsWith(`${root} > `)) continue;
    // (`[data-pointer]` on the copy's hook, the host the markup puts it on, before the control inside it: a placed
    // button's native <button>)
    const tail = sel.slice(root.length), hookAt = ((h, i) => (i < 0 ? tail.length : i + h.length))(n.part(partSeg(c, cp)), tail.lastIndexOf(n.part(partSeg(c, cp)))), all = [...states], at = (v) => condition(c, n, key, v, settings, mains, library);
    const shown = (x) => (typeof x !== 'string' || (x !== sel && !x.startsWith(`${sel} `)) ? x
      : ['rest', ...all].map((u) => `${root}${u === 'rest' ? all.map((v) => `:not(${at(v)})`).join('') : lastOf(all, u, at)}${tail.slice(0, hookAt)}[data-pointer="${u}"]${tail.slice(hookAt)}${x.slice(sel.length)}`).join(', '));
    for (const k of Object.keys(layers)) layers[k] = shown(layers[k]);
    for (const k of Object.keys(byId)) byId[k] = shown(byId[k]);
  }
  // the paths a variant that draws fewer namesakes numbers otherwise (the second alone is plain there), each by the part
  // the store puts at it there: the namesakes it draws by their order, then the rest in their own, so a path it leaves
  // undrawn names one it does not draw and its absence is measured. Matched by the props that move them, a value
  // the variant names leave out at the default ([null, word]). Every group that moves is placed in each drawing at once,
  // so namesakes inside namesakes (a Label a boolean adds inside a Button another moves) each have their place there,
  // where one entry per group wrote the other's paths at its default numbering and the last laid over the first
  const layersWhen = [];
  const valueAt = (id) => (typeof byId[id] === 'string' ? byId[id] : vals.get(id));
  const keysAll = [...new Set(numbered.flatMap((g) => g.keys))];
  const whensAll = numbered.length ? everyWhen(keysAll) : [];
  const moved = new Set(numbered.flatMap((g) => g.group));
  const under = [...parts.keys()].filter((id) => { for (let up = id; up && up !== 'root'; up = parentOf(up)) if (moved.has(up)) return true; return false; });
  for (const w of whensAll) {
    const a = expand(c, { ...D, ...w }), places = new Map(repeats);
    for (const { group, box, name } of numbered) placed(group, placesIn(a, box, name) || [], repeats).forEach((k, i) => places.set(k, i + 1));
    if ([...moved].every((k) => places.get(k) === repeats.get(k))) continue;
    const over = {};
    for (const id of under) { const p = pathWith(id, places), v = valueAt(id); if (v !== undefined && JSON.stringify(layers[p]) !== JSON.stringify(v)) over[p] = v; }
    if (Object.keys(over).length) layersWhen.push(...named(keysAll, w).map((when) => ({ when, layers: over })));
  }
  return Object.defineProperties({ storyId: storyIdOf(titleOf(c, platform), 'Default'), root, state: root, axes, layers, ...(layersWhen.length && { layersWhen }), ...(unnumbered.length && { unnumbered: whyOne }), waivers: {} }, { byId: { value: byId }, refused: { value: refusedIn }, paths: { value: Object.fromEntries([...parts.keys()].map((id) => [id, pathOf(id)])) } });
}

/* The stories: the component at its defaults, and one for each value and each yes-or-no the contract draws, the
   accessibility check failing the run (knowledge/code/react.md, *Stories in CSF3*). */
export function toStories(c, folder, framework, { library = {}, platform = null, storybook = '@storybook/react', settings = HOUSE } = {}) {
  const name = exportOf(c, true);
  const props = propsOf(c, library, JS, settings);
  const shown = props.filter((x) => !['node', 'event', 'value'].includes(x.type));
  const args = Object.fromEntries(shown.map((x) => [x.name, x.default]));
  // (no aria-label for a control with no words: what it does no design says, unsaidOf's gap; never its name)
  const stories = [['Default', {}]];
  // (and the types a React file imports, which no story's name takes)
  const typed = framework === 'react' ? ['Meta', 'StoryObj'] : [], seen = new Set(['Default', ...typed]);
  const add = (id, a) => { let s = id.replace(/[^\w$]/g, ''); if (!IDENT.test(s)) s = `S${s}`; while (seen.has(s)) s += '_'; seen.add(s); stories.push([s, a]); };
  for (const x of shown) {
    if (x.type === 'enum') for (const v of x.values) { if (v !== x.default) add(`${cap(x.name)}${cap(String(v))}`, { [x.name]: v }); }
    else if (x.type === 'boolean') add(x.default ? `No${cap(x.name)}` : cap(x.name), { [x.name]: !x.default });
  }
  const title = titleOf(c, platform);
  const each = stories.map(([s, a]) => (framework === 'react' ? `export const ${s}: Story = ${Object.keys(a).length ? `{ args: ${str(a)} }` : '{}'};` : `export const ${s} = ${Object.keys(a).length ? `{ args: ${str(a)} }` : '{}'};`)).join('\n');
  // (the component imported under another name where the file has its own already: a story, Default or a boolean's, or a type)
  const to = importNames([...typed, 'Story', ...stories.map(([s]) => s)])(folder, name);
  if (framework === 'react') return [`/* ${BANNER} */`, `import type { ${typed.join(', ')} } from '${storybook}';`, `import { ${importSaid(name, to)} } from './${folder}';`, '',
    `const meta = { title: ${str(title)}, component: ${to}, args: ${str(args)}, parameters: { a11y: { test: 'error' } } } satisfies Meta<typeof ${to}>;`,
    `export default meta;`, `type Story = StoryObj<typeof meta>;`, '', each, ''].join('\n');
  return [`/* ${BANNER} */`, `import { ${fnOf(c)} } from './${folder}.js';`, '',
    `export default { title: ${str(title)}, render: (args) => ${fnOf(c)}(args), args: ${str(args)}, parameters: { a11y: { test: 'error' } } };`, '', each, ''].join('\n');
}

/* Why a framework's markup cannot be written to a naming, or null: the one check, the CLI's and the contract editor's
   Settings and Push to code alike. */
export function namingFault(framework, naming) {
  if (!naming || naming.kind !== NAMING[framework]) return `${framework} markup is written to ${NAMING[framework]} naming: set styles.naming's kind to "${NAMING[framework]}"`;
  if (framework === 'web-components' && !PREFIX.test(naming.prefix || '')) return 'a custom element\'s name needs a hyphen: set a prefix that ends in one, such as "ds-"';
  // the scaffold's snippet folder and helper are the prefix without its hyphen (snippet('ds/button'), ds_attrs())
  if (framework === 'kirby' && !/^[a-z][a-z0-9]*-$/.test(naming.prefix || '')) return 'a Kirby snippet\'s element is its prefix and folder, the prefix one word and a hyphen, as the scaffold\'s: such as "ds-"';
  return null;
}

/* Every file one component's folder gets, by name. */
/* Where a React project's story types come from: its Storybook framework's package (Storybook, *Writing stories in
   TypeScript*), as its .storybook/main says it (`main`, that file's source, or null where it has none: its `framework`,
   a name, a call around one, or an object whose `name` is either, read off the text with its comments out, never run;
   a name built at run time, `${…}`, is none); else one its package.json names, of the frameworks Storybook ships for
   React; else the renderer's own, @storybook/react. `from` says which, and `notice` what was not read where it was looked
   for, so a fallback is said, never silent. */
const STORYBOOK = ['@storybook/nextjs-vite', '@storybook/nextjs', '@storybook/react-vite', '@storybook/react-webpack5'];
// (the source with its comments blanked, strings kept: a `//` inside a string is no comment)
const uncommented = (src) => {
  let out = '', q = null;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (q) { out += ch; if (ch === '\\') { out += src[++i] || ''; } else if (ch === q) q = null; continue; }
    if (ch === '"' || ch === "'" || ch === '`') { q = ch; out += ch; continue; }
    if (ch === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; out += '\n'; continue; }
    if (ch === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? src.length : e + 1; out += ' '; continue; }
    out += ch;
  }
  return out;
};
// (where the bracket opened at `i` closes, strings skipped; -1 where it does not)
const closing = (s, i) => {
  let depth = 0, q = null;
  for (let k = i; k < s.length; k++) {
    const ch = s[k];
    if (q) { if (ch === '\\') k++; else if (ch === q) q = null; continue; }
    if (ch === '"' || ch === "'" || ch === '`') q = ch;
    else if ('({['.includes(ch)) depth++;
    else if (')}]'.includes(ch) && --depth === 0) return k;
  }
  return -1;
};
// (where the string opened at `i` closes, its escapes honoured; -1 where it does not. A template literal ends at its
// next backtick, one inside a `${…}` too: a main whose framework is built in one is not read, and says so)
const stringEnd = (s, i) => { for (let k = i + 1; k < s.length; k++) { if (s[k] === '\\') k++; else if (s[k] === s[i]) return k; } return -1; };
// (the package name a value at `i` says: a string, the first argument of a call, an object's top-level `name`)
const nameAt = (s, i) => {
  while (/\s/.test(s[i] || '')) i++;
  const q = s[i];
  if (q === '"' || q === "'" || q === '`') { const m = new RegExp(`^${q}((?:\\\\.|[^${q}\\\\])*)${q}`).exec(s.slice(i)); return m && !m[1].includes('${') ? m[1] : null; }
  const call = /^[\w$.]+\s*\(/.exec(s.slice(i));
  if (call) return nameAt(s, i + call[0].length);
  if (q !== '{') return null;
  const end = closing(s, i);
  if (end < 0) return null;
  for (let k = i + 1; k < end; k++) {
    // (a name key, quoted or bare, before a string is skipped as a value)
    const named = /^(["']?)name\1\s*:/.exec(s.slice(k));
    if (named && !/[\w$]/.test(s[k - 1] || '')) return nameAt(s, k + named[0].length);
    if ('({['.includes(s[k]) || s[k] === '"' || s[k] === "'" || s[k] === '`') { const e = '({['.includes(s[k]) ? closing(s, k) : stringEnd(s, k); if (e < 0) return null; k = e; continue; }
  }
  return null;
};
export function storybookOf(pkg = {}, main = null) {
  const src = main == null ? '' : uncommented(main), at = /["']?\bframework["']?\s*:/.exec(src), said = at && nameAt(src, at.index + at[0].length);
  if (said) return { name: said, from: '.storybook/main', notice: null };
  const deps = { ...pkg.dependencies, ...pkg.devDependencies }, dep = STORYBOOK.find((x) => deps[x]);
  const why = main == null ? 'no .storybook/main' : `.storybook/main names no framework it can read${at ? ' (one built at run time, or not a name)' : ''}`;
  return dep ? { name: dep, from: 'package.json', notice: `stories typed from ${dep}, which package.json names: ${why}` }
    : { name: '@storybook/react', from: null, notice: `stories typed from @storybook/react, the renderer's own: ${why}, and package.json names none of ${STORYBOOK.join(', ')}` };
}
