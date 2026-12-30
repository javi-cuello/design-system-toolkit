/* The React and web component writers (stage-0-m2-button.md step 6): each component of the contract as a .tsx and a
   custom element's module, beside the stylesheet css.mjs writes, and made.json naming them (the tests' REFERENCE.md,
   make). They read the contract and the table alone; nothing is copied from a stored component, and a field the
   contract leaves silent is refused by its place, never filled (toolkit-standard §D 15). The same contract gives the
   same bytes. Options are the root's data attributes, read by the stylesheet; an option a table row names under `html`
   is that HTML attribute on the root instead. */
import path from 'node:path';
import { FILE } from '../contract.mjs';
import { implicitRole } from '../../shared/kb-facts.mjs';
import { htmlNames } from '../../shared/web-names.mjs';
import { at, faultList, grouped, partClass, rootsOf, writeCss } from './css.mjs';

/* An attribute name: one or more characters other than controls, space, `"`, `'`, `>`, `/`, `=` and noncharacters
   (https://html.spec.whatwg.org/multipage/syntax.html#attributes-2). */
const ATTRIBUTE_NAME = /^[^\u0000-\u0020\u007F-\u009F"'>/=\uFDD0-\uFDEF\uFFFE\uFFFF]+$/u;

/* An element's tag name: ASCII alphanumerics, a letter first (HTML standard, syntax: start tags), or a valid custom
   element name. The first letter is lower-case: JSX reads a capital first letter as a component, not an element
   ("an intrinsic element always starts with a lowercase letter", https://www.typescriptlang.org/docs/handbook/jsx.html#intrinsic-elements).
   Capitals after it stay: SVG's element names are camelCase, such as clipPath and linearGradient, and the HTML parser
   restores that case (the rules for parsing tokens in foreign content, its table of SVG tag names,
   https://html.spec.whatwg.org/multipage/parsing.html#parsing-main-inforeign), so lower-casing them would name another
   element in JSX. */
const ELEMENT_NAME = /^[a-z][A-Za-z0-9]*$/;
/* A valid custom element name, held to its ASCII subset: a lowercase letter, then lowercase letters, digits, `-`, `.`
   and `_`, with a hyphen (HTML standard, valid custom element name). The eight names it reserves are refused by
   customElements.define itself, not listed here. */
const CUSTOM_ELEMENT = /^[a-z][a-z0-9._]*-[a-z0-9._-]*$/;
const validTag = (t) => CUSTOM_ELEMENT.test(t);
/* A JavaScript binding name, reserved words refused: asked of the language itself, which owns the grammar. */
const bindable = (name) => { try { new Function(`let ${name};`); return /^[A-Za-z_$][\w$]*$/.test(name); } catch { return false; } };

/* The table's word for the role row. */
const ROLE_WORD = 'role';

const words = (name) => String(name).split(/\s+/).filter(Boolean);
/* One file name in the made folder: a non-empty string with no path separator, neither `.` nor `..`. */
const oneName = (f) => typeof f === 'string' && f !== '' && f !== '.' && f !== '..' && !/[/\\\0]/.test(f);

/* One component's shape, read from its facts: → { id, name, exportName, tag, root, parts, options, ... } or faults. */
function shapeOf(id, c, icons, rows, say) {
  const comps = c.component || [];
  if (comps.length !== 1) { say(`${FILE}: /facts`, `${id} has ${comps.length} component facts naming it, not one`); return null; }
  const comp = comps[0];
  /* A part, its placed component and its text are each stated once: a second fact for one part is refused by its
     place, never written over the first. */
  for (const kind of ['part', 'placed', 'text']) {
    const seen = new Set();
    for (const f of c[kind] || []) { if (seen.has(f.part)) say(at(f.i), `a second ${kind} fact for the part ${f.part} of ${id}`); seen.add(f.part); }
  }
  const w = words(comp.value.name);
  /* A custom element's name holds a hyphen (HTML standard, valid custom element name): a one-word name gives none. */
  if (w.length < 2) say(at(comp.i, 'value', 'name'), `the name ${JSON.stringify(comp.value.name)} gives no custom element name, which needs two words`);
  const exportName = w.map((x) => x[0].toUpperCase() + x.slice(1)).join('');
  const tag = w.map((x) => x.toLowerCase()).join('-');
  if (!bindable(exportName)) say(at(comp.i, 'value', 'name'), `the name ${JSON.stringify(comp.value.name)} gives ${JSON.stringify(exportName)}, not a JavaScript name to export`);
  if (w.length >= 2 && !validTag(tag)) say(at(comp.i, 'value', 'name'), `the name ${JSON.stringify(comp.value.name)} gives ${JSON.stringify(tag)}, not a valid custom element name`);
  const parts = new Map((c.part || []).map((p) => [p.part, p]));
  const roots = rootsOf(c);
  if (roots.length !== 1) { say(`${FILE}: /facts`, `${id} has ${roots.length} root parts, not one`); return null; }
  const placed = new Map((c.placed || []).map((p) => [p.part, p]));
  for (const p of parts.values()) if (!p.value.element && !placed.has(p.part)) say(at(p.i, 'value', 'element'), `the part ${p.part} of ${id} names no element and places nothing`);
  for (const p of parts.values()) if (p.value.element && !(ELEMENT_NAME.test(p.value.element) || validTag(p.value.element))) say(at(p.i, 'value', 'element'), `the element ${JSON.stringify(p.value.element)} of ${p.part} is not an element name with a lower-case first letter`);
  /* The HTML attribute names the table carries: every row's html but the role row's, whose html are role values, a
     set of their own (a setting named button or none is no attribute). */
  const htmlRow = new Set(rows.filter((r) => r.word !== ROLE_WORD).flatMap((r) => [].concat(r.html || [])));
  const options = (c.option || []).map((o) => ({ ...o, html: htmlRow.has(o.name) }));
  for (const a of c.attribute || []) if (!ATTRIBUTE_NAME.test(a.name)) say(at(a.i, 'name'), `the attribute name ${JSON.stringify(a.name)} of ${a.part} is not a valid HTML attribute name`);
    else if (parts.get(a.part)?.value.element && jsxName(a.name, parts.get(a.part).value.element) === null) say(at(a.i, 'name'), `the attribute ${JSON.stringify(a.name)} of ${a.part} has no JSX name react-dom's possibleStandardNames settles`);
  for (const o of options) if (!['string', 'enum', 'boolean'].includes(o.value.type)) say(at(o.i, 'value', 'type'), `the option type ${JSON.stringify(o.value.type)} of ${o.name} is not one make writes`);
  for (const o of options) if (o.value.type === 'enum' && (!Array.isArray(o.value.values) || !o.value.values.length)) say(at(o.i, 'value', 'values'), `the enum ${o.name} states no values, and none are made up`);
  for (const t of c.text || []) if (!options.some((o) => o.name === t.value.prop)) say(at(t.i, 'value', 'prop'), `the part ${t.part} shows ${JSON.stringify(t.value.prop)}, which is no option of ${id}`);
  /* An option is a React prop and a custom element's attribute or property: a JavaScript name, never className, the
     React root's own. An event's handler, on<Name>, is one too. */
  for (const o of options) if (!bindable(o.name) || o.name === 'className') say(at(o.i, 'name'), `the option ${JSON.stringify(o.name)} of ${id} is not a JavaScript name make can bind`);
  for (const e of c.event || []) if (!bindable(e.name) || !bindable(onName(e.name))) say(at(e.i, 'name'), `the event ${JSON.stringify(e.name)} of ${id} gives no JavaScript handler name`);
  /* The role sits on the part its fact names; its settings are that part's HTML attributes, each one a table row
     carries under html, or refused by its place. */
  const roleFacts = c.role || [];
  if (roleFacts.length !== 1) say(`${FILE}: /facts`, `${id} has ${roleFacts.length} role facts, not one`);
  const role = roleFacts[0];
  /* The role's value is one the table's role row (the row whose word is role, as a look names its row by its word)
     holds under html, or refused by its place. It is written as the part's role attribute unless the part's element
     has that role already, read from its one owner, kb-facts.mjs implicitRole: ARIA in HTML's document conformance
     says not to set an element's implicit role. An element of no implicit role has its role written. */
  const roleRow = rows.find((r) => r.word === ROLE_WORD);
  const roles = new Set([].concat(roleRow?.html || []));
  if (role && !roleRow) say(at(role.i, 'value', 'is'), `the table has no ${ROLE_WORD} row, so the role is not written`);
  else if (role && !(typeof role.value.is === 'string' && roles.has(role.value.is))) say(at(role.i, 'value', 'is'), `the role ${JSON.stringify(role.value.is)} is not in the table's ${ROLE_WORD} row, and none is made up`);
  const element = role ? parts.get(role.part)?.value.element : undefined;
  const implicit = element ? implicitRole(element) : null;
  const own = role ? Object.entries(role.value).filter(([k]) => k !== 'is') : [];
  const settings = role ? [...(implicit === role.value.is ? [] : [['role', role.value.is]]), ...own] : [];
  for (const [k] of own) if (!htmlRow.has(k)) say(at(role.i, 'value', k), `the role's setting ${k} is no HTML name of a table row`);
    else if (element && jsxName(k, element) === null) say(at(role.i, 'value', k), `the role's setting ${k} has no JSX name react-dom's possibleStandardNames settles`);
  /* The component's file: its file fact, the contract's own name for it, or refused by its place; never its export
     name. Every file make writes sits beside the others in the made folder, so a file name is one name there. */
  const fileFacts = c.file || [];
  if (fileFacts.length !== 1) say(`${FILE}: /facts`, `${id} has ${fileFacts.length} file facts, not one, and no file name is made up`);
  const file = fileFacts.length === 1 ? fileFacts[0].value : null;
  if (fileFacts.length === 1 && !oneName(file)) say(at(fileFacts[0].i, 'value'), `the file name ${JSON.stringify(file)} is not one name in the made folder`);
  /* An icon is the component its icon fact ties it to (the tests' REFERENCE.md, C.icon: linked by key, never by name). */
  const icon = icons.filter((x) => x.component === id);
  if (icon.length > 1) say(at(icon[1].i, 'component'), `two icons are tied to ${id}`);
  if (icon.length && (typeof icon[0].value.import !== 'string' || !icon[0].value.import)) say(at(icon[0].i, 'value', 'import'), `the icon ${icon[0].name} names no file to import, and none is made up`);
  /* The import is a path from the made folder (icons.json's about): one that leaves it is refused, and one that stays
     must name the file make writes for the component, or the made code imports a file nobody wrote. */
  else if (icon.length) {
    const imp = icon[0].value.import, norm = path.posix.normalize(imp);
    if (path.posix.isAbsolute(imp) || norm === '..' || norm.startsWith('../')) say(at(icon[0].i, 'value', 'import'), `the icon ${icon[0].name}'s import ${JSON.stringify(imp)} resolves outside the made folder`);
    else if (file !== null && norm !== file) say(at(icon[0].i, 'value', 'import'), `the icon ${icon[0].name}'s import ${JSON.stringify(imp)} names no file make writes: ${id}'s file is ${JSON.stringify(file)}`);
  }
  return {
    id, exportName, tag, file, fileAt: fileFacts.length === 1 ? at(fileFacts[0].i, 'value') : null, root: roots[0], parts, placed, options,
    attrs: c.attribute || [], text: new Map((c.text || []).map((t) => [t.part, t])), role, rolePart: role?.part, settings,
    events: c.event || [],
  };
}

const kids = (s, part) => [...s.parts.values()].filter((p) => p.value.parent === part).sort((a, b) => a.value.order - b.value.order);
const attrsOf = (s, part) => s.attrs.filter((a) => a.part === part).map((a) => [a.name, a.value]);

/* An event the contract hands on when a part is pressed: the DOM's click, which a press of a button fires (HTML
   standard, activation behaviour). → [{ name, part }] or faults. */
function eventsOf(s, say) {
  return s.events.flatMap((e) => {
    const [part, act] = String(e.value.from).split('.');
    if (act !== 'press' || !s.parts.has(part)) { say(at(e.i, 'value', 'from'), `the event ${e.name} comes from ${JSON.stringify(e.value.from)}, which make cannot hand on`); return []; }
    return [{ name: e.name, part }];
  });
}
const onName = (name) => `on${name[0].toUpperCase()}${name.slice(1)}`;

/* An attribute's name as a JSX prop, or null where React does not settle it (refused by its place, never passed
   through). The owner of the spelling is react-dom itself: its development build warns on any prop whose lower case is a
   key of its possibleStandardNames table and which is not spelled as that key's value ("Invalid DOM property"),
   react-dom@19.3.1, cjs/react-dom-client.development.js:3166 (the check) and :27207-27702 (the table, HTML and SVG
   alike). aria-* and data-* keep their hyphens, and a custom element takes its attributes as written
   (https://react.dev/reference/react-dom/components/common, the props list). A name the table holds is its spelling
   there; one it does not hold, with a hyphen or a colon, is camelCased (React writes DOM props camelCase,
   https://react.dev/reference/react-dom/components): stroke-width is strokeWidth. A one-word name the table does not
   hold is SVG's own spelling on an SVG element (one HTML's element names, web-names.mjs, do not hold), and refused on
   an HTML element. */
/* The table's distinct values, in its order, from react-dom@19.3.1, cjs/react-dom-client.development.js:27207-27702.
   Each value's lower case is a key of the table naming it; test-make.mjs fails if the installed react-dom differs. */
export const REACT_STANDARD_NAMES = [
  'accept', 'acceptCharset', 'accessKey', 'action', 'allowFullScreen', 'alt', 'as', 'async', 'autoCapitalize',
  'autoComplete', 'autoCorrect', 'autoFocus', 'autoPlay', 'autoSave', 'capture', 'cellPadding', 'cellSpacing',
  'challenge', 'charSet', 'checked', 'children', 'cite', 'className', 'classID', 'cols', 'colSpan', 'content',
  'contentEditable', 'contextMenu', 'controls', 'controlsList', 'coords', 'credentialless', 'crossOrigin',
  'dangerouslySetInnerHTML', 'data', 'dateTime', 'default', 'defaultChecked', 'defaultValue', 'defer', 'dir',
  'disabled', 'disablePictureInPicture', 'disableRemotePlayback', 'download', 'draggable', 'encType', 'enterKeyHint',
  'fetchPriority', 'htmlFor', 'form', 'formMethod', 'formAction', 'formEncType', 'formNoValidate', 'formTarget',
  'frameBorder', 'headers', 'height', 'hidden', 'high', 'href', 'hrefLang', 'httpEquiv', 'icon', 'id', 'imageSizes',
  'imageSrcSet', 'inert', 'innerHTML', 'inputMode', 'integrity', 'is', 'itemID', 'itemProp', 'itemRef', 'itemScope',
  'itemType', 'keyParams', 'keyType', 'kind', 'label', 'lang', 'list', 'loop', 'low', 'manifest', 'marginWidth',
  'marginHeight', 'max', 'maxLength', 'media', 'mediaGroup', 'method', 'min', 'minLength', 'multiple', 'muted',
  'name', 'noModule', 'nonce', 'noValidate', 'open', 'optimum', 'pattern', 'placeholder', 'playsInline', 'poster',
  'preload', 'profile', 'radioGroup', 'readOnly', 'referrerPolicy', 'rel', 'required', 'reversed', 'role', 'rows',
  'rowSpan', 'sandbox', 'scope', 'scoped', 'scrolling', 'seamless', 'selected', 'shape', 'size', 'sizes', 'span',
  'spellCheck', 'src', 'srcDoc', 'srcLang', 'srcSet', 'start', 'step', 'style', 'summary', 'tabIndex', 'target',
  'title', 'type', 'useMap', 'value', 'width', 'wmode', 'wrap', 'about', 'accentHeight', 'accumulate', 'additive',
  'alignmentBaseline', 'allowReorder', 'alphabetic', 'amplitude', 'arabicForm', 'ascent', 'attributeName',
  'attributeType', 'autoReverse', 'azimuth', 'baseFrequency', 'baselineShift', 'baseProfile', 'bbox', 'begin', 'bias',
  'by', 'calcMode', 'capHeight', 'clip', 'clipPath', 'clipPathUnits', 'clipRule', 'color', 'colorInterpolation',
  'colorInterpolationFilters', 'colorProfile', 'colorRendering', 'contentScriptType', 'contentStyleType', 'cursor',
  'cx', 'cy', 'd', 'datatype', 'decelerate', 'descent', 'diffuseConstant', 'direction', 'display', 'divisor',
  'dominantBaseline', 'dur', 'dx', 'dy', 'edgeMode', 'elevation', 'enableBackground', 'end', 'exponent',
  'externalResourcesRequired', 'fill', 'fillOpacity', 'fillRule', 'filter', 'filterRes', 'filterUnits',
  'floodOpacity', 'floodColor', 'focusable', 'fontFamily', 'fontSize', 'fontSizeAdjust', 'fontStretch', 'fontStyle',
  'fontVariant', 'fontWeight', 'format', 'from', 'fx', 'fy', 'g1', 'g2', 'glyphName', 'glyphOrientationHorizontal',
  'glyphOrientationVertical', 'glyphRef', 'gradientTransform', 'gradientUnits', 'hanging', 'horizAdvX',
  'horizOriginX', 'ideographic', 'imageRendering', 'in2', 'in', 'inlist', 'intercept', 'k1', 'k2', 'k3', 'k4', 'k',
  'kernelMatrix', 'kernelUnitLength', 'kerning', 'keyPoints', 'keySplines', 'keyTimes', 'lengthAdjust',
  'letterSpacing', 'lightingColor', 'limitingConeAngle', 'local', 'markerEnd', 'markerHeight', 'markerMid',
  'markerStart', 'markerUnits', 'markerWidth', 'mask', 'maskContentUnits', 'maskType', 'maskUnits', 'mathematical',
  'mode', 'numOctaves', 'offset', 'opacity', 'operator', 'order', 'orient', 'orientation', 'origin', 'overflow',
  'overlinePosition', 'overlineThickness', 'paintOrder', 'panose1', 'pathLength', 'patternContentUnits',
  'patternTransform', 'patternUnits', 'pointerEvents', 'points', 'pointsAtX', 'pointsAtY', 'pointsAtZ', 'popover',
  'popoverTarget', 'popoverTargetAction', 'prefix', 'preserveAlpha', 'preserveAspectRatio', 'primitiveUnits',
  'property', 'r', 'radius', 'refX', 'refY', 'renderingIntent', 'repeatCount', 'repeatDur', 'requiredExtensions',
  'requiredFeatures', 'resource', 'restart', 'result', 'results', 'rotate', 'rx', 'ry', 'scale', 'security', 'seed',
  'shapeRendering', 'slope', 'spacing', 'specularConstant', 'specularExponent', 'speed', 'spreadMethod',
  'startOffset', 'stdDeviation', 'stemh', 'stemv', 'stitchTiles', 'stopColor', 'stopOpacity', 'strikethroughPosition',
  'strikethroughThickness', 'string', 'stroke', 'strokeDasharray', 'strokeDashoffset', 'strokeLinecap',
  'strokeLinejoin', 'strokeMiterlimit', 'strokeWidth', 'strokeOpacity', 'suppressContentEditableWarning',
  'suppressHydrationWarning', 'surfaceScale', 'systemLanguage', 'tableValues', 'targetX', 'targetY', 'textAnchor',
  'textDecoration', 'textLength', 'textRendering', 'to', 'transform', 'transformOrigin', 'typeof', 'u1', 'u2',
  'underlinePosition', 'underlineThickness', 'unicode', 'unicodeBidi', 'unicodeRange', 'unitsPerEm', 'unselectable',
  'vAlphabetic', 'values', 'vectorEffect', 'version', 'vertAdvY', 'vertOriginX', 'vertOriginY', 'vHanging',
  'vIdeographic', 'viewBox', 'viewTarget', 'visibility', 'vMathematical', 'vocab', 'widths', 'wordSpacing',
  'writingMode', 'x1', 'x2', 'x', 'xChannelSelector', 'xHeight', 'xlinkActuate', 'xlinkArcrole', 'xlinkHref',
  'xlinkRole', 'xlinkShow', 'xlinkTitle', 'xlinkType', 'xmlBase', 'xmlLang', 'xmlns', 'xmlSpace', 'xmlnsXlink', 'y1',
  'y2', 'y', 'yChannelSelector', 'z', 'zoomAndPan',
];
/* The table's keys that are not a value's lower case, nor camelCase to it (same file and lines). */
const REACT_OTHER_KEYS = { class: 'className', for: 'htmlFor', 'panose-1': 'panose1' };
const REACT_NAMES = new Map([
  ...REACT_STANDARD_NAMES.map((n) => [n.toLowerCase(), n]), ...Object.entries(REACT_OTHER_KEYS),
]);
/* svg and math are in HTML's element list but are foreign elements, SVG's and MathML's
   (https://html.spec.whatwg.org/multipage/syntax.html#elements-2), so their names are not HTML's. */
const HTML_ELEMENTS = new Set(htmlNames().names.filter((e) => e !== 'svg' && e !== 'math'));
export const jsxName = (name, element) => {
  if (CUSTOM_ELEMENT.test(element) || /^(aria|data)-/.test(name)) return name;
  const known = REACT_NAMES.get(name.toLowerCase());
  if (known) return known;
  if (/[-:]/.test(name)) return name.replace(/[-:]([a-z])/g, (_, c) => c.toUpperCase());
  return HTML_ELEMENTS.has(element) ? null : name;
};

/* ---- React ---- */

function react(s, shapes, say) {
  const events = eventsOf(s, say);
  const imports = [];
  const node = (p) => {
    const own = JSON.stringify(partClass(s.id, p.part, s.root.part));
    const cls = p === s.root ? `{[${own}, className].filter(Boolean).join(" ")}` : own;
    if (s.placed.has(p.part)) {
      const other = shapes.get(s.placed.get(p.part).value.component);
      if (!other) { say(at(s.placed.get(p.part).i, 'value', 'component'), `the placed component ${s.placed.get(p.part).value.component} is not in the contract`); return ''; }
      imports.push(`import { ${other.exportName} } from ${JSON.stringify(`./${other.file}`)};`);
      return `<${other.exportName} className=${cls} />`;
    }
    const a = [`className=${cls}`];
    if (p.part === s.rolePart) for (const [k, v] of s.settings) a.push(`${jsxName(k, p.value.element)}=${JSON.stringify(String(v))}`);
    if (p === s.root) {
      for (const o of s.options) {
        if (o.value.type === 'string') continue;
        a.push(o.html ? `${o.name}={${o.name}}` : `data-${o.name}={String(${o.name})}`);
      }
    }
    for (const e of events) if (e.part === p.part) a.push(`onClick={${onName(e.name)}}`);
    const lit = attrsOf(s, p.part);
    if (lit.length) a.push(`{...${JSON.stringify(Object.fromEntries(lit.map(([k, v]) => [jsxName(k, p.value.element), v])))}}`);
    const t = s.text.get(p.part);
    const inner = t ? `{${t.value.prop}}` : kids(s, p.part).map(node).join('');
    return `<${p.value.element} ${a.join(' ')}>${inner}</${p.value.element}>`;
  };
  const body = node(s.root);
  const types = s.options.map((o) => {
    const t = o.value.type === 'string' ? 'string' : o.value.type === 'boolean' ? 'boolean' : o.value.values.map((v) => JSON.stringify(v)).join(' | ');
    return `${o.name}${o.value.required ? '' : '?'}: ${t}`;
  });
  types.push(...events.map((e) => `${onName(e.name)}?: (event: unknown) => void`), 'className?: string');
  const names = s.options.map((o) => ('default' in o.value ? `${o.name} = ${JSON.stringify(o.value.default)}` : o.name));
  names.push(...events.map((e) => onName(e.name)), 'className');
  return `${imports.join('\n')}${imports.length ? '\n\n' : ''}export function ${s.exportName}({ ${names.join(', ')} }: { ${types.join('; ')} }) {\n  return ${body};\n}\n`;
}

/* ---- the web component ---- */

const wcProp = (o) => (o.value.type === 'boolean' && o.value.default === true ? { property: o.name } : { attribute: o.name });

function wc(s, shapes, say) {
  const events = eventsOf(s, say);
  const imports = [];
  const attrs = s.options.filter((o) => wcProp(o).attribute);
  const props = s.options.filter((o) => wcProp(o).property);
  let needed = false;
  /* An option's value in render(): an attribute's (a boolean by its presence), else its default; a property's. */
  const val = (o) => {
    if (wcProp(o).property) return `(this._${o.name} ?? ${JSON.stringify(o.value.default)})`;
    if (o.value.type === 'boolean') return `this.hasAttribute(${JSON.stringify(o.name)})`;
    if ('default' in o.value) return `(this.getAttribute(${JSON.stringify(o.name)}) ?? ${JSON.stringify(o.value.default)})`;
    /* A required option no caller gave is refused where it is read, naming it, never rendered as an empty text. */
    if (o.value.required === true) { needed = true; return `need(this, ${JSON.stringify(o.name)})`; }
    say(at(o.i, 'value'), `the option ${o.name} states no default and is not required, so render() has no value for it`);
    return '""';
  };
  /* A value the contract gives, escaped when render() runs as the page's own are, never written into the markup as it stands. */
  const quoted = (v) => `esc(${JSON.stringify(String(v))})`;
  const node = (p) => {
    const cls = quoted(partClass(s.id, p.part, s.root.part));
    if (s.placed.has(p.part)) {
      const other = shapes.get(s.placed.get(p.part).value.component);
      if (!other) return "''";
      imports.push(`import ${JSON.stringify(`./${other.file}.js`)};`);
      return `${JSON.stringify(`<${other.tag} class="`)} + ${cls} + ${JSON.stringify(`"></${other.tag}>`)}`;
    }
    /* The root carries the classes its host is given, as the React root takes className, so a placing component's
       part class reaches the placed root itself. */
    const a = [`' class="' + ${cls}${p === s.root ? ' + (this.hasAttribute("class") ? " " + esc(this.getAttribute("class")) : "")' : ''} + '"'`];
    if (p.part === s.rolePart) for (const [k, v] of s.settings) a.push(`${JSON.stringify(` ${k}="`)} + ${quoted(v)} + '"'`);
    if (p === s.root) {
      for (const o of s.options) {
        if (o.value.type === 'string') continue;
        if (o.html) a.push(`(${val(o)} ? ${JSON.stringify(` ${o.name}`)} : "")`);
        else a.push(`${JSON.stringify(` data-${o.name}="`)} + esc(String(${val(o)})) + '"'`);
      }
    }
    for (const [k, v] of attrsOf(s, p.part)) a.push(`${JSON.stringify(` ${k}="`)} + ${quoted(v)} + '"'`);
    const t = s.text.get(p.part);
    const inner = t ? `esc(${val(s.options.find((o) => o.name === t.value.prop))})` : kids(s, p.part).map(node).join(' + ') || "''";
    return `${JSON.stringify(`<${p.value.element}`)} + ${a.join(' + ')} + ">" + ${inner} + ${JSON.stringify(`</${p.value.element}>`)}`;
  };
  const html = node(s.root);
  const listen = events.map((e) => `    this.querySelector(${JSON.stringify(`.${partClass(s.id, e.part, s.root.part)}`)}).addEventListener("click", () => this.dispatchEvent(new CustomEvent(${JSON.stringify(e.name)}, { bubbles: true })));`);
  const accessors = props.map((o) => `  get ${o.name}() { return this._${o.name} ?? ${JSON.stringify(o.value.default)}; }\n  set ${o.name}(v) { this._${o.name} = v; if (this.isConnected) this.render(); }`);
  return `${imports.join('\n')}${imports.length ? '\n\n' : ''}const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
${needed ? 'const need = (el, name) => { const v = el.getAttribute(name); if (v === null) throw new Error(`${el.localName}: the attribute ${name} is required`); return v; };\n' : ''}
class ${s.exportName} extends HTMLElement {
  static get observedAttributes() { return ${JSON.stringify(attrs.map((o) => o.name))}; }
  connectedCallback() { this.render(); }
  attributeChangedCallback() { if (this.isConnected) this.render(); }
${accessors.join('\n')}${accessors.length ? '\n' : ''}  render() {
    this.innerHTML = ${html};
${listen.join('\n')}${listen.length ? '\n' : ''}  }
}
if (!customElements.get(${JSON.stringify(s.tag)})) customElements.define(${JSON.stringify(s.tag)}, ${s.exportName});
`;
}

/* → { files: { name: text }, made } or { faults }. */
export function make(doc, rows) {
  const css = writeCss(doc, rows);
  if (css.faults) return { faults: css.faults };
  const { faults, say } = faultList();
  const { icons, components } = grouped(doc);
  /* An icon fact without its tie, or tied to no component of the contract, is refused by its place, never matched by name. */
  for (const x of icons) if (typeof x.component !== 'string' || !components.has(x.component)) say(at(x.i, 'component'), `the icon ${x.name} is tied to no component of the contract, and none is found by its name`);
  const shapes = new Map();
  for (const [id, c] of components) { const s = shapeOf(id, c, icons, rows, say); if (s) shapes.set(id, s); }
  /* Every component's files sit in the one made folder, so a file name a second component states would write over the
     first's: refused by its place. Case-folded, since a case-insensitive file system (macOS's default APFS, Windows'
     NTFS) holds Button and button as one file. */
  const fileOf = new Map();
  for (const s of shapes.values()) {
    if (s.file === null) continue;
    const key = s.file.toLowerCase();
    if (fileOf.has(key)) say(s.fileAt, `the file name ${JSON.stringify(s.file)} of ${s.id} is also ${fileOf.get(key)}'s, and one would write over the other`);
    else fileOf.set(key, s.id);
  }
  /* A shape refused is not written: its faults are said first, and nothing is rendered from it. */
  if (faults.length) return { faults };
  const files = { 'styles.css': css.css }, list = [];
  for (const s of shapes.values()) {
    files[`${s.file}.tsx`] = react(s, shapes, say);
    files[`${s.file}.js`] = wc(s, shapes, say);
    const text = (o) => o.value.type === 'string';
    list.push({
      contract: s.id,
      react: { file: `${s.file}.tsx`, export: s.exportName, props: Object.fromEntries(s.options.map((o) => [o.name, o.name])) },
      wc: { file: `${s.file}.js`, tag: s.tag, props: Object.fromEntries(s.options.map((o) => [o.name, text(o) ? { attribute: o.name } : wcProp(o)])) },
    });
  }
  if (faults.length) return { faults };
  return { files, made: { tokens: css.tokens, css: ['styles.css'], components: list } };
}
