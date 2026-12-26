#!/usr/bin/env node
// The reading gate's word on falls (reading-gate.mjs), no reading taken: a set's share against its bar (shareBar), and an
// outside library's against its rounds ledger and its base (outsideFalls, judgeFalls, readOutside over a stand-in eval).
// The gate end to end is test-reading-gate.mjs's.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { lastBySet, notReadIn, outsideFalls, heldCountExcuses, judgeFalls, baseUsable } from './reading-gate.mjs';
import { ok, passed } from './fixtures/cases.mjs';
import { gives } from '../shared/fixtures/answers.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

const R = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'reading-gate-falls-')));
process.env.TOOLKIT_LOCK_DIR = path.join(R, 'lock');
process.env.TOOLKIT_ALIAS_KEY_FILE = path.join(R, 'alias-key');
try {
{ // a held-out set held at every land to its known components' bar (principle D3): counted, never named
  const { shareBar } = await import('./reading-gate.mjs'), { MEASURES } = await import('../shared/status.mjs'), bar = MEASURES.S2.target;
  const line = (n, more = {}) => ({ apartFromGaps: n, strictly: n, measured: 20, stale: 0, of: 20, definition: 1, sameSet: ['h1'], ...more }), at = (n, ...b) => shareBar('lib', 'held-out', 'self', line(n), b), known = (n, ...b) => shareBar('lib', 'known', 'self', line(n), b);
  const under = at(18, line(20));
  ok('shareBar: a change that takes a held-out share under the bar its known ones are held to is refused, counted', under.failed && under.lines.join() === `lib: held-out self: 18 of 20 (90%), under the ${bar}% its known components are held to; 20 of 20 at the base: refused, and no trailer excuses it`, under);
  const kept = [at(20, line(20)), at(19, line(20))];
  ok('…one still at the bar is not', kept.every((r) => !r.failed && !r.lines.length), kept);
  const mains = at(18, line(18)), lower = at(17, line(18)), two = at(18, line(20), line(18));
  ok('…one already under it at the base, by either of its lines, is said with its number and never refused; one taken lower is', !mains.failed && /18 of 20 at the base: not this change's$/.test(mains.lines[0]) && lower.failed && !two.failed && two.lines.length === 1, { mains, lower, two });
  const other = [at(18, line(20, { definition: 2 })), at(18)];
  ok('…with no base line of its definition it is said, not refused', other.every((r) => !r.failed && /no share at the base/.test(r.lines[0])), other);
  const unknown = [{ cut: 'x' }, { stale: 2 }, { unchecked: ['a11y'] }].map((more) => shareBar('lib', 'known', 'self', line(20, more), [line(20)]));
  ok('…a known line cut short, with stale readings or in part unchecked has no share, and is refused, not passed in silence', unknown.every((r) => r.failed && /its share is not known: refused/.test(r.lines[0])), unknown);
  const timed = shareBar('lib', 'known', 'self', line(20, { cut: '1736 s', late: true }), [line(20)]);
  ok('…one its time cut is owed to the next land, never refused and never passed in silence', !timed.failed && timed.owed && /its share is not known: owed/.test(timed.lines[0]), timed);
  const none = [line(0, { measured: 0, of: 0 }), line(0, { measured: 0 }), undefined], lost = none.map((l) => shareBar('lib', 'known', 'self', l, [line(20)])), never = none.map((l) => shareBar('lib', 'known', 'self', l, [undefined]));
  ok('…a known set nothing was read of is refused where the base had a share, and said where it had none', lost.every((r) => r.failed && /nothing read, so its share is not known; 20 of 20 at the base: refused/.test(r.lines[0])) && never.every((r) => !r.failed && /nothing read/.test(r.lines[0])), { lost, never });
  const worn = [line(20, { stale: 2 }), line(20, { cut: 'x' }), line(20, { unchecked: ['a11y'] })].flatMap((b) => none.map((l) => shareBar('lib', 'known', 'self', l, [b])));
  ok('…and refused where the base was read and its own line is stale, cut short or in part unchecked', worn.every((r) => r.failed && /its share is not known; read at the base, stale, cut short or in part unchecked there: refused/.test(r.lines[0])), worn);
  const unread = [line(3, { cut: 'x' }), line(3, { stale: 2 }), ...none].map((l) => shareBar('lib', 'held-out', 'self', l, [line(20)]));
  ok('…a held-out line with no share is said where the base had one, and not refused', unread.every((r) => !r.failed && r.lines.length === 1 && /held-out self: .*its share is not known; 20 of 20 at the base$/.test(r.lines[0])), unread);
  const quiet = [shareBar('lib', 'held-out', 'self', line(3, { cut: 'x' }), [undefined]), ...['known', 'held-out'].map((set) => shareBar('lib', set, 'browser', line(3), [line(20)]))];
  ok('…a held-out line with no share here or at the base, and a leg no stage has a bar for, say nothing', quiet.every((r) => !r.failed && !r.lines.length), quiet);
  const last = { 'held-out': { commit: 'abc123456', ...line(20, { sameSet: ['h1', 'h2'] }) } }, trailer = new Map([['lib', { n: 1, why: 'a reason of its own' }]]);
  const fell = outsideFalls('lib', last, { 'held-out': line(18, { sameSet: ['h1'] }) }, new Map(), trailer);
  ok('…and an outside library\'s is refused though a trailer excuses the fall, naming no component', fell.failed && fell.lines.some((l) => /under the \d+% its known/.test(l)) && !fell.lines.some((l) => /\bh[12]\b/.test(l)), fell.lines);
  const knownUnder = known(18, line(20)), knownNew = [known(18, line(20, { definition: 2 })), known(18)], knownOwn = [known(18, line(18)), known(18, line(17))], knownMet = known(19, line(20));
  ok('shareBar: known components a change takes under the bar are refused, a changed count or no base line excusing none', knownUnder.failed && knownUnder.lines.join() === `lib: known self: 18 of 20 (90%), under the ${bar}% every land keeps; 20 of 20 at the base: refused, and no trailer excuses it` && knownNew.every((r) => r.failed), [knownUnder, knownNew]);
  ok('…one no lower than the base is said and not refused, and a share that meets the bar is said beside the base\'s', knownOwn.every((r) => !r.failed && /not this change's$/.test(r.lines[0])) && !knownMet.failed && knownMet.lines.join() === 'lib: known self: 19 of 20 (95%), 20 of 20 at the base', [knownOwn, knownMet]);
  const names = Array.from({ length: 20 }, (_, i) => `c${i}`), panelLast = { panel: { commit: 'abc123456', ...line(20, { sameSet: names }) } }, all = new Map(names.map((c) => [`lib/${c}`, 'a width follows the frame now']));
  const excusedFall = outsideFalls('lib', panelLast, { panel: line(11, { sameSet: names.slice(0, 11) }) }, all, new Map()), small = outsideFalls('lib', panelLast, { panel: line(19, { sameSet: names.slice(0, 19) }) }, all, new Map());
  ok('…and an outside library\'s known components under the bar are refused though a Reading trailer excuses each fall; the same trailers pass one still at the bar', excusedFall.failed && excusedFall.open.includes('its known share, under the bar') && !small.failed, [excusedFall.lines, small.lines]);
}
{ // the outside libraries held to their rounds ledger (report 181bb66f; round-trip's rulings, 2026-12-18)
  const line = (o) => JSON.stringify({ commit: 'abc123456789', leg: 'self', sameSet: [], ...o });
  const text = [line({ sameSet: ['old'] }), line({ sameSet: ['a', 'b', 'c'] }), line({ set: 'held-out', sameSet: ['h1', 'h2'] }), line({ leg: 'second', sameSet: ['z'] }), 'not json'].join('\n');
  const last = lastBySet(text);
  ok('lastBySet: the newest self line per set, the panel\'s and the held-out set\'s; another leg and a line that does not parse left out', last.panel.sameSet.join() === 'a,b,c' && last['held-out'].sameSet.join() === 'h1,h2' && Object.keys(last).length === 2);
  const onBase = (c) => c === 'abc123456789';
  const based = lastBySet([text, line({ commit: 'branch0000', sameSet: ['branch'] }), line({ sameSet: ['part'], partial: true }), line({ sameSet: ['unj'], unjudged: true }), line({ sameSet: ['st'], stale: 2 })].join('\n'), { onBase });
  ok('…held to the base, a line a branch, a part of the set, an unjudged round or stale readings wrote is never the base line (eval.mjs figmaBase\'s rule)', based.panel.sameSet.join() === 'a,b,c', JSON.stringify(based));
  const same = outsideFalls('lib', last, { panel: { sameSet: ['a', 'b', 'c', 'd'] }, 'held-out': { sameSet: ['h1', 'h2'] } });
  ok('outsideFalls: nothing left out of either sameSet is no fall (one that became the same is none either)', !same.failed && !same.skipped && same.lines.filter((l) => !/: not judged on accessibility: |: nothing read, so its share is not known, here or at the base$/.test(l)).every((l) => /as at the ledger's last self line on the base, abc123456/.test(l)), same.lines.join('\n'));
  const fell = outsideFalls('lib', last, { panel: { sameSet: ['a'] }, 'held-out': { sameSet: ['h1'] } });
  ok('a panel component no longer the same is red, named; a held-out one red, counted, never named', fell.failed && fell.lines.some((l) => l === "outside: lib: 2 panel component(s) the same at the ledger's last self line on the base, abc123456, no longer the same: b, c") && fell.lines.some((l) => /1 held-out component\(s\) the same at/.test(l)) && !fell.lines.join().includes('h2'), fell.lines.join('\n'));
  const excused = outsideFalls('lib', last, { panel: { sameSet: ['a'] }, 'held-out': { sameSet: ['h1'] } }, new Map([['lib/b', 'its gap moved'], ['lib/c', 'meant too']]), new Map([['lib', { n: 1, why: 'honestly different now' }]]));
  ok('…each panel fall a Reading trailer names, and a held-out count a Reading-held-out trailer states exactly, pass, said', !excused.failed && excused.lines.filter((l) => /as the change says/.test(l)).length === 3, excused.lines.join('\n'));
  const wrong = outsideFalls('lib', last, { panel: { sameSet: ['a', 'b', 'c'] }, 'held-out': { sameSet: [] } }, new Map(), new Map([['lib', { n: 1, why: 'one moved' }]]));
  ok('…a held-out count that is not the count that fell stays red, the stated count said', wrong.failed && wrong.lines.some((l) => /2 held-out component\(s\).*its Reading-held-out trailer says 1/.test(l)), wrong.lines.join('\n'));
  const unwritten = outsideFalls('lib', last, { panel: { sameSet: ['a', 'b', 'c'] } });
  ok('a set whose line the copy did not write is a skip, said, never a pass', unwritten.skipped && !unwritten.failed && unwritten.lines.some((l) => /^skip: outside: lib: its held-out set's self line was not written/.test(l)), unwritten.lines.join('\n'));
  { // (S3's first gate: a component a generated reading finds more wrong with, held to the set's accessibility line)
    const { qualityWorse } = await import('./reading-gate.mjs');
    const q = qualityWorse({ a: {}, b: { 'axe:button-name': 1, x: 2 }, c: { x: 1 }, gone: {} }, { a: { 'axe:button-name': 1 }, b: { 'axe:button-name': 2 }, c: {}, fresh: { x: 9 } });
    ok('qualityWorse: a new rule and a higher count are worse, by component and rule; fewer is not, and a component one side alone read is said apart, neither better nor worse', JSON.stringify(q) === JSON.stringify({ worse: { a: { 'axe:button-name': [0, 1] }, b: { 'axe:button-name': [1, 2] } }, onlyBase: ['gone'], onlyNow: ['fresh'] }), JSON.stringify(q));
    const ax = (quality, o = {}) => line({ leg: 'a11y', quality, ...o }), self = [line({ sameSet: ['a', 'b'] }), line({ set: 'held-out', sameSet: ['h1', 'h2'] })];
    const read = (panel, held) => lastBySet([...self, ...(panel ? [ax(panel)] : []), ...(held ? [ax(held, { set: 'held-out' })] : [])].join('\n'));
    const clean = { a: {}, b: { x: 1 } }, bad = { a: { 'axe:button-name': 1 }, b: { x: 1 } }, hs = { h1: {}, h2: {} }, h1 = { h1: { x: 1 }, h2: {} };
    const why = new Map([['lib/a', 'axe:button-name: meant']]), n = (k, w = 'x: meant') => new Map([['lib', { n: k, why: w }]]), text = (r) => r.lines.join('\n');
    const red = outsideFalls('lib', read(clean, hs), read(bad, hs));
    ok('a component that gains axe:button-name is refused, named with its rule and counts', red.failed && red.falls === 1 && red.lines.some((l) => /^outside: lib: 1 panel component\(s\) worse on accessibility than .*abc123456: a \(axe:button-name 0 → 1\)$/.test(l)), text(red));
    const meant = outsideFalls('lib', read(clean, hs), read(bad, hs), why);
    ok('…and passes with a Reading trailer that names it, said', !meant.failed && meant.lines.some((l) => /^outside: lib\/a: worse on accessibility \(axe:button-name 0 → 1\), as the change says: meant$/.test(l)), text(meant));
    const row = outsideFalls('lib', read(clean, hs), read(bad, h1), new Map([['lib/a', 'its width moved']]), n(1, 'a width moved')), saidRow = text(row);
    ok('…a trailer about a row excuses neither it nor a held-out finding: the rule to name is said, the held-out component never', row.failed && row.open.length === 2 && row.lines.includes('  the trailer, where it is meant: Reading: lib/a: axe:button-name: <why>') && row.lines.includes('  the trailer, where it is meant: Reading-held-out: lib: 1: x: <why>') && !/h1/.test(saidRow), saidRow);
    { // (the mirror: a why that names accessibility rules alone says nothing of a row that moved)
      const gone = read(clean, hs); gone.panel = { ...gone.panel, sameSet: ['b'] }; gone['held-out'] = { ...gone['held-out'], sameSet: ['h2'] };
      const by = (why, held) => outsideFalls('lib', read(clean, hs), gone, new Map([['lib/a', why]]), n(1, held)), rule = by('axe:button-name: meant', 'x: meant'), semi = by('axe:button-name: darker; as the page asks', 'a width moved'), both = by('axe:button-name: meant\nits width moved', 'a width moved'), bare = ['color-contrast', 'color-contrast : the page asks', 'axe:button-name:meant so', 'x, y'].map((w) => by(w, w));
      ok('…and a trailer naming rules alone excuses no fallen row, the panel\'s or a held-out one, whatever its why holds; one about the row beside it does', rule.failed && rule.open.length === 2 && /lib\/a names accessibility rules alone/.test(text(rule)) && /Reading-held-out trailer of lib names accessibility rules alone/.test(text(rule)) && semi.failed && semi.open.join() === 'a' && bare.every((r) => r.failed && r.open.length === 2) && !both.failed && /lib\/a: no longer the same, as the change says: its width moved$/m.test(text(both)), [rule, semi, both].map(text).join('\n--\n')); }
    const gapped = read(clean, hs); gapped.panel = { ...gapped.panel, sameSet: ['a', 'b', 'c'] }; gapped['held-out'] = { ...gapped['held-out'], sameSet: ['h1', 'h2', 'h3'] };
    const gap = outsideFalls('lib', read(clean, hs), gapped), fresh = outsideFalls('lib', { panel: read(clean, hs).panel }, read(clean, hs));
    ok('…one read and judged on neither side is said, a held-out one counted, beside how many were compared; a set the base has no line for is said', !gap.failed && gap.lines.includes('outside: lib: 1 panel component(s) not judged on accessibility on either side: c') && gap.lines.includes('outside: lib: 1 held-out component(s) not judged on accessibility on either side') && /panel: no component worse on accessibility than at abc123456 \(2 held to it\)/.test(text(gap)) && !/h3/.test(text(gap)) && /held-out: not judged: 2 the same on the copy, no self line on the base/.test(text(fresh)), text(gap) + text(fresh));
    const fixed = outsideFalls('lib', read(bad, hs), read(clean, hs));
    ok('…a finding removed passes', !fixed.failed && !fixed.skipped && fixed.falls === 0, text(fixed));
    const heldRed = outsideFalls('lib', read(clean, hs), read(clean, h1)), heldMeant = outsideFalls('lib', read(clean, hs), read(clean, h1), new Map(), n(1)), heldWrong = outsideFalls('lib', read(clean, hs), read(clean, h1), new Map(), n(2));
    ok('…a held-out one is counted, never named, and excused only by a trailer stating the count', heldRed.failed && !heldMeant.failed && heldWrong.failed && !/h1|h2/.test([heldRed, heldMeant, heldWrong].map(text).join()), text(heldRed));
    const both = read(clean, h1); both['held-out'] = { ...both['held-out'], sameSet: ['h2'] };
    const two = read(clean, h1); two['held-out'] = { ...two['held-out'], sameSet: ['h1'] };
    ok('…that count each component once, whether it is no longer the same, worse, or both', !outsideFalls('lib', read(clean, hs), both, new Map(), n(1)).failed && !outsideFalls('lib', read(clean, hs), two, new Map(), n(2)).failed && outsideFalls('lib', read(clean, hs), two, new Map(), n(1)).failed);
    const none = outsideFalls('lib', read(), read()), onlyNow = outsideFalls('lib', read(), read(bad, hs)), onlyWas = outsideFalls('lib', read(clean, hs), read());
    ok('no accessibility line on either side is said as not judged, and refuses nothing; the change\'s alone is said and holds nothing; the base\'s alone is a skip, never a pass', ['panel', 'held-out'].every((set) => none.lines.includes(`outside: lib: ${set}: not judged on accessibility: no accessibility line on the base nor on the copy`)) && !none.skipped && !none.failed && !onlyNow.failed && !onlyNow.skipped && /panel: an accessibility line on the change's side alone/.test(text(onlyNow)) && !onlyWas.failed && onlyWas.skipped && /^skip: outside: lib: its panel set's accessibility line was not written/m.test(text(onlyWas)), [none, onlyNow, onlyWas].map(text).join('\n--\n'));
    { // (S3's criterion bytes: size is said with its cause and stops nothing; lastBySet carries it)
      const { folderKey: k } = await import('./static-gates.mjs'), sized = (n, hash, generator = 'g') => lastBySet([...self, ax(clean, { bytes: { a: { sheet: n, markup: 1 }, b: { sheet: 5, markup: 1 } }, contracts: { [k('a')]: hash, [k('b')]: 'b' }, inputs: 'i', generator }), ax(hs, { set: 'held-out', bytes: { h1: { sheet: n, markup: 1 }, h2: { sheet: 5, markup: 1 } }, contracts: { [k('h1')]: hash, [k('h2')]: 'h' }, inputs: 'i', generator })].join('\n'));
      const grown = outsideFalls('lib', sized(10, 'k'), sized(9999, 'k2')), generator = outsideFalls('lib', sized(10, 'k'), sized(9999, 'k', 'g2')), first = outsideFalls('lib', read(clean, hs), sized(9999, 'k'));
      ok('a sheet that grew is named with its cause and refuses nothing, a held-out one never named', [grown, generator, first].every((r) => !r.failed && !r.skipped && !r.falls && !/h1|h2/.test(text(r))) && /panel: size: a 10 → 9999 bytes of sheet, 1 → 1 of markup: its contract changed$/m.test(text(grown)) && /panel: size: a 10 → 9999 .*: the generator changed$/m.test(text(generator)) && /held-out: size: a held-out component 10 → 9999/.test(text(grown)) && /panel: size: no size kept from before for 2 component/.test(text(first)), [grown, generator, first].map(text).join('\n--\n'));
    }
    const lost = outsideFalls('lib', read(clean, hs), read({ b: { x: 1 } }, { h1: {} }));
    ok('…a component the change\'s side did not read for it is a skip, the panel\'s named, a held-out one counted', !lost.failed && lost.skipped && /^skip: .*1 panel component\(s\) .*: a$/m.test(text(lost)) && /^skip: .*1 held-out component\(s\)/m.test(text(lost)) && !/h2/.test(text(lost)), text(lost));
    const base = (panel) => judgeFalls('lib', read(clean, hs), read(bad, hs), { readBase: async () => ({ now: read(panel, panel && hs) }) });
    const mains = await base(bad), ours = await base(clean), mute = await base(null);
    ok('judgeFalls: a finding the base read again holds too is main\'s, said, never the change\'s; one it does not hold, or cannot tell, stays red', !mains.failed && /already worse on main/.test(text(mains)) && ours.failed && mute.failed && /no accessibility line on the base read again/.test(text(mute)), [mains, ours, mute].map(text).join('\n--\n'));
  }
  // (report 08cc3b82: a reading stopped for its time; each state a component can be in: the same, fallen, an older
  // reading's, none)
  const cutAt = (o) => ({ cut: '1736 s', late: true, staleSet: [], read: {}, ...o });
  const cut = outsideFalls('lib', last, { panel: cutAt({ sameSet: ['a'], staleSet: ['b'], read: { a: '1', b: '2' } }), 'held-out': cutAt({ sameSet: ['h1'], read: { h1: '1' } }) });
  ok('a reading stopped for its time judges what it read: one not reached is said, the panel\'s named, and is no fall; its share is not known, so it is owed', !cut.failed && cut.skipped && cut.lines.some((l) => /its share is not known: owed/.test(l)) && cut.falls === 0 && cut.lines.includes('skip: outside: lib: 2 panel component(s) not read in its 1736 s: not judged: b, c') && cut.lines.includes('skip: outside: lib: 1 held-out component(s) not read in its 1736 s: not judged') && cut.lines.some((l) => /^outside: lib: panel: 1 the same/.test(l)) && !cut.lines.join().includes('h2'), cut.lines.join('\n'));
  const noLine = outsideFalls('lib', { 'held-out': last['held-out'] }, { panel: cutAt({}), 'held-out': cutAt({ sameSet: ['h1', 'h2'], read: { h1: '1', h2: '2' } }) });
  ok('…a set its time cut is a skip, so owed, though the base has no line of it', noLine.skipped && !noLine.failed, noLine.lines.join('\n'));
  const cutFell = outsideFalls('lib', last, { panel: cutAt({ sameSet: ['a'], staleSet: ['c'], read: { a: '1', b: '2', c: '3' } }), 'held-out': cutAt({ sameSet: ['h1', 'h2'], read: { h1: '1', h2: '2' } }) });
  ok('…and one it read that fell is red all the same', cutFell.failed && cutFell.falls === 1 && cutFell.lines.some((l) => /no longer the same: b$/.test(l)), cutFell.lines.join('\n'));
  // (review of c12a9a111: tried and broken before the stop, a held-out count the cut leaves open, a base with no time left)
  const cutBroke = outsideFalls('lib', last, { panel: cutAt({ sameSet: ['a'], read: { a: '1' }, broke: ['b'] }), 'held-out': cutAt({ sameSet: ['h1', 'h2'], read: { h1: '1', h2: '2' } }) });
  ok('…one it tried and could not read fell; only one it never reached is not judged', cutBroke.failed && cutBroke.lines.some((l) => /no longer the same: b$/.test(l)) && cutBroke.lines.some((l) => /1 panel component\(s\) not read .*: c$/.test(l)), cutBroke.lines.join('\n'));
  ok('notReadIn: each component a leg says it could not read, once; one read, and a line that only holds the words, are none', notReadIn('a: strictly the same\nb: not read — boom: not read — x\nc d: not read — y\nb: not read — z\n not read — q').broke.join() === 'b,c d' && notReadIn(null).broke.length === 0);
  { const l3 = { 'held-out': { ...last['held-out'], sameSet: ['h1', 'h2', 'h3'] } }, n3 = { 'held-out': cutAt({ sameSet: ['h1'], read: { h1: '1', h2: '2' } }) }, by = (n) => outsideFalls('lib', l3, n3, new Map(), new Map([['lib', { n, why: 'meant so' }]]));
    ok('…a held-out count is held between those fallen and those with the ones not read; outside that it is red', !by(1).failed && !by(2).failed && by(2).skipped && by(0).failed && by(3).failed, by(2).lines.join('\n')); }
  { const noBase = () => judgeFalls('lib', last, { panel: cutAt({ sameSet: ['a'], read: { a: '1', b: '2', c: '3' } }), 'held-out': cutAt({ sameSet: ['h1', 'h2'], read: { h1: '1', h2: '2' } }) }, { readBase: async () => ({ error: 'no time' }) });
    const r = await noBase(), whole = await judgeFalls('lib', last, { panel: { sameSet: ['a'] }, 'held-out': { sameSet: ['h1', 'h2'] } }, { readBase: async () => ({ error: 'no time' }) });
    ok('judgeFalls: cut short with no base reading, what fell is said and not told from main\'s own, its share owed; a whole reading stays red', !r.failed && r.skipped && /^skip: .*no longer the same: b, c$/m.test(r.lines.join('\n')) && /its share is not known: owed/.test(r.lines.join('\n')) && whole.failed && !whole.skipped, r.lines.join('\n'));
    const broke = (set) => judgeFalls('lib', last, { panel: cutAt({ sameSet: ['a'], read: { a: '1' }, broke: set === 'panel' ? ['b'] : [] }), 'held-out': cutAt({ sameSet: ['h1'], read: { h1: '1' }, broke: set === 'panel' ? [] : ['h2'] }) }, { readBase: async () => ({ error: 'no time' }) });
    const p = await broke('panel'), h = await broke('held-out');
    ok('…but one that could not be read at all is red, of either set, a held-out one never named', p.failed && h.failed && !h.lines.join().includes('h2'), [...p.lines, ...h.lines].join('\n'));
    const heldCut = await judgeFalls('lib', last, { panel: cutAt({ sameSet: ['a', 'b', 'c'] }), 'held-out': cutAt({ sameSet: ['h1'], read: { h1: '1', h2: '2' } }) }, { readBase: async () => ({ error: 'no time' }) });
    ok('…and a held-out fall is counted, never named', /1 held-out/.test(heldCut.lines.join('\n')) && !heldCut.failed && heldCut.skipped && !heldCut.lines.join().includes('h2'), heldCut.lines.join('\n')); }
  { // (a cut reading whose round wrote no line for a set: what broke is red, the rest not judged, the held-out never named)
    const { cutLines, inTime, readKept: kept, outsideParts: parts } = await import('./reading-gate.mjs');
    const none = outsideFalls('lib', last, cutLines({}, '1736 s', ['b', 'h1']));
    ok('cutLines: a set with no line of its own still says what broke, red, the rest not judged', none.failed && none.broken && none.falls === 2 && none.skipped && none.lines.some((l) => /1 panel component\(s\) the same at .*no longer the same: b$/.test(l)) && !/line was not written/.test(none.lines.join()) && !none.lines.join().includes('h1'), none.lines.join('\n'));
    const had = cutLines({ panel: { sameSet: ['a'], read: { a: '1' } } }, '9 s', []);
    ok('…a line it has is kept, marked cut', had.panel.sameSet.join() === 'a' && had.panel.read.a === '1' && had.panel.cut === '9 s' && had['held-out'].sameSet.length === 0);
    const was = process.env.TOOLKIT_READING_GATE_CACHE;
    process.env.TOOLKIT_READING_GATE_CACHE = fs.mkdtempSync(path.join(os.tmpdir(), 'in-time-'));
    try {
      const p = parts({ side: 'base', label: 'lib', code: 'c', copy: 'k', last: {}, held: [] }), whole = async () => ({ now: { panel: { sameSet: ['a'] } }, whole: true });
      const late = await kept(p, inTime(Date.now() + 1000, whole)); await kept(p, inTime(Date.now() + 600000, whole));
      const again = await kept(p, inTime(Date.now() + 1000, whole));
      ok('inTime: under a minute left takes no fresh base reading, and a kept one is still used', /too little/.test(late.error || '') && again.kept && again.now.panel.sameSet.join() === 'a', JSON.stringify([late, again]));
    } finally { fs.rmSync(process.env.TOOLKIT_READING_GATE_CACHE, { recursive: true, force: true }); if (was === undefined) delete process.env.TOOLKIT_READING_GATE_CACHE; else process.env.TOOLKIT_READING_GATE_CACHE = was; }
  }
  { // (readOutside itself, over an eval whose leg and round each end every way: what broke on the leg is red in all of them)
    const { readOutside, cutLines, judgeFalls, waited } = await import('./reading-gate.mjs');
    { const t = Date.now(), never = new Promise(() => {}); await waited(never, 50); await waited(never, -5); await waited(Promise.resolve(), 60000); ok('waited: a reading never waits past the time kept for it, nor longer than what it waits for', Date.now() - t < 30000); }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cut-round-'));
    try {
      const hang = 'setTimeout(() => {}, 60000);', wrong = [];
      // (`ms`: what a step that hangs is given; the first leg's is long enough for node to start on a loaded machine)
      const taken = async (said, leg, round, ms, whole = false) => { const at = fs.mkdtempSync(path.join(dir, 'c-')), led = path.join(at, 'rounds.jsonl'), ev = path.join(at, 'eval.mjs'); fs.writeFileSync(led, ''); fs.writeFileSync(ev, `if (process.argv.includes('--round')) { ${round} } else { console.log(${JSON.stringify(said)}); ${leg} }\n`); const r = await readOutside(ev, at, 'lib', led, { left: () => ms, budget: '2 s', whole }); return { r, j: r.now ? outsideFalls('lib', last, r.now) : null }; };
      const kill = "process.kill(process.pid, 'SIGKILL');", died = ['exit 2', 'killed'];
      const legs = { cut: hang, 'exit 1': 'process.exitCode = 1;', 'exit 2': "console.error('no such file'); process.exitCode = 2;", killed: `setTimeout(() => { ${kill} }, 100);` };
      // (a round that lives here writes no line: nothing of the set was read)
      const rounds = { over: hang, 'exit 2': 'process.exit(2);', killed: kill, 'exit 0': '', 'exit 1': 'process.exitCode = 1;' };
      // (a leg that died takes no round)
      const pairs = Object.keys(legs).flatMap((a) => Object.keys(rounds).map((b) => [a, b])).filter(([a, b]) => !died.includes(a) || b === 'exit 0');
      const timedCuts = Promise.all([taken('b: 2 props', legs.cut, rounds['exit 2'], 1500), taken('z: not read — it threw', legs.cut, rounds.over, 7500), taken('z: not read — it threw', legs['exit 1'], rounds['exit 2'], 7500)]);
      await Promise.all(pairs.map(async ([a, b]) => {
        const y = await taken('b: not read — it threw', legs[a], rounds[b], 7500), n = await taken('b: 2 props', legs[a], rounds[b], 1500);
        if (!y.j || y.r.whole || !y.j.failed || !y.j.broken) wrong.push([a, b, 'broke', y.r, y.j && y.j.lines]);
        if (a === 'exit 2' && !/no such file/.test(y.r.now?.panel.cut)) wrong.push([a, b, 'why it died is not said', y.r]);
        // (which step ended it, and how: a kill says nothing of its own, and its last line is not the reason)
        const how = a === 'killed' ? 'its leg was killed' : b === 'killed' ? 'its round was killed' : b === 'over' ? 'its round was stopped at its 2 s' : null;
        if (how && !y.r.now?.panel.cut.endsWith(`, which broke: ${how}`)) wrong.push([a, b, 'the step that died is not named', y.r]);
        const dead = died.includes(a) || !['exit 0', 'exit 1'].includes(b);
        if (dead ? !n.r.error || n.r.now : !n.j || n.j.broken || n.j.failed || !!n.r.now?.panel?.cut !== n.j.lines.some((l) => /its share is not known: owed/.test(l)) || !n.j.skipped) wrong.push([a, b, 'nothing broke', n.r, n.j]);
      }));
      const [timedDied, bothCut, itself] = await timedCuts;
      ok('…a leg its time cut whose round then broke says its time ran out, so it is owed', timedDied.r.error && timedDied.r.slow === true, JSON.stringify(timedDied));
      ok('…one of a component the base never held is owed where time ended the leg and its round, refused where the round broke by itself', !bothCut.j.failed && bothCut.j.skipped && itself.j.failed, JSON.stringify([bothCut, itself]));
      ok('readOutside: however the leg and its round end, what broke on the leg is red, and with nothing broken a dead one is an error to say, a living one cut short owed, its share not known, never refused nor broken', !wrong.length, JSON.stringify(wrong));
      // (report 878afe1a: a round that wrote one set's line keeps it beside what broke in the other)
      const writes = (...ls) => `(await import('node:fs')).appendFileSync(new URL('./rounds.jsonl', import.meta.url), ${JSON.stringify(ls.map((l) => `${line(l)}\n`).join(''))});`;
      const half = await taken('h1: not read — it threw', legs['exit 1'], writes({ sameSet: ['a'] }), 7500);
      ok('…a held-out component broken and a round that wrote only the panel\'s line, with a fall: both red, the held-out one never named', half.j.failed && half.j.broken && half.j.whole && half.j.lines.some((l) => /2 panel component\(s\) the same at .*no longer the same: b, c$/.test(l)) && half.j.lines.some((l) => /1 held-out component\(s\) the same at .*no longer the same$/.test(l)) && !half.j.lines.join().includes('h1'), JSON.stringify(half));
      // (report 5a96ad93: a leg that stopped itself after three failures, its round alive or not: what broke fell, what it
      // never reached is said as not read, and the set stays red even where nothing that broke was the same before)
      const halt = (...cs) => [...cs.map((c) => `${c}: not read — it threw`), 'three failures in a row: stopped'].join('\n'), exit1 = legs['exit 1'], some = writes({ sameSet: ['a'], read: { a: '1' } }, { set: 'held-out', sameSet: ['h1'], read: { h1: '1' } });
      const [one, none, dead] = await Promise.all([taken(halt('x', 'y', 'b'), exit1, some, 7500), taken(halt('x', 'y', 'z'), exit1, some, 7500), taken(halt('x', 'y', 'z'), exit1, 'process.exit(2);', 7500)]);
      const unreached = (t, cs) => t.j.lines.some((l) => l.startsWith('outside: lib: ') && l.endsWith(`panel component(s) not read in its reading, which stopped itself after three failures in a row: refused, not judged: ${cs}`));
      ok('a leg that stopped itself: what broke is no longer the same, what it never reached is not read, never fallen, a held-out one counted', one.j.failed && one.j.lines.some((l) => /1 panel component\(s\) the same at .*no longer the same: b$/.test(l)) && unreached(one, 'c') && one.j.lines.some((l) => /1 held-out component\(s\) not read in /.test(l)) && !one.j.lines.join().includes('h2'), JSON.stringify(one));
      // (a component lost to a coded fault, and a leg that died: each read again once, the rest of the set still judged)
      const goneSaid = 'b: not read — Error: ECHROMEGONE: the browser closed the DevTools connection mid-run', [alone, beside, theirs, noChrome, died2] = await Promise.all([taken(goneSaid, exit1, some, 7500), taken(`${goneSaid}\nc: not read — it threw`, exit1, some, 7500), taken(`${goneSaid}\nc: not read — it threw`, exit1, some, 7500, true), taken('', "console.error('Error: ECHROMEUNREAD: no version'); process.exitCode = 2;", some, 7500), taken('', legs['exit 2'], some, 7500)]);
      ok('readOutside: a component lost to a coded fault is said beside the rest, both sides\', to be read again as a leg that died is', [alone, beside, theirs].every((x) => x.r.again === 'ECHROMEGONE' && x.r.now && Object.keys(x.r.lost.self).join() === 'b' && !x.r.whole) && beside.r.broke.join() === 'c,b' && !noChrome.r.now && noChrome.r.again === 'ECHROMEUNREAD' && died2.r.again === 'broke', JSON.stringify([alone, beside, theirs, noChrome, died2]));
      const { lostSides, readAgain } = await import('./reading-gate.mjs'), twice = await readAgain(Infinity, async () => alone.r), read = { now: { panel: { sameSet: ['a', 'b'], read: { a: '1', b: '2' } } } }, whose = (b, h = twice) => { const x = lostSides(h, b); return `${x.mine.map(([c]) => c)}|${x.gone.map(([c]) => c)}`; };
      ok('lostSides: a component lost twice is this change\'s where the base\'s reading lost none so; the base\'s sharing the fault, a base not read, or one try alone leaves it not judged', whose(read) === 'b|' && whose(theirs.r) === '|b' && whose({ error: 'no time' }) === '|b' && whose(noChrome.r) === '|b' && whose(read, alone.r) === '|b', [whose(read), whose(theirs.r), whose({ error: 'no time' }), whose(read, alone.r)]);
      const late = await (async (reads) => readAgain(Infinity, async () => reads.shift()))([{ error: 'killed', again: 'killed' }, { error: 'took over its time', slow: true }]);
      ok('readAgain: a second try that ran out of time leaves the first, said as out of time', late.error === 'killed' && late.slow === true, JSON.stringify(late));
      const brokeLate = await (async (reads) => readAgain(Infinity, async () => reads.shift()))([{ error: 'broke', again: 'broke', slow: true }, { error: 'broke', again: 'broke', slow: false }]);
      ok('…and a second that broke by itself keeps that the first ran out of time', brokeLate.slow === true, JSON.stringify(brokeLate));
      // (one kind of fault on both sides, or on both tries, is not one component's: each is held to its own readings)
      const gone_ = 'Error: ECHROMEGONE: the browser closed the DevTools connection mid-run', losing = (...cs) => ({ now: { panel: { sameSet: ['a', 'b', 'c', 'z'].filter((c) => !cs.includes(c)), read: Object.fromEntries(['a', 'b', 'c', 'z'].filter((c) => !cs.includes(c)).map((c) => [c, '1'])) } }, lost: { self: Object.fromEntries(cs.map((c) => [c, gone_])) }, again: cs.length ? 'ECHROMEGONE' : null }), tried = (...ts) => readAgain(Infinity, async () => ts.shift());
      const three = whose(losing('z'), await tried(losing('a', 'b', 'c'), losing('a', 'b', 'c'))), apart = whose(losing(), await tried(losing('a'), losing('b')));
      ok('…three lost twice are this change\'s though the base lost another so', three === 'a,b,c|', three);
      ok('…and one lost on the second try alone is not, another lost on the first', apart === '|b', apart);
      ok('…nor is one the base\'s counts were kept for, not read in this run', whose({ ...losing(), kept: true }) === '|b');
      ok('…red too where none that broke was the same before, no component said as fallen', none.j.failed && none.j.broken && none.j.falls === 0 && unreached(none, 'b, c') && !/no longer the same/.test(none.j.lines.join()), JSON.stringify(none));
      ok('…and where its round died as well', dead.j.failed && dead.j.broken, JSON.stringify(dead));
      const all = { panel: { sameSet: ['a', 'b', 'c'] }, 'held-out': { sameSet: ['h1', 'h2'] } }, gone = { panel: { sameSet: ['a'] }, 'held-out': { sameSet: ['h1'] } };
      const held = await Promise.all([async () => ({ error: 'no time' }), async () => ({ now: all }), async () => ({ now: gone })].map((readBase) => judgeFalls('lib', last, none.r.now, { readBase })));
      ok('…no base reading turns it green, its share not known; what moved on main is still said as main\'s', held.every((h) => h.failed) && held[2].lines.some((l) => /already moved on main since abc123456: .*: b, c$/.test(l)), JSON.stringify(held));
      // (report ef3d2f06: the base's own reading, each ending of its leg and its round: only one that ended by itself, its
      // round whole, says what broke there; one that died, was stopped or stopped itself, or says nothing broke, is none)
      const y = 'b: not read — it threw', base = await Promise.all([[y, exit1, some], [y, '', some], ['b: 2 props', exit1, some], [halt('x', 'y', 'b'), exit1, some], [y, legs['exit 2'], some], [y, legs.killed, some], [y, exit1, `${some} process.exitCode = 1;`], [y, exit1, 'process.exit(2);'], [y, exit1, '']].map(([x, l, d]) => taken(x, l, d, 7500, true)));
      const over = await Promise.all([[y, hang, some], [y, exit1, hang]].map(([x, l, d]) => taken(x, l, d, 3000, true)));
      ok('readOutside, the base\'s: one that ended by itself carries what broke, never kept as whole; one that died, was stopped or stopped itself excuses nothing, and a set with no line is none', base[0].r.now?.panel.broke?.join() === 'b' && base[0].r.now.panel.sameSet.join() === 'a' && !base[0].r.whole && [...base.slice(2, 8), ...over].every((t) => t.r.error && !t.r.now) && !!baseUsable(last, base[8].r.now), JSON.stringify([base, over]));
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    { const half = { panel: { sameSet: ['a'] }, 'held-out': cutLines({}, 'reading, which broke', ['z'])['held-out'] }, j = await judgeFalls('lib', last, half, { readBase: async () => ({ error: 'it died' }) });
      ok('judgeFalls: a fall in a set read whole stays red beside a set that was not, the base unread', j.failed && j.whole && !j.broken, JSON.stringify(j)); }
  }
  { // (report ef3d2f06: one component, b, in every state on the change's side by every one on the base's)
    const at = (o) => ({ panel: { sameSet: ['a', 'c'], read: { a: '1', c: '3' }, ...o }, 'held-out': { sameSet: ['h1', 'h2'], read: { h1: '1', h2: '2' } } }), same = { sameSet: ['a', 'b', 'c'], read: { a: '1', b: '2', c: '3' } };
    const heads = { same: at(same), fell: at({ read: same.read }), broke: at({ broke: ['b'], cut: 'reading, which broke' }), 'not reached': at({ cut: '9 s' }), 'left by a leg that stopped itself': at({ cut: 'reading', broke: ['x'], stopped: true }), 'fell, its leg stopped itself on others': at({ read: same.read, cut: 'reading', broke: ['x'], stopped: true }), 'fell, its leg cut for its time': at({ read: same.read, cut: '9 s' }) };
    const bases = { same: { now: at(same) }, fell: { now: at({ read: same.read }) }, broke: { now: at({ broke: ['b'] }) }, 'broke, an older reading the same': { now: at({ ...same, broke: ['b'] }) }, died: { error: 'it died' } };
    // (a base is read only where something is red: the same, or cut with nothing fallen, is judged without one)
    const none = (x) => Object.fromEntries(Object.keys(bases).map((k) => [k, x])), mains = { same: 'red', fell: 'green', broke: 'red', 'broke, an older reading the same': 'red', died: 'red' };
    // (a leg cut short leaves the share unknown: red whatever the base says; a skip let it land until 2026-12-23)
    const want = { ...Object.fromEntries(Object.keys(heads).map((h) => [h, none('red')])), same: none('green'), fell: mains }, got = {};
    for (const [h, now] of Object.entries(heads)) { got[h] = {}; for (const [b, r] of Object.entries(bases)) { const j = await judgeFalls('lib', last, now, { readBase: gives(r) }); got[h][b] = j.failed ? 'red' : j.skipped ? 'skip' : 'green'; } }
    ok('judgeFalls: every state of a component on the change by every state on the base: what fell on main is main\'s, and a component the base could not read, or a base that died, excuses nothing', JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got));
    const other = await judgeFalls('lib', last, at({ sameSet: ['a'], read: same.read }), { readBase: async () => bases.broke });
    ok('…it is said as not read there, and the rest is still judged against that base', other.failed && other.lines.some((l) => /not read on the base: b$/.test(l)) && !other.lines.some((l) => /already moved on main/.test(l)) && other.lines.some((l) => /on the base read again where it could be read, no longer the same: b, c$/.test(l)), JSON.stringify(other));
    const rest = await judgeFalls('lib', last, at({ sameSet: ['a', 'b'], read: same.read }), { readBase: async () => ({ now: at({ sameSet: ['a'], read: same.read, broke: ['b'] }) }) });
    ok('…so what main moved is green beside one it could not read, which the change reads the same', !rest.failed && rest.lines.some((l) => /already moved on main since .*: c$/.test(l)), JSON.stringify(rest));
  }
  const wholeStale = outsideFalls('lib', last, { panel: { sameSet: ['a', 'b'], staleSet: ['c'], read: { a: '1', b: '2', c: '3' } }, 'held-out': { sameSet: ['h1', 'h2'] } });
  ok('…while a stale component of a reading that was not stopped is a fall, as before', wholeStale.failed && !wholeStale.skipped);
  // (report 71729e4e: the ledger's line older than main's own move, a reader commit since or the library's data retaken:
  // the base read again holds what is main's apart, said, and the change is held to what is the same in both)
  const mainMoved = outsideFalls('lib', last, { panel: { sameSet: ['a'] }, 'held-out': { sameSet: ['h1'] } }, new Map(), new Map(), { panel: { sameSet: ['a'] }, 'held-out': { sameSet: ['h1'] } });
  ok('outsideFalls onBase: a fall the base\'s own reading shows too is main\'s, said with a re-read owed, never the change\'s red; a held-out one counted, never named', !mainMoved.failed && mainMoved.lines.includes("outside: lib: 2 panel component(s) already moved on main since abc123456: main's, re-read owed (eval.mjs --refresh, then --diff --round): b, c") && mainMoved.lines.includes("outside: lib: 1 held-out component(s) already moved on main since abc123456: main's, re-read owed (eval.mjs --refresh, then --diff --round)") && !mainMoved.lines.join().includes('h2'), mainMoved.lines.join('\n'));
  const both = outsideFalls('lib', last, { panel: { sameSet: ['a'] }, 'held-out': { sameSet: ['h1', 'h2'] } }, new Map(), new Map(), { panel: { sameSet: ['a', 'b'] }, 'held-out': { sameSet: ['h1', 'h2'] } });
  ok('…and a component the same on the base that the change leaves out stays red, named, beside main\'s', both.failed && both.lines.some((l) => /^outside: lib: 1 panel component\(s\) the same at .*and on the base read again, no longer the same: b$/.test(l)) && both.lines.some((l) => /already moved on main since abc123456: .*: c$/.test(l)), both.lines.join('\n'));
  // (review of 905f4b0ca: the base read only where something fell; a Reading-held-out count held to what fell against both)
  let reads = 0;
  const readBase = (lines) => async () => { reads++; return { now: lines }; };
  const green = await judgeFalls('lib', last, { panel: { sameSet: ['a', 'b', 'c'] }, 'held-out': { sameSet: ['h1', 'h2'] } }, { readBase: readBase({}) });
  ok('judgeFalls: a run where nothing fell reads no base', !green.failed && reads === 0, green.lines.join('\n'));
  const held3 = { panel: last.panel, 'held-out': { ...last['held-out'], sameSet: ['h1', 'h2', 'h3'] } };
  const trailer = await judgeFalls('lib', held3, { panel: { sameSet: ['a', 'b', 'c'] }, 'held-out': { sameSet: ['h1'] } }, { heldExcused: new Map([['lib', { n: 2, why: 'two moved by this change' }]]), readBase: readBase({ panel: { sameSet: ['a', 'b', 'c'] }, 'held-out': { sameSet: ['h1', 'h2'] } }) });
  ok('…a Reading-held-out count is held to the count that fell against the base read again, never the ledger line\'s', trailer.failed && reads === 1 && trailer.lines.some((l) => /1 held-out component\(s\) the same at .*and on the base read again, no longer the same \(its Reading-held-out trailer says 2\)/.test(l)), trailer.lines.join('\n'));
  ok('baseUsable: a whole, judged base line no shorter than the ledger\'s is taken; a part of the set, unjudged, stale, empty, short or missing set refused', baseUsable({ panel: { sameSet: ['a'], of: 3 } }, { panel: { sameSet: ['a'], of: 3 } }) === null && [{ partial: true }, { unjudged: 'x' }, { stale: 1 }, { sameSet: [] }, { of: 2 }].every((x) => baseUsable({ panel: { sameSet: ['a'], of: 3 } }, { panel: { sameSet: ['a'], of: 3, ...x } })) && /held-out set's line was not written/.test(baseUsable(last, { panel: { sameSet: ['a'] } })));
  const T = fs.mkdtempSync(path.join(R, 'held-trailers-')), tg = (...a) => spawnSync('git', ['-C', T, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8' });
  tg('init', '-q', '-b', 'main'); tg('commit', '-q', '--allow-empty', '-m', 'base');
  tg('commit', '-q', '--allow-empty', '-m', 'older\n\nReading-held-out: lib: 5: an older count, since corrected');
  tg('commit', '-q', '--allow-empty', '-m', 'x\n\nReading-held-out: lib: 2: two were the same by luck\nReading-held-out: other: two\nReading-held-out: third: 1: tbd');
  const h = heldCountExcuses(T, 'HEAD~1');
  ok('heldCountExcuses: <library>: <n>: <why> read, the newest commit\'s count for a library; a count not a number or a why that is a placeholder refused, said', h.named.get('lib').n === 2 && h.named.size === 1 && h.refused.length === 2, JSON.stringify([...h.named, h.refused]));
}
} finally { fs.rmSync(R, { recursive: true, force: true }); }
// a real library's component made worse on a part of ships.mjs is refused at a land, on each part S3 holds: a project made
// here of the sample's components, judged by staticOfProject as a round judges it, its line written, read back and held
// (2026-12-24: these five were counted on the toolkit's sample alone, and a library's component made worse landed). The
// browser's reading is stood in for, the parts' own `find` over it; test-ships.mjs reads the same five in Chrome.
{
  const { staticOfProject, qualityRoundLines, LAND_PARTS = [] } = await import('./static-gates.mjs'), P = createRequire(import.meta.url)('../snapshot/projects.cjs');
  const at = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'gate-library-')), KEY = 'MadeLibraryKey0000001', was = process.env.TOOLKIT_PROJECTS_ROOT, own = path.join(at, 'made'), sample = path.join(HERE, '..', 'contract-editor', 'sample');
  const { jsonBlock: block } = createRequire(import.meta.url)('../snapshot/projects.cjs'), KNOWN = 'tag', HELD = 'button';
  try {
    process.env.TOOLKIT_PROJECTS_ROOT = at;
    fs.mkdirSync(path.join(own, 'figma-design-system'), { recursive: true });
    for (const f of ['components', 'icons', 'tokens.json']) fs.cpSync(path.join(sample, f), path.join(own, f), { recursive: true });
    fs.writeFileSync(path.join(own, 'snapshot.config.json'), JSON.stringify({ toolkit: path.join(HERE, '..', '..'), project: 'made', framework: 'react', paths: { tokens: 'tokens.json', components: 'components', componentStyles: 'styles', icons: 'icons' }, styles: { naming: { kind: 'class', prefix: 'ds-', part: '__' } } }));
    fs.writeFileSync(path.join(own, 'figma-design-system', 'design-system-context.md'), `# made\n\n${block('snapshot-routing', { repo: own, files: { library: [{ key: KEY, id: KEY, roles: ['components', 'tokens'] }] } })}\n${block('audit-settings', { libraries: { [KEY]: {} } })}`);
    const where = P.layout(null, 'made'), clean = () => ({ axe: [], content: [], wide: 320, turned: [], text: { Light: [] } });
    // (what the browser finds of one component, by part: `n` faults of it; the types are checked for real)
    const page = { content: (n) => ({ content: Array(n).fill('a summary outside details') }), contrast: (n) => ({ text: { Light: Array(n).fill('color-contrast: label') } }), sideways: (n) => (n ? { wide: 400 } : {}), mirrored: (n) => ({ turned: Array(n).fill('span: 0px from the start') }) };
    const contract = (f) => path.join(own, 'components', f, 'contract.json'), stored = Object.fromEntries([KNOWN, HELD].map((f) => [f, fs.readFileSync(contract(f), 'utf8')]));
    const line = async (part, worse, n, { states, components } = {}) => {
      const tone = (f) => { const d = JSON.parse(stored[f]), k = Object.keys(d.props).find((x) => d.props[x].type === 'enum'); if (part === 'types' && f === worse && n) d.props[k].default = 'huge'; fs.writeFileSync(contract(f), JSON.stringify(d)); };
      [KNOWN, HELD].forEach(tone);
      const reader = async (L) => ({ ground: true, components: Object.fromEntries([...L.only].map((f) => [f, [{ roles: [], states: [{ 'at rest': { ...clean(), ...(f === worse && page[part] && page[part](n)) } }].map((s) => (states ? states(s, f) : s))[0] }].map((c) => (components ? components(c, f) : c))[0]])) });
      const st = await staticOfProject(where, [KNOWN, HELD], { reader }), ax = { met: 2, judged: 2, rows: {}, failing: [], quality: { [KNOWN]: {}, [HELD]: {} }, unread: 0 }, stamp = { commit: 'abc123456789', date: 'd' };
      const sets = [{ set: null, names: [KNOWN], whole: true }, { set: 'held-out', names: [HELD], whole: true }];
      return lastBySet([...sets.map(({ set, names }) => ({ ...stamp, leg: 'self', ...(set && { set }), sameSet: names, measured: 1, stale: 0, of: 1 })), ...qualityRoundLines('made', stamp, sets, { ax, st })].map((l) => JSON.stringify(l)).join('\n'));
    };
    const criteria = JSON.parse(fs.readFileSync(path.join(HERE, 'phases.json'), 'utf8')).S3.criteria.map((c) => /ships\.mjs --root <library> --count (\w+)$/.exec(c.read || '')).filter(Boolean).map((m) => m[1]);
    // (accessibility counts axe, the static gates are lint, and a size is shown and held to nothing)
    ok('every part S3 counts over the real libraries is held at a land', criteria.length > 5 && JSON.stringify(criteria.filter((c) => !['axe', 'lint', 'bytes'].includes(c)).sort()) === JSON.stringify([...LAND_PARTS].sort()), [criteria, LAND_PARTS]);
    for (const part of ['content', 'types', 'contrast', 'sideways', 'mirrored']) {
      const met = await line(part, null, 0), known = await line(part, KNOWN, 1), held = await line(part, HELD, 1), rule = `ships:${part}`;
      const fell = outsideFalls('lib', met, known), same = outsideFalls('lib', known, known), hid = outsideFalls('lib', met, held);
      ok(`${part}: a library's component made worse is refused, named with its counts`, fell.failed && !fell.skipped && fell.lines.some((l) => new RegExp(`1 panel component\\(s\\) worse on accessibility than .*: ${KNOWN} \\(${rule} \\d+ → \\d+\\)$`).test(l)), fell.lines);
      ok(`${part}: …the same count lands`, known.panel.a11y.quality[KNOWN][rule] > 0 && !same.failed && !same.skipped, [known.panel.a11y.quality, same.lines]);
      ok(`${part}: …and a held-out one is refused as a count, never named`, hid.failed && hid.lines.some((l) => l.includes('1 held-out component(s) worse on accessibility')) && !new RegExp(`\\b${HELD}\\b`).test(hid.lines.join('\n')) && !JSON.stringify(met.panel).includes(`"${HELD}"`), hid.lines);
    }
    const before = await line('content', null, 0), older = { panel: { ...before.panel, a11y: { ...before.panel.a11y, rules: before.panel.a11y.rules.filter((r) => !r.startsWith('ships:')) } } }, onto = outsideFalls('lib', older, { panel: (await line('content', KNOWN, 1)).panel });
    ok('a line written before these parts were held holds nothing to them, and it is said', !onto.failed && onto.lines.some((l) => /gate\(s\) the base did not run: nothing to hold them to: .*ships:content on 1/.test(l)), onto.lines);
    const dark = await line('content', KNOWN, 1, { states: (s, f) => (f === KNOWN ? { ...s, hover: { unread: 'no such state' } } : s) }), lost = outsideFalls('lib', before, dark);
    ok('one state not read leaves its component not judged on the parts read in a page, never counted nor passed', ['content', 'contrast', 'sideways', 'mirrored'].every((p) => dark.panel.a11y.notRun[KNOWN].includes(`ships:${p}`)) && !dark.panel.a11y.quality[KNOWN]['ships:content'] && !lost.failed && lost.skipped, [dark.panel.a11y.notRun, lost.lines]);
    // (2026-12-26: a base whose page broke once was taken for one that never ran the gate, so a component made worse landed)
    let breaks = 0; const broken = await line('content', null, 0, { components: (c, f) => (f === KNOWN ? { ...c, again: true, states: { ...c.states, hover: { unread: `broke ${breaks += 1}` } } } : c) }), onBroken = outsideFalls('lib', broken, await line('content', KNOWN, 1)), both = outsideFalls('lib', { panel: { ...before.panel, a11y: { ...before.panel.a11y, notRun: broken.panel.a11y.notRun } } }, broken);
    ok('a base whose page broke that once holds nothing, and its component made worse is not judged, never said to be new', broken.panel.a11y.again[KNOWN].includes('ships:content') && onBroken.skipped && !onBroken.failed && onBroken.lines.some((l) => /^skip: .*gate\(s\) the base's reading could not run that once .*ships:content on 1/.test(l)) && !onBroken.lines.some((l) => /nothing to hold them to/.test(l)), [broken.panel.a11y, onBroken.lines]);
    ok('…and one that broke on this change, where the base did not judge it either, is owed, not passed in silence', both.skipped && both.owed && both.lines.some((l) => /a reading could not run that once/.test(l)), both.lines);
    ok('…owed to no later land: only a round read anew clears a ledger\'s line, and that is said', !onBroken.owed && onBroken.lines.some((l) => /re-read owed \(eval\.mjs --refresh, then --diff --round\)/.test(l)), onBroken.lines);
    { const fixed = await line('content', null, 0, { components: (c, f) => (f === KNOWN ? { ...c, again: true, states: { ...c.states, hover: { unread: 'no such layer' } } } : c) });
      ok('a page that breaks the same way when read again is that component\'s own: not run, and nothing to wait for', fixed.panel.a11y.notRun[KNOWN].includes('ships:content') && !fixed.panel.a11y.again, fixed.panel.a11y); }
    for (const stuck of ['Page.navigate got no reply in 90s — the browser has stopped answering', 'ECHROMEGONE: the browser closed the DevTools connection']) {
      const dead = await line('content', null, 0, { components: (c, f) => (f === KNOWN ? { ...c, again: true, states: { ...c.states, hover: { unread: stuck } } } : c) });
      ok(`…while a browser that ${stuck.startsWith('E') ? 'closed' : 'stopped answering'}, twice over, says nothing of the component: read again`, dead.panel.a11y.again?.[KNOWN]?.includes('ships:content'), dead.panel.a11y);
    }
    { const text = [{ leg: 'self', sameSet: [KNOWN] }, { leg: 'a11y', sameSet: [KNOWN], quality: { [KNOWN]: {} }, rules: ['r'], again: { [KNOWN]: ['r'] } }].map((l) => JSON.stringify({ commit: 'c1', ...l })).join('\n'), kept = lastBySet(text, { onBase: (c) => c === 'c1' });
      ok('a round whose page broke that once stays the base, the rest of it judged and that part owed', kept.panel.a11y.again[KNOWN].join() === 'r', kept); }
    { const at = (quality, more) => ({ panel: { sameSet: [KNOWN], read: { [KNOWN]: '1' }, a11y: { commit: 'c1', quality: { [KNOWN]: quality }, rules: ['css:x', 'ships:types'], ...more } } }), r = outsideFalls('lib', at({}), at({ 'css:x': 1 }), new Map(), new Map(), at({ 'css:x': 1 }, { notRun: { [KNOWN]: ['ships:types'] }, again: { [KNOWN]: ['ships:types'] } }));
      ok('a fall the base read again already holds is main\'s, though another gate could not run on it that once', !r.failed && r.lines.some((l) => /already worse on main on accessibility/.test(l)), r.lines); }
    { const at = (quality, more) => ({ 'held-out': { sameSet: [KNOWN], read: { [KNOWN]: '1' }, cut: true, a11y: { commit: 'c1', quality: { [KNOWN]: quality }, rules: ['css:x', 'ships:types'], ...more } } }), twice = (more) => outsideFalls('lib', at({}), at({ 'css:x': 3 }), new Map(), new Map(), at({}, more));
      ok('a component worse on a rule the base read again did judge is told, whatever else that reading could not run', twice({ notRun: { [KNOWN]: ['ships:types'] }, again: { [KNOWN]: ['ships:types'] } }).whole && !twice({ notRun: { [KNOWN]: ['css:x'] } }).whole, twice({}).lines); }
    { const none = (l) => ({ panel: { ...l.panel, a11y: { ...l.panel.a11y, notRun: { [KNOWN]: ['ships:contrast'] } } } }), r = outsideFalls('lib', none(before), none(before));
      ok('a gate run on neither side is said, and is no skip', !r.failed && !r.skipped && r.lines.some((l) => /gate\(s\) run on neither side, so not judged: ships:contrast on 1$/.test(l)), r.lines); }
    ok('…while one not judged for a reason of its own is no such reading', !dark.panel.a11y.again, dark.panel.a11y);
    // (every state asked is read, a batch at a time: a component of more states than one batch holds comes in a later one)
    const { onLand, STATES } = await import('./ships.mjs'), big = JSON.parse(stored[HELD]), wide = Array.from({ length: STATES + 1 }, (_, i) => `v${i}`), asked = [];
    big.props.much = { type: 'enum', values: wide, default: wide[0], figma: 'Much' }; big.variants = [...(big.variants || []), { when: { much: 'v1' }, set: { 'root.opacity': 0.5 } }];
    fs.writeFileSync(contract(HELD), JSON.stringify(big)); fs.writeFileSync(contract(KNOWN), stored[KNOWN]);
    const read = async (L) => { asked.push([...L.only]); return { ground: true, components: Object.fromEntries([...L.only].map((f) => [f, { roles: [], states: { 'at rest': clean() } }])) }; };
    const every = await onLand(where, [HELD, KNOWN], { reader: read });
    ok('a component past the first batch is read in the next, none left out', JSON.stringify(asked) === JSON.stringify([[KNOWN], [HELD]]) && !Object.keys(every.notRun).length, [asked, every.notRun]);
    let turn = 0; const mate = { roles: [], states: { 'at rest': clean() } }, halves = await onLand(where, [KNOWN], { reader: async (L) => { if (turn += 1, turn > 1) throw new Error('gone'); return { ground: true, components: Object.fromEntries([...L.only].map((f) => [f, { ...mate, again: true, states: { ...mate.states, hover: { unread: 'broke' } } }])) }; } });
    ok('a second reading that breaks whole leaves the first as it stood', turn === 2 && halves.why['ships:content'].join() === 'broke' && halves.again[KNOWN].includes('ships:content'), halves);
    asked.length = 0; const late = await onLand(where, [HELD, KNOWN], { reader: read, until: Date.now() - 1 });
    ok('past the time given nothing is read: not run, said, never counted nor passed', !asked.length && [HELD, KNOWN].every((f) => late.notRun[f].join() === 'ships:content,ships:contrast,ships:sideways,ships:mirrored') && /the time given to read it ran out/.test(late.why['ships:content'][0]), [asked, late.notRun, late.why]);
  } finally { if (was === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = was; fs.rmSync(at, { recursive: true, force: true }); }
}

passed();
