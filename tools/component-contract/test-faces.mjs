#!/usr/bin/env node
// tools/component-contract/faces.mjs projectFaces and facesMissing, with cdp.mjs's pool pinning the locale and time zone:
// a reading's text is set in faces served from the project, never in one the machine has: whatever Chrome drew with
// another font, or with a served face at a weight or style it lacks, is named rather than measured. On a real Chrome
// page, with faces made here (fixtures/face.mjs) under made-up names.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { projectFaces, facesOf } from './faces.mjs';
import { facesMissing, fontNames, cmapCovers, serveSite } from './served.mjs';
import { face, wrap, collection } from './fixtures/face.mjs';
import { findChrome, launch, pool, navigate, call, waitFor } from '../shared/cdp.mjs';

let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, `${name}${why ? `\n${why}` : ''}`); console.log('ok', name); };
const throws = (fn) => { try { fn(); return ''; } catch (e) { return e.message; } };
const base = fs.mkdtempSync(path.join(os.tmpdir(), 'faces-')), dir = path.join(base, 'project');
fs.mkdirSync(path.join(dir, 'type'), { recursive: true }); fs.mkdirSync(path.join(dir, 'public', 'f'), { recursive: true });
const sheet = (name, css) => { const f = path.join(dir, name); fs.writeFileSync(f, css); return f; };
fs.writeFileSync(path.join(dir, 'type', 'wide.ttf'), face('Synthetic Wide', { advance: 1000 }));
fs.writeFileSync(path.join(dir, 'type', 'subset.ttf'), face('Synthetic Subset', { advance: 1000, cover: [[0x61, 0x7a]] }));
fs.writeFileSync(path.join(dir, 'type', 'euro.ttf'), face('Synthetic Euro', { advance: 700, cover: [[0x20ac, 0x20ac]] }));
fs.writeFileSync(path.join(dir, 'type', 'sub700.ttf'), face('Synthetic Sub', { weight: 700, cover: [[0x61, 0x7a]] }));
fs.writeFileSync(path.join(dir, 'type', 'late.ttf'), face('Synthetic Late'));
fs.writeFileSync(path.join(dir, 'type', 'packed.woff2'), wrap(face('Synthetic Packed'), 'woff2'));
fs.writeFileSync(path.join(dir, 'type', 'old.woff'), wrap(face('Synthetic Old'), 'woff'));
fs.writeFileSync(path.join(dir, 'type', 'flex.woff2'), wrap(face('Synthetic Flex', { axes: [['wght', 100, 400, 900], ['wdth', 75, 100, 125]] }), 'woff2'));
fs.writeFileSync(path.join(dir, 'type', 'inst.woff2'), wrap(face('Synthetic Inst', { axes: [['wght', 100, 400, 900]], instances: [['Semi Bold', 600]] }), 'woff2'));
fs.writeFileSync(path.join(dir, 'type', 'duo400.ttf'), face('Synthetic Duo'));
fs.writeFileSync(path.join(dir, 'type', 'duo700.ttf'), face('Synthetic Duo', { weight: 700 }));
fs.writeFileSync(path.join(dir, 'type', 'broken.woff2'), 'not a font');
// (a face whose names and cmap read, but whose head table's magic number is wrong, so Chrome's font sanitiser refuses it)
{ const r = face('Synthetic Reject'), h = Array.from({ length: r.readUInt16BE(4) }, (_, i) => 12 + 16 * i).find((o) => r.toString('latin1', o, o + 4) === 'head'); r.writeUInt32BE(0, r.readUInt32BE(h + 8) + 12); fs.writeFileSync(path.join(dir, 'type', 'reject.ttf'), r); }
fs.writeFileSync(path.join(dir, 'type', 'pair.ttc'), collection(face('Synthetic Pair'), face('Synthetic Second', { weight: 700 })));
fs.writeFileSync(path.join(dir, 'public', 'f', 'wide.ttf'), face('Synthetic Wide', { advance: 1000 }));
fs.writeFileSync(path.join(base, 'outside.ttf'), face('Synthetic Wide'));
const at = { root: dir, served: path.join(dir, 'site.css') };

// the project's @font-face rules, their files served under fonts/ by content; nothing else of a sheet is taken, and a
// Sass line comment is no rule
const good = sheet('fonts.scss', '// @font-face { font-family: X; src: local(x) }\n/* @font-face { src: local(x) } */ $w: 1; @font-face { font-family: "Synthetic Wide"; src: url("type/wide.ttf") format("truetype"); } .x { background: url(//cdn/x.png) }');
const F = projectFaces([good], at);
const [served] = Object.keys(F.files);
ok('each @font-face is served from beside its sheet, under fonts/ by its content, and nothing else of the sheet is taken (a Sass line comment neither)',
  Object.keys(F.files).length === 1 && /^fonts\/[0-9a-f]{16}\.ttf$/.test(served) && F.css.includes(`url("${served}")`) && !/background|local/.test(F.css) && F.files[served].equals(fs.readFileSync(path.join(dir, 'type', 'wide.ttf'))), F.css);
ok('a // in a plain CSS sheet starts no comment, so a /* comment */ after it is still one', /font-family: B;/.test(projectFaces([sheet('plain.css', '.x { a: b } // /* @font-face { font-family: C; src: local(c) } */\n@font-face { font-family: B; src: url(type/wide.ttf); }')], at).css));
ok('comments are taken out in one pass that steps over a string and a quoted url()', /font-family: "Synthetic \/\* x \*\/ Name";\s+src: url\("fonts\//.test(projectFaces([sheet('quoted.scss', '@font-face { font-family: "Synthetic /* x */ Name"; /* gone */ src: url("type//wide.ttf"); }')], at).css));
ok('a Sass line comment is stripped only outside a string and a url()', /font-family: "Synthetic \/\/Name"; src: url\("fonts\//.test(projectFaces([sheet('slashes.scss', '@font-face { font-family: "Synthetic //Name"; src: url(type//wide.ttf); } // @font-face { src: local(x) }')], at).css));
const refused = (css, name = 'r.css', opts = at) => throws(() => projectFaces([sheet(name, css)], opts));
ok('a local() source is refused: it is a face of this machine\'s', /local\(\) source/.test(refused('@font-face { font-family: A; src: local("A"), url(type/wide.ttf); }')));
ok('a rule with no url() source is refused', /no url\(\) source/.test(refused('@font-face { font-family: A; font-weight: 400; }')));
ok('a remote source is refused, protocol-relative too', /not the project's to serve/.test(refused('@font-face { font-family: A; src: url(https://example.com/a.woff2); }')) && /not the project's to serve/.test(refused('@font-face { font-family: A; src: url(//example.com/a.woff2); }')));
ok('Sass inside a rule is refused', /written with Sass/.test(refused('@font-face { font-family: $f; src: url(type/wide.ttf); }', 's.scss')));
ok('a file the rule names that is not there is refused, by where it was looked for', /not at .*gone\.woff2/.test(refused('@font-face { font-family: A; src: url(gone.woff2); }')));
ok('a file outside the project is refused', /outside the project/.test(refused('@font-face { font-family: A; src: url(../outside.ttf); }')));
ok('an absolute path is refused where the project states no public folder, and read from it where it does',
  /no paths\.public/.test(refused('@font-face { font-family: A; src: url(/f/wide.ttf); }', 'abs.css'))
  && Object.keys(projectFaces([path.join(dir, 'abs.css')], { root: dir, publicDir: path.join(dir, 'public') }).files).length === 1);
ok('a sheet with no rule of its own that imports another is refused: the import is not followed', /imports another sheet/.test(refused('@use "faces";\n.x { color: red }', 'i.scss')));

// a Sass sheet's url() resolves against the stylesheet it is compiled into, never against the partial: a project whose
// partial sits in src/base and whose served sheet is public/css/main.css names ../fonts/, which is public/fonts/
{
  const P = path.join(base, 'served'), w = (f, s) => { fs.mkdirSync(path.dirname(path.join(P, f)), { recursive: true }); fs.writeFileSync(path.join(P, f), s); };
  w('public/fonts/wide.ttf', face('Synthetic Wide', { advance: 1000 }));
  w('src/base/_fonts.scss', '@font-face { font-family: "Synthetic Wide"; src: url("../fonts/wide.ttf") format("truetype"); }');
  w('src/base/_fonts.sass', '// a comment\n@font-face\n  font-family: "Synthetic Wide"\n  src: url("../fonts/wide.ttf") format("truetype")\n\n.x\n  color: red\n');
  const where = (config, sheets = ['src/base/_fonts.scss']) => { w('snapshot.config.json', JSON.stringify({ toolkit: '~', project: 'p', ...config })); return { repo: P, projectDir: path.join(P, 'home'), paths: { stylesheets: sheets.map((s) => path.join(P, s)) } }; };
  const files = (wh) => Object.keys(facesOf(wh).files).length;
  ok('a Sass partial\'s url() is read from beside the compiled stylesheet the project states (styles.compiled), not from beside the partial',
    files(where({ styles: { compiled: 'public/css/main.css' } })) === 1, throws(() => facesOf(where({ styles: { compiled: 'public/css/main.css' } }))));
  ok('an indented-syntax partial\'s @font-face is read too, never passed over in silence',
    files(where({ styles: { compiled: 'public/css/main.css' } }, ['src/base/_fonts.sass'])) === 1, throws(() => facesOf(where({ styles: { compiled: 'public/css/main.css' } }, ['src/base/_fonts.sass']))));
  w('package.json', JSON.stringify({ scripts: { css: 'sass --no-source-map --style=compressed src/index.scss public/css/main.css' } }));
  ok('with no compiled stylesheet stated, the entry\'s output in the project\'s own build script is the served sheet',
    files(where({})) === 1, throws(() => facesOf(where({}))));
  w('package.json', JSON.stringify({ scripts: { a: 'sass src/a.scss public/css/a.css', b: 'sass src/b.scss:public/b.css' } }));
  ok('two build outputs in different folders are refused, never one guessed', /more than one|states no/.test(throws(() => facesOf(where({})))));
  fs.rmSync(path.join(P, 'package.json'));
  ok('a Sass sheet\'s relative url() with no served stylesheet stated anywhere is refused, by what to state', /styles\.compiled/.test(throws(() => facesOf(where({})))));
  w('public/css/main.css', '.x{color:red}@font-face{font-family:"Synthetic Wide";src:url(../fonts/wide.ttf) format("truetype")}');
  ok('with no paths.stylesheets, the faces are read from the served stylesheet itself, its url()s beside it',
    files({ ...where({ styles: { compiled: 'public/css/main.css' } }), paths: {} }) === 1, throws(() => facesOf({ ...where({ styles: { compiled: 'public/css/main.css' } }), paths: {} })));
  ok('with no paths.stylesheets and no served stylesheet found, none is served (each text then refused at its render)', files({ ...where({}), paths: {} }) === 0);
  ok('a plain CSS sheet is served as itself: its url() reads from beside it', (w('public/css/faces.css', '@font-face { font-family: A; src: url(../fonts/wide.ttf); }'), files(where({}, ['public/css/faces.css'])) === 1));
  w('package.json', JSON.stringify({ scripts: { a: 'sass src/a.scss public/css/a.css', b: 'sass src/b.scss public/css/b.css' } }));
  ok('with no stylesheets listed, two build outputs, one folder or not, are refused rather than the first read', /more than one/.test(throws(() => facesOf({ ...where({}), paths: {} }))));
  w('package.json', JSON.stringify({ scripts: { css: 'sass src/a.scss public/css/a.css & sass src/b.scss out/b.css' } }));
  ok('two sass commands joined by a single & are two commands', /more than one/.test(throws(() => facesOf(where({})))));
  fs.rmSync(path.join(P, 'package.json'));
  // an indented sheet's comment runs over the lines indented under it, and a /* there needs no close
  w('src/base/_noted.sass', '// a note\n  @font-face { font-family: X; src: local(x) }\n/* an open comment\n  @font-face\n    src: local(y)\n@font-face\n  font-family: "Synthetic Wide"\n  src: url("../fonts/wide.ttf")\n');
  ok('in .sass, lines indented under // or an unclosed /* are comment, not rules', files(where({ styles: { compiled: 'public/css/main.css' } }, ['src/base/_noted.sass'])) === 1, throws(() => facesOf(where({ styles: { compiled: 'public/css/main.css' } }, ['src/base/_noted.sass']))));
  // which sheet the faces came from, or why none, is said once a run, however many components ask
  {
    const lines = [], was = console.error; console.error = (m) => lines.push(String(m));
    try {
      w('public/css/once.css', '@font-face{font-family:A;src:url(../fonts/wide.ttf)}');
      const once = { ...where({ styles: { compiled: 'public/css/once.css' } }), paths: {} };
      facesOf(once); facesOf(once);
      const unbuilt = { ...where({ styles: { compiled: 'public/css/unbuilt.css' } }), paths: {} };
      facesOf(unbuilt); facesOf(unbuilt);
      // (a repo of its own: an earlier case already said this line for P, and it is said once a run)
      const bare = path.join(base, 'bare'); fs.mkdirSync(bare, { recursive: true });
      const none = { repo: bare, projectDir: bare, paths: {} };
      facesOf(none); facesOf(none);
    } finally { console.error = was; }
    ok('"faces: read from" is said once a run, naming the served sheet', lines.filter((l) => /^faces: read from .*once\.css, the stylesheet the site serves$/.test(l)).length === 1, JSON.stringify(lines));
    ok('no served sheet found is said once, with why: not built, or none stated',
      lines.filter((l) => /unbuilt\.css is not built/.test(l)).length === 1 && lines.filter((l) => /no styles\.compiled in snapshot\.config\.json, and no sass build script/.test(l)).length === 1, JSON.stringify(lines));
  }
  fs.writeFileSync(path.join(P, 'snapshot.config.json'), '{ "styles": ');
  ok('a snapshot.config.json that is not valid JSON is said, not read as none', /not valid JSON/.test(throws(() => facesOf({ repo: P, projectDir: P, paths: {} }))));
}

// the names a font file gives itself, as Chrome reports the face that drew: from TrueType, WOFF and WOFF2 alike
{
  const ttf = face('Synthetic Named', { weight: 600 }), said = [ttf, wrap(ttf, 'woff'), wrap(ttf, 'woff2')].map((b) => fontNames(b));
  ok('a font file\'s family and PostScript names are read from TrueType, WOFF and WOFF2 alike; a file that is no font has none',
    said.every((x) => [...x.family].join() === 'Synthetic Named' && [...x.ps].join() === 'SyntheticNamed-600') && fontNames(Buffer.from('not a font')) === null, JSON.stringify(said.map((x) => [[...x.family], [...x.ps]])));
}

// the characters a font file has a glyph for, from its cmap: what tells a glyph the project's faces lack (a project's
// fact) from text its faces should have drawn
{
  const ttf = face('Synthetic Cover', { cover: [[0x61, 0x7a]] }), said = [ttf, wrap(ttf, 'woff'), wrap(ttf, 'woff2')].map((b) => fontNames(b));
  ok('a font file\'s cmap says which characters it draws, read from TrueType, WOFF and WOFF2 alike', said.every((x) => x.covers && x.covers(0x61) && x.covers(0x7a) && !x.covers(0x25cf) && !x.covers(0x41)));
  // (format 4, segments: a run by delta, a run by the glyph array with a 0 in it, and the closing 0xFFFF segment)
  const f4 = Buffer.alloc(16 + 4 * 2 * 3 + 2 * 2); const w = (o, ...v) => v.forEach((x, i) => f4.writeUInt16BE(x & 0xffff, o + 2 * i));
  w(0, 4, f4.length, 0, 6); w(14, 0x42, 0x2001, 0xffff); w(22, 0x41, 0x2000, 0xffff); w(28, 10, 0, 1); w(34, 0, 4, 0); w(40, 7, 0);
  const c4 = Buffer.concat([Buffer.from([0, 0, 0, 1, 0, 3, 0, 1, 0, 0, 0, 12]), f4]);
  const g = cmapCovers(c4);
  ok('a format 4 cmap: a segment by delta draws its run, one by the glyph array draws where the array is not 0', g(0x41) && g(0x42) && g(0x2000) && !g(0x2001) && !g(0x43) && !g(0x25cf));
  // (format 12, groups each a run of glyphs from its first)
  const c12 = Buffer.concat([Buffer.from([0, 0, 0, 1, 0, 3, 0, 10, 0, 0, 0, 12]), Buffer.from([0, 12, 0, 0, 0, 0, 0, 28, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0x25, 0xcf, 0, 0, 0x25, 0xd0, 0, 0, 0, 5])]);
  ok('a format 12 cmap draws each group\'s run', cmapCovers(c12)(0x25cf) && cmapCovers(c12)(0x25d0) && !cmapCovers(c12)(0x25d1));
  { const bad = Buffer.from(ttf), n = Array.from({ length: bad.readUInt16BE(4) }, (_, i) => 12 + 16 * i).find((o) => bad.toString('latin1', o, o + 4) === 'cmap'); bad.writeUInt16BE(0xffff, bad.readUInt32BE(n + 8) + 2);
    let r = null; try { r = fontNames(bad); } catch (e) { r = e.message; }
    ok('a cmap whose subtables run past its end leaves the names read and says nothing of the characters (covers null)', r && typeof r === 'object' && r.covers === null && [...r.family].join() === 'Synthetic Cover', JSON.stringify(r && r.family ? [...r.family] : r)); }
  ok('a cmap with no Unicode subtable, or none of a format read, says nothing (null)', cmapCovers(Buffer.from([0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 12, 0, 6, 0, 6, 0, 0])) === null);
}

// a variable face's names: its PostScript name, its variations prefix and its named instances'
{
  const v = fontNames(face('Synthetic Flex', { axes: [['wght', 100, 400, 900]], prefix: 'SyntheticFlexVar' }));
  ok('a variable face is said so, with its PostScript name, its variations prefix (name ID 25) and its instances\' PostScript names, and its axes', v.variable && ['SyntheticFlex-400', 'SyntheticFlexVar', 'SyntheticFlex-400-Instance'].every((x) => v.ps.has(x)) && v.axes.join() === 'wght' && !fontNames(face('Synthetic Flat')).variable, JSON.stringify([...v.ps]));
  const inst = fontNames(face('Synthetic Inst', { axes: [['wght', 100, 400, 900]], instances: [['Semi Bold', 600]] }));
  ok('a variable face\'s instances are read by their subfamilies, one with no PostScript name adding none', [...inst.instances].join() === 'Regular,Semi Bold' && [...inst.ps].join() === 'SyntheticInst-400,SyntheticInst-400-Instance', JSON.stringify([[...inst.instances], [...inst.ps]]));
  const ttf = face('Synthetic Cut');
  ok('a file whose table runs past its end throws, saying so', /runs past the end/.test(throws(() => fontNames(ttf.subarray(0, ttf.length - 40)))));
  // (the name table's records patched: the PostScript name's under an encoding not read, the family's an odd length)
  const odd = Buffer.from(ttf), n = Array.from({ length: odd.readUInt16BE(4) }, (_, i) => 12 + 16 * i).find((o) => odd.toString('latin1', o, o + 4) === 'name'), at = odd.readUInt32BE(n + 8);
  for (let i = 0, o = at + 6; i < odd.readUInt16BE(at + 2); i++, o += 12) { if (odd.readUInt16BE(o + 6) === 6) odd.writeUInt16BE(2, o + 2); if (odd.readUInt16BE(o + 6) === 1) odd.writeUInt16BE(odd.readUInt16BE(o + 8) - 1, o + 8); }
  const r = fontNames(odd);
  ok('a name under an encoding not read, or of an odd length in UTF-16, is passed over', r.ps.size === 0 && r.family.size === 0, JSON.stringify([[...r.ps], [...r.family]]));
}

// a collection's names: its first font's alone, the one Chrome draws from it (a 700 rule, a #1 fragment alike)
{
  const c = fontNames(collection(face('Synthetic Pair'), face('Synthetic Second', { weight: 700 })));
  ok('a TrueType collection gives its first font\'s names, not another member\'s', [...c.family].join() === 'Synthetic Pair' && [...c.ps].join() === 'SyntheticPair-400', JSON.stringify([[...c.family], [...c.ps]]));
  const none = Buffer.concat([Buffer.from('ttcf'), Buffer.from([0, 1, 0, 0, 0, 0, 0, 0])]);
  const pair = collection(face('Synthetic Pair'), face('Synthetic Second', { weight: 700 }));
  const v3 = Buffer.from(pair); v3.writeUInt32BE(0x30000, 4);
  ok('a collection whose header is of a version other than 1.0 or 2.0 has no names', fontNames(v3) === null && fontNames(Buffer.from(pair).fill(0, 6, 8).fill(2, 5, 6)) !== null);
  const odd = Buffer.from(pair); odd.write('wOFF', odd.readUInt32BE(12), 'latin1');
  ok('a collection whose first font is no TrueType or OpenType font has no names', fontNames(odd) === null);
  ok('a collection of no fonts has no names; one whose header or directory runs past its end throws', fontNames(none) === null && /runs past the end/.test(throws(() => fontNames(none.subarray(0, 10)))) && /runs past the end/.test(throws(() => fontNames(collection(face('Synthetic Cut')).subarray(0, 20)))));
}

if (!fs.existsSync(findChrome())) console.log('skip: no Chrome for the rendered half');
else {
  const more = projectFaces([sheet('more.css', [
    '@font-face { font-family: "Synthetic Broken"; src: url(type/broken.woff2) format("woff2"); }',
    '@font-face { font-family: "Synthetic Reject"; src: url(type/reject.ttf); }',
    '@font-face { font-family: "Synthetic Subset"; src: url(type/subset.ttf); }',
    '@font-face { font-family: "Synthetic Euro"; src: url(type/euro.ttf); }',
    '@font-face { font-family: "Synthetic Slant"; font-style: oblique 0deg 20deg; src: url(type/wide.ttf); }',
    '@font-face { font-family: "Synthetic Sub"; font-weight: 700; src: url(type/sub700.ttf); }',
    '@font-face { font-family: "Synthetic Late"; src: url(type/late.ttf); }',
    '@font-face { font-family: "Synthetic Packed"; src: url(type/packed.woff2) format("woff2"); }',
    '@font-face { font-family: "Synthetic Old"; src: url(type/old.woff) format("woff"); }',
    '@font-face { font-family: "Synthetic Duo"; src: url(type/duo400.ttf); }',
    '@font-face { font-family: "Synthetic Duo"; font-weight: 700; src: url(type/duo700.ttf); }',
    '@font-face { font-family: "Synthetic Inst"; font-weight: 100 900; src: url(type/inst.woff2) format("woff2"); }',
    '@font-face { font-family: "Synthetic Flex"; font-weight: 100 900; font-stretch: 75% 125%; src: url(type/flex.woff2) format("woff2"); }',
    '@font-face { font-family: "Synthetic Pair"; src: url(type/pair.ttc) format("collection"); }'].join('\n'))], at);
  const served = { files: { ...F.files, ...more.files } };
  const lateAt = Object.keys(more.files).find((k) => more.files[k].equals(fs.readFileSync(path.join(dir, 'type', 'late.ttf'))));
  const files = { ...F.files, ...more.files, 'all.css': F.css + more.css, 'second.ttf': face('Synthetic Second', { weight: 700 }), 'imported.css': `@font-face { font-family: "Synthetic Imported"; src: url(${lateAt}); }`, 'index.html': '<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="all.css"></head><body><main id="stage"></main><script>window.ready = true</script></body></html>' };
  const site = await serveSite(files), browser = await launch({});
  try {
    const tab = await pool(browser.endpoint, { locale: 'en-US', timezone: 'UTC' }).acquire();
    await navigate(tab, `${site.url}index.html`);
    await waitFor(tab, '!!window.ready');
    // (the stage drawn, its pictures settled, a shadow root attached where `shadow` says)
    const inline = `data:font/ttf;base64,${face('Synthetic Inline').toString('base64')}`, escaped = `data:font/ttf,${[...face('Synthetic Escaped')].map((b) => `%${b.toString(16).padStart(2, '0')}`).join('')}`;
    await call(tab, (css) => { const s = document.createElement('style'); s.textContent = css; document.head.append(s); }, `@import url(imported.css); @font-face { font-family: "Synthetic Inline"; src: url(${inline}); } @font-face { font-family: "Synthetic Escaped"; src: url("${escaped}"); } @media all { @supports (display: block) { @font-face { font-family: "Synthetic Grouped"; src: url(${lateAt}); } } }`);
    const draw = async (html, shadow = '') => {
      await call(tab, async (h, sh) => {
        const stage = document.getElementById('stage'); stage.innerHTML = h;
        if (sh) stage.firstElementChild.attachShadow({ mode: 'open' }).innerHTML = sh;
        await Promise.all([...stage.querySelectorAll('img')].map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; }))));
        await Promise.all([...stage.querySelectorAll('iframe')].map((f) => new Promise((r) => { f.onload = r; })));
        await document.fonts.ready;
      }, html, shadow);
      return facesMissing(tab, '#stage', served);
    };
    const said = (list, ...res) => list.length === res.length && res.every((re, i) => re.test(list[i]));
    ok('the page runs in the locale and time zone the reader pins, whatever the machine\'s', await call(tab, () => navigator.language === 'en-US' && Intl.DateTimeFormat().resolvedOptions().timeZone === 'UTC' && new Date(0).getHours() === 0));
    // what Chrome reports: a served face is a custom font, a machine's fallback is not
    await call(tab, () => { document.getElementById('stage').innerHTML = '<span style="font-family:\'Synthetic Wide\'">ab</span><b style="font-family:\'Synthetic Absent\'">cd</b>'; return document.fonts.ready.then(() => 1); });
    const { root } = await tab.send('DOM.getDocument', { depth: -1 }), fontsOf = async (s) => (await tab.send('CSS.getPlatformFontsForNode', { nodeId: (await tab.send('DOM.querySelector', { nodeId: root.nodeId, selector: s })).nodeId })).fonts;
    const [mine, theirs] = [await fontsOf('#stage span'), await fontsOf('#stage b')];
    ok('Chrome says a served face is a custom font and the machine\'s fallback is not, and names the served face as its file does', mine.length === 1 && mine[0].isCustomFont === true && mine[0].glyphCount === 2 && mine[0].postScriptName === 'SyntheticWide-400' && mine[0].familyName === 'Synthetic Wide' && theirs.length > 0 && theirs.every((f) => f.isCustomFont === false), JSON.stringify([mine, theirs]));
    let m = await draw('<span style="font: 10px \'Synthetic Wide\', sans-serif">abcd</span><span style="font-family: \'Synthetic Subset\', \'Synthetic Euro\'">ab€</span><b style="font-weight:400;font-family:\'synthetic wide\'">a­b​c</b><i style="font-style:normal;font-family:\'Synthetic Slant\'">ab</i><i style="font-style:oblique 10deg;font-family:\'Synthetic Slant\'">ab</i><i style="font-family:\'Synthetic Slant\'">ab</i><span style="font-family:\'Synthetic Sub\', \'Synthetic Late\'">12</span><span style="font-family:\'Synthetic Packed\'">ab</span><span style="font-family:\'Synthetic Old\'">ab</span><span style="font-family:\'Synthetic Flex\';font-weight:650;font-stretch:90%">ab</span><span style="font-family:\'Synthetic Inline\'">ab</span><span style="font-family:\'Synthetic Escaped\'">ab</span><span style="font-family:\'Synthetic Grouped\'">ab</span><span style="font-family:\'Synthetic Imported\'">ab</span><span style="font-family:\'Synthetic Pair\'">ab</span>');
    ok('text a served face draws is nothing to say: a later project face drawing a character, a family in another case, an oblique face taking in 0deg for upright text, an oblique in its range, and italic; a backup family drawing at a weight it has where the first has another; faces served as WOFF2, WOFF and a TrueType collection; a variable face at axis values of its own; a face from a data: source, base64 or percent-escaped, one in a grouping rule, one in an imported sheet',
      m.length === 0, JSON.stringify(m));
    // (a variable face drawn at a named instance with no PostScript name of its own: Chrome names it by the face's
    // PostScript name, `_`, and the instance's subfamily with hyphens, as Inter 3 at 600 is Inter_Semi-Bold, 2026-12-01)
    m = await draw('<span style="font-weight:600;font-family:\'Synthetic Inst\'">ab</span>');
    { const named = (await fontsOf('#stage span')).map((f) => f.postScriptName);
      // (macOS names it by the instance's subfamily; Linux by the face's own PostScript name, seen in the toolkit's CI
      // 2026-12-01: either is the served face)
      const want = process.platform === 'darwin' ? 'SyntheticInst-400_Semi-Bold' : 'SyntheticInst-400';
      ok(`a variable face drawn at a named instance with no PostScript name of its own is the served face, Chrome naming it ${want}`, m.length === 0 && named.includes(want), JSON.stringify([m, named])); }
    // a character no face the project serves for the text has a glyph for is the project's fact: Chrome draws it in a face
    // of the machine's, as CSS Fonts 4 §5.2 has every browser do (system font fallback), and it is said so, apart
    // (lacks), never refused as a face the page failed to serve
    m = await draw('<span style="font-family:\'Synthetic Subset\'">é</span>');
    ok('an accent a subset face has no glyph for is said as a glyph the project\'s faces lack, not refused', m.length === 0 && said(m.lacks, /^.+: drew \d+ glyphs? in span "e\u0301", where no face the project serves of "Synthetic Subset" has a glyph for "\u0301" \(U\+0301\)$/), JSON.stringify([m, m.lacks]));
    m = await draw('<span style="font-family:\'Synthetic Wide\'">a❤️</span>');
    ok('an emoji is said as a glyph the faces lack (the system\'s emoji font drew it), its variation selector no character of its own', m.length === 0 && said(m.lacks, /: drew \d+ glyphs? in span "a❤️", where no face the project serves of "Synthetic Wide" has a glyph for "❤" \(U\+2764\)$/), JSON.stringify([m, m.lacks]));
    m = await draw('<span style="font-family:\'Synthetic Wide\'">ab ● ●</span>');
    ok('a password\'s dot the face lacks is said once, the letters and spaces it has no lack', m.length === 0 && said(m.lacks, /: drew \d+ glyphs? in span "ab ● ●", where no face the project serves of "Synthetic Wide" has a glyph for "●" \(U\+25CF\)$/), JSON.stringify([m, m.lacks]));
    m = await draw('<span style="font-family:\'Synthetic Reject\'">ab ●</span>');
    ok('a stack whose served face drew nothing (Chrome refused its file) is refused as before, though the text holds a glyph the faces lack', m.length >= 1 && m.lacks.length === 0, JSON.stringify([m, m.lacks]));
    m = await draw('<input type="password" value="●●" style="font-family:\'Synthetic Wide\'">');
    ok('a masked field draws its mask, not its value: never excused by its value\'s characters', m.lacks.length === 0, JSON.stringify([m, m.lacks]));
    { await call(tab, () => { document.getElementById('stage').innerHTML = '<div style="font-family:\'Synthetic Absent\'">slot·content·here</div><b style="font-family:\'Synthetic Absent\'">x</b>'; return document.fonts.ready.then(() => 1); });
      const own = await facesMissing(tab, '#stage', served, { own: (t) => t === 'slot·content·here' });
      ok('text the reader says is its own (a slot\'s stand-in) is passed over; the project\'s beside it is not', own.length === 1 && /drew 1 glyph in b "x"/.test(own[0]), JSON.stringify(own)); }
    m = await draw('<span style="font-family:\'Synthetic Absent\'">●</span>');
    ok('a character in a family the project serves no face of is refused as before: no served face to lack it', said(m, /: not a face the project serves, drew 1 glyph in span "●", asked for /) && m.lacks.length === 0, JSON.stringify([m, m.lacks]));
    m = await draw('<style>#fl::first-line { font-family: serif }</style><p id="fl" style="font-family:\'Synthetic Wide\'">ab</p>');
    ok('a ::first-line in the machine\'s serif is named, though no node is its own', said(m, /: not a face the project serves, drew 2 glyphs in p "ab", asked for /), JSON.stringify(m));
    m = await draw('<div style="width: 30px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font: 10px \'Synthetic Subset\'">abcdefghij</div>');
    ok('an ellipsis the face cannot draw is named (Chrome draws three full stops where a face lacks the ellipsis, and this one lacks those too)', said(m, /: not a face the project serves, drew 3 glyphs in div "abcdefghij", asked for /), JSON.stringify(m));
    m = await draw('<div style="width: 35px; hyphens: manual; font: 10px \'Synthetic Subset\'">abc­def</div>');
    ok('a soft hyphen drawn at a break by a face that has no hyphen is named', said(m, /: not a face the project serves, drew 1 glyph in div/), JSON.stringify(m));
    m = await draw('<style>@counter-style stars { system: cyclic; symbols: "★"; suffix: ""; }</style><ul style="list-style: stars; font-family:\'Synthetic Subset\'"><li>a</li></ul>');
    ok('a marker an overridden @counter-style draws is named, on the marker', said(m, /: not a face the project serves, drew 1 glyph in ::marker/), JSON.stringify(m));
    m = await draw('<span style="font-family:\'Synthetic Wide\'">a</span>', '<b style="font-family: \'Synthetic Absent\'">s</b>');
    ok('text in a shadow root is seen', said(m, /: not a face the project serves, drew 1 glyph in b "s", asked for /), JSON.stringify(m));
    m = await draw('<img alt="pic" src="nothing-here.png" style="font-family:\'Synthetic Absent\'">');
    ok('a broken picture\'s alt text, which the browser draws, is named', m.length >= 1 && m.every((x) => /: not a face the project serves, drew \d+ glyphs?/.test(x)) && m.some((x) => /pic/.test(x)), JSON.stringify(m));
    m = await draw('<input value="ab" style="font-family:\'Synthetic Absent\'">');
    ok('a text input\'s value, drawn inside the control, is seen', m.length >= 1 && m.every((x) => /: not a face the project serves/.test(x)), JSON.stringify(m));
    m = await draw('<b style="font-weight:700;font-family:\'Synthetic Wide\'">a<span><i style="font-weight:400;font-style:normal">bc</i></span></b>');
    ok('a made-up bold in an element\'s own text is named though a child two levels down is drawn in a face served', said(m, /^"Synthetic Wide" \(SyntheticWide-400\): no face at 700 normal 100% .* in b "a"$/), JSON.stringify(m));
    m = await draw('<i style="font-style:oblique 30deg;font-family:\'Synthetic Slant\'">ab</i>');
    ok('an oblique past the face\'s range is named', said(m, /^"Synthetic Slant" \(SyntheticWide-400\): no face at 400 oblique 30deg 100% .* in i "ab"$/), JSON.stringify(m));
    const pairAt = Object.keys(more.files).find((k) => k.endsWith('.ttc'));
    await call(tab, (u) => { const s = document.createElement('style'); s.textContent = `@font-face { font-family: "Synthetic Fragment"; font-weight: 700; src: url("${u}#SyntheticSecond-700"); }`; document.head.append(s); }, pairAt);
    m = await draw('<b style="font-family:\'Synthetic Fragment\'">ab</b>');
    const { root: now } = await tab.send('DOM.getDocument', { depth: -1 }), drew = (await tab.send('CSS.getPlatformFontsForNode', { nodeId: (await tab.send('DOM.querySelector', { nodeId: now.nodeId, selector: '#stage b' })).nodeId })).fonts;
    ok('a collection named with a PostScript-name fragment for its second member (RFC 8081 §4.2) still draws its first, and is traced by it', m.length === 0 && drew.length === 1 && drew[0].postScriptName === 'SyntheticPair-400', JSON.stringify([m, drew]));
    m = await draw('<span style="font-family:\'Synthetic Sub\', \'Synthetic Late\'">ab</span>');
    ok('the face that drew is the one held: a first family drawing at a weight it lacks is named though a later one has it', said(m, /^"Synthetic Sub" \(SyntheticSub-700\): no face at 400 normal 100% .* in span "ab"$/), JSON.stringify(m));
    m = await draw('<i style="font-family:\'Synthetic Slant\', \'Synthetic Wide\'">ab</i>');
    ok('one file served as two faces, one fitting and one not, is refused as not known', said(m, /^Synthetic Wide \(SyntheticWide-400\): of the served faces that could be it some are at 400 italic 100% and some not, .* in i "ab"$/), JSON.stringify(m));
    await call(tab, (u) => { const f = new FontFace('Synthetic Script', `url(${u})`); document.fonts.add(f); return f.load().then(() => 1); }, Object.keys(more.files).find((k) => more.files[k].equals(fs.readFileSync(path.join(dir, 'type', 'late.ttf')))));
    m = await draw('<span style="font-family:\'Synthetic Script\'">ab</span>');
    ok('a face no served rule is (one a script added) is refused as not known', said(m, /^Synthetic Late \(SyntheticLate-400\): drew 2 glyphs in span "ab", but no served face of "Synthetic Script" is that font/), JSON.stringify(m));
    await call(tab, () => { const f = new FontFace('Synthetic Pair', 'url(second.ttf)', { weight: '700' }); document.fonts.add(f); return f.load().then(() => 1); });
    m = await draw('<b style="font-family:\'Synthetic Pair\'">ab</b>');
    ok('a collection\'s other member, drawn from another file, is not traced to the collection', said(m, /^Synthetic Second \(SyntheticSecond-700\): drew 2 glyphs in b "ab", but no served face of "Synthetic Pair" is that font/), JSON.stringify(m));
    m = await draw('<style>#fl2::first-line { font-weight: 700 } #fl3::first-letter { font-style: italic }</style><p id="fl2" style="width: 30px; font: 10px \'Synthetic Wide\'">ab cd ef</p><div id="fl3" style="font-family:\'Synthetic Wide\'"><p><span>cd</span></p></div>');
    ok('a bold ::first-line and an ancestor\'s italic ::first-letter with only an upright 400 face are named, on the pseudo-element', said(m, /^"Synthetic Wide" \(SyntheticWide-400\): no face at 700 normal 100% .* in the ::first-line of p$/, /^"Synthetic Wide" \(SyntheticWide-400\): no face at 400 italic 100% .* in the ::first-letter of div$/), JSON.stringify(m));
    m = await draw('<style>#fl4::first-line { font-weight: 700 }</style><p id="fl4" style="width: 30px; font: 10px \'Synthetic Duo\'">ab cd ef<span>gh</span></p>');
    ok('a bold ::first-line on a paragraph of several lines, a 400 and a 700 face served, is nothing to say', m.length === 0, JSON.stringify(m));
    m = await draw('<span style="font-family:\'Synthetic Broken\', \'Synthetic Wide\'">ab</span>');
    ok('a served face whose file gives no names beside the one that drew is refused as not known', said(m, /^Synthetic Wide \(SyntheticWide-400\): a served face of .* whose file gives no names could be it, .* in span "ab"$/), JSON.stringify(m));
    const wideAt = Object.keys(F.files)[0];
    await draw('<span style="font-family:\'Synthetic Wide\'">ab</span>');
    const cut = await facesMissing(tab, '#stage', { files: { ...served.files, [wideAt]: served.files[wideAt].subarray(0, 300) } }).then(() => '', (e) => e.message);
    ok('a served file that cannot be read is refused, naming it', cut.startsWith(wideAt) && /runs past the end/.test(cut), cut);
    m = await draw('<style>option::checkmark { content: "\\2713"; font-family: serif }</style><select style="font-family:\'Synthetic Wide\'"><option>ab</option></select>');
    ok('an option\'s ::checkmark set in another font, which Chrome shows as no node, is refused as not known', m.some((x) => /^::checkmark of option "ab": set in another font than its option/.test(x)), JSON.stringify(m));
    m = await draw('<ul style="list-style-type: \'\\2605\'; font-family:\'Synthetic Subset\'"><li><div>a<p>b</p>c</div></li></ul>');
    ok('a font only an element reports is named at the deepest node reporting it, past a child mixing blocks and inlines', said(m, /: not a face the project serves, drew 1 glyph in ::marker, asked for "Synthetic Subset"$/), JSON.stringify(m));
    m = await draw('<iframe srcdoc="<p style=\'font-family:serif\'>xy</p>"></iframe>');
    ok('text in a frame is seen', said(m, /: not a face the project serves, drew 2 glyphs in p "xy", asked for serif$/), JSON.stringify(m));
    m = await draw('<x-host style="font-family:\'Synthetic Wide\'"><span>ij</span></x-host><div style="font-family:\'Synthetic Wide\'"><span style="display:contents">a<u>bc</u></span><p>de<span>f</span></p>gh</div>', '<p>k<slot></slot></p>');
    ok('nesting, a box-less element, a block among inlines and a slot leave nothing over in a served face', m.length === 0, JSON.stringify(m));
    m = await draw('<span style="font: 700 10px \'Synthetic Wide\'">abcd</span><i style="font: italic 10px \'Synthetic Wide\'">ab</i><u style="font-family: monospace">ab</u>');
    ok('a weight or a style the project serves no face for is named (the browser would make it up); a generic family is the machine\'s',
      said(m, /^"Synthetic Wide" \(SyntheticWide-400\): no face at 700 normal 100% .* in span "abcd"$/, /^"Synthetic Wide" \(SyntheticWide-400\): no face at 400 italic 100% .* in i "ab"$/, /: not a face the project serves, drew 2 glyphs in u "ab", asked for /), JSON.stringify(m));
    const fails = (p) => p.then(() => '', (e) => e.message);
    ok('a selector that matches nothing is refused', /nothing on the page matches #nowhere/.test(await fails(facesMissing(tab, '#nowhere', served))));
    ok('a question Chrome refuses stops the check', /probe refused/.test(await fails(facesMissing(Object.assign(Object.create(tab), { send: (m, x) => (m === 'CSS.getPlatformFontsForNode' ? Promise.reject(new Error('probe refused')) : tab.send(m, x)) }), '#stage', served))));
    // (a face whose file never arrives: its server answers nothing)
    const slow = http.createServer(() => {}); await new Promise((r) => slow.listen(0, '127.0.0.1', r));
    await call(tab, (u) => { const f = new FontFace('Synthetic Slow', `url(${u})`); document.fonts.add(f); f.load().catch(() => {}); }, `http://127.0.0.1:${slow.address().port}/slow.ttf`);
    const stopped = await facesMissing(tab, '#stage', served).then(() => null, (e) => e);
    ok('a face still loading after 5 s stops the read, named, as a wait that ran out', stopped instanceof (await import('../parity/hosts.mjs')).ReadStopped && /^the text under #stage: a font \(.*Synthetic Slow.*\) was still loading after 5 s/.test(stopped.message));
    slow.closeAllConnections(); slow.close();
  } finally { await browser.close(); await site.close(); }
}
fs.rmSync(base, { recursive: true, force: true });
console.log(`${n} passed`);
