// node tools/shared/test-names.mjs — a component's and a variant's name, read one way.
import assert from 'node:assert/strict';
import { displayName, fullName, variantValues, hasDefaultName, defaultVariantOf } from './names.js';

let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok  ' + name); };
ok('a name without its folder and status marker', displayName('Forms/🚧 Text input') === 'Text input' && fullName('Forms/🚧 Text input') === 'Forms/Text input');
ok('a variant name is its pairs', JSON.stringify(variantValues('Size=Large, Left icon=True')) === '{"Size":"Large","Left icon":"True"}');
ok('a part with no = is no pair, and spaces round either side go', JSON.stringify(variantValues('Default,  State = Hover')) === '{"State":"Hover"}');
{ const [hover, rest] = [{ name: 'State=Hover' }, { name: 'State=Default' }], set = (o) => defaultVariantOf({ props: { State: ['Hover', 'Default'] }, variants: [hover, rest], ...o });
  ok('the default variant is the one the spec records, wherever it is listed', set({ defaultVariant: 'State=Default' }).variant === rest && set({ defaultVariant: 'State=Default' }).stands === false);
  ok('a set whose default is not recorded, or not held, says its first stands in', [undefined, 'State=Gone'].every((defaultVariant) => { const r = set({ defaultVariant }); return r.variant === hover && r.stands === true; }));
  ok('a component alone, or two frames with no axis, has no default to miss', set({ variants: [hover] }).stands === false && set({ props: { Icon: 'BOOLEAN' } }).stands === false && defaultVariantOf({}).variant === null); }
ok('nothing is no pairs', JSON.stringify(variantValues(undefined)) === '{}' && JSON.stringify(variantValues('')) === '{}');
// a name Figma gave a node, read by the node's type: one rule for the parity gates and the components audit
const d = (type, name) => hasDefaultName({ type, name });
ok('a numbered name is Figma\'s for its own type, never another type\'s', d('FRAME', 'Frame 12') && d('VECTOR', 'Vector 3') && d('LINE', 'Line 3') && !d('RECTANGLE', 'Line 3') && !d('FRAME', 'Vector 3'));
ok('a boolean operation takes its operation\'s name', d('BOOLEAN_OPERATION', 'Union') && d('BOOLEAN_OPERATION', 'Subtract 2') && !d('FRAME', 'Union'));
ok('a bare shape name is the default (an import\'s), a bare Frame, Image or Text is a chosen one', d('VECTOR', 'Vector') && d('ELLIPSE', 'Ellipse') && !d('FRAME', 'Frame') && !d('RECTANGLE', 'Image') && d('RECTANGLE', 'Image 2') && !d('TEXT', 'Text'));
ok('a name is no default by its words (Icon, path) or its case', !d('VECTOR', 'Icon') && !d('VECTOR', 'path') && !d('VECTOR', 'vector') && !hasDefaultName({ name: 'Vector 2' }));
// The copies Figma's sandbox needs, since it imports nothing: each is this reader, character for
// character (toolkit-standard §D 1; the components audit kept two parsers of its own until 2026-10-31).
import { readFileSync } from 'node:fs';
const copy = 'const variantValues = ' + variantValues.toString() + ';', copyD = 'const hasDefaultName = ' + hasDefaultName.toString() + ';';
ok('skills/figma-components-audit/scanner/audit.js holds names.js hasDefaultName, character for character', readFileSync(new URL('../../skills/figma-components-audit/scanner/audit.js', import.meta.url), 'utf8').includes(copyD));
for (const f of ['skills/figma-components-audit/scanner/audit.js', 'skills/figma-components-audit/scripts/probes.js', 'skills/figma-properties-table/scripts/properties-table.js'])
  ok(`${f} holds names.js variantValues, character for character`, readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8').includes(copy));
console.log(`\n${n} passed`);
