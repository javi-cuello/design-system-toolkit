#!/usr/bin/env node
/* The round trip's one entry (the interface the builder must meet, in the tests' REFERENCE.md). Exit 0 done, 1 refused, 2 broken.
   A refusal prints each fault on its own line: `<file>: <JSON pointer>: <why>`. Built so far: take, check, facts
   (stage-0-m2-button.md step 3), table (step 4), write --to css and make (step 6a), write --to figma, read and draw
   (step 6b). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FILE, home, load, save } from './contract.mjs';
import { take } from './take.mjs';
import { tableFaults } from './table.mjs';
import { writeCss } from './write/css.mjs';
import { writeFigma } from './write/figma.mjs';
import { readFigma } from './read/figma.mjs';
import { readCss } from './read/css.mjs';
import { drawCode } from './draw/plugin.mjs';
import { drawFacts, drawRefusal } from '../shared/draw-target.mjs';
import { cloudExec, oneLine } from '../shared/cloud-draw.mjs';
import { make } from './write/make.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const VERBS = ['take', 'check', 'facts', 'write', 'read', 'make', 'draw', 'table'];

function args(argv) {
  const out = { pos: [], opt: {} };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) out.opt[argv[i].slice(2)] = argv[++i];
    else out.pos.push(argv[i]);
  }
  return out;
}
const writeFiles = (dir, files) => {
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), text);
};
/* What a writer or reader could not carry, in toolkit-standard §D 15's shape, beside what it wrote. */
const LOSSES = 'losses.json';
const json = (v) => `${JSON.stringify(v, null, 1)}\n`;
const refuse = (lines) => { console.log(lines.join('\n')); return 1; };
const broken = (why) => { console.log(`round-trip: ${why}`); return 2; };

function tableRows(opt) {
  const f = opt.table ? path.resolve(opt.table) : path.join(HERE, 'table.json');
  return JSON.parse(fs.readFileSync(f, 'utf8')).rows;
}

function main(argv) {
  const [verb, ...rest] = argv;
  const { pos, opt } = args(rest);
  if (!VERBS.includes(verb)) return broken(`the verb is one of ${VERBS.join(', ')}, not ${JSON.stringify(verb)}`);
  if (verb === 'take') {
    if (!pos[0] || !opt.out) return broken('take <start> --out <dir>');
    const rows = tableRows(opt);
    const wrong = tableFaults(rows);
    if (wrong.length) return refuse(wrong);
    const r = take(path.resolve(pos[0]), rows);
    /* A told line is said and the take goes on; a question stops it and writes nothing, the verb done (exit 0) until the
       person answers in the start; a fault refuses. */
    if (r.faults.length) return refuse([...r.faults, ...r.asked, ...r.unknown, ...r.told]);
    if (r.asked.length) { console.log([...r.asked, ...r.told].join('\n')); return 0; }
    save(path.resolve(opt.out), r.facts);
    if (r.unknown.length) return refuse([...r.unknown, ...r.told]);
    if (r.told.length) console.log(r.told.join('\n'));
    return 0;
  }
  if (verb === 'table') {
    const bad = tableFaults(tableRows(opt));
    return bad.length ? refuse(bad) : 0;
  }
  if (!pos[0]) return broken(`${verb} <dir>`);
  /* read takes what write wrote, never a contract: what that side holds comes back as facts, the rest as losses. */
  if (verb === 'read') {
    if (!opt.out || !['figma', 'css'].includes(opt.from)) return broken('read <o> --from figma or css --out <dir>');
    const rows = tableRows(opt);
    const wrong = tableFaults(rows);
    if (wrong.length) return refuse(wrong);
    const from = path.resolve(pos[0]);
    let r;
    if (opt.from === 'figma') {
      const f = path.join(from, 'figma.json');
      if (!fs.existsSync(f)) return refuse([`figma.json: /: no figma.json in ${pos[0]}`]);
      r = readFigma(JSON.parse(fs.readFileSync(f, 'utf8')), rows);
    } else {
      const sheets = fs.existsSync(from) ? fs.readdirSync(from).filter((n) => n.endsWith('.css')).sort() : [];
      if (!sheets.length) return refuse([`styles.css: /: no stylesheet in ${pos[0]}`]);
      r = { facts: [], losses: [] };
      for (const n of sheets) { const x = readCss(fs.readFileSync(path.join(from, n), 'utf8'), n, rows); r.facts.push(...x.facts); r.losses.push(...x.losses); }
    }
    /* What the writer could not carry is said beside what it wrote, each gap at the home of the fact it lost: carried
       into the read's own losses, ahead of what the read could not read. */
    const written = path.join(from, LOSSES);
    const carried = fs.existsSync(written) ? JSON.parse(fs.readFileSync(written, 'utf8')).unstated?.gaps ?? [] : [];
    save(path.resolve(opt.out), r.facts);
    writeFiles(path.resolve(opt.out), { [LOSSES]: json({ unstated: { gaps: [...carried, ...r.losses], assisted: {} } }) });
    return 0;
  }
  /* make takes a hand-written start too (the tests' m1-button.mjs makes one): taken first, as take would, refused the
     same way, and its unknown and told lines said as take says them. */
  let c, taken = null;
  if ((verb === 'make' || verb === 'draw') && !fs.existsSync(path.join(path.resolve(pos[0]), FILE)) && fs.existsSync(path.join(path.resolve(pos[0]), 'contracts'))) {
    const rows = tableRows(opt);
    const r = take(path.resolve(pos[0]), rows);
    if (r.faults.length || r.asked.length) return refuse([...r.faults, ...r.asked, ...r.unknown, ...r.told]);
    c = { doc: { facts: r.facts } };
    taken = r;
  } else c = load(path.resolve(pos[0]));
  if (c.faults) return refuse(c.faults);
  if (verb === 'check') return 0;
  /* Each fact listed with its home, its place in the contract (contract.mjs, home): the place a loss names it by. */
  if (verb === 'facts') {
    const at = (f, i) => ({ ...f, home: home(i) });
    console.log(JSON.stringify({ facts: c.doc.facts.map(at).filter((f) => f.kind !== 'unknown' && f.kind !== 'icon') }));
    return 0;
  }
  if (verb === 'write') {
    if (!opt.out || !['figma', 'css'].includes(opt.to)) return broken('write <dir> --to figma or css --out <o>');
    const rows = tableRows(opt);
    const wrong = tableFaults(rows);
    if (wrong.length) return refuse(wrong);
    /* Figma's words and what they could not carry, each in its file; nothing printed, so no loss reads as a question. */
    if (opt.to === 'figma') {
      const f = writeFigma(c.doc, rows);
      if (f.faults) return refuse(f.faults);
      writeFiles(path.resolve(opt.out), { 'figma.json': json(f.figma), [LOSSES]: json({ unstated: { gaps: f.losses, assisted: {} } }) });
      return 0;
    }
    const w = writeCss(c.doc, rows);
    if (w.faults) return refuse(w.faults);
    writeFiles(path.resolve(opt.out), { 'styles.css': w.css, [LOSSES]: json({ unstated: { gaps: w.losses, assisted: {} } }) });
    return 0;
  }
  if (verb === 'make') {
    if (!opt.out) return broken('make <dir> --out <o>');
    const rows = tableRows(opt);
    const wrong = tableFaults(rows);
    if (wrong.length) return refuse(wrong);
    const m = make(c.doc, rows);
    if (m.faults) return refuse(m.faults);
    writeFiles(path.resolve(opt.out), { ...m.files, 'made.json': `${JSON.stringify(m.made, null, 1)}\n` });
    if (taken?.unknown.length) return refuse([...taken.unknown, ...taken.told]);
    if (taken?.told.length) console.log(taken.told.join('\n'));
    return 0;
  }
  /* draw: Figma's words as plugin code, sent into the project's scratch file alone (draw-target.mjs, the one door) through
     Figma's cloud (cloud-draw.mjs, the carrier in tools/shared; the bridge's is not, and the tool imports nothing else:
     rules.mjs, row 21). Its parts are sent whole each time (`read` answers none kept), so no Figma token is read; what it
     made is drawn.json: the file, the page, the collections and each set's node, by id. */
  if (verb === 'draw') {
    if (!opt.out || !opt.project) return broken('draw <dir> --project <label> --out <o>');
    const rows = tableRows(opt);
    const wrong = tableFaults(rows);
    if (wrong.length) return refuse(wrong);
    const facts = drawFacts(opt.project);
    if (facts.error) return refuse([`${FILE}: /: ${opt.project}: ${facts.error}`]);
    const no = drawRefusal(opt.project, facts.scratch);
    if (no) return refuse([`${FILE}: /: ${no}`]);
    const f = writeFigma(c.doc, rows);
    if (f.faults) return refuse(f.faults);
    const p = drawCode(f.figma, { page: 'Round trip' });
    const out = path.resolve(opt.out);
    writeFiles(out, { 'figma.json': json(f.figma), 'draw.js': `${p.code}\n`, [LOSSES]: json({ unstated: { gaps: [...f.losses, ...p.losses], assisted: {} } }) });
    const send = cloudExec(facts.scratch, null, { read: async () => ({ parts: new Set() }) });
    return send(p.code, 120000, { does: 'writes' }).then(
      (made) => { writeFiles(out, { 'drawn.json': json({ file: facts.scratch, ...made }) }); return 0; },
      (e) => refuse([`${FILE}: /: ${facts.scratch}: ${oneLine(e.message)}`]),
    );
  }
  return broken(`${verb} is not built yet`);
}

Promise.resolve(main(process.argv.slice(2))).then((code) => { process.exitCode = code; });
