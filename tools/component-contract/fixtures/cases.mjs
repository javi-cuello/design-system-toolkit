// One count of what passed, for the suites split from one: derive.cjs's (test-contract.mjs, test-contract-facts.mjs) and
// to-figma.mjs's, through drawn-offline.mjs.
import assert from 'node:assert/strict';

let n = 0;
export const ok = (name, cond, detail) => { n++; if (!cond && detail !== undefined) console.error(detail); assert.ok(cond, name); console.log('ok', name); };
// what a function given a `say` told it, in order
export const heard = () => { const said = []; return { said, say: (l) => said.push(l) }; };
// what a call that throws says, or '' where it does not throw
export const thrown = (f) => { try { f(); return ''; } catch (e) { return e.message; } };
// an enum prop of two options, a and b, of this Figma name
export const twoOptions = (figma) => ({ type: 'enum', values: ['a', 'b'], default: 'a', figma });
// a switch, and words of one part, each of this Figma name
export const flag = (figma) => ({ type: 'boolean', default: false, figma });
export const words = (figma, value, part) => ({ type: 'string', default: value, figma, sets: [part] });
// a layer at its place in the one that holds it
export const within = (parent, order, e) => ({ ...e, parent, order });
/* A file's text as it stands where its caller gives its element nothing: what the element is given of itself, written as
   the caller's or its own (to-markup-write orGiven) and in a snippet only where the caller's holds none. */
const VALUE = String.raw`(?:"[^"]*"|\{(?:[^{}]|\{[^{}]*\})*\})`;
const GIVEN = (k) => String.raw`(?:(?:host|rest)(?:\.${k}|\["${k}"\]) \?\? )+`, OWN = String.raw`(\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)|"[^"]*"|[^,{} ]+)`;
const bare = (v) => v.replace(/^\((.*)\)$/, '$1');
export const asOwn = (src) => src
  .replace(/(?:(?:rest|host)\["aria-label"\] == null(?: && )?)+ \? (\w+) : (?:undefined|null)/g, '$1')
  .replace(new RegExp(String.raw` ([\w-]+)=\{${GIVEN('\\1')}${OWN}\}`, 'g'), (_, k, v) => ` ${k}=${v[0] === '"' ? v : `{${bare(v)}}`}`)
  .replace(new RegExp(String.raw`("?)([\w-]+)\1: ${GIVEN('\\2')}${OWN}`, 'g'), (_, q, k, v) => `${q}${k}${q}: ${bare(v)}`)
  .replace(/<\?= !isset\(\$\w+\['([\w-]+)'\]\)(?: && !isset\(\$\w+\['\1'\]\))?(?: && \(((?:(?!\?>).)*?)\))? \? ' ([\w-]+)(?:="' \. esc\(((?:(?!\?>).)*?), 'attr'\) \. '"')?'? : '' \?>/g, (_, k, when, name, code) => {
    const on = (when || '').replace(/(?: && )?!isset\(\$\w+\['aria-label'\]\)/g, '').replace(/^\((.*)\)$/, '$1'), lit = /^'([^']*)'$/.exec(code || '');
    const said = code === undefined ? ` ${name}` : lit ? ` ${name}="${lit[1]}"` : null;
    return on ? `<?= ${on} ? ${said ? `'${said}'` : `' ${name}="' . esc(${code}, 'attr') . '"'`} : '' ?>` : said ?? ` ${name}="<?= esc(${code}, 'attr') ?>"`; });
/* What a React file writes after its caller's own without reading it, so that what the caller gave is lost there, unsaid: a
   role, a type, a tab stop, an aria attribute, a choice. Or before it, where a caller's undefined erases it. `type` is the caller's own already, an argument. */
const SAID_OF = 'role|type|tabIndex|tabindex|id|defaultChecked|checked|aria-[a-z]+';
export const overCallers = (react) => [...[...react.matchAll(new RegExp(String.raw`<[\w.]+((?: [\w-]+=${VALUE})+) \{\.\.\.`, 'g'))].flatMap(([, own]) => [...own.matchAll(new RegExp(` (${SAID_OF})=`, 'g'))].map(([, k]) => `${k} before`)), ...[...react.matchAll(/\{\.\.\.(?:rest|\((?:\{[^}]*\}|rest) as [^}]*)\}([^\n]*)/g)].flatMap(([, after]) => [...after.split(/>\s*(?:<|\{|$)/)[0].matchAll(new RegExp(` (${SAID_OF})=(${VALUE})`, 'g'))]
  .filter(([, k, v]) => !/\brest\b/.test(v) && !(k === 'type' && /\btype\}$/.test(v))).map(([, k, v]) => `${k}=${v}`))];
// the same of a web component's element: what stands after its caller's own in the object h is given
export const overElements = (el) => [...[...el.matchAll(/h\("[\w-]+", \{ ((?:(?!\.\.\.)[^{}])+)\.\.\.(?:rest|host)\b/g)].flatMap(([, own]) => [...own.matchAll(new RegExp(`"?\\b(${SAID_OF})"?: `, 'g'))].map(([, k]) => `${k} before`)), ...[...el.matchAll(/\.\.\.rest, ((?:[^{}]|\{[^{}]*\})*?) \}/g)].flatMap(([, after]) => [...`, ${after}`.matchAll(/, "?(role|type|tabindex|id|checked|aria-[a-z]+)"?: ((?:(?!, "?[\w-]+"?: ).)*)/g)]
  .filter(([, k, v]) => !/\brest\b/.test(v) && !(k === 'type' && /\btype$/.test(v))).map(([, k, v]) => `${k}: ${v}`))];
// the same of a snippet: an attribute its element writes of itself with no look at what it is given, or whose own condition is not in brackets beside that look
// (a name its caller gives by an argument is taken out of $attrs before they are spread)
export const overSnippets = (php) => [...php.matchAll(/<\w+((?:<\?=(?:(?!\?>).)*\?>|[^<>])*)<\?= \$restAttrs \?>/g)].flatMap(([, own]) => {
  const bare = own.replace(/<\?=(?:(?!\?>).)*\?>/g, (x) => (/^<\?= !isset/.test(x) ? '' : x));
  return [...[...bare.matchAll(/ (role|type|tabindex|id|checked|aria-[a-z]+)(?==|')/g)].map(([, k]) => k).filter((k) => k !== 'type' && !php.includes(`'${k}' => true`)), ...[...own.matchAll(/<\?= !isset\((?:(?!\?>).)*\?>/g)].filter(([x]) => !/^<\?= (?:!isset\([^)]*\)(?: && )?)+(?:\(.*\))? \? /.test(x)).map(([x]) => x)]; });
/* Every React file a suite's library writes, by TypeScript (ships.mjs typesOf): a file that reads an argument its own prop
   has taken, or gives an attribute words where React's types want a number. TS2307 is the sheet or the icon beside it,
   which no suite writes. */
export const everyFileTyped = async (library, write) => {
  const { typesOf } = await import('../ships.mjs'), said = typesOf({ G: { markup: { toReact: write } }, library, settingsOf() {}, where: null });
  if (typeof said === 'string') return console.log(`did not run: ${said}`);
  const wrong = Object.entries(said).map(([f, es]) => [f, es.filter((x) => !/TS2307/.test(x))]).filter(([, es]) => es.length);
  ok('every React file is one TypeScript takes', Object.keys(said).length > 50 && !wrong.length, wrong);
};
export const passed = () => console.log(`${n}/${n} passed`);
