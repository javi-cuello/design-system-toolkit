#!/usr/bin/env node
// tools/component-contract/site.mjs projectFaces and facesMissing, with cdp.mjs's pool pinning the locale and time zone:
// a reading's text is set in faces served from the project, never in one the machine has, and a face not served is
// named rather than measured. On a real Chrome page, with faces made here (fixtures/face.mjs) under made-up names.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { projectFaces, facesMissing, serveSite } from './site.mjs';
import { face } from './fixtures/face.mjs';
import { findChrome, launch, pool, navigate, call, waitFor } from '../shared/cdp.mjs';

let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, `${name}${why ? `\n${why}` : ''}`); console.log('ok', name); };
const throws = (fn) => { try { fn(); return ''; } catch (e) { return e.message; } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'faces-'));
const sheet = (name, css) => { const f = path.join(dir, name); fs.writeFileSync(f, css); return f; };
fs.mkdirSync(path.join(dir, 'type'));
fs.writeFileSync(path.join(dir, 'type', 'wide.ttf'), face('Synthetic Wide', { advance: 1000 }));
fs.writeFileSync(path.join(dir, 'type', 'broken.woff2'), 'not a font');

// the project's @font-face rules, their files served under fonts/ by content; a local() source, a remote one, Sass and
// a file not there are each refused, by sheet and rule
const good = sheet('fonts.scss', '/* @font-face { src: local(x) } */ $w: 1; @font-face { font-family: "Synthetic Wide"; src: url("type/wide.ttf") format("truetype"); } .x { color: red }');
const F = projectFaces([good]);
const [served] = Object.keys(F.files);
ok('each @font-face is served from beside its sheet, under fonts/ by its content, and nothing else of the sheet is taken',
  /^fonts\/[0-9a-f]{16}\.ttf$/.test(served) && F.css.includes(`url("${served}")`) && !/color|local/.test(F.css) && F.files[served].equals(fs.readFileSync(path.join(dir, 'type', 'wide.ttf'))), F.css);
ok('a local() source is refused: it is a face of this machine\'s', /local\(\) source/.test(throws(() => projectFaces([sheet('l.css', '@font-face { font-family: A; src: local("A"), url(type/wide.ttf); }')]))));
ok('a remote source is refused', /not the project's to serve/.test(throws(() => projectFaces([sheet('r.css', '@font-face { font-family: A; src: url(https://example.com/a.woff2); }')]))));
ok('Sass inside a rule is refused', /written with Sass/.test(throws(() => projectFaces([sheet('s.scss', '@font-face { font-family: $f; src: url(type/wide.ttf); }')]))));
ok('a file the rule names that is not there is refused, by where it was looked for', /not at .*gone\.woff2/.test(throws(() => projectFaces([sheet('g.css', '@font-face { font-family: A; src: url(gone.woff2); }')]))));

if (!fs.existsSync(findChrome())) console.log('skip: no Chrome for the rendered half');
else {
  const broken = projectFaces([sheet('b.css', '@font-face { font-family: "Synthetic Broken"; src: url(type/broken.woff2) format("woff2"); }')]);
  const files = { ...F.files, ...broken.files, 'all.css': F.css + broken.css, 'index.html': '<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="all.css"></head><body><main id="stage"></main><script>window.ready = true</script></body></html>' };
  const site = await serveSite(files), browser = await launch({});
  try {
    const tab = await pool(browser.endpoint, { locale: 'en-US', timezone: 'UTC' }).acquire();
    await navigate(tab, `${site.url}index.html`);
    await waitFor(tab, '!!window.ready');
    const draw = (html) => call(tab, async (h) => { document.getElementById('stage').innerHTML = h; await document.fonts.ready; }, html);
    const width = () => call(tab, () => document.querySelector('#stage span').getBoundingClientRect().width);
    ok('the page runs in the locale and time zone the reader pins, whatever the machine\'s', await call(tab, () => navigator.language === 'en-US' && Intl.DateTimeFormat().resolvedOptions().timeZone === 'UTC' && new Date(0).getHours() === 0));
    await draw('<span style="font: 10px \'Synthetic Wide\', sans-serif">abcd</span><input style="font: 10px \'Synthetic Wide\'" placeholder="x">');
    ok('text in a served face is measured in it (four characters a full em each: 40px at 10px), and nothing is missing', (await width()) === 40 && (await call(tab, facesMissing, '#stage')).length === 0);
    await draw('<span style="font: 700 10px \'Synthetic Wide\'">abcd</span>');
    ok('a weight the project serves no face for is drawn from its own family\'s nearest face, never the machine\'s', (await width()) === 40 && (await call(tab, facesMissing, '#stage')).length === 0);
    await draw('<span style="font: 10px \'Synthetic Absent\', sans-serif">abcd</span><b style="font-family: \'Synthetic Wide\'"> </b><i style="display:none;font-family:\'Synthetic Hidden\'">x</i>');
    ok('a family no face is served for is named with its weight and style; blank and undrawn text ask nothing', JSON.stringify(await call(tab, facesMissing, '#stage')) === '["\\"Synthetic Absent\\" 400 normal"]');
    await draw('<span style="font-family: sans-serif">abcd</span><input placeholder="Hint" style="font-family: \'Synthetic Broken\'">');
    ok('a generic family, the machine\'s by definition, and a face whose file does not load are named too',
      JSON.stringify(await call(tab, facesMissing, '#stage')) === '["\\"sans-serif\\" 400 normal","\\"Synthetic Broken\\" 400 normal"]', JSON.stringify(await call(tab, facesMissing, '#stage')));
  } finally { await browser.close(); await site.close(); }
}
fs.rmSync(dir, { recursive: true, force: true });
console.log(`${n} passed`);
