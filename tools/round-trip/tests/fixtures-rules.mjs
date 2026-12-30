/* The fake tools test-rules.mjs judges, as text: a map of path (inside tools/round-trip/) to file content. Kept as strings so no
   fake is a tracked module the toolkit's measures would count. Written by the test's hand. */
export const SOUND = {
  'draw/figma.mjs': `// a fake drawer: takes the contract alone, reaches Figma by the toolkit's route; exception 3 reads Figma's own size
import path from 'node:path';
import '../../shared/figma-route.mjs';
export const draw = (contract) => path.join('out', contract.id);
`,
  'package.json': `{ "private": true, "devDependencies": { "react": "^19.0.0", "react-dom": "^19.0.0", "typescript": "^5.0.0" } }
`,
  'read/css.mjs': `// a fake reader: reads CSS back into a contract, through a bound require of node's own (a module named, so inside)
import { createRequire } from 'node:module';
const need = createRequire(import.meta.url);
const fs = need('node:fs');
export const read = (f) => fs.readFileSync(f, 'utf8');
`,
  'shared/words.mjs': `// a fake shared module: the words both sides share
export const words = { gap: 'gap' };
`,
  'table.json': `{ "rows": [
  { "word": "between", "css": "gap", "figma": "itemSpacing" },
  { "word": "ring", "css": "outline", "figma": "strokes", "exception": 3, "why": "a ring is a layer of its own", "fact": "figma-fact${":"}sound-ring" }
] }
`,
  'write/css.mjs': `// a fake writer: takes the contract alone
import { words } from '../shared/words.mjs';
// exception 1, arithmetic: the gap is worked out here
export const write = (contract) => \`\${words.gap}: \${contract.gap * 2}px\`;
`,
};

/* Each plant is laid over the sound tool. */
export const PLANTS = {
  'label-9': { 'write/css.mjs': `// planted: a project named in the tool
export const note = "zebrafish";
` },
  'rule-1': { 'write/css.mjs': `// planted: a writer that reads the code back by itself
import { read } from '../read/css.mjs';
export const write = (file) => read(file);
` },
  'rule-10': {
    'tests/m1-fake.mjs': `// planted: a test edited beside the tool
export const holds = true;
`,
    'write/css.mjs': `// planted: the builder changes the tool and its test in one commit
export const write = (contract) => \`gap: \${contract.gap}px\`;
`,
  },
  'rule-21-package': { 'package.json': `{ "private": true, "dependencies": { "lodash": "^4.0.0" } }
` },
  'rule-21': { 'shared/words.mjs': `// planted: a library of behaviour comes in
import _ from 'lodash';
export const words = _.mapValues({ gap: 'gap' }, (v) => v);
` },
  'rule-3-browser': { 'draw/figma.mjs': `// planted: a drawer that asks a browser for a value the contract holds, through the toolkit's own DevTools client
import { connect } from '../../shared/cdp.mjs';
export const draw = async () => connect();
` },
  'rule-3-exception': { 'write/css.mjs': `export const write = (contract) => \`gap: \${contract.gap - 1}px\`;
` },
  'rule-3-number': { 'write/css.mjs': `// planted: a writer that keeps a correction under an exception no list numbers
// exception 4, the measured gap
export const write = (contract) => \`gap: \${contract.gap}px\`;
` },
  'rule-21-old': { 'shared/words.mjs': `// planted: the paused old tool's code comes in
import { words as old } from '../../component-contract/words.mjs';
export const words = old;
` },
  'rule-21-require': { 'shared/words.mjs': `// planted: a library through a made require
import { createRequire } from 'node:module';
const _ = createRequire(import.meta.url)('lodash');
export const words = _.mapValues({ gap: 'gap' }, (v) => v);
` },
  'rule-21-alias': { 'shared/words.mjs': `// planted: a library through a require bound by a name
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url);
const _ = req('lodash');
export const words = _.mapValues({ gap: 'gap' }, (v) => v);
` },
  'rule-21-alias-passed': { 'shared/words.mjs': `// planted: a bound require handed on, so what it loads is named elsewhere
import { createRequire } from 'node:module';
import { load } from './load.mjs';
const req = createRequire(import.meta.url);
export const words = load(req);
` },
  'rule-3-string': { 'write/css.mjs': `export const write = (contract) => 'see http://x' + (contract.gap - 1);
` },
  'rule-21-dynamic': { 'shared/words.mjs': `// planted: a library named at run time
const name = 'lod' + 'ash';
export const words = await import(name);
` },
  'rule-3-uncited': { 'table.json': `{ "rows": [
  { "word": "ring", "css": "outline", "figma": "strokes", "exception": 3, "why": "planted: a ring sized from what Figma does, citing nothing" }
] }
` },
  'rule-3-gone': { 'table.json': `{ "rows": [
  { "word": "ring", "css": "outline", "figma": "strokes", "exception": 3, "why": "planted: a fact the store never held", "fact": "figma-fact${":"}no-such-fact" }
] }
` },
  'rule-17': { 'compare.mjs': `// planted: the tool's comparer lets a picture decide
import { screenshot } from '../shared/cdp.mjs';
export const same = async (tab) => (await screenshot(tab)).length > 0;
` },
  'rule-17-judge': { 'tests/judge.mjs': `// planted: a judging test that reads a picture
export const judge = async (tab) => tab.send('Page.captureScreenshot');
` },
  'rule-17-library': { 'tests/judge.mjs': `// planted: a judging test that lets a picture library no list names decide
import diff from 'odiff-bin';
export const judge = (a, b) => diff(a, b);
` },
  'rule-9': { 'write/css.mjs': `// planted: a mend for one case
export const write = (contract) => (contract.id === 'GoButton' ? 'gap: 9px' : \`gap: \${contract.gap}px\`);
` },
};
