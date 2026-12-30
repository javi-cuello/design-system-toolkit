// The door's measure (door-time.mjs): finished to live from a request's first ask to its merge, the time it waited while
// the door held other requests, each second once; the record's median and 90th; and the command, against a stand-in
// GitHub, red on a planted late piece and green on one in the record's run.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { firstAsk, held, waited, rank, beside, readPiece, landed } from './door-time.mjs';
import { scratchRepo } from './scratch-repo.mjs';

const TOOL = path.join(path.dirname(fileURLToPath(import.meta.url)), 'door-time.mjs');
const T0 = Date.parse('2026-12-30T10:00:00Z') / 1000, iso = (s) => new Date((T0 + s) * 1000).toISOString().replace(/\.\d+Z$/, 'Z');

// the parts
assert.equal(firstAsk([{ event: 'labeled', label: { name: 'ship' }, created_at: iso(50) }, { event: 'labeled', label: { name: 'other' }, created_at: iso(1) }, { event: 'unlabeled', label: { name: 'ship' }, created_at: iso(60) }, { event: 'labeled', label: { name: 'ship' }, created_at: iso(10) }]), T0 + 10, 'the first ask is the first ship label, a later one again aside');
assert.equal(firstAsk([]), null, 'never asked: no ask');
assert.deepEqual(held([{ name: 'pick', started_at: iso(0) }, { name: 'close #4', completed_at: iso(90), conclusion: 'success' }]), { n: 4, from: T0, to: T0 + 90 });
assert.equal(held([{ name: 'pick', started_at: iso(0) }, { name: 'close #', completed_at: iso(5), conclusion: 'skipped' }]), null, 'a run that took nothing held no request');
assert.equal(waited({ n: 1, from: 0, to: 100 }, [{ n: 2, from: -10, to: 30 }, { n: 3, from: 20, to: 50 }, { n: 1, from: 50, to: 100 }, { n: 4, from: 120, to: 200 }]), 50, "overlapping holds counted once, its own hold and one after its live left out");
assert.equal(rank([5, 1, 4, 2, 3, 6, 7, 8, 9, 10], 0.9), 9, 'the 90th of ten is the ninth');
assert.equal(rank([5, 1, 4, 2, 3], 0.5), 3, 'the median of five is the third');
assert.equal(rank([], 0.5), null);
const record = Array.from({ length: 10 }, (_, i) => ({ n: i + 1, toLive: (i + 1) * 60, waited: i * 10 }));
assert.equal(beside({ n: 99, toLive: 1000 }, record).late, true, 'later than the 90th is late');
assert.equal(beside({ n: 99, toLive: 540 }, record).late, false, 'at the 90th is not');
assert.equal(beside({ n: 10, toLive: 600 }, record).p90, 540, 'a piece is held to the others, never to itself');
assert.deepEqual(beside({ n: 1, toLive: 9e9 }, [{ n: 1, toLive: 9e9, waited: 0 }]), { others: 0, median: null, p90: null, waitMedian: null, wait90: null, late: false }, 'the first piece has nothing to be later than');
console.log('ok the parts');

// a stand-in GitHub: request 21 asked at 0, held by the door from 300 to 400 behind request 20's run (100 to 300), live at 400
const gh = {
  'repos/o/r/pulls/21': { number: 21, merged_at: iso(400), labels: [{ name: 'ship' }] },
  'repos/o/r/pulls/22': { number: 22, merged_at: null, labels: [{ name: 'ship' }] },
  'repos/o/r/issues/21/events': [{ event: 'labeled', label: { name: 'ship' }, created_at: iso(0) }],
  'repos/o/r/actions/workflows/door.yml/runs': { workflow_runs: [{ id: 1, created_at: iso(90), updated_at: iso(300) }, { id: 2, created_at: iso(290), updated_at: iso(400) }, { id: 3, created_at: iso(9000), updated_at: iso(9100) }] },
  'repos/o/r/actions/runs/1/jobs': { jobs: [{ name: 'pick', started_at: iso(100) }, { name: 'close #20', completed_at: iso(300), conclusion: 'success' }] },
  'repos/o/r/actions/runs/2/jobs': { jobs: [{ name: 'pick', started_at: iso(300) }, { name: 'close #21', completed_at: iso(395), conclusion: 'success' }] },
  'repos/o/r/actions/runs/3/jobs': { jobs: [{ name: 'pick', started_at: iso(9000) }, { name: 'close #30', completed_at: iso(9100), conclusion: 'success' }] },
  'repos/o/r/pulls': [{ number: 21, merged_at: iso(400), labels: [{ name: 'ship' }] }, { number: 22, merged_at: null, labels: [{ name: 'ship' }] }, { number: 23, merged_at: iso(10), labels: [] }],
};
const pages = (p) => { const b = gh[p.split('?')[0]]; return b === undefined ? [] : [b]; };
assert.deepEqual(readPiece(pages, 'o/r', 21), { n: 21, asked: iso(0), live: iso(400), toLive: 400, waited: 200 }, 'finished to live and the time another request held the door');
assert.equal(readPiece(pages, 'o/r', 22), null, 'a request not merged is no landed piece');
assert.equal(readPiece(pages, 'o/r', 23), null, 'nor one GitHub does not have');
assert.deepEqual(landed(pages, 'o/r'), [21], 'the landed pieces: merged and marked');
console.log('ok a piece read from GitHub');

// the command, with a stand-in gh on its path and a clone whose origin is on GitHub
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'door-time-'));
try {
  const repo = path.join(tmp, 'clone'), bin = path.join(tmp, 'bin'); fs.mkdirSync(repo); fs.mkdirSync(bin);
  const r = scratchRepo(repo); r.git('init', '-q'); r.git('remote', 'add', 'origin', 'git@github.com:o/r.git');
  fs.writeFileSync(path.join(tmp, 'gh.json'), JSON.stringify(gh));
  fs.writeFileSync(path.join(bin, 'gh'), `#!${process.execPath}\nconst b = require(${JSON.stringify(path.join(tmp, 'gh.json'))})[process.argv.at(-1).split('?')[0]];\nif (b === undefined) { console.error('gh: HTTP 404'); process.exit(1); }\nconsole.log(JSON.stringify([b]));\n`, { mode: 0o755 });
  const file = path.join(repo, '.git', 'door-history.jsonl');
  const run = (...a) => spawnSync(process.execPath, [TOOL, ...a], { cwd: repo, encoding: 'utf8', env: { ...process.env, PATH: `${bin}:${process.env.PATH}` } });
  let o = run();
  assert.equal(o.status, 0, o.stderr);
  assert.match(o.stdout, /#21: finished to live 6 min 40 s, waited on another piece 3 min 20 s\n1 piece\(s\): finished to live median 6 min 40 s/, 'every landed piece added and its table printed');
  assert.equal(fs.readFileSync(file, 'utf8').trim().split('\n').length, 1, 'a line per landed piece in the record');
  assert.equal(run().status, 0); assert.equal(fs.readFileSync(file, 'utf8').trim().split('\n').length, 1, 'a piece already in the record is not added again');
  o = run('21');
  assert.equal(o.status, 0, 'the first piece is never late');
  assert.match(o.stdout, /no other piece: nothing to compare/);
  // the record grows to ten ordinary pieces, then a late one is planted
  fs.appendFileSync(file, record.map((x) => JSON.stringify({ ...x, n: 100 + x.n, asked: iso(0), live: iso(x.toLive) })).join('\n') + '\n');
  o = run('21');
  assert.equal(o.status, 0, `a piece in the record's run is not late:\n${o.stdout}`);
  assert.match(o.stdout, /the record's 10 other piece\(s\): finished to live median 5 min 0 s, 90th 9 min 0 s; waited median 40 s, 90th 1 min 20 s/);
  fs.appendFileSync(file, `${JSON.stringify({ n: 500, asked: iso(0), live: iso(7200), toLive: 7200, waited: 3000 })}\n`);
  o = run('500');
  assert.equal(o.status, 1, `a planted late piece is red:\n${o.stdout}`);
  assert.match(o.stdout, /#500: finished to live 2\.00 h, waited on another piece 50 min 0 s\n.*\nlate: #500 took longer than the 90th/);
  o = run('22');
  assert.equal(o.status, 2, 'a request the door did not land is said, never measured');
  assert.match(o.stderr, /#22 of o\/r is not a piece the door landed/);
  assert.equal(run('x').status, 2, 'a request is a number');
  console.log('ok the command');
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
