#!/usr/bin/env node
// node tools/snapshot/test-mcp.mjs — the code mcp.mjs serves to use_figma, and how it reads a payload back
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { settleUnseen, FORGET, scriptCalls, componentsCalls, shipped, reached, SHARE, stripped, tightened, joined, named, libraryKey, PLUGIN, CAP, CHUNK, PER_NODE, NS, planCode, sized, calls, join, payloadOf, storeCode, tokensCalls, partCode, boundCode, LIMIT, bridged, CLEANUP, holdersCode, readSettled, onInterrupt, serviceForRun, claimFile, CLAIM, BEAT, RELEASE, HOLDS, read, PER_READ, screensCode, screensRun, screensEntry, screensCloudRun, joinScreens, continued, continuedName, STAMP, BUDGET, REMOTE_CALL, joinSlices} from './mcp.mjs';

let n = 0;
const ok = (name, cond, why) => { n++; assert.ok(cond, why ? `${name}\n${why}` : name); console.log('ok', name); };

// a whole run is the tokens call then the components call, its code in as many calls as keep each within SHARE (one call
// held it all in 49 507 characters, 2026-11-28; the components call alone reached 50 084, 2026-12-03)
const whole = scriptCalls(), code = componentsCalls();
ok(`a whole run is the tokens call then the components call's, each within ${SHARE} of use_figma's ${CAP} characters (${whole.map((c) => c.code.length).join(', ')})`, whole.length >= 2 && whole.findIndex((c) => c.call === 'tokens') === tokensCalls().length - 1 && whole.slice(tokensCalls().length).every((c, i) => c.code === code[i]) && whole.every((c) => c.code.length <= SHARE));
// the walk over the plugin's own names: what nothing reaches is cut, with what only it reaches
{ const src = ['const HEADLESS = true;', 'if (!HEADLESS) shown();', 'function shown() {}', 'function used() {', '  return helper();', '}', 'function helper() {}', '// why', 'function orphan() {', '  return lonely();', '}', 'function lonely() {}', '/** @type {number} */ let a = 0, b = 0;', 'const c = () => b;', 'async function given() {}'].join('\n');
  const out = reached(src, 'await (given() || used()); c();', { given: ['given'] });
  const has = (name) => new RegExp(`^(?:/\\*.*\\*/ )?(?:async function|function|const|let) ${name}\\b`, 'm').test(out);
  ok('reached(): a top-level function nothing reaches is cut, with what only it reaches; what the call or a statement run at load reaches stays, with what it reaches, a second name of one declaration too; a name given is cut',
    ['used', 'helper', 'shown', 'a', 'c'].every(has) && !['orphan', 'lonely', 'given'].some(has) && /^const HEADLESS = true;\nif \(!HEADLESS\) shown\(\);$/m.test(out), out);
}
// three shapes the statements cannot be told apart in are refused, never cut by guess
for (const [src, why] of [['const t = `a\nb = 1`;', /inside a template string/], ['(async () => { go(); })();', /with a bracket/], ['let a, b;', /without a value/], ['let a = 1, b;', /without a value/]]) {
  let said = ''; try { reached(src, 'a'); } catch (e) { said = e.message; }
  ok(`reached() refuses ${JSON.stringify(src)}`, why.test(said), said);
}
// …and what only looks like them is read through: a backtick in a quote or a regex opens no template, a template
// closed by a later line's backtick then lets column 0 open statements again, and an object opened on a declaration's
// line names nothing of its own
for (const src of ["const q = '`';\nconst r = /`/g;\nconst u = \"a`b\";\nfunction f() { return 1; }", 'const t = `a\n  b`;\nconst v = 2;', 'let o = { a: 1, b,\n  c };\nconst w = 3;', 'const s = `${ `x` }`;\nconst z = 4;']) {
  let said = ''; try { reached(`${src}\nreturn 0;`, 'return 0;'); } catch (e) { said = e.message; }
  ok(`reached() reads ${JSON.stringify(src.split('\n')[0])} without refusing it`, said === '', said);
}
// code past SHARE goes in calls that each keep a part, the last joining them and running the whole as one call would
{ const big = Array.from({ length: 30 }, (_, i) => `const f${i} = () => ${i};\nconst g${i} = '${'y'.repeat(2000)}';`);
  const one = shipped(['const a = 1;'], 'return 7;', 't'), many = shipped(big, 'return f0() + f29() + g7.length;', 't');
  const edge = shipped(['x'.repeat(SHARE - 10)], 'return 1;', 't'), past = shipped(['x'.repeat(SHARE / 2), 'y'.repeat(SHARE / 2)], 'return 1;', 't');
  let over = ''; try { shipped(['x'.repeat(SHARE)], 'return 1;', 't'); } catch (e) { over = e.message; }
  {
    const four = ['a', 'b', 'c', 'd'].map((x) => `const ${x} = '${x.repeat(10000)}';`), roomy = shipped(four, `return '${'r'.repeat(20000)}'.length;`, 't');
    ok('the last part holds its statements and the run within SHARE: what it cannot hold beside the run goes in a part before it', roomy.length === 3 && roomy.every((c) => c.length <= SHARE) && roomy[2].includes('return \'r') && roomy[2].includes("const d ="), roomy.map((c) => c.length).join(', '));
  }
  ok('a statement past SHARE alone, which no part can split, is refused', /over its share of 40000/.test(over), over);
  ok('code within SHARE (at most SHARE characters) is one call; past it, calls each within SHARE', one.length === 1 && one[0] === 'const a = 1;\nreturn 7;' && edge.length === 1 && edge[0].length === SHARE && past.length === 2 && many.length === 2 && [...many, ...past].every((c) => c.length <= SHARE) && !many.some((c) => /\\u|\\\\/.test(c)));
  const pageOf = () => { const d = {}; return { name: 'Snapshot (temporary)', setSharedPluginData: (ns, k, v) => { d[`${ns} ${k}`] = v; }, getSharedPluginData: (ns, k) => d[`${ns} ${k}`] || '' }; };
  const fig = { root: { children: [] }, createPage() { const p = pageOf(); this.root.children.push(p); return p; } };
  const runIn = (c) => new (Object.getPrototypeOf(async () => {}).constructor)('figma', c)(fig);
  let refused = ''; try { await runIn(many[1]); } catch (e) { refused = e.message; }
  ok('the last call refuses while a part is not kept, naming it', /part 1 of 2 of this code is not kept/.test(refused), refused);
  const stale = shipped([big[0].replace('=> 0;', '=> 100;'), ...big.slice(1)], 'return f0() + f29() + g7.length;', 't');
  await runIn(stale[0]); refused = ''; try { await runIn(many[1]); } catch (e) { refused = e.message; }
  ok('…and never joins a part another version of the code kept', /part 1 of 2/.test(refused), refused);
  await runIn(many[0]);
  ok('…and once each part is kept, runs the whole as one body', await runIn(many[1]) === 29 + 2000);
}
let parses = true; for (const c of whole) { try { new vm.Script(`(async () => {\n${c.code}\n})`); } catch { parses = false; } }
ok('and each parses as the body use_figma runs', parses);
ok('no \\u or \\\\ escape in it, since the tool call that carries it decodes them (probed 2026-10-30: a \\u2028 in a regex arrived as a line break)', whole.every((c) => !/\\u|\\\\/.test(c.code)));
// (a guard on stripped(), which trims every line: a template string over several lines would lose its indentation)
ok('stripped() can serve the plugin: it holds no multi-line string, whose lines the stripping would trim', stripped(readFileSync(PLUGIN, 'utf8')).split('\n').every((l) => (l.replace(/\\./g, '').match(/`/g) || []).length % 2 === 0));
ok('a trailing comment is dropped where nothing before it can hold a //', stripped('a(b); // why') === 'a(b);');
ok('…and kept where a string or a regex comes first', stripped("x = 'p'; // why") === "x = 'p'; // why" && stripped('r = /a/; // why') === 'r = /a/; // why');
ok('an inline /* */ is dropped on the same guard', stripped('} catch (e) { /* why */ }') === '} catch (e) { }' && stripped("s = '/* k */';") === "s = '/* k */';");
ok('an inline /* */ against a word never joins two words', stripped('let /* c */x = 1;') === 'let x = 1;' && stripped('return/* c */x;') === 'return x;');
ok('an inline type note before a cast is dropped, the cast kept', stripped('const a = /** @type {X[]} */ (b);') === 'const a = (b);');
ok('spaces beside an operator go, outside a plain quoted string (kept as written, escapes and the other quote inside it too), never on a line with a backtick or slash, one whose quotes no string covers, nor between two signs', tightened('const a = (b, c) => b === c && d;') === 'const a=(b,c)=>b===c&&d;' && tightened("x = 'a = b';") === "x='a = b';" && tightened('s = "it\'s = x" + y;') === 's="it\'s = x"+y;' && tightened("q = 'a\\' b' + c;") === "q='a\\' b'+c;" && tightened("u = 'open + c;") === "u = 'open + c;" && tightened("t = `a = b`;") === "t = `a = b`;" && tightened('y = a / b + c;') === 'y = a / b + c;' && tightened('z = a - -b;') === 'z = a - -b;' && tightened('w = a + +b;') === 'w = a + +b;' && tightened('v = a < !--b;') === 'v = a < !--b;' && tightened('-- > x') === '-- > x');
ok('a comment is dropped, and a // inside a string kept', stripped("// note\nconst a = 'http://x';\n/* one\n two */\nb();") === "const a = 'http://x';\nb();");

// the payload as the epilogue leaves it, read back as REST gives it
const payload = { tokens: { _meta: { fileKey: 'K' } }, components: [{ name: 'Chip ✓', page: '❖ Chip' }], blob: 'x'.repeat(CHUNK * (PER_NODE + 2)) };
const text = JSON.stringify(payload).replace(/[^ -~]/g, (c) => String.fromCharCode(92) + 'u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
const entries = []; for (let i = 0; i < text.length; i += CHUNK) entries.push(text.slice(i, i + CHUNK));
const boxes = []; entries.forEach((e, i) => { if (i % PER_NODE === 0) boxes.push({ id: `b${boxes.length}`, sharedPluginData: { [NS]: {} } }); boxes.at(-1).sharedPluginData[NS][`c${i}`] = e; });
const holder = { id: '1:1', sharedPluginData: { [NS]: { n: String(entries.length) } }, children: boxes };
ok('every entry is under 100 kB, as Figma allows', text.length > CHUNK * PER_NODE && /^[\x00-\x7f]*$/.test(text) && entries.every((e) => e.length <= CHUNK));
ok('the payload reads back whole, across frames, its characters as they were', JSON.stringify(joined(holder)) === JSON.stringify(payload));
delete boxes[1].sharedPluginData[NS][`c${PER_NODE}`];
assert.throws(() => joined(holder), /part 40 is missing/); n++; console.log('ok a missing part is refused, never joined short');
assert.throws(() => joined({ id: '2:2' }), /holds no snapshot/); n++; console.log('ok a node with no payload says so');

ok("the file's name is Figma's own, since use_figma calls every file Document", named({ tokens: { _meta: { file: 'Document' } } }, 'UI library').tokens._meta.file === 'UI library');
const routed = [{ key: 'KT', name: 'Tokens' }, { key: 'KC', name: 'Components' }, { id: 'only-an-id' }];
ok('one keyed library file is the one read', libraryKey([{ key: 'KT' }, { id: 'x' }]).key === 'KT');
ok('with several, --file names the one read, never the first by default', libraryKey(routed, 'KC').key === 'KC' && /--file/.test(libraryKey(routed).error));
ok('a --file the project does not route is refused', /no library file with the key KX/.test(libraryKey(routed, 'KX').error));

// ---- a large library in parts
const plan = [
  { index: 1, name: 'Button', sets: [{ id: '1:1', walks: 500 }, { id: '1:2', walks: 500 }] },
  { index: 2, name: 'Table', sets: [{ id: '2:1', walks: 4000 }] },
  { index: 4, name: 'Chip', sets: [{ id: '4:1', walks: 100 }, { id: '4:2', walks: 1000 }, { id: '4:3', walks: 450 }] },
];
const parts = sized(plan, 1500);
ok(`parts are sized at the limit given (1500 here), a set over the limit walked in even slices of its walks, each a part, the plan's order kept; a part names its sets only where it takes part of a page`,
  JSON.stringify(parts.map((p) => [p.pages, p.scope, p.slice || null])) === JSON.stringify([[[1], null, null], [[2], ['2:1'], { '2:1': [0, 1334] }], [[2], ['2:1'], { '2:1': [1334, 2668] }], [[2], ['2:1'], { '2:1': [2668, 4000] }], [[4], ['4:1', '4:2'], null], [[4], ['4:3'], null]]) && parts.map((p) => p.walks).join() === '1000,1334,1334,1332,1100,450', JSON.stringify(parts));
// (the store call's code in as many parts as it needs past the cap, each kept for the last: the walk outgrew one, 2026-12-11;
// left out here, the assertions below are of the parts that follow)
const kept = (w) => /its code, part \d+ of \d+, kept for the last/.test(w);
const made = calls(plan).filter((c) => !kept(c.call));
ok('the calls are the walk of what the components bind (handed over, no holder), the tokens call, the store call with the first part, one call a part, then the call that walks another library\'s components the parts met', made.length === 17 && made[0].handover === true && /boundRoots\(\[/.test(made[0].code) && made[1].call === 'tokens' && /boundGiven = /.test(tokensCalls().join('\n')) && /storing the walk/.test(made[2].call) && /^part 14 of 14: 450 walks on page 4$/.test(made[15].call) && made[16].remote === true && made[16].call === REMOTE_CALL && /\(null, null, null\)/.test(made[16].code), made.map((c) => c.call));
ok(`parts default to ${LIMIT} walks, and a set over that is walked in slices, each call saying which walks of the set it takes (2026-12-07: the cloud ends a call at about 200 s)`, LIMIT === 500 && made.filter((c) => /of one set/.test(c.call)).length === 10 && /^part 3 of 14: walks 1–500 of 4000 of one set on page 2$/.test(made[4].call) && !made.some((c) => /cannot be split/.test(c.call)), made.map((c) => c.call));
{ // a part that stopped for its time: the part that takes up there, made at once after it, its own slice's end kept
  const pl = [{ index: 3, name: 'P', sets: [{ id: 'a', walks: 100 }, { id: 'b', walks: 40 }, { id: 'c', walks: 5 }] }];
  const n1 = continued(pl, { pages: [3], scope: null }, { id: 'b', at: 7, of: 40 });
  ok('continued: the sets from the one it stopped in, that set from the walk it stopped at', JSON.stringify(n1.scope) === '["b","c"]' && JSON.stringify(n1.slice) === '{"b":[7,40]}');
  const n2 = continued([{ index: 5, name: 'Q', sets: [{ id: 'z', walks: 2000 }] }], { pages: [5], scope: ['z'], slice: { z: [500, 1000] } }, { id: 'z', at: 640, of: 2000 });
  ok('…a slice stopped short keeps its own end', JSON.stringify(n2.slice) === '{"z":[640,1000]}');
  let none = null; try { continued(pl, { pages: [3], scope: ['b'], slice: { b: [7, 40] } }, { id: 'b', at: 7, of: 40 }); } catch (e) { none = e.message; }
  ok('…one that made no walk is refused, never run again forever', /no walk was made/.test(none || ''), none);
  const said = []; await bridged(async (code, what) => { said.push(what); if (what === 'the plan') return pl; if (/^part 1 of 1:.*storing/.test(what)) return { holder: 'H1', stopped: { id: 'b', at: 7, of: 40 } }; if (/continued \(1\) at walk 8 of 40 of set b/.test(what) && !said.some((w, i) => i < said.length - 1 && /continued/.test(w))) return { holder: 'H2', stopped: { id: 'c', at: 2, of: 5 } }; return { holder: 'H' }; }, {}, { run: 'R2' });
  ok('bridged: each part that stops is followed at once by the part taking up there, until one finishes', said.filter((w) => /^part 1 of 1/.test(w) && !kept(w)).map((w) => w.replace(/^part 1 of 1: \d+ walks on page 3/, '')).join('|') === ', storing the walk|, continued (1) at walk 8 of 40 of set b|, continued (2) at walk 3 of 5 of set c', said.join(' | '));
  ok(`a part's time is ${BUDGET / 1000} s of the cloud's ~200 s`, BUDGET === 120000);
  { // (review round 1) each call ends with a beat, no timer; a late holder's stop is read off it and taken up too
    const sent2 = [], said2 = [];
    await bridged(async (code, what) => { sent2.push(code); said2.push(what); if (what === 'the plan') return pl; if (/waiting for its holder/.test(what)) return ['HL']; if (/where it stopped/.test(what)) return JSON.stringify({ id: 'c', at: 1, of: 5 }); if (/storing the walk$/.test(what)) throw new Error('plugin_timeout'); return { holder: 'H' }; }, {}, { run: 'R3', after: STAMP(9), sleep: async () => {}, every: 1, within: 10 });
    ok('…each call ends with the claim\'s beat, in its finally, never a timer', sent2.slice(1).filter((c) => /globalThis.__RUN/.test(c)).every((c) => c.includes("finally { delete globalThis.__RUN; if (figma.root.getSharedPluginData(") && !/setInterval/.test(c.slice(0, 600))));
    ok('…a part recovered by its holder is taken up where the holder says it stopped', said2.some((w) => /continued \(1\) at walk 2 of 5 of set c/.test(w)), said2.join(' | '));
    ok('…a continuation\'s name, its tag, carries its set and a count', continuedName('part 2 of 9: 4 walks on page 1, continued (1) at walk 3 of 5 of set x', { id: 'y', at: 2, of: 5 }, 2) === 'part 2 of 9: 4 walks on page 1, continued (2) at walk 3 of 5 of set y');
  }
  { // (review round 1) the agent path: the call that takes up where a part stopped, from the part as listed
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'parts-')), planFile = path.join(dir, 'plan.json'); fs.writeFileSync(planFile, JSON.stringify(pl));
    const out = execFileSync(process.execPath, [fileURLToPath(new URL('./mcp.mjs', import.meta.url)), 'parts', planFile, '--part', JSON.stringify({ pages: [3], scope: null }), '--stopped', JSON.stringify({ id: 'b', at: 7, of: 40 })], { encoding: 'utf8' });
    const next = JSON.parse(out)[0]; fs.rmSync(dir, { recursive: true, force: true });
    ok('parts --part --stopped: the call taking up where the part stopped, its part listed for the next', /continued \(1\) at walk 8 of 40 of set b/.test(next.call) && JSON.stringify(next.part.slice) === '{"b":[7,40]}' && /\["b","c"\], \{"b":\[7,40\]\}\)/.test(next.code), out.slice(0, 400));
  }
}
{ // 0.139.0: another library's components the parts met are walked by the last call (REMOTE_CALL), made again while it
  // answers more; collect refuses a run where one a part met went unwalked, or one walked twice
  const head = { tokens: { _meta: {} }, sets: ['4:1'], unanswered: 0, iconSets: [] };
  const part = (met, extra = {}) => ({ sets: ['4:1'], remoteMet: met, remoteWalked: [], unrecorded: [], unreadable: [], unanswered: 0, components: [{ id: '4:1', name: 'Chip', variants: [{ name: 'A' }] }], ...extra });
  const last = (walked, more) => ({ sets: [], remoteMet: walked, remoteWalked: walked, unrecorded: [], unreadable: [], unanswered: 0, components: walked.map((k) => ({ id: 'r' + k, name: 'Lent ' + k, key: k, remote: true, page: 'Another library', variants: [{ name: 'x' }] })), ...(more && { more: true }) });
  const j = join([last(['kb']), head, part(['ka', 'kb']), last(['ka'], true)]);
  ok('join: the parts\' sets first, then another library\'s components the last calls walked', j.components.map((c) => c.name).join() === 'Chip,Lent kb,Lent ka' && j.components.slice(1).every((c) => c.remote === true), JSON.stringify(j.components.map((c) => c.name)));
  let left = null; try { join([head, part(['ka', 'kb']), last(['ka'], true)]); } catch (e) { left = e.message; }
  ok('…one a part met that no call walked is refused, saying the call to make again', /no call walked 1 of another library's or deleted component the parts met \(kb\)/.test(left || '') && left.includes(REMOTE_CALL), left);
  let twice = null; try { join([head, part(['ka']), last(['ka'], true), last(['ka'])]); } catch (e) { twice = e.message; }
  ok('…and one walked twice', /another library's or deleted ka walked more than once/.test(twice || ''), twice);
  // (0.141.0: the file's own mains deleted from it but still placed ride the same calls: met by key, or by id where they
  // have none, walked last, kept marked orphan on their own page, never remote; one met and left unwalked refused alike)
  const gone = (walked) => ({ sets: [], remoteMet: walked, remoteWalked: walked, unrecorded: [], unreadable: [], unanswered: 0, components: walked.map((k) => ({ id: k, name: 'Gone ' + k, orphan: true, page: 'Deleted from the file', variants: [{ name: 'x' }] })) });
  const o = join([head, part(['ka', 'km', '29:9']), last(['ka']), gone(['km', '29:9'])]);
  ok('join: a main deleted from the file the parts met, by its key or its id, is kept as the last calls walked it, marked orphan on its own page, never remote', o.components.map((c) => c.name).join() === 'Chip,Lent ka,Gone km,Gone 29:9' && o.components.slice(2).every((c) => c.orphan === true && !c.remote && c.page === 'Deleted from the file'), JSON.stringify(o.components.map((c) => [c.name, c.orphan, c.remote])));
  let orphanLeft = null; try { join([head, part(['ka', '29:9']), last(['ka'])]); } catch (e) { orphanLeft = e.message; }
  ok('…and one a part met that no call walked is refused the same way', /no call walked 1 of another library's or deleted component the parts met \(29:9\)/.test(orphanLeft || ''), orphanLeft);
  const sliced = joinSlices([{ sets: ['2:1'], remoteMet: ['ka'], remoteWalked: [], unrecorded: [], unreadable: [], unanswered: 0, components: [{ id: '2:1', variants: [{ name: 'a' }], slice: [0, 1, 2] }] }, { sets: ['2:1'], remoteMet: ['kb'], remoteWalked: [], unrecorded: [], unreadable: [], unanswered: 0, components: [{ id: '2:1', variants: [{ name: 'b' }], slice: [1, 2, 2] }] }]);
  ok('…a set walked in slices keeps what each slice met', JSON.stringify(sliced[0].remoteMet) === '["ka","kb"]', JSON.stringify(sliced[0].remoteMet));
  const plan = [{ index: 0, name: 'Page', sets: [{ id: '1:1', walks: 3 }] }];
  const said = []; let rounds = 2;
  const got = await bridged(async (code, what) => { said.push(what); if (what === 'the plan') return plan; if (/^what the components bind/.test(what)) return { handed: 0 }; if (what.startsWith(REMOTE_CALL)) return { holder: 'R' + rounds, ...(rounds-- > 1 && { more: true }) }; return /kept for the last/.test(what) ? { kept: '1 of 2' } : { holder: 'H' }; }, {}, { run: 'RR' });
  ok('bridged: the call walking another library\'s components is made again while it answers more, each holder kept', said.filter((w) => w.startsWith(REMOTE_CALL)).join(' | ') === `${REMOTE_CALL} | ${REMOTE_CALL}, continued (1)` && got.slice(-2).join() === 'R2,R1', said.join(' | '));
  const pc = partCode({ pages: null, scope: null }), stored = calls(plan).filter((c) => /storing the walk/.test(c.call)).map((c) => c.code).join('\n'), tk = tokensCalls().join('\n');
  ok('…a part of no pages walks what the parts handed over, less what was walked; every part hands on what it met; the tokens call clears a run before\'s', /\(null, null, null\)/.test(pc) && /__remote ?= ?__PAGES ?=== ?null/.test(stored) && /remote: ?__get\('remote', ?\[\]\), ?remoteDone: ?__get\('remoteDone', ?\[\]\)/.test(stored) && /__put\('remote', ?\[\.\.\.__met\]\)/.test(stored) && /__put\('remote', ?\[\]\); ?__put\('remoteDone', ?\[\]\);/.test(tk), stored.slice(0, 200));
}
{ // a set's slices joined in order into one set, its walks concatenated; a gap or a missing first slice refused
  const head = { tokens: { _meta: {} }, sets: ['2:1', '4:1'], unanswered: 0, iconSets: [] };
  const sl = (from, to, names, of = 4) => ({ sets: ['2:1'], unrecorded: [], unreadable: [], unanswered: 1, components: [{ id: '2:1', name: 'Table', props: {}, variants: names.map((name) => ({ name })), slice: [from, to, of] }] });
  const other = { sets: ['4:1'], unrecorded: [], unreadable: [], unanswered: 0, components: [{ id: '4:1', name: 'Chip', variants: [{ name: 'A' }] }] };
  const j = join([sl(2, 4, ['c', 'd']), head, other, sl(0, 2, ['a', 'b'])]);
  ok('join: a set\'s slices, collected in any order, become one set with its walks in order, no slice left on it', j.components.length === 2 && j.components[0].variants.map((v) => v.name).join() === 'a,b,c,d' && !('slice' in j.components[0]) && j.tokens._meta.variablesUnanswered === 2, JSON.stringify(j.components));
  let gap = null; try { join([head, other, sl(0, 2, ['a', 'b']), sl(3, 4, ['d'])]); } catch (e) { gap = e.message; }
  ok('…slices that leave walks unwalked are refused, naming them', /leave walks 3–3 unwalked/.test(gap || ''), gap);
  let first = null; try { join([head, other, sl(2, 4, ['c', 'd'])]); } catch (e) { first = e.message; }
  ok('…and a set whose first slice never ran is refused', /walks 1–2 were never walked/.test(first || ''), first);
  // (a part stopped for its time in set 2:1 at walk 2, then the part that took up there and went on to set 4:1)
  const stop = { sets: ['2:1'], unrecorded: [], unreadable: [], unanswered: 1, stopped: { id: '2:1', at: 2, of: 4 }, components: [{ id: '2:1', name: 'Table', props: {}, variants: [{ name: 'a' }, { name: 'b' }], slice: [0, 2, 4] }] };
  const goes = { sets: ['2:1', '4:1'], unrecorded: [], unreadable: [], unanswered: 0, components: [{ id: '2:1', name: 'Table', props: {}, variants: [{ name: 'c' }, { name: 'd' }], slice: [2, 4, 4] }, { id: '4:1', name: 'Chip', variants: [{ name: 'A' }] }] };
  const jt = join([goes, head, stop]);
  ok('join: a part stopped for its time and the part that took up there become one: the set whole, the later set after it', jt.components.map((c) => `${c.id}:${c.variants.map((v) => v.name).join('')}`).join() === '2:1:abcd,4:1:A' && jt.components.every((c) => !('slice' in c)), JSON.stringify(jt.components));
  let lost = null; try { join([head, stop, { ...other }]); } catch (e) { lost = e.message; }
  ok('…and the continuation never made is refused', /walks 3–4 were never walked/.test(lost || ''), lost);
  let tail = null; try { join([head, other, sl(0, 2, ['a', 'b'])]); } catch (e) { tail = e.message; }
  ok('…and one whose last slice never ran (review: a missing tail passed as a set short of walks)', /walks 3–4 were never walked/.test(tail || ''), tail);
  let short = null; try { join([head, other, sl(0, 2, ['a']), sl(2, 4, ['c', 'd'])]); } catch (e) { short = e.message; }
  ok('…and a slice that walked fewer than its count', /walked 1 of its 2 walks/.test(short || ''), short);
  let dup = null; try { join([head, other, sl(0, 2, ['a', 'b']), sl(0, 2, ['a', 'b']), sl(2, 4, ['c', 'd'])]); } catch (e) { dup = e.message; }
  ok('…and a slice collected twice is said walked twice, its walks in order (review round 2)', /walks 1–2 were walked twice/.test(dup || ''), dup);
  let moved = null; try { join([head, other, sl(0, 2, ['a', 'b'], 4), sl(2, 4, ['c', 'd'], 5)]); } catch (e) { moved = e.message; }
  ok('…and a set whose count changed between its slices', /changed between the plan and its parts/.test(moved || ''), moved);
  const unread = (u) => ({ sets: ['2:1'], unrecorded: [], unreadable: [u], unanswered: 0, components: [] });
  const ju = join([head, other, unread({ name: 'Table', page: 'T' }), unread({ name: 'Table', page: 'T' })]);
  ok('…and a set no slice could read is one part, its unreadable entry said once (review: refused as walked twice)', ju.components.length === 1 && ju.unreadable.length === 1, JSON.stringify(ju.unreadable));
  // 0.135.0: each slice's table of the variables its walks name joins into the set's: each variable once, a name two
  // variables share listing both
  const vs = (from, to, names, variables) => { const x = sl(from, to, names); x.components[0].variables = variables; return x; };
  const pad = { id: 'v1', key: 'k1', collectionId: 'c1' }, brand = { id: 'v2', key: 'k2', collectionId: 'c1' }, brand2 = { id: 'v3', key: 'k3', collectionId: 'c2' };
  const jv = join([head, other, vs(0, 2, ['a', 'b'], { Pad: pad, Brand: brand }), vs(2, 4, ['c', 'd'], { Pad: pad, Brand: brand2, Ink: brand2 })]);
  ok('join: a set\'s slices\' tables of variables become one, each variable once, a name two share listing both', JSON.stringify(jv.components[0].variables) === JSON.stringify({ Pad: pad, Brand: [brand, brand2], Ink: brand2 }), JSON.stringify(jv.components[0].variables));
}
const every = [planCode(), ...made.map((c) => c.code)];
ok(`every call fits use_figma's ${CAP} characters, and holds no \\u or \\\\ escape`, every.every((c) => c.length <= CAP && !/\\u|\\\\/.test(c)));
// the file's settings, as the router sends the plugin them, are put in every call where the plugin declares them
{ const own = { dividerPage: '^=+$', screenSectionMember: '^\\s*-', iconPages: "^Kit's icons$", darkModes: { Colour: 'Ink', "Brand's colour": 'Night "blue"' } };
  // (a call whose code goes in parts is sent them in one of its parts)
  const sent = [planCode(own), tokensCalls(own).join('\n'), componentsCalls(own).join('\n'), ...calls(plan, own).slice(0, 1).map((c) => c.code)];
  const decl = (c) => c.split('\n').find((l) => /^let fileSettings ?=/.test(l));
  ok("every call is sent the file's settings, as the router sends the plugin them, an apostrophe and a quote among them, with no escape in the code", [...scriptCalls(own).map((c) => c.code), ...sent.filter((c, i) => i !== 1 && i !== 2)].every((c) => c.length <= CAP) && sent.every((c) => !/\\u|\\\\/.test(decl(c))
    && JSON.stringify(new Function(`${decl(c)}; return fileSettings;`)()) === JSON.stringify(own)));
}
let allParse = true; for (const c of every) { try { new vm.Script(`(async () => {\n${c}\n})`); } catch { allParse = false; } }
ok('…and each parses as the body use_figma runs', allParse);
// (the stored walk as the store call keeps it: one call's __snap, or, where the code is in parts past the cap, the text the
// last part joins from the kept ones, captured as it is stored, before the walk would run)
const storedWalk = () => {
  const parts = calls(plan).filter((c) => /storing the walk/.test(c.call)).map((c) => c.code);
  if (parts.length === 1) return new Function(parts[0].slice(0, parts[0].indexOf('\nconst __page')) + '\nreturn __snap;')();
  const data = {}, STOP = {}, page = { name: 'Snapshot (temporary)', getSharedPluginData: (ns, k) => data[k] || '', setSharedPluginData: (ns, k, v) => { if (k === 'code') { data.code = v; throw STOP; } data[k] = v; } };
  const figma = { root: { children: [page] }, createPage: () => page };
  const Async = Object.getPrototypeOf(async () => {}).constructor;
  return (async () => { for (const code of parts) { try { await new Async('figma', code)(figma); } catch (e) { if (e !== STOP) throw e; } } return new Function('return ' + data.code)(); })();
};
const snap = await storedWalk();
ok("the stored walk round-trips: new Function('return ' + its text) gives the same function", typeof snap === 'function' && new Function('return ' + snap.toString())().toString() === snap.toString());

// the calls run against a stand-in figma: the parts walk what one whole walk does, and join in its order
{
  let ids = 100;
  const shared = () => { const d = {}; return { sharedPluginData: { [NS]: d }, setSharedPluginData: (ns, k, v) => { d[k] = v; }, getSharedPluginData: (ns, k) => d[k] || '' }; };
  const frame = (type, name) => ({ id: `9:${ids++}`, type, name, children: [], ...shared(), exportAsync: async (o) => (o && o.format === 'SVG_STRING' ? '<svg/>' : new Uint8Array([1])), appendChild(c) { if (c.parent) c.parent.children.splice(c.parent.children.indexOf(c), 1); c.parent = this; this.children.push(c); }, remove() { if (this.parent) this.parent.children.splice(this.parent.children.indexOf(this), 1); this.removed = true; }, createInstance() { return Object.assign(frame('INSTANCE', this.name), { width: this.width, height: this.height }); }, resize() {}, setExplicitVariableModeForCollection() {}, findAll(f) { const out = []; const v = (n) => { for (const c of n.children || []) { if (f(c)) out.push(c); v(c); } }; v(this); return out; }, findAllWithCriteria({ types }) { return this.findAll((c) => types.includes(c.type)); }, loadAsync: async () => {} });
  const page = (name, comps) => { const p = frame('PAGE', name); for (const [nm, id, variants = 0] of comps) { const c = Object.assign(frame(variants ? 'COMPONENT_SET' : 'COMPONENT', nm), { id, width: 40, height: 20, componentPropertyDefinitions: {}, boundVariables: {} }); p.appendChild(c); } return p; };
  const pages = [page('Cover', []), page('Button', [['Button', '1:1'], ['Link', '1:2']]), page('Table', [['Table', '2:1']]), page('Icons', [['Arrow', '3:1']]), page('Chip', [['Chip', '4:1'], ['Tag', '4:2'], ['Badge', '4:3']]), page('Button', [['Card', '5:1']])];
  pages[3].children[0].description = 'arrow → direction';
  Object.assign(pages[4].children[1], { paragraphSpacing: 5, listSpacing: 3 });
  // two collections sharing a name, the file's (with a Dark mode) and another library's: a layer bound to the library's
  // records it; a variable Figma never answers, which every call meets; and pages Figma loads one by one only
  const alias = (id) => ({ type: 'VARIABLE_ALIAS', id });
  const vars = { 'v:l': { id: 'v:l', key: 'kl', name: 'pill-edge', variableCollectionId: 'c:l', remote: false, scopes: [], valuesByMode: { m: { r: 0, g: 0, b: 0, a: 1 }, d: { r: 1, g: 1, b: 1, a: 1 } } },
    'Lib/v:r': { id: 'Lib/v:r', key: 'kr', name: 'Pill Edge', variableCollectionId: 'c:r', remote: true, scopes: [], valuesByMode: { mr: { r: 1, g: 0, b: 0, a: 1 } } } };
  const colls = { 'c:l': { id: 'c:l', name: 'Shades', modes: [{ modeId: 'm', name: 'Light' }, { modeId: 'd', name: 'Dark' }], defaultModeId: 'm', variableIds: ['v:l'] },
    'c:r': { id: 'c:r', name: 'Lib', remote: true, modes: [{ modeId: 'mr', name: 'Value' }], defaultModeId: 'mr', variableIds: ['Lib/v:r'] } };
  Object.assign(pages[4].children[2], { strokeWeight: 1, strokes: [{ type: 'SOLID', visible: true, opacity: 1, color: { r: 1, g: 0, b: 0 }, boundVariables: { color: alias('Lib/v:r') } }] });
  pages[5].children[0].boundVariables = { itemSpacing: alias('Lib/v:gone') };
  let asked = 0, lookups = 0;
  // (a lookup given up on waits five seconds in the plugin; here every timer fires at once)
  const realTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (f) => realTimeout(f, 0);
  globalThis.figma = { root: { name: 'Document', children: pages }, fileKey: 'K', skipInvisibleInstanceChildren: false,
    variables: { getVariableByIdAsync: (id) => (lookups++, id === 'Lib/v:gone' ? (asked++, new Promise(() => {})) : Promise.resolve(vars[id] || null)), getLocalVariablesAsync: async () => [vars['v:l']], getLocalVariableCollectionsAsync: async () => [colls['c:l']], getVariableCollectionByIdAsync: async (id) => colls[id] || null },
    getLocalTextStylesAsync: async () => [], getLocalEffectStylesAsync: async () => [], getLocalPaintStylesAsync: async () => [], getStyleByIdAsync: async () => null,
    // (a node by its id, anywhere under the root, as Figma finds it)
    getNodeByIdAsync: async (id) => { const find = (x) => { if (x.id === id) return x; for (const c of x.children || []) { const f = find(c); if (f) return f; } return null; }; for (const pg of pages) { const f = find(pg); if (f) return f; } return null; },
    loadAllPagesAsync: async () => { throw new Error('loadAllPagesAsync is refused here, as in the cloud'); }, base64Encode: () => 'AQ==', createFrame: () => frame('FRAME', ''), createPage() { const p = frame('PAGE', ''); pages.push(p); return p; } };
  const run = (code) => new (Object.getPrototypeOf(async () => {}).constructor)(code)();
  const runTokens = async () => { let r; for (const c of tokensCalls()) r = await run(c); return r; };
  // (the sets found by Figma's type index: a findAll over every layer ran the cloud out of memory, 2026-12-10)
  const listed = pages.map((p) => [p, p.findAll, p.findAllWithCriteria]);
  for (const [p, f] of listed) { p.findAllWithCriteria = ({ types }) => f.call(p, (c) => types.includes(c.type)); p.findAll = () => { throw new Error('a findAll over every layer of ' + p.name); }; }
  const planned = await run(planCode());
  for (const [p, f, w] of listed) { p.findAll = f; p.findAllWithCriteria = w; }
  ok('the plan finds each page\'s sets by the type index, never a findAll over its layers', Array.isArray(planned) && planned.length > 0, JSON.stringify(planned).slice(0, 200));
  ok('the plan names each set by page, the icon page left out', JSON.stringify(planned.map((pg) => [pg.index, pg.sets.map((s) => s.id)])) === '[[1,["1:1","1:2"]],[2,["2:1"]],[4,["4:1","4:2","4:3"]],[5,["5:1"]]]' && planned[0].sets[0].walks === 1);
  const steps = sized(planned, 2);
  const rest = steps.slice(1).map(partCode);
  const holders = [];
  // the parts run out of order: collect puts them back
  globalThis.__RUN = 'T1 what the components bind';
  const bound = await run(made[0].code);
  ok('the walk of what the components bind is handed over, no holder of its own', bound && !bound.holder && bound.handed > 0, JSON.stringify(bound));
  globalThis.__RUN = 'T1 tokens';
  const tokensAt = (await runTokens()).holder;
  delete globalThis.__RUN;
  ok('…and the tokens call of its own run takes it, and removes it', !pages.find((p) => p.name === 'Snapshot (temporary)').children.some((f) => f.name === 'handover bound'));
  // (each part finds its page's sets by the type index too: a part of 490 walks ran the cloud out of memory, 3 runs of 3,
  // until 0.130.6, 2026-12-10)
  const kept = pages.map((p) => [p, p.findAll, p.findAllWithCriteria]);
  for (const [p, f] of kept) { p.findAllWithCriteria = ({ types }) => f.call(p, (c) => types.includes(c.type)); p.findAll = () => { throw new Error('a findAll over every layer of ' + p.name); }; }
  let partsRan = 0;
  try {
    // (every part of the store call, its code kept part by part where it is past the cap, the last one storing and walking)
    let stored = null; for (const code of storeCode(steps[0])) stored = await run(code);
    holders.push(stored.holder); partsRan++;
    for (const c of rest.reverse()) { holders.push((await run(c)).holder); partsRan++; }
  } finally { for (const [p, f, w] of kept) { p.findAll = f; p.findAllWithCriteria = w; } }
  ok('…and each part finds them so, never a findAll over a page\'s layers', partsRan === steps.length, `${partsRan} of ${steps.length}`);
  const handed = (page, k) => { const f = page.children.find((x) => x.name === `handover ${k}`); return f ? JSON.parse(Array.from({ length: Number(f.getSharedPluginData(NS, 'n')) }, (_, i) => f.getSharedPluginData(NS, `c${i}`)).join('')) : null; };
  const asRest = (n) => ({ id: n.id, sharedPluginData: n.sharedPluginData, children: n.children.map(asRest) });
  const tmp = pages.find((p) => p.name === 'Snapshot (temporary)');
  const found = holders.map((id) => joined(asRest(tmp.children.find((h) => h.id === id))));
  const top = joined(asRest(tmp.children.find((h) => h.id === tokensAt)));
  ok('the tokens call leaves the tokens, the sets the parts must walk, and the icon names by collectLibrary\'s own expressions', top.tokens && top.sets.join() === '1:1,1:2,2:1,4:1,4:2,4:3,5:1' && top.iconPage === 'Icons' && top.iconSets.join() === 'Arrow' && top.iconDescriptions.Arrow === 'arrow → direction' && Object.values(tmp.children.find((h) => h.id === tokensAt).children[0].sharedPluginData[NS]).every((e) => /^[\x00-\x7f]*$/.test(e)));
  const askedRun = asked;
  const whole = join([top, ...found]);
  const ref = await vm.runInContext(readFileSync(PLUGIN, 'utf8') + '\n;collectTokens().then(() => collectComponents({ withIcons: false, previews: [], darkModes: async () => [] }))', vm.createContext({ figma: globalThis.figma, console, setTimeout: globalThis.setTimeout, clearTimeout }));
  ok('the parts, run in any order, join into what one whole walk gives, in its order, the icons named; two pages of one name each walked once', JSON.stringify(whole.components) === JSON.stringify(ref) && whole.components.length === 7 && steps[0].scope === null && whole.iconSets.join() === 'Arrow' && whole.icons.length === 0);
  ok('a part returns what its nodes left unrecorded, which the join keeps as the whole walk does', found.some((f) => JSON.stringify(f.unrecorded) === '["Tag.paragraphSpacing","Tag.listSpacing"]') && whole.tokens._meta.unrecorded.join() === 'Tag.paragraphSpacing,Tag.listSpacing' && ref.length === 7);
  ok('a variable Figma never answers is asked once a run and counted once, however many parts meet it', askedRun === 1 && top.unanswered === 1 && found.every((f) => f.unanswered === 0) && whole.tokens._meta.variablesUnanswered === 1 && tmp.getSharedPluginData(NS, 'unanswered') === '1', `asked ${askedRun}, ${JSON.stringify(found.map((f) => f.unanswered))}`);
  ok('…and named by its id and kind in the joined tokens, once', JSON.stringify(whole.tokens._meta.unansweredLookups.map((x) => x.kind)) === '["variable"]' && found.every((f) => f.unread.length === 0), JSON.stringify(whole.tokens._meta.unansweredLookups));
  const pillOf = (cs) => JSON.stringify(cs).match(/"collections":\{[^}]*\}/g);
  ok('the tokens call hands each part the names more than one collection holds, another library\'s too, so a part records which a layer binds', JSON.stringify(handed(tmp, 'shared')) === '["pill-edge"]' && JSON.stringify(pillOf(whole.components)) === '["\\"collections\\":{\\"Pill Edge\\":\\"Lib\\"}"]', JSON.stringify(pillOf(whole.components)));
  { // a part that fails writing its holder leaves the count as it was: here one that meets the unanswered variable afresh
    const was = tmp.getSharedPluginData(NS, 'unanswered'), make = globalThis.figma.createFrame;
    tmp.setSharedPluginData(NS, 'unanswered', '0'); tmp.children.find((f) => f.name === 'handover missed').remove();
    globalThis.figma.createFrame = () => { throw new Error('no frame'); };
    let failed = false; try { await run(partCode(steps.at(-1))); } catch { failed = true; } finally { globalThis.figma.createFrame = make; }
    ok('a part stores its unanswered count only once its holder is written, so a part that fails writing it leaves the count as it was', failed && tmp.getSharedPluginData(NS, 'unanswered') === '0');
    await run(partCode(steps.at(-1)));
    ok('…and one that writes it leaves its own', tmp.getSharedPluginData(NS, 'unanswered') === '1');
    // the imports' strikes are carried from part to part as the lookups' are: a part takes three and leaves three, so an
    // import no one here may see is waited for three times a run, not three times a part (review, 2026-12-07)
    tmp.setSharedPluginData(NS, 'importsTimedOut', '3');
    await run(partCode(steps.at(-1)));
    ok('…and the imports\' strikes are taken from the part before and left for the next', tmp.getSharedPluginData(NS, 'importsTimedOut') === '3');
    tmp.setSharedPluginData(NS, 'importsTimedOut', '0');
    tmp.setSharedPluginData(NS, 'unanswered', was);
  }
  const head = top;
  assert.throws(() => join([head, ...found.slice(1)]), /no part walked 2 planned sets \(1:1, 1:2\)/); n++; console.log('ok a part not collected is refused, its sets named');
  assert.throws(() => join([head, ...found, found[1]]), /walked more than once/); n++; console.log('ok a part collected twice is refused');
  assert.throws(() => join([{ ...head, sets: head.sets.slice(1) }, ...found]), /not in the file the tokens call read/); n++; console.log('ok a set the tokens call did not find is refused');
  assert.throws(() => join(found), /0 of the holders hold the tokens/); n++; console.log('ok parts with no tokens holder are refused');
  { // a whole run's two calls on the same file join into what one call of the plugin's collectLibrary(true) gives: its
    // components, icons, graphics, previews and counts
    pages.push(page('Graphics', [['Hero', '6:1']]));
    asked = 0;
    const rest = scriptCalls().slice(tokensCalls().length), t = (await runTokens()).holder;
    lookups = 0;
    let c; for (const r of rest) c = (await run(r.code)).holder;
    const again = lookups;
    const at = (id) => joined(asRest(tmp.children.find((h) => h.id === id)));
    const both = join([at(t), at(c)]);
    ok('…in which the variable Figma never answers is asked once, and the components call asks for no variable the tokens call read', asked === 1 && again === 0, `asked ${asked}, the components call looked up ${again}`);
    const one = await vm.runInContext(readFileSync(PLUGIN, 'utf8') + '\n;collectLibrary(true)', vm.createContext({ figma: globalThis.figma, console, setTimeout: globalThis.setTimeout, clearTimeout }));
    const same = (k) => JSON.stringify(both[k]) === JSON.stringify(one[k]);
    const differ = ['components', 'icons', 'graphics', 'previews', 'iconSets', 'iconPage', 'iconDescriptions', 'unreadable'].filter((k) => !same(k));
    ok('a whole run\'s tokens call and components call join into what one call of collectLibrary(true) gives: components, icons, graphics, previews, the unanswered count and the collections recorded',
      !differ.length && both.graphics.length === 1 && both.previews.length === 8 && both.previews.every((p) => p.dark) && both.icons.length === 1 && both.tokens._meta.variablesUnanswered === 1 && one.tokens._meta.variablesUnanswered === 1 && JSON.stringify(both.tokens.collections) === JSON.stringify(one.tokens.collections) && JSON.stringify(pillOf(both.components)) === JSON.stringify(pillOf(whole.components)),
      `differ: ${differ.join(', ')}; graphics ${both.graphics.length}, previews ${both.previews.length}, unanswered ${both.tokens._meta.variablesUnanswered}/${one.tokens._meta.variablesUnanswered}`);
  }
  { // a list handed over past one entry's 100 kB goes in several, and comes back whole
    const many = Array.from({ length: 1500 }, (_, i) => `Lib/v:gone-${String(i).padStart(4, '0')}-${'x'.repeat(70)}`);
    pages.push(page('Many', [['Many', '7:1']]));
    pages.at(-1).children[0].boundVariables = Object.fromEntries(many.map((id, i) => [`f${i}`, alias(id)]));
    const real = globalThis.figma.variables.getVariableByIdAsync;
    globalThis.figma.variables.getVariableByIdAsync = (id) => (id.startsWith('Lib/v:gone') ? new Promise(() => {}) : real(id));
    await runTokens();
    globalThis.figma.variables.getVariableByIdAsync = real;
    const f = tmp.children.find((x) => x.name === 'handover missed'), back = handed(tmp, 'missed');
    ok('a list handed over past one entry\'s 100 kB goes in several, each under it, and comes back whole', Number(f.getSharedPluginData(NS, 'n')) >= 2 && Object.values(f.sharedPluginData[NS]).every((e) => e.length <= CHUNK) && many.every((id) => back.includes(id)), `${f.getSharedPluginData(NS, 'n')} entries, ${back.length} ids`);
  }
  { // end to end: a whole run whose list of the file's own variables Figma never answers is refused by the store, which
    // names the list, and its walk still ran (each id asked by id)
    const real = globalThis.figma.variables.getLocalVariablesAsync;
    globalThis.figma.variables.getLocalVariablesAsync = () => new Promise(() => {});
    const rest = scriptCalls().slice(tokensCalls().length), t = (await runTokens()).holder;
    let c; for (const r of rest) c = (await run(r.code)).holder;
    globalThis.figma.variables.getLocalVariablesAsync = real;
    const at = (id) => joined(asRest(tmp.children.find((h) => h.id === id)));
    const p = join([at(t), at(c)]);
    const { writeLibrary } = createRequire(import.meta.url)('./store.cjs');
    const r = writeLibrary(p, {});
    ok('a run whose list of the file\'s own variables Figma never answers is refused by the store, which names the list', r.refused && /went unanswered in Figma \(.*list local variables/.test(r.refused) && p.components.length > 0, r.refused || JSON.stringify(r).slice(0, 300));
  }
  { // a store call past use_figma's cap goes in parts, each within it, as a large components call does (held to the cap, not SHARE): each but the last keeps its
    // run of the walk on the temporary page, the last joins them, stores the walk and runs the first part (98baaee8:
    // material3's store call was 50 175 characters)
    const big = { iconPages: `^(${Array.from({ length: 400 }, (_, i) => `Icons ${i}`).join('|')})$` };
    const split = storeCode(steps[0], big), one = storeCode(steps[0]);
    const outs = []; for (const c of split) outs.push(await run(c));
    const after = await run(partCode(steps[1]));
    ok('a store call past the cap is sent in parts, each within it, the last storing the walk and leaving the first part\'s holder, which the next part runs', split.length >= 2 && split.join('').length > one.join('').length && [...split, ...one].every((c) => c.length <= CAP) && outs.slice(0, -1).every((o) => o.kept && !o.holder) && outs.at(-1).holder && after.holder, `${split.length} calls of ${split.map((c) => c.length).join(', ')}; ${JSON.stringify(outs)}`);
    const at = (id) => joined(asRest(tmp.children.find((h) => h.id === id)));
    ok('…and its holder holds what the store call in one gives', JSON.stringify(at(outs.at(-1).holder).components) === JSON.stringify(found[0].components) && found[0].components.length > 0);
  }
  { // in a host that defines __html__ (the Desktop Bridge does), no call opens the plugin's window or writes its
    // relaunch data: every call's code is made headless by the one shaping (mcp.mjs shaped)
    const did = [];
    globalThis.__html__ = '<p>window</p>';
    Object.assign(globalThis.figma, { showUI: () => did.push('showUI') });
    Object.assign(globalThis.figma.root, { getRelaunchData: () => ({}), setRelaunchData: () => did.push('setRelaunchData') });
    const each = [planCode(), ...tokensCalls(), ...componentsCalls(), ...storeCode(steps[0]), ...steps.slice(1).map(partCode)];
    for (const c of each) await run(c);
    delete globalThis.__html__; delete globalThis.figma.showUI; delete globalThis.figma.root.getRelaunchData; delete globalThis.figma.root.setRelaunchData;
    ok(`with __html__ defined, none of the ${each.length} calls (plan, tokens, components, store, parts) opens the window or writes relaunch data`, each.length >= 6 && !did.length, did.join());
  }
  { // the walk of what the components bind, in calls bounded by time (a budget of 0: one component a call), each taking up
    // where the one before stopped; the tokens call takes only a walk that finished (48e118c8: carbon's one walk ran
    // Figma's cloud out of memory, a null thrown, at ~78 000 layers, 2 runs of 2)
    const tmp0 = pages.find((p) => p.name === 'Snapshot (temporary)');
    const handedBound = () => { const f = tmp0.children.find((x) => x.name === 'handover bound'); return f ? JSON.parse(Array.from({ length: Number(f.getSharedPluginData(NS, 'n')) }, (_, i) => f.getSharedPluginData(NS, `c${i}`)).join('')) : null; };
    globalThis.__RUN = 'W1 what the components bind';
    await run(boundCode());
    const whole = handedBound();
    globalThis.__RUN = 'W2 what the components bind';
    const rs = []; let r; do { r = await run(boundCode({}, 0)); rs.push(r); } while (r && r.more && rs.length < 50);
    const parted = handedBound();
    delete globalThis.__RUN;
    ok('the walk of what the components bind, with no time left a call, walks one component a call, each from where the one before stopped, and hands over what one whole walk does', rs.length > 2 && rs.slice(0, -1).every((x, i) => x.more && x.at === i + 1) && !rs.at(-1).more && JSON.stringify(parted.ids.sort()) === JSON.stringify(whole.ids.sort()) && whole.ids.length > 0 && parted.run === 'W2' && parted.at === undefined, JSON.stringify(rs));
    globalThis.__RUN = 'W3 what the components bind';
    await run(boundCode({}, 0));
    const unfinished = handedBound();
    globalThis.__RUN = 'W3 tokens';
    await runTokens();
    delete globalThis.__RUN;
    ok('…and a walk not finished is not taken by the tokens call (it walks for itself)', unfinished.at === 1 && !tmp0.children.some((f) => f.name === 'handover bound'), JSON.stringify(unfinished && unfinished.at));
  }
  { // 0.143.0: another library's components placed here, each read whole once across every call of the walk, not once a
    // call, their time the call's own; the parted walk hands over what the whole one does, one it could not read said by
    // the tokens call and kept in the joined payload (report ae1c4b66)
    const tmp0 = pages.find((p) => p.name === 'Snapshot (temporary)'), was = globalThis.figma.getNodeByIdAsync;
    const handed = () => { const f = tmp0.children.find((x) => x.name === 'handover bound'); return JSON.parse(Array.from({ length: Number(f.getSharedPluginData(NS, 'n')) }, (_, i) => f.getSharedPluginData(NS, `c${i}`)).join('')); };
    const asks = {}, lent = Object.fromEntries(['a', 'b', 'c'].map((k) => {
      const set = { type: 'COMPONENT_SET', id: 'Z:' + k, key: 'k' + k, name: 'Lent ' + k, remote: true, boundVariables: {}, children: [] };
      set.children = ['On', 'Off'].map((v) => ({ type: 'COMPONENT', id: `Z:${k}${v}`, name: v, remote: true, parent: set, boundVariables: v === 'Off' ? { opacity: alias('Lib/' + k) } : {}, children: [] }));
      return [set.id, set];
    }));
    globalThis.figma.getNodeByIdAsync = async (id) => (id === 'Z:lost' ? null : lent[id] ? (asks[id] = (asks[id] || 0) + 1, lent[id]) : was(id));
    const lost = { type: 'COMPONENT', id: 'Z:lost', key: 'klost', name: 'Lost', remote: true, parent: null, boundVariables: {}, children: [] };
    const placed = (main) => ({ type: 'INSTANCE', id: 'i' + main.id, name: 'Placed', visible: true, boundVariables: {}, children: [], getMainComponentAsync: async () => main });
    // (placed by two components, so by two calls; one lent main holds another)
    lent['Z:a'].children[1].children.push(placed(lent['Z:c'].children[0]));
    const at = [pages[1].children[0], pages[2].children[0]], kids = at.map((c) => c.children);
    for (const c of at) c.children = [placed(lent['Z:a'].children[0]), placed(lent['Z:b'].children[0]), placed(lost)];
    globalThis.__RUN = 'L1 what the components bind';
    await run(boundCode());
    const whole = handed(), once = JSON.stringify(asks);
    for (const k of Object.keys(asks)) delete asks[k];
    globalThis.__RUN = 'L2 what the components bind';
    const rs = []; let r; do { r = await run(boundCode({}, 0)); rs.push(r); } while (r && r.more && rs.length < 50);
    const parted = handed();
    ok("another library's placed components are read by the calls too, their unplaced variants' variables among what is handed over", ['Lib/a', 'Lib/b', 'Lib/c'].every((i) => whole.ids.includes(i)), JSON.stringify(whole.ids));
    ok('…each once across all the calls, with no time left a call one a call after the file\'s own, each call further than the one before', JSON.stringify(asks) === once && Object.values(asks).join() === '1,1,1' && !rs.at(-1).more && rs.slice(1, -1).every((x, i) => x.at === rs[i].at + 1) && rs.length === rs.at(-2).of, JSON.stringify([asks, rs]));
    ok('…and the calls hand over what one whole walk does, the one not in the file said', JSON.stringify([parted.ids, parted.fx, parted.unread].map((x) => x.map((y) => JSON.stringify(y)).sort())) === JSON.stringify([whole.ids, whole.fx, whole.unread].map((x) => x.map((y) => JSON.stringify(y)).sort())) && parted.unread.length === 1 && parted.unread[0].name === 'what klost binds', JSON.stringify([whole.unread, parted.unread]));
    globalThis.__RUN = 'L2 tokens';
    const h = await runTokens();
    delete globalThis.__RUN;
    const head = joined(asRest(tmp0.children.find((x) => x.id === h.holder)));
    ok('…which the tokens call says in its own holder', JSON.stringify(head.unreadable) === JSON.stringify(parted.unread), JSON.stringify(head.unreadable));
    at.forEach((c, i) => { c.children = kids[i]; });
    globalThis.figma.getNodeByIdAsync = was;
  }
  { // what makes every send a read (toolkit-standard §D 0, principle I2: each says `does: 'reads'`): the document after a
    // whole run, claimed, cleaned and released, is the document before it, to the last key; a write planted in a call is seen
    const rootData = {};
    Object.assign(globalThis.figma.root, { sharedPluginData: rootData, getSharedPluginData: (ns, k) => (rootData[ns] || {})[k] || '', setSharedPluginData: (ns, k, v) => { const d = rootData[ns] = rootData[ns] || {}; if (v === '') delete d[k]; else d[k] = v; if (!Object.keys(d).length) delete rootData[ns]; }, getSharedPluginDataKeys: (ns) => Object.keys(rootData[ns] || {}) });
    const state = (skip) => { const up = []; return JSON.stringify(globalThis.figma.root, function (k, v) { if (k === 'parent') return undefined; if (skip && v && v.type === 'PAGE' && v.name === 'Snapshot (temporary)') return undefined; if (v && typeof v === 'object') { while (up.length && up.at(-1) !== this) up.pop(); if (up.includes(v)) return '(above)'; up.push(v); } return v; }); };
    const tidy = async () => { for (const p of pages.filter((x) => x.name === 'Snapshot (temporary)')) p.remove = () => { pages.splice(pages.indexOf(p), 1); }; await run(CLEANUP); };
    await tidy();
    const sends = [planCode(), made[0].code, ...tokensCalls(), ...componentsCalls(), ...storeCode(steps[0]), ...steps.slice(1).map(partCode)];
    const wholeRun = async (codes) => { const before = state(); const claim = await run(CLAIM('777')); await run(BEAT('777')); for (const c of codes) await run(HOLDS('777') + c); await run(STAMP('777')); await tidy(); await run(RELEASE('777')); return { claim, before, after: state() }; };
    const clean = await wholeRun(sends);
    ok(`a whole run (${sends.length} calls, claimed and released) leaves the document as it found it, to the last key: every send is a read`, clean.claim.ok === true && clean.before === clean.after, clean.after.slice(-300));
    const button = pages[1].children[0], name = button.name;
    const foul = await wholeRun([...sends, "figma.root.children[1].children[0].name = 'Renamed';"]);
    button.name = name;
    ok('…and one that renames a component is told', foul.before !== foul.after);
  }
  globalThis.setTimeout = realTimeout;
  delete globalThis.figma;
}
{
  const head = { tokens: { _meta: {} }, unanswered: 1, sets: ['a', 'b'] };
  const part = (id, more) => ({ sets: [id], components: [], unrecorded: [], unreadable: [], unanswered: 1, ...more });
  const a = part('a', { unrecorded: [...Array.from({ length: 199 }, (_, i) => `x${i % 3}`), ...Array.from({ length: 60 }, (_, i) => `over${i}`)], unreadable: [{ name: 'Bad', reason: 'r' }, { name: 'Set', page: 'P', reason: 'r' }], unanswered: 2 });
  const b = part('b', { unrecorded: ['late'], unreadable: [{ name: 'Bad', reason: 'r' }, { name: 'Worse', reason: 'r' }, { name: 'Set', page: 'P', reason: 'r' }], unanswered: 1, unread: [{ id: 'v:2', kind: 'variable', at: 'P / B' }] });
  head.unread = [{ id: 'v:0', kind: 'variable' }]; a.unread = [{ id: 'v:1', kind: 'collection', at: 'P / A' }];
  const j = join([head, b, a]);
  ok('each lookup given up on is named in the joined tokens, the tokens call\'s first, then each part\'s in plan order', j.tokens._meta.unansweredLookups.map((x) => x.id).join() === 'v:0,v:1,v:2');
  ok('every unrecorded property is kept as the whole walk keeps it, once, in plan order: none past a fixed number is lost (0.152.0)', j.tokens._meta.unrecorded.join() === ['x0', 'x1', 'x2', ...Array.from({ length: 60 }, (_, i) => `over${i}`), 'late'].join());
  ok('the run\'s unanswered count is the tokens call\'s plus what each part added, whatever order the parts ran in', j.tokens._meta.variablesUnanswered === 4);
  ok('what the tokens call could not read of what a component binds is kept in the joined payload', join([{ ...head, tokens: { _meta: {} }, unreadable: [{ name: 'what kx binds', page: 'Another library', reason: 'r' }] }, part('a'), part('b')]).unreadable[0].name === 'what kx binds');
  ok('a variant unreadable in two parts is listed once, as the walk lists it; a set\'s entry, which says its page, each time', j.unreadable.map((x) => x.name).join() === 'Bad,Set,Worse,Set');
  const c = part('a', { unreadable: [{ name: 'Card', page: 'P', reason: 'r' }] }), d = part('b', { unreadable: [{ name: 'Card', reason: 'r' }] });
  ok('a variant\'s entry after a set\'s of the same name, in another part, is dropped, as the walk drops it', join([head, c, d]).unreadable.length === 1);
  assert.throws(() => payloadOf([head]), /no part walked 2 planned sets/); n++; console.log('ok a tokens holder collected alone is refused, never delivered as a whole run');
  assert.throws(() => payloadOf([a]), /0 of the holders hold the tokens/); n++; console.log('ok a part holder collected alone is refused, never delivered as a whole run');
  ok('one whole run\'s holder is delivered as it is', payloadOf([{ tokens: {}, components: [] }]).components.length === 0);
}
// 2026-11-30: the run in parts through the Desktop Bridge: the plan, then each call of it in order, each holder kept
// for the REST read; a call that leaves no holder, or fails, removes the temporary page and stops the run
{
  const plan = [{ index: 0, name: 'Page', sets: [{ id: '1:1', walks: 3 }] }, { index: 1, name: 'Other', sets: [{ id: '2:1', walks: 498 }] }];
  const ran = [];
  const polled = (code) => /getSharedPluginData\("toolkit\.snapshot", 'run'\)|'run'\) ===/.test(code) && !/^globalThis/.test(code);
  // (a store call's kept part answers as the plugin's does, no holder, and is no call of the run's order: the walk is
  // past the cap, 2026-12-11)
  const exec = (fail) => async (code, what) => { if (polled(code)) return []; if (kept(what)) return { kept: what }; ran.push(what); if (code === CLEANUP) return { removed: 1 }; if (/componentSets/.test(code) && what === 'the plan') return plan; if (fail && ran.length === fail) throw new Error('bridge gave up'); return { holder: `H${ran.length}` }; };
  { // the walk of what the components bind, stopped for its time, is made again at once until it finishes; a store
    // call's kept parts leave no holder (48e118c8, 98baaee8)
    const said = [];
    let left = 2;
    await bridged(async (code, what) => { if (polled(code)) return []; said.push(what); if (what === 'the plan') return plan; if (/^what the components bind/.test(what)) return left ? { handed: 1, more: true, at: 3 - left--, of: 3 } : { handed: 2 }; return { holder: 'H' }; }, {}, { run: 'RB' });
    ok('bridged: a walk of what the components bind stopped for its time is made again, saying where it takes up, until it finishes, then the tokens call', said.filter((w) => !/kept for the last/.test(w)).slice(0, 5).join(' | ') === 'the plan | what the components bind | what the components bind, from component 2 of 3 | what the components bind, from component 3 of 3 | tokens', said.join(' | '));
    const kept = [];
    await bridged(async (code, what) => { if (polled(code)) return []; kept.push(what); if (what === 'the plan') return plan; if (/kept for the last/.test(what)) return { kept: '1 of 2' }; return /bind/.test(what) ? { handed: 0 } : { holder: 'H' }; }, { iconPages: `^(${Array.from({ length: 400 }, (_, i) => `Icons ${i}`).join('|')})$` }, { run: 'RK' });
    ok('…and a store call in parts is made part by part, the kept ones leaving no holder', kept.filter((w) => /storing the walk/.test(w)).length >= 2, kept.join(' | '));
  }
  { // review: a bound call that made no progress (its handover lost) leaves the tokens call to walk for itself, never
    // stops the run; a store call's kept part that times out fails at once, never waited on for a holder it never writes
    const said = [];
    await bridged(async (code, what) => { if (polled(code)) return []; said.push(what); if (what === 'the plan') return plan; if (/^what the components bind/.test(what)) return { handed: 1, more: true, at: 1, of: 3 }; return { holder: 'H' }; }, {}, { run: 'RN' });
    ok('bridged: a walk of what the components bind that takes up nowhere further is left, and the tokens call follows', said.filter((w) => /bind/.test(w)).length === 2 && said.includes('tokens'), said.join(' | '));
    const waits = [];
    const big = { iconPages: `^(${Array.from({ length: 400 }, (_, i) => `Icons ${i}`).join('|')})$` };
    const e = await bridged(async (code, what) => { if (polled(code)) { waits.push(what); return []; } if (what === 'the plan') return plan; if (/kept for the last/.test(what)) throw new Error('plugin_timeout'); return /bind/.test(what) ? { handed: 0 } : code === CLEANUP ? {} : { holder: 'H' }; }, big, { run: 'RT', sleep: async () => {}, every: 1, within: 10 }).then(() => null, (x) => x);
    ok('…and a store call\'s kept part that times out fails at once, with no wait for a holder', e && /plugin_timeout/.test(e.message) && !waits.length, `${e && e.message}; ${waits.join(' | ')}`);
  }
  const holders = await bridged(exec(0));
  ok('bridged: the plan, then the walk handed over, the tokens call and each part in order, their holders returned (none for the walk) and the page left for the read',
    JSON.stringify(holders) === JSON.stringify(['H3', 'H4', 'H5', 'H6']) && ran[0] === 'the plan' && ran[1] === 'what the components bind' && ran[2] === 'tokens' && ran[5] === REMOTE_CALL && ran.length === 6 && !ran.includes('cleanup'));
  ran.length = 0;
  const failed = await bridged(exec(3)).then(() => null, (e) => e);
  ok('…a call that fails removes the temporary page and stops the run, saying why', failed && /bridge gave up/.test(failed.message) && ran.at(-1) === 'cleanup' && ran.length === 4);
  ran.length = 0;
  const empty = await bridged(async (code, what) => { if (polled(code)) return []; if (kept(what)) return { kept: what }; ran.push(what); return code === CLEANUP ? {} : what === 'the plan' ? plan : {}; }).then(() => null, (e) => e);
  ok('…and so does one that leaves no holder', empty && /left no holder/.test(empty.message) && ran.at(-1) === 'cleanup');
  ran.length = 0;
  const outlasted = await bridged(async (code, what) => { if (polled(code)) return []; if (kept(what)) return { kept: what }; ran.push(what); if (what === 'what the components bind') throw new Error('plugin_timeout'); return what === 'the plan' ? plan : code === CLEANUP ? {} : { holder: `H${ran.length}` }; });
  ok('…a walk handed over that outlasts the bridge is passed: the tokens call walks for itself, nothing waits for a holder', JSON.stringify(outlasted) === JSON.stringify(['H3', 'H4', 'H5', 'H6']) && ran[2] === 'tokens' && !ran.includes('cleanup'), JSON.stringify(ran));
  // each call says its run and its name to the holder it writes (on the global: a part runs the stored walk as a new
  // Function), and the holder the walk writes takes it
  { const sent = []; await bridged(async (code, what) => { if (!kept(what)) sent.push(code); return what === 'the plan' ? plan : { holder: 'H' }; }, {}, { run: 'R1' });
    ok('…each call is told its run and name, and the holder code stamps them', sent[2].startsWith('globalThis.__RUN = "R1 tokens";') && sent.slice(1).every((c) => c.startsWith('globalThis.__RUN = "R1 ')) && /setSharedPluginData\('toolkit\.snapshot', 'run', __tag\)/.test(sent[2]) && /\} finally \{ delete globalThis\.__RUN; \}$/.test(sent[2])
      // (the tag taken as the call begins, before the walk, wherever a holder is written (a later part runs the stored
      // walk): a straggler from a run given up on stamps its own)
      && sent.slice(1).filter((c) => c.includes('__holder')).length === 2 && sent.slice(1).filter((c) => c.includes('__holder')).every((c) => { const at = c.indexOf("const __tag = typeof globalThis.__RUN"); return at > 0 && at < c.indexOf('figma.skipInvisibleInstanceChildren') && !/setSharedPluginData\([^)]*globalThis\.__RUN/.test(c); })
      && holdersCode('R1 tokens').includes('"R1 tokens"'), sent.map((c) => c.slice(0, 40)));
    // (each call, wrapped to clear the tag after, still parses as the body the bridge runs)
    const AsyncFunction = (async () => {}).constructor;
    ok('…and each wrapped call still parses', sent.slice(1).every((c) => { try { new AsyncFunction(c); return true; } catch (e) { console.error(e.message); return false; } })); }
  // a part that timed out (the bridge's plugin_timeout, or the plugin's own "timed out") may still be writing: its
  // holder waited for by its run and name, each read short, the wait bounded by the clock; else the page kept
  const slow = (lands, why = 'plugin_timeout: the code may still be running') => { const seen = []; let polls = 0; return { seen, exec: async (code, what, timeout) => { seen.push([what, timeout]);
    if (polled(code)) return ++polls >= lands && code.includes('"R tokens"') ? ['LATE'] : [];
    if (code === CLEANUP) return {}; if (what === 'the plan') return plan; if (what === 'tokens') throw new Error(why); return { holder: `H${seen.length}` }; } }; };
  let clock = 0; const naps = [], sleep = async (ms) => { naps.push(ms); clock += ms; }, now = () => clock;
  const waited = slow(3), got = await bridged(waited.exec, {}, { run: 'R', within: 60000, every: 15000, poll: 20000, sleep, now });
  ok('…a part that outlasts the bridge is waited for, its holder found by its run and name, each read short',
    got[0] === 'LATE' && got.length === 4 && naps.length === 2 && !waited.seen.some(([w]) => w === 'cleanup') && waited.seen.filter(([w]) => /waiting/.test(w)).every(([, t]) => t === 20000), JSON.stringify({ got, naps, seen: waited.seen }));
  const own = slow(1, 'Execution timed out after 600000ms'), mine = await bridged(own.exec, {}, { run: 'R', sleep, now });
  ok('…the plugin\'s own time-out too', mine[0] === 'LATE');
  clock = 0; naps.length = 0;
  // (a read that hangs to its own timeout still ends the wait on the clock)
  const never = slow(99), slowExec = async (code, what, t) => { if (polled(code)) clock += 20000; return never.exec(code, what, t); };
  const lost = await bridged(slowExec, {}, { run: 'R', within: 60000, every: 15000, sleep, now }).then(() => null, (e) => e);
  ok('…one that never leaves one keeps the page within the time, saying how to remove it', lost && lost.kept && /mcp\.mjs cleanup/.test(lost.message) && !never.seen.some(([w]) => w === 'cleanup') && clock <= 60000 + 20000, JSON.stringify({ clock, m: lost && lost.message }));
  // the REST read right after the last part: Figma's copy may lag the bridge's writes
  let tries = 0; naps.length = 0;
  const settled = await readSettled(async () => { if (++tries < 3) throw new Error('1:2 is not in the file: run the script again'); return 'payload'; }, { within: 120000, every: 5000, sleep });
  ok('readSettled: a holder not yet in Figma\'s copy is read again, longer each time', settled === 'payload' && naps.join() === '5000,10000');
  naps.length = 0;
  const gave = await readSettled(async () => { throw new Error('1:2 is not in the file'); }, { within: 120000, every: 5000, sleep }).then(() => null, (e) => e);
  const other = await readSettled(async () => { throw new Error('Figma answered 403'); }, { sleep: async () => { throw new Error('slept'); } }).then(() => null, (e) => e);
  ok('…until the whole time is spent, and any other failure at once', gave && /not in the file/.test(gave.message) && naps.reduce((a, b) => a + b, 0) === 120000 && other && /403/.test(other.message), naps);
  // Ctrl-C: the page removed, then the exit
  { const hooks = {}, events = []; const proc = { on: (e, f) => { hooks[e] = f; }, off: (e) => { delete hooks[e]; }, exit: (c) => events.push(`exit ${c}`) };
    const off = onInterrupt(async () => { events.push('cleanup'); }, proc);
    await hooks.SIGINT();
    ok('onInterrupt: Ctrl-C removes the temporary page, then exits', events.join() === 'cleanup,exit 130');
    off(); ok('…and is removed once the run is done', !hooks.SIGINT); }
}
{ // serviceForRun: the library's own service if one runs, else one started for the run, its file waited for
  const fake = () => { const ev = []; return { ev, start: async () => { ev.push('start'); return { port: 9229, data: '/tmp/x', stop: async () => ev.push('stop') }; } }; };
  const own = { port: 9225, data: '/p/audit' };
  let f = fake(), r = await serviceForRun({ find: () => own, start: f.start, files: async () => [], fileKey: 'K' });
  await r.stop();
  ok('serviceForRun: the library\'s own service is used, nothing started or stopped', r.svc === own && f.ev.length === 0);
  f = fake(); let polls = 0;
  r = await serviceForRun({ find: () => null, start: f.start, files: async () => (++polls >= 3 ? ['K'] : []), fileKey: 'K', sleep: async () => {} });
  ok('…none running: one started, its port and folder handed on, once the file connects', f.ev.join() === 'start' && r.svc.port === 9229 && r.svc.data === '/tmp/x' && polls === 3);
  await r.stop(); ok('…and stopped by the run', f.ev.join() === 'start,stop');
  f = fake(); let t = 0, err = null;
  try { await serviceForRun({ find: () => null, start: f.start, files: async () => [], fileKey: 'K', wait: 3, now: () => t++, sleep: async () => {} }); } catch (e) { err = e; }
  ok('…a file that never connects: the started service stopped once, the error naming the file', err && /K did not connect/.test(err.message) && f.ev.join() === 'start,stop');
  err = null;
  try { await serviceForRun({ find: () => null, start: async () => { throw new Error('no free port'); }, files: async () => [], fileKey: 'K' }); } catch (e) { err = e; }
  ok('…a service that cannot start: said, nothing to stop', err && /none could be started for the run: no free port/.test(err.message));
  f = fake(); const near = { port: 9225, data: '/other/audit' };
  r = await serviceForRun({ find: () => null, connected: async () => near, start: f.start, files: async () => [], fileKey: 'K' });
  ok('…none of its own but one the file is connected to: that one, nothing started (the plugin never dials a new one)', r.svc === near && f.ev.length === 0);
  // (a worktree's run: the library's service runs the main checkout, supervised, which every call would refuse)
  f = fake(); const main = { port: 9232, data: '/p/audit', server: '/main/tools/figma-audit/server.mjs' }; let said = null;
  r = await serviceForRun({ find: () => main, ours: (s) => s !== main, start: f.start, files: async () => ['K'], fileKey: 'K', say: (port, other) => { said = [port, other]; } });
  ok('…the library\'s service another checkout runs: passed over, left running, one started beside it and named', r.svc.port === 9229 && f.ev.join() === 'start' && said[0] === 9229 && said[1] === main);
  await r.stop(); ok('…and only the started one stopped', f.ev.join() === 'start,stop');
  f = fake(); said = null; const dialled = { port: 9226, data: '/q/audit' };
  r = await serviceForRun({ find: () => main, ours: async (s) => s !== main, connected: async () => dialled, start: f.start, files: async () => [], fileKey: 'K', say: (...a) => { said = a; } });
  ok('…passed over, with one of ours the file is already connected to: that one used, nothing started, both said', r.svc === dialled && f.ev.length === 0 && said[0] === null && said[1] === main && said[2] === dialled);
  const { ours } = await import('../figma-audit/services.mjs');
  const HERE_SERVER = new URL('../figma-audit/server.mjs', import.meta.url).pathname;
  const http = await import('node:http');
  // (a service the listing cannot name the script of, asked which checkout it runs, as call() asks)
  const elsewhere = http.createServer((q, res) => res.end(JSON.stringify({ root: '/main', data: '/p/audit' })));
  await new Promise((ok2) => elsewhere.listen(0, '127.0.0.1', ok2));
  const unnamed = await ours({ port: elsewhere.address().port, data: '/p/audit' });
  elsewhere.close();
  ok('ours: a service of this checkout\'s script; never another checkout\'s; one the listing cannot name asked, and another checkout\'s answer is not ours', (await ours({ server: HERE_SERVER })) && !(await ours({ server: '/main/tools/figma-audit/server.mjs' })) && unnamed === false);
}
{ // connectedService: a running service of this checkout every file is connected to, a run's own last
  const { connectedService } = await import('../figma-audit/services.mjs');
  const SERVER = new URL('../figma-audit/server.mjs', import.meta.url).pathname;
  const list = () => [
    { port: 1, data: '/a', server: SERVER, transient: true },
    { port: 2, data: '/b', server: '/elsewhere/server.mjs' },
    { port: 3, data: '/c', server: SERVER },
    { port: 4, data: '/d', server: SERVER },
    { port: 5, data: '/e', server: SERVER, test: true },
  ];
  const files = { 1: ['K', 'L'], 2: ['K', 'L'], 3: ['K'], 4: ['K', 'L'], 5: ['K', 'Z'] };
  const status = async (s) => ({ files: files[s.port].map((fileKey) => ({ fileKey })) });
  ok('connectedService: the first of this checkout\'s services holding every file, a run\'s own after it, never another checkout\'s', (await connectedService(['K', 'L'], { list, status })).port === 4);
  ok('…a run\'s own (transient) holding the files, and no other: borrowed', (await connectedService(['K', 'L'], { list: () => list().filter((x) => x.port !== 4), status })).port === 1);
  ok('…none holding them all, a test\'s own service never counted: null', (await connectedService(['K', 'Z'], { list, status })) === null);
  const slow = async (x) => { if (x.port === 3) throw new Error('refused'); await new Promise((r) => setTimeout(r, x.port === 4 ? 40 : 0)); return { files: ['K', 'L'].map((fileKey) => ({ fileKey })) }; };
  const list2 = () => [...list().slice(0, 4), { port: 6, data: '/f', server: SERVER }];
  ok('…asked all at once, the first in list order holding every file wins, never the first to answer; one refusing skipped', (await connectedService(['K', 'L'], { list: list2, status: slow })).port === 4);
  const { statusOf } = await import('../figma-audit/services.mjs');
  const http = await import('node:http');
  const mute = http.createServer(() => {}); await new Promise((ok2) => mute.listen(0, '127.0.0.1', ok2));
  let said = null; const t0 = Date.now();
  try { await Promise.race([statusOf({ port: mute.address().port }, { timeout: 200 }), new Promise((_, no) => setTimeout(() => no(new Error('hung')), 2000).unref())]); } catch (e) { said = e.message; }
  mute.close();
  ok('statusOf with a timeout gives up on a service that takes the connection and never answers', /no answer/.test(said || '') && Date.now() - t0 < 2000);
}
{ // a --cloud run's kept parts and answers are cleared at its end, nothing else of the namespace
  const pd = { 'part abc': 'code', 'answer r1 0': 'x', 'to-figma-running': '1' };
  new Function('figma', FORGET)({ root: { getSharedPluginDataKeys: () => Object.keys(pd), setSharedPluginData: (ns, k, v) => { pd[k] = v; } } });
  ok('FORGET clears the cloud\'s kept parts and answers in the run\'s file, and nothing else (review 2026-12-07)', pd['part abc'] === '' && pd['answer r1 0'] === '' && pd['to-figma-running'] === '1');
}
{ // claimFile: one run at a time in a file, on the drawing's own marker
  const pd = {}; const figma = { root: { getSharedPluginData: (ns, k) => pd[k] || '', setSharedPluginData: (ns, k, v) => { pd[k] = v; } } };
  const run = (code) => new Function('figma', code)(figma);
  const exec = async (code) => run(code);
  const release = await claimFile(exec, { token: 111, every: 1e9 });
  ok('claimFile: a free file is claimed under the run\'s token, beat at once', pd['to-figma-running'] === '111' && +pd['to-figma-beat'] > 0);
  let said = null; try { await claimFile(exec, { token: 222, every: 1e9 }); } catch (e) { said = e.message; }
  ok('…a second run while the first beats is refused, said to wait', /still running in this file.*wait for it/.test(said || '') && pd['to-figma-running'] === '111');
  pd['to-figma-beat'] = '1'; run(BEAT(222));
  ok('…another run\'s beat changes nothing', pd['to-figma-beat'] === '1');
  run(BEAT(111)); ok('…the holder\'s beat counts', +pd['to-figma-beat'] > 1);
  let threw = null; try { run(HOLDS(222)); } catch (e) { threw = e.message; }
  ok('…a part of a run that lost the file stops before writing', /took this file/.test(threw || ''));
  { // a part beats as it starts, and sets no timer: a timer inside a cloud call broke it (2026-12-07)
    let timers = 0; const was = globalThis.setInterval; globalThis.setInterval = () => { timers++; return 7; };
    try { pd['to-figma-beat'] = '1'; run(HOLDS(111)); } finally { globalThis.setInterval = was; }
    ok('…a part of the holder beats as it starts, and sets no timer inside the call', +pd['to-figma-beat'] > 1 && timers === 0 && !('__BEAT' in globalThis));
  }
  { // the claim lapses after LAPSE, longer than a cloud call can run (about 200 s): a run silent through one call keeps the file
    const { LAPSE } = await import('../component-contract/cloud-draw.mjs');
    pd['to-figma-running'] = '111'; pd['to-figma-beat'] = String(Date.now() - 210000);
    let kept = null; try { await claimFile(exec, { token: 333, every: 1e9 }); } catch (e) { kept = e.message; }
    ok('…a run silent through a call of 210 s still holds the file', LAPSE > 200000 && /still running/.test(kept || '') && pd['to-figma-running'] === '111');
    pd['to-figma-beat'] = String(Date.now() - LAPSE - 1000); const r3 = await claimFile(exec, { token: 333, every: 1e9 }); await r3();
    ok('…and past the lapse the file is taken', pd['to-figma-running'] === '' || pd['to-figma-running'] === '333');
    pd['to-figma-running'] = '111'; pd['to-figma-beat'] = String(Date.now());
  }
  { // a run's own clearing (`forget`) runs as it lets the file go, while it still holds it; a claim refused clears nothing
    const order = []; const ex2 = async (code, what) => { order.push(what); return run(code); };
    pd['to-figma-running'] = ''; const r6 = await claimFile(ex2, { token: 666, every: 1e9, forget: 'return 1;' }); await r6();
    ok('claimFile: forget runs at release, before the file is let go (review round 2)', order.join() === 'the file,forget,release', order);
    pd['to-figma-running'] = String(Date.now()); pd['to-figma-beat'] = String(Date.now()); order.length = 0;
    try { await claimFile(ex2, { token: 667, every: 1e9, forget: 'return 1;' }); } catch { /* refused */ }
    ok('…and a claim refused runs no forget', order.join() === 'the file', order); pd['to-figma-running'] = '';
  }
  { // one beat at a time: behind a slow call the ticks are skipped, never queued
    let beats = 0, free; const slow = async (code) => { if (code === BEAT(555)) { beats++; await new Promise((ok2) => { free = ok2; }); return 1; } return run(code); };
    pd['to-figma-running'] = ''; const r5 = await claimFile(slow, { token: 555, every: 20 });
    await new Promise((ok2) => setTimeout(ok2, 150));
    ok('claimFile: behind a beat that has not answered, the ticks are skipped, never queued (40 deep behind a cloud part, review 2026-12-07)', beats === 1, beats);
    free(); await new Promise((ok2) => setTimeout(ok2, 60)); const after = beats; free && free(); await r5();
    ok('…and beats again once it answers', after >= 2, after);
  }
  await release();
  ok('…released, the file is free again', pd['to-figma-running'] === '');
  pd['to-figma-running'] = String(Date.now() - 300000); pd['to-figma-beat'] = String(Date.now() - 300000);
  const r2 = await claimFile(exec, { token: 333, every: 1e9 });
  ok('…a run silent past the lapse is taken as stalled and the file claimed', pd['to-figma-running'] === '333');
  pd['to-figma-running'] = '999'; await r2();
  ok('…a release never clears a newer run\'s claim', pd['to-figma-running'] === '999');
  pd['to-figma-running'] = String(Date.now()); pd['to-figma-beat'] = String(Date.now());
  ok('…the drawing\'s own marker, set by a drawing, refuses a snapshot', (run(CLAIM(444)) || {}).refused !== undefined && run(RELEASE(444)) === 1);
  { // a drawing by code from before the move to shared plugin data holds the file under the private keys: still held
    const priv = { 'to-figma-running': String(Date.now()), 'to-figma-beat': String(Date.now()) };
    const old = { root: { ...figma.root, getPluginData: (k) => priv[k] || '' } };
    pd['to-figma-running'] = '';
    ok('…a drawing that holds the file under the old private keys refuses a snapshot too', (new Function('figma', CLAIM(555))(old) || {}).refused !== undefined && pd['to-figma-running'] === '');
    const cloud = { root: { ...figma.root, getPluginData: () => { throw new Error('figma.getPluginData is not supported in this host runtime'); } } };
    ok('…and where private plugin data is refused (the cloud), the claim is taken on the shared keys', (new Function('figma', CLAIM(556))(cloud) || {}).ok === true && pd['to-figma-running'] === '556');
    pd['to-figma-running'] = String(Date.now()); pd['to-figma-beat'] = String(Date.now());
  }
  // the drawing reads the same keys and the same lapse (to-figma's BEFORE): a rename there fails here
  const { BEFORE } = await import('../component-contract/to-figma.mjs');
  const before = BEFORE('X');
  ok('…to-figma\'s own claim reads the same marker, beat and lapse', before.includes("getSharedPluginData(\"toolkit.roundtrip\", 'to-figma-running')") && before.includes("getSharedPluginData(\"toolkit.roundtrip\", 'to-figma-beat')") && before.includes('< 240000') && CLAIM(1).includes('< 240000'));
  // the beat fires while held and never after release
  pd['to-figma-running'] = ''; const calls = [];
  const rel = await claimFile(async (code) => { calls.push(code); return run(code); }, { token: 555, every: 10 });
  await new Promise((r) => setTimeout(r, 150)); await rel(); const n0 = calls.length;
  await new Promise((r) => setTimeout(r, 40));
  ok('…the beat runs while held and stops at release', calls.filter((c) => c === BEAT(555)).length >= 2 && calls.length === n0 && rel.token === 555);
  // bridged puts the guard first in every part
  const sent = [];
  await bridged(async (code, what) => { sent.push(code); if (what === 'the plan') return plan; return { holder: '1:1' }; }, {}, { guard: '/*G*/' });
  ok('bridged: each part begins with the guard it is given', sent.length > 2 && sent.slice(1).every((c) => c.startsWith('/*G*/')));
}
{ // read: the holders PER_READ to a call through the shared 429 rule, those read kept across readSettled's tries
  const held = (i) => (i === 0 ? { tokens: { _meta: {} }, sets: Array.from({ length: 30 }, (_, k) => `s${k + 1}`), unanswered: 0, iconSets: [] } : { sets: [`s${i}`], components: [{ name: `c${i}` }], unrecorded: [], unanswered: 0, unreadable: [] });
  const holderOf = (id, i) => ({ id, sharedPluginData: { [NS]: { n: '1', c0: JSON.stringify(held(i)) } }, children: [] });
  const ids = Array.from({ length: 31 }, (_, i) => `9:${i}`);
  const urls = [], naps = []; let absent = new Set(['9:30']), first429 = true;
  const fetch = async (url) => {
    urls.push(url);
    if (first429) { first429 = false; return { status: 429, headers: { get: (k) => (k === 'retry-after' ? '2' : null) }, body: { cancel: async () => {} } }; }
    const asked = decodeURIComponent(new URL(url).searchParams.get('ids')).split(',');
    return { status: 200, ok: true, json: async () => ({ name: 'Lib', nodes: Object.fromEntries(asked.filter((id) => !absent.has(id)).map((id) => [id, { document: holderOf(id, ids.indexOf(id)) }])) }) };
  };
  const got = new Map(), sleep = async (ms) => { naps.push(ms); };
  const late = await read('K', ids, 't', { got, fetch, sleep }).catch((e) => e.message);
  ok('read: a holder not yet there refused by name, the others kept', /9:30 is not in the file/.test(late) && got.size === 30);
  ok('…31 holders in ceil(31 / PER_READ) calls, after the one 429 waited out by the shared rule', PER_READ === 4 && urls.length === 1 + 8 && naps.length === 1 && naps[0] >= 2500 && naps[0] < 5500); // (spread by up to 3 s: figma-rest's limited)
  ok('…each call names its holders as ids=a,b,c,d', decodeURIComponent(new URL(urls[1]).searchParams.get('ids')) === '9:0,9:1,9:2,9:3');
  absent = new Set(); urls.length = 0;
  const p = await read('K', ids, 't', { got, fetch, sleep });
  ok('…the next try fetches only the missing holder, and joins all 31', urls.length === 1 && decodeURIComponent(new URL(urls[0]).searchParams.get('ids')) === '9:30' && p.components.length === 30 && p.tokens._meta.file === 'Lib' && p.tokens._meta.fileKey === 'K');
  // a duplicate id is fetched once, and still handed to join twice, which refuses it as it always did
  urls.length = 0;
  const twice = await read('K', [...ids, '9:5'], 't', { fetch, sleep }).catch((e) => e.message);
  const asked = urls.flatMap((u) => decodeURIComponent(new URL(u).searchParams.get('ids')).split(','));
  ok('…a duplicate id fetched once, and refused by join as collected twice', asked.length === 31 && asked.filter((id) => id === '9:5').length === 1 && /walked more than once/.test(twice));
  // a mixed batch: one holder not whole yet ("holds no snapshot"), its batch-mates kept, the next try asks for it alone
  let half = true; urls.length = 0;
  const mixed = async (url) => { urls.push(url); const a = decodeURIComponent(new URL(url).searchParams.get('ids')).split(','); return { status: 200, ok: true, json: async () => ({ name: 'Lib', nodes: Object.fromEntries(a.map((id) => [id, { document: id === '9:2' && half ? { id, sharedPluginData: { [NS]: {} }, children: [] } : holderOf(id, ids.indexOf(id)) }])) }) }; };
  const kept = new Map();
  const notYet = await read('K', ids, 't', { got: kept, fetch: mixed, sleep }).catch((e) => e.message);
  ok('…a mixed batch: the holder not yet whole refused by name, its batch-mates kept', /9:2 holds no snapshot/.test(notYet) && kept.size === 30 && !kept.has('9:2') && kept.has('9:3'));
  half = false; urls.length = 0;
  const whole = await read('K', ids, 't', { got: kept, fetch: mixed, sleep });
  ok('…and the next try asks for it alone', urls.length === 1 && decodeURIComponent(new URL(urls[0]).searchParams.get('ids')) === '9:2' && whole.components.length === 30);
  const many = await read('K', ['1:1', '1:2'], 't', { fetch: async () => ({ status: 429, headers: { get: (k) => (k === 'retry-after' ? '1' : null) } }), sleep }).catch((e) => e.message);
  ok('…a 429 that outlasts its tries names the holders it was reading', /^Figma answered 429 reading 1:1, 1:2: rate limited/.test(many));
  // read settles each import a part left unanswered through the REST API before the store counts them (settleUnseen)
  const two = ['8:0', '8:1'];
  const heldU = (i) => (i === 0 ? { tokens: { _meta: {} }, sets: ['s1'], unanswered: 0, iconSets: [] } : { sets: ['s1'], components: [{ name: 'c1', slots: { A: { preferred: ['kx'], preferredNames: [null] } } }], unrecorded: [], unanswered: 1, unread: [{ id: 'kx', kind: 'component' }], unreadable: [] });
  const asks = [];
  const withRest = async (url) => {
    if (!url.includes('/nodes?')) { asks.push(url); return { status: 403, ok: false, json: async () => ({ status: 403, message: "You don't have permission to view this component set." }), text: async () => '', headers: { get: () => null } }; }
    const a = decodeURIComponent(new URL(url).searchParams.get('ids')).split(',');
    return { status: 200, ok: true, json: async () => ({ name: 'Lib', nodes: Object.fromEntries(a.map((id) => [id, { document: { id, sharedPluginData: { [NS]: { n: '1', c0: JSON.stringify(heldU(two.indexOf(id))) } }, children: [] } }])) }) };
  };
  const settledRead = await read('K', two, 't', { fetch: withRest, sleep });
  ok('…and settles an import Figma never answered, a key no one here may see, before the store counts it', asks.length === 1 && /component_sets\/kx$/.test(asks[0]) && !('variablesUnanswered' in settledRead.tokens._meta), JSON.stringify(settledRead.tokens._meta));
}

// A screens snapshot through the Desktop Bridge is the plugin's own: the same fixture screens file read once as the
// plugin's window reads it (posting to the router's /screens) and once by the code mcp.mjs sends the bridge, which runs
// in a plugin with a window of its own (__html__ set), gives the payload the router is posted, byte for byte but for
// how long the run and each kind of call took
{
  const box = (id, name, type, x = {}) => ({ id, name, type, visible: true, width: 360, height: 640, x: 0, y: 0, rotation: 0, opacity: 1, layoutMode: 'NONE', boundVariables: {}, fills: [], strokes: [], effects: [], children: [], findAll: () => [], findAllWithCriteria: () => [], getSharedPluginData: () => '', exportAsync: async () => new Uint8Array([137, 80, 78, 71]), ...x });
  const file = () => {
    const ready = box('1:1', 'Welcome', 'FRAME', { devStatus: { type: 'READY_FOR_DEV' }, children: [box('1:2', 'Title', 'RECTANGLE', { width: 100, height: 20 })] });
    const draft = box('1:3', 'Draft', 'FRAME');
    const done = box('2:1', 'Home', 'FRAME', { devStatus: { type: 'COMPLETED' } });
    const page = (id, name, children) => ({ id, type: 'PAGE', name, children, loadAsync: async () => {}, findAll: () => [], findAllWithCriteria: () => [] });
    const pages = [page('0:1', 'Onboarding', [ready, draft]), page('0:2', '-- Main screens', [done]), page('0:3', '---', [box('3:1', 'Old', 'FRAME', { devStatus: { type: 'READY_FOR_DEV' } })])];
    for (const pg of pages) for (const f of pg.children) { f.parent = pg; for (const c of f.children) c.parent = f; }
    const data = { snapshotFileId: 'fSTAMPED' };
    return { root: { name: 'Screens file', children: pages, getSharedPluginData: (ns, k) => data[k] || '', setSharedPluginData: (ns, k, v) => { if (v === '') delete data[k]; else data[k] = v; }, getSharedPluginDataKeys: () => Object.keys(data), findAllWithCriteria: () => [], setRelaunchData() {}, getRelaunchData: () => ({}) },
      fileKey: 'SCREENS', currentPage: pages[0], skipInvisibleInstanceChildren: false, loadAllPagesAsync: async () => {}, base64Encode: (b) => Buffer.from(b).toString('base64'),
      getNodeByIdAsync: async () => null, getStyleByIdAsync: async () => null, shown: 0, showUI() { this.shown++; }, closePlugin() {},
      variables: { getVariableByIdAsync: async () => null, getLocalVariablesAsync: async () => [], getLocalVariableCollectionsAsync: async () => [], getVariableCollectionByIdAsync: async () => null },
      getLocalTextStylesAsync: async () => [], getLocalPaintStylesAsync: async () => [], getLocalEffectStylesAsync: async () => [] };
  };
  const settings = { screenSectionMember: '^--' };
  // the window's route: the router answers kind() with the file's kind and settings, and the snapshot is posted to it
  const fw = file(), posted = [], said = [];
  fw.ui = { postMessage: (m) => said.push(m), onmessage: null }; fw.clientStorage = { getAsync: async () => 'CODE', setAsync: async () => {} };
  const fetch = async (url, init = {}) => {
    if (/\/screens\?/.test(url) && init.method === 'POST') { posted.push(init.body); return { status: 200, ok: true, text: async () => 'p: written' }; }
    return { status: 200, ok: true, json: async () => ({ kind: 'screens', settings }) };
  };
  vm.runInContext(readFileSync(PLUGIN, 'utf8'), vm.createContext({ figma: fw, __html__: '<ui/>', console, fetch, setTimeout, clearTimeout }));
  for (let i = 0; i < 50 && !said.some((m) => m.type === 'ready'); i++) await new Promise((r) => setTimeout(r, 10));
  await fw.ui.onmessage({ type: 'snapshot' });
  ok('the window posts the fixture screens file to the router', posted.length === 1 && said.some((m) => m.type === 'done'), JSON.stringify(said.filter((m) => m.type !== 'progress')));
  // the bridge's route: the code mcp.mjs sends, run as the bridge runs a body, in a plugin whose own __html__ is set
  const fb = file();
  const code = screensCode(settings);
  const viaBridge = await vm.runInContext(`(async function() {\n${code}\n})()`, vm.createContext({ figma: fb, __html__: '<bridge ui/>', console, setTimeout, clearTimeout }));
  const same = (p) => { const q = JSON.parse(JSON.stringify(p)); q._meta.timing.ms = 0; delete q._meta.timing.began; for (const c of Object.values(q._meta.timing.calls)) c[1] = 0; return JSON.stringify(q); };
  const window = JSON.parse(posted[0]);
  ok('…and the bridge\'s code returns the same payload, frames, sections, drafts, PNGs and the file\'s settings alike', same(viaBridge) === same(window), `${same(viaBridge).slice(0, 600)}\n${same(window).slice(0, 600)}`);
  ok('…with the ready frames\' PNGs, a draft named alone, a member page in its header\'s section, and a divider page passed over', viaBridge.screens.filter((x) => x.image && x.image.data === 'iVBORw==').length === 2 && viaBridge.screens.find((x) => x.frame === 'Draft').tree === undefined && !viaBridge.screens.some((x) => x.frame === 'Old') && viaBridge.screens.find((x) => x.frame === 'Home').section === 'Onboarding', JSON.stringify(viaBridge.screens.map((x) => [x.frame, x.section, x.image && x.image.data, !!x.tree])));
  ok('…and the bridge\'s run shows no window over the bridge\'s and writes nothing in the file', fw.shown === 1 && fb.shown === 0 && fb.root.getSharedPluginData('toolkit.roundtrip', 'snapshotFileId') === 'fSTAMPED');
  // what the router does with it, the bridge's run does: the shape checked, the file routed to the project as screens, then delivered
  const runs = [];
  const out = await screensRun(async (c, what, t) => { runs.push([what, t]); return viaBridge; }, { settings, check: (p) => (p.screens ? [] : ['no screens']), route: (p) => (p._meta.fileKey === 'SCREENS' ? null : 'not this project\'s screens file') });
  ok('screensRun: one call, given ten minutes, its payload checked and routed before it is delivered', out === viaBridge && runs.length === 1 && runs[0][1] === 600000);
  const refused = await screensRun(async () => ({ ...viaBridge, _meta: { ...viaBridge._meta, fileKey: 'OTHER' } }), { settings, check: () => [], route: (p) => (p._meta.fileKey === 'SCREENS' ? null : 'not this project\'s screens file') }).catch((e) => e.message);
  ok('…and a payload of another file is refused, never delivered', /not this project's screens file/.test(refused), refused);
  // past the router's limit (projects.cjs LARGEST), refused as the router answers 413: never delivered
  const big = await screensRun(async () => viaBridge, { settings, largest: 100, check: () => [], route: () => null }).catch((e) => e.message);
  ok('…and a payload past the router\'s limit is refused as the router refuses it', /^A snapshot is at most \d+ MB, so nothing was written/.test(big), big);
  ok('…its limit the router\'s own by default', (await screensRun(async () => viaBridge, { settings, check: () => [], route: () => null })) === viaBridge);
  // through the cloud (report 519a5f59): the names first, then the ready frames by id, two to a call; joined, the same
  // frames as one whole-file call returns, its _meta unmarked
  const cloudCalls = [];
  // (what a run kept, seeded in the file: the clear must leave none of it)
  fb.root.setSharedPluginData('toolkit.roundtrip', 'part abc', 'x'); fb.root.setSharedPluginData('toolkit.roundtrip', 'answer def', 'y');
  const viaCloud = await screensCloudRun(async (c, what) => { cloudCalls.push(what); return vm.runInContext(`(async function() {\n${c}\n})()`, vm.createContext({ figma: fb, __html__: '<bridge ui/>', console, setTimeout, clearTimeout })); }, { settings, check: (p) => (p.screens ? [] : ['no screens']), route: () => null });
  const ready = viaBridge.screens.filter((x) => x.devStatus).length;
  ok('screensCloudRun: the names, then the ready frames two to a call', cloudCalls[0] === 'the screens\' names' && cloudCalls.length === 2 + Math.ceil(ready / 2), JSON.stringify(cloudCalls));
  const bare = (p) => JSON.stringify(p.screens.map((x) => ({ ...x, image: x.image && x.image.data })));
  ok('…the same frames, drafts, sections and PNGs as one whole-file call', bare(viaCloud) === bare(viaBridge), `${bare(viaCloud).slice(0, 400)}\n${bare(viaBridge).slice(0, 400)}`);
  ok('…its _meta neither names nor scoped, the file\'s own', !viaCloud._meta.names && !viaCloud._meta.scoped && viaCloud._meta.fileKey === viaBridge._meta.fileKey && viaCloud._meta.plugin === viaBridge._meta.plugin);
  const keptLeft = () => fb.root.getSharedPluginDataKeys('toolkit.roundtrip').filter((k) => k.startsWith('part ') || k.startsWith('answer '));
  ok('…and it ends by clearing what it kept in the screens file: nothing of it left, the file\'s own stamp kept', cloudCalls[cloudCalls.length - 1] === 'clearing what the run kept' && keptLeft().length === 0 && fb.root.getSharedPluginData('toolkit.roundtrip', 'snapshotFileId') === 'fSTAMPED', JSON.stringify(keptLeft()));
  const failCalls = [];
  fb.root.setSharedPluginData('toolkit.roundtrip', 'part ghi', 'z');
  const failed = await screensCloudRun(async (c, what) => { failCalls.push(what); if (what.startsWith('frames')) throw new Error('Figma answered 500'); return vm.runInContext(`(async function() {\n${c}\n})()`, vm.createContext({ figma: fb, __html__: '<bridge ui/>', console, setTimeout, clearTimeout })); }, { settings, check: () => [], route: () => null }).catch((e) => e.message);
  ok('a screens snapshot through the cloud clears what it kept, even when it fails', /500/.test(failed) && failCalls[failCalls.length - 1] === 'clearing what the run kept' && keptLeft().length === 0, JSON.stringify({ failCalls, left: keptLeft() }));
  const names = { _meta: { fileKey: 'S', names: true, unrecorded: ['a'] }, screens: [{ id: '1', page: 'P', frame: 'A', devStatus: { type: 'READY_FOR_DEV' } }, { id: '2', page: 'P', frame: 'B', devStatus: null }] };
  ok('joinScreens: a ready frame no call read refuses the snapshot', /was not read/.test((() => { try { joinScreens(names, []); return ''; } catch (e) { return e.message; } })()));
  ok('…and so does a frame a call did not find', /not found/.test((() => { try { joinScreens(names, [{ _meta: { notFound: ['1'] }, screens: [] }]); return ''; } catch (e) { return e.message; } })()));
  const joinedOne = joinScreens(names, [{ _meta: { scoped: ['1'], notFound: [], unrecorded: ['b'], guessed: ['g'] }, screens: [{ id: '1', page: 'P', frame: 'A', devStatus: { type: 'READY_FOR_DEV' }, tree: {} }] }]);
  ok('…every unrecorded kind of them, past a fixed number too (0.152.0)', joinScreens(names, [{ _meta: { unrecorded: Array.from({ length: 60 }, (_, i) => `k${i}`) }, screens: [{ id: '1', page: 'P', frame: 'A' }] }])._meta.unrecorded.length === 61);
  ok('…the parts\' unrecorded and guessed kinds kept, a draft left as named', joinedOne._meta.unrecorded.join() === 'a,b' && joinedOne._meta.guessed.join() === 'g' && !joinedOne._meta.names && joinedOne.screens[1].devStatus === null && joinedOne.screens[0].tree);
  const shut = { name: 'variable v:1', reason: 'refused' }, part = { _meta: { scoped: ['1'], notFound: [] }, unreadable: [shut], screens: [{ id: '1', page: 'P', frame: 'A', devStatus: { type: 'READY_FOR_DEV' }, tree: {} }] };
  ok('…and what a part could not read, each once; nothing where all was read', JSON.stringify(joinScreens(names, [part, { ...part, screens: [] }]).unreadable) === JSON.stringify([shut]) && !('unreadable' in joinedOne));
  // the screens route is chosen by a screens entry's key or its stamped id, and runs on its key
  const entries = [{ key: 'SK', id: 'fID' }, { id: 'fNOKEY' }];
  ok('screensEntry: a screens file named by its key or its id, run on its key; another file is none', screensEntry(entries, 'SK').key === 'SK' && screensEntry(entries, 'fID').key === 'SK' && screensEntry(entries, 'LIB') === null && !screensEntry(entries, null));
  ok('…and one with no key says so, as the bridge needs it', /no key/.test(screensEntry(entries, 'fNOKEY').error || ''));
}
{ // an import Figma's app never answered is asked of the REST API (2026-12-07: a slot's preferred sets from a library this
  // account cannot see hung every import in the desktop app; the cloud says "not found" at once)
  const urls = [];
  const seen = { status: 403, message: "You don't have permission to view this component set." };
  const answers = { 'component_sets/k1': [403, seen], 'component_sets/k4': [403, { status: 403, message: 'Invalid token' }], 'component_sets/k5': [429], 'component_sets/k2': [404], 'components/k2': [200, { meta: { name: 'Size=Small', containing_frame: { containingComponentSet: { name: 'Pictogram' } } } }], 'component_sets/k3': [500] };
  const send = async (url) => { const k = url.replace('https://api.figma.com/v1/', ''); urls.push(k); const [status, body] = answers[k] || [404]; return { status, ok: status === 200, json: async () => body, text: async () => '', headers: { get: () => null } }; };
  const sleep = async () => {};
  const make = (lookups) => {
    const p = { tokens: { _meta: { variablesUnanswered: lookups.length, unansweredLookups: lookups.slice(0, 40) } }, components: [{ name: 'Empty state', slots: { Art: { preferred: ['k1', 'k2', 'k3'], preferredNames: [null, null, null] } } }] };
    return Object.defineProperty(p, 'lookups', { value: lookups, enumerable: false, configurable: true });
  };
  const p = make([{ id: 'k1', kind: 'component' }, { id: 'k2', kind: 'component', notAsked: true }, { id: 'k1', kind: 'component' }, { id: 'v1', kind: 'variable' }, { id: 'k3', kind: 'component' }]);
  const r = await settleUnseen(p, { token: 't', send, sleep });
  ok('a component no one here may see (403), or that names nothing, is settled: its name stays null, its lookups leave the count', r.settled === 3 && p.tokens._meta.variablesUnanswered === 2, JSON.stringify(r) + JSON.stringify(p.tokens._meta));
  ok('…one the API names takes the name an import gives (a variant by its set), the never-asked one too', JSON.stringify(p.components[0].slots.Art.preferredNames) === '[null,"Pictogram",null]' && r.named === 1);
  ok('…one the API answers otherwise (500), and a variable, stay unanswered and listed', JSON.stringify(p.tokens._meta.unansweredLookups.map((x) => x.id)) === '["v1","k3"]');
  ok('…each key asked once, a set first and then a component', JSON.stringify(urls) === '["component_sets/k1","component_sets/k2","components/k2","component_sets/k3"]', JSON.stringify(urls));
  const all = make([{ id: 'k1', kind: 'component' }]);
  await settleUnseen(all, { token: 't', send });
  ok('…and with every lookup settled the payload says none went unanswered', !('variablesUnanswered' in all.tokens._meta) && !('unansweredLookups' in all.tokens._meta));
  // a 403 Figma gives a bad token, or one short of a scope, settles nothing: no name hidden as none
  const bad = make([{ id: 'k4', kind: 'component' }]);
  ok('…a 403 that is not "no permission to view" (a bad token) stays unanswered', (await settleUnseen(bad, { token: 't', send, sleep })).settled === 0 && bad.tokens._meta.variablesUnanswered === 1);
  ok('…and says Figma\'s own refusal of the token, for the store\'s refusal to name', /refused the token \(403: Invalid token\)/.test(bad.tokens._meta.restRefused || ''), bad.tokens._meta.restRefused);
  // a 429 that outlasts its tries is raised, never passed over
  const limitedOut = await settleUnseen(make([{ id: 'k5', kind: 'component' }, { id: 'k1', kind: 'component' }]), { token: 't', send, sleep }).then(() => 'passed over', (e) => e.status);
  ok('…a 429 that outlasts the shared rule\'s tries is raised', limitedOut === 429);
  const none = { tokens: { _meta: {} }, components: [] }; urls.length = 0;
  ok('…and a run with none unanswered asks nothing', (await settleUnseen(none, { token: 't', send })).settled === 0 && !urls.length);
}
console.log(`${n} passed`);
