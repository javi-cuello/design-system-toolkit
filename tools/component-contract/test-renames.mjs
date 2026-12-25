#!/usr/bin/env node
// renames.mjs: the table of a component's old names to the design's, from a stored reading and the contract alone, what
// it cannot say listed with its kind, and the call sites rewritten by it, in a small made project. Each case is red with
// its rule out.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { renamesOf, callSites, edited } from './renames.mjs';
import { BANNER } from './to-markup.mjs';
import { put as write } from './fixtures/page-stand-ins.mjs';

let n = 0, failed = 0;
const same = (what, got, want) => { n++; if (JSON.stringify(got) !== JSON.stringify(want)) { failed++; console.log(`FAIL ${what}: ${JSON.stringify(got)}`); } };
console.error = () => {};

const contract = (props) => ({ contract: 1, component: 'Notice', figma: { key: 'a'.repeat(40) }, anatomy: { root: { kind: 'box' }, words: { kind: 'text', parent: 'root' } }, variants: [], props });
const row = (prop, code, more = {}) => ({ prop, values: null, code: { prop: code, options: null, ...more.code }, findings: [], ...(more.values && { values: more.values }) });
const table = (props, read, rows = []) => renamesOf({ asFigma: { props: read }, propsCompare: rows }, contract(props));
const pairs = (t) => t.props.map((p) => [p.from, p.to]), kinds = (t) => t.left.map((l) => [l.from, l.kind]);
const text = { type: 'string', default: 'Hi', sets: ['words'] }, bool = { type: 'boolean', default: false };
const tones = { type: 'enum', values: ['calm', 'loud'], default: 'calm' };

same('a prop the reading ties goes to the name the markup takes', pairs(table({ rank: tones }, { rank: { ...tones, code: 'look' } })), [['look', 'rank']]);
same('and to the markup\'s own word where the design\'s is an attribute\'s', pairs(table({ title: text }, { title: { type: 'string', code: 'heading' } })), [['heading', 'titleOption']]);
same('a prop with no name in code, and a state the browser holds, are no names a caller used', table({ rank: tones, state: { ...tones, role: 'interaction' } }, { rank: tones, state: { ...tones, role: 'interaction', code: '__state' } }), { props: [], left: [] });
same('a name that stays is no row', table({ rank: tones }, { rank: { ...tones, code: 'rank' } }), { props: [], left: [] });
{
  const t = table({ showLabel: bool }, { label: { type: 'boolean', code: 'label', only: 'code' } });
  same('two names that are alike and tied by nothing are never joined', [pairs(t), kinds(t)], [[], [['label', 'nothing']]]);
  const u = table({ rank: tones }, { rank: { ...tones, code: 'rank', only: 'code' } });
  same('nor is one the code\'s alone, though it is spelled as the design\'s', kinds(u), [['rank', 'nothing']]);
}
{
  const t = table({ showNote: bool, note: text }, { showNote: { ...bool, code: 'note' }, note: { type: 'string', code: 'note' } });
  same('a text that became a boolean and a text is listed, not renamed', [pairs(t), kinds(t)], [[], [['note', 'shape']]]);
  const u = table({ rank: tones, mood: tones }, { rank: { ...tones, code: 'look' } }, [row('rank', 'look'), row('mood', 'look')]);
  same('an enum split in two axes is listed', [pairs(u), kinds(u)], [[], [['look', 'shape']]]);
  same('a prop of another type in the design is listed', kinds(table({ rank: bool }, { rank: { ...tones, code: 'look' } })), [['look', 'shape']]);
  same('a boolean the code gives a choice of words is listed', kinds(table({ showFoot: bool }, { showFoot: { ...bool, code: 'foot' } }, [row('showFoot', 'foot', { code: { options: ['none', 'foot'] } })])), [['foot', 'shape']]);
  same('a boolean that says the opposite is listed', kinds(table({ hidden: { ...bool, default: false } }, { hidden: { ...bool, code: 'shown' } }, [row('hidden', 'shown', { code: { default: true } })])), [['shown', 'shape']]);
  same('one the mapping joins and the reading holds no prop of is listed', kinds(table({ showNote: bool }, {}, [row('showNote', 'note')])), [['note', 'untied']]);
  same('one the mapping joins and the reading keeps as the code\'s own is listed', kinds(table({ showNote: bool }, { note: { ...bool, code: 'note', only: 'code' } }, [row('showNote', 'note')])), [['note', 'untied']]);
  same('one the markup takes no argument for is listed', kinds(table({ mark: { type: 'swap', sets: ['words'] } }, { mark: { type: 'swap', code: 'glyph' } })), [['glyph', 'nothing']]);
  same('one read as a prop the contract no longer holds has nothing to go to', kinds(table({ rank: tones }, { mood: { ...tones, code: 'look' } })), [['look', 'nothing']]);
}
{
  const t = table({ rank: tones }, { rank: { ...tones, code: 'look' } }, [row('rank', 'look', { values: ['calm', 'loud'], code: { values: [null, 'strong'], extra: ['odd'] } })]);
  same('a value goes to the one the mapping joined it to, and one joined to none is said', [t.props[0].values, t.props[0].lost], [{ strong: 'loud' }, ['odd']]);
  const u = table({ rank: tones }, { rank: { ...tones, code: 'look' } }, [row('rank', 'look', { values: ['calm', 'loud'], code: { values: ['strong', 'strong'], extra: [] } })]);
  same('a value two of the design\'s share goes to neither', [u.props[0].values, u.props[0].lost], [{}, ['strong']]);
}
{
  const repo = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'renames-')), put = (f, x) => write(path.join(repo, f), x);
  try {
    put('tsconfig.json', '{"compilerOptions":{"jsx":"preserve","module":"esnext","moduleResolution":"bundler","paths":{"@/*":["./src/*"]}},"include":["src"]}');
    put('src/ds/notice/notice.tsx', `/* ${BANNER} */\nexport function Notice(p: any) { return null; }\n`);
    put('src/ds/index.ts', "export * from './notice/notice';\n");
    put('src/other.tsx', 'export function Notice(p: any) { return null; }\n');
    const of = async (jsx, head = "import { Notice as Note } from '@/ds/notice/notice';") => {
      put('src/page.tsx', `${head}\nexport const a = ${jsx};\n`);
      const f = path.join(repo, 'src/page.tsx'), r = await callSites(repo, [{ name: 'Notice', file: path.join(repo, 'src/ds/notice/notice.tsx'), ...names }]);
      return [edited(fs.readFileSync(f, 'utf8'), r.edits[f] || []).split('\n')[1].replace(/^export const a = |;$/g, ''), r.not.map((x) => x.kind), r.done, r.unfollowed.length];
    };
    const names = { props: [{ from: 'look', to: 'rank', type: 'enum', values: { strong: 'loud' }, lost: ['odd'] }, { from: 'open', to: 'showNote', type: 'boolean', values: {}, lost: [] }, { from: 'children', to: 'label', type: 'string', values: {}, lost: [] }, { from: 'foot', to: 'footSlot', type: 'node', values: {}, lost: [] }], left: [{ from: 'icon', kind: 'shape', why: 'two' }] };
    same('a call site takes the new name and the new value', await of('<Note look="strong" id="look" open />'), ['<Note rank="loud" id="look" showNote />', [], 1, 0]);
    names.props[0].values.strong = 'say "hi"';
    same('a value holding a quote is written as an expression', (await of('<Note look="strong" />'))[0], '<Note rank={"say \\"hi\\""} />');
    names.props[0].values.strong = 'loud';
    same('another component of the same name is not touched', await of('<Notice look="strong" />', "import { Notice } from './other';"), ['<Notice look="strong" />', [], 0, 1]);
    same('one imported through an index is listed', (await of('<Notice look="strong" />', "import { Notice } from './ds';")).slice(1), [[], 0, 1]);
    same('a value with nothing to go to is left whole', await of('<Note look="odd" />'), ['<Note look="odd" />', ['value'], 0, 0]);
    same('a value worked out as it runs is left', await of('<Note look={x} />'), ['<Note look={x} />', ['worked out'], 0, 0]);
    same('a boolean given an element is left', await of('<Note open={<b />} />'), ['<Note open={<b />} />', ['given otherwise'], 0, 0]);
    same('a name already given is never given twice', await of('<Note open showNote />'), ['<Note open showNote />', ['taken'], 0, 0]);
    same('a prop the table lists is left and counted', await of('<Note icon="x" open />'), ['<Note icon="x" showNote />', ['shape'], 0, 0]);
    same('a spread is said', await of('<Note {...p} open />'), ['<Note {...p} showNote />', ['spread'], 0, 0]);
    same('the words between the tags go to their prop', await of('<Note> Save it </Note>'), ['<Note label=" Save it " />', [], 1, 0]);
    same('an expression between them too', await of('<Note> {words} </Note>'), ['<Note> {words} </Note>'.replace('> {words} </Note>', ' label={words} />'), [], 1, 0]);
    same('several pieces are no one text', await of('<Note>Hi {name}</Note>'), ['<Note>Hi {name}</Note>', ['given otherwise'], 0, 0]);
    names.props[2] = { from: 'children', to: 'body', type: 'node', values: {}, lost: [] };
    same('a slot takes them all, and a call inside it is rewritten too', await of('<Note><Note open /><i /></Note>'), ['<Note body={<><Note showNote /><i /></>} />', [], 2, 0]);
    put('src/ds/notice/uses.tsx', `/* ${BANNER} */\nimport { Notice } from './notice';\nexport const b = <Notice open />;\n`);
    same('a generated file is never rewritten', (await of('<b />')).slice(1), [[], 0, 0]);
  } finally { fs.rmSync(repo, { recursive: true, force: true }); }
}
{ // the command: it says what it would change and writes nothing, and with --write it writes that and nothing else
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'renames-cli-')), repo = path.join(root, 'made'), put = (f, x) => write(path.join(repo, f), x);
  const run = (...args) => spawnSync(process.execPath, [new URL('./renames.mjs', import.meta.url).pathname, '--repo', repo, ...args], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: root } });
  try {
    put('snapshot.config.json', { paths: { components: 'src/ds' } });
    const alone = run('--calls'); same('a repo no project names is refused, in words', [alone.status, /no project/.test(alone.stderr), /TypeError/.test(alone.stderr)], [2, true, false]);
    put('snapshot.config.json', { toolkit: path.join(root, 'toolkit'), project: 'made', paths: { components: 'src/ds' } });
    put('figma-design-system/design-system-context.md', '# Made\n');
    put('tsconfig.json', '{"compilerOptions":{"jsx":"preserve","module":"esnext","moduleResolution":"bundler"},"include":["src"]}');
    put('src/ds/notice/contract.json', { ...contract({ rank: tones }), folder: 'notice' });
    put('src/ds/notice/notice.tsx', `/* ${BANNER} */\nexport function Notice(p: any) { return null; }\n`);
    put('figma-design-system/parity/from-code/notice.json', { asFigma: { props: { rank: { ...tones, code: 'look' } } }, propsCompare: [] });
    const page = "import { Notice } from './ds/notice/notice';\nexport const a = <Notice look=\"loud\" />;\n", now = () => fs.readFileSync(path.join(repo, 'src/page.tsx'), 'utf8');
    put('src/page.tsx', page);
    const said = run('--calls'); same('without --write the change is shown and the file kept', [said.status, /^\+export const a = <Notice rank="loud" \/>;$/m.test(said.stdout), now()], [0, true, page]);
    const wrote = run('--calls', '--write'); same('with it the file takes the new name', [wrote.status, now()], [0, page.replace('look=', 'rank=')]);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}
try { edited('abcd', [{ at: 0, end: 3, text: 'x' }, { at: 2, end: 4, text: 'y' }]); same('two edits that meet stop the run', 'no error', 'an error'); } catch { n++; }
console.log(failed ? `${failed} of ${n} failed` : `renames: ${n} passed`);
process.exit(failed ? 1 : 0);
