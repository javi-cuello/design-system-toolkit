/* The fake tools test-rules.mjs judges, as text: a map of path (inside tools/round-trip/) to file content. Kept as strings so no
   fake is a tracked module the toolkit's measures would count. Written by the test's hand. */
export const SOUND = {
  'draw/figma.mjs': `// a fake drawer: takes the contract alone, reaches Figma by the toolkit's route; exception 3 reads Figma's own size
import path from 'node:path';
import '../../shared/figma-route.mjs';
export const draw = (contract) => path.join('out', contract.id);
`,
  'package.json': `{ "private": true, "devDependencies": { "@webref/css": "8.8.4", "react": "^19.0.0", "react-dom": "^19.0.0", "typescript": "^5.0.0" } }
`,
  'read/css.mjs': `// a fake reader: reads CSS back into a contract, through a require of node's own module (named, so inside)
import { createRequire } from 'node:module';
const fs = createRequire(import.meta.url)('node:fs');
export const read = (f) => fs.readFileSync(f, 'utf8');
`,
  'shared/words.mjs': `// a fake shared module: the words both sides share
export const words = { gap: 'gap' };
`,
  'shared/data.mjs': `// a fake data read: a package's .json read as data, its bytes checked by sha256, its path found by a bound resolve
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
const at = createRequire(import.meta.url).resolve('@webref/css/css.json');
export const sha = createHash('sha256').update(fs.readFileSync(at)).digest('hex');
export const css = () => createRequire(import.meta.url)('@webref/css/css.json');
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
  'rule-21-data-code': { 'shared/words.mjs': `// planted: the data package run as code, its main module, not its .json
import { createHash } from 'node:crypto';
import css from '@webref/css';
export const words = css;
export const sha = createHash('sha256');
` },
  'rule-21-data-unhashed': { 'shared/words.mjs': `// planted: the data package's .json read with no sha256 check of its bytes
import { createRequire } from 'node:module';
export const words = createRequire(import.meta.url)('@webref/css/css.json');
` },
  'rule-21-data-sha-said': { 'shared/words.mjs': `// planted: the data package's .json read, its sha256 only named in a comment and a string, never computed
import { createRequire } from 'node:module';
// createHash('sha256')
export const said = "createHash('sha256')";
export const words = createRequire(import.meta.url)('@webref/css/css.json');
` },
  'rule-21-resolve-reassigned': { 'shared/words.cjs': `// planted: a resolved path's name assigned again, to require, by a compound operator
const { createRequire } = require('node:module');
let r = createRequire(__filename).resolve('node:fs');
r &&= require;
module.exports = r(process.env.X);
` },
  'rule-21-resolve-destructured': { 'shared/words.cjs': `// planted: a resolved path's name assigned again, to require, by destructuring
const { createRequire } = require('node:module');
let r = createRequire(__filename).resolve('node:fs');
[r] = [require];
module.exports = r(process.env.X);
` },
  'rule-21-sha-other-name': { 'shared/words.mjs': `// planted: a sha256 "check" by a function whose name only ends in createHash
import { createRequire } from 'node:module';
const mycreateHash = (s) => s;
mycreateHash('sha256');
export const words = createRequire(import.meta.url)('@webref/css/css.json');
` },
  'rule-21-sha-shadowed': { 'shared/words.mjs': `// planted: node:crypto's createHash imported, but the call is to a parameter of the same name
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
const check = (createHash) => createHash('sha256');
check((s) => s);
export const words = createRequire(import.meta.url)('@webref/css/css.json');
` },
  'rule-21-resolve-library': { 'shared/words.mjs': `// planted: a library's path resolved by a bound resolve, then loaded
import { createRequire } from 'node:module';
const at = createRequire(import.meta.url).resolve('lodash');
export const words = await import(at);
` },
  'rule-17-bridge': { '../figma-audit/services.mjs': `// the Figma bridge's client, values only
export const figmaExec = async (svc, file, code) => ({ svc, file, code });
`, 'tests/judge.mjs': `// a judging test that reads values from Figma through the bridge's client
import { figmaExec } from '../../figma-audit/services.mjs';
export const judge = (svc) => figmaExec(svc, 'f', 'return 1');
` },
  'rule-17-bridge-picture': { '../figma-audit/services.mjs': `// planted: the bridge's client takes a picture
export const shot = (node) => node.exportAsync({ format: 'PNG' });
`, 'tests/judge.mjs': `// a judging test that imports the bridge's client
import { shot } from '../../figma-audit/services.mjs';
export const judge = (n) => shot(n);
` },
  'rule-17-other-figma-audit': { 'tests/judge.mjs': `// planted: a judging test imports another file of the old tool than the bridge's client
import { audit } from '../../figma-audit/audit.mjs';
export const judge = (n) => audit(n);
` },
  'rule-17-library': { 'tests/judge.mjs': `// planted: a judging test that lets a picture library no list names decide
import diff from 'odiff-bin';
export const judge = (a, b) => diff(a, b);
` },
  'rule-9': { 'write/css.mjs': `// planted: a mend for one case
export const write = (contract) => (contract.id === 'GoButton' ? 'gap: 9px' : \`gap: \${contract.gap}px\`);
` },
};
